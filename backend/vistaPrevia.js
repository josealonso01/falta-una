// Link previews: when someone pastes a match link in WhatsApp (or Telegram, Instagram...),
// that app downloads the page and reads a few <meta property="og:..."> tags to draw the
// card under the link. It doesn't run JavaScript, so React can't fill them in: the
// server writes them into index.html before sending it. ("og" = Open Graph, the standard
// these apps follow.)

// The block of index.html we replace (see frontend/index.html)
const BLOQUE = /<!-- vista-previa[\s\S]*?<!-- \/vista-previa -->/;

// Text that goes inside HTML must not be able to open tags: a club called
// `<script>` must show as text. This turns the special characters into safe codes.
function escaparHtml(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// "Dom 13 dic · 10:00" (always the real date: the preview can be seen another day).
// The match's date has no zone and the server runs in Tandil time (zonaHoraria.js).
function fechaParaCompartir(fechaIso) {
  const fecha = new Date(fechaIso);
  const dia = fecha
    .toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(',', '')
    .replace('.', '');
  const hora = fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${dia[0].toUpperCase()}${dia.slice(1)} · ${hora}`;
}

// Title and description of the card, depending on how the match is
function textosDelPartido(partido) {
  const faltan = 4 - partido.anotadas;
  let titulo;
  if (partido.estado === 'cancelado') titulo = `Partido cancelado · ${partido.categoria}`;
  else if (partido.empezo) titulo = `Partido jugado · ${partido.categoria}`;
  else if (faltan === 0) titulo = `Partido completo · ${partido.categoria}`;
  else titulo = `${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} para pádel · ${partido.categoria}`;

  const partes = [partido.club, fechaParaCompartir(partido.fecha)];
  if (partido.direccion) partes.push(partido.direccion);
  return { titulo, descripcion: partes.join(' · ') };
}

// index.html with this match's preview. urlDelPartido is the full address of the link.
export function htmlConVistaPrevia(plantilla, partido, urlDelPartido) {
  const { titulo, descripcion } = textosDelPartido(partido);
  const t = escaparHtml(titulo);
  const d = escaparHtml(descripcion);
  const bloque = `<title>${t} · Falta una</title>
    <meta name="description" content="${d}" />
    <meta property="og:site_name" content="Falta una" />
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escaparHtml(urlDelPartido)}" />`;
  // A function (not the text itself): in replace's text, "$" has special meanings
  return plantilla.replace(BLOQUE, () => bloque);
}
