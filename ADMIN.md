# Panel de convocatorias (`corppaz.org/admin`)

Desde el panel se crean, editan, activan, duplican y eliminan vacantes y solicitudes de cotización, con vista previa en vivo.
Al guardar, el sitio se reconstruye solo y los cambios aparecen en corppaz.org en 1 a 3 minutos.

## Cómo está protegido

| Capa | Qué hace |
|---|---|
| Cloudflare Access | Se pone delante de `/admin` y `/api/admin`. Pide el correo y manda un código; solo pasan los correos de su política. Los bots ni llegan al sitio. |
| Verificación del token (`server/auth.ts`) | Cada petición al API revisa la firma del token de Access, el equipo, la aplicación y la vigencia, y que el correo esté en `ADMIN_EMAILS`. Si falta configuración, rechaza todo. |
| SQL injection | Todas las consultas usan parámetros (`bind`); nunca se arma SQL con texto del usuario (`server/convocatorias.ts`). |
| Validación (`src/lib/admin/esquema.ts`) | Solo se aceptan campos conocidos, con tipo y largo máximo. Lo demás se descarta. |
| XSS | Todo el texto se escapa al mostrarlo (`src/lib/html.ts`). El único formato permitido es la negrita: `**texto**`. |
| CSRF | Las escrituras exigen el mismo origen, una cabecera propia y JSON (`functions/api/admin/_middleware.ts`). |
| Cabeceras | El panel usa CSP estricta, no se puede meter en iframes de otros sitios y no se indexa (`public/_headers`). |
| Auditoría | La tabla `auditoria` guarda quién hizo qué, cuándo, desde qué IP y cómo estaba antes. |

## Configuración inicial (una sola vez)

### 1. Cloudflare Zero Trust (gratis hasta 50 usuarios)
1. En dash.cloudflare.com → **Zero Trust**. Si es la primera vez, elige un nombre de equipo (ej. `corppaz`) y el plan **Free**.
   El dominio del equipo queda como `corppaz.cloudflareaccess.com`.
2. **Settings → Authentication → Login methods**: deja activo **One-time PIN** (código al correo).

### 2. Aplicación de Access para el panel
1. **Access → Applications → Add an application → Self-hosted**.
2. Nombre: `Panel CORPPAZ`. Session duration: `24 hours`.
3. Agrega estos destinos (Public hostname → dominio + path):

   | Dominio | Path |
   |---|---|
   | `corppaz.org` | `admin` |
   | `corppaz.org` | `api/admin` |
   | `corppaz-v2-8as.pages.dev` | `admin` |
   | `corppaz-v2-8as.pages.dev` | `api/admin` |
   | `*.corppaz-v2-8as.pages.dev` | `admin` |
   | `*.corppaz-v2-8as.pages.dev` | `api/admin` |

   Las dos últimas son para probar el panel en las vistas previas de cada rama.
4. Política: nombre `Administradores`, acción **Allow**, regla **Include → Emails** → `tu-correo@ejemplo.com`.
5. Guarda la aplicación y copia su **Application Audience (AUD) Tag** (en la pestaña *Overview* / *Basic information*).

### 3. Deploy Hook (para que el sitio se actualice al guardar)
**Workers & Pages → corppaz-v2 → Settings → Builds → Deploy hooks → Add deploy hook**: nombre `panel-admin`, rama `main`. Copia la URL.

### 4. Secretos de Pages
En **Workers & Pages → corppaz-v2 → Settings → Variables and Secrets**, agrega en **Production y Preview**, siempre como tipo **Secret**.
Como el repo tiene `wrangler.toml`, las variables de texto plano no llegan; los secretos sí.

| Nombre | Valor |
|---|---|
| `ACCESS_TEAM_DOMAIN` | `corppaz.cloudflareaccess.com` (el de tu equipo) |
| `ACCESS_AUD` | El AUD Tag del paso 2 |
| `ADMIN_EMAILS` | `tu-correo@ejemplo.com` (varios: separados por coma) |
| `DEPLOY_HOOK_URL` | La URL del paso 3 |

### 5. Base de datos y despliegue
```sh
npm run db:migrate:remote   # crea la tabla auditoria
```
Después haz un nuevo despliegue (push o *Retry deployment*) para que tome los secretos.

## Agregar o quitar personas

**Agregar** (dos pasos, a propósito: es un doble candado):
1. Zero Trust → Access → Applications → `Panel CORPPAZ` → Policies → `Administradores` → agrega el correo en **Emails**.
2. Pages → Settings → Variables and Secrets → edita `ADMIN_EMAILS` y agrega el correo separado por coma
   (ej. `tu-correo@ejemplo.com, dueno@corppaz.org`).
3. Para que tome el cambio, entra al panel y pulsa **Publicar ahora** (o *Retry deployment* en Pages).

La persona entra a `corppaz.org/admin`, escribe su correo y recibe un código de 6 dígitos. No hay contraseñas que robar.

**Quitar**: bórralo en los dos lugares y luego, en Zero Trust → **My Team → Users**, busca el correo y pulsa **Revoke session**
para cerrar su sesión al instante.

## Recomendaciones
- Activa la verificación en dos pasos (2FA) de la cuenta de Cloudflare: quien entre a Cloudflare puede cambiar todo esto.
- Solo agrega correos de personas que de verdad deben publicar.
- Para "quitar" una convocatoria del sitio usa **Desactivar**; eliminar es definitivo (queda copia en `auditoria`).

## Recuperar una convocatoria eliminada o editada por error
```sh
npx wrangler d1 execute corppaz-db --remote --command "SELECT id, fecha, email, accion, convocatoria_id FROM auditoria ORDER BY id DESC LIMIT 20"
```
La columna `antes` de esa fila tiene la convocatoria completa como estaba.

## Probar el panel en tu computador
```sh
npm run admin:dev    # compila y abre http://127.0.0.1:8788/admin/
```
En `localhost` no hay Access: el panel entra con el correo de `ADMIN_DEV_EMAIL` en `.dev.vars`, que no se sube a git.
Usa la base **local** de D1.
