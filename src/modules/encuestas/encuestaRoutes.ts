import { db } from '../../config/database.js';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { contactSubmissionSchema, surveySchema, territorySchema } from './encuestaSchema.js';
import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { loadRegions } from '../geografia/territory.js';
import { error } from '../../utils/http.js';
const router=Router();
const surveyLimiter=rateLimit({windowMs:60*60_000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Demasiadas solicitudes. Intentá más tarde.'}});
type Territory=z.infer<typeof territorySchema>;
async function validateMunicipality(t:Territory){return (await loadRegions()).some(r=>r.department===t.department&&r.municipality===t.municipality);}
async function neighborhood(client:PoolClient,t:Territory):Promise<string|null|false>{
 if(t.neighborhoodId===undefined)return null;
 const {rows}=await client.query<{name:string}>(`SELECT name FROM contactos.neighborhood_catalog WHERE id=$1 AND department=$2 AND municipality=$3 AND active FOR SHARE`,[t.neighborhoodId,t.department,t.municipality]);
 return rows[0]?.name??false;
}
router.post('/survey',surveyLimiter,async(req,res)=>{
 const parsed=surveySchema.safeParse(req.body);if(!parsed.success)return error(res,'Revisá la opción, el consentimiento y la selección territorial.');
 const {candidateId,territory:t}=parsed.data;
 try{if(!await validateMunicipality(t))return error(res,'Municipio inválido.');}catch{return error(res,'Catálogo municipal no disponible.',503);}
 const client=await db.connect();
 try{await client.query('BEGIN');const name=await neighborhood(client,t);if(name===false){await client.query('ROLLBACK');return error(res,'Barrio no disponible para ese municipio.');}
 const result=await client.query(`INSERT INTO encuesta.tallies AS t (candidate_id,total) SELECT id,1 FROM encuesta.candidates WHERE id=$1 AND active=1 ON CONFLICT (candidate_id) DO UPDATE SET total=t.total+1`,[candidateId]);
 if(!result.rowCount){await client.query('ROLLBACK');return error(res,'La opción elegida ya no está disponible.');}
 await client.query(`INSERT INTO encuesta.territory_totals AS t (department_name,municipality_name,total) VALUES ($1,$2,1) ON CONFLICT (department_name,municipality_name) DO UPDATE SET total=t.total+1`,[t.department,t.municipality]);
 if(t.neighborhoodId!==undefined)await client.query(`INSERT INTO encuesta.neighborhood_totals AS t (neighborhood_id,total) VALUES ($1,1) ON CONFLICT (neighborhood_id) DO UPDATE SET total=t.total+1`,[t.neighborhoodId]);
 // Solo participación general: no se guardan preferencias por barrio ni identificadores personales.
 await client.query('COMMIT');res.status(201).json({message:'Respuesta registrada'});
 }catch(e){await client.query('ROLLBACK').catch(()=>undefined);throw e;}finally{client.release();}
});
router.post('/contacts',surveyLimiter,async(req,res)=>{
 const parsed=contactSubmissionSchema.safeParse(req.body);if(!parsed.success)return error(res,'Revisá los datos y el consentimiento de contacto.');
 const {firstName,lastName,phone,territory:t}=parsed.data.contact;
 try{if(!await validateMunicipality(t))return error(res,'Municipio inválido.');}catch{return error(res,'Catálogo municipal no disponible.',503);}
 const client=await db.connect();try{await client.query('BEGIN');const name=await neighborhood(client,t);if(name===false){await client.query('ROLLBACK');return error(res,'Barrio no disponible para ese municipio.');}
 // Serializar las inserciones de contacto para evitar duplicados concurrentes.
 // No se consulta la encuesta ni se devuelve un estado distinto si el contacto ya existe.
 await client.query('SELECT pg_advisory_xact_lock(62307713)');
 await client.query(`INSERT INTO contactos.contacts (first_name,last_name,phone,neighborhood,neighborhood_id,declared_department,declared_municipality)
 SELECT $1,$2,$3,$4,$5,$6,$7
 WHERE NOT EXISTS (
   SELECT 1 FROM contactos.contacts c
   WHERE lower(regexp_replace(btrim(c.first_name),'[[:space:]]+',' ','g')) = lower(regexp_replace(btrim($1::text),'[[:space:]]+',' ','g'))
     AND lower(regexp_replace(btrim(c.last_name),'[[:space:]]+',' ','g')) = lower(regexp_replace(btrim($2::text),'[[:space:]]+',' ','g'))
     AND regexp_replace(c.phone,'[^0-9]','','g') = regexp_replace($3::text,'[^0-9]','','g')
 )`,[firstName,lastName,phone,name??'Sin barrio registrado',t.neighborhoodId??null,t.department,t.municipality]);
 await client.query('COMMIT');res.status(201).json({message:'Contacto registrado de forma independiente'});
 }catch(e){await client.query('ROLLBACK').catch(()=>undefined);throw e;}finally{client.release();}
});
export default router;
