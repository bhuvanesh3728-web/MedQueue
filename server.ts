import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { doctorRouter } from './src/routes/doctorRoutes.ts';
import { patientRouter } from './src/routes/patientRoutes.ts';
import { appointmentRouter } from './src/routes/appointmentRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '256kb' }));

  // Microservices API Gateway routes
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'meridian-api-gateway' });
  });

  app.use('/api/doctors', doctorRouter);
  app.use('/api/patients', patientRouter);
  app.use('/api/appointments', appointmentRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Health API Gateway running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian Health server:', err);
  process.exit(1);
});
