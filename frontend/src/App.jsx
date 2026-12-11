import { Routes, Route } from 'react-router-dom';
import Inicio from './pages/Inicio.jsx';
import Detalle from './pages/Detalle.jsx';
import Crear from './pages/Crear.jsx';
import Perfil from './pages/Perfil.jsx';
import './App.css';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/partidos/:id" element={<Detalle />} />
      <Route path="/crear" element={<Crear />} />
      <Route path="/perfil" element={<Perfil />} />
    </Routes>
  );
}
