-- Database structure for Falta una.
-- Running this file DELETES all tables and creates them again, empty.
-- Use it through `npm run db:reset` (which also loads the test data).
--
-- To ADD something to a database that already has data (like Neon, online), DON'T use
-- this file: run the right one from backend/db/migraciones/ instead.

-- Everything inside one transaction: if anything fails, nothing at all changes
-- (COMMIT at the end of the file).
BEGIN;

-- Safety lock: refuse to run on a database that already has accounts, so pasting this
-- file in Neon's SQL Editor by mistake can't delete real players' data.
-- `npm run db:reset` unlocks it on purpose (falta_una.permitir_borrar, see reset.js).
DO $$
DECLARE
  hay_cuentas BOOLEAN;
BEGIN
  IF to_regclass('public.usuarias') IS NOT NULL
     AND coalesce(current_setting('falta_una.permitir_borrar', true), '') <> 'si' THEN
    -- EXECUTE: the query is only read here, so a fresh database without the table works
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM usuarias)' INTO hay_cuentas;
    IF hay_cuentas THEN
      RAISE EXCEPTION 'schema.sql NO se ejecutó: esta base ya tiene cuentas y las borraría. Para agregar algo, usá un archivo de backend/db/migraciones.';
    END IF;
  END IF;
END
$$;

-- The whole app works in Tandil time (see backend/zonaHoraria.js). Saving it in the
-- settings of the database user the app connects with (CURRENT_USER) makes EVERY new
-- connection start in this zone, so LOCALTIMESTAMP is Tandil time even on a server
-- that runs in UTC. A plain command on purpose: Neon's SQL Editor can run it.
ALTER ROLE CURRENT_USER SET timezone TO 'America/Argentina/Buenos_Aires';

DROP VIEW IF EXISTS resultados_estado;
DROP TABLE IF EXISTS resultados, sesiones, inscripciones, partidos, clubes, usuarias CASCADE;

CREATE TABLE usuarias (
  id             SERIAL PRIMARY KEY,
  nombre         TEXT NOT NULL,
  -- Always saved in lowercase, so "Josefina@Mail.com" and "josefina@mail.com" are the same account
  email          TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  -- Never the password itself: 'scrypt$salt$hash' (see backend/contrasenas.js)
  password_hash  TEXT NOT NULL,
  categoria  TEXT NOT NULL
             CHECK (categoria IN ('8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra')),
  posicion   TEXT NOT NULL
             CHECK (posicion IN ('drive', 'reves', 'indistinto')),
  ciudad     TEXT NOT NULL DEFAULT 'Tandil',
  -- Optional WhatsApp: 10 digits, area code + number without 0 or 15 (2494123456).
  -- Only logged-in players see it, through the match's "Contactar" button
  telefono   TEXT CHECK (telefono ~ '^[0-9]{10}$'),
  creada_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Logged-in sessions. On login the browser gets a random code in a cookie;
-- here we keep only its hash (SHA-256), so whoever reads this table can't
-- use the codes to log in as someone else. Logout = delete the row.
CREATE TABLE sesiones (
  token_hash  TEXT PRIMARY KEY,
  usuaria_id  INTEGER NOT NULL REFERENCES usuarias (id) ON DELETE CASCADE,
  creada_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_en   TIMESTAMPTZ NOT NULL
);

CREATE TABLE clubes (
  id         SERIAL PRIMARY KEY,
  nombre     TEXT NOT NULL,
  direccion  TEXT NOT NULL DEFAULT '',
  ciudad     TEXT NOT NULL DEFAULT 'Tandil',
  UNIQUE (nombre, ciudad)
);

CREATE TABLE partidos (
  id                  SERIAL PRIMARY KEY,
  club_id             INTEGER NOT NULL REFERENCES clubes (id),
  organizadora_id     INTEGER NOT NULL REFERENCES usuarias (id),
  -- Local time in Tandil, without time zone (same as the app shows it)
  fecha_hora          TIMESTAMP NOT NULL,
  hora_fin            TIME NOT NULL,
  cancha              TEXT NOT NULL DEFAULT 'A confirmar',
  precio_por_persona  INTEGER CHECK (precio_por_persona >= 0),  -- NULL = to be confirmed
  categoria           TEXT NOT NULL
                      CHECK (categoria IN ('8va', '7ma', '6ta', '5ta', '4ta', '3ra', '2da', '1ra')),
  posicion_buscada    TEXT NOT NULL
                      CHECK (posicion_buscada IN ('drive', 'reves', 'indistinto')),
  nota                TEXT NOT NULL DEFAULT '' CHECK (length(nota) <= 300),
  -- Spots taken by friends who are not on the app (0 to 2: the organizer always takes one)
  lugares_reservados  INTEGER NOT NULL DEFAULT 0 CHECK (lugares_reservados BETWEEN 0 AND 2),
  -- "completo" is not stored: it's derived from counting players
  estado              TEXT NOT NULL DEFAULT 'abierto'
                      CHECK (estado IN ('abierto', 'cancelado')),
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Who plays in each match. The organizer also has a row here.
CREATE TABLE inscripciones (
  id          SERIAL PRIMARY KEY,
  partido_id  INTEGER NOT NULL REFERENCES partidos (id) ON DELETE CASCADE,
  usuaria_id  INTEGER NOT NULL REFERENCES usuarias (id),
  creada_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Which pair she played in ('A' or 'B'). Empty until someone records the result.
  -- The "Amiga N" spots (friends without an account) aren't stored: they fill the
  -- free places of each pair.
  pareja      CHAR(1) CHECK (pareja IN ('A', 'B')),
  UNIQUE (partido_id, usuaria_id)  -- nobody can join the same match twice
);

-- The result of a played match (one per match: correcting it replaces it).
-- It only counts once it's confirmed: by a player of the OTHER pair (the one that
-- didn't record it), or automatically 3 days after the last change if nobody objects.
CREATE TABLE resultados (
  partido_id      INTEGER PRIMARY KEY REFERENCES partidos (id) ON DELETE CASCADE,
  -- Each set as [games of pair A, games of pair B], e.g. [[6,4],[3,6],[10,8]].
  -- JSONB = JSON stored by PostgreSQL. The backend checks the sets are valid padel scores.
  sets            JSONB NOT NULL,
  -- Stored (and not only computed from the sets) so the ranking is a simple query
  ganadora        CHAR(1) NOT NULL CHECK (ganadora IN ('A', 'B')),
  cargado_por     INTEGER NOT NULL REFERENCES usuarias (id),
  actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Empty while pending. confirmado_en without confirmado_por = confirmed with no one
  -- to ask (the other pair were only friends without an account).
  confirmado_por  INTEGER REFERENCES usuarias (id),
  confirmado_en   TIMESTAMPTZ
);

-- A VIEW is a saved query that we use like a table. This one adds to each result
-- whether it already counts (confirmado) and which pair recorded it, so the
-- "3 days" rule is written in a single place.
CREATE VIEW resultados_estado AS
SELECT
  r.*,
  i.pareja AS pareja_que_cargo,
  (r.confirmado_en IS NOT NULL
     OR now() >= r.actualizado_en + interval '3 days') AS confirmado,
  r.actualizado_en + interval '3 days' AS se_confirma_solo_en
FROM resultados r
LEFT JOIN inscripciones i
  ON i.partido_id = r.partido_id AND i.usuaria_id = r.cargado_por;

COMMIT;
