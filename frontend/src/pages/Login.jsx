import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.js';

export default function Login() {
  const { usuaria, entrar } = useSesion();
  const navigate = useNavigate();
  const location = useLocation();
  // Where she wanted to go before being sent here (RutaPrivada saves it), or Inicio
  const destino = location.state?.desde ?? '/';

  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  // Already logged in: nothing to do here
  if (usuaria) {
    return <Navigate to={destino} replace />;
  }

  async function iniciarSesion(evento) {
    evento.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, contrasena }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'No se pudo iniciar sesión');
        return;
      }
      // The backend already set the cookie; we save who she is and go on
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
      <header className="acceso-marca">
        <span className="ciudad">Tandil</span>
        <h1>
          Falta <span>una</span>
        </h1>
        <p className="subtitulo">Partidos de pádel entre mujeres</p>
      </header>

      <form className="formulario" onSubmit={iniciarSesion}>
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
          <label htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            type="password"
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            required
          />
        </div>

        {error && (
          <p className="error-form" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="boton-grande" disabled={enviando}>
          {enviando ? 'Entrando...' : 'Iniciar sesión'}
        </button>
      </form>

      <p className="acceso-pie">
        ¿Todavía no tenés cuenta?{' '}
        <Link to="/registro" state={location.state} className="link">
          Creá una
        </Link>
      </p>
    </main>
  );
}
