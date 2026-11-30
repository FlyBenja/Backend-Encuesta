# Backend Encuesta Guatemala — producción v2.0
Node 22 + Express + TypeScript + SQLite + JWT Bearer + Swagger. Repositorio independiente, sin workspaces. No se incluye ningún `.env` real ni contraseña publicada.

## Render (requiere servicio de pago + disco persistente)
1. Subí el contenido de esta carpeta a un repositorio Git privado (la raíz debe contener `package.json`). No subas `.env`, `data`, `node_modules` ni copias de seguridad.
2. Creá un Web Service en Render conectado al repositorio. Runtime Node, instancia de pago con disco, una sola instancia. También podés usar el `render.yaml` como Blueprint, que solicita los secretos pendientes. Revisá el costo antes de crear recursos.
3. Build Command: `npm install --include=dev && npm run build`. Start Command: `npm start`. Health Check Path: `/api/health`. Node 22. Render asigna PORT automáticamente; no es necesario fijarlo.
4. Agregá un disco persistente de 1 GB (o más) con Mount Path `/var/data`. El backend comprueba que el montaje exista en Linux; si no está montado se detiene para evitar escribir en almacenamiento efímero. No funciona con SQLite en un servicio gratuito sin disco.
5. En Environment configurá:

```
NODE_ENV=production
ADMIN_USER=admin
ADMIN_PASSWORD=<contraseña nueva aleatoria de 12+ caracteres, máximo 72 bytes>
SESSION_SECRET=<secreto nuevo aleatorio de al menos 32 caracteres>
DATA_DIR=/var/data
FRONTEND_ORIGIN=https://TU-SITIO.netlify.app
SWAGGER_ENABLED=true
NODE_VERSION=22
```

Generá cada secreto por separado con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. No reutilices contraseñas o claves de ejemplos/chats. `JWT_SECRET` es un alias que tiene prioridad sobre `SESSION_SECRET`; definí solo uno. Render establece `RENDER_EXTERNAL_URL`; si usás otro dominio para Swagger, agregá `API_ORIGIN=https://TU-BACKEND...`. FRONTEND_ORIGIN admite una lista de orígenes separados por coma (sin rutas). Actualizá con la URL real de Netlify y redesplegá.

## Administrador y Swagger
Al iniciar se crea la cuenta indicada por ADMIN_USER y ADMIN_PASSWORD (hash bcrypt). En esta versión existe una única cuenta administrada por el entorno: se eliminan otros usuarios administrativos al iniciar y se actualiza el hash si cambia la contraseña. Cambiar usuario, contraseña o secreto invalida tokens anteriores. Los candidatos y conteos no se eliminan. No hay registro público de administradores.

Abrí `https://TU-BACKEND.onrender.com/api/docs/`, ejecutá POST `/admin/login` con `username` y `password` (tus credenciales de Render). Copiá `token` y pegalo en Authorize > bearerAuth, sin prefijo Bearer. Las rutas protegidas devuelven 401 sin un JWT válido; `/admin/login` y su alias `/admin/token` son públicas para autenticar. El token dura 8 horas y logout lo revoca. En el frontend se mantiene en memoria, no localStorage; recargar la página exige entrar de nuevo. Swagger es visible si está activado; desactivalo con SWAGGER_ENABLED=false si no lo necesitás. La documentación no concede permisos.

## Datos y respaldos
En `/var/data` se crean `encuestas.sqlite` (admins, candidatos, conteos agregados, tokens revocados) y `contactos.sqlite` (registro independiente). No se guardan preferencias por persona, GPS, identificadores de voto ni vínculos entre contactos y conteos. El contacto es otra solicitud y formulario, no parte de la respuesta electoral. Los puntos del mapa son agregados por municipio (mínimo 5 para mostrar el marcador). Los otros reportes son conteos agregados; no se garantiza anonimato absoluto ante cruces externos.

Para migrar datos locales existentes, detené el backend anterior y copiá ambas bases SQLite tras generar una copia consistente; no copies únicamente un archivo sqlite si hay escrituras WAL pendientes. No reemplaces un disco ya poblado sin respaldarlo. Para copias consistentes por base, ejecutá desde una shell del servicio `npm run backup` (crea carpeta fechada bajo `/var/data/backups`) o `npm run backup -- /var/data/backups/mi-copia`. Descargá y conservá esas copias cifradas fuera de Render; el mismo disco no es un respaldo ante pérdida del disco. Restaurá solo con el backend detenido y sin archivos WAL/SHM antiguos. La copia de cada base es independiente.

## Desarrollo y pruebas
`npm install` y `npm run dev` (genera .env local si falta). Si copiás .env.example, adaptá NODE_ENV=development, DATA_DIR=./data, FRONTEND_ORIGIN=http://localhost:5173, puerto 4000 y secretos nuevos. `npm run typecheck`, `npm run build`, `npm run test:smoke` (usa base temporal, nunca la real). El servidor escucha 0.0.0.0 para Render; en local no lo expongas a Internet.

## Antes de una encuesta real
Probá en staging con datos ficticios, confirma CORS, Swagger, persistencia tras reinicio, mapa, login y respaldo/restauración. No es una votación oficial ni una muestra representativa. No hay control de una respuesta por persona ni validación exhaustiva de municipios en el servidor (hay lista de departamentos y campos limitados); los límites por IP no eliminan duplicados. No habilites captura real de datos personales hasta documentar responsable, finalidad, retención, eliminación, consentimiento y controles de acceso; evalúa las obligaciones aplicables. El código no cifra por sí mismo el archivo SQLite ni ofrece gestión de solicitudes de eliminación. Nunca actives registro de cuerpos o encabezados Authorization. No publiques las bases ni las copias. 

Documentación: https://render.com/docs/disks y https://render.com/docs/web-services
# Backend-Encuesta
