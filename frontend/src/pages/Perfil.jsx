import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import BarraInferior from '../components/BarraInferior.jsx';
import { USUARIA_ACTUAL_ID } from '../usuariaActual.js';
import { formatearCuando } from '../fechas.js';

const POSICIONES = { drive: 'Drive', reves: 'Revés', indistinto: 'Indistinto' };

function EstadoPartido({ anotadas }) {
  const faltan = 4 - anotadas;
  if (faltan === 0) return <span className="estado completo">Completo</span>;
  return (
    <span className="estado">{faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}</span>
  );
}

export default function Perfil() {
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('http://localhost:3000/api/yo')
      .then((res) => res.json())
      .then((data) => setPerfil(data))
      .catch(() => setError('No se pudo conectar con el servidor'))
      .finally(() => setCargando(false));
  }, []);

  return (
    <main className="app con-barra">
      {cargando && <p>Cargando...</p>}
      {error && <p className="vacio">{error}</p>}

      {perfil && (
        <div className="perfil">
          <section className="perfil-cabecera">
            <Avatar nombre={perfil.nombre} grande />
            <h1 className="h1-detalle">{perfil.nombre}</h1>
            <div className="perfil-chips">
              <span className="chip">{perfil.categoria} categoría</span>
              <span className="chip neutro">{POSICIONES[perfil.posicion]}</span>
            </div>
          </section>

          <section className="stats">
            <div className="stat">
              <strong>{perfil.stats.partidos}</strong>
              <span>Partidos</span>
            </div>
            <div className="stat">
              <strong>{perfil.stats.ganados}</strong>
              <span>Ganados</span>
            </div>
            <div className="stat">
              <strong className="acento">#{perfil.stats.ranking}</strong>
              <span>Ranking</span>
            </div>
          </section>

          <section>
            <h2 className="h2-seccion">Mis próximos partidos</h2>
            {perfil.proximos.length === 0 ? (
              <p className="vacio">
                No estás anotada en ningún partido.{' '}
                <Link to="/" className="link">
                  Buscá uno
                </Link>
              </p>
            ) : (
              <div className="proximos">
                {perfil.proximos.map((p) => (
                  <Link key={p.id} to={`/partidos/${p.id}`} className="proximo">
                    <div>
                      <strong>{p.club}</strong>
                      <span>{formatearCuando(p.fecha)}</span>
                    </div>
                    <EstadoPartido anotadas={p.anotadas} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="h2-seccion">Ranking entre amigas · {perfil.categoria}</h2>
            <ol className="ranking">
              {perfil.ranking.map((r, i) => {
                const soyYo = r.id === USUARIA_ACTUAL_ID;
                return (
                  <li key={r.id} className={soyYo ? 'vos' : ''}>
                    <span className="puesto">{i + 1}</span>
                    <span className="nombre">{soyYo ? 'Vos' : r.nombre}</span>
                    <span className="puntos">{r.puntos} pts</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      )}

      <BarraInferior />
    </main>
  );
}
