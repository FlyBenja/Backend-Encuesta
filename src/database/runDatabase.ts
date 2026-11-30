import { db } from '../config/database.js';
import { initializeDatabase } from './db.js';
try { await initializeDatabase(); console.info('PostgreSQL inicializado correctamente.'); }
finally { await db.end(); }
