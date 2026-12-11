import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TarjetaPartido from '../components/TarjetaPartido.jsx';
import BarraInferior from '../components/BarraInferior.jsx';

const CATEGORIAS = ['Todas', '8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];

export default function Inicio() {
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
    <main className="app con-barra">
      <header className="header-inicio">
        <div>
          <span className="ciudad">Tandil</span>
          <h1>
            Falta <span>una</span>
          </h1>
        </div>
        <Link to="/perfil" className="avatar-chico" aria-label="Mi perfil">
          JA
        </Link>
      </header>
      <p className="subtitulo">Partidos que buscan jugadora</p>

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
        {partidosFiltrados.map((p) => (
          <TarjetaPartido key={p.id} partido={p} />
        ))}
      </div>

      <Link to="/crear" className="boton-flotante">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Crear partido
      </Link>

      <BarraInferior />
    </main>
  );
}
