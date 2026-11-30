import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config();
const dir = path.resolve(process.env.DATA_DIR || './data');
const target = path.resolve(process.argv[2] || path.join(dir, 'backups', new Date().toISOString().replace(/[:.]/g,'-')));
fs.mkdirSync(target,{recursive:true,mode:0o700});
for (const name of ['encuestas.sqlite','contactos.sqlite']) {
  const db = new Database(path.join(dir,name),{readonly:true,fileMustExist:true});
  try {
    const dest = path.join(target,name);
    if(fs.existsSync(dest)) throw new Error('El destino ya existe');
    await db.backup(dest); fs.chmodSync(dest,0o600);
  } finally { db.close(); }
}
console.log('Respaldo creado en',target);
