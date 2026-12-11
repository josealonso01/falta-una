import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSesion } from '../sesion.js';

const MIN_CONTRASENA = 8;

// Sends a PUT with JSON and returns { ok, data }. Both forms on this screen use it.
async function enviar(url, cuerpo) {
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  // 204 = done, without a body to read
  const data = res.status === 204 ? null : await res.json();
  return { ok: res.ok, data };
}

function CambiarEmail() {
  const { usuaria, entrar } = useSesion();
  const [email, setEmail] = useState('');
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null); // { tipo: 'error' | 'ok', texto }

  async function guardar(evento) {
    evento.preventDefault();
    setMensaje(null);
    setEnviando(true);
    try {
      const { ok, data } = await enviar('/api/yo/email', { email, contrasenaActual });
      if (!ok) {
        setMensaje({ tipo: 'error', texto: data.error ?? 'No se pudo cambiar el email' });
        return;
      }
      entrar(data); // the session now has the new email
      setEmail('');
      setContrasenaActual('');
      setMensaje({ tipo: 'ok', texto: 'Listo, cambiaste tu email.' });
    } catch {
      setMensaje({ tipo: 'error', texto: 'No se pudo conectar con el servidor' });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="formulario tarjeta-form" onSubmit={guardar}>
      <h2 className="h2-seccion">Email</h2>
      <p className="ayuda">
        Ahora: <strong>{usuaria.email}</strong>
      </p>
      <div className="campo">
        <label htmlFor="email-nuevo">Email nuevo</label>
        <input
          id="email-nuevo"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="campo">
        <label htmlFor="contrasena-email">Tu contraseña actual</label>
        <input
          id="contrasena-email"
          type="password"
          autoComplete="current-password"
          value={contrasenaActual}
          onChange={(e) => setContrasenaActual(e.target.value)}
          required
        />
      </div>
      {mensaje && (
        <p className={mensaje.tipo === 'ok' ? 'ok-form' : 'error-form'} role="status">
          {mensaje.texto}
        </p>
      )}
      <button type="submit" className="boton-grande" disabled={enviando}>
        {enviando ? 'Guardando...' : 'Cambiar email'}
      </button>
    </form>
  );
}

function CambiarContrasena() {
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [contrasenaNueva, setContrasenaNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  async function guardar(evento) {
    evento.preventDefault();
    setMensaje(null);
    // Typing it twice avoids locking yourself out because of a typo
    if (contrasenaNueva !== repetida) {
      setMensaje({ tipo: 'error', texto: 'Las dos contraseñas nuevas no coinciden' });
      return;
    }
    setEnviando(true);
    try {
      const { ok, data } = await enviar('/api/yo/contrasena', { contrasenaActual, contrasenaNueva });
      if (!ok) {
        setMensaje({ tipo: 'error', texto: data.error ?? 'No se pudo cambiar la contraseña' });
        return;
      }
      setContrasenaActual('');
      setContrasenaNueva('');
      setRepetida('');
      setMensaje({
        tipo: 'ok',
        texto: 'Listo, cambiaste tu contraseña. Se cerró tu sesión en los otros dispositivos.',
      });
    } catch {
      setMensaje({ tipo: 'error', texto: 'No se pudo conectar con el servidor' });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="formulario tarjeta-form" onSubmit={guardar}>
      <h2 className="h2-seccion">Contraseña</h2>
      <div className="campo">
        <label htmlFor="contrasena-actual">Contraseña actual</label>
        <input
          id="contrasena-actual"
          type="password"
          autoComplete="current-password"
          value={contrasenaActual}
          onChange={(e) => setContrasenaActual(e.target.value)}
          required
        />
      </div>
      <div className="campo">
        <label htmlFor="contrasena-nueva">Contraseña nueva</label>
        <input
          id="contrasena-nueva"
          type="password"
          autoComplete="new-password"
          minLength={MIN_CONTRASENA}
          value={contrasenaNueva}
          onChange={(e) => setContrasenaNueva(e.target.value)}
          required
        />
        <span className="ayuda">Al menos {MIN_CONTRASENA} caracteres</span>
      </div>
      <div className="campo">
        <label htmlFor="contrasena-repetida">Repetí la contraseña nueva</label>
        <input
          id="contrasena-repetida"
          type="password"
          autoComplete="new-password"
          value={repetida}
          onChange={(e) => setRepetida(e.target.value)}
          required
        />
      </div>
      {mensaje && (
        <p className={mensaje.tipo === 'ok' ? 'ok-form' : 'error-form'} role="status">
          {mensaje.texto}
        </p>
      )}
      <button type="submit" className="boton-grande" disabled={enviando}>
        {enviando ? 'Guardando...' : 'Cambiar contraseña'}
      </button>
    </form>
  );
}

export default function Cuenta() {
  return (
    <main className="app acceso">
      <header className="header-pantalla">
        <Link to="/perfil/editar" className="boton-redondo" aria-label="Volver">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">Email y contraseña</h1>
      </header>

      <div className="cuenta-formularios">
        <CambiarEmail />
        <CambiarContrasena />
      </div>
    </main>
  );
}
