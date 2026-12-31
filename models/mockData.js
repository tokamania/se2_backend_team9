/**
 * Re-export entry point for all in-memory mock data collections and ID helper.
 * Preserves existing import paths across services and tests after entity split.
 * @module models/mockData
 */

export { users } from './data/users.js';
export { sessions } from './data/sessions.js';
export { rides } from './data/rides.js';
export { joinRequests, ratings, notifications } from './data/bookings.js';
export { favouriteRoutes, academicSchedules } from './data/schedules.js';
export { getNextId } from './data/helpers.js';