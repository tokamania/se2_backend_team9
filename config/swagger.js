/**
 * Swagger / OpenAPI documentation setup.
 * @module config/swagger
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Loads the OpenAPI specification from /docs/swagger.json.
 * @returns {Object} Parsed OpenAPI document or an empty object on failure.
 */
function loadSwaggerDocument() {
  const swaggerPath = path.join(__dirname, '..', 'docs', 'swagger.json');
  try {
    return JSON.parse(fs.readFileSync(swaggerPath, 'utf-8'));
  } catch (error) {
    console.warn(`[Swagger] Could not parse docs/swagger.json: ${error.message}`);
    return {};
  }
}

/**
 * Mounts interactive Swagger UI documentation at /api-docs.
 * @param {import('express').Express} app - Express application instance.
 */
export function setupSwagger(app) {
  const swaggerDocument = loadSwaggerDocument();
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}