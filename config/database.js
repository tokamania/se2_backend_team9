/**
 * Database connection handler with automatic fallback to in-memory mock data.
 * @module config/database
 */

/**
 * Connects to MongoDB if MONGO_URI is defined in environment variables.
 * Falls back gracefully to hardcoded mock data when MONGO_URI is omitted.
 *
 * @async
 * @returns {Promise<{ mode: 'mongodb' | 'mock', connected: boolean }>} Connection status object
 */
export const connectDatabase = async () => {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    console.log('[Database] No MONGO_URI provided. Running in-memory MOCK DATA mode.');
    return { mode: 'mock', connected: true };
  }

  try {
    const mongoose = await import('mongoose');
    await mongoose.default.connect(mongoUri);
    console.log('[Database] Connected successfully to MongoDB.');
    return { mode: 'mongodb', connected: true };
  } catch (error) {
    console.warn(`[Database] MongoDB connection failed (${error.message}). Falling back to MOCK DATA mode.`);
    return { mode: 'mock', connected: false };
  }
};