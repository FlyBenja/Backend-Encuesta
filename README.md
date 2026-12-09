# PulsoCiudadano GT — Backend v10

Node.js 22, Express, PostgreSQL/Neon. Compatible con frontend v13. No borrar Neon: la inicialización agrega columnas declaradas y `encuesta.neighborhood_totals` sin eliminar registros. Conserva las columnas antiguas de dirección y GPS (nuevos registros no las usan). Si ya se borró la base, se inicializa una nueva; restaurar candidatos y catálogo manualmente o desde respaldo.

## Render
Mantener DATABASE_URL (SSL), NODE_ENV=production, ADMIN_USER, ADMIN_PASSWORD, JWT_SECRET o SESSION_SECRET, FRONTEND_ORIGIN y SWAGGER_ENABLED. Node 22. Build: `npm install --include=dev && npm run build`. Start: `npm start`. Health: `/api/health`.

## Contratos
- GET /api/municipalities y GET /api/neighborhoods: catálogos públicos, sin datos de participantes.
- POST /api/survey: candidateId, consentSurvey:true, territory:{department,municipality,neighborhoodId?}. Rechaza datos personales, dirección y GPS. El backend verifica municipio y barrio activo, y actualiza conteos generales independientes.
- POST /api/contacts: consentContact:true, contact:{firstName,lastName,phone,territory:{department,municipality,neighborhoodId?}}. Formulario voluntario independiente de la encuesta.
- GET /api/admin/territories: JWT, solo participación general municipal y por barrio, conteos exactos desde la primera respuesta. No reconstruye barrios históricos ni cruza candidatos con ubicaciones.

El catálogo usa cartografía pública MINFIN; si la fuente no está disponible, devuelve 503. No se envían coordenadas de personas a la fuente. La selección declara residencia, no verifica presencia. No se garantiza anonimato absoluto ni voto único; limitar acceso a Neon y evitar correlaciones y logs de datos personales.

## Pruebas
`npm run typecheck`, `npm run test:schema`, `npm run test:territory`, `npm run build`. `npm run test:smoke` requiere base PostgreSQL desechable vacía (TEST_DATABASE_URL y ALLOW_DISPOSABLE_TEST_DB=yes) y acceso a la cartografía. Nunca usar producción. Swagger: `/api/docs/`.

## Actualización de catálogo y reportes
Se admiten nombres de sectores como Calle 8 y Colonia 15 de Septiembre, sin domicilios particulares. El endpoint `/api/admin/territories` devuelve solo participación general por municipio y barrio; ya no consulta contactos. Cada grupo con respuestas muestra su total exacto (lower numérico y band como texto). No hay migración de tablas.

## Contactos duplicados
POST /api/contacts omite nuevas filas si coinciden nombre, apellidos (sin distinguir mayúsculas ni espacios repetidos) y teléfono (solo dígitos). La operación se serializa y responde igual para contactos nuevos y repetidos. No elimina duplicados históricos ni bloquea respuestas electorales por nombre. No se garantiza voto único.
