// Circle with a person's initials. "Caro L." -> "CL"
function iniciales(nombre) {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join('');
}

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
