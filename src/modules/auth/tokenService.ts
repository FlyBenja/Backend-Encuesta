import jwt, { type JwtPayload } from 'jsonwebtoken';
import { randomUUID, createHmac } from 'node:crypto';
import { JWT_SECRET } from '../../config/env.js';
import { db } from '../../config/database.js';

export class InvalidTokenError extends Error {}
const issuer = 'encuesta-guatemala';
const audience = 'encuesta-admin';
export const TOKEN_TTL = 8 * 60 * 60;
export type AdminClaims = { sub: string; role: 'admin'; jti: string; exp: number };
async function version(username: string) {
  const { rows: [row] } = await db.query<{password_hash: string}>('SELECT password_hash FROM encuesta.admins WHERE username = $1', [username]);
  return row ? createHmac('sha256', JWT_SECRET).update(row.password_hash).digest('hex') : null;
}
export async function issueToken(username: string) {
  return jwt.sign({ role: 'admin', ver: await version(username) }, JWT_SECRET, {
    subject: username, jwtid: randomUUID(), issuer, audience,
    expiresIn: TOKEN_TTL, algorithm: 'HS256',
  });
}
export async function verifyToken(token: string): Promise<AdminClaims> {
  let p: string | JwtPayload;
  try { p = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'], issuer, audience }); } catch { throw new InvalidTokenError('Token inválido'); }
  if (typeof p === 'string' || p.role !== 'admin' || typeof p.sub !== 'string' ||
      typeof p.jti !== 'string' || typeof p.exp !== 'number') throw new InvalidTokenError('Token inválido');
  if ((await db.query('SELECT 1 FROM encuesta.revoked_tokens WHERE jti = $1', [p.jti])).rowCount) throw new InvalidTokenError('Token revocado');
  if (!p.ver || p.ver !== await version(p.sub)) throw new InvalidTokenError('Usuario inválido');
  return { sub: p.sub, role: 'admin', jti: p.jti, exp: p.exp };
}
export async function revokeToken(p: AdminClaims) {
  await db.query('DELETE FROM encuesta.revoked_tokens WHERE expires_at <= $1', [Math.floor(Date.now() / 1000)]);
  await db.query('INSERT INTO encuesta.revoked_tokens (jti, expires_at) VALUES ($1,$2) ON CONFLICT DO NOTHING', [p.jti,p.exp]);
}
