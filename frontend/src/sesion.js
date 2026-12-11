// Who is logged in, available to every screen.
//
// A React "context" is a value that any component can read without passing it
// through props screen by screen. SesionProvider.jsx fills it and wraps the whole
// app (in main.jsx). Any component can call useSesion() to get:
//   - usuaria: { id, nombre, email, categoria, posicion }, or null if nobody is logged in
//   - cargando: true while we ask the backend at startup
//   - entrar(usuaria): after login / sign-up, to save who logged in
//   - salir(): logs out
import { createContext, useContext } from 'react';

export const SesionContext = createContext(null);

export function useSesion() {
  return useContext(SesionContext);
}
