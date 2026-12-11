import { Routes, Route, Navigate } from 'react-router-dom';
import Inicio from './pages/Inicio.jsx';
import Detalle from './pages/Detalle.jsx';
import Crear from './pages/Crear.jsx';
import Perfil from './pages/Perfil.jsx';
import Login from './pages/Login.jsx';
import Registro from './pages/Registro.jsx';
import CargarResultado from './pages/CargarResultado.jsx';
import EditarPerfil from './pages/EditarPerfil.jsx';
import Cuenta from './pages/Cuenta.jsx';
import RutaPrivada from './components/RutaPrivada.jsx';
import './App.css';

export default function App() {
  return (
    <Routes>
      {/* Public: anyone can see them */}
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      {/* A shared match link opens for anyone (Detalle adapts to visitors) */}
      <Route path="/partidos/:id" element={<Detalle />} />

      {/* Private: the routes inside only show if there's a session */}
      <Route element={<RutaPrivada />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/partidos/:id/resultado" element={<CargarResultado />} />
        <Route path="/crear" element={<Crear />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/perfil/editar" element={<EditarPerfil />} />
        <Route path="/perfil/cuenta" element={<Cuenta />} />
      </Route>

      {/* Any other address goes to the start */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
