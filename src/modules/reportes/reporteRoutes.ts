import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { Router } from 'express';
import { classify, loadRegions, countBand, neighborhoodLabel, MIN_COUNT } from '../geografia/territory.js';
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
// Reportes separados, sin candidato, domicilios ni coordenadas en la respuesta.
router.get('/admin/territories', auth, async (req,res)=>{
  if(Object.keys(req.query).length)return error(res,'No se admiten filtros en esta ruta');
  const votes = await db.query<{department:string;municipality:string;total:number}>(`SELECT department_name AS department, municipality_name AS municipality,total::float8 FROM encuesta.territory_totals`);
  let regions;
  try{regions=await loadRegions();}catch{return error(res,'No se pudo cargar la cartografía municipal. Reintentá más tarde.',503);}
  const groups = new Map<string,{department:string;municipality:string;total:number;neighborhoods:Map<string,number>}>();
  // Lectura paginada, solo columnas necesarias. El nombre declarado no se toma como límite cartográfico.
  let last=0;
  while(true){
    const {rows}=await db.query<{id:number;latitude:number|null;longitude:number|null;declared_department:string|null;declared_municipality:string|null;neighborhood:string;catalog_department:string|null;catalog_municipality:string|null;catalog_name:string|null}>(`SELECT c.id,c.latitude,c.longitude,c.declared_department,c.declared_municipality,c.neighborhood,n.department AS catalog_department,n.municipality AS catalog_municipality,n.name AS catalog_name FROM contactos.contacts c LEFT JOIN contactos.neighborhood_catalog n ON n.id=c.neighborhood_id WHERE c.id>$1 AND ((c.latitude IS NOT NULL AND c.longitude IS NOT NULL) OR (c.declared_department IS NOT NULL AND c.declared_municipality IS NOT NULL)) ORDER BY c.id LIMIT 1000`,[last]);
    if(!rows.length)break;
    for(const row of rows){last=row.id;const region=row.declared_department&&row.declared_municipality?{department:row.declared_department,municipality:row.declared_municipality}:row.latitude!==null&&row.longitude!==null?classify(regions,row.latitude,row.longitude):null;if(!region)continue;
      const key=JSON.stringify([region.department,region.municipality]);let group=groups.get(key);
      if(!group){group={...region,total:0,neighborhoods:new Map()};groups.set(key,group);}
      group.total++;
      const name=row.catalog_name ? (row.catalog_department===region.department && row.catalog_municipality===region.municipality ? neighborhoodLabel(row.catalog_name) : null) : (row.neighborhood==='Sin barrio registrado' ? null : neighborhoodLabel(row.neighborhood));if(name)group.neighborhoods.set(name,(group.neighborhoods.get(name)||0)+1);
    }
    if(rows.length<1000)break;
  }
  const neighborhoodVotes=await db.query<{id:number;department:string;municipality:string;name:string;total:number}>(`SELECT n.id,n.department,n.municipality,n.name,t.total::float8 FROM encuesta.neighborhood_totals t JOIN contactos.neighborhood_catalog n ON n.id=t.neighborhood_id`);
  const participationNeighborhoods=neighborhoodVotes.rows.flatMap(({id,department,municipality,name,total})=>{const band=countBand(total);return band?[{id,department,municipality,name,...band}]:[];});
  const participation=votes.rows.flatMap(({department,municipality,total}:{department:string;municipality:string;total:number})=>{const band=countBand(total);return band?[{department,municipality,...band}]:[];});
  const contacts=[...groups.values()].flatMap(({department,municipality,total,neighborhoods})=>{const band=countBand(total);return band?[{department,municipality,...band,neighborhoods:[...neighborhoods].flatMap(([name,n])=>{const b=countBand(n);return b?[{name,...b}]:[];})}]:[];});
  const catalog = [...new Map(regions.map(({department,municipality})=>[JSON.stringify([department,municipality]),{department,municipality}])).values()];
  res.json({minimumCount:MIN_COUNT,catalog,participation,participationNeighborhoods,contacts});
});
export default router;
