import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import BarraInferior from '../components/BarraInferior.jsx';
import { useSesion } from '../sesion.js';
import { formatearCuando, formatearJugado } from '../fechas.js';

const POSICIONES = { drive: 'Drive', reves: 'Revés', indistinto: 'Indistinto' };

function EstadoPartido({ anotadas }) {
  const faltan = 4 - anotadas;
  if (faltan === 0) return <span className="estado completo">Completo</span>;
  return (
    <span className="estado">{faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}</span>
  );
}

// A played match seen from my side: did I win, and the score with my pair first.
// Sets come as [pair A, pair B]; if I was in B we flip them: [[3,6]] -> "6-3".
function miResultado(partido, miId) {
  const miPareja = partido.jugadoras.find((j) => j.id === miId)?.pareja;
  const { sets, ganadora } = partido.resultado;
  const marcador = sets
    .map(([a, b]) => (miPareja === 'B' ? `${b}-${a}` : `${a}-${b}`))
    .join('  ');
  return { gane: miPareja === ganadora, marcador };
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
            <Link to="/perfil/editar" className="boton-editar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
              </svg>
              Editar perfil
            </Link>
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
              <strong className="acento">
                {perfil.stats.ranking ? `#${perfil.stats.ranking}` : '–'}
              </strong>
              <span>Ranking</span>
            </div>
          </section>

          {perfil.paraConfirmar.length > 0 && (
            <section>
              <h2 className="h2-seccion">Para confirmar</h2>
              <div className="proximos">
                {perfil.paraConfirmar.map((p) => (
                  <Link key={p.id} to={`/partidos/${p.id}`} className="proximo">
                    <div>
                      <strong>{p.club}</strong>
                      <span>
                        {formatearJugado(p.fecha)} · la otra pareja cargó el resultado
                      </span>
                    </div>
                    <span className="estado">Confirmar</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {perfil.sinResultado.length > 0 && (
            <section>
              <h2 className="h2-seccion">Falta cargar el resultado</h2>
              <div className="proximos">
                {perfil.sinResultado.map((p) => (
                  <Link key={p.id} to={`/partidos/${p.id}/resultado`} className="proximo">
                    <div>
                      <strong>{p.club}</strong>
                      <span>{formatearCuando(p.fecha)}</span>
                    </div>
                    <span className="estado">Cargar</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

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
            <h2 className="h2-seccion">Mis partidos jugados</h2>
            {perfil.jugados.length === 0 ? (
              <p className="vacio">Todavía no tenés partidos con resultado.</p>
            ) : (
              <div className="proximos">
                {perfil.jugados.map((p) => {
                  const { gane, marcador } = miResultado(p, usuaria.id);
                  return (
                    <Link key={p.id} to={`/partidos/${p.id}`} className="proximo">
                      <div>
                        <strong>{p.club}</strong>
                        <span>
                          {formatearJugado(p.fecha)} · <span className="marcador-corto">{marcador}</span>
                        </span>
                      </div>
                      {!p.resultado.confirmado ? (
                        <span className="estado">Pendiente</span>
                      ) : (
                        <span className={gane ? 'estado completo' : 'estado perdido'}>
                          {gane ? 'Ganaste' : 'Perdiste'}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="h2-seccion">Ranking entre amigas · {perfil.categoria}</h2>
            {perfil.ranking.length === 0 && (
              <p className="vacio">
                Todavía no hay resultados en tu categoría. Cuando cargues los de tus
                partidos, aparecen acá.
              </p>
            )}
            <ol className="ranking">
              {perfil.ranking.map((r) => {
                const soyYo = r.id === usuaria.id;
                return (
                  <li key={r.id} className={soyYo ? 'vos' : ''}>
                    <span className="puesto">{r.puesto}</span>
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
