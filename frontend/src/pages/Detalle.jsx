import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';

const POSICIONES = { drive: 'Drive', reves: 'Revés', indistinto: 'Indistinto' };

// "Hoy, vie 11" / "Mañana, sáb 12" / "Dom 14"
function formatearDia(fechaIso) {
  const fecha = new Date(fechaIso);
  const hoy = new Date();
  const manana = new Date();
  manana.setDate(hoy.getDate() + 1);

  const texto = fecha
    .toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' })
    .replace(',', '');

  if (fecha.toDateString() === hoy.toDateString()) return `Hoy, ${texto}`;
  if (fecha.toDateString() === manana.toDateString()) return `Mañana, ${texto}`;
  return texto[0].toUpperCase() + texto.slice(1);
}

function formatearHora(fechaIso) {
  return new Date(fechaIso).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

function formatearPrecio(precio) {
  if (precio == null) return 'A confirmar';
  return precio.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  });
}

function textoLugarLibre(posicionBuscada) {
  if (posicionBuscada === 'indistinto') return 'Cualquier posición';
  return `Se busca ${POSICIONES[posicionBuscada].toLowerCase()}`;
}

export default function Detalle() {
  const { id } = useParams();
  const [partido, setPartido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`http://localhost:3000/api/partidos/${id}`)
      .then((res) => {
        if (res.status === 404) throw new Error('Este partido no existe.');
        return res.json();
      })
      .then((data) => setPartido(data))
      .catch((err) =>
        setError(
          err.message === 'Este partido no existe.'
            ? err.message
            : 'No se pudo conectar con el servidor',
        ),
      )
      .finally(() => setCargando(false));
  }, [id]);

  const faltan = partido ? 4 - partido.jugadoras.length : 0;

  return (
    <main className="app con-acciones">
      <header className="header-pantalla">
        <Link to="/" className="boton-redondo" aria-label="Volver">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="titulo-pantalla">Partido</span>
      </header>

      {cargando && <p>Cargando...</p>}
      {error && <p className="vacio">{error}</p>}

      {partido && (
        <div className="detalle">
          <section className="detalle-principal">
            <div className="card-top">
              <h1 className="h1-detalle">{partido.club}</h1>
              <span className="chip">{partido.categoria}</span>
            </div>
            <div className="datos">
              <div className="dato">
                <span>Día</span>
                <strong>{formatearDia(partido.fecha)}</strong>
              </div>
              <div className="dato">
                <span>Horario</span>
                <strong>
                  {formatearHora(partido.fecha)} a {partido.horaFin}
                </strong>
              </div>
              <div className="dato">
                <span>Cancha</span>
                <strong>{partido.cancha}</strong>
              </div>
              <div className="dato">
                <span>Por persona</span>
                <strong>{formatearPrecio(partido.precioPorPersona)}</strong>
              </div>
            </div>
            {partido.direccion && (
              <p className="direccion">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
                  <circle cx="12" cy="9" r="2.5" />
                </svg>
                {partido.direccion}
              </p>
            )}
          </section>

          <section>
            <h2 className="h2-seccion">
              Jugadoras ·{' '}
              <span className="acento">
                {faltan === 0 ? 'completo' : faltan === 1 ? 'falta 1' : `faltan ${faltan}`}
              </span>
            </h2>
            <div className="jugadoras">
              {partido.jugadoras.map((j) => (
                <div key={j.nombre} className="jugadora">
                  <Avatar nombre={j.nombre} destacada={j.organiza} />
                  <div>
                    <strong>{j.nombre}</strong>
                    <span>
                      {POSICIONES[j.posicion]}
                      {j.organiza && ' · organiza'}
                    </span>
                  </div>
                </div>
              ))}
              {Array.from({ length: faltan }, (_, i) => (
                <div key={`libre-${i}`} className="jugadora libre">
                  <span className="mas" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                  <div>
                    <strong>Tu lugar</strong>
                    <span>{textoLugarLibre(partido.posicionBuscada)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {partido.nota && (
            <section className="nota">
              <h2>Nota de la organizadora</h2>
              <p>{partido.nota}</p>
            </section>
          )}
        </div>
      )}

      {partido && (
        <div className="barra-acciones">
          <div className="barra-acciones-contenido">
            <button type="button" className="boton-compartir" aria-label="Compartir partido">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
              </svg>
            </button>
            <button type="button" className="boton-grande" disabled={faltan === 0}>
              {faltan === 0 ? 'Partido completo' : 'Sumarme al partido'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
