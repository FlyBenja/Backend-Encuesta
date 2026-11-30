import type { Request, Response, NextFunction } from 'express';
import { verifyToken, InvalidTokenError } from '../modules/auth/tokenService.js';
import { error } from '../utils/http.js';
export async function auth(req: Request, res: Response, next: NextFunction) {
  const header = req.get('authorization');
  const token = header ? /^Bearer\s+(\S+)$/i.exec(header)?.[1] : undefined;
  if (typeof token !== 'string' || !token) { error(res, 'Acceso no autorizado', 401); return; }
  try {
    res.locals.admin = await verifyToken(token);
    next();
  } catch (err) { if (err instanceof InvalidTokenError) { error(res, 'Sesión vencida o inválida', 401); } else { next(err); } }
}
