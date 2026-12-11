// First of all: the whole app in Tandil time (see zonaHoraria.js)
import { ZONA_HORARIA } from './zonaHoraria.js';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import express from 'express';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import { hashearContrasena, verificarContrasena } from './contrasenas.js';
import { crearSesion, cerrarSesion, cerrarOtrasSesiones, requiereSesion } from './sesion.js';
import { validarSets } from './resultados.js';
import { limiteContrasena, limiteRegistro } from './limites.js';
import { htmlConVistaPrevia } from './vistaPrevia.js';

// "Now" in Tandil, written INSIDE each query. now() is the exact instant; AT TIME ZONE
// turns it into Tandil's clock time, the same kind of value as partidos.fecha_hora.
// We don't rely on the connection's time zone: Neon's shared (pooled) connections
// can keep UTC, and then matches looked "started" 3 hours early.
const AHORA_EN_TANDIL = `(now() AT TIME ZONE '${ZONA_HORARIA}')`;

// NODE_ENV=production is set in Render's settings. On your computer it's not set.
const PRODUCCION = process.env.NODE_ENV === 'production';

const app = express();
// Online, requests reach us through Render's servers (a "proxy"). This tells Express
// to trust them, so it knows the visitor's real address and that the connection is https.
if (PRODUCCION) {
  app.set('trust proxy', 1);
}
app.use(express.json());
app.use(cookieParser()); // reads the request's cookies into req.cookies

const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = ['drive', 'reves', 'indistinto'];

// ---------- Sign up, log in, log out (no session needed) ----------

