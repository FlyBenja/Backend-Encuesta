import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { Router } from 'express';
import { error } from '../../utils/http.js';
const router = Router();
router.get('/admin/stats', auth, async (req, res) => {
  const raw = req.query.candidateId;
  const candidateId = typeof raw === 'string' ? Number(raw) : 0;
  if (Object.keys(req.query).some(key => key !== 'candidateId') ||
      (raw !== undefined && (typeof raw !== 'string' || !Number.isSafeInteger(candidateId) || candidateId < 1 || candidateId > 2147483647))) return error(res, 'Filtro inválido');
  const params = candidateId ? [candidateId] : [];
  const client = await db.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows: byCandidate} = await client.query<{id:number;name:string;active:number;total:number}>(`
      SELECT c.id,c.name,c.active,COALESCE(t.total,0)::float8 AS total
      FROM encuesta.candidates c LEFT JOIN encuesta.tallies t ON c.id=t.candidate_id
      ${candidateId ? 'WHERE c.id=$1' : ''} ORDER BY lower(c.name),c.id`,params);
    const total = byCandidate.reduce((sum,c)=>sum+c.total,0);
    const {rows: [contacts]} = await client.query<{total:number}>('SELECT COUNT(*)::float8 AS total FROM contactos.contacts');
    await client.query('COMMIT');
    res.json({total,byCandidate,contactCount:contacts.total});
  } catch (err) { await client.query('ROLLBACK').catch(()=>undefined); throw err; }
  finally { client.release(); }
});
export default router;
