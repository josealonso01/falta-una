// The whole app works in Tandil time.
//
// On your computer this was already true by chance (Windows is in Argentina time), but
// servers online run in UTC, 3 hours ahead. Without this, a 19:30 match would "start"
// at 16:30 and dates typed in Crear would be read wrong.
//
// - Node: process.env.TZ changes the time zone of every new Date().
// - PostgreSQL: schema.sql saves the same zone in the settings of the app's database user
//   (ALTER ROLE CURRENT_USER SET timezone), so every connection uses it (for LOCALTIMESTAMP).
//
// index.js imports this file FIRST, so it runs before anything uses dates.
export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

process.env.TZ = ZONA_HORARIA;
