-- Test data: the same 4 matches the app had in memory.
-- Dates are relative to today (CURRENT_DATE), so the test matches never end up in the past.

-- password_hash '-' is a placeholder that never matches any password:
-- db/reset.js replaces it with the real hash of the test password "prueba123".
INSERT INTO usuarias (id, nombre, email, password_hash, categoria, posicion) VALUES
  (1,  'Josefina A.',  'josefina@prueba.com',   '-', '6ta', 'reves'),  -- the test account you log in with
  (2,  'Caro L.',      'caro@prueba.com',       '-', '6ta', 'drive'),
  (3,  'Mica P.',      'mica@prueba.com',       '-', '6ta', 'reves'),
  (4,  'Sofi R.',      'sofi@prueba.com',       '-', '6ta', 'drive'),
  (5,  'Lu M.',        'lu@prueba.com',         '-', '7ma', 'reves'),
  (6,  'Agus T.',      'agus@prueba.com',       '-', '7ma', 'drive'),
  (7,  'Vale G.',      'vale@prueba.com',       '-', '6ta', 'reves'),
  (8,  'Flor D.',      'flor@prueba.com',       '-', '6ta', 'drive'),
  (9,  'Juli S.',      'juli@prueba.com',       '-', '6ta', 'reves'),
  (10, 'Pau B.',       'pau@prueba.com',        '-', '5ta', 'drive');

INSERT INTO clubes (id, nombre, direccion) VALUES
  (1, 'Club Pádel Norte',     'Av. Santamarina 1250, Tandil'),
  (2, 'Complejo La Movediza', 'Quintana 480, Tandil'),
  (3, 'Pádel del Centro',     'Pinto 735, Tandil');

INSERT INTO partidos
  (id, club_id, organizadora_id, fecha_hora, hora_fin, cancha, precio_por_persona,
   categoria, posicion_buscada, nota)
VALUES
  (1, 1, 2, CURRENT_DATE + TIME '19:30',     '21:00', 'Cancha 2 · techada',     9000,
   '6ta', 'reves',
   'Partido tranqui pero competitivo. Llevamos pelotas nuevas, después tomamos algo en el club.'),
  (2, 2, 5, CURRENT_DATE + 1 + TIME '18:00', '19:30', 'Cancha 1 · descubierta', 7500,
   '7ma', 'indistinto', ''),
  (3, 3, 7, CURRENT_DATE + 2 + TIME '10:00', '11:30', 'Cancha 3 · techada',     8500,
   '6ta', 'drive', 'Buscamos alguien que juegue de drive, nivel parejo.'),
  (4, 1, 10, CURRENT_DATE + 3 + TIME '17:00', '18:30', 'Cancha 1 · techada',    9000,
   '5ta', 'indistinto', 'Recién arranco a armar, ¡sumate!');

INSERT INTO inscripciones (partido_id, usuaria_id) VALUES
  (1, 2), (1, 3), (1, 4),
  (2, 5), (2, 6),
  (3, 7), (3, 8), (3, 9),
  (4, 10);

-- We inserted ids by hand, so we move each table's id counter past them.
-- Otherwise the next INSERT would try to reuse id 1 and fail.
SELECT setval('usuarias_id_seq', (SELECT max(id) FROM usuarias));
SELECT setval('clubes_id_seq',   (SELECT max(id) FROM clubes));
SELECT setval('partidos_id_seq', (SELECT max(id) FROM partidos));
