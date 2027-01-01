/**
 * Integration tests for ride join-request submission and listing endpoints (Task 4.5):
 * - POST /api/v1/rides/:rideId/join-requests
 * - GET /api/v1/rides/:rideId/join-requests
 *
 * Decision (PUT) and cancellation (DELETE) tests live in bookings-decisions.test.js.
 *
 * @module tests/bookings
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };
const AS_NIKOS = { 'x-user-id': '3' };
const AS_ELENA = { 'x-user-id': '4' };

/** Returns an ISO date-time `days` days from now. */
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/** Creates a scheduled ride as Georgios (user 1) and returns its rideId. */
const createRide = async (t, availableSeats = 2) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    json: {
      route: { startLocation: 'Kalamaria', endLocation: 'AUTH Campus' },
      departureDateTime: daysFromNow(3),
      availableSeats
    }
  });
  t.is(statusCode, 201);
  return body.data.rideId;
};

/** Sends a POST join-request call for the given ride. */
const postJoin = (t, rideId, headers = {}, json = {}) =>
  t.context.got.post(`api/v1/rides/${rideId}/join-requests`, { headers, json });

// ---------------------------------------------------------------------------
// POST /api/v1/rides/:rideId/join-requests
// ---------------------------------------------------------------------------

test.serial('POST /rides/:rideId/join-requests creates a PENDING request with defaults and notifies driver', async (t) => {
  const rideId = await createRide(t, 2);
  const { statusCode, body } = await postJoin(t, rideId, AS_NIKOS);

  t.is(statusCode, 201);
  t.true(body.success);
  t.is(body.data.rideId, rideId);
  t.is(body.data.passengerId, 3);
  t.is(body.data.pickupWaypointIndex, 0);
  t.is(body.data.requestStatus, 'PENDING');
  t.truthy(body.data.message);

  // Driver (user 1) received a BOOKING_REQUESTED notification
  const notifs = await t.context.got('api/v1/users/me/notifications');
  t.true(notifs.body.data.items.some((n) => n.type === 'BOOKING_REQUESTED' && n.message.includes(`#${rideId}`)));
});

test.serial('POST /rides/:rideId/join-requests preserves custom pickupWaypointIndex and message', async (t) => {
  const rideId = await createRide(t, 2);
  const { statusCode, body } = await postJoin(t, rideId, AS_ELENA, {
    pickupWaypointIndex: 1,
    message: '  Waiting at Sintrivani!  '
  });

  t.is(statusCode, 201);
  t.is(body.data.pickupWaypointIndex, 1);
  t.is(body.data.message, 'Waiting at Sintrivani!');
});

test.serial('POST /rides/:rideId/join-requests rejects unknown ride (404), driver self-join (403) and duplicate PENDING (409)', async (t) => {
  const notFound = await postJoin(t, 9999, AS_NIKOS);
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');

  const rideId = await createRide(t, 2);

  const selfJoin = await postJoin(t, rideId);
  t.is(selfJoin.statusCode, 403);
  t.is(selfJoin.body.error.code, 'FORBIDDEN');

  const first = await postJoin(t, rideId, AS_NIKOS);
  t.is(first.statusCode, 201);

  const duplicate = await postJoin(t, rideId, AS_NIKOS);
  t.is(duplicate.statusCode, 409);
  t.is(duplicate.body.error.code, 'CONFLICT');
});

// ---------------------------------------------------------------------------
// GET /api/v1/rides/:rideId/join-requests
// ---------------------------------------------------------------------------

test.serial('GET /rides/:rideId/join-requests returns requests only to the ride driver', async (t) => {
  const ok = await t.context.got('api/v1/rides/102/join-requests', { headers: AS_MARIA });
  t.is(ok.statusCode, 200);
  t.true(ok.body.success);
  t.true(ok.body.data.some((r) => r.requestId === 202));

  const forbidden = await t.context.got('api/v1/rides/102/join-requests');
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  const notFound = await t.context.got('api/v1/rides/9999/join-requests');
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');
});
