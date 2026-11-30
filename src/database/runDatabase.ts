import { db, contactDb } from '../config/database.js';
db.close(); contactDb.close();
console.log('Bases de datos inicializadas correctamente.');
