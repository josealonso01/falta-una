// Limits on attempts, so nobody can try thousands of passwords (or create
// hundreds of accounts) from the same place.
//
// express-rate-limit counts requests per IP address in a time window. When the limit
// is passed it answers 429 ("too many requests") without running the route.
// The count is kept in memory: it resets if the server restarts, which is fine for
// one server like ours.
import { rateLimit } from 'express-rate-limit';

const QUINCE_MINUTOS = 15 * 60 * 1000;
const UNA_HORA = 60 * 60 * 1000;

// Routes that check a password: login, change email, change password.
// Only FAILED attempts count (skipSuccessfulRequests): logging in fine many
// times never blocks you; getting the password wrong 10 times in 15 minutes does.
export const limiteContrasena = rateLimit({
  windowMs: QUINCE_MINUTOS,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8', // tells the browser how long to wait (RateLimit header)
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Probá de nuevo en 15 minutos.' },
});

// Sign-up: here every request counts (creating many accounts is the problem)
export const limiteRegistro = rateLimit({
  windowMs: UNA_HORA,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de crear una cuenta. Probá de nuevo en una hora.' },
});
