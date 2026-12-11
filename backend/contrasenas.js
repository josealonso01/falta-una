// Password hashing with scrypt (built into Node, no packages needed).
//
// We never store the password itself. We store:  scrypt$<salt>$<hash>
// - salt: random bytes, different for each player. Two players with the same password
//   end up with different hashes, so nobody can spot them or use precomputed tables.
// - hash: the result of scrypt(password, salt). scrypt is deliberately slow and uses a
//   lot of memory, so trying millions of passwords against a stolen database is very costly.
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// Cost settings recommended by OWASP for scrypt (N = 2^17, r = 8, p = 1).
// That uses ~128 MB per hash, so we raise the memory limit (maxmem) above it.
const OPCIONES = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const LARGO = 64; // bytes of the resulting hash

export async function hashearContrasena(contrasena) {
  const sal = randomBytes(16);
  const hash = await scryptAsync(contrasena, sal, LARGO, OPCIONES);
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`;
}

// true if the password matches the stored hash
export async function verificarContrasena(contrasena, guardado) {
  const [tipo, salHex, hashHex] = String(guardado).split('$');
  if (tipo !== 'scrypt' || !salHex || !hashHex) return false;

  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = await scryptAsync(contrasena, Buffer.from(salHex, 'hex'), esperado.length, OPCIONES);
  // timingSafeEqual takes the same time whether the first or the last byte differs,
  // so an attacker can't learn anything from measuring how long the check takes.
  return timingSafeEqual(calculado, esperado);
}
