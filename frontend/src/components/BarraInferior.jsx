import { NavLink } from 'react-router-dom';

export default function BarraInferior() {
  return (
    <nav className="barra-inferior">
      <div className="barra-inferior-contenido">
        <NavLink to="/" end>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M5.5 6.5c3 2 3 9 0 11M18.5 6.5c-3 2-3 9 0 11" />
          </svg>
          Partidos
        </NavLink>
        <NavLink to="/crear">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <path d="M12 8v8M8 12h8" />
          </svg>
          Crear
        </NavLink>
        <NavLink to="/perfil">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
          Perfil
        </NavLink>
      </div>
    </nav>
  );
}
