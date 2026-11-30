/**
 * Integration tests for the /rides write endpoints (Task 4.2):
 * POST /rides, PUT /rides/:rideId, DELETE /rides/:rideId.
 *
 * All tests are serial because they change the in-memory data. Each test
 * creates the rides it needs, so the tests do not depend on each other.
 *
 * Mock users: 1 = Georgios (default when no header is sent), 2 = Maria.
 *
 * @module tests/rides-write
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
  // Defaults
  t.is(body.data.route.distanceKm, 5);
  t.is(body.data.route.estimatedDuration, 15);
  t.deepEqual(body.data.route.waypoints, []);
  t.false(body.data.womenOnly);
  t.false(body.data.smokingAllowed);
  t.false(body.data.petsAllowed);
});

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

test.serial('POST /rides with "Bearer invalid" returns 401', async (t) => {
  const { statusCode } = await t.context.got.post('api/v1/rides', {
    json: validRide(),
    headers: { authorization: 'Bearer invalid' }
  });
  t.is(statusCode, 401);
});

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
  t.is(body.data.route.distanceKm, 5); // kept from the original route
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
