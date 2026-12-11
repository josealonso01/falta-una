// Deletes the whole database and loads it again: tables (schema.sql) + test data (seed.sql).
// Usage: npm run db:reset
import { readFile } from 'node:fs/promises';

// Safety: this deletes EVERYTHING. Never online, with real players' data.
if (process.env.NODE_ENV === 'production') {
  console.error('db:reset no se puede usar en producción: borraría los datos reales.');
  process.exit(1);
}

import { pool } from '../db.js';
import { hashearContrasena } from '../contrasenas.js';

const carpeta = new URL('.', import.meta.url);

// All test players share this password (only for local testing)
const CONTRASENA_DE_PRUEBA = 'prueba123';

try {
  const schema = await readFile(new URL('schema.sql', carpeta), 'utf8');
  const seed = await readFile(new URL('seed.sql', carpeta), 'utf8');

  await pool.query(schema);
  await pool.query(seed);

  // SQL can't compute scrypt, so seed.sql leaves a placeholder and we fill it here.
  // One hash per player: each one gets its own random salt.
  const { rows: usuarias } = await pool.query('SELECT id FROM usuarias');
  for (const { id } of usuarias) {
    const hash = await hashearContrasena(CONTRASENA_DE_PRUEBA);
    await pool.query('UPDATE usuarias SET password_hash = $1 WHERE id = $2', [hash, id]);
  }

  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*) FROM usuarias)      AS usuarias,
      (SELECT count(*) FROM clubes)        AS clubes,
      (SELECT count(*) FROM partidos)      AS partidos,
      (SELECT count(*) FROM inscripciones) AS inscripciones,
      (SELECT count(*) FROM resultados)    AS resultados
  `);
  console.log('Base de datos reiniciada:', rows[0]);
} catch (error) {
  console.error('No se pudo reiniciar la base de datos:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
