import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import BarraInferior from '../components/BarraInferior.jsx';
import { useSesion } from '../sesion.js';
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
  const { usuaria, salir } = useSesion();
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/yo')
      .then((res) => {
        // e.g. 401 if the session expired: we don't try to show {error} as a profile
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => setPerfil(data))
      .catch(() => setError('No se pudo cargar tu perfil'))
      .finally(() => setCargando(false));
  }, []);

  async function cerrarSesion() {
    await salir();
    navigate('/login', { replace: true });
  }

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
                const soyYo = r.id === usuaria.id;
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

          <button
            type="button"
            className="boton-grande secundario cerrar-sesion"
            onClick={cerrarSesion}
          >
            Cerrar sesión
          </button>
        </div>
      )}

      <BarraInferior />
    </main>
  );
}
