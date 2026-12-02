/**
 * Integration & service tests for Join Requests / Bookings endpoints (Task 4.5):
 * - POST /api/v1/rides/:rideId/join-requests
 * - GET /api/v1/rides/:rideId/join-requests
 * - PUT /api/v1/join-requests/:requestId (ACCEPT / REJECT & compatibility status)
 * - DELETE /api/v1/join-requests/:requestId
 *
 * Tests run serially (test.serial) and create fresh rides where needed so
 * seat counts and request statuses remain isolated and deterministic.
 *
 * Mock users:
 *   1 = Georgios (default)
 *   2 = Maria
 *   3 = Nikos
 *   4 = Elena
 *
 * @module tests/bookings
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';
import * as bookingService from '../services/bookingService.js';
import { joinRequests } from '../models/mockData.js';
import { NotFoundError } from '../middleware/errorHandler.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };
const AS_NIKOS = { 'x-user-id': '3' };
const AS_ELENA = { 'x-user-id': '4' };

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/** Helper: creates a scheduled ride as the given user (default: Georgios, user 1). */
const createRide = async (t, { availableSeats = 2, headers = {} } = {}) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    headers,
    json: {
      route: { startLocation: 'Kalamaria', endLocation: 'AUTH Campus' },
      departureDateTime: daysFromNow(3),
      availableSeats
    }
  });
  t.is(statusCode, 201);
  return body.data.rideId;
};

// ---------------------------------------------------------------------------
// POST /api/v1/rides/:rideId/join-requests
// ---------------------------------------------------------------------------

test.serial('POST /rides/:rideId/join-requests creates a PENDING request with defaults and notifies driver', async (t) => {
  const rideId = await createRide(t, { availableSeats: 2 });

  const { statusCode, body } = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });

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
  const rideId = await createRide(t, { availableSeats: 2 });

  const { statusCode, body } = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_ELENA,
    json: { pickupWaypointIndex: 1, message: '  Waiting at Sintrivani!  ' }
  });

  t.is(statusCode, 201);
  t.is(body.data.pickupWaypointIndex, 1);
  t.is(body.data.message, 'Waiting at Sintrivani!');
});

test.serial('POST /rides/:rideId/join-requests rejects unknown ride (404), driver self-join (403) and duplicate PENDING (409)', async (t) => {
  const notFound = await t.context.got.post('api/v1/rides/9999/join-requests', {
    headers: AS_NIKOS,
    json: {}
  });
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');

  const rideId = await createRide(t, { availableSeats: 2 });

  // Driver (user 1) cannot join their own ride
  const selfJoin = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, { json: {} });
  t.is(selfJoin.statusCode, 403);
  t.is(selfJoin.body.error.code, 'FORBIDDEN');

  // First request succeeds, second pending request from same passenger conflicts (409)
  const first = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  t.is(first.statusCode, 201);

  const duplicate = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  t.is(duplicate.statusCode, 409);
  t.is(duplicate.body.error.code, 'CONFLICT');
});

// ---------------------------------------------------------------------------
// GET /api/v1/rides/:rideId/join-requests
// ---------------------------------------------------------------------------

test.serial('GET /rides/:rideId/join-requests returns requests only to the ride driver', async (t) => {
  // Ride 102 is owned by Maria (user 2) and has mock request 202
  const ok = await t.context.got('api/v1/rides/102/join-requests', { headers: AS_MARIA });
  t.is(ok.statusCode, 200);
  t.true(ok.body.success);
  t.true(ok.body.data.some((r) => r.requestId === 202));

  // Another user (Georgios, user 1) is forbidden (403)
  const forbidden = await t.context.got('api/v1/rides/102/join-requests');
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  // Unknown ride returns 404
  const notFound = await t.context.got('api/v1/rides/9999/join-requests');
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// PUT /api/v1/join-requests/:requestId (ACCEPT / REJECT & Authorization)
// ---------------------------------------------------------------------------

test.serial('PUT /join-requests/:requestId ACCEPT updates status, decrements seats and notifies passenger', async (t) => {
  const rideId = await createRide(t, { availableSeats: 2 });

  const joinRes = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  const requestId = joinRes.body.data.requestId;

  // Driver (user 1) accepts the request using Swagger { decision: "ACCEPT" }
  const decideRes = await t.context.got.put(`api/v1/join-requests/${requestId}`, {
    json: { decision: 'ACCEPT' }
  });
  t.is(decideRes.statusCode, 200);
  t.true(decideRes.body.success);
  t.is(decideRes.body.data.requestStatus, 'ACCEPTED');

  // Ride availableSeats decremented from 2 to 1
  const rideAfter = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(rideAfter.body.data.availableSeats, 1);

  // Passenger (Nikos) received BOOKING_CONFIRMED notification
  const nikosNotifs = await t.context.got('api/v1/users/me/notifications', { headers: AS_NIKOS });
  t.true(
    nikosNotifs.body.data.items.some(
      (n) => n.type === 'BOOKING_CONFIRMED' && n.message.includes(`#${rideId}`)
    )
  );
});

test.serial('PUT /join-requests/:requestId REJECT updates status, keeps seats unchanged and notifies passenger', async (t) => {
  const rideId = await createRide(t, { availableSeats: 2 });

  const joinRes = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_ELENA,
    json: {}
  });
  const requestId = joinRes.body.data.requestId;

  const decideRes = await t.context.got.put(`api/v1/join-requests/${requestId}`, {
    json: { decision: 'REJECT' }
  });
  t.is(decideRes.statusCode, 200);
  t.is(decideRes.body.data.requestStatus, 'REJECTED');

  // Seats stay at 2
  const rideAfter = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(rideAfter.body.data.availableSeats, 2);

  // Elena received BOOKING_REJECTED notification
  const elenaNotifs = await t.context.got('api/v1/users/me/notifications', { headers: AS_ELENA });
  t.true(
    elenaNotifs.body.data.items.some(
      (n) => n.type === 'BOOKING_REJECTED' && n.message.includes(`#${rideId}`)
    )
  );
});

