import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import Marcador from '../components/Marcador.jsx';
import { useSesion } from '../sesion.js';
import { formatearDia, formatearHora, formatearFechaCompartir } from '../fechas.js';

const API = '/api/partidos';

const POSICIONES = { drive: 'Drive', reves: 'Revés', indistinto: 'Indistinto' };

function formatearPrecio(precio) {
  if (precio == null) return 'A confirmar';
  return precio.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  });
}

function textoLugarLibre(posicionBuscada) {
  if (posicionBuscada === 'indistinto') return 'Cualquier posición';
  return `Se busca ${POSICIONES[posicionBuscada].toLowerCase()}`;
}

export default function Detalle() {
  const { id } = useParams();
  // usuaria is null for a visitor without an account (shared link): she can see the
  // match, and the main button takes her to create an account
  const { usuaria, cargando: cargandoSesion } = useSesion();
  const navigate = useNavigate();
  const [partido, setPartido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [errorAccion, setErrorAccion] = useState(null);
  const [avisoCompartir, setAvisoCompartir] = useState(null);
  // The organizer's { nombre, telefono }: only for logged-in players (see the backend)
  const [contacto, setContacto] = useState(null);

  useEffect(() => {
    fetch(`${API}/${id}`)
      .then((res) => {
        if (res.status === 404) throw new Error('Este partido no existe.');
        return res.json();
      })
      .then((data) => setPartido(data))
      .catch((err) =>
        setError(
          err.message === 'Este partido no existe.'
            ? err.message
            : 'No se pudo conectar con el servidor',
        ),
      )
      .finally(() => setCargando(false));
  }, [id]);

  // Ask for the organizer's WhatsApp only with a session. If it fails, we just don't
  // show the section: the rest of the screen doesn't depend on it.
  useEffect(() => {
    if (!usuaria) return;
    fetch(`${API}/${id}/contacto`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setContacto(data))
      .catch(() => setContacto(null));
  }, [id, usuaria]);

  const faltan = partido ? 4 - partido.jugadoras.length : 0;
  // "yo" is my spot in this match, or undefined if I'm not in it
  const yo = usuaria ? partido?.jugadoras.find((j) => j.id === usuaria.id) : undefined;
  const soyOrganizadora = yo?.organiza === true;
  const cancelado = partido?.estado === 'cancelado';
  // The backend tells us if the start time already passed (it doesn't depend on the phone's clock)
  const empezo = partido?.empezo === true;
  // Any player of a played, full match can record the result (or correct it while pending)
  const puedoCargarResultado = empezo && !cancelado && Boolean(yo) && partido.anotadas === 4;
  const resultado = partido?.resultado;
  // A pending result is confirmed by the pair that did NOT record it: is that my pair?
  const meTocaConfirmar =
    puedoCargarResultado &&
    resultado &&
    !resultado.confirmado &&
    Boolean(yo.pareja) &&
    yo.pareja !== resultado.cargadoPorPareja;

  // Sends a join / leave / cancel request. The backend answers with the updated
  // match, so we just replace our copy and React redraws the screen.
  async function ejecutar(metodo, url) {
    setEnviando(true);
    setErrorAccion(null);
    try {
      const res = await fetch(url, { method: metodo });
      const data = await res.json();
      if (!res.ok) {
        setErrorAccion(data.error ?? 'Algo salió mal');
        return null;
      }
      setPartido(data);
      return data;
    } catch {
      setErrorAccion('No se pudo conectar con el servidor');
      return null;
    } finally {
      setEnviando(false);
    }
  }

  function sumarme() {
    ejecutar('POST', `${API}/${id}/inscripciones`);
  }

  function bajarme() {
    ejecutar('DELETE', `${API}/${id}/inscripciones`);
  }

  async function cancelar() {
    // window.confirm shows the browser's own Yes/No dialog
    if (!window.confirm('¿Seguro que querés cancelar el partido?')) return;
    const data = await ejecutar('DELETE', `${API}/${id}`);
    if (data) navigate('/');
  }

  function confirmarResultado() {
    ejecutar('POST', `${API}/${id}/resultado/confirmar`);
  }

  function irACargarResultado() {
    navigate(`/partidos/${id}/resultado`);
  }

  // Visitor: to the sign-up screen, remembering this match to come back after
  function irARegistro() {
    navigate('/registro', { state: { desde: `/partidos/${id}` } });
  }

  // On a phone, navigator.share opens the phone's own share menu (WhatsApp, etc.).
  // Computers often don't have it: there we copy the message to the clipboard.
  async function compartir() {
    const titulo = `${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} para pádel · ${partido.categoria}`;
    const texto = `${titulo}\n${partido.club} · ${formatearFechaCompartir(partido.fecha)}`;
    const url = `${window.location.origin}/partidos/${id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, text: texto, url });
      } catch {
        // She closed the menu without sharing: nothing to do
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${texto}\n${url}`);
      setAvisoCompartir('Link copiado');
    } catch {
      setAvisoCompartir('No se pudo copiar el link');
    }
    setTimeout(() => setAvisoCompartir(null), 2500);
  }

  // The big button on the right. botonExtra (optional) goes on the left, in place of
  // "Compartir": we use it when there are two things to choose from (confirm or correct).
  let botonPrincipal;
  let botonExtra = null;
  if (!usuaria) {
    // Visitor (shared link): no actions here, only an invitation to sign up
    if (empezo) botonPrincipal = { texto: 'Partido jugado', accion: null };
    else if (faltan === 0) botonPrincipal = { texto: 'Partido completo', accion: null };
    else botonPrincipal = { texto: 'Creá tu cuenta para sumarte', accion: irARegistro };
  } else if (empezo) {
    // Nobody can join, leave or cancel anymore: what's left is the result
    if (!puedoCargarResultado) {
      botonPrincipal = { texto: 'Partido jugado', accion: null };
    } else if (!resultado) {
      botonPrincipal = { texto: 'Cargar resultado', accion: irACargarResultado };
    } else if (resultado.confirmado) {
      botonPrincipal = { texto: 'Resultado confirmado', accion: null };
    } else if (meTocaConfirmar) {
      botonPrincipal = { texto: 'Confirmar', accion: confirmarResultado };
      botonExtra = { texto: 'Corregir', accion: irACargarResultado };
    } else {
      // My pair recorded it and it's waiting for the other: I can still fix a mistake
      botonPrincipal = { texto: 'Corregir resultado', accion: irACargarResultado, secundario: true };
    }
  } else if (soyOrganizadora) {
    botonPrincipal = { texto: 'Cancelar partido', accion: cancelar, secundario: true };
  } else if (yo) {
    botonPrincipal = { texto: 'Bajarme del partido', accion: bajarme, secundario: true };
  } else if (faltan === 0) {
    botonPrincipal = { texto: 'Partido completo', accion: null };
  } else {
    botonPrincipal = { texto: 'Sumarme al partido', accion: sumarme };
  }

  return (
    <main className="app con-acciones">
      <header className="header-pantalla">
        <Link to="/" className="boton-redondo" aria-label="Volver">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="titulo-pantalla">Partido</span>
      </header>

      {cargando && <p>Cargando...</p>}
      {error && <p className="vacio">{error}</p>}

      {cancelado && (
        <p className="aviso-cancelado" role="status">
          Este partido fue cancelado por la organizadora.
        </p>
      )}
      {empezo && !cancelado && (
        <p className="aviso-jugado" role="status">
          Este partido ya se jugó.
          {puedoCargarResultado && !resultado && ' Cargá el resultado para que cuente en el ranking.'}
          {meTocaConfirmar && ' La otra pareja cargó el resultado: confirmalo o corregilo.'}
        </p>
      )}

      {partido && (
        <div className="detalle">
          <section className="detalle-principal">
            <div className="card-top">
              <h1 className="h1-detalle">{partido.club}</h1>
              <span className="chip">{partido.categoria}</span>
            </div>
            <div className="datos">
              <div className="dato">
                <span>Día</span>
                <strong>{formatearDia(partido.fecha)}</strong>
              </div>
              <div className="dato">
                <span>Horario</span>
                <strong>
                  {formatearHora(partido.fecha)} a {partido.horaFin}
                </strong>
              </div>
              <div className="dato">
                <span>Cancha</span>
                <strong>{partido.cancha}</strong>
              </div>
              <div className="dato">
                <span>Por persona</span>
                <strong>{formatearPrecio(partido.precioPorPersona)}</strong>
              </div>
            </div>
            {partido.direccion && (
              <p className="direccion">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
                  <circle cx="12" cy="9" r="2.5" />
                </svg>
                {partido.direccion}
              </p>
            )}
          </section>

          {partido.resultado && (
            <section>
              <h2 className="h2-seccion">Resultado</h2>
              <Marcador partido={partido} />
            </section>
          )}

          <section>
            <h2 className="h2-seccion">
              Jugadoras ·{' '}
              <span className="acento">
                {faltan === 0 ? 'completo' : faltan === 1 ? 'falta 1' : `faltan ${faltan}`}
              </span>
            </h2>
            <div className="jugadoras">
              {partido.jugadoras.map((j) => (
                <div key={j.id} className={j.id === usuaria?.id ? 'jugadora vos' : 'jugadora'}>
                  <Avatar nombre={j.nombre} destacada={j.organiza} />
                  <div>
                    <strong>{j.id === usuaria?.id ? 'Vos' : j.nombre}</strong>
                    <span>
                      {POSICIONES[j.posicion]}
                      {j.organiza && ' · organiza'}
                    </span>
                  </div>
                </div>
              ))}
              {Array.from({ length: faltan }, (_, i) => (
                <div key={`libre-${i}`} className="jugadora libre">
                  <span className="mas" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                  <div>
                    <strong>{yo ? 'Lugar libre' : 'Tu lugar'}</strong>
                    <span>{textoLugarLibre(partido.posicionBuscada)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Not for the organizer herself, nor if she didn't add a WhatsApp */}
          {contacto?.telefono && !soyOrganizadora && !cancelado && (
            <section className="contacto">
              <div>
                <h2>Organiza {contacto.nombre}</h2>
                <p>¿Tenés alguna duda? Escribile antes de sumarte.</p>
              </div>
              <a
                className="boton-whatsapp"
                href={`https://wa.me/549${contacto.telefono}?text=${encodeURIComponent(
                  `Hola! Te escribo por el partido de Falta una: ${partido.club}, ${formatearFechaCompartir(partido.fecha)}.`,
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
                </svg>
                Escribile por WhatsApp
              </a>
            </section>
          )}

          {partido.nota && (
            <section className="nota">
              <h2>Nota de la organizadora</h2>
              <p>{partido.nota}</p>
            </section>
          )}
        </div>
      )}

      {/* Wait until we know if there's a session, so the buttons don't jump */}
      {partido && !cancelado && !cargandoSesion && (
        <div className="barra-acciones">
          <div className="barra-acciones-contenido columna">
            {errorAccion && (
              <p className="error-form" role="alert">
                {errorAccion}
              </p>
            )}
            {avisoCompartir && (
              <p className="ok-form" role="status">
                {avisoCompartir}
              </p>
            )}
            <div className="fila-acciones">
              {botonExtra ? (
                <button
                  type="button"
                  className="boton-grande secundario"
                  disabled={enviando}
                  onClick={botonExtra.accion}
                >
                  {botonExtra.texto}
                </button>
              ) : (
                <button
                  type="button"
                  className="boton-compartir"
                  aria-label="Compartir partido"
                  onClick={compartir}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                className={botonPrincipal.secundario ? 'boton-grande secundario' : 'boton-grande'}
                disabled={!botonPrincipal.accion || enviando}
                onClick={botonPrincipal.accion ?? undefined}
              >
                {enviando ? 'Un momento...' : botonPrincipal.texto}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
