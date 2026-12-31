/**
 * Mock AUTH SSO sessions used for local development and automated tests.
 * Each session token maps to a seeded user ID and role list with a 90-day expiry.
 * @module models/data/sessions
 */

import { relativeDate } from './helpers.js';

/** @type {Array<Object>} */
export const sessions = [
  // Active SSO session for driver/passenger user 1
  {
    sessionId: 'mock-auth-sso-token-1',
    userId: 1,
    roles: ['driver', 'passenger'],
    expiresAt: relativeDate(90, 23, 59)
  },
  // Active SSO session for driver/passenger user 2
  {
    sessionId: 'mock-auth-sso-token-2',
    userId: 2,
    roles: ['driver', 'passenger'],
    expiresAt: relativeDate(90, 23, 59)
  },
  // Active SSO session for passenger user 3
  {
    sessionId: 'mock-auth-sso-token-3',
    userId: 3,
    roles: ['passenger'],
    expiresAt: relativeDate(90, 23, 59)
  }
];