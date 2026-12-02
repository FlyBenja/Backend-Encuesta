# Backend Encuesta Guatemala v2.3 — Render Free + PostgreSQL

Node.js 22, Express 5, TypeScript, pg (node-postgres), JWT Bearer, Swagger/OpenAPI. No requiere SQLite, disco ni servidor MySQL. La base vive fuera de Render; los resultados son conteos agregados, y los contactos voluntarios no se vinculan a preferencias. Se usan dos esquemas de PostgreSQL en una base (separación lógica, no aislamiento de permisos).

## 1. Crear PostgreSQL en Neon
- Entrá a https://neon.com/ y creá un proyecto en el plan Free, preferiblemente una región cercana a Render.
- En Connect, copiá la cadena de conexión PostgreSQL (puede ser pooled) con SSL. No la compartas ni la subas a Git. Debe tener forma `postgresql://USUARIO:CONTRASENA@HOST/BASE?sslmode=require` (conservá los parámetros del proveedor). En producción el código exige SSL y verifica certificado y hostname.
- Usá una base vacía. El rol debe poder crear esquemas/tablas. El backend crea automáticamente `encuesta` y `contactos`, las tablas y el administrador. No necesita ejecutar SQL manualmente.

## 2. Actualizar el servicio existente de Render
- Sustituí el código en el repositorio existente `Backend-Encuesta`, incluyendo package.json, render.yaml y scripts. Si conservás package-lock.json antiguo, ejecutá `npm install --include=dev` localmente para actualizarlo y subilo. No subas `.env` ni secretos. No es necesario crear otro Web Service ni usar Blueprint (render.yaml sirve para instalaciones nuevas).
- Compute: Free. Root Directory vacío si package.json está en la raíz. Build: `npm install --include=dev && npm run build`. Start: `npm start`. Health Check Path: `/api/health`.
- En Environment, eliminá `DATA_DIR`, agregá `DATABASE_URL` y conservá el resto de variables. Configurá secretos nuevos; las anteriores se mostraron en capturas. Para generar cada valor: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (ejecutar dos veces).
- No fijes PORT en Render. Ejemplo sin valores secretos reales:

```dotenv
NODE_ENV=production
NODE_VERSION=22
ADMIN_USER=admin
ADMIN_PASSWORD=CAMBIAR_POR_CONTRASENA_ALEATORIA
SESSION_SECRET=CAMBIAR_POR_SECRETO_ALEATORIO_DE_64_CARACTERES
DATABASE_URL=postgresql://USUARIO:CONTRASENA@HOST/BASE?sslmode=require
FRONTEND_ORIGIN=https://encuesta2026elec.netlify.app
SWAGGER_ENABLED=true
```

- Manual Deploy > Deploy latest commit. Los logs deben mostrar `API lista`. Verificá `/api/health`: devuelve 200 y `{"status":"ok"}` solo si la base responde. El servidor falla al iniciar si no puede conectar; nunca guarda registros en disco temporal. La contraseña se sincroniza desde el entorno y se guarda con bcrypt. Rotarla invalida JWT anteriores. `SESSION_SECRET` o `JWT_SECRET` (si ambas existen, JWT_SECRET tiene prioridad).
- En Netlify conservá `VITE_API_URL` con el origen real de Render sin `/api`. No coloques DATABASE_URL ni secretos en Netlify.

## 3. Swagger y verificación
`https://TU-BACKEND.onrender.com/api/docs/`: POST `/admin/login` con username y password del entorno. Copiá el campo token, Authorize, y luego GET `/admin/me`. Sin JWT, las rutas admin devuelven 401; `/admin/login` y `/admin/token` son públicas para iniciar sesión. Usá opciones y datos ficticios durante las pruebas. Verificá POST `/admin/candidates`, GET `/candidates`, POST `/survey`, GET `/admin/stats` y POST `/admin/logout`. Los marcadores requieren 5 respuestas agregadas por municipio bajo los filtros elegidos. Probá un reinicio/redeploy y confirmá que los conteos persisten.

