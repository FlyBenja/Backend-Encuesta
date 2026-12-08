import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../config/database.js';
import { auth } from '../../middlewares/authMiddleware.js';
import { error } from '../../utils/http.js';
import { loadRegions, norm, neighborhoodLabel } from './territory.js';
const router = Router();
const input = z.object({department:z.string().trim().min(1).max(100),municipality:z.string().trim().min(1).max(100),name:z.string().trim().min(2).max(55)}).strict();
const columns='id,department,municipality,name,active';
router.get('/neighborhoods', async (_req,res)=>{
  const {rows}=await db.query(`SELECT ${columns} FROM contactos.neighborhood_catalog WHERE active ORDER BY department,municipality,name`);
  res.json(rows);
});
router.get('/admin/neighborhoods', auth, async (_req,res)=>{
  const {rows}=await db.query(`SELECT ${columns} FROM contactos.neighborhood_catalog ORDER BY department,municipality,name`);
  res.json(rows);
});
router.get('/municipalities', async (_req,res)=>{
  try { const regions=await loadRegions(); res.json([...new Map(regions.map(({department,municipality})=>[JSON.stringify([department,municipality]),{department,municipality}])).values()]); } catch {return error(res,'Catálogo municipal no disponible.',503);}
});
router.get('/admin/municipalities', auth, async (_req,res)=>{
  try {
    const regions=await loadRegions();
    res.json([...new Map(regions.map(({department,municipality})=>[JSON.stringify([department,municipality]),{department,municipality}])).values()]);
  } catch {return error(res,'Cartografía municipal no disponible. Reintentá más tarde.',503);}
});
router.post('/admin/neighborhoods', auth, async (req,res)=>{
  const parsed=input.safeParse(req.body);
  if(!parsed.success || !neighborhoodLabel(parsed.data.name) || norm(parsed.data.name)==='sin barrio registrado')return error(res,'Ingresá un nombre de barrio o colonia válido, sin calles ni direcciones.');
  const {department,municipality,name}=parsed.data;
  let regions;
  try {regions=await loadRegions();} catch {return error(res,'Cartografía municipal no disponible.',503);}
  if(!regions.some(x=>x.department===department&&x.municipality===municipality))return error(res,'Municipio inválido.');
  const result=await db.query(`INSERT INTO contactos.neighborhood_catalog (department,municipality,name,normalized_name) VALUES ($1,$2,$3,$4) ON CONFLICT (department,municipality,normalized_name) DO NOTHING RETURNING ${columns}`, [department,municipality,name,norm(name).replace(/^(barrio|colonia)\s+/, '')]);
  if(!result.rowCount)return error(res,'Ese barrio ya existe en el municipio. Si está inactivo, podés reactivarlo.',409);
  res.status(201).json(result.rows[0]);
});
router.patch('/admin/neighborhoods/:id',auth,async(req,res)=>{
  const id=Number(req.params.id), parsed=z.object({active:z.boolean()}).strict().safeParse(req.body);
  if(!Number.isSafeInteger(id)||id<1||id>2147483647||!parsed.success)return error(res,'Solicitud inválida.');
  const result=await db.query(`UPDATE contactos.neighborhood_catalog SET active=$1 WHERE id=$2 RETURNING ${columns}`,[parsed.data.active,id]);
  if(!result.rowCount)return error(res,'Barrio no encontrado.',404);
  res.json(result.rows[0]);
});
export default router;
