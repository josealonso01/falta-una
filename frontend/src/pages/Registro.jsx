import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.js';

const CATEGORIAS = ['8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra'];
const POSICIONES = [
  { valor: 'drive', texto: 'Drive' },
  { valor: 'reves', texto: 'Revés' },
  { valor: 'indistinto', texto: 'Indistinto' },
];
const MIN_CONTRASENA = 8;

export default function Registro() {
  const { usuaria, entrar } = useSesion();
  const navigate = useNavigate();
  const location = useLocation();
  // Where to go after signing up: the match she came from (shared link), or Inicio
  const destino = location.state?.desde ?? '/';

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [categoria, setCategoria] = useState('');
  const [posicion, setPosicion] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  if (usuaria) {
    return <Navigate to={destino} replace />;
  }

  async function crearCuenta(evento) {
    evento.preventDefault();
    setError(null);

    // The backend checks everything again; these are just to warn earlier
    if (!categoria) {
      setError('Elegí tu categoría');
      return;
    }
    if (!posicion) {
      setError('Elegí tu posición');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch('/api/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, email, contrasena, categoria, posicion, telefono }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'No se pudo crear la cuenta');
        return;
      }
      // Signing up also logs her in (the backend already set the cookie)
      entrar(data);
      navigate(destino, { replace: true });
    } catch {
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="app acceso">
      <header className="header-pantalla">
        <Link to="/login" state={location.state} className="boton-redondo" aria-label="Volver">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">Crear cuenta</h1>
      </header>

      <p className="aviso-comunidad">
        Falta una es una comunidad <strong>solo para mujeres</strong>.
      </p>

      <form className="formulario" onSubmit={crearCuenta}>
        <div className="campo">
          <label htmlFor="nombre">Nombre</label>
          <input
            id="nombre"
            placeholder="Como te conocen tus amigas, ej.: Caro L."
            autoComplete="name"
            maxLength={40}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
          />
        </div>

        <div className="campo">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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

        <div className="campo">
          <label htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            type="password"
            autoComplete="new-password"
            minLength={MIN_CONTRASENA}
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            required
          />
          <span className="ayuda">Al menos {MIN_CONTRASENA} caracteres</span>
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

        {error && (
          <p className="error-form" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="boton-grande" disabled={enviando}>
          {enviando ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p className="acceso-pie">
        ¿Ya tenés cuenta?{' '}
        <Link to="/login" state={location.state} className="link">
          Iniciá sesión
        </Link>
      </p>
    </main>
  );
}
