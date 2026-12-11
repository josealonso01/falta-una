import { Link } from 'react-router-dom';

// Provisorio: se completa en la etapa 4.
export default function Crear() {
  return (
    <main className="app">
      <header className="header-pantalla">
        <Link to="/" className="boton-redondo" aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">Crear partido</h1>
      </header>
      <p className="vacio">Acá va a ir el formulario para crear un partido.</p>
    </main>
  );
}
