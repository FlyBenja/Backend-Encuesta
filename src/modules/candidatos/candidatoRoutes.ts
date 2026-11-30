import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { text } from '../encuestas/encuestaSchema.js';
import { z } from 'zod';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();
router.get('/candidates', async (_req, res) => {
  res.json((await db.query('SELECT id,name FROM encuesta.candidates WHERE active = 1 ORDER BY lower(name), id')).rows);
});
router.get('/admin/candidates', auth, async (_req, res) => {
  res.json((await db.query('SELECT id,name,active FROM encuesta.candidates ORDER BY lower(name), id')).rows);
});
router.post('/admin/candidates', auth, async (req, res) => {
  const parsed = z.object({ name: text(90) }).safeParse(req.body);
  if (!parsed.success) return error(res, 'Ingresá un nombre válido (1–90 caracteres)');
  const result = await db.query('INSERT INTO encuesta.candidates (name) VALUES ($1) ON CONFLICT (name) DO NOTHING RETURNING id,name,active', [parsed.data.name]);
  if (!result.rowCount) return error(res, 'Ya existe una opción con ese nombre');
  res.status(201).json(result.rows[0]);
});
router.patch('/admin/candidates/:id', auth, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647 || !parsed.success) return error(res, 'Solicitud inválida');
  const result = await db.query('UPDATE encuesta.candidates SET active = $1 WHERE id = $2', [Number(parsed.data.active), id]);
  if (!result.rowCount) return error(res, 'Opción no encontrada', 404);
  res.json({ id, active: parsed.data.active });
});
export default router;
