import pg from 'pg';

// The connection string comes from backend/.env on your computer
// (loaded with node --env-file=.env), and from Render's settings online.
if (!process.env.DATABASE_URL) {
  throw new Error(
    'Falta DATABASE_URL. Copiá backend/.env.example a backend/.env y corré el backend con `npm run dev`.',
  );
}

// A pool keeps a few connections open and reuses them, instead of
// connecting to PostgreSQL again on every request.
// (The database's time zone is set once, in schema.sql: see zonaHoraria.js.)
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
