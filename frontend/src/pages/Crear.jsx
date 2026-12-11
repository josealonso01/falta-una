import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = [
  { valor: 'drive', texto: 'Drive' },
  { valor: 'reves', texto: 'Revés' },
  { valor: 'indistinto', texto: 'Indistinto' },
];
const MAX_NOTA = 300;

// Today's date as "YYYY-MM-DD" (the format <input type="date"> uses)
function hoyIso() {
  return new Date().toLocaleDateString('en-CA');
}

export default function Crear() {
  const navigate = useNavigate();

  // One piece of state per field: this is a "controlled form"
  const [club, setClub] = useState('');
  const [direccion, setDireccion] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [cancha, setCancha] = useState('');
  const [precio, setPrecio] = useState('');
  const [categoria, setCategoria] = useState('');
  const [faltan, setFaltan] = useState(1);
  const [posicionBuscada, setPosicionBuscada] = useState('indistinto');
  const [nota, setNota] = useState('');

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  async function publicar(evento) {
    evento.preventDefault(); // stops the browser from reloading the page
    setError(null);

    if (!categoria) {
      setError('Elegí una categoría');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch('/api/partidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          club,
          direccion,
          fecha,
          hora,
          cancha,
          precio,
          categoria,
          faltan,
          posicionBuscada,
          nota,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? 'No se pudo publicar el partido');
        return;
      }
      navigate(`/partidos/${data.id}`);
    } catch {
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="app con-acciones">
      <header className="header-pantalla">
        <Link to="/" className="boton-redondo" aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">Crear partido</h1>
      </header>

      <form id="form-crear" className="formulario" onSubmit={publicar}>
        <div className="campo">
          <label htmlFor="club">Club</label>
          <input
            id="club"
            placeholder="Ej.: Club Pádel Norte"
            value={club}
            onChange={(e) => setClub(e.target.value)}
            required
          />
        </div>

        <div className="campo">
          <label htmlFor="direccion">Dirección (opcional)</label>
          <input
            id="direccion"
            placeholder="Ej.: Av. Santamarina 1250"
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
          />
        </div>

        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="dia">Día</label>
            <input
              id="dia"
              type="date"
              min={hoyIso()}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>
          <div className="campo">
            <label htmlFor="hora">Hora</label>
            <input
              id="hora"
              type="time"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Optional: left empty, the match shows "A confirmar" */}
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="cancha">Cancha (opcional)</label>
            <input
              id="cancha"
              placeholder="Ej.: 2 · techada"
              maxLength={40}
              value={cancha}
              onChange={(e) => setCancha(e.target.value)}
            />
          </div>
          <div className="campo">
            <label htmlFor="precio">Precio por persona (opcional)</label>
            <input
              id="precio"
              inputMode="numeric"
              placeholder="Ej.: 8500"
              maxLength={10}
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </div>
        </div>

        <fieldset>
          <legend>Categoría</legend>
          <div className="opciones-categoria">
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
        </fieldset>

        <fieldset>
          <legend>¿Cuántas faltan?</legend>
          <div className="segmentado">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={n === faltan ? 'activo' : ''}
                aria-pressed={n === faltan}
                onClick={() => setFaltan(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Posición que buscás</legend>
          <div className="opciones-posicion">
            {POSICIONES.map((p) => (
              <button
                key={p.valor}
                type="button"
                className={p.valor === posicionBuscada ? 'activo' : ''}
                aria-pressed={p.valor === posicionBuscada}
                onClick={() => setPosicionBuscada(p.valor)}
              >
                {p.texto}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="campo">
          <label htmlFor="nota">Nota (opcional)</label>
          <textarea
            id="nota"
            placeholder="Ej.: partido tranqui, llevamos pelotas nuevas"
            maxLength={MAX_NOTA}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <span className="contador">
            {nota.length}/{MAX_NOTA}
          </span>
        </div>
      </form>

      <div className="barra-acciones">
        <div className="barra-acciones-contenido columna">
          {error && (
            <p className="error-form" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            form="form-crear"
            className="boton-grande"
            disabled={enviando}
          >
            {enviando ? 'Publicando...' : 'Publicar partido'}
          </button>
        </div>
      </div>
    </main>
  );
}
