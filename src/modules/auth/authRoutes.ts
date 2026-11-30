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
function authenticate(req: Request) {
  const parsed = z.object({ username: z.string().trim().min(1).max(80), password: z.string().min(1).max(72) }).safeParse(req.body);
  if (!parsed.success || Buffer.byteLength(parsed.data.password) > 72) return null;
  const row = db.prepare('SELECT username, password_hash FROM admins WHERE username = ?')
    .get(parsed.data.username) as { username: string; password_hash: string } | undefined;
  if (!row || !bcrypt.compareSync(parsed.data.password, row.password_hash)) return null;
  return row.username;
}
// Tanto el navegador como Swagger usan el mismo JWT Bearer.
router.post(['/admin/login', '/admin/token'], loginLimiter, (req, res) => {
  const username = authenticate(req);
  if (!username) return error(res, 'Credenciales inválidas', 401);
  res.json({ username, token: issueToken(username), tokenType: 'Bearer', expiresIn: TOKEN_TTL });
});
router.post('/admin/logout', auth, (req, res) => {
  revokeToken(res.locals.admin);
  res.json({ ok: true });
});
router.get('/admin/me', auth, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ username: res.locals.admin.sub });
});
export default router;
