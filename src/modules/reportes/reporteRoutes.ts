import { db, contactDb } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { departments } from '../encuestas/encuestaSchema.js';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();

// Los filtros siempre se hacen en el servidor; ningún cliente accede a respuestas por persona.
router.get('/admin/stats', auth, (req, res) => {
  const department = typeof req.query.department === 'string' ? req.query.department : '';
  const municipality = typeof req.query.municipality === 'string' ? req.query.municipality : '';
  const candidateId = typeof req.query.candidateId === 'string' ? Number(req.query.candidateId) : 0;
  if (department && !departments.includes(department)) return error(res, 'Departamento inválido');
  if (municipality.length > 100 || (req.query.candidateId !== undefined && (!Number.isSafeInteger(candidateId) || candidateId < 1))) return error(res, 'Filtro inválido');
  const where: string[] = [];
  const params: unknown[] = [];
  if (department) { where.push('t.department = ?'); params.push(department); }
  if (municipality) { where.push('t.municipality = ?'); params.push(municipality); }
  if (candidateId) { where.push('t.candidate_id = ?'); params.push(candidateId); }
  const condition = where.length ? `WHERE ${where.join(' AND ')}` : '';
  type CandidateCount = { id: number; name: string; active: number; total: number };
  const byCandidate = db.prepare(`
    SELECT c.id, c.name, c.active, COALESCE(SUM(t.total),0) AS total
    FROM candidates c LEFT JOIN tallies t ON c.id = t.candidate_id
    ${where.length ? 'AND ' + where.join(' AND ') : ''}
    GROUP BY c.id ORDER BY c.name COLLATE NOCASE
  `).all(...params) as CandidateCount[];
  // Consultas que filtran por candidato también deben respetar el mismo scope.
  const total = byCandidate.reduce((sum, c) => sum + (candidateId && c.id !== candidateId ? 0 : c.total), 0);
  const byMunicipality = db.prepare(`
    SELECT t.department, t.municipality, SUM(t.total) AS total
    FROM tallies t ${condition}
    GROUP BY t.department, t.municipality
    HAVING SUM(t.total) >= 5
    ORDER BY t.department, t.municipality
  `).all(...params);
  const groups = db.prepare(`
    SELECT t.department, SUM(t.total) AS total FROM tallies t ${condition}
    GROUP BY t.department ORDER BY t.department
  `).all(...params);
  const contactCount = (contactDb.prepare('SELECT COUNT(*) AS total FROM contacts').get() as { total: number }).total;
  res.json({ total, byCandidate, byMunicipality, byDepartment: groups, contactCount, minimumMapCount: 5 });
});


export default router;