// Returns an error message (string) if something is wrong, or null if it's all valid.
// A simple check: something@something.something. The real proof would be a
// confirmation email, which we can add later.
function esEmailValido(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// The maximum avoids someone sending a giant text to make scrypt work forever
function esContrasenaValida(contrasena) {
  return typeof contrasena === 'string' && contrasena.length >= 8 && contrasena.length <= 200;
}

// The optional WhatsApp, as people type it ("249 412-3456", "+54 9 249 4123456",
// "(0249) 4123456"...), turned into the 10 digits we save: area code + number, without
// 0 or 15. With a "15" it has 12 digits: we ask her to remove it instead of guessing
// where the area code ends (it can be 2, 3 or 4 digits). Returns { telefono }
// (null if left empty) or { error }.
const ERROR_TELEFONO =
  'Escribí tu WhatsApp con código de área y sin 0 ni 15 (por ejemplo 249 4123456)';
function normalizarTelefono(texto) {
  if (texto == null || (typeof texto === 'string' && texto.trim() === '')) {
    return { telefono: null };
  }
  // Only digits, spaces and + - ( ) . are allowed
  if (typeof texto !== 'string' || !/^[0-9\s+\-().]+$/.test(texto)) {
    return { error: ERROR_TELEFONO };
  }
  let digitos = texto.replace(/\D/g, '');
  if (digitos.startsWith('549') && digitos.length === 13) digitos = digitos.slice(3);
  else if (digitos.startsWith('54') && digitos.length === 12) digitos = digitos.slice(2);
  if (digitos.startsWith('0')) digitos = digitos.slice(1);
  if (digitos.length !== 10) {
    return { error: ERROR_TELEFONO };
  }
  return { telefono: digitos };
}

// Name, category, position and WhatsApp: used when signing up and when editing the profile.
function validarDatosDeJugadora({ nombre, categoria, posicion, telefono }) {
  if (typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 40) {
    return 'Escribí tu nombre (entre 2 y 40 letras)';
  }
  if (!CATEGORIAS.includes(categoria)) {
    return 'Elegí tu categoría';
  }
  if (!POSICIONES.includes(posicion)) {
    return 'Elegí tu posición';
  }
  const { error } = normalizarTelefono(telefono);
  if (error) {
    return error;
  }
  return null;
}

function validarRegistro(datos) {
  const { email, contrasena } = datos;

  const errorDatos = validarDatosDeJugadora(datos);
  if (errorDatos) {
    return errorDatos;
  }
  if (!esEmailValido(email)) {
    return 'El email no es válido';
  }
  if (!esContrasenaValida(contrasena)) {
    return 'La contraseña tiene que tener al menos 8 caracteres';
  }
  return null;
}

// What we send back about the logged-in player (never the password hash)
async function datosDeUsuaria(id) {
  const { rows } = await pool.query(
    'SELECT id, nombre, email, categoria, posicion, telefono FROM usuarias WHERE id = $1',
    [id],
  );
  return rows[0];
}

app.post('/api/registro', limiteRegistro, async (req, res) => {
  const datos = req.body ?? {};
  const error = validarRegistro(datos);
  if (error) {
    return res.status(400).json({ error });
  }

  const hash = await hashearContrasena(datos.contrasena);
  let id;
  try {
    const { rows } = await pool.query(
      `INSERT INTO usuarias (nombre, email, password_hash, categoria, posicion, telefono)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        datos.nombre.trim(),
        datos.email.trim().toLowerCase(),
        hash,
        datos.categoria,
        datos.posicion,
        normalizarTelefono(datos.telefono).telefono,
      ],
    );
    id = rows[0].id;
  } catch (err) {
    // 23505 = PostgreSQL's code for "this value already exists" (the UNIQUE on email)
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ya hay una cuenta con ese email' });
    }
    throw err;
  }

  // Signing up also logs you in
  await crearSesion(res, id);
  res.status(201).json(await datosDeUsuaria(id));
});

// A hash of a password nobody uses. When the email doesn't exist we still check
// against it, so the answer takes the same time in both cases: otherwise someone
// could find out which emails have an account by measuring how long we take.
const HASH_FALSO = await hashearContrasena('no-es-la-contrasena-de-nadie');

app.post('/api/login', limiteContrasena, async (req, res) => {
  const { email, contrasena } = req.body ?? {};
  if (typeof email !== 'string' || typeof contrasena !== 'string' || contrasena.length > 200) {
    return res.status(400).json({ error: 'Completá tu email y contraseña' });
  }

  const { rows } = await pool.query(
    'SELECT id, password_hash FROM usuarias WHERE email = $1',
    [email.trim().toLowerCase()],
  );
  const usuaria = rows[0];
  const ok = await verificarContrasena(contrasena, usuaria?.password_hash ?? HASH_FALSO);

  // Same message whether the email or the password is wrong, for the same reason
  if (!usuaria || !ok) {
    return res.status(401).json({ error: 'Email o contraseña incorrectos' });
  }

  await crearSesion(res, usuaria.id);
  res.json(await datosDeUsuaria(usuaria.id));
});

app.post('/api/logout', async (req, res) => {
  await cerrarSesion(req, res);
  res.status(204).end(); // 204 = "done, nothing to send back"
});

// ---------- From here on, every /api route needs a session ----------
// Express runs middlewares in order: requests to the routes above never get here.
// For the ones below, requiereSesion checks the cookie and sets req.usuariaId.
// Public too: a shared match link opens for anyone, with or without an account.
// It only reads (joining still needs a session). partidoDeLaRuta is defined further
// down: JavaScript "hoists" function declarations, so it can be used here.
app.get('/api/partidos/:id', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  res.json(partido);
});

app.use('/api', requiereSesion);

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
       -- true once the start time has passed (compared with "now" in Tandil time)
       p.fecha_hora <= ${AHORA_EN_TANDIL} AS empezo,
       COALESCE(
         (SELECT json_agg(
                   json_build_object(
                     'id', u.id,
                     'nombre', u.nombre,
                     'posicion', u.posicion,
                     'organiza', u.id = p.organizadora_id,
                     'pareja', i.pareja
                   )
                   ORDER BY u.id = p.organizadora_id DESC, i.creada_en
                 )
          FROM inscripciones i
          JOIN usuarias u ON u.id = i.usuaria_id
          WHERE i.partido_id = p.id),
         '[]'
       ) AS jugadoras,
       -- The result, or null if nobody recorded it yet (see the resultados_estado view)
       (SELECT json_build_object(
                 'sets', r.sets,
                 'ganadora', r.ganadora,
                 'cargadoPor', uc.nombre,
                 'cargadoPorPareja', r.pareja_que_cargo,
                 'confirmado', r.confirmado,
                 'confirmadoPor', ucf.nombre,
                 'seConfirmaSolo', to_char(r.se_confirma_solo_en AT TIME ZONE '${ZONA_HORARIA}',
                                           'YYYY-MM-DD"T"HH24:MI')
               )
        FROM resultados_estado r
        JOIN usuarias uc ON uc.id = r.cargado_por
        LEFT JOIN usuarias ucf ON ucf.id = r.confirmado_por
        WHERE r.partido_id = p.id) AS resultado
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
// If the match has a result, each "Amiga" goes to the pair that still has a free place
// (each pair has 2 places), so the screen can show both pairs complete.
function armarPartido({ lugaresReservados, jugadoras, ...partido }) {
  const libres = { A: 2, B: 2 };
  for (const j of jugadoras) {
    if (j.pareja) libres[j.pareja]--;
  }
  const amigas = [];
  for (let i = 1; i <= lugaresReservados; i++) {
    let pareja = null;
    if (partido.resultado) {
      pareja = libres.A > 0 ? 'A' : 'B';
      libres[pareja]--;
    }
    amigas.push({ id: `amiga-${i}`, nombre: `Amiga ${i}`, posicion: 'indistinto', pareja });
  }
  const [organizadora, ...resto] = jugadoras;
  const todas = organizadora ? [organizadora, ...amigas, ...resto] : amigas;
  return { ...partido, jugadoras: todas, anotadas: todas.length };
}

// The list shows only matches that are not cancelled and haven't started yet.
// "async" lets the route wait (await) for the database. In Express 5, if the
// query fails, the error is caught automatically and answered with a 500.
app.get('/api/partidos', async (req, res) => {
  const lista = await buscarPartidos(
    `p.estado <> 'cancelado' AND p.fecha_hora > ${AHORA_EN_TANDIL}`,
  );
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

// The organizer's WhatsApp. A separate route ON PURPOSE: the match itself is public
// (shared links), but a phone number is only for logged-in players.
// telefono is null if she didn't add one.
app.get('/api/partidos/:id/contacto', async (req, res) => {
  const id = leerId(req);
  if (id === null) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  const { rows } = await pool.query(
    `SELECT u.nombre, u.telefono
       FROM partidos p JOIN usuarias u ON u.id = p.organizadora_id
      WHERE p.id = $1`,
    [id],
  );
  if (rows.length === 0) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  res.json(rows[0]);
});

// ---------- Create a match ----------

// Returns an error message (string) if something is wrong, or null if it's all valid.
// The optional price per person, as typed ("8500", "8.500", "$ 8.500"): a whole
// number of pesos, or null if left empty. Returns { precio } or { error }.
function leerPrecio(texto) {
  if (texto == null || String(texto).trim() === '') return { precio: null };
  const limpio = String(texto).replace(/[$.\s]/g, '');
  if (!/^\d{1,7}$/.test(limpio)) {
    return { error: 'El precio tiene que ser un número de pesos (por ejemplo 8500)' };
  }
  return { precio: Number(limpio) };
}

function validarPartido(datos) {
  const { club, fecha, hora, categoria, faltan, posicionBuscada, nota, cancha, precio } = datos;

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
  if (cancha != null && (typeof cancha !== 'string' || cancha.trim().length > 40)) {
    return 'La cancha puede tener hasta 40 caracteres';
  }
  const { error } = leerPrecio(precio);
  if (error) {
    return error;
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
          posicion_buscada, nota, lugares_reservados, cancha, precio_por_persona)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        club.rows[0].id,
        req.usuariaId,
        `${datos.fecha} ${datos.hora}`,
        sumarMinutos(datos.hora, 90),
        datos.categoria,
        datos.posicionBuscada,
        (datos.nota ?? '').trim(),
        lugaresReservados,
        // Left empty: "A confirmar" (the screen shows that text as it is)
        (datos.cancha ?? '').trim() || 'A confirmar',
        leerPrecio(datos.precio).precio, // null = "A confirmar"
      ],
    );
    partidoId = partido.rows[0].id;

    // The organizer is also a player of her own match
    await cliente.query(
      'INSERT INTO inscripciones (partido_id, usuaria_id) VALUES ($1, $2)',
      [partidoId, req.usuariaId],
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
         p.fecha_hora <= ${AHORA_EN_TANDIL} AS empezo,
         (SELECT count(*) FROM inscripciones WHERE partido_id = p.id)::int AS inscriptas,
         EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $2) AS "yaEstoy"
       FROM partidos p
       WHERE p.id = $1
       FOR UPDATE`,
      [id, req.usuariaId],
    );
    const p = rows[0];

    let rechazo = null; // [status, message] if she can't join
    if (!p) {
      rechazo = [404, 'Partido no encontrado'];
    } else if (p.estado === 'cancelado') {
      rechazo = [409, 'El partido fue cancelado'];
    } else if (p.empezo) {
      rechazo = [409, 'El partido ya empezó'];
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
      [id, req.usuariaId],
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
  // Once it started the team is set (and later it's who the result counts for)
  if (partido.empezo) {
    return res.status(409).json({ error: 'El partido ya empezó' });
  }
  const yo = partido.jugadoras.find((j) => j.id === req.usuariaId);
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
    [partido.id, req.usuariaId],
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
  if (organizadora?.id !== req.usuariaId) {
    return res
      .status(403)
      .json({ error: 'Solo la organizadora puede cancelar el partido' });
  }
  if (partido.empezo) {
    return res.status(409).json({ error: 'El partido ya empezó' });
  }

  await pool.query("UPDATE partidos SET estado = 'cancelado' WHERE id = $1", [
    partido.id,
  ]);
  res.json(await partidoDeLaRuta(req));
});

// ---------- Result of a played match ----------
// Any player of the match can record it. While it's pending, any player can also
// correct it: the correction replaces it and now the OTHER pair has to confirm it.
// Once confirmed (by the other pair, or automatically after 3 days) it can't change.
// Body: { parejas: { "<player id>": "A" | "B", ... }, sets: [[6, 4], [3, 6], [10, 8]] }
// - parejas: the pair of each player WITH an account. The "Amiga" spots fill the
//   free places of each pair, so each pair can have at most 2 players with an account.
// - sets: [games of pair A, games of pair B], checked by validarSets (resultados.js)
app.post('/api/partidos/:id/resultado', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  if (!partido.jugadoras.some((j) => j.id === req.usuariaId)) {
    return res.status(403).json({ error: 'Solo las jugadoras del partido pueden cargar el resultado' });
  }
  if (partido.estado === 'cancelado') {
    return res.status(409).json({ error: 'El partido fue cancelado' });
  }
  if (!partido.empezo) {
    return res.status(409).json({ error: 'El partido todavía no se jugó' });
  }
  if (partido.anotadas < 4) {
    return res.status(409).json({ error: 'El partido no estaba completo' });
  }
  if (partido.resultado?.confirmado) {
    return res.status(409).json({ error: 'El resultado ya está confirmado' });
  }

  const { parejas, sets } = req.body ?? {};

  // Every player with an account gets exactly one pair, and nobody else
  const reales = partido.jugadoras.filter((j) => typeof j.id === 'number');
  const asignadas = parejas && typeof parejas === 'object' ? parejas : {};
  const todasAsignadas = reales.every((j) => ['A', 'B'].includes(asignadas[j.id]));
  const sinExtras = Object.keys(asignadas).length === reales.length;
  if (!todasAsignadas || !sinExtras) {
    return res.status(400).json({ error: 'Elegí la pareja de cada jugadora' });
  }
  const enA = reales.filter((j) => asignadas[j.id] === 'A').length;
  if (enA > 2 || reales.length - enA > 2) {
    return res.status(400).json({ error: 'Cada pareja tiene 2 jugadoras' });
  }

  const resultado = validarSets(sets);
  if (resultado.error) {
    return res.status(400).json({ error: resultado.error });
  }

  // If the other pair has nobody with an account (only "Amiga" spots), there's
  // nobody to ask: it's confirmed right away.
  const miPareja = asignadas[req.usuariaId];
  const hayQuienConfirme = reales.some((j) => asignadas[j.id] !== miPareja);

  // Pairs + result saved together (transaction): never one without the other
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    for (const j of reales) {
      await cliente.query(
        'UPDATE inscripciones SET pareja = $1 WHERE partido_id = $2 AND usuaria_id = $3',
        [asignadas[j.id], partido.id, j.id],
      );
    }
    // "Upsert": insert, or if this match already has a result, replace it (a correction).
    // A correction restarts the confirmation (and the 3 days).
    await cliente.query(
      `INSERT INTO resultados (partido_id, sets, ganadora, cargado_por, confirmado_en)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN NULL ELSE now() END)
       ON CONFLICT (partido_id) DO UPDATE
         SET sets = EXCLUDED.sets,
             ganadora = EXCLUDED.ganadora,
             cargado_por = EXCLUDED.cargado_por,
             actualizado_en = now(),
             confirmado_por = NULL,
             confirmado_en = EXCLUDED.confirmado_en`,
      [partido.id, JSON.stringify(sets), resultado.ganadora, req.usuariaId, hayQuienConfirme],
    );
    await cliente.query('COMMIT');
  } catch (err) {
    await cliente.query('ROLLBACK');
    throw err;
  } finally {
    cliente.release();
  }

  res.status(201).json(await partidoDeLaRuta(req));
});

// Confirm: a player of the pair that did NOT record the result says it's right
app.post('/api/partidos/:id/resultado/confirmar', async (req, res) => {
  const partido = await partidoDeLaRuta(req);
  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }
  const yo = partido.jugadoras.find((j) => j.id === req.usuariaId);
  if (!yo) {
    return res.status(403).json({ error: 'Solo las jugadoras del partido pueden confirmar el resultado' });
  }
  const resultado = partido.resultado;
  if (!resultado) {
    return res.status(409).json({ error: 'Todavía no hay resultado para confirmar' });
  }
  if (resultado.confirmado) {
    return res.status(409).json({ error: 'El resultado ya está confirmado' });
  }
  if (yo.pareja === resultado.cargadoPorPareja) {
    return res.status(403).json({ error: 'Lo tiene que confirmar la otra pareja' });
  }

  await pool.query(
    'UPDATE resultados SET confirmado_por = $1, confirmado_en = now() WHERE partido_id = $2',
    [req.usuariaId, partido.id],
  );
  res.json(await partidoDeLaRuta(req));
});

