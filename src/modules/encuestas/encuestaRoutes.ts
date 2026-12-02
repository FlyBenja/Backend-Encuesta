import { db } from '../../config/database.js';
import { surveySchema, contactSubmissionSchema } from './encuestaSchema.js';
import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();
const surveyLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: {error:'Demasiadas solicitudes. Intentá más tarde.'} });
router.post('/survey', surveyLimiter, async (req, res) => {
  const parsed = surveySchema.safeParse(req.body);
  if (!parsed.success || parsed.data.candidateId > 2147483647) return error(res, 'Revisá los campos de la encuesta y el consentimiento');
  const input = parsed.data;
  // Una sola operación atómica; no hay votos individuales ni claves de contacto.
  const result = await db.query(`INSERT INTO encuesta.tallies AS t (candidate_id,total)
    SELECT id,1 FROM encuesta.candidates WHERE id = $1 AND active = 1
    ON CONFLICT (candidate_id) DO UPDATE SET total = t.total + 1`,
    [input.candidateId]);
  if (!result.rowCount) return error(res, 'La opción elegida ya no está disponible');
  res.status(201).json({message:'Respuesta de encuesta registrada'});
});
router.post('/contacts', surveyLimiter, async (req, res) => {
  const parsed = contactSubmissionSchema.safeParse(req.body);
  if (!parsed.success) return error(res, 'Revisá los datos y el consentimiento de contacto');
  const { contact, coordinates } = parsed.data;
  await db.query(`INSERT INTO contactos.contacts (first_name,last_name,address,neighborhood,phone,latitude,longitude)
    VALUES ($1,$2,$3,$4,$5,$6,$7)`, [contact.firstName,contact.lastName,contact.address,contact.neighborhood,contact.phone,coordinates?.latitude ?? null,coordinates?.longitude ?? null]);
  res.status(201).json({message:'Contacto registrado de forma independiente'});
});
export default router;
