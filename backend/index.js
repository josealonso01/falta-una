import express from 'express';
import cors from 'cors';
import { pool } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Until we have login (stage 8), every action is done by this fixed user:
// Josefina A. (row 1 of the "usuarias" table). Same value as frontend/src/usuariaActual.js.
const USUARIA_ACTUAL_ID = 1;

// ---------- Reading matches from PostgreSQL ----------

// One query that returns matches in the same shape the frontend already uses.
// - "AS \"horaFin\"" renames snake_case columns to the camelCase names of the JSON.
// - to_char() turns dates into text ('2026-12-11T19:30'), so time zones can't shift them.
// - The subquery builds the "jugadoras" list as JSON: organizer first, then in order of sign-up.
// `filtro` is the WHERE part (e.g. 'p.id = $1') and `valores` fills its $1, $2...
// Values always go through $1 placeholders, never pasted into the SQL text:
// that's what protects against SQL injection.
async function buscarPartidos(filtro, valores = []) {
  const { rows } = await pool.query(
    `SELECT
       p.id,
       p.estado,
       c.nombre AS club,
       c.direccion,
       to_char(p.fecha_hora, 'YYYY-MM-DD"T"HH24:MI') AS fecha,
       to_char(p.hora_fin, 'HH24:MI') AS "horaFin",
       p.cancha,
       p.precio_por_persona AS "precioPorPersona",
       p.categoria,
       p.posicion_buscada AS "posicionBuscada",
       p.nota,
       p.lugares_reservados AS "lugaresReservados",
       COALESCE(
         (SELECT json_agg(
                   json_build_object(
                     'id', u.id,
                     'nombre', u.nombre,
                     'posicion', u.posicion,
                     'organiza', u.id = p.organizadora_id
                   )
                   ORDER BY u.id = p.organizadora_id DESC, i.creada_en
                 )
          FROM inscripciones i
          JOIN usuarias u ON u.id = i.usuaria_id
          WHERE i.partido_id = p.id),
         '[]'
       ) AS jugadoras
     FROM partidos p
     JOIN clubes c ON c.id = p.club_id
     WHERE ${filtro}
     ORDER BY p.fecha_hora`,
    valores,
  );
  return rows.map(armarPartido);
}

// The database only stores how many spots friends (outside the app) took.
// Here we turn that number into "Amiga 1", "Amiga 2"... right after the organizer,
// so the screens look the same as before.
function armarPartido({ lugaresReservados, jugadoras, ...partido }) {
  const amigas = [];
  for (let i = 1; i <= lugaresReservados; i++) {
    amigas.push({ id: `amiga-${i}`, nombre: `Amiga ${i}`, posicion: 'indistinto' });
  }
  const [organizadora, ...resto] = jugadoras;
  const todas = organizadora ? [organizadora, ...amigas, ...resto] : amigas;
  return { ...partido, jugadoras: todas, anotadas: todas.length };
}

// Cancelled matches are not shown in the list.
// "async" lets the route wait (await) for the database. In Express 5, if the
// query fails, the error is caught automatically and answered with a 500.
app.get('/api/partidos', async (req, res) => {
  const lista = await buscarPartidos("p.estado <> 'cancelado'");
  res.json(lista);
});

// The :id of the URL as a number, or null if it isn't one.
// An id like "abc" would make PostgreSQL fail, so we check it before asking.
function leerId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) ? id : null;
}

// The match of the URL's :id, or undefined if it doesn't exist
async function partidoDeLaRuta(req) {
  const id = leerId(req);
  if (id === null) return undefined;
  const [partido] = await buscarPartidos('p.id = $1', [id]);
  return partido;
}

app.get('/api/partidos/:id', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  res.json(partido);
});

// ---------- Create a match ----------
const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = ['drive', 'reves', 'indistinto'];

