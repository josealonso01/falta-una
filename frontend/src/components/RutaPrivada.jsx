import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSesion } from '../sesion.js';

// Wraps the screens that need a logged-in player (see App.jsx).
// - While we still don't know if there's a session: "Cargando..."
// - If there isn't one: we send her to /login, remembering where she wanted to go
// - If there is: <Outlet /> shows the screen of the current route
export default function RutaPrivada() {
  const { usuaria, cargando } = useSesion();
  const location = useLocation();

  if (cargando) {
    return (
      <main className="app">
        <p>Cargando...</p>
      </main>
    );
  }
  if (!usuaria) {
    return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  }
  return <Outlet />;
}
