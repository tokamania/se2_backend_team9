/**
 * Integration tests for ride modification endpoints (Task 4.2):
 * PUT /api/v1/rides/:rideId and DELETE /api/v1/rides/:rideId.
 *
 * Each test creates the rides it needs so all tests remain self-contained.
 *
 * @module tests/rides-modify
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };

/** Returns an ISO date-time `days` days from now. */
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/** A minimal valid ride body; `overrides` replaces top-level fields. */
const validRide = (overrides = {}) => ({
  route: { startLocation: 'Kalamaria', endLocation: 'AUTH Campus' },
  departureDateTime: daysFromNow(3),
  availableSeats: 3,
  ...overrides
});

/** Creates a ride as the default user (Georgios, user 1) and returns its rideId. */
const createRide = async (t) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', { json: validRide() });
  t.is(statusCode, 201, 'helper: ride creation failed');
  return body.data.rideId;
};

// ---------------------------------------------------------------------------
// PUT /rides/:rideId
// ---------------------------------------------------------------------------

test.serial('The driver can update a ride', async (t) => {
  const rideId = await createRide(t);
  const newDeparture = daysFromNow(5);

  const { statusCode, body } = await t.context.got.put(`api/v1/rides/${rideId}`, {
    json: { availableSeats: '1', departureDateTime: newDeparture, status: 'ACTIVE' }
  });

  t.is(statusCode, 200);
  t.is(body.data.availableSeats, 1);
  t.is(body.data.departureDateTime, newDeparture);
  t.is(body.data.status, 'ACTIVE');

  const { body: fetched } = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(fetched.data.availableSeats, 1);
});

test.serial('Updating the route merges it with the existing route and trims it', async (t) => {
  const rideId = await createRide(t);

  const { body } = await t.context.got.put(`api/v1/rides/${rideId}`, {
    json: { route: { startLocation: ' Toumba ', endLocation: 'AUTH Campus' } }
  });

  t.is(body.data.route.startLocation, 'Toumba');
  t.is(body.data.route.distanceKm, 5);
});

test.serial('availableSeats can be set to 0 (full ride)', async (t) => {
  const rideId = await createRide(t);
  const { statusCode, body } = await t.context.got.put(`api/v1/rides/${rideId}`, {
    json: { availableSeats: 0 }
  });
  t.is(statusCode, 200);
  t.is(body.data.availableSeats, 0);
});

test.serial('Update ignores rideId and driverId in the body', async (t) => {
  const rideId = await createRide(t);
  const { body } = await t.context.got.put(`api/v1/rides/${rideId}`, {
    json: { rideId: 5000, driverId: 2, availableSeats: 2 }
  });

  t.is(body.data.rideId, rideId);
  t.is(body.data.driverId, 1);
});

test.serial('Another user cannot update the ride (403)', async (t) => {
  const rideId = await createRide(t);
  const { statusCode, body } = await t.context.got.put(`api/v1/rides/${rideId}`, {
    json: { availableSeats: 1 },
    headers: AS_MARIA
  });

  t.is(statusCode, 403);
  t.is(body.error.code, 'FORBIDDEN');
});

test.serial('Updating a ride that does not exist returns 404', async (t) => {
  const { statusCode } = await t.context.got.put('api/v1/rides/9999', { json: { availableSeats: 1 } });
  t.is(statusCode, 404);
});

const invalidUpdates = [
  ['a route without endLocation', { route: { startLocation: 'Toumba' } }],
  ['route = null', { route: null }],
  ['a past departureDateTime', { departureDateTime: daysFromNow(-2) }],
  ['negative availableSeats', { availableSeats: -1 }],
  ['non-integer availableSeats', { availableSeats: 'many' }],
  ['an unknown status', { status: 'FINISHED' }]
];

for (const [description, json] of invalidUpdates) {
  test.serial(`Update with ${description} returns 400`, async (t) => {
    const rideId = await createRide(t);
    const { statusCode, body } = await t.context.got.put(`api/v1/rides/${rideId}`, { json });

    t.is(statusCode, 400);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}

// ---------------------------------------------------------------------------
// DELETE /rides/:rideId
// ---------------------------------------------------------------------------

test.serial('The driver can delete a ride (204) and it is gone afterwards', async (t) => {
  const rideId = await createRide(t);

  const { statusCode } = await t.context.got.delete(`api/v1/rides/${rideId}`, { responseType: 'text' });
  t.is(statusCode, 204);

  const { statusCode: afterStatus } = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(afterStatus, 404);
});

test.serial('Another user cannot delete the ride (403)', async (t) => {
  const rideId = await createRide(t);

  const { statusCode } = await t.context.got.delete(`api/v1/rides/${rideId}`, { headers: AS_MARIA });
  t.is(statusCode, 403);

  const { statusCode: afterStatus } = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(afterStatus, 200);
});

test.serial('Deleting a ride that does not exist returns 404', async (t) => {
  const { statusCode, body } = await t.context.got.delete('api/v1/rides/9999');
  t.is(statusCode, 404);
  t.is(body.error.code, 'NOT_FOUND');
});