// ---------- Ranking ----------
// Players of a category with at least one recorded result, best first.
// Points: 3 per match won, 1 per match lost (playing also counts). Only confirmed results.
// RANK() gives the same position to ties (same points and same wins): 1, 2, 3, 3, 3, 6...
async function rankingDeCategoria(categoria) {
  const { rows } = await pool.query(
    `SELECT
       u.id,
       u.nombre,
       count(*)::int AS jugados,
       count(*) FILTER (WHERE i.pareja = r.ganadora)::int AS ganados,
       (3 * count(*) FILTER (WHERE i.pareja = r.ganadora)
          + count(*) FILTER (WHERE i.pareja <> r.ganadora))::int AS puntos,
       RANK() OVER (
         ORDER BY 3 * count(*) FILTER (WHERE i.pareja = r.ganadora)
                    + count(*) FILTER (WHERE i.pareja <> r.ganadora) DESC,
                  count(*) FILTER (WHERE i.pareja = r.ganadora) DESC
       )::int AS puesto
     FROM usuarias u
     JOIN inscripciones i ON i.usuaria_id = u.id
     JOIN resultados_estado r ON r.partido_id = i.partido_id AND r.confirmado
     JOIN partidos p ON p.id = i.partido_id AND p.estado <> 'cancelado'
     WHERE u.categoria = $1
     GROUP BY u.id
     ORDER BY puesto, u.nombre`,
    [categoria],
  );
  return rows;
}

