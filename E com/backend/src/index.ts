import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { initDatabase } from './db/database';
import { seedDatabase } from './db/seed';
import authRoutes from './routes/auth.routes';
import productsRoutes from './routes/products.routes';
import excelRoutes from './routes/excel.routes';
import promptRoutes from './routes/prompt.routes';
import agentRoutes from './routes/agent.routes';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nike-agentic-admin-backend', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', productsRoutes);
  app.use('/api/excel', excelRoutes);
  app.use('/api/prompt', promptRoutes);
  app.use('/api/agent', agentRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[Unhandled Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}

async function start() {
  await initDatabase();
  await seedDatabase();
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Nike Agentic Admin Backend listening on http://localhost:${env.port}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start backend:', err);
    process.exit(1);
  });
}
