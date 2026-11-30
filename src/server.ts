import app from './app.js';
import { PORT, SWAGGER_ENABLED } from './config/env.js';
import { db } from './config/database.js';
import { initializeDatabase } from './database/db.js';
try {
  await initializeDatabase();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.info(`API lista en http://localhost:${PORT}/api/health`);
    if (SWAGGER_ENABLED) console.info(`Swagger: http://localhost:${PORT}/api/docs/`);
  });
  const stop = () => server.close(() => { void db.end().finally(() => process.exit(0)); });
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
} catch (err) {
  console.error('No se pudo inicializar PostgreSQL. Verificá DATABASE_URL, TLS y permisos.', err instanceof Error ? err.name : 'Error', typeof err === 'object' && err && 'code' in err ? err.code : '');
  await db.end().catch(() => undefined); process.exitCode = 1;
}
