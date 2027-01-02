/**
 * Shared user headers and ride-creation helpers for join-request (bookings) test suites.
 * @module tests/helpers/bookings
 */

export const AS_MARIA = { 'x-user-id': '2' };
export const AS_NIKOS = { 'x-user-id': '3' };
export const AS_ELENA = { 'x-user-id': '4' };

/**
 * Returns an ISO 8601 timestamp offset by `days` days from the current time.
 *
 * @param {number} days - Number of days from now
 * @returns {string} Future or past ISO date-time string
 */
export const daysFromNow = (days) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/**
 * Creates a scheduled ride owned by Georgios (user 1) for isolated booking tests.
 *
 * @param {Object} t - AVA execution context
 * @param {number} [availableSeats=2] - Initial seat capacity
 * @returns {Promise<number>} Newly created rideId
 */
export const createRide = async (t, availableSeats = 2) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    json: {
      route: { startLocation: 'Kalamaria', endLocation: 'AUTH Campus' },
      departureDateTime: daysFromNow(3),
      availableSeats,
    },
  });
  t.is(statusCode, 201);
  return body.data.rideId;
};
