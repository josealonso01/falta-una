import { useEffect, useState } from 'react';
import { SesionContext } from './sesion.js';

// Keeps who is logged in and shares it with the whole app (see sesion.js)
export default function SesionProvider({ children }) {
  const [usuaria, setUsuaria] = useState(null);
  const [cargando, setCargando] = useState(true);

  // When the app opens we ask "who am I?". The browser sends the cookie by itself:
  // if the session is valid we get the profile, if not a 401.
  useEffect(() => {
    fetch('/api/yo')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) =>
        setUsuaria(
          data && {
            id: data.id,
            nombre: data.nombre,
            email: data.email,
            categoria: data.categoria,
            posicion: data.posicion,
            telefono: data.telefono,
          },
        ),
      )
      .catch(() => setUsuaria(null))
      .finally(() => setCargando(false));
  }, []);

  async function salir() {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } finally {
      // Even if the request fails, on this device we act as logged out
      setUsuaria(null);
    }
  }

  return (
    <SesionContext.Provider value={{ usuaria, cargando, entrar: setUsuaria, salir }}>
      {children}
    </SesionContext.Provider>
  );
}
