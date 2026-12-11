-- Database structure for Falta una.
-- Running this file DELETES all tables and creates them again, empty.
-- Use it through `npm run db:reset` (which also loads the test data).

DROP TABLE IF EXISTS sesiones, inscripciones, partidos, clubes, usuarias CASCADE;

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
  UNIQUE (partido_id, usuaria_id)  -- nobody can join the same match twice
);
