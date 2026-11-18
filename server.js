/**
 * Server entry point for UniRide AUTH Backend.
 * @module server
 */

import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';

const PORT = Number(process.env.PORT) || 5000;

/**
 * Initializes database connection and starts the Express HTTP server.
 *
 * @async
 * @returns {Promise<void>}
 */
const startServer = async () => {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`[Server] UniRide AUTH API running on http://localhost:${PORT}`);
    console.log(`[Swagger] API Docs available at http://localhost:${PORT}/api-docs`);
  });
};

startServer();