// Login sessions: create one, delete one, and check who is making each request.
//
// How it works:
// 1. On login we create a random code (token) and send it to the browser in a cookie.
// 2. The browser sends that cookie automatically with every request to /api.
// 3. We look up the code in the "sesiones" table to know which player it is.
// In the table we keep only the SHA-256 hash of the code (see schema.sql).
import { randomBytes, createHash } from 'node:crypto';
import { pool } from './db.js';

const NOMBRE_COOKIE = 'sesion';
const DURACION_DIAS = 30;

function hashDelToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

// Cookie settings:
// - httpOnly: the page's JavaScript can't read it, so a malicious script can't steal it.
// - sameSite 'lax': other websites can't make the browser send it in a POST/DELETE to us.
// - secure: only travels over https. Online (production) always; on your computer
//   it's off, because localhost uses http.
const OPCIONES_COOKIE = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

// Starts a session for this player and puts the cookie in the response
export async function crearSesion(res, usuariaId) {
  // 32 random bytes: impossible to guess
  const token = randomBytes(32).toString('base64url');

  // Housekeeping: on each login we delete sessions that have already expired
  await pool.query('DELETE FROM sesiones WHERE expira_en < now()');
  await pool.query(
    `INSERT INTO sesiones (token_hash, usuaria_id, expira_en)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [hashDelToken(token), usuariaId, DURACION_DIAS],
  );

  res.cookie(NOMBRE_COOKIE, token, {
    ...OPCIONES_COOKIE,
    maxAge: DURACION_DIAS * 24 * 60 * 60 * 1000, // in milliseconds
  });
}

// Ends the current session (if there is one) and tells the browser to delete the cookie
export async function cerrarSesion(req, res) {
  const token = req.cookies[NOMBRE_COOKIE];
  if (token) {
    await pool.query('DELETE FROM sesiones WHERE token_hash = $1', [hashDelToken(token)]);
  }
  res.clearCookie(NOMBRE_COOKIE, OPCIONES_COOKIE);
}

// Logs this player out everywhere EXCEPT the current device (used after a password change:
// if someone else had her session open, it stops working).
export async function cerrarOtrasSesiones(req, usuariaId) {
  const token = req.cookies[NOMBRE_COOKIE] ?? '';
  await pool.query(
    'DELETE FROM sesiones WHERE usuaria_id = $1 AND token_hash <> $2',
    [usuariaId, hashDelToken(token)],
  );
}

// Middleware: runs before the protected routes.
// If the session is valid it saves the player's id in req.usuariaId and lets the
// request continue (next). If not, it answers 401 and the route never runs.
export async function requiereSesion(req, res, next) {
  const token = req.cookies[NOMBRE_COOKIE];
  if (token) {
    const { rows } = await pool.query(
      'SELECT usuaria_id FROM sesiones WHERE token_hash = $1 AND expira_en > now()',
      [hashDelToken(token)],
    );
    if (rows[0]) {
      req.usuariaId = rows[0].usuaria_id;
      return next();
    }
  }
  res.status(401).json({ error: 'Iniciá sesión' });
}
