/**
 * Application-wide constants for UniRide AUTH.
 * @module config/constants
 */

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500
};

export const RIDE_STATUS = {
  SCHEDULED: 'SCHEDULED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELED'
};

export const REQUEST_STATUS = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED'
};

export const FUEL_CONSTANTS = {
  DEFAULT_CONSUMPTION_L_PER_100KM: 6.5,
  FUEL_PRICE_EUR_PER_LITER: 1.85
};

export const BANNED_WORDS = ['spam', 'scam', 'idiot', 'stupid', 'hate', 'trash'];