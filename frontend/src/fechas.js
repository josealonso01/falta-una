// Date helpers shared by several screens. All dates come from the backend
// as "YYYY-MM-DDTHH:MM" strings (local time in Tandil).

function esMismoDia(a, b) {
  return a.toDateString() === b.toDateString();
}

function esHoy(fecha) {
  return esMismoDia(fecha, new Date());
}

function esManana(fecha) {
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  return esMismoDia(fecha, manana);
}

function capitalizar(texto) {
  return texto[0].toUpperCase() + texto.slice(1);
}

// "vie 11"
function diaCorto(fecha) {
  return fecha
    .toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' })
    .replace(',', '');
}

// "19:30"
export function formatearHora(fechaIso) {
  return new Date(fechaIso).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

// For lists: "Hoy · 19:30" / "Mañana · 18:00" / "Dom 13 · 10:00"
export function formatearCuando(fechaIso) {
  const fecha = new Date(fechaIso);
  let dia;
  if (esHoy(fecha)) dia = 'Hoy';
  else if (esManana(fecha)) dia = 'Mañana';
  else dia = capitalizar(diaCorto(fecha));
  return `${dia} · ${formatearHora(fechaIso)}`;
}

// For the detail screen: "Hoy, vie 11" / "Mañana, sáb 12" / "Dom 13"
export function formatearDia(fechaIso) {
  const fecha = new Date(fechaIso);
  if (esHoy(fecha)) return `Hoy, ${diaCorto(fecha)}`;
  if (esManana(fecha)) return `Mañana, ${diaCorto(fecha)}`;
  return capitalizar(diaCorto(fecha));
}
