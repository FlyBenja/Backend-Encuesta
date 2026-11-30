import jwt from 'jsonwebtoken';
import { randomUUID, createHmac } from 'node:crypto';
import { JWT_SECRET } from '../../config/env.js';
import { db } from '../../config/database.js';

const issuer = 'encuesta-guatemala';
const audience = 'encuesta-admin';
export const TOKEN_TTL = 8 * 60 * 60;
export type AdminClaims = { sub: string; role: 'admin'; jti: string; exp: number };
function version(username: string) {
  const row = db.prepare('SELECT password_hash FROM admins WHERE username = ?').get(username) as {password_hash: string} | undefined;
  return row ? createHmac('sha256', JWT_SECRET).update(row.password_hash).digest('hex') : null;
}
export function issueToken(username: string) {
  return jwt.sign({ role: 'admin', ver: version(username) }, JWT_SECRET, {
    subject: username, jwtid: randomUUID(), issuer, audience,
    expiresIn: TOKEN_TTL, algorithm: 'HS256',
  });
}
export function verifyToken(token: string): AdminClaims {
  const p = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'], issuer, audience });
  if (typeof p === 'string' || p.role !== 'admin' || typeof p.sub !== 'string' ||
      typeof p.jti !== 'string' || typeof p.exp !== 'number') throw new Error('Token inválido');
  if (db.prepare('SELECT 1 FROM revoked_tokens WHERE jti = ?').get(p.jti)) throw new Error('Token revocado');
  if (!p.ver || p.ver !== version(p.sub)) throw new Error('Usuario inválido');
  return { sub: p.sub, role: 'admin', jti: p.jti, exp: p.exp };
}
export function revokeToken(p: AdminClaims) {
  db.prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?').run(Math.floor(Date.now() / 1000));
  db.prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)').run(p.jti, p.exp);
}
