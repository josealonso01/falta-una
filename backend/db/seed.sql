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

-- Fake WhatsApp numbers for two organizers (matches 1 and 3). Lu (match 2) has none,
-- to see the screen without one.
UPDATE usuarias SET telefono = '2490000002' WHERE id = 2;
UPDATE usuarias SET telefono = '2490000007' WHERE id = 7;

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

-- Already played matches (dates in the past), so Perfil has real stats and ranking.
-- 5 to 10: 6ta, with result. 11: 7ma with two "Amiga" spots, with result.
-- 12: played yesterday, WITHOUT result: to test "Cargar resultado" (Josefina organized it).
INSERT INTO partidos
  (id, club_id, organizadora_id, fecha_hora, hora_fin, cancha, precio_por_persona,
   categoria, posicion_buscada, nota, lugares_reservados)
VALUES
  (5,  1, 2, CURRENT_DATE - 14 + TIME '19:00', '20:30', 'Cancha 2 · techada',     9000, '6ta', 'reves',      '', 0),
  (6,  3, 7, CURRENT_DATE - 12 + TIME '18:00', '19:30', 'Cancha 3 · techada',     8500, '6ta', 'drive',      '', 0),
  (7,  1, 1, CURRENT_DATE - 10 + TIME '20:00', '21:30', 'Cancha 1 · techada',     9000, '6ta', 'indistinto', '', 0),
  (8,  2, 3, CURRENT_DATE - 8  + TIME '19:30', '21:00', 'Cancha 1 · descubierta', 7500, '6ta', 'drive',      '', 0),
  (9,  3, 4, CURRENT_DATE - 6  + TIME '10:00', '11:30', 'Cancha 3 · techada',     8500, '6ta', 'reves',      '', 0),
  (10, 1, 2, CURRENT_DATE - 4  + TIME '18:30', '20:00', 'Cancha 2 · techada',     9000, '6ta', 'indistinto', '', 0),
  (11, 2, 5, CURRENT_DATE - 9  + TIME '18:00', '19:30', 'Cancha 1 · descubierta', 7500, '7ma', 'indistinto', '', 2),
  (12, 2, 1, CURRENT_DATE - 1  + TIME '19:00', '20:30', 'Cancha 1 · descubierta', 7500, '6ta', 'drive',
   'Partido de ayer: falta cargar el resultado.', 1),
  -- 13: Caro recorded the result yesterday and Josefina (other pair) has to confirm it
  (13, 1, 2, CURRENT_DATE - 2  + TIME '20:00', '21:30', 'Cancha 2 · techada',     9000, '6ta', 'indistinto', '', 0);

INSERT INTO inscripciones (partido_id, usuaria_id) VALUES
  (1, 2), (1, 3), (1, 4),
  (2, 5), (2, 6),
  (3, 7), (3, 8), (3, 9),
  (4, 10);

-- Played matches: who played in which pair
INSERT INTO inscripciones (partido_id, usuaria_id, pareja) VALUES
  (5, 2, 'A'),  (5, 1, 'A'),  (5, 3, 'B'),  (5, 4, 'B'),   -- Caro + Josefina  vs  Mica + Sofi
  (6, 7, 'A'),  (6, 8, 'A'),  (6, 9, 'B'),  (6, 1, 'B'),   -- Vale + Flor      vs  Juli + Josefina
  (7, 1, 'A'),  (7, 3, 'A'),  (7, 2, 'B'),  (7, 9, 'B'),   -- Josefina + Mica  vs  Caro + Juli
  (8, 3, 'A'),  (8, 4, 'A'),  (8, 7, 'B'),  (8, 8, 'B'),   -- Mica + Sofi      vs  Vale + Flor
  (9, 4, 'A'),  (9, 2, 'A'),  (9, 8, 'B'),  (9, 1, 'B'),   -- Sofi + Caro      vs  Flor + Josefina
  (10, 2, 'A'), (10, 7, 'A'), (10, 1, 'B'), (10, 9, 'B'),  -- Caro + Vale      vs  Josefina + Juli
  (11, 5, 'A'), (11, 6, 'B'),                              -- Lu + Amiga       vs  Agus + Amiga
  (13, 2, 'A'), (13, 4, 'A'), (13, 1, 'B'), (13, 7, 'B');  -- Caro + Sofi      vs  Josefina + Vale

-- Match 12: Josefina + Amiga 1 (reserved spot) + Mica + Flor. No pairs yet: no result.
INSERT INTO inscripciones (partido_id, usuaria_id) VALUES
  (12, 1), (12, 3), (12, 8);

-- Results. Sets are [pair A, pair B]. 5 to 11 already confirmed by someone of the other pair.
INSERT INTO resultados (partido_id, sets, ganadora, cargado_por, confirmado_por, confirmado_en) VALUES
  (5,  '[[6,4],[6,3]]',         'A', 2, 3, now() - interval '13 days'),
  (6,  '[[6,2],[4,6],[10,7]]',  'A', 7, 9, now() - interval '11 days'),  -- 3rd set: super tie-break
  (7,  '[[7,5],[6,4]]',         'A', 1, 2, now() - interval '9 days'),
  (8,  '[[3,6],[6,3],[6,4]]',   'A', 3, 7, now() - interval '7 days'),
  (9,  '[[6,7],[6,4],[10,8]]',  'A', 4, 1, now() - interval '5 days'),
  (10, '[[6,4],[6,2]]',         'A', 2, 9, now() - interval '3 days'),
  (11, '[[6,3],[6,2]]',         'A', 5, 6, now() - interval '8 days');

-- 13: pending. Recorded by Caro yesterday: Josefina or Vale have to confirm it
-- (or it confirms itself 3 days after it was recorded).
INSERT INTO resultados (partido_id, sets, ganadora, cargado_por, actualizado_en) VALUES
  (13, '[[6,4],[7,5]]', 'A', 2, now() - interval '1 day');

-- We inserted ids by hand, so we move each table's id counter past them.
-- Otherwise the next INSERT would try to reuse id 1 and fail.
SELECT setval('usuarias_id_seq', (SELECT max(id) FROM usuarias));
SELECT setval('clubes_id_seq',   (SELECT max(id) FROM clubes));
SELECT setval('partidos_id_seq', (SELECT max(id) FROM partidos));
