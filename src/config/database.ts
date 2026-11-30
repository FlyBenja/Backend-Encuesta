import pg from 'pg';
import { connectionString } from './env.js';
const { Pool } = pg;
export const db = new Pool({ connectionString, max: 4, idleTimeoutMillis: 10000, connectionTimeoutMillis: 20000 });
db.on('error', (err) => console.error('Conexión PostgreSQL inactiva:', err.name));
