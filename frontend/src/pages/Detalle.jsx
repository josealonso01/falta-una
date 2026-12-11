import { Link, useParams } from 'react-router-dom';

// Provisorio: se completa en la etapa 3.
export default function Detalle() {
  const { id } = useParams();

  return (
    <main className="app">
      <header className="header-pantalla">
        <Link to="/" className="boton-redondo" aria-label="Volver">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="titulo-pantalla">Partido #{id}</span>
      </header>
      <p className="vacio">Acá va a ir el detalle del partido.</p>
    </main>
  );
}
