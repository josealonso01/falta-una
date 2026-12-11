import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const partidos = [
  {
    id: 1,
    club: 'Club Pádel Norte',
    fecha: '2026-12-11T19:30',
    categoria: '6ta',
    anotadas: 3,
  },
  {
    id: 2,
    club: 'Pádel del Centro',
    fecha: '2026-12-13T10:00',
    categoria: '7ma',
    anotadas: 2,
  },
];

app.get('/api/partidos', (req, res) => {
  res.json(partidos);
});

app.listen(3000, () =>
  console.log('Servidor en http://localhost:3000'),
);

app.get('/api/partidos/:id', (req, res) => {
  const id = Number(req.params.id);
  const partido = partidos.find((p) => p.id === id);

  if (!partido) {
    return res.status(404).json({ error: 'Partido no encontrado' });
  }

  res.json(partido);
});
