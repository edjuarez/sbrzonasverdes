# SBR Zonas Verdes

Sitio web de SBR Zonas Verdes con catálogo de trabajos, galería pública y panel de administración propio. El frontend está construido con React 19, TypeScript, Vite, Tailwind CSS y React Router; la API y el almacenamiento de medios corren en un Worker de Cloudflare con D1 y R2.

## Requisitos

- Node.js 20.19+ (recomendado 22/24)
- npm
- Cuenta de Cloudflare con Wrangler autenticado solo para operaciones remotas

## Desarrollo local

Instalar dependencias:

```bash
npm install
```

La URL de la API está centralizada en `src/services/api.ts`: en desarrollo apunta a `http://localhost:8787` y en producción usa la URL estable del Worker. No hace falta configurar `VITE_API_URL`.

Crear el administrador local (aplica las migraciones en D1 local, genera `SESSION_SECRET` en `worker/.dev.vars` y pide usuario/contraseña de forma interactiva):

```bash
npm run auth:setup -- --local
```

Iniciar el Worker local:

```bash
npx wrangler dev --config worker/wrangler.jsonc --local
```

Si el administrador local ya estaba configurado antes de agregar la Galería, aplicá las migraciones pendientes en D1 local:

```bash
npx wrangler d1 migrations apply sbr-zonas-verdes-db --local --config worker/wrangler.jsonc
```

En otra terminal, iniciar el frontend:

```bash
npm run dev
```

La galería pública queda disponible en `http://localhost:5173/galeria` y el panel en `http://localhost:5173/admin/login`.

> `--local` usa por defecto `worker/.wrangler/state` (versionado en el repo) y `worker/.dev.vars` (ignorado por git). Para no modificar el estado versionado, pasá `--persist-to <carpeta>` tanto a `auth:setup` como a `wrangler dev`; por ejemplo, una carpeta temporal fuera del repositorio.

## Panel de administración

Rutas del panel (layout propio, sin navbar ni footer públicos):

| Ruta | Sección |
| --- | --- |
| `/admin/login` | Inicio de sesión |
| `/admin` | Resumen |
| `/admin/hero` | Textos, botón y slider de portada |
| `/admin/about` | Textos e imagen de Nosotros y secciones adicionales del punto `after-intro` |
| `/admin/services` | Servicios dinámicos con imágenes |
| `/admin/projects` | Trabajos: borrador/publicado, textos y multimedia |
| `/admin/gallery` | Galería: textos, imágenes/videos, orden, borrador/publicado y eliminación |
| `/admin/benefits` | Beneficios (los iconos se asignan en el frontend) |
| `/admin/contact` | Título, descripción y texto del botón |
| `/admin/footer` | Descripción y enlaces |
| `/admin/settings` | Datos del negocio y redes sociales |

### Medios

- Imágenes: JPG, PNG, WebP, AVIF y GIF de hasta 10 MB.
- Videos: MP4 y WebM de hasta 50 MB, permitidos en medios de Trabajos y de Galería.
- La subida se envía en streaming al Worker, se valida por tipo y bytes reales (firma del archivo), y se guarda en R2 con claves generadas por el servidor.
- Al reemplazar o quitar medios, y al eliminar elementos de Galería o secciones adicionales, se borran de R2 solo las claves que ya no están referenciadas por ninguna sección, trabajo, elemento de galería ni sección adicional.
- Los medios del Home se sirven por `GET /api/media?key=...`; los de trabajos publicados por `GET /api/media/:mediaId`; las vistas previas autenticadas usan `GET /api/admin/media/:mediaId`.
- La Galería usa prefijos R2 independientes `gallery/images/` y `gallery/videos/`; sus medios públicos se sirven por `GET /api/gallery/media/:itemId` con soporte de HTTP Range, y sus vistas previas autenticadas por `GET /api/admin/gallery/items/:itemId/media`.
- Las secciones adicionales usan el prefijo R2 `sections/<page_key>/`; sus vistas previas autenticadas se sirven por `GET /api/admin/media?key=...` y las imágenes publicadas por `GET /api/content-sections/media/:id` con URL versionada.

### Galería pública

- Ruta única `/galeria` con filtros locales mediante parámetros de consulta: `?tipo=imagenes` y `?tipo=videos`. Valores inválidos u omitidos muestran todos los elementos.
- Muestra solo elementos publicados, ordenados por posición. Los borradores y sus archivos no son accesibles públicamente.
- Las imágenes se amplían en un visor independiente; los videos usan controles nativos, `preload="metadata"`, sin autoplay y `playsInline`.
- El Worker implementa streaming HTTP Range para los medios de Galería: respuestas `206` con `Content-Range` y `Accept-Ranges: bytes`, y `416` con `Content-Range: bytes */total` para rangos inválidos.
- Los datos de Galería viven en tablas D1 propias y no modifican ni se mezclan con Trabajos.
- El título es opcional para imágenes; en videos sigue siendo obligatorio al editarlos.