## 4. Local y pruebas
`npm install --include=dev`, `npm run setup`, completá `.env` con una cadena de una base de desarrollo (no producción) y `npm run dev`. `npm run typecheck`, `npm run build`. `npm run db:init` inicializa tablas sin iniciar HTTP. Para smoke test, creá una base/rama desechable vacía distinta de producción: `TEST_DATABASE_URL='postgresql://...' ALLOW_DISPOSABLE_TEST_DB=yes npm run test:smoke` (Git Bash). El script se niega a probar si los esquemas ya existen y conserva datos ficticios en esa rama; eliminá la rama cuando termines. No migra automáticamente registros de SQLite ni borra las bases antiguas; respaldate si tenés datos locales. Para respaldos PostgreSQL usá pg_dump con conexión directa (sin pooler) en un equipo seguro y guardá el archivo cifrado fuera de Render. No guardar backups en el disco temporal del servicio.

## Límites y privacidad
Render y Neon tienen cuotas, pausas de inactividad y condiciones que pueden cambiar; no garantizan disponibilidad permanente. Render Free puede tardar en arrancar; Neon puede suspender el cómputo al agotar cuota. Las pruebas y el despliegue real deben realizarse con tus credenciales. Antes de recolectar datos reales, revisá consentimiento, retención, controles contra duplicados, validación municipal del servidor y seguridad operativa. No se almacena GPS ni registros individuales de voto; el registro opcional de contacto usa un envío HTTP independiente, aunque la interfaz tiene un solo botón y una confirmación explícita común. El rate limit en memoria no es un mecanismo de voto único y se reinicia con la instancia.

## Actualización v2.2 — opciones y esquemas
No se requiere reiniciar ni borrar la base. En Neon > Tables, seleccioná `encuesta` en el desplegable de esquema para ver admins, candidates, tallies y revoked_tokens; seleccioná `contactos` para ver contacts. El esquema public puede estar vacío. En SQL Editor, verificá con:

```sql
SELECT table_schema, table_name FROM information_schema.tables
WHERE table_schema IN ('encuesta','contactos')
AND table_type = 'BASE TABLE' ORDER BY table_schema, table_name;
```

El inicio registra que PostgreSQL y ambos esquemas se inicializaron. El backend crea tablas faltantes sin borrar las existentes. La tabla contactos.contacts almacena los datos personales sin candidato ni ID compartido. Los resultados viven en encuesta.tallies.

Swagger incluye PUT /admin/candidates/{id} (JSON name) y DELETE /admin/candidates/{id} (sin cuerpo), ambos con JWT. Los nombres se editan únicamente como corrección del mismo candidato; la eliminación de opciones con respuestas se rechaza con 409, para conservar conteos. Se permite desactivarlas. No hace falta cambiar variables de entorno ni contratar un plan de pago.

## Actualización v2.3 — formulario único
Un solo formulario visible y botón «Enviar respuesta», ubicación general reutilizada y contacto opcional (todos los campos o ninguno). La confirmación describe ambos usos y la consulta local de ubicación. El navegador puede pedir permiso al marcarla, si los límites geográficos están disponibles; si se deniega, se continúa manualmente. No se transmiten coordenadas ni se relacionan los contactos con opciones electorales. Dos peticiones independientes: primero encuesta y, si fue confirmada, contacto opcional. Si falla el contacto, se informa que la encuesta se registró y que el contacto no está confirmado; no se reenvía el voto. Si se pierde la respuesta HTTP del servidor, no se puede garantizar que el envío no haya sido aplicado; no hay reintentos automáticos ni garantía de idempotencia. No hay cambios de tablas ni variables de entorno. Netlify permite geolocation=(self) para el cálculo local. Probar con datos ficticios: permiso concedido/denegado, contacto vacío/completo, fallo de contacto, F5 admin y mapa.

## Versión 2.5.0
- Mapa por opción con colores estables a partir del ID; se muestran grupos de al menos cinco respuestas por municipio y opción. Los grupos menores no generan marcadores individuales. Un total municipal agregado sin desglose puede verse en gris.
- El modo de prueba muestra dos opciones ficticias, sin escribir datos.
- Ubicación opcional del navegador con reintento explícito y diagnóstico de permisos. Solo se usa localmente para sugerir municipio. No se transmiten coordenadas ni se crean vínculos con datos personales.
- Desplegar primero el backend y luego el frontend; no se requieren migraciones ni nuevas variables de entorno.
