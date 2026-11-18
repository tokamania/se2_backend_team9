/**
 * Shared validation helpers for UniRide AUTH domain rules.
 * @module utils/validators
 */

import { BANNED_WORDS } from '../config/constants.js';

/**
 * Checks whether an ISO date-time string is strictly in the future (Scenario S-1).
 *
 * @param {string} isoDateTime - ISO 8601 date-time string
 * @returns {boolean} True if valid future date
 */
export const isFutureDateTime = (isoDateTime) => {
  const parsed = Date.parse(isoDateTime);
  if (Number.isNaN(parsed)) return false;
  return parsed > Date.now();
};

/**
 * Checks if a review comment contains inappropriate words (Scenario S-3).
 *
 * @param {string} [comment=''] - User comment text
 * @returns {boolean} True if inappropriate language is detected
 */
export const containsBannedWords = (comment = '') => {
  if (!comment || typeof comment !== 'string') return false;
  const normalized = comment.toLowerCase();
  return BANNED_WORDS.some((word) => normalized.includes(word));
};