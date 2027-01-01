/**
 * Express application configuration and middleware pipeline.
 * @module app
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import apiRoutes from './routes/index.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler, NotFoundError } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Global middleware
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Load OpenAPI specification from /docs/swagger.json
const swaggerPath = path.join(__dirname, 'docs', 'swagger.json');
let swaggerDocument = {};
try {
  swaggerDocument = JSON.parse(fs.readFileSync(swaggerPath, 'utf-8'));
} catch (error) {
  console.warn(`[Swagger] Could not parse docs/swagger.json: ${error.message}`);
}

// Interactive Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Mount API routes under /api/v1 and /v1
app.use('/api/v1', apiRoutes);
app.use('/v1', apiRoutes);

// Root greeting
// eslint-disable-next-line no-unused-vars
app.get('/', (_req, res) => {
  res.json({
    message: 'Welcome to UniRide AUTH API Backend!',
    documentation: '/api-docs',
    health: '/api/v1/health'
  });
});

// 404 handler for undefined routes
// eslint-disable-next-line no-unused-vars
app.use((req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Centralized error handling middleware
app.use(errorHandler);

export default app;
