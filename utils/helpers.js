/**
 * Generic helpers shared by services.
 * @module utils/helpers
 */

import { ValidationError } from '../middleware/errorHandler.js';

/**
 * Checks whether a numeric value is an integer within the inclusive [min, max] bounds.
 *
 * @param {number} value - Candidate number
 * @param {number} min - Minimum allowed integer
 * @param {number} max - Maximum allowed integer (may be Infinity)
 * @returns {boolean} True when value is an integer inside [min, max]
 */
const isIntegerInRange = (value, min, max) =>
  Number.isInteger(value) && value >= min && value <= max;

/**
 * Parses an optional query parameter into a validated integer within [min, max].
 *
 * @param {*} rawValue - Raw query parameter value (or undefined)
 * @param {number} fallback - Value used when rawValue is undefined
 * @param {{ min: number, max: number, errorMessage: string }} rules - Range bounds and error message
 * @returns {number} Validated integer value
 * @throws {ValidationError} When rawValue is not an integer within [min, max]
 */
const parseIntParam = (rawValue, fallback, { min, max, errorMessage }) => {
  const parsed = rawValue === undefined ? fallback : Number(rawValue);
  if (!isIntegerInRange(parsed, min, max)) {
    throw new ValidationError(errorMessage);
  }
  return parsed;
};

/**
 * Reads and validates page/pageSize query params (Swagger: page ≥ 1, 1 ≤ pageSize ≤ 100).
 *
 * @param {Object} [query={}] - Express req.query
 * @param {number} [defaultPageSize=20] - Swagger default for list endpoints
 * @returns {{ page: number, pageSize: number }}
 * @throws {ValidationError} When a value is not an integer in range
 */
export const parsePagination = (query = {}, defaultPageSize = 20) => ({
  page: parseIntParam(query.page, 1, {
    min: 1,
    max: Infinity,
    errorMessage: 'Το page πρέπει να είναι ακέραιος ≥ 1.',
  }),
  pageSize: parseIntParam(query.pageSize, defaultPageSize, {
    min: 1,
    max: 100,
    errorMessage: 'Το pageSize πρέπει να είναι ακέραιος από 1 έως 100.',
  }),
});

/**
 * Builds the common page object used by *Page schemas (RatingPage, NotificationPage, ...).
 *
 * @param {Array<Object>} allItems - Full, already filtered list
 * @param {{ page: number, pageSize: number }} pagination
 * @returns {{ page: number, pageSize: number, total: number, items: Array<Object> }}
 */
export const paginate = (allItems, { page, pageSize }) => ({
  page,
  pageSize,
  total: allItems.length,
  items: allItems.slice((page - 1) * pageSize, page * pageSize),
});
