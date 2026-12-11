import { useEffect, useState } from 'react';
import './App.css';

function formatearFecha(f) {
  return new Date(f).toLocaleString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const CATEGORIAS = ['Todas', '8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];

export default function App() {
  const [partidos, setPartidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [categoria, setCategoria] = useState('Todas');

  const partidosFiltrados = partidos.filter(
    (p) => categoria === 'Todas' || p.categoria === categoria,
  );

  useEffect(() => {
    fetch('http://localhost:3000/api/partidos')
      .then((res) => res.json())
      .then((data) => setPartidos(data))
      .catch(() => setError('No se pudo conectar con el servidor'))
      .finally(() => setCargando(false));
  }, []);

  return (
    <main className="app">
      <header>
        <span className="ciudad">Tandil</span>
        <h1>
          Falta <span>una</span>
        </h1>
        <p className="subtitulo">Partidos que buscan jugadora</p>
      </header>

      <div className="filtros">
        {CATEGORIAS.map((c) => (
          <button
            key={c}
            type="button"
            className={c === categoria ? 'filtro activo' : 'filtro'}
            aria-pressed={c === categoria}
            onClick={() => setCategoria(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {cargando && <p>Cargando...</p>}
      {error && <p style={{ color: '#B83A6B' }}>{error}</p>}

      {!cargando && !error && partidosFiltrados.length === 0 && (
        <p className="vacio">
          No hay partidos en esta categoría todavía. ¡Creá uno!
        </p>
      )}

      <div className="lista">
        {partidosFiltrados.map((p) => {
          const faltan = 4 - p.anotadas;
          return (
            <article key={p.id} className="card">
              <div className="card-top">
                <div>
                  <h2>{p.club}</h2>
                  <p className="fecha">{formatearFecha(p.fecha)}</p>
                </div>
                <span className="chip">{p.categoria}</span>
              </div>
              <div className="card-bottom">
                <div className="lugares">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={i < p.anotadas ? 'dot lleno' : 'dot'}
                    />
                  ))}
                  <span className="faltan">
                    {faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}
                  </span>
                </div>
                <button>Sumarme</button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
