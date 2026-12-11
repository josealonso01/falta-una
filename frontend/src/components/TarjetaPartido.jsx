import { Link } from 'react-router-dom';

function formatearFecha(f) {
  return new Date(f).toLocaleString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export default function TarjetaPartido({ partido }) {
  const faltan = 4 - partido.anotadas;

  return (
    <Link to={`/partidos/${partido.id}`} className="card">
      <div className="card-top">
        <div>
          <h2>{partido.club}</h2>
          <p className="fecha">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 11h18" />
            </svg>
            {formatearFecha(partido.fecha)}
          </p>
        </div>
        <span className="chip">{partido.categoria}</span>
      </div>
      <div className="card-bottom">
        <div className="lugares">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={i < partido.anotadas ? 'dot lleno' : 'dot'} />
          ))}
          <span className="faltan">
            {faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}
          </span>
        </div>
        <span className="boton">Sumarme</span>
      </div>
    </Link>
  );
}
