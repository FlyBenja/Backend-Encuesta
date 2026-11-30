import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { Router, type Request } from 'express';
import { error } from '../../utils/http.js';
import { issueToken, revokeToken, TOKEN_TTL } from './tokenService.js';
const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: {error:'Demasiados intentos. Probá de nuevo más tarde.'} });
async function authenticate(req: Request) {
  const parsed = z.object({ username: z.string().trim().min(1).max(80), password: z.string().min(1).max(72) }).safeParse(req.body);
  if (!parsed.success || Buffer.byteLength(parsed.data.password) > 72) return null;
  const { rows: [row] } = await db.query<{username: string; password_hash: string}>('SELECT username, password_hash FROM encuesta.admins WHERE username = $1', [parsed.data.username]);
  if (!row || !await bcrypt.compare(parsed.data.password, row.password_hash)) return null;
  return row.username;
}
// Tanto el navegador como Swagger usan el mismo JWT Bearer.
router.post(['/admin/login', '/admin/token'], loginLimiter, async (req, res) => {
  const username = await authenticate(req);
  if (!username) return error(res, 'Credenciales inválidas', 401);
  res.json({ username, token: await issueToken(username), tokenType: 'Bearer', expiresIn: TOKEN_TTL });
});
router.post('/admin/logout', auth, async (req, res) => {
  await revokeToken(res.locals.admin);
  res.json({ ok: true });
});
router.get('/admin/me', auth, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ username: res.locals.admin.sub });
});
export default router;
