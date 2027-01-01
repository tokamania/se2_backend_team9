/**
 * Integration & service tests for join-request decisions and cancellations (Task 4.5):
 * - PUT /api/v1/join-requests/:requestId (ACCEPT, REJECT, authorization & capacity rules)
 * - DELETE /api/v1/join-requests/:requestId
 * - bookingService.decideJoinRequest orphaned ride edge case
 *
 * @module tests/bookings-decisions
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

/** Returns an ISO date-time `days` days from now. */
const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

/** Creates a scheduled ride owned by Georgios (user 1) and returns its rideId. */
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

/** Submits a join request for `headers` passenger and returns its requestId. */
const submitJoinRequest = async (t, rideId, headers = AS_NIKOS) => {
  const res = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, { headers, json: {} });
  return res.body.data.requestId;
};

/** Sends a PUT decision payload for a join request. */
const putDecision = (t, requestId, json, headers = {}) =>
  t.context.got.put(`api/v1/join-requests/${requestId}`, { headers, json });

/** Checks whether the given user received a notification of `type` referencing `rideId`. */
const hasRideNotification = async (t, headers, type, rideId) => {
  const res = await t.context.got('api/v1/users/me/notifications', { headers });
  return res.body.data.items.some((n) => n.type === type && n.message.includes(`#${rideId}`));
};

// ---------------------------------------------------------------------------
// PUT /api/v1/join-requests/:requestId (ACCEPT / REJECT & Authorization)
// ---------------------------------------------------------------------------

test.serial('PUT /join-requests/:requestId ACCEPT updates status, decrements seats and notifies passenger', async (t) => {
  const rideId = await createRide(t, 2);
  const requestId = await submitJoinRequest(t, rideId, AS_NIKOS);

  const decideRes = await putDecision(t, requestId, { decision: 'ACCEPT' });
  t.is(decideRes.statusCode, 200);
  t.true(decideRes.body.success);
  t.is(decideRes.body.data.requestStatus, 'ACCEPTED');

  const rideAfter = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(rideAfter.body.data.availableSeats, 1);
  t.true(await hasRideNotification(t, AS_NIKOS, 'BOOKING_CONFIRMED', rideId));
});

test.serial('PUT /join-requests/:requestId REJECT updates status, keeps seats unchanged and notifies passenger', async (t) => {
  const rideId = await createRide(t, 2);
  const requestId = await submitJoinRequest(t, rideId, AS_ELENA);

  const decideRes = await putDecision(t, requestId, { decision: 'REJECT' });
  t.is(decideRes.statusCode, 200);
  t.is(decideRes.body.data.requestStatus, 'REJECTED');

  const rideAfter = await t.context.got(`api/v1/rides/${rideId}`);
  t.is(rideAfter.body.data.availableSeats, 2);
  t.true(await hasRideNotification(t, AS_ELENA, 'BOOKING_REJECTED', rideId));
});

test.serial('PUT /join-requests/:requestId blocks unauthorized users (403 FORBIDDEN)', async (t) => {
  const rideId = await createRide(t, 2);
  const requestId = await submitJoinRequest(t, rideId, AS_NIKOS);

  const mariaAttempt = await putDecision(t, requestId, { decision: 'ACCEPT' }, AS_MARIA);
  t.is(mariaAttempt.statusCode, 403);
  t.false(mariaAttempt.body.success);
  t.is(mariaAttempt.body.error.code, 'FORBIDDEN');

  const passengerAttempt = await putDecision(t, requestId, { decision: 'ACCEPT' }, AS_NIKOS);
  t.is(passengerAttempt.statusCode, 403);
  t.is(passengerAttempt.body.error.code, 'FORBIDDEN');
});

test.serial('PUT /join-requests/:requestId enforces capacity (409), invalid decision (400), missing request (404) & status alias', async (t) => {
  const rideId = await createRide(t, 1);
  const req1Id = await submitJoinRequest(t, rideId, AS_NIKOS);
  const req2Id = await submitJoinRequest(t, rideId, AS_ELENA);

  const invalidDecision = await putDecision(t, req1Id, { decision: 'MAYBE' });
  t.is(invalidDecision.statusCode, 400);
  t.is(invalidDecision.body.error.code, 'VALIDATION_ERROR');

  const emptyDecision = await putDecision(t, req1Id, {});
  t.is(emptyDecision.statusCode, 400);

  const accept1 = await putDecision(t, req1Id, { status: 'ACCEPTED' });
  t.is(accept1.statusCode, 200);
  t.is(accept1.body.data.requestStatus, 'ACCEPTED');

  const accept2 = await putDecision(t, req2Id, { decision: 'ACCEPT' });
  t.is(accept2.statusCode, 409);
  t.is(accept2.body.error.code, 'CONFLICT');

  const joinFull = await t.context.got.post(`api/v1/rides/${rideId}/join-requests`, { headers: AS_MARIA, json: {} });
  t.is(joinFull.statusCode, 409);
  t.is(joinFull.body.error.code, 'CONFLICT');

  const missing = await putDecision(t, 9999, { decision: 'ACCEPT' });
  t.is(missing.statusCode, 404);
  t.is(missing.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// DELETE /api/v1/join-requests/:requestId & Orphaned Ride Edge Case
// ---------------------------------------------------------------------------

test.serial('DELETE /join-requests/:requestId allows only the requesting passenger to cancel (204) and blocks others (403)', async (t) => {
  const rideId = await createRide(t, 2);
  const requestId = await submitJoinRequest(t, rideId, AS_NIKOS);

  const forbidden = await t.context.got.delete(`api/v1/join-requests/${requestId}`, { headers: AS_MARIA });
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  const canceled = await t.context.got.delete(`api/v1/join-requests/${requestId}`, {
    headers: AS_NIKOS,
    responseType: 'text'
  });
  t.is(canceled.statusCode, 204);

  const notFound = await t.context.got.delete(`api/v1/join-requests/${requestId}`, { headers: AS_NIKOS });
  t.is(notFound.statusCode, 404);
  t.is(notFound.body.error.code, 'NOT_FOUND');
});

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
