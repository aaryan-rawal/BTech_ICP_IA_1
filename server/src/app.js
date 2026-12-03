import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import env from './config/env.js';
import { apiLimiter } from './middlewares/rateLimiters.js';
import { notFoundMiddleware, errorMiddleware } from './middlewares/error.middleware.js';

import authRouter, { basePath as authBasePath } from './routes/auth.routes.js';
import generationRouter, { basePath as generationBasePath } from './routes/generation.routes.js';
import previewRouter, { basePath as previewBasePath } from './routes/preview.routes.js';
import portfolioRouter, { basePath as portfolioBasePath } from './routes/portfolio.routes.js';
import publicRouter, { basePath as publicBasePath } from './routes/public.routes.js';
import resumeRouter, { basePath as resumeBasePath } from './routes/resume.routes.js';
import syncRouter, { basePath as syncBasePath } from './routes/sync.routes.js';
import templateRouter, { basePath as templateBasePath } from './routes/template.routes.js';
import adminRouter, { basePath as adminBasePath } from './routes/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize());
app.use('/api/v1', apiLimiter);

app.get('/api/v1/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

if (env.NODE_ENV === 'test') {
  const testRoutes = [
    [authBasePath, authRouter],
    [generationBasePath, generationRouter],
    [previewBasePath, previewRouter],
    [portfolioBasePath, portfolioRouter],
    [publicBasePath, publicRouter],
    [resumeBasePath, resumeRouter],
    [syncBasePath, syncRouter],
    [templateBasePath, templateRouter],
    [adminBasePath, adminRouter],
  ];
  for (const [basePath, router] of testRoutes) {
    app.use(`/api/v1${basePath}`, router);
  }
} else {
  // Production and development auto-load every *.routes.js module using its exported basePath.
  const routesDir = path.join(__dirname, 'routes');
  if (fs.existsSync(routesDir)) {
    const routeFiles = fs
      .readdirSync(routesDir)
      .filter((file) => file.endsWith('.routes.js'))
      .sort();

    for (const file of routeFiles) {
      const mod = await import(pathToFileURL(path.join(routesDir, file)).href);
      if (mod.default && typeof mod.basePath === 'string') {
        app.use(`/api/v1${mod.basePath}`, mod.default);
      }
    }
  }
}

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
