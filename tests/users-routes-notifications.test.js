/**
 * Integration tests for authenticated user favourite routes and notifications (Task 4.4):
 * - GET / POST / DELETE /api/v1/users/me/favourite-routes
 * - GET /api/v1/users/me/notifications (filtering, pagination, and event generation)
 *
 * @module tests/users-routes-notifications
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };
const AS_NIKOS = { 'x-user-id': '3' };
const AS_ELENA = { 'x-user-id': '4' };

// ---------------------------------------------------------------------------
// Favourite Routes: GET / POST / DELETE /api/v1/users/me/favourite-routes
// ---------------------------------------------------------------------------

test.serial('GET /users/me/favourite-routes returns only the authenticated user routes', async (t) => {
  const nikosRes = await t.context.got('api/v1/users/me/favourite-routes', { headers: AS_NIKOS });
  t.is(nikosRes.statusCode, 200);
  t.true(nikosRes.body.data.some((r) => r.favouriteRouteId === 501));

  const mariaRes = await t.context.got('api/v1/users/me/favourite-routes', { headers: AS_MARIA });
  t.is(mariaRes.statusCode, 200);
  t.deepEqual(mariaRes.body.data, []);
});

test.serial('POST /users/me/favourite-routes creates a route with trimmed fields and default label', async (t) => {
  const { statusCode, body } = await t.context.got.post('api/v1/users/me/favourite-routes', {
    headers: AS_MARIA,
    json: { origin: '  Thermi  ', destination: ' AUTH Campus ' }
  });

  t.is(statusCode, 201);
  t.true(body.success);
  t.is(body.data.userId, 2);
  t.is(body.data.origin, 'Thermi');
  t.is(body.data.destination, 'AUTH Campus');
  t.is(body.data.label, '  Thermi   ->  AUTH Campus ');
});

test.serial('POST /users/me/favourite-routes keeps custom label and rejects missing origin/destination', async (t) => {
  const ok = await t.context.got.post('api/v1/users/me/favourite-routes', {
    headers: AS_MARIA,
    json: { origin: 'Toumba', destination: 'AUTH', label: ' Morning Commute ' }
  });
  t.is(ok.statusCode, 201);
  t.is(ok.body.data.label, 'Morning Commute');

  const bad = await t.context.got.post('api/v1/users/me/favourite-routes', {
    headers: AS_MARIA,
    json: { origin: '   ', destination: 'AUTH' }
  });
  t.is(bad.statusCode, 400);
  t.is(bad.body.error.code, 'VALIDATION_ERROR');
});

test.serial('DELETE /users/me/favourite-routes/:id enforces ownership and deletes route', async (t) => {
  const created = await t.context.got.post('api/v1/users/me/favourite-routes', {
    headers: AS_MARIA,
    json: { origin: 'Pylaia', destination: 'AUTH' }
  });
  const routeId = created.body.data.favouriteRouteId;

  const forbidden = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_NIKOS
  });
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  const deleted = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_MARIA,
    responseType: 'text'
  });
  t.is(deleted.statusCode, 204);

  const notFound = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_MARIA
  });
  t.is(notFound.statusCode, 404);
});

// ---------------------------------------------------------------------------
// Notifications: GET /api/v1/users/me/notifications & event generation
// ---------------------------------------------------------------------------

test.serial('GET /users/me/notifications returns paginated notifications, unreadCount and unreadOnly filter', async (t) => {
  const mariaNotifs = await t.context.got('api/v1/users/me/notifications', {
    headers: AS_MARIA,
    searchParams: { unreadOnly: 'true', page: 1, pageSize: 10 }
  });

  t.is(mariaNotifs.statusCode, 200);
  t.true(mariaNotifs.body.success);
  t.is(mariaNotifs.body.data.unreadCount, 1);
  t.is(mariaNotifs.body.data.total, 1);
  t.is(mariaNotifs.body.data.items[0].notificationId, 402);
});

test.serial('Notifications are generated when a join request is submitted and sorted newest first', async (t) => {
  const before = await t.context.got('api/v1/users/me/notifications');
  const initialTotal = before.body.data.total;

  const joinRes = await t.context.got.post('api/v1/rides/101/join-requests', {
    headers: AS_ELENA,
    json: { pickupWaypointIndex: 0, message: 'Pick me up at Kamara!' }
  });
  t.is(joinRes.statusCode, 201);

  const after = await t.context.got('api/v1/users/me/notifications', {
    searchParams: { page: 1, pageSize: 1 }
  });
  t.is(after.statusCode, 200);
  t.is(after.body.data.total, initialTotal + 1);
  t.is(after.body.data.unreadCount, initialTotal + 1);
  t.is(after.body.data.items.length, 1);
  t.is(after.body.data.items[0].type, 'BOOKING_REQUESTED');
  t.regex(after.body.data.items[0].message, /Elena Dimitriou/);
});
