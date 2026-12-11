import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.js';

const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = [
  { valor: 'drive', texto: 'Drive' },
  { valor: 'reves', texto: 'Revés' },
  { valor: 'indistinto', texto: 'Indistinto' },
];

export default function EditarPerfil() {
  const { usuaria, entrar } = useSesion();
  const navigate = useNavigate();

  // The form starts with my current data (from the session)
  const [nombre, setNombre] = useState(usuaria.nombre);
  const [categoria, setCategoria] = useState(usuaria.categoria);
  const [posicion, setPosicion] = useState(usuaria.posicion);
  const [telefono, setTelefono] = useState(usuaria.telefono ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const cambioCategoria = categoria !== usuaria.categoria;

  async function guardar(evento) {
    evento.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch('/api/yo', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, categoria, posicion, telefono }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'No se pudieron guardar los cambios');
        return;
      }
      // Update the session too, so every screen (e.g. the initials in Inicio) sees it
      entrar(data);
      navigate('/perfil', { replace: true });
    } catch {
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="app con-acciones">
      <header className="header-pantalla">
        <Link to="/perfil" className="boton-redondo" aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">Editar perfil</h1>
      </header>

      <form id="form-perfil" className="formulario" onSubmit={guardar}>
        <div className="campo">
          <label htmlFor="nombre">Nombre</label>
          <input
            id="nombre"
            autoComplete="name"
            maxLength={40}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        </div>

        <div className="campo">
          <label htmlFor="telefono">WhatsApp (opcional)</label>
          <input
            id="telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="249 4123456"
            maxLength={25}
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
          />
          <p className="ayuda">
            Con código de área, sin 0 ni 15. Solo lo ven las jugadoras con cuenta, para
            escribirte por los partidos que organices.
          </p>
        </div>

        <fieldset>
          <legend>Tu categoría</legend>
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
          {cambioCategoria && (
            <p className="ayuda">
              Vas a pasar al ranking de {categoria}, con tus resultados de siempre.
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>Tu posición</legend>
          <div className="opciones-posicion">
            {POSICIONES.map((p) => (
              <button
                key={p.valor}
                type="button"
                className={p.valor === posicion ? 'activo' : ''}
                aria-pressed={p.valor === posicion}
                onClick={() => setPosicion(p.valor)}
              >
                {p.texto}
              </button>
            ))}
          </div>
        </fieldset>
      </form>

      <Link to="/perfil/cuenta" className="link-cuenta">
        Cambiar email o contraseña
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>

      <div className="barra-acciones">
        <div className="barra-acciones-contenido columna">
          {error && (
            <p className="error-form" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            form="form-perfil"
            className="boton-grande"
            disabled={enviando}
          >
            {enviando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>
    </main>
  );
}
