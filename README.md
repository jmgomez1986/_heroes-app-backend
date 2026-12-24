# Heroes App — Backend

API REST para administrar un catálogo de superhéroes: creación, consulta paginada, edición y borrado. Construida con Express y TypeScript sobre MongoDB (mongoose), con el **slug** como identificador público de cada héroe (ej: `heroes/superman`).

## Stack

| Herramienta | Uso |
|---|---|
| Node.js + Express 5 | Servidor HTTP y routing |
| TypeScript | Tipado estático (`tsc` para compilar, `tsx` en desarrollo) |
| MongoDB + mongoose 9 | Persistencia (cluster en MongoDB Atlas) |
| express-validator | Validación de input en las rutas |
| bcrypt | Hash de passwords en el servidor (coste 12, límite de 72 bytes) |
| jsonwebtoken | Firma y verificación del JWT de sesión (`JWT_SECRET`) |
| slug | Generación del slug a partir del alias |
| Cloudinary | Hosting de las imágenes de los héroes (SDK oficial) |
| cors | Whitelist de orígenes para el frontend |

## Puesta en marcha

1. Instalar dependencias: `npm install`
2. Crear tu `.env` a partir de `.env.template` (ver [Variables de entorno](#variables-de-entorno))
3. Levantar en modo desarrollo: `npm run dev`
4. Verificar: `curl http://localhost:4000/api/heroes`

> **Nota sobre CORS**: la API solo acepta requests con `Origin` en la whitelist. Para probar con curl o Postman (que no envían `Origin`), setear `ALLOW_NO_ORIGIN=true` en el `.env`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo con recarga automática (tsx watch). Acepta requests sin `Origin` (curl, Postman) si `ALLOW_NO_ORIGIN=true` está en el `.env` |
| `npm run build` | Compila a JavaScript en `dist/` |
| `npm start` | Ejecuta la versión compilada desde `dist/` |
| `npm run seed` | **Pisa** la colección `heroes`: borra los datos actuales y carga los 25 héroes de `src/data/heroes-full-alias.json` (restaurar catálogo) |

## Tests

- `npm run test` — corre la suite completa (vitest + supertest)
- `npm run test:coverage` — ídem + reporte HTML en `coverage/` (abrir `coverage/index.html`)

Los tests **no tocan la base de datos real**: los casos que consultan datos corren contra una **MongoDB en memoria** (`mongodb-memory-server`) que se crea y destruye con la suite. `NODE_ENV=test` (lo setea Vitest automáticamente) habilita el CORS para clientes sin `Origin`, y `vitest.config.ts` setea un `JWT_SECRET` de test para que `src/utils/jwt.ts` cargue sin usar el secreto real.

La carpeta `src/tests/` **espeja la estructura de `src/`**: los tests de `config/`, `controllers/`, `middleware/` y `utils/` viven en la misma subruta que el archivo que prueban, y `server.test.ts` cubre el `server.ts` raíz.

Cobertura actual: validación de GET/POST (`400` con mensajes exactos, incluida la acumulación de errores), paginación completa del GET (defaults, ventanas exactas por `_id`, última página parcial, página inexistente con metadata intacta y colección vacía), **GET por slug** (200 con el documento sin `__v`, 404 con slug bien formado inexistente, 400 por slug requerido-vacío y por cada variante de formato inválido), **stats** (totales del catálogo por categoría —incluida `Anti-hero`— y por estado, 500 con mensaje propio si la consulta falla y la ruta no sombreada por `/:slug`), **filtros de texto libre** (`name`/`alias`/`team`/`universe` con contains, normalización de acentos y artículo inicial), **filtros de valor cerrado** (`category`/`status` exactos, case-insensitive, omisión de `all` solo en category, 400 por status fuera del dominio), combinación AND entre filtros y paginado, y params fuera de la whitelist ignorados, ciclo de vida completo del CRUD contra Mongo en memoria — **POST** (201 con slug generado desde el alias, documento completo, persistencia, conflictos 409 por name/alias/slug), **PATCH** (semántica parcial, `name` inmutable, regeneración de slug por cambio de alias con invalidación de la URL vieja, 409 por colisión con otro héroe, casing que conserva el slug, 404) y **DELETE** (borrado real verificado en la colección y 404) — y subida de **imagen** (404, 415 por content-type, 400 por body vacío, 413 por el límite de 1MB del parser, 500 si Cloudinary falla dejando el héroe intacto, y 200 con la URL persistida; Cloudinary se **mockea** por ser un servicio externo de pago, todo lo demás corre real).

## Variables de entorno

Definidas en `.env` (no se versiona; usar `.env.template` como guía):

| Variable | Obligatoria | Descripción |
|---|---|---|
| `PORT` | No (default `4000`) | Puerto donde escucha el servidor |
| `MONGODB_URI` | **Sí** | Connection string de MongoDB. Sin esta variable el proceso corta con error claro |
| `MONGODB_USERNAME` / `MONGODB_PASSWORD` | No | Solo como referencia del user de Atlas; la autenticación viaja dentro del `MONGODB_URI` |
| `FRONTEND_URL` | Sí | Origen del frontend autorizado por CORS (ej: `http://localhost:5173`) |
| `ALLOW_NO_ORIGIN` | No (default apagado) | `true` habilita clientes sin header `Origin` (Postman, curl, health checks). Comparación estricta: cualquier otro valor deja la whitelist cerrada |
| `CLOUDINARY_NAME` | **Sí** (para upload de imágenes) | Cloud name de la cuenta de Cloudinary |
| `CLOUDINARY_API_KEY` | **Sí** (para upload de imágenes) | API key de Cloudinary |
| `CLOUDINARY_API_SECRET` | **Sí** (para upload de imágenes) | API secret de Cloudinary (secreto: nunca exponer del lado del front) |

## Endpoints

Base URL: `http://localhost:4000/api`

### `GET /health` — Healthcheck público

Fuera del prefijo `/api`: `http://localhost:4000/health` (en producción, `https://<host>/health`). No requiere autenticación ni headers.

**200 OK:** `{ "status": "ok" }`

Se usa para el keep-alive externo: un monitor (cron-job.org) llama cada ~10 minutos para que el plan free de Render no duerma el servicio por inactividad. Es público justamente porque el monitor no tiene token, y está registrado **antes** de `/api` en `src/server.ts` para que siga siéndolo cuando se agregue el middleware de JWT. No consulta MongoDB ni Cloudinary: solo confirma que el proceso responde, así un hipo de la DB no marca el servicio como caído.

### `POST /auth/register` — Crear cuenta

Body: `{ "firstname": "...", "lastname": "...", "email": "...", "password": "..." }`. El email se normaliza a minúsculas y se guarda con índice único `{ email: 1 }`; el password se hashea **en el servidor** con bcrypt (coste 12) y nunca se devuelve en la respuesta. Largo del password: mínimo 8 caracteres, máximo 72 bytes UTF-8 (límite real de bcrypt; verificado con `Buffer.byteLength` porque `isLength` cuenta caracteres, no bytes).

- `201` — creada. Body: `{ "msg": "Account created successfully." }`
- `400` — validación de entrada. Body: `{ "errors": [ ... ] }`
- `409` — email ya registrado. Body: `{ "msg": "User already exists with this email." }` (o `{ "msg": "Duplicated value for: email" }` si dos requests concurrentes chocan con el índice único)

> Este endpoint no emite JWT: el token se obtiene con `POST /auth/login`.

### `POST /auth/login` — Iniciar sesión

Body: `{ "email": "...", "password": "..." }`. El email se normaliza a minúsculas y el password se compara con el hash guardado (bcrypt). Las credenciales viajan en plaintext por HTTPS; **el hash se calcula siempre en el servidor**.

- `200` — OK. Body: `{ "msg": "Login successful.", "response": { "user": { _id, firstname, lastname, email }, "token": "<jwt>" } }`
- `400` — validación de entrada. Body: `{ "errors": [ ... ] }`
- `401` — email inexistente o password incorrecto (misma respuesta para ambos, para no revelar si la cuenta existe). Body: `{ "msg": "Invalid credentials." }`

El token JWT se firma con `JWT_SECRET` (`expiresIn: '30d'`) y se envía en el header `Authorization: Bearer <token>`. Todavía **no se exige en `/api/heroes`**.

### `GET /auth/me` — Usuario actual

Requiere `Authorization: Bearer <token>`. El middleware `authenticate` valida el JWT y carga el usuario desde la DB.

- `200` — OK. Body: `{ "_id": "...", "firstname": "...", "lastname": "...", "email": "..." }` (sin `password`)
- `401` — header faltante (`{ "msg": "Not authorized." }`) o token inválido/expirado/usuario inexistente (`{ "msg": "Invalid token." }`)

### `GET /heroes` — Listar con paginación

| Query param | Default | Restricción |
|---|---|---|
| `page` | `1` | Entero ≥ 1 |
| `elements_per_page` | `10` | Entero entre 1 y 50 |
| `name` | — | Texto libre; "contiene", case-insensitive y acento-insensitive |
| `alias` | — | Ídem |
| `team` | — | Ídem; ignora el artículo inicial (`los vengadores` matchea `Vengadores`) |
| `universe` | — | Ídem |
| `category` | — | Exacto (`Hero` \| `Villain` \| `Anti-hero`), case-insensitive (selector en el front); `all` = sin filtro (radio "Todos") |
| `status` | — | Exacto (`Active` \| `Inactive` \| `Deceased`), case-insensitive; otro valor → `400` |

Los filtros se **combinan** entre sí (AND) y con el paginado (`?name=bruce&elements_per_page=2`), y `total_elements` / `total_pages` reflejan el resultado filtrado, no el dataset completo. Los filtros de texto libre viven en `FILTERABLE_TEXT_FIELDS` y los de valor cerrado en `FILTERABLE_EXACT_FIELDS` (`src/constants/default.constants.ts`): sumar un campo de texto ahí agrega su validación y su filtro sin tocar el controlador. La comparación de texto es "contiene", case-insensitive y **acento-insensitive**: `?team=jovenes` encuentra `Jóvenes Titanes` y `?team=los vengadores` encuentra `Vengadores` (el acento lo aporta el documento guardado, no el query). `description` no es filtrable. Un query param fuera de la whitelist se ignora (no filtra, no falla). `category=all` (el radio "Todos" del front) se omite sin importar el casing y devuelve el catálogo completo; los demás filtros siguen aplicando (AND). `all` es exclusivo de `category`: en `status`, cualquier valor fuera del dominio sigue respondiendo `400`.

**200 OK:**

```json
{
  "total_pages": 1,
  "current_page": 1,
  "elements_per_page": 10,
  "total_elements": 4,
  "data": [
    { "_id": "...", "name": "Clark Kent", "alias": "Superman", "slug": "superman", "powers": ["Súper fuerza"], "...": "..." }
  ]
}
```

Pedir una página más allá de la última devuelve `data: []` con la metadata real, para que el front detecte que llegó al final. Parámetros inválidos (`page=0`, `page=abc`, `elements_per_page=51`) devuelven `400`.

### `GET /heroes/stats` — Totales del catálogo

Devuelve los contadores del catálogo sin paginación ni filtros: totales generales, por categoría (`Hero` / `Villain` / `Anti-hero`) y por estado.

```json
// GET /api/heroes/stats → 200
{
  "total_elements": 25,
  "total_heroes": 18,
  "total_villains": 6,
  "total_anti_heroes": 1,
  "total_active": 21,
  "total_inactive": 3,
  "total_deceased": 1
}
```

- `200` — totales calculados sobre la colección completa
- `500` — fallo de la consulta a la DB. Body: `{ "msg": "Error fetching hero stats." }`

> **Ruta reservada**: `stats` no puede usarse como slug de un héroe — esta ruta se declara antes que `GET /heroes/:slug` para que la estática no sea capturada por la dinámica (regla de Express: las rutas específicas primero).

### `GET /heroes/:slug` — Obtener un héroe por slug

Devuelve el documento completo del héroe cuyo slug coincida. El slug se valida **antes** de tocar la DB: tiene que ser un slug bien formado (minúsculas y números en palabras separadas por guiones simples, sin guiones en los bordes — el mismo formato que genera la librería `slug`).

```json
// GET /api/heroes/superman → 200
{
  "_id": "...",
  "name": "Clark Kent",
  "alias": "Superman",
  "slug": "superman",
  "powers": ["Súper fuerza"],
  "description": "...",
  "team": "...",
  "status": "...",
  "category": "...",
  "universe": "...",
  "image": "..."
}
```

- `200` — encontrado. Body: el héroe directo (sin wrapper ni `__v`)
- `400` — slug faltante o con formato inválido (`Super Man`, `SUPERMAN`, `super_man`, `-superman-`, `super--man`, símbolos, no-ASCII). Body: `{ "errors": [ ... ] }`
- `404` — slug bien formado pero ningún héroe con ese slug. Body: `{ "msg": "Hero not found." }`

### `POST /heroes` — Crear

Campos requeridos en el body: `name`, `alias`, `description`, `team`, `status`, `category`, `universe`. Opcionales: `powers` (array de strings), `image`.

El **slug se genera automáticamente a partir del alias** (`Superman Prime` → `superman-prime`) y no se acepta del body.

- `201` — creado. Body: `{ "msg": "Hero created correctly.", "response": { ...heroe creado con su slug e _id } }`
- `400` — falta un campo requerido. Body: `{ "errors": [ { "msg": "Description is required", ... } ] }`
- `409` — ya existe un héroe con el mismo alias, o cuyo alias genera el mismo slug

### `PATCH /heroes/:slug` — Editar (semántica parcial)

Solo aplica los campos presentes en el body (whitelist): `description`, `powers`, `team`, `image`, `status`, `category`, `universe`.

Reglas especiales:

- **`name`**: inmutable. Si se envía un valor distinto → `400`
- **`alias`**: editable. Al cambiarlo, **el slug se regenera** para reflejar el alias actual. Si el slug nuevo pertenece a otro héroe → `409`
- Consecuencia: editar el alias invalida la URL anterior (la URL vieja pasa a dar `404`)

- `200` — editado. Body: `{ "msg": "Hero modified correctly", "response": { ...heroe actualizado } }`
- `404` — no existe héroe con ese slug

### `DELETE /heroes/:slug` — Borrar

- `200` — borrado. Body: `{ "msg": "Hero deleted correctly." }`
- `404` — no existe héroe con ese slug

### `POST /heroes/:slug/image` — Subir imagen del héroe

Se consume **después de crear (o editar) el héroe**: el front llama primero al `POST`/`PATCH` de datos y, si salió bien, sube la imagen con el slug del héroe.

El body **no es JSON ni multipart**: es el archivo binario crudo como body entero, con `Content-Type: image/png` o `image/jpeg`. Tamaño máximo: `1MB`.

```js
// Angular / Front
this.http.post(`${apiUrl}/heroes/${slug}/image`, file, {
  headers: { 'Content-Type': file.type },
});
```

- `200` — imagen subida. Body: `{ "msg": "Image uploaded correctly.", "response": { ...heroe actualizado, con image = secure_url de Cloudinary } }`
- `400` — body vacío o no llega como binario
- `404` — no existe héroe con ese slug
- `413` — el body supera el límite de tamaño (`1MB` en la imagen, default de `100KB` en los endpoints JSON)
- `415` — `Content-Type` distinto de PNG/JPEG

### Cualquier endpoint

- `403` — `Origin` de la request fuera de la whitelist de CORS: `Origin not allowed by CORS.`

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| **Slug como identificador público** en lugar del `_id` de Mongo | URLs legibles y estables (`heroes/superman` vs `heroes/665f1a2b...`). El `_id` sigue existiendo internamente (se usa para ordenar la paginación) |
| **Unicidad garantizada por índice único en la DB** (`unique: true` en `slug`) | Los checks a nivel app pueden perder una carrera con requests concurrentes; el índice único es la última línea de defensa. Las violaciones (`E11000`) se mapean a `409` en el error handler global |
| **Slug regenerado al editar el alias** | Alias y slug van siempre sincronizados: la URL refleja el alias actual. Aceptamos que editar un alias invalida la URL previa |
| **Alias editable, `name` inmutable** | Un héroe evoluciona ("Supermann" → "Superman Prime"), pero su nombre civil no cambia |
| **Whitelist de campos editables** (nunca copiar `req.body` completo) | Protección contra *mass assignment*: solo los campos autorizados se copian al documento |
| **Check + índice único en dos capas** | El check a nivel app da mensajes amigables (`409` con detalle); el índice garantiza la invariante siempre |
| **Controladores por dominio en clases con métodos estáticos** (`HeroesController`) | Cada entidad agrupa los handlers de sus endpoints en una clase propia, en lugar de un archivo plano de constantes; el router queda delgado y solo define rutas y validaciones |
| **Comentarios de código en español, mensajes de API en inglés** | Convención del proyecto: el código se lee en español, la API expone mensajes en inglés |
| **CORS con whitelist y `ALLOW_NO_ORIGIN`** | Solo el origen del frontend consume la API desde un browser; la env var (comparación estricta contra `true`) habilita clientes sin `Origin` (Postman, curl) sin atar la decisión al entorno de ejecución |
| **CORS-rejected mapeado a `403` dedicado** | El rechazo es una decisión del **cliente** (origin fuera de la whitelist), no un fallo del servidor: el error viaja con el status adjunto (convención de Express) y el errorHandler lo responde `403 'Origin not allowed by CORS.'` sin `console.error` — antes caía como `500 'Internal server error.'`, que es mentira: el servidor está sano |
| **Imagen como endpoint separado del CRUD** (`POST /heroes/:slug/image`) | Cloudinary es una API externa con su propio dominio de fallas: si la subida falla, el héroe ya existe y el front reintenta solo la imagen. El `POST`/`PATCH` de datos quedan JSON puro, sin multipart |
| **Imagen como binario crudo (`express.raw`), no multipart** | El body entero es la imagen: no hay que agregar multer/formidable solo para desarmar el sobre multipart. El límite (1MB) lo corta el parser mismo y el handler lo mapea a `413` |
| **Identidad del asset estable (`imagePublicId` en el schema)** | El `public_id` de la primera subida (`heroes-app/<slug>`) se **guarda** y las re-subidas lo **reutilizan**: el slug puede regenerarse cuantas veces cambie el alias sin mover el asset en Cloudinary (cero huérfanos, la URL guardada sigue válida) |
| **Primer `public_id` verificado contra la DB (sufijo `-2`, `-3`...)** | Un slug liberado por un rename puede ser reclamado por otro héroe (`Superman → Superman Prime`, luego `Flash → Superman`): sin el check, la re-subida del nuevo pisaría el asset del anterior (dos héroes con la misma imagen, corrupción silenciosa). El sufijo mantiene nombres legibles en el dashboard |
| **`folder` fuera de las options de upload** | Cloudinary **concatena** `folder + public_id` cuando ambos viajan: se pasa el id completo (carpeta incluida) para no prefijar dos veces |
| **Destroy best-effort al borrar el héroe** | El asset en Cloudinary muere con su héroe (el último caso de huérfano). El borrado del héroe **jamás** depende de Cloudinary: si el destroy falla, el `DELETE` responde igual y el log nombra el `public_id` para limpieza manual |
| **Rutas específicas antes que dinámicas** (`/heroes/stats` declarada antes de `/heroes/:slug`) | Express matchea en orden de registro: si la dinámica con parámetro va primera, captura `stats` como slug y el endpoint devolvía `404 Hero not found.` |
| **Filtros de texto acento-insensitive en la regex, no en la data** | `$regex` ignora la collation de Mongo, y guardar sin acentos degradaría el display (`Capitán América`, `Súper fuerza` en 23 héroes). El query se normaliza y cada letra se expande a sus variantes: la data conserva su grafía y `?name=capitan` igual encuentra `Capitán América` |
| **Body demasiado grande mapeado a `413` en el error handler global** | `express.raw` (imágenes: 1MB) y `express.json` (default 100KB) cortan fuera del handler; sin el mapeo, Express 5 lo delegaba al error handler y quedaba como `500` engañoso |
| **Stats calculados con una sola `aggregation`** (`$group` por `status` + `category`) | El endpoint hacía 7 `countDocuments` **en serie**: 7 round trips a Atlas que sumaban ~0,9 s de espera pura (medido en el deploy: 1,53 s contra 0,67 s del listado paginado, con payloads invertidos — 136 B más lento que 3,5 kB). `$group` devuelve la tabla de combinaciones en **un** viaje y el total sale de sumar los grupos, sin query extra. Sin índice: agrupar sobre 25 documentos recorre la colección en microsegundos, y un índice `{ status, category }` recién paga a partir de volúmenes grandes |
| **Healthcheck público y sin dependencias** (`GET /health`) | El monitor externo no tiene credenciales, así que la ruta va antes de `/api` y antes del middleware de JWT. No toca Mongo ni Cloudinary: si la DB falla, el keep-alive igual responde `200` y no genera falsas alarmas |

## Estructura del proyecto

```text
src/
├── config/
│   ├── cloudinary.ts   # Config del SDK de Cloudinary (credenciales del .env)
│   ├── cors.ts        # Whitelist de orígenes (FRONTEND_URL, ALLOW_NO_ORIGIN)
│   └── db.ts          # Conexión a MongoDB via mongoose
├── constants/
│   └── default.constants.ts   # Defaults de paginación y campos editables
├── data/
│   ├── catalog.ts      # Dataset tipado con IHero + seedHeroes (con _id explícito)
│   └── heroes-full-alias.json   # Catálogo de héroes (única fuente de verdad)
├── dtos/
│   ├── hero.dto.ts    # Interfaces IHero e IHeroPageResponse
│   └── user.dto.ts    # Interfaces IUser e IPublicUser (sin password)
├── controllers/
│   ├── AuthController.ts     # Registro, login y usuario actual
│   └── HeroesController.ts   # Lógica de los endpoints de heroes como métodos estáticos de la clase
├── middleware/
│   ├── auth.ts        # authenticate: valida Bearer JWT y carga req.user
│   ├── errors.ts      # Error handler global (E11000 -> 409, body grande -> 413, CORS -> 403, resto -> 500)
│   └── validation.ts  # Respuesta 400 con los errores de express-validator
├── models/
│   ├── Hero.ts        # Schema de mongoose (slug con índice único)
│   ├── User.ts        # Schema de mongoose (email único, password select: false)
│   └── index.ts       # Registro central de modelos (importado por server.ts)
├── routers/
│   ├── authRouter.ts     # Rutas de /api/auth + validaciones de input
│   └── heroesRouter.ts   # Rutas de /api/heroes + validaciones de input, delegando a HeroesController
├── utils/
│   ├── auth.ts        # hashPassword / comparePassword sobre bcrypt (coste 12, límite 72 bytes)
│   ├── filters.ts     # Filtros de query string contra whitelists (acentos, escape, all)
│   ├── jwt.ts         # generateJWT / decodedJWT, fail-fast de JWT_SECRET
│   └── seed-guard.ts  # Guarda fail-fast del seed contra la DB de producción
├── tests/             # Espeja la estructura de src/
│   ├── server.test.ts             # Healthcheck público: 200 sin auth (Supertest)
│   ├── config/
│   │   └── cors.test.ts           # CORS: whitelist por origin y fail-fast de FRONTEND_URL
│   ├── controllers/
│   │   ├── auth/
│   │   │   ├── auth-register.test.ts  # 201, 409 sin fugas y 400s de validación
│   │   │   ├── auth-login.test.ts     # 200 con JWT verificable, 401 uniforme y 400s
│   │   │   └── auth-me.test.ts        # 401 sin/invalid token, 200 sin password
│   │   └── heroes/                # Suite del CRUD, filtros, stats, paginación e imagen
│   ├── middleware/
│   │   ├── auth.test.ts           # authenticate: esquema, token inválido/expirado,usuario borrado
│   │   └── errors.test.ts         # errorHandler global: E11000 -> 409, CORS -> 403 y fallback -> 500
│   └── utils/
│       ├── auth.test.ts           # Hash: round-trip, salt único y límite de 72 bytes
│       ├── filters.test.ts        # Escape de regex, acentos, artículo inicial y category=all
│       ├── jwt.test.ts            # Firma/verificación y fail-fast de JWT_SECRET
│       └── seed-guard.test.ts     # Guarda del seed contra producción
├── server.ts          # Configuración de Express (CORS, JSON, /health público, rutas, error handler)
└── index.ts           # Punto de entrada: levanta el server en PORT
```
