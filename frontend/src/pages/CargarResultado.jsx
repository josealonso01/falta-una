import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import { useSesion } from '../sesion.js';

const NOMBRE_PAREJA = { A: 'Pareja 1', B: 'Pareja 2' };
const SETS_VACIOS = [
  ['', ''],
  ['', ''],
  ['', ''],
];

export default function CargarResultado() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuaria } = useSesion();

  const [partido, setPartido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  // { [player id]: 'A' | 'B' } only for players with an account
  const [parejas, setParejas] = useState({});
  // 3 rows of [games of pair 1, games of pair 2], as text while typing ('' = empty)
  const [sets, setSets] = useState(SETS_VACIOS);
  const [enviando, setEnviando] = useState(false);
  const [errorForm, setErrorForm] = useState(null);

  useEffect(() => {
    fetch(`/api/partidos/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        setPartido(data);
        // If there's already a result (we're correcting it) we start from it.
        // If not, we start with me in pair 1 and the rest still to choose.
        const iniciales = {};
        for (const j of data.jugadoras) {
          if (typeof j.id !== 'number') continue; // the "Amiga" spots aren't chosen
          if (j.pareja) iniciales[j.id] = j.pareja;
          else if (j.id === usuaria.id) iniciales[j.id] = 'A';
        }
        setParejas(iniciales);
        if (data.resultado) {
          setSets(SETS_VACIOS.map((vacio, i) => data.resultado.sets[i]?.map(String) ?? vacio));
        }
      })
      .catch(() => setError('No se pudo cargar el partido'))
      .finally(() => setCargando(false));
  }, [id, usuaria.id]);

  // A confirmed result can't change anymore (the backend refuses it too)
  const confirmado = partido?.resultado?.confirmado === true;
  const editable = partido && !confirmado;

  const reales = partido ? partido.jugadoras.filter((j) => typeof j.id === 'number') : [];
  const amigas = partido ? partido.jugadoras.filter((j) => typeof j.id !== 'number') : [];
  const enA = reales.filter((j) => parejas[j.id] === 'A');
  const enB = reales.filter((j) => parejas[j.id] === 'B');
  // The "Amiga" spots fill pair 1 first and then pair 2 (same as the backend)
  const amigasEnA = Math.min(amigas.length, Math.max(0, 2 - enA.length));
  const amigasEnB = amigas.length - amigasEnA;

  function integrantes(lista, cantidadAmigas) {
    const nombres = lista.map((j) => (j.id === usuaria.id ? 'Vos' : j.nombre));
    for (let i = 0; i < cantidadAmigas; i++) nombres.push('Amiga');
    return nombres.length ? nombres.join(' y ') : 'Elegí quiénes';
  }

  function cambiarSet(fila, columna, valor) {
    // Only digits, max 2 (no set goes past 99 games)
    const limpio = valor.replace(/\D/g, '').slice(0, 2);
    setSets((anteriores) =>
      anteriores.map((set, i) =>
        i === fila ? set.map((v, j) => (j === columna ? limpio : v)) : set,
      ),
    );
  }

  async function guardar(evento) {
    evento.preventDefault();
    setErrorForm(null);

    // Quick checks here; the backend checks everything again (padel rules included)
    if (reales.some((j) => !parejas[j.id])) {
      setErrorForm('Elegí la pareja de cada jugadora');
      return;
    }
    if (enA.length > 2 || enB.length > 2) {
      setErrorForm('Cada pareja tiene 2 jugadoras');
      return;
    }
    const setsAEnviar = [];
    for (let i = 0; i < sets.length; i++) {
      const [a, b] = sets[i];
      if (a === '' && b === '') continue; // empty set: not played
      if (a === '' || b === '') {
        setErrorForm(`Completá los dos números del set ${i + 1}`);
        return;
      }
      setsAEnviar.push([Number(a), Number(b)]);
    }

    setEnviando(true);
    try {
      const res = await fetch(`/api/partidos/${id}/resultado`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parejas, sets: setsAEnviar }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorForm(data.error ?? 'No se pudo guardar el resultado');
        return;
      }
      navigate(`/partidos/${id}`, { replace: true });
    } catch {
      setErrorForm('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="app con-acciones">
      <header className="header-pantalla">
        <Link to={`/partidos/${id}`} className="boton-redondo" aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
        <h1 className="h1-pantalla">
          {partido?.resultado ? 'Corregir resultado' : 'Cargar resultado'}
        </h1>
      </header>

      {cargando && <p>Cargando...</p>}
      {error && <p className="vacio">{error}</p>}

      {confirmado && (
        <p className="aviso-jugado" role="status">
          Este resultado ya está confirmado y no se puede cambiar.{' '}
          <Link to={`/partidos/${id}`} className="link">
            Ver el partido
          </Link>
        </p>
      )}

      {editable && (
        <form id="form-resultado" className="formulario" onSubmit={guardar}>
          <fieldset>
            <legend>¿Quién jugó con quién?</legend>
            <div className="asignar-parejas">
              {reales.map((j) => (
                <div key={j.id} className="asignar-fila">
                  <div className="asignar-nombre">
                    <Avatar nombre={j.nombre} />
                    <strong>{j.id === usuaria.id ? 'Vos' : j.nombre}</strong>
                  </div>
                  <div className="segmentado dos" role="group" aria-label={`Pareja de ${j.nombre}`}>
                    {['A', 'B'].map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={parejas[j.id] === p ? 'activo' : ''}
                        aria-pressed={parejas[j.id] === p}
                        onClick={() => setParejas({ ...parejas, [j.id]: p })}
                      >
                        {NOMBRE_PAREJA[p]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {amigas.length > 0 && (
              <p className="ayuda">
                {amigas.length === 1 ? 'La amiga sin cuenta completa' : 'Las amigas sin cuenta completan'}{' '}
                la pareja que tenga lugar.
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend>Sets</legend>
            <div className="tabla-sets">
              <span />
              <span className="tabla-sets-pareja">
                <strong>{NOMBRE_PAREJA.A}</strong>
                {integrantes(enA, amigasEnA)}
              </span>
              <span className="tabla-sets-pareja">
                <strong>{NOMBRE_PAREJA.B}</strong>
                {integrantes(enB, amigasEnB)}
              </span>

              {sets.map((set, fila) => (
                <div key={fila} className="tabla-sets-fila">
                  <span className="tabla-sets-nombre">
                    {fila === 2 ? '3er set' : `Set ${fila + 1}`}
                  </span>
                  {set.map((valor, columna) => (
                    <input
                      key={columna}
                      inputMode="numeric"
                      aria-label={`${fila === 2 ? '3er set' : `Set ${fila + 1}`}, games de ${NOMBRE_PAREJA[columna === 0 ? 'A' : 'B']}`}
                      placeholder="–"
                      value={valor}
                      onChange={(e) => cambiarSet(fila, columna, e.target.value)}
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className="ayuda">
              Dejá el 3er set vacío si se terminó en dos. Si fue super tie-break, cargalo
              como 3er set (ej.: 10 a 8).
            </p>
          </fieldset>
        </form>
      )}

      {editable && (
        <div className="barra-acciones">
          <div className="barra-acciones-contenido columna">
            {errorForm && (
              <p className="error-form" role="alert">
                {errorForm}
              </p>
            )}
            <button
              type="submit"
              form="form-resultado"
              className="boton-grande"
              disabled={enviando}
            >
              {enviando ? 'Guardando...' : 'Guardar resultado'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