// ---------- Profile of the logged-in player ----------
// The frontend also calls it when it opens, to know who is logged in (or get 401).
app.get('/api/yo', async (req, res) => {
  const yo = await datosDeUsuaria(req.usuariaId);

  // Matches I'm in, not cancelled, that haven't started.
  // AHORA_EN_TANDIL is "now" in Tandil time, the same way fecha_hora is stored.
  // buscarPartidos already orders them soonest first.
  const proximos = await buscarPartidos(
    `p.estado <> 'cancelado'
     AND p.fecha_hora > ${AHORA_EN_TANDIL}
     AND EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $1)`,
    [req.usuariaId],
  );

  // Matches I played (full, not cancelled) that still have no result: to remind me
  const sinResultado = await buscarPartidos(
    `p.estado <> 'cancelado'
     AND p.fecha_hora <= ${AHORA_EN_TANDIL}
     AND NOT EXISTS (SELECT 1 FROM resultados WHERE partido_id = p.id)
     AND EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $1)`,
    [req.usuariaId],
  );

  // Matches I played that have a result: my history, most recent first
  // (buscarPartidos orders oldest first, so we reverse it)
  const jugados = await buscarPartidos(
    `p.estado <> 'cancelado'
     AND EXISTS (SELECT 1 FROM resultados WHERE partido_id = p.id)
     AND EXISTS (SELECT 1 FROM inscripciones
                 WHERE partido_id = p.id AND usuaria_id = $1)`,
    [req.usuariaId],
  );

  // Pending results that I have to confirm (I'm in the pair that didn't record it)
  const paraConfirmar = await buscarPartidos(
    `p.estado <> 'cancelado'
     AND EXISTS (SELECT 1
                 FROM resultados_estado r
                 JOIN inscripciones mia ON mia.partido_id = r.partido_id
                                       AND mia.usuaria_id = $1
                 WHERE r.partido_id = p.id
                   AND NOT r.confirmado
                   AND mia.pareja <> r.pareja_que_cargo)`,
    [req.usuariaId],
  );

  const ranking = await rankingDeCategoria(yo.categoria);
  const miFila = ranking.find((r) => r.id === yo.id);

  res.json({
    ...yo,
    // If I have no results yet: 0 matches and no position (null)
    stats: {
      partidos: miFila?.jugados ?? 0,
      ganados: miFila?.ganados ?? 0,
      ranking: miFila?.puesto ?? null,
    },
    ranking,
    proximos,
    // Only the full ones: a match that wasn't complete can't have a result
    sinResultado: sinResultado.filter((p) => p.anotadas === 4),
    jugados: jugados.reverse(),
    paraConfirmar,
  });
});

