import { useSesion } from '../sesion.js';
import { formatearDia } from '../fechas.js';

// For "se confirma solo ...": "hoy" / "mañana" / "el dom 13"
function cuando(fechaIso) {
  const dia = formatearDia(fechaIso);
  if (dia.startsWith('Hoy')) return 'hoy';
  if (dia.startsWith('Mañana')) return 'mañana';
  return `el ${dia.toLowerCase()}`;
}

// Scoreboard of a played match: one row per pair, one column per set.
//   Vos y Amiga 1     6  4  10   Ganadoras
//   Mica P. y Flor D. 3  6   6
// partido.resultado.sets is [[games A, games B], ...] and each player has her pareja.
export default function Marcador({ partido }) {
  const { usuaria } = useSesion();
  const { sets, ganadora, cargadoPor, confirmado, confirmadoPor, seConfirmaSolo } =
    partido.resultado;

  function nombres(pareja) {
    return partido.jugadoras
      .filter((j) => j.pareja === pareja)
      .map((j) => (j.id === usuaria.id ? 'Vos' : j.nombre))
      .join(' y ');
  }

  return (
    <div className="marcador">
      {['A', 'B'].map((pareja, indice) => {
        const gano = pareja === ganadora;
        return (
          <div key={pareja} className={gano ? 'marcador-fila ganadora' : 'marcador-fila'}>
            <div className="marcador-pareja">
              <strong>{nombres(pareja)}</strong>
              {gano && <span className="marcador-gano">Ganadoras</span>}
            </div>
            <div className="marcador-sets">
              {sets.map((set, i) => {
                // set[0] are pair A's games, set[1] pair B's
                const mios = set[indice];
                const otros = set[1 - indice];
                return (
                  <span key={i} className={mios > otros ? 'set ganado' : 'set'}>
                    {mios}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
      {confirmado ? (
        <p className="marcador-pie">
          Cargado por {cargadoPor} ·{' '}
          {confirmadoPor ? `confirmado por ${confirmadoPor}` : 'confirmado automáticamente'}
        </p>
      ) : (
        <p className="marcador-pie pendiente">
          <span className="marcador-pendiente">Pendiente</span>
          Cargado por {cargadoPor}. Lo tiene que confirmar la otra pareja; si nadie lo
          corrige, se confirma solo {cuando(seConfirmaSolo)}.
        </p>
      )}
    </div>
  );
}
