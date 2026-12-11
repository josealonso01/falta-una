import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

// Test data (prices and addresses are made up). Will move to PostgreSQL in a later stage.
// posicion / posicionBuscada: 'drive' | 'reves' | 'indistinto'
const partidos = [
  {
    id: 1,
    club: 'Club Pádel Norte',
    direccion: 'Av. Santamarina 1250, Tandil',
    fecha: '2026-12-11T19:30',
    horaFin: '21:00',
    cancha: 'Cancha 2 · techada',
    precioPorPersona: 9000,
    categoria: '6ta',
    posicionBuscada: 'reves',
    nota: 'Partido tranqui pero competitivo. Llevamos pelotas nuevas, después tomamos algo en el club.',
    jugadoras: [
      { nombre: 'Caro L.', posicion: 'drive', organiza: true },
      { nombre: 'Mica P.', posicion: 'reves' },
      { nombre: 'Sofi R.', posicion: 'drive' },
    ],
  },
  {
    id: 2,
    club: 'Complejo La Movediza',
    direccion: 'Quintana 480, Tandil',
    fecha: '2026-12-12T18:00',
    horaFin: '19:30',
    cancha: 'Cancha 1 · descubierta',
    precioPorPersona: 7500,
    categoria: '7ma',
    posicionBuscada: 'indistinto',
    nota: '',
    jugadoras: [
      { nombre: 'Lu M.', posicion: 'reves', organiza: true },
      { nombre: 'Agus T.', posicion: 'drive' },
    ],
  },
  {
    id: 3,
    club: 'Pádel del Centro',
    direccion: 'Pinto 735, Tandil',
    fecha: '2026-12-13T10:00',
    horaFin: '11:30',
    cancha: 'Cancha 3 · techada',
    precioPorPersona: 8500,
    categoria: '6ta',
    posicionBuscada: 'drive',
    nota: 'Buscamos alguien que juegue de drive, nivel parejo.',
    jugadoras: [
      { nombre: 'Vale G.', posicion: 'reves', organiza: true },
      { nombre: 'Flor D.', posicion: 'drive' },
      { nombre: 'Juli S.', posicion: 'reves' },
    ],
  },
  {
    id: 4,
    club: 'Club Pádel Norte',
    direccion: 'Av. Santamarina 1250, Tandil',
    fecha: '2026-12-14T17:00',
    horaFin: '18:30',
    cancha: 'Cancha 1 · techada',
    precioPorPersona: 9000,
    categoria: '5ta',
    posicionBuscada: 'indistinto',
    nota: 'Recién arranco a armar, ¡sumate!',
    jugadoras: [{ nombre: 'Pau B.', posicion: 'drive', organiza: true }],
  },
];

// "anotadas" is derived from the players list, so the two can never disagree.
function conAnotadas(partido) {
  return { ...partido, anotadas: partido.jugadoras.length };
}

app.get('/api/partidos', (req, res) => {
  res.json(partidos.map(conAnotadas));
});

app.get('/api/partidos/:id', (req, res) => {
  const id = Number(req.params.id);
  const partido = partidos.find((p) => p.id === id);

  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }

  res.json(conAnotadas(partido));
});

// ---------- Create a match ----------
const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = ['drive', 'reves', 'indistinto'];

// Until we have login (stage 8), every match is created by this fixed user.
const USUARIA_ACTUAL = { nombre: 'Josefina A.', posicion: 'drive' };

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

app.post('/api/partidos', (req, res) => {
  const datos = req.body ?? {};
  const error = validarPartido(datos);
  if (error) {
    return res.status(400).json({ error });
  }

  // The organizer takes one spot. Until there's login, the spots that are
  // already filled (besides hers) are placeholder friends.
  const ocupadas = 4 - datos.faltan;
  const jugadoras = [{ ...USUARIA_ACTUAL, organiza: true }];
  for (let i = 1; i < ocupadas; i++) {
    jugadoras.push({ nombre: `Amiga ${i}`, posicion: 'indistinto' });
  }

  const nuevo = {
    id: Math.max(0, ...partidos.map((p) => p.id)) + 1,
    club: datos.club.trim(),
    direccion: (datos.direccion ?? '').trim(),
    fecha: `${datos.fecha}T${datos.hora}`,
    horaFin: sumarMinutos(datos.hora, 90),
    cancha: 'A confirmar',
    precioPorPersona: null,
    categoria: datos.categoria,
    posicionBuscada: datos.posicionBuscada,
    nota: (datos.nota ?? '').trim(),
    jugadoras,
  };

  partidos.push(nuevo);
  res.status(201).json(conAnotadas(nuevo));
});

app.listen(3000, () =>
  console.log('Servidor en http://localhost:3000'),
);
