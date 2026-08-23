import express, { Express, Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import * as swaggerDocument from '../docs/swagger.json';
import { authRouter } from '../modules/auth/auth.routes';
import { projectRouter } from '../modules/projects/project.routes';
import { taskRouter } from '../modules/tasks/task.routes';
import { jobsRouter } from '../modules/jobs/jobs.routes';
import { errorHandler } from '../middleware/errorHandler';

// Helper cookie parsing middleware
function cookieParserMiddleware(req: Request, _res: Response, next: NextFunction) {
  const cookieHeader = req.headers.cookie;
  (req as any).cookies = {};
  if (cookieHeader) {
    cookieHeader.split(';').forEach((cookie) => {
      const parts = cookie.split('=');
      const name = parts[0]?.trim();
      const value = parts.slice(1).join('=').trim();
      if (name) {
        (req as any).cookies[name] = decodeURIComponent(value);
      }
    });
  }
  next();
}

export function createApp(): Express {
  const app = express();

  // Security & standard middlewares
  app.use(helmet({ contentSecurityPolicy: false })); // disable CSP for Swagger UI assets
  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-org-id', 'x-tenant-id', 'Cookie'],
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParserMiddleware);

  // Swagger OpenAPI Documentation UI
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  app.get('/swagger.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerDocument);
  });

  // Health check endpoint
  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'taskflow-api',
    });
  });

  // Mount Feature Modules
  app.use('/auth', authRouter);
  app.use('/projects', projectRouter);
  app.use('/projects/:projectId/tasks', taskRouter);
  app.use('/tasks', taskRouter);
  app.use('/jobs', jobsRouter);

  // 404 Route Not Found Handler
  app.use((_req, res) => {
    res.status(404).json({
      error: 'Route not found',
      code: 'ROUTE_NOT_FOUND',
      details: {},
    });
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}
