import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { departments } from '../encuestas/encuestaSchema.js';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();
router.get('/admin/stats', auth, async (req, res) => {
  const department = typeof req.query.department === 'string' ? req.query.department : '';
  const municipality = typeof req.query.municipality === 'string' ? req.query.municipality : '';
  const candidateId = typeof req.query.candidateId === 'string' ? Number(req.query.candidateId) : 0;
  if (department && !departments.includes(department)) return error(res, 'Departamento inválido');
  if (municipality.length > 100 || (req.query.candidateId !== undefined && (!Number.isSafeInteger(candidateId) || candidateId < 1 || candidateId > 2147483647))) return error(res, 'Filtro inválido');
  const where: string[] = []; const params: (string | number)[] = [];
  if (department) { params.push(department); where.push(`t.department = $${params.length}`); }
  if (municipality) { params.push(municipality); where.push(`t.municipality = $${params.length}`); }
  if (candidateId) { params.push(candidateId); where.push(`t.candidate_id = $${params.length}`); }
  const condition = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const join = where.length ? `AND ${where.join(' AND ')}` : '';
  // Una instantánea consistente para todos los contadores de la respuesta.
  const client = await db.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows: byCandidate} = await client.query<{id:number;name:string;active:number;total:number}>(`
      SELECT c.id,c.name,c.active,COALESCE(SUM(t.total),0)::float8 AS total
      FROM encuesta.candidates c LEFT JOIN encuesta.tallies t ON c.id=t.candidate_id ${join}
      GROUP BY c.id,c.name,c.active ORDER BY lower(c.name),c.id`,params);
    const total = byCandidate.reduce((sum,c)=>sum+c.total,0);
    const {rows: byMunicipality} = await client.query(`SELECT t.department,t.municipality,SUM(t.total)::float8 AS total
      FROM encuesta.tallies t ${condition} GROUP BY t.department,t.municipality HAVING SUM(t.total)>=5 ORDER BY t.department,t.municipality`,params);
    // Solo grupos municipales con al menos cinco respuestas por opción.
    const {rows: byMunicipalityCandidate} = await client.query(`SELECT t.department,t.municipality,t.candidate_id AS "candidateId",SUM(t.total)::float8 AS total
      FROM encuesta.tallies t ${condition} GROUP BY t.department,t.municipality,t.candidate_id
      HAVING SUM(t.total)>=5 ORDER BY t.department,t.municipality,t.candidate_id`,params);
    const {rows: byDepartment} = await client.query(`SELECT t.department,SUM(t.total)::float8 AS total
      FROM encuesta.tallies t ${condition} GROUP BY t.department ORDER BY t.department`,params);
    const {rows: [contacts]} = await client.query<{total:number}>('SELECT COUNT(*)::float8 AS total FROM contactos.contacts');
    await client.query('COMMIT');
    res.json({total,byCandidate,byMunicipality,byMunicipalityCandidate,byDepartment,contactCount:contacts.total,minimumMapCount:5});
  } catch (err) { await client.query('ROLLBACK').catch(()=>undefined); throw err; }
  finally { client.release(); }
});
export default router;
