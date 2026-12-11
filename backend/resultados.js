// Padel score rules: checks the sets and says which pair won.
// Pure functions (no database), so they are easy to read and test.
//
// A set is [games of pair A, games of pair B].
// - Normal set: whoever reaches 6 with 2 games of difference (6-0 ... 6-4),
//   or 7-5, or 7-6 (tie-break at 6-6).
// - Super tie-break (only as a third set): first to 10 with 2 of difference
//   (10-0 ... 10-8; if it goes past 10 it ends with exactly 2 of difference: 11-9, 12-10...).
// - Best of 3: two sets won wins the match. If a pair won the first two, there's no third.

function esSetNormal(a, b) {
  const [mayor, menor] = a > b ? [a, b] : [b, a];
  if (mayor === 6) return menor <= 4;
  if (mayor === 7) return menor === 5 || menor === 6;
  return false;
}

function esSuperTiebreak(a, b) {
  const [mayor, menor] = a > b ? [a, b] : [b, a];
  if (mayor === 10) return menor <= 8;
  return mayor > 10 && mayor - menor === 2;
}

// Returns { error } if something is wrong, or { ganadora: 'A' | 'B' } if it's valid
export function validarSets(sets) {
  const formatoOk =
    Array.isArray(sets) &&
    sets.every(
      (set) =>
        Array.isArray(set) &&
        set.length === 2 &&
        set.every((games) => Number.isInteger(games) && games >= 0 && games <= 99),
    );
  if (!formatoOk) {
    return { error: 'El resultado no tiene un formato válido' };
  }
  if (sets.length < 2 || sets.length > 3) {
    return { error: 'Cargá 2 o 3 sets' };
  }

  for (let i = 0; i < sets.length; i++) {
    const [a, b] = sets[i];
    const esTercero = i === 2;
    const valido = esSetNormal(a, b) || (esTercero && esSuperTiebreak(a, b));
    if (!valido) {
      return {
        error: esTercero
          ? `El 3er set (${a}-${b}) no es un set válido ni un super tie-break`
          : `El set ${i + 1} (${a}-${b}) no es un resultado válido`,
      };
    }
  }

  const ganadosA = sets.filter(([a, b]) => a > b).length;
  const ganadosB = sets.length - ganadosA;

  // After the first 2 sets: 2-0 -> there can't be a third; 1-1 -> there has to be one
  const primerosA = sets.slice(0, 2).filter(([a, b]) => a > b).length;
  if (primerosA !== 1 && sets.length === 3) {
    return { error: 'Si una pareja ganó los dos primeros sets, no hay 3er set' };
  }
  if (primerosA === 1 && sets.length === 2) {
    return { error: 'Van 1 set a 1: falta el 3er set' };
  }

  return { ganadora: ganadosA > ganadosB ? 'A' : 'B' };
}
