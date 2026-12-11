# Falta una

App web para organizar partidos de pádel **exclusiva para mujeres**, organizada por categorías.
Resuelve el caos de armar partidos por grupos de WhatsApp: una jugadora publica un partido
(club, día, hora, categoría) y otras se suman hasta completar los 4 lugares.

- Ciudad inicial: Tandil, Argentina
- Repo: https://github.com/josealonso01/falta-una
- Diseño de referencia (pantallas): canvas "Falta una - pantallas" en Claude, exportado en `diseno/`
  (un `.png` por pantalla para ver cómo se ve y un `.html` con los estilos exactos)

## Sobre mí y cómo trabajar conmigo

- Estoy retomando la programación después de mucho tiempo: explicame brevemente qué hace cada cambio
  y por qué, sin dar por sentado que me acuerdo de los conceptos.
- Avanzá de a pasos chicos. Al terminar cada paso, decime cómo probarlo y esperá que confirme antes de seguir.
- Hablame en inglés. La interfaz de la app sigue en español (rioplatense) y los nombres en el código
  también (partidos, jugadoras, categoria…).
- Al cerrar cada etapa, recordame hacer `git add . && git commit -m "..." && git push`.
- Antes de cambios grandes (nuevas dependencias, cambios de estructura), mostrame el plan primero.
- Trabajo en Windows con Git Bash / PowerShell dentro de VS Code.

## Stack

