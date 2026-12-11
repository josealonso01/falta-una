// Circle with a person's initials. "Caro L." -> "CL"
function iniciales(nombre) {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join('');
}

export default function Avatar({ nombre, destacada = false }) {
  return (
    <span className={destacada ? 'avatar destacada' : 'avatar'} aria-hidden="true">
      {iniciales(nombre)}
    </span>
  );
}
