import { db, contactDb } from '../../config/database.js';
import { surveySchema, contactSubmissionSchema } from './encuestaSchema.js';
import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();
const surveyLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: {error:'Demasiadas solicitudes. Intentá más tarde.'} });


router.post('/survey', surveyLimiter, (req, res) => {
  const parsed = surveySchema.safeParse(req.body);
  if (!parsed.success) return error(res, 'Revisá los campos de la encuesta y el consentimiento');
  const input = parsed.data;
  const candidate = db.prepare('SELECT id FROM candidates WHERE id = ? AND active = 1').get(input.candidateId);
  if (!candidate) return error(res, 'La opción elegida ya no está disponible');

  // Los datos personales nunca se vinculan con el candidato. Sin coordenadas GPS ni votos por individuo.
  // SQL UPSERT es atómico; no se devuelve ni existe un identificador de voto individual.
  try {
    db.prepare(`
      INSERT INTO tallies (candidate_id, department, municipality, total)
      VALUES (?, ?, ?, 1)
      ON CONFLICT(candidate_id, department, municipality)
      DO UPDATE SET total = total + 1
    `).run(input.candidateId, input.department, input.municipality);
    res.status(201).json({ message: 'Respuesta de encuesta registrada' });
  } catch (e) {
    console.error('Error al registrar respuesta', e instanceof Error ? e.name : 'Error');
    return error(res, 'No se pudo registrar la encuesta', 500);
  }
});


// Registro voluntario independiente: no acepta candidato ni ID de encuesta.
router.post('/contacts', surveyLimiter, (req, res) => {
  const parsed = contactSubmissionSchema.safeParse(req.body);
  if (!parsed.success) return error(res, 'Revisá los datos y el consentimiento de contacto');
  const { contact, department, municipality } = parsed.data;
  contactDb.prepare(`INSERT INTO contacts (first_name, last_name, address, neighborhood, department, municipality, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(contact.firstName, contact.lastName, contact.address, contact.neighborhood, department, municipality, contact.phone);
  res.status(201).json({ message: 'Contacto registrado de forma independiente' });
});
export default router;
