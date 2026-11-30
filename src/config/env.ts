import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export const baseDir = fileURLToPath(new URL('../../', import.meta.url));
dotenv.config({ path: path.join(baseDir, '.env') });
export const PORT = Number(process.env.PORT || 4000);
export const PROD = process.env.NODE_ENV === 'production';
export const ADMIN_USER = process.env.ADMIN_USER || '';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
export const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || '';
export const SWAGGER_ENABLED = !PROD || process.env.SWAGGER_ENABLED === 'true';
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT inválido');
if (!ADMIN_USER.trim() || ADMIN_USER !== ADMIN_USER.trim() || ADMIN_USER.length > 80 || ADMIN_PASSWORD.length < 12 || Buffer.byteLength(ADMIN_PASSWORD) > 72 || JWT_SECRET.length < 32 || /^(CAMBIAR_|REEMPLAZAR_)/.test(ADMIN_PASSWORD) || /^(CAMBIAR_|REEMPLAZAR_)/.test(JWT_SECRET)) throw new Error('Configurá ADMIN_USER, ADMIN_PASSWORD (12+ caracteres, máximo 72 bytes) y JWT_SECRET o SESSION_SECRET (32+ caracteres).');
const knownExampleHashes = new Set(['7326ad85b029ab9631f9336f5c50cc97626de5e7f41b3de2efd7764a1db06217', 'cde4e37170a332529d173edcd5fd759f93a6054a8f187ca3c215b32a499718f2', '5230e3c1d0a7e50d5537d42e74ddf08eb8b898c37f095a30e130b57f1acf3ecd']);
if (PROD && [ADMIN_PASSWORD, JWT_SECRET].some(value => knownExampleHashes.has(createHash('sha256').update(value).digest('hex')))) throw new Error('No reutilicés credenciales publicadas en ejemplos. Generá secretos nuevos.');
function origin(value: string) {
  const u = new URL(value);
  if (u.origin !== value.replace(/\/$/, '') || (PROD && u.protocol !== 'https:')) throw new Error('Configurá orígenes completos, sin rutas, usando HTTPS en producción.');
  return u.origin;
}
export const allowedOrigins = new Set([...(process.env.FRONTEND_ORIGIN || (PROD ? '' : 'http://localhost:5173,http://127.0.0.1:5173')).split(',').map(x => x.trim()).filter(Boolean).map(origin)]);
if (PROD && !allowedOrigins.size) throw new Error('Configurá FRONTEND_ORIGIN con la URL HTTPS de Netlify.');
if (process.env.RENDER_EXTERNAL_URL) allowedOrigins.add(origin(process.env.RENDER_EXTERNAL_URL));
if (process.env.API_ORIGIN) allowedOrigins.add(origin(process.env.API_ORIGIN));
if (!PROD) { allowedOrigins.add(`http://localhost:${PORT}`); allowedOrigins.add(`http://127.0.0.1:${PORT}`); }
export const dataDir = path.resolve(baseDir, process.env.DATA_DIR || './data');
if (PROD) {
  if (dataDir !== '/var/data') throw new Error('Producción requiere DATA_DIR=/var/data y un disco persistente.');
  const mounted = fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').some(line => line.split(' ')[4] === dataDir);
  if (!mounted) throw new Error('No se detectó el disco montado en /var/data. Adjuntalo en Render antes de arrancar.');
  fs.accessSync(dataDir, fs.constants.W_OK);
}
