import { db } from '../../config/database.js';
import { contactSubmissionSchema, unifiedSurveySchema } from './encuestaSchema.js';
import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { locateTerritory } from '../geografia/territory.js';
import { error } from '../../utils/http.js';
const router = Router();
const surveyLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, message: {error:'Demasiadas solicitudes. Intentá más tarde.'} });
router.post('/survey', surveyLimiter, async (req, res) => {
  const parsed = unifiedSurveySchema.safeParse(req.body);
  if (!parsed.success) return error(res, 'Revisá los campos de la encuesta, el consentimiento o los datos opcionales de contacto');
  const { candidateId, contact, coordinates, consentTerritory } = parsed.data;
  // Solo conteo global por municipio, sin candidato, contacto ni identificadores comunes.
  const territory = consentTerritory && coordinates ? await locateTerritory(coordinates.latitude, coordinates.longitude).catch(()=>null) : null;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`INSERT INTO encuesta.tallies AS t (candidate_id,total)
      SELECT id,1 FROM encuesta.candidates WHERE id = $1 AND active = 1
      ON CONFLICT (candidate_id) DO UPDATE SET total = t.total + 1`, [candidateId]);
    if (!result.rowCount) {
      await client.query('ROLLBACK');
      return error(res, 'La opción elegida ya no está disponible');
    }
    if (contact) {
      await client.query(`INSERT INTO contactos.contacts (first_name,last_name,address,neighborhood,phone,latitude,longitude)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
          contact.firstName, contact.lastName, contact.address, contact.neighborhood, contact.phone,
          coordinates?.latitude ?? null, coordinates?.longitude ?? null,
        ]);
    }
    if (territory) await client.query(`INSERT INTO encuesta.territory_totals AS t (department_name,municipality_name,total)
      VALUES ($1,$2,1) ON CONFLICT (department_name,municipality_name) DO UPDATE SET total=t.total+1`, [territory.department,territory.municipality]);
    await client.query('COMMIT');
    res.status(201).json({message: contact ? 'Respuesta y contacto registrados' : 'Respuesta de encuesta registrada'});
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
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
