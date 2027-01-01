/**
 * Database initialization handler for UniRide AUTH (in-memory mock data mode).
 * @module config/database
 */

/**
 * Initializes the data layer in hardcoded in-memory mock mode.
 *
 * @async
 * @returns {Promise<{ mode: 'mock', connected: boolean }>} Connection status descriptor
 */
export const connectDatabase = async () => {
  console.log('[Database] Running in-memory MOCK DATA mode.');
  return { mode: 'mock', connected: true };
};
