/**
 * Domain lifecycle states, fuel cost parameters, and moderation rules for UniRide AUTH.
 * @module config/domainConstants
 */

/** Lifecycle states of a published ride. */
export const RIDE_STATUS = {
  SCHEDULED: 'SCHEDULED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELED',
};

/** Decision states of a passenger join request. */
export const REQUEST_STATUS = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
};

/** Default fuel consumption and price assumptions for ride cost estimation. */
export const FUEL_CONSTANTS = {
  DEFAULT_CONSUMPTION_L_PER_100KM: 6.5,
  FUEL_PRICE_EUR_PER_LITER: 1.85,
};

/** Community guideline blocklist for rating comments (Requirement S-3). */
export const BANNED_WORDS = ['spam', 'scam', 'idiot', 'stupid', 'hate', 'trash'];
