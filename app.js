/**
 * Express application configuration and middleware pipeline.
 * @module app
 */

import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/index.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler, NotFoundError } from './middleware/errorHandler.js';
import { setupSwagger } from './config/swagger.js';

const app = express();

// Global middleware
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Interactive Swagger Documentation
setupSwagger(app);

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