// Edit my profile: name, category and position.
// PUT = "replace these values" (we send the three, even the ones that didn't change).
app.put('/api/yo', async (req, res) => {
  const datos = req.body ?? {};
  const error = validarDatosDeJugadora(datos);
  if (error) {
    return res.status(400).json({ error });
  }
  await pool.query(
    // An empty telefono deletes it (it's optional)
    'UPDATE usuarias SET nombre = $1, categoria = $2, posicion = $3, telefono = $4 WHERE id = $5',
    [
      datos.nombre.trim(),
      datos.categoria,
      datos.posicion,
      normalizarTelefono(datos.telefono).telefono,
      req.usuariaId,
    ],
  );
  res.json(await datosDeUsuaria(req.usuariaId));
});

// ---------- Account: change email or password ----------
// Both ask for the current password: having the session open (e.g. an unlocked
// phone) shouldn't be enough to take over the account.
async function contrasenaActualCorrecta(usuariaId, contrasena) {
  if (typeof contrasena !== 'string' || contrasena.length > 200) return false;
  const { rows } = await pool.query('SELECT password_hash FROM usuarias WHERE id = $1', [usuariaId]);
  return verificarContrasena(contrasena, rows[0].password_hash);
}

app.put('/api/yo/email', limiteContrasena, async (req, res) => {
  const { email, contrasenaActual } = req.body ?? {};
  if (!esEmailValido(email)) {
    return res.status(400).json({ error: 'El email no es válido' });
  }
  if (!(await contrasenaActualCorrecta(req.usuariaId, contrasenaActual))) {
    return res.status(403).json({ error: 'La contraseña actual no es correcta' });
  }
  try {
    await pool.query('UPDATE usuarias SET email = $1 WHERE id = $2', [
      email.trim().toLowerCase(),
      req.usuariaId,
    ]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ya hay una cuenta con ese email' });
    }
    throw err;
  }
  res.json(await datosDeUsuaria(req.usuariaId));
});