test.serial('PUT /join-requests/:requestId blocks unauthorized users (403 FORBIDDEN)', async (t) => {
  const rideId = await createRide(t, { availableSeats: 2 }); // Driver is user 1 (Georgios)

  const joinRes = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  const requestId = joinRes.body.data.requestId;

  // Maria (user 2, not the driver) attempts to ACCEPT -> 403 FORBIDDEN
  const mariaAttempt = await t.context.got.put(`api/v1/join-requests/${requestId}`, {
    headers: AS_MARIA,
    json: { decision: 'ACCEPT' }
  });
  t.is(mariaAttempt.statusCode, 403);
  t.false(mariaAttempt.body.success);
  t.is(mariaAttempt.body.error.code, 'FORBIDDEN');

  // Passenger himself (Nikos, user 3) attempts to ACCEPT -> 403 FORBIDDEN
  const passengerAttempt = await t.context.got.put(`api/v1/join-requests/${requestId}`, {
    headers: AS_NIKOS,
    json: { decision: 'ACCEPT' }
  });
  t.is(passengerAttempt.statusCode, 403);
  t.is(passengerAttempt.body.error.code, 'FORBIDDEN');
});

test.serial('PUT /join-requests/:requestId enforces capacity (409), invalid decision (400), missing request (404) & status alias', async (t) => {
  const rideId = await createRide(t, { availableSeats: 1 });

  const req1 = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  const req2 = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_ELENA,
    json: {}
  });

  // Invalid decision -> 400 VALIDATION_ERROR
  const invalidDecision = await t.context.got.put(`api/v1/join-requests/${req1.body.data.requestId}`, {
    json: { decision: 'MAYBE' }
  });
  t.is(invalidDecision.statusCode, 400);
  t.is(invalidDecision.body.error.code, 'VALIDATION_ERROR');

  // Empty body -> 400 VALIDATION_ERROR
  const emptyDecision = await t.context.got.put(`api/v1/join-requests/${req1.body.data.requestId}`, {
    json: {}
  });
  t.is(emptyDecision.statusCode, 400);

  // Accept req1 using legacy `status` field compatibility -> seats drop from 1 to 0
  const accept1 = await t.context.got.put(`api/v1/join-requests/${req1.body.data.requestId}`, {
    json: { status: 'ACCEPTED' }
  });
  t.is(accept1.statusCode, 200);
  t.is(accept1.body.data.requestStatus, 'ACCEPTED');

  // Accepting req2 when 0 seats remain -> 409 CONFLICT
  const accept2 = await t.context.got.put(`api/v1/join-requests/${req2.body.data.requestId}`, {
    json: { decision: 'ACCEPT' }
  });
  t.is(accept2.statusCode, 409);
  t.is(accept2.body.error.code, 'CONFLICT');

  // Attempting to create a new join request on the now-full ride -> 409 CONFLICT
  const joinFull = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_MARIA,
    json: {}
  });
  t.is(joinFull.statusCode, 409);
  t.is(joinFull.body.error.code, 'CONFLICT');

  // Non-existent requestId -> 404 NOT_FOUND
  const missing = await t.context.got.put('api/v1/join-requests/9999', {
    json: { decision: 'ACCEPT' }
  });
  t.is(missing.statusCode, 404);
  t.is(missing.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// DELETE /api/v1/join-requests/:requestId
// ---------------------------------------------------------------------------

test.serial('DELETE /join-requests/:requestId allows only the requesting passenger to cancel (204) and blocks others (403)', async (t) => {
  const rideId = await createRide(t, { availableSeats: 2 });

  const joinRes = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, {
    headers: AS_NIKOS,
    json: {}
  });
  const requestId = joinRes.body.data.requestId;

  // Driver (user 1) or another user (Maria) cannot cancel Nikos's request -> 403
  const forbidden = await t.context.got.delete(`api/v1/join-requests/${requestId}`, {
    headers: AS_MARIA
  });
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  // Nikos cancels his own request -> 204 NO_CONTENT
  const canceled = await t.context.got.delete(`api/v1/join-requests/${requestId}`, {
    headers: AS_NIKOS,
    responseType: 'text'
  });
  t.is(canceled.statusCode, 204);

  // Deleting again -> 404 NOT_FOUND
  const notFound = await t.context.got.delete(`api/v1/join-requests/${requestId}`, {
    headers: AS_NIKOS
  });
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// Direct bookingService edge case (orphaned joinRequest whose ride was deleted)
// ---------------------------------------------------------------------------

test.serial('bookingService.decideJoinRequest throws NotFoundError when the referenced ride no longer exists', async (t) => {
  const orphanId = 9876;
  joinRequests.push({
    requestId: orphanId,
    rideId: 999999,
    passengerId: 3,
    pickupWaypointIndex: 0,
    message: 'Orphan',
    requestStatus: 'PENDING',
    requestTimestamp: new Date().toISOString()
  });

  await t.throwsAsync(bookingService.decideJoinRequest(orphanId, 1, 'ACCEPTED'), {
    instanceOf: NotFoundError
  });

  const idx = joinRequests.findIndex((r) => r.requestId === orphanId);
  if (idx !== -1) joinRequests.splice(idx, 1);
});
