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

app.listen(3000, () =>
  console.log('Servidor en http://localhost:3000'),
);