app.put('/api/yo/contrasena', limiteContrasena, async (req, res) => {
  const { contrasenaActual, contrasenaNueva } = req.body ?? {};
  if (!esContrasenaValida(contrasenaNueva)) {
    return res.status(400).json({ error: 'La contraseña nueva tiene que tener al menos 8 caracteres' });
  }
  if (!(await contrasenaActualCorrecta(req.usuariaId, contrasenaActual))) {
    return res.status(403).json({ error: 'La contraseña actual no es correcta' });
  }
  const hash = await hashearContrasena(contrasenaNueva);
  await pool.query('UPDATE usuarias SET password_hash = $1 WHERE id = $2', [hash, req.usuariaId]);
  // Other devices where she was logged in have to log in again with the new password
  await cerrarOtrasSesiones(req, req.usuariaId);
  res.status(204).end();
});

// Any other /api address: JSON 404 (and not the app's page, see below)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'No encontrado' });
});

// ---------- The frontend (only online) ----------
// Online there's no Vite: `npm run build` turns the React app into plain files in
// frontend/dist, and Express sends them. Everything lives on one address, so the
// login cookie works without CORS. On your computer Vite (port 5173) still does this.
if (PRODUCCION) {
  const carpetaFrontend = fileURLToPath(new URL('../frontend/dist', import.meta.url));
  app.use(express.static(carpetaFrontend));
  // A shared match link: the same index.html, but with that match's data in the
  // preview tags (see vistaPrevia.js). We read the file once, when the server starts.
  const plantilla = readFileSync(`${carpetaFrontend}/index.html`, 'utf8');
  app.get('/partidos/:id', async (req, res) => {
    const partido = await partidoDeLaRuta(req);
    if (!partido) return res.send(plantilla); // React shows "Este partido no existe"
    const url = `${req.protocol}://${req.get('host')}/partidos/${partido.id}`;
    res.send(htmlConVistaPrevia(plantilla, partido, url));
  });
  // Addresses like /perfil or /partidos/3 aren't files: we send index.html and
  // React Router shows the right screen. ("/{*resto}" = any path, Express 5 syntax)
  app.get('/{*resto}', (req, res) => {
    res.sendFile('index.html', { root: carpetaFrontend });
  });
}

// Online, Render chooses the port and passes it in PORT
const PUERTO = process.env.PORT ?? 3000;
app.listen(PUERTO, () => console.log(`Servidor en el puerto ${PUERTO}`));
