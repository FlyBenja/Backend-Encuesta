import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { text } from '../encuestas/encuestaSchema.js';
import { z } from 'zod';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();

router.get('/candidates', (_req, res) => {
  res.json(db.prepare('SELECT id, name FROM candidates WHERE active = 1 ORDER BY name COLLATE NOCASE').all());
});

router.get('/admin/candidates', auth, (_req, res) => {
  res.json(db.prepare('SELECT id, name, active FROM candidates ORDER BY name COLLATE NOCASE').all());
});
router.post('/admin/candidates', auth, (req, res) => {
  const parsed = z.object({ name: text(90) }).safeParse(req.body);
  if (!parsed.success) return error(res, 'Ingresá un nombre válido (1–90 caracteres)');
  try {
    const result = db.prepare('INSERT INTO candidates (name) VALUES (?)').run(parsed.data.name);
    res.status(201).json({ id: result.lastInsertRowid, name: parsed.data.name, active: 1 });
  } catch { return error(res, 'Ya existe una opción con ese nombre'); }
});
router.patch('/admin/candidates/:id', auth, (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) return error(res, 'Solicitud inválida');
  const result = db.prepare('UPDATE candidates SET active = ? WHERE id = ?').run(Number(parsed.data.active), id);
  if (!result.changes) return error(res, 'Opción no encontrada', 404);
  res.json({ id, active: parsed.data.active });
});


export default router;
