// Usar EXCLUSIVAMENTE una base PostgreSQL de prueba vacía, nunca la de producción.
import { spawn } from 'node:child_process';
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';
import { once } from 'node:events';
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || process.env.ALLOW_DISPOSABLE_TEST_DB !== 'yes') throw new Error('Definí TEST_DATABASE_URL de una base vacía de prueba y ALLOW_DISPOSABLE_TEST_DB=yes.');
const check = new pg.Client({connectionString:testUrl});
await check.connect();
try { const r = await check.query("SELECT 1 FROM information_schema.schemata WHERE schema_name IN ('encuesta','contactos')"); if (r.rowCount) throw new Error('La base de prueba debe estar vacía: esquemas existentes.'); } finally { await check.end(); }
const socket = createServer();
socket.listen(0, '127.0.0.1');
await once(socket, 'listening');
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const username = 'smoke-admin';
const password = randomBytes(18).toString('hex');
const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
  env: { ...process.env, NODE_ENV: 'development', FRONTEND_ORIGIN: 'http://localhost:5173', PORT: String(port), DATABASE_URL: testUrl, ADMIN_USER: username, ADMIN_PASSWORD: password, JWT_SECRET: randomBytes(32).toString('hex') },
  stdio: 'inherit',
});
const base = `http://127.0.0.1:${port}`;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const call = async (route, method = 'GET', body, headers = {}) => fetch(base + route, {
  method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
try {
  let ready = false;
  for (let i = 0; i < 240 && child.exitCode === null; i++) {
    try { if ((await call('/api/health')).ok) { ready = true; break; } } catch {}
    await pause(250);
  }
  assert.ok(ready, 'No inició el servidor');
  assert.equal((await call('/api/docs/')).status, 200);
  const spec = await (await call('/api/openapi.json')).json();
  assert.equal(spec.openapi, '3.0.3');
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert.equal((await call('/api/admin/stats')).status, 401);
  assert.equal((await call('/api/admin/token','POST',{username,password:'incorrecta'})).status, 401);
  const login = await call('/api/admin/token','POST',{username,password});
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const auth = { Authorization: `Bearer ${token}` };
  assert.equal((await call('/api/admin/me','GET',undefined,auth)).status, 200);
  assert.equal((await call('/api/admin/stats','GET',undefined,auth)).status, 200);
  assert.equal((await call('/api/admin/me','GET',undefined,{ Authorization: `Bearer ${token}x` })).status, 401);
  const webLogin = await call('/api/admin/login','POST',{username,password},{Origin:'http://localhost:5173'});
  assert.equal(webLogin.status, 200);
  assert.equal(webLogin.headers.get('access-control-allow-origin'),'http://localhost:5173');
  const web = {Authorization:`Bearer ${(await webLogin.json()).token}`};
  assert.equal((await call('/api/admin/me','GET',undefined,web)).status,200);
  assert.equal((await call('/api/admin/me','GET',undefined,{Cookie:`admin_session=${token}`})).status,401);
  assert.equal((await call('/api/admin/login','POST',{username,password},{Origin:'https://invalid.example'})).status,403);
  assert.equal((await call('/api/admin/candidates','POST',{name:'Opción A'})).status,401);
  const created=await call('/api/admin/candidates','POST',{name:'Opción A'},auth);
  assert.equal(created.status,201);
  const {id}=await created.json();
  assert.equal((await call(`/api/admin/candidates/${id}`,'PUT',{name:'Sin autorización'})).status,401);
  assert.equal((await call(`/api/admin/candidates/${id}`,'DELETE')).status,401);
  const rename = await call(`/api/admin/candidates/${id}`,'PUT',{name:'Opción A corregida'},auth);
  assert.equal(rename.status,200); assert.equal((await rename.json()).name,'Opción A corregida');
  const extra = await call('/api/admin/candidates','POST',{name:'Opción temporal'},auth);
  assert.equal(extra.status,201); const extraId=(await extra.json()).id;
  const duplicate = await call(`/api/admin/candidates/${extraId}`,'PUT',{name:'Opción A corregida'},auth);
  assert.equal(duplicate.status,409);
  const preflight = await call(`/api/admin/candidates/${extraId}`,'OPTIONS',undefined,{Origin:'http://localhost:5173','Access-Control-Request-Method':'DELETE','Access-Control-Request-Headers':'authorization'});
  assert.equal(preflight.status,204); assert.match(preflight.headers.get('access-control-allow-methods'),/DELETE/);
  assert.equal((await call(`/api/admin/candidates/${extraId}`,'DELETE',undefined,auth)).status,200);
  assert.equal((await call(`/api/admin/candidates/${extraId}`,'DELETE',undefined,auth)).status,404);
  const places=await (await call('/api/municipalities')).json();
  assert.ok(Array.isArray(places)&&places.length>=340);
  const place=places.find(p=>p.department==='El Progreso'&&p.municipality==='Guastatoya');assert.ok(place);
  const area=await call('/api/admin/neighborhoods','POST',{...place,name:'Calle 8'},auth);assert.equal(area.status,201);
  const neighborhoodId=(await area.json()).id;
  const survey={candidateId:id,consentSurvey:true,territory:{...place,neighborhoodId}};
  assert.equal((await call('/api/survey','POST',{...survey,contact:{firstName:'No debe aceptarse'}})).status,400);
  assert.equal((await call('/api/survey','POST',{...survey,latitude:14.6,longitude:-90.5})).status,400);
  assert.equal((await call('/api/survey','POST',survey)).status,201);
  const firstVote=await (await call('/api/admin/territories','GET',undefined,auth)).json();
  assert.equal(firstVote.participation[0].lower,1);
  assert.equal(firstVote.participationNeighborhoods[0].lower,1);
  for(let i=0;i<3;i++) assert.equal((await call('/api/survey','POST',survey)).status,201);
  assert.equal((await call('/api/survey','POST',survey)).status,201);
  assert.equal((await call(`/api/admin/candidates/${id}`,'DELETE',undefined,auth)).status,409);
  const contact={consentContact:true,contact:{firstName:'Prueba',lastName:'Ficticia',phone:'12345678',territory:{...place,neighborhoodId}}};
  assert.equal((await call('/api/contacts','POST',{...contact,candidateId:id})).status,400);
  assert.equal((await call('/api/contacts','POST',{...contact,coordinates:{latitude:14,longitude:-90}})).status,400);
  assert.equal((await call('/api/contacts','POST',contact)).status,201);
  assert.equal((await call('/api/contacts','POST',contact)).status,201);
  assert.equal((await call('/api/contacts','POST',{...contact,contact:{...contact.contact,firstName:' PRUEBA ',lastName:'ficticia',phone:'1234-5678'}})).status,201);
  const stored = new pg.Client({connectionString:testUrl}); await stored.connect();
  try {
    const {rows}=await stored.query('SELECT latitude,longitude FROM contactos.contacts ORDER BY id');
    assert.deepEqual(rows,[{latitude:null,longitude:null}]);
    const columns=await stored.query("SELECT column_name FROM information_schema.columns WHERE table_schema='encuesta' AND table_name='tallies' ORDER BY column_name");
    assert.deepEqual(columns.rows.map(r=>r.column_name),['candidate_id','total']);
  } finally {await stored.end();}
  assert.equal((await call('/api/admin/territories')).status,401);
  const territories=await (await call('/api/admin/territories','GET',undefined,auth)).json();
  assert.deepEqual(Object.keys(territories).sort(),['catalog','minimumCount','participation','participationNeighborhoods']);
  assert.equal(territories.minimumCount,1);
  assert.equal(territories.participation.find(x=>x.department===place.department&&x.municipality===place.municipality)?.band,'5');
  assert.equal(territories.participationNeighborhoods.find(x=>x.id===neighborhoodId)?.band,'5');
  const stats=await (await call('/api/admin/stats','GET',undefined,auth)).json();
  assert.equal(stats.total,5); assert.equal(stats.contactCount,1);
  assert.equal(stats.byCandidate.find(c=>c.id===id).total,5);
  assert.deepEqual(Object.keys(stats).sort(),['byCandidate','contactCount','total']);
  assert.equal((await call('/api/admin/stats?department=Guatemala','GET',undefined,auth)).status,400);
  const second=await (await call('/api/admin/candidates','POST',{name:'Opción B ficticia'},auth)).json();
  assert.equal((await call('/api/survey','POST',{...survey,candidateId:second.id})).status,201);
  const filtered=await (await call(`/api/admin/stats?candidateId=${second.id}`,'GET',undefined,auth)).json();
  assert.equal(filtered.total,1);assert.equal(filtered.contactCount,1);
  assert.equal(filtered.byCandidate.length,1);
  // Únicamente datos ficticios en una base desechable.
  for(let i=0;i<4;i++) assert.equal((await call('/api/survey','POST',survey)).status,201);
  const published=await (await call('/api/admin/territories','GET',undefined,auth)).json();
  assert.equal(published.participation.find(x=>x.department===place.department&&x.municipality===place.municipality)?.band,'10');
  assert.equal(published.participationNeighborhoods.find(x=>x.id===neighborhoodId)?.band,'10');
  assert.equal('contacts' in published,false);
  assert.equal((await call('/api/admin/logout','POST',undefined,auth)).status,200);
  assert.equal((await call('/api/admin/me','GET',undefined,auth)).status,401);
  assert.equal((await call('/api/admin/logout','POST',undefined,web)).status,200);
  assert.equal((await call('/api/admin/me','GET',undefined,web)).status,401);
  console.log('OK: Swagger, JWT Bearer, CORS, revocación, candidatos, encuestas agregadas y contactos separados.');
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, 'exit'); child.kill(); await stopped;
  }
  console.log('La base desechable conserva datos ficticios. Eliminá la rama de prueba desde Neon.');
}
