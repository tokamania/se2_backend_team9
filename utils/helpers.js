/**
 * Generic helpers shared by services.
 * @module utils/helpers
 */

import { ValidationError } from '../middleware/errorHandler.js';

/**
 * Reads and validates page/pageSize query params (Swagger: page ≥ 1, 1 ≤ pageSize ≤ 100).
 *
 * @param {Object} [query={}] - Express req.query
 * @param {number} [defaultPageSize=20] - Swagger default for list endpoints
 * @returns {{ page: number, pageSize: number }}
 * @throws {ValidationError} When a value is not an integer in range
 */
export const parsePagination = (query = {}, defaultPageSize = 20) => {
  const page = query.page !== undefined ? Number(query.page) : 1;
  const pageSize = query.pageSize !== undefined ? Number(query.pageSize) : defaultPageSize;

  if (!Number.isInteger(page) || page < 1) {
    throw new ValidationError('Το page πρέπει να είναι ακέραιος ≥ 1.');
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new ValidationError('Το pageSize πρέπει να είναι ακέραιος από 1 έως 100.');
  }
  return { page, pageSize };
};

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
