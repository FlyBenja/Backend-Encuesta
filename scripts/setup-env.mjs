import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const env = fileURLToPath(new URL('../.env', import.meta.url));
if (process.env.NODE_ENV === 'production') {
  console.log('En producción configurá las variables en Render. No se generará .env.');
} else if (!existsSync(env)) {
  const password = 'Local-' + randomBytes(12).toString('hex');
  const secret = randomBytes(32).toString('hex');
  writeFileSync(env, `PORT=4000\nNODE_ENV=development\nADMIN_USER=admin\nADMIN_PASSWORD=${password}\nJWT_SECRET=${secret}\nDATABASE_URL=postgresql://USUARIO:CONTRASENA@HOST/BASE?sslmode=require\n`, { flag: 'wx', mode: 0o600 });
  console.log('Archivo .env local creado. Completá DATABASE_URL en .env antes de iniciar.');
}
