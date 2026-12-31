/**
 * Shared helper utilities for generating relative timestamps and sequential IDs
 * across all in-memory mock data collections.
 * @module models/data/helpers
 */

/**
 * Builds an ISO date-time relative to today (UTC), so the mock data never goes stale:
 * upcoming rides stay in the future and completed ones stay in the past.
 * The dates are computed once, when the server starts.
 *
 * @param {number} daysFromToday - Day offset from today (negative = past)
 * @param {number} hours - UTC hour (0-23)
 * @param {number} [minutes=0] - Minutes (0-59)
 * @returns {string} ISO 8601 date-time string
 */
export const relativeDate = (daysFromToday, hours, minutes = 0) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  date.setUTCHours(hours, minutes, 0, 0);
  return date.toISOString();
};

/**
 * Generates the next sequential numeric ID for an in-memory collection.
 *
 * @param {Array<Object>} collection - Array of entity objects
 * @param {string} idField - Name of the numeric ID property
 * @returns {number} Next unique integer ID
 */
export const getNextId = (collection, idField) => {
  if (!collection.length) return 1;
  return Math.max(...collection.map((item) => Number(item[idField]) || 0)) + 1;
};