import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { PROD, SWAGGER_ENABLED, allowedOrigins } from './config/env.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './docs/openapi.js';
import indexRoutes from './routes/indexRoutes.js';
const app = express();
app.disable('x-powered-by');
if (PROD) app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: PROD ? { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], fontSrc: ["'self'", 'data:'],
  objectSrc: ["'none'"], frameAncestors: ["'none'"],
} } : false }));
// CORS estricto para Netlify. Las solicitudes sin Origin (Postman, curl) siguen requiriendo JWT en rutas admin.
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  res.vary('Origin');
  const origin = req.get('origin');
  if (origin && !allowedOrigins.has(origin)) { res.status(403).json({ error: 'Origen no autorizado' }); return; }
  if (origin) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.set('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});
app.use(express.json({ limit: '12kb' }));
app.use('/api/admin', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false, message: {error:'Demasiadas solicitudes. Intentá más tarde.'} }));
app.get('/', (_req, res) => { res.json({ message: 'API Encuesta Guatemala funcionando' }); });
if (SWAGGER_ENABLED) {
  app.get('/api/openapi.json', (_req, res) => { res.json(openapi); });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
    customSiteTitle: 'Encuesta Guatemala | API',
    swaggerOptions: { persistAuthorization: false, validatorUrl: null },
  }));
}
app.use('/api', indexRoutes);
app.use((_req, res) => { res.status(404).json({ error: 'Ruta no encontrada' }); });
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = typeof err === 'object' && err && 'status' in err ? Number(err.status) : 500;
  if (status === 400 || status === 413) { res.status(status).json({ error: 'Solicitud inválida o demasiado grande' }); return; }
  console.error('Error de API', err instanceof Error ? err.name : 'Error');
  res.status(500).json({ error: 'Error interno' });
});
export default app;
