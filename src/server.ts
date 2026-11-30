import app from './app.js';
import { PORT, SWAGGER_ENABLED } from './config/env.js';
app.listen(PORT, '0.0.0.0', () => {
  console.info(`API lista en http://localhost:${PORT}/api/health`);
  if (SWAGGER_ENABLED) console.info(`Swagger: http://localhost:${PORT}/api/docs/`);
});
