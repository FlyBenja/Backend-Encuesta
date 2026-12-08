# Backend Pulso Ciudadano GT v3.0.0

Node.js 22, Express 5, TypeScript, PostgreSQL (Neon). El código inicializa una base nueva automáticamente. No contiene credenciales reales.

## Render / Neon
1. Creá una base vacía en Neon y copiá su cadena de conexión con SSL. Actualizá `DATABASE_URL` en Render. No uses la base anterior: el backend detecta columnas de la versión geográfica y detiene el arranque sin destruir datos.
2. En Render configurá `NODE_ENV=production`, `DATABASE_URL`, `ADMIN_USER`, `ADMIN_PASSWORD` (mínimo 12 caracteres, máximo 72 bytes), `JWT_SECRET` o `SESSION_SECRET` (mínimo 32 caracteres), `FRONTEND_ORIGIN=https://encuesta2026elec.netlify.app`, `SWAGGER_ENABLED=true` si deseás documentación. No publiques los secretos.
3. Build Command: `npm install --include=dev && npm run build`. Start Command: `npm start`. Health Check: `/api/health`. Usá Node 22. El lock anterior era incompatible con las dependencias PostgreSQL/Express del proyecto y se omitió; generá uno nuevo con `npm install` y guardalo en el repositorio.
4. Al arrancar, crea los esquemas `encuesta` y `contactos`, tablas y administrador. Agregá opciones desde el panel.

## Modelo de datos y privacidad
- `encuesta.tallies`: `candidate_id`, `total`. No guarda respuestas individuales, contactos, coordenadas ni información territorial.
- `contactos.contacts`: `id`, `first_name`, `last_name`, `address`, `neighborhood`, `phone`, `latitude`, `longitude`. Ambas coordenadas son DOUBLE PRECISION, ambas NULL si no se autorizan; se comprueban límites geográficos. No existe clave de relación con una opción.
- `POST /api/survey`: `{ "candidateId": 1, "consentSurvey": true }`.
- `POST /api/contacts`: contacto independiente, `consentContact: true`; opcionalmente `coordinates: {latitude, longitude}` y `consentLocation: true`. Rechaza campos electorales.
- `GET /api/admin/stats`: protegido por JWT; devuelve `total`, `byCandidate`, `contactCount`, con filtro opcional `candidateId`. No devuelve información personal ni ubicación.
- Los esquemas son separación lógica, no aislamiento de permisos. Antes de usar datos reales, restringí acceso a Neon, definí finalidad y retención, informá al usuario sobre el uso de los contactos y ubicación, y revisá las obligaciones aplicables. Evitá correlacionar datos con respuestas electorales, incluso mediante logs. Las coordenadas son sensibles y su precisión depende del dispositivo.

## Pruebas
`npm install --include=dev`, `npm run typecheck`, `npm run build`, `npm run test:schema`.
`npm run test:smoke` requiere `TEST_DATABASE_URL` de una base desechable vacía y `ALLOW_DISPOSABLE_TEST_DB=yes`. Nunca uses producción. Verifica rutas, autenticación, persistencia y coordenadas ficticias. Swagger: `/api/docs/`. Health: `/api/health`.

En Neon, seleccioná los esquemas `encuesta` y `contactos` en Tables. Para confirmar la estructura sin exponer datos personales:
```sql
SELECT table_schema, table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema IN ('encuesta','contactos')
ORDER BY table_schema, table_name, ordinal_position;
```
La base no tiene garantía de voto único: los límites de peticiones no son identificación de votante. No hay reintentos automáticos.


## Estadísticas geográficas (backend v6 / frontend v8)

- Se elimina Google Maps. No se requiere clave ni facturación de Google.
- El backend descarga únicamente la cartografía pública de municipios del MINFIN (https://github.com/minfin-bi/Mapas-TopoJSON-Guatemala), la conserva en memoria y clasifica las coordenadas localmente. Si las fuentes no están disponibles, el reporte devuelve 503; las respuestas siguen registrándose, pero su conteo territorial puede quedar sin clasificar.
- La migración no destructiva crea `encuesta.territory_totals` sin candidato ni identificadores de contacto. Solo cuenta nuevas respuestas con ubicación autorizada y consentimiento territorial; las antiguas no se reconstruyen. Los registros sin ubicación se cuentan solo en el total general.
- Los contactos existentes se clasifican al solicitar el reporte. Los barrios son los nombres declarados por cada participante, normalizados y sin calles ni datos de vivienda; no se verifica su pertenencia geográfica exacta. El reporte no incluye coordenadas ni registros individuales.
- Los reportes requieren JWT, muestran rangos de diez a partir de diez registros y nunca permiten filtros por candidato. CSV compatible con Excel únicamente con agregados visibles.
- Desplegar primero backend, después frontend. No borrar Neon. Mantener las variables existentes, excepto `VITE_GOOGLE_MAPS_API_KEY`, que ya no se usa.
- Probar en Render la disponibilidad de cartografía, consultar `/api/admin/territories` con JWT y verificar grupos de prueba ficticios de al menos diez registros. Probar también registros sin contacto y errores de GPS.

## Catálogo administrable de barrios y colonias

- Desplegar backend antes del frontend. No eliminar Neon: la inicialización crea `contactos.neighborhood_catalog` y agrega `contactos.contacts.neighborhood_id` (nullable).
- En Administración > Administrar barrios y colonias, seleccionar departamento/municipio, registrar el nombre y activar/desactivar. El catálogo comienza vacío; el selector público agrupa los nombres por territorio. No se cargan barrios de ejemplo.
- El registro voluntario puede indicar que su barrio no está listado. No se atribuye un barrio a partir del GPS: el reporte usa el barrio declarado solo cuando el municipio del catálogo coincide con el municipio calculado mediante coordenadas. Los contactos históricos conservan su texto previo.
- Los conteos electorales por candidato siguen siendo generales; los reportes de contactos y participación municipal permanecen separados, en rangos de diez y con mínimo de diez. No hay filtros por candidato y barrio.
- El catálogo público no incluye contactos ni resultados. Las rutas de administración requieren JWT. Las entradas se desactivan, no se eliminan.
- Si el catálogo municipal no carga, verificar acceso del backend a la fuente cartográfica MINFIN existente.
