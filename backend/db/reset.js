// Deletes the whole database and loads it again: tables (schema.sql) + test data (seed.sql).
// Usage: npm run db:reset
import { readFile } from 'node:fs/promises';
import { pool } from '../db.js';

const carpeta = new URL('.', import.meta.url);

try {
  const schema = await readFile(new URL('schema.sql', carpeta), 'utf8');
  const seed = await readFile(new URL('seed.sql', carpeta), 'utf8');

  await pool.query(schema);
  await pool.query(seed);

  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*) FROM usuarias)      AS usuarias,
      (SELECT count(*) FROM clubes)        AS clubes,
      (SELECT count(*) FROM partidos)      AS partidos,
      (SELECT count(*) FROM inscripciones) AS inscripciones
  `);
  console.log('Base de datos reiniciada:', rows[0]);
} catch (error) {
  console.error('No se pudo reiniciar la base de datos:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
