import { Router } from 'express';
import encuestaRoutes from '../modules/encuestas/encuestaRoutes.js';
import authRoutes from '../modules/auth/authRoutes.js';
import candidatoRoutes from '../modules/candidatos/candidatoRoutes.js';
import reporteRoutes from '../modules/reportes/reporteRoutes.js';
const router = Router();
router.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
router.use(encuestaRoutes, authRoutes, candidatoRoutes, reporteRoutes);
export default router;