// Returns an error message (string) if something is wrong, or null if it's all valid.
function validarPartido(datos) {
  const { club, fecha, hora, categoria, faltan, posicionBuscada, nota } = datos;

  if (typeof club !== 'string' || club.trim() === '') {
    return 'Falta el club';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '') || !/^\d{2}:\d{2}$/.test(hora ?? '')) {
    return 'El día o la hora no son válidos';
  }
  const fechaHora = new Date(`${fecha}T${hora}`);
  if (Number.isNaN(fechaHora.getTime())) {
    return 'El día o la hora no son válidos';
  }
  if (fechaHora < new Date()) {
    return 'El partido no puede ser en el pasado';
  }
  if (!CATEGORIAS.includes(categoria)) {
    return 'Elegí una categoría';
  }
  if (![1, 2, 3].includes(faltan)) {
    return 'Cuántas faltan tiene que ser 1, 2 o 3';
  }
  if (!POSICIONES.includes(posicionBuscada)) {
    return 'Elegí la posición que buscás';
  }
  if (nota !== undefined && (typeof nota !== 'string' || nota.length > 300)) {
    return 'La nota puede tener hasta 300 caracteres';
  }
  return null;
}

// Adds minutes to an "HH:MM" time. "19:30" + 90 -> "21:00"
function sumarMinutos(hora, minutos) {
  const [h, m] = hora.split(':').map(Number);
  const total = (h * 60 + m + minutos) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

app.post('/api/partidos', async (req, res) => {
  const datos = req.body ?? {};
  const error = validarPartido(datos);
  if (error) {
    return res.status(400).json({ error });
  }

  // 4 spots: the organizer takes one, and the friends who already play with her
  // (outside the app) take the rest that aren't missing. E.g. faltan 1 -> 2 friends.
  const lugaresReservados = 3 - datos.faltan;

  // A transaction: the match and the organizer's sign-up are saved together.
  // If anything fails in the middle, ROLLBACK undoes everything, so we never end up
  // with a match without an organizer. For that, all queries must use the same
  // connection (cliente), not the pool.
  const cliente = await pool.connect();
  let partidoId;
  try {
    await cliente.query('BEGIN');

    // Find the club by name, or create it if it's new.
    // ON CONFLICT: if a club with that name already exists in Tandil, we don't create a
    // duplicate; the "DO UPDATE" that changes nothing is a trick so RETURNING gives us
    // its id in both cases.
    const club = await cliente.query(
      `INSERT INTO clubes (nombre, direccion)
       VALUES ($1, $2)
       ON CONFLICT (nombre, ciudad) DO UPDATE SET nombre = EXCLUDED.nombre
       RETURNING id`,
      [datos.club.trim(), (datos.direccion ?? '').trim()],
    );

    const partido = await cliente.query(
      `INSERT INTO partidos
         (club_id, organizadora_id, fecha_hora, hora_fin, categoria,
          posicion_buscada, nota, lugares_reservados)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        club.rows[0].id,
        USUARIA_ACTUAL_ID,
        `${datos.fecha} ${datos.hora}`,
        sumarMinutos(datos.hora, 90),
        datos.categoria,
        datos.posicionBuscada,
        (datos.nota ?? '').trim(),
        lugaresReservados,
      ],
    );
    partidoId = partido.rows[0].id;

    // The organizer is also a player of her own match
    await cliente.query(
      'INSERT INTO inscripciones (partido_id, usuaria_id) VALUES ($1, $2)',
      [partidoId, USUARIA_ACTUAL_ID],
    );

    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK');
    throw err; // Express answers 500
  } finally {
    cliente.release(); // give the connection back to the pool, always
  }

  // We answer with the full match, read with the same function as the GET routes
  const [nuevo] = await buscarPartidos('p.id = $1', [partidoId]);
  res.status(201).json(nuevo);
});

// ---------- Join / leave / cancel ----------

// Join: the current user takes a free spot.
// Problem to avoid: two players press "Sumarme" at the same instant for the last spot.
// Both would see "3 of 4" and both would get in -> 5 players. To prevent it, we use a
// transaction and "FOR UPDATE", which locks the match's row: the second request waits
// until the first one finishes, and then sees the match is already full.
app.post('/api/partidos/:id/inscripciones', async (req, res) => {
  const id = leerId(req);
  if (id === null) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }

  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const { rows } = await cliente.query(
      `SELECT
         p.estado,
         p.lugares_reservados AS "lugaresReservados",
         (SELECT count(*) FROM inscripciones WHERE partido_id = p.id)::int AS inscriptas,
         EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $2) AS "yaEstoy"
       FROM partidos p
       WHERE p.id = $1
       FOR UPDATE`,
      [id, USUARIA_ACTUAL_ID],
    );
    const p = rows[0];

    let rechazo = null; // [status, message] if she can't join
    if (!p) {
      rechazo = [404, 'Partido no encontrado'];
    } else if (p.estado === 'cancelado') {
      rechazo = [409, 'El partido fue cancelado'];
    } else if (p.yaEstoy) {
      rechazo = [409, 'Ya estás anotada en este partido'];
    } else if (p.inscriptas + p.lugaresReservados >= 4) {
      rechazo = [409, 'El partido está completo'];
    }
    if (rechazo) {
      await cliente.query('ROLLBACK'); // nothing changed, we just release the lock
      return res.status(rechazo[0]).json({ error: rechazo[1] });
    }

    await cliente.query(
      'INSERT INTO inscripciones (partido_id, usuaria_id) VALUES ($1, $2)',
      [id, USUARIA_ACTUAL_ID],
    );
    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK');
    throw err;
  } finally {
    cliente.release();
  }

  const [partido] = await buscarPartidos('p.id = $1', [id]);
  res.status(201).json(partido);
});

// Leave: the current user frees her spot (the organizer can't, she cancels instead).
// Here a lock isn't needed: deleting her own sign-up can't overfill anything.
app.delete('/api/partidos/:id/inscripciones', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  const yo = partido.jugadoras.find((j) => j.id === USUARIA_ACTUAL_ID);
  if (!yo) {
    return res.status(400).json({ error: 'No estás anotada en este partido' });
  }
  if (yo.organiza) {
    return res
      .status(400)
      .json({ error: 'Sos la organizadora: cancelá el partido' });
  }

  await pool.query(
    'DELETE FROM inscripciones WHERE partido_id = $1 AND usuaria_id = $2',
    [partido.id, USUARIA_ACTUAL_ID],
  );
  res.json(await partidoDeLaRuta(req));
});

// Cancel: only the organizer. We keep the match with estado 'cancelado' instead of
// deleting it (later it can be useful for history, and nothing gets lost by mistake).
app.delete('/api/partidos/:id', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  const organizadora = partido.jugadoras.find((j) => j.organiza);
  if (organizadora?.id !== USUARIA_ACTUAL_ID) {
    return res
      .status(403)
      .json({ error: 'Solo la organizadora puede cancelar el partido' });
  }

  await pool.query("UPDATE partidos SET estado = 'cancelado' WHERE id = $1", [
    partido.id,
  ]);
  res.json(await partidoDeLaRuta(req));
});

// ---------- Profile of the current user ----------
app.get('/api/yo', async (req, res) => {
  // Name, category and position now come from the "usuarias" table
  const { rows } = await pool.query(
    'SELECT id, nombre, categoria, posicion FROM usuarias WHERE id = $1',
    [USUARIA_ACTUAL_ID],
  );
  const yo = rows[0];

  // Real data: matches I'm in, not cancelled, not in the past.
  // LOCALTIMESTAMP is "now" in the database's local time (Tandil), the same way
  // fecha_hora is stored. buscarPartidos already orders them soonest first.
  const proximos = await buscarPartidos(
    `p.estado <> 'cancelado'
     AND p.fecha_hora >= LOCALTIMESTAMP
     AND EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $1)`,
    [USUARIA_ACTUAL_ID],
  );

  res.json({
    ...yo,
    // Test data until we store match results (last stages)
    stats: { partidos: 24, ganados: 15, ranking: 3 },
    ranking: [
      { id: 2, nombre: 'Caro L.', puntos: 18 },
      { id: 3, nombre: 'Mica P.', puntos: 16 },
      { id: yo.id, nombre: yo.nombre, puntos: 15 },
    ],
    proximos,
  });
});

app.listen(3000, () =>
  console.log('Servidor en http://localhost:3000'),
);