### Autenticación y seguridad

- No existe registro público ni credenciales por defecto. El administrador se crea con `auth:setup`.
- La contraseña nunca se envía al Worker: el navegador y el CLI derivan un verificador con PBKDF2-HMAC-SHA-256 (600000 iteraciones, salt aleatorio); el Worker verifica un hash SHA-256 del verificador en tiempo constante. El script `auth:setup` solo guarda ese hash en D1.
- La sesión es un token firmado con HMAC-SHA-256 usando `SESSION_SECRET`. En D1 se guarda el hash del identificador de sesión; la sesión dura 7 días y se revoca en logout o al restablecer contraseña.
- La cookie `sbr_admin_session` es `HttpOnly`, `Path=/api/admin` y no se guarda ningún token en `localStorage`/`sessionStorage`. En producción usa `SameSite=None; Secure`; en localhost usa `SameSite=Lax` sin `Secure`.
- Las operaciones de escritura requieren el header `X-CSRF-Token` y un `Origin` permitido. Las rutas admin rechazan orígenes no permitidos.
- El login limita a 5 intentos fallidos cada 15 minutos por IP y usuario; al superarlo responde `429` con `Retry-After`.
- Si falta `SESSION_SECRET` o mide menos de 32 caracteres, el login responde `503`; los endpoints públicos siguen funcionando.
- Orígenes permitidos automáticamente: `http://localhost:<puerto>`, `http://127.0.0.1:<puerto>`, `https://sbr-zonas-verdes.pages.dev` y las previews legítimas de `sbr-zonas-verdes.pages.dev` (como `https://<hash>.sbr-zonas-verdes.pages.dev` o alias de rama). Otros dominios y otros proyectos de `pages.dev` son rechazados. No se requiere configurar `ALLOWED_ORIGINS`.

> En producción, si el frontend está en `*.pages.dev` y el Worker en `*.workers.dev`, la cookie de sesión es de terceros y algunos navegadores o modos de privacidad pueden bloquearla. Para evitarlo, serví la API bajo el mismo dominio (dominio personalizado o proxy).

### API

Endpoints públicos existentes, sin cambios de contrato:

- `GET /api/health`
- `GET /api/home` y `GET /api/home/:section`
- `GET /api/settings`
- `GET /api/works`
- `GET /api/media?key=...` y `GET /api/media/:mediaId` (solo medios de trabajos publicados)
- `GET /api/gallery` (textos y elementos publicados)
- `GET /api/gallery/media/:itemId` (solo elementos publicados, con HTTP Range)
- `GET /api/content-sections?page=about&slot=after-intro` (solo secciones adicionales publicadas, ordenadas por creación)
- `GET /api/content-sections/media/:id` (imagen de una sección adicional publicada)

Endpoints administrativos bajo `/api/admin`, protegidos por sesión (salvo `auth-config` y `login`):

- `GET /api/admin/auth-config`, `POST /api/admin/login`, `GET /api/admin/session`, `POST /api/admin/logout`
- `GET /api/admin/home`, `GET|PUT /api/admin/home/:section`
- `GET|PUT /api/admin/settings`
- `GET /api/admin/works`, `POST /api/admin/works`, `GET|PATCH|DELETE /api/admin/works/:id`
- `POST /api/admin/works/:id/media`, `PATCH|DELETE /api/admin/works/:id/media/:mediaId`, `POST /api/admin/works/:id/media/:mediaId/replace`, `PUT /api/admin/works/:id/media/order`
- `GET /api/admin/gallery`, `PUT /api/admin/gallery/settings`
- `POST /api/admin/gallery/items?title=...&description=...` (crea un borrador subiendo imagen o video)
- `PATCH|DELETE /api/admin/gallery/items/:itemId`
- `PUT /api/admin/gallery/items/order` (recibe `{ itemIds }` con todos los elementos exactamente una vez y actualiza en lote)
- `GET /api/admin/gallery/items/:itemId/media` (vista previa autenticada con HTTP Range)
- `GET /api/admin/content-sections?page=about` (devuelve `page_key`, `slots` habilitados y `sections`)
- `POST /api/admin/content-sections` (crea una sección oculta; admite imagen opcional)
- `PATCH|DELETE /api/admin/content-sections/:id` (edita contenido, imagen, presentación o visibilidad; elimina con limpieza segura de R2)
- `POST /api/admin/media?scope=home&section=...` y `POST /api/admin/media?scope=sections&page=about`, `POST /api/admin/media/cleanup`, `GET /api/admin/media/:mediaId` y `GET /api/admin/media?key=sections/...`