- **backend/**: Node.js 26 + Express 5, ES modules (`"type": "module"` en package.json), puerto 3000, `cors` habilitado
- **frontend/**: React + Vite (JavaScript, no TypeScript), puerto 5173, linter Oxlint
- **Base de datos**: PostgreSQL (todavía no implementada; hoy los datos viven en un array en memoria,
  así que todo lo creado se pierde al reiniciar el backend)
- Router: `react-router-dom` v7
- Sin librería de estilos: CSS plano en `App.css`

## Cómo correrlo

Dos terminales:

```bash
# Terminal 1
cd backend
node --watch index.js

# Terminal 2
cd frontend
npm run dev
```

## Estado actual

Las 4 pantallas del diseño están implementadas, con datos en memoria y una **usuaria actual fija**
(Josefina A., id 1, 6ta, revés) hasta que exista el login. Está definida en `USUARIA_ACTUAL`
(`backend/index.js`) y en `frontend/src/usuariaActual.js`: si cambia una, cambiar la otra.

### Backend (`backend/index.js`)
- `GET /api/partidos` → partidos no cancelados (cada uno con `anotadas` calculado)
- `GET /api/partidos/:id` → un partido, o 404 `{ error: 'Partido no encontrado' }`
- `POST /api/partidos` → crea un partido (valida club, fecha/hora futura, categoría, faltan 1–3,
  posición, nota ≤ 300). La organizadora es la usuaria actual; los lugares ya ocupados se llenan con
  "Amiga N" de relleno. Responde 201, o 400 `{ error }`
- `POST /api/partidos/:id/inscripciones` → sumarse (409 si ya está, si está completo o cancelado)
- `DELETE /api/partidos/:id/inscripciones` → bajarse (400 si no está o si es la organizadora)
- `DELETE /api/partidos/:id` → cancelar (solo la organizadora, si no 403); queda `estado: 'cancelado'`
- `GET /api/yo` → perfil de la usuaria actual. `proximos` es real (sus partidos futuros no cancelados);
  `stats` y `ranking` son datos de prueba hasta tener resultados
- Forma de un partido: `{ id, estado ('abierto'|'cancelado'), club, direccion, fecha ('YYYY-MM-DDTHH:MM'),
  horaFin, cancha, precioPorPersona (number|null), categoria, posicionBuscada, nota,
  jugadoras: [{ id, nombre, posicion, organiza? }], anotadas }`
- Posiciones como claves: `'drive' | 'reves' | 'indistinto'` (el texto "Revés" se arma en el frontend)

### Frontend (`frontend/src/`)
- `App.jsx`: rutas `/`, `/partidos/:id`, `/crear`, `/perfil`
- `pages/`: `Inicio` (filtro por categoría, botón flotante), `Detalle` (sumarme / bajarme / cancelar
  según quién sos), `Crear` (formulario controlado → POST, después navega al detalle), `Perfil`
- `components/`: `TarjetaPartido`, `BarraInferior` (NavLink), `Avatar` (iniciales, opción `grande`)
- `fechas.js`: `formatearCuando` ("Hoy · 19:30"), `formatearDia` ("Hoy, vie 11"), `formatearHora`
- Estilos: todo en `App.css`
- Pendiente chico: el botón "Compartir" no hace nada todavía; el club es texto libre (sin lista de clubes)

## Diseño

Mobile-first (pensado para celular, ancho máx ~420px en desktop), estética rosa sutil, limpia, deportiva.

| Token | Valor |
|---|---|
| Color principal (botones, acentos) | `#B83A6B` (hover `#8E2C55`) |
| Fondo de la app | `#FFF6F8` |
| Superficie (tarjetas) | `#FFFFFF` |
| Chip fondo / texto | `#FBE4EC` / `#8E2C55` |
| Bordes suaves | `#F1CFDC` |
| Texto principal | `#2B1A22` |
| Texto secundario | `#7A5C68` (no usar grises más claros para texto: contraste) |
| Puntito lleno / vacío | `#E9A8C0` / borde punteado `#D98AA9` |
| Estado "Completo" fondo / texto | `#E3F2EA` / `#2F6B4F` |

- Tipografía: **Plus Jakarta Sans** (400, 600, 700, 800)
- Bordes redondeados: tarjetas 16–18px, botones 12–14px, chips 999px
- Sombra de tarjeta: `0 4px 16px rgba(184,58,107,0.08)`
- Botones y áreas táctiles de al menos 44px de alto
- Sin emojis en la interfaz; íconos de línea (SVG simples)

### Pantallas
1. **Inicio**: lista de partidos que buscan jugadora + chips para filtrar por categoría (Todas, 8va…1ra) +
   botón flotante "Crear partido" + barra inferior (Partidos / Crear / Perfil)
2. **Detalle del partido**: club, día, horario, cancha, precio por persona, dirección, grilla de las 4 jugadoras
   (con posición: drive/revés; el lugar libre dice "Tu lugar"), nota de la organizadora, botones "Compartir" y "Sumarme al partido"
3. **Crear partido**: club, día, hora, categoría (chips), cuántas faltan (1/2/3), posición buscada
   (Drive / Revés / Indistinto), nota opcional, botón "Publicar partido"
4. **Perfil**: avatar con iniciales, nombre, categoría y posición, stats (partidos, ganados, puesto en ranking),
   próximos partidos, ranking entre amigas de la misma categoría

## Reglas del negocio

- Solo mujeres. Cada jugadora tiene una categoría (8va a 1ra) y una posición preferida (drive, revés, indistinto).
- Un partido tiene 4 lugares; la organizadora ocupa uno.
- Categorías de pádel argentinas: 8va (inicial) → 1ra (más alta).
- Una jugadora no puede anotarse dos veces al mismo partido ni en un partido completo.
- La organizadora puede cancelar el partido; una jugadora puede bajarse.

## Modelo de datos (propuesta, a revisar al implementar PostgreSQL)

- **usuarias**: id, nombre, email, password_hash, categoria, posicion, ciudad, creada_en
- **clubes**: id, nombre, direccion, ciudad
- **partidos**: id, club_id, organizadora_id, fecha_hora, categoria, cancha, precio_por_persona, posicion_buscada, nota, estado (abierto/completo/cancelado), creado_en
- **inscripciones**: id, partido_id, usuaria_id, creada_en (único por partido_id + usuaria_id)
- **resultados** (más adelante, para el ranking): partido_id, pareja ganadora, score

## Plan por etapas

1. ~~Filtro por categoría en Inicio~~ ✔
2. ~~React Router + estructura en `pages/` y `components/` + navegación~~ ✔
3. ~~Detalle del partido~~ ✔
4. ~~Crear partido: formulario + `POST /api/partidos`~~ ✔
5. ~~Sumarse / bajarse / cancelar~~ ✔
6. ~~Perfil (stats y ranking con datos de prueba)~~ ✔
7. PostgreSQL: reemplazar el array por la base de datos (tablas de arriba)
8. Registro e inicio de sesión (contraseñas hasheadas, sesiones o JWT); reemplaza a la usuaria actual fija
9. Resultados de partidos y ranking real entre amigas
10. Deploy (front y back online)

Etapa actual: **7**.
