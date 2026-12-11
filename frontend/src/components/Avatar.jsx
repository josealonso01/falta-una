import { iniciales } from '../iniciales.js';

// Circle with a person's initials. "Caro L." -> "CL"
export default function Avatar({ nombre, destacada = false, grande = false }) {
  let clases = 'avatar';
  if (destacada) clases += ' destacada';
  if (grande) clases += ' grande';

  return (
    <span className={clases} aria-hidden="true">
      {iniciales(nombre)}
    </span>
  );
}