## D1 y R2

Se reutilizan la base D1 `sbr-zonas-verdes-db` y el bucket R2 `sbr-zonas-verdes-media` existentes. Las migraciones `0001` y `0002` no se modificaron.

La migración `0003_create_admin_auth.sql` agrega:

- `admin_users`: administrador único (`id = 1`) con usuario, hash del verificador, salt y versión KDF.
- `admin_sessions`: hashes de sesiones activas y expiración.
- `auth_rate_limits`: intentos de login por IP y usuario.

La migración `0004_create_gallery.sql` agrega, de forma independiente de Trabajos:

- `gallery_settings`: fila única (`id = 1`) con título y descripción de la página de Galería.
- `gallery_items`: elementos con título, descripción, tipo (`image` o `video`), clave R2, estado (`draft` o `published`) y posición; incluye índice por estado y posición.

La migración `0005_create_content_sections.sql` agrega:

- `content_sections`: secciones adicionales genéricas por `page_key` y `slot_key`, con título, descripción, clave R2 opcional y única, texto alternativo, disposición de imagen (`left`/`right`), alineación de texto (`left`/`center`), presentación (`plain`/`surface`), estado (`draft`/`published`) y posición; incluye índice por página, punto, estado y posición.

`auth:setup` y `auth:reset-password` aplican las migraciones pendientes del entorno elegido. Para aplicar solo las migraciones pendientes en local o producción se puede usar `wrangler d1 migrations apply` con el flag correspondiente.

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | Typecheck de la app y build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck:worker` | Typecheck del Worker |
| `npm run test:admin` | Pruebas locales aisladas de la API admin y pública |
| `npm run auth:setup -- --local` | Crea el administrador y secreto local |
| `npm run auth:setup -- --remote` | Aplica migraciones, configura secreto y crea el administrador remoto |
| `npm run auth:reset-password -- --local` | Restablece la contraseña local e invalida sesiones |
| `npm run auth:reset-password -- --remote` | Restablece la contraseña remota e invalida sesiones |
| `npm run sync:home` / `npm run sync:works` | Scripts existentes de sincronización con R2 (requieren credenciales R2 en `.env.local`) |

Opciones útiles de `auth:setup` y `auth:reset-password`:

- `--rotate-secret`: rota `SESSION_SECRET` aunque ya exista (invalida las sesiones activas).
- `--persist-to <carpeta>`: usa un estado local D1/R2 alternativo con `--local`.
- `--dev-vars <archivo>`: usa otro archivo para el `SESSION_SECRET` local.

## Pruebas

```bash
npm run lint
npm run build
npm run typecheck:worker
npm run test:admin
```

`npm run test:admin` levanta un Worker local en un puerto libre con D1/R2 en un directorio temporal propio (no toca `worker/.wrangler/state` ni recursos remotos). Verifica endpoints públicos, CORS, login, CSRF, orígenes, rate limit, expiración y revocación de sesión, CRUD de secciones, configuración, trabajos, galería independiente y secciones adicionales de Nosotros (borrador, publicación, edición, reemplazo de imagen, ocultar/mostrar, orden, eliminación y limpieza segura en R2), subida/validación/reemplazo/orden/limpieza de medios, visibilidad de borradores, streaming HTTP Range de Galería, y la regresión de la API pública.

## Despliegue

El despliegue no es automático. Orden recomendado para producción:

1. Aplicar las migraciones pendientes en D1 remoto (incluidas `0004_create_gallery.sql` y `0005_create_content_sections.sql`):

   ```bash
   npx wrangler d1 migrations apply sbr-zonas-verdes-db --remote --config worker/wrangler.jsonc
   ```

2. Desplegar el Worker (debe existir antes de ejecutar la configuración remota, porque el CLI consulta sus secretos):

   ```bash
   npx wrangler deploy --config worker/wrangler.jsonc
   ```

3. Crear `SESSION_SECRET` remoto si falta y crear el administrador si todavía no existe:

   ```bash
   npm run auth:setup -- --remote
   ```

   No hay usuario ni contraseña por defecto; el comando pide usuario y contraseña de forma interactiva (mínimo 8 caracteres) y no muestra la contraseña al escribirla.

4. Construir el frontend y desplegar el contenido de `dist/` en Cloudflare Pages:

   ```bash
   npm run build
   ```

Si ya existe un administrador y solo querés cambiar la contraseña:

```bash
npm run auth:reset-password -- --remote
```

Las pruebas locales no aplican cambios remotos.
