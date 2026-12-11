import pg from 'pg';

// The connection string comes from backend/.env (loaded with node --env-file=.env).
if (!process.env.DATABASE_URL) {
  throw new Error(
    'Falta DATABASE_URL. Copiá backend/.env.example a backend/.env y corré el backend con `npm run dev`.',
  );
}

// A pool keeps a few connections open and reuses them, instead of
// connecting to PostgreSQL again on every request.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
