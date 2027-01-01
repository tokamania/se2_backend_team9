/**
 * Integration tests for ride creation endpoint POST /api/v1/rides (Task 4.2):
 * valid creation, defaults, optional fields, protected field stripping, and validation errors.
 *
 * Update and delete operations live in rides-modify.test.js.
 *
 * @module tests/rides-write
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

/** Returns an ISO date-time `days` days from now. */
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/** A minimal valid ride body; `overrides` replaces top-level fields. */
const validRide = (overrides = {}) => ({
  route: { startLocation: 'Kalamaria', endLocation: 'AUTH Campus' },
  departureDateTime: daysFromNow(3),
  availableSeats: 3,
  ...overrides
});

/** Creates a ride as the given user and returns its rideId. */
const createRide = async (t, headers = {}) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', { json: validRide(), headers });
  t.is(statusCode, 201, 'helper: ride creation failed');
  return body.data.rideId;
};

// ---------------------------------------------------------------------------
// POST /rides
// ---------------------------------------------------------------------------

test.serial('POST /rides with a valid body returns 201 and the new ride', async (t) => {
  const departure = daysFromNow(2);
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    json: validRide({ departureDateTime: departure })
  });

  t.is(statusCode, 201);
  t.true(body.success);
  t.is(typeof body.data.rideId, 'number');
  t.is(body.data.driverId, 1);
  t.is(body.data.status, 'SCHEDULED');
  t.is(body.data.departureDateTime, departure);
  t.is(body.data.availableSeats, 3);
  // Defaults applied when optional fields are omitted
  t.is(body.data.route.distanceKm, 5);
  t.is(body.data.route.estimatedDuration, 15);
  t.deepEqual(body.data.route.waypoints, []);
  t.false(body.data.womenOnly);
  t.false(body.data.smokingAllowed);
  t.false(body.data.petsAllowed);
});

// Newly created ride is persisted for both GET by ID and search
test.serial('A created ride can be fetched and found by search', async (t) => {
  const rideId = await createRide(t);

  const details = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(details.statusCode, 200);
  t.is(details.body.data.rideId, rideId);

  const search = await t.context.got('api/v1/rides/search', { searchParams: { origin: 'Kalamaria' } });
  t.true(search.body.data.results.some((r) => r.rideId === rideId));
});

test.serial('POST /rides keeps optional fields and trims locations', async (t) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    json: validRide({
      route: {
        startLocation: '  Pylaia ',
        endLocation: ' AUTH Campus  ',
        distanceKm: '7.5',
        estimatedDuration: 20,
        waypoints: ['Ippokratio']
      },
      car: { model: 'Toyota Yaris', color: 'Red', plateNumber: 'NEX-1234' },
      availableSeats: '2',
      costPerPassenger: '1.5',
      womenOnly: true,
      smokingAllowed: 1,
      petsAllowed: true
    })
  });

  t.is(statusCode, 201);
  t.is(body.data.route.startLocation, 'Pylaia');
  t.is(body.data.route.endLocation, 'AUTH Campus');
  t.is(body.data.route.distanceKm, 7.5);
  t.is(body.data.route.estimatedDuration, 20);
  t.deepEqual(body.data.route.waypoints, ['Ippokratio']);
  t.is(body.data.car.model, 'Toyota Yaris');
  t.is(body.data.availableSeats, 2);
  t.is(body.data.costPerPassenger, 1.5);
  t.true(body.data.womenOnly);
  t.true(body.data.smokingAllowed);
  t.true(body.data.petsAllowed);
});

// Client-supplied rideId, driverId, and status must never override server values
test.serial('POST /rides ignores rideId, driverId and status sent by the client', async (t) => {
  const { body } = await t.context.got.post('api/v1/rides', {
    json: validRide({ rideId: 1, driverId: 99, status: 'COMPLETED' })
  });

  t.not(body.data.rideId, 1);
  t.is(body.data.driverId, 1);
  t.is(body.data.status, 'SCHEDULED');
});

test.serial('POST /rides uses the authenticated user as the driver', async (t) => {
  const { body } = await t.context.got.post('api/v1/rides', {
    json: validRide(),
    headers: { authorization: 'Bearer mock-auth-sso-token-2' }
  });
  t.is(body.data.driverId, 2);
});

// Invalid payloads (missing route/locations, past dates, invalid seats) return 400.
const invalidBodies = [
  ['an empty body', {}],
  ['no route', validRide({ route: undefined })],
  ['no endLocation', validRide({ route: { startLocation: 'Kalamaria' } })],
  ['a blank startLocation', validRide({ route: { startLocation: '   ', endLocation: 'AUTH' } })],
  ['no departureDateTime', validRide({ departureDateTime: undefined })],
  ['a past departureDateTime (S-1)', validRide({ departureDateTime: daysFromNow(-1) })],
  ['an invalid departureDateTime', validRide({ departureDateTime: 'tomorrow' })],
  ['no availableSeats', validRide({ availableSeats: undefined })],
  ['availableSeats = 0', validRide({ availableSeats: 0 })],
  ['non-integer availableSeats', validRide({ availableSeats: 2.5 })]
];

for (const [description, json] of invalidBodies) {
  test.serial(`POST /rides with ${description} returns 400`, async (t) => {
    const { statusCode, body } = await t.context.got.post('api/v1/rides', { json });

    t.is(statusCode, 400);
    t.false(body.success);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}

// Invalid Bearer token is rejected with 401 before ride creation.
test.serial('POST /rides with "Bearer invalid" returns 401', async (t) => {
  const { statusCode } = await t.context.got.post('api/v1/rides', {
    json: validRide(),
    headers: { authorization: 'Bearer invalid' }
  });
  t.is(statusCode, 401);
});
