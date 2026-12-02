/**
 * Integration & service tests for /users and /ratings endpoints (Task 4.4):
 * - Profile retrieval & update (/users/me)
 * - GDPR R-27 contact masking (/users/:userId)
 * - Favourite routes CRUD (/users/me/favourite-routes)
 * - Ratings creation & validation rules (POST /ratings) and pagination (GET /users/:userId/ratings)
 * - Notifications feed, filtering, pagination & event generation (GET /users/me/notifications)
 *
 * Tests use test.serial because several operations mutate the in-memory mock data.
 *
 * Mock data baseline (models/mockData.js):
 *   Users: 1 Georgios (driver 101, 103), 2 Maria (driver 102), 3 Nikos (accepted on 101, 103), 4 Elena (pending on 102)
 *   Rides: 101 (SCHEDULED, driver 1), 102 (SCHEDULED, driver 2), 103 (COMPLETED, driver 1)
 *   Ratings: 301 (reviewer 3 -> reviewed 1, ride 103, 5 stars)
 *   Notifications: 401 (user 3), 402 (user 2)
 *   FavouriteRoutes: 501 (user 3)
 *
 * @module tests/users
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';
import * as userService from '../services/userService.js';
import { ValidationError, NotFoundError } from '../middleware/errorHandler.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };
const AS_NIKOS = { 'x-user-id': '3' };
const AS_ELENA = { 'x-user-id': '4' };

// ---------------------------------------------------------------------------
// GET & PUT /api/v1/users/me
// ---------------------------------------------------------------------------

test.serial('GET /users/me returns the full profile of the authenticated user', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/users/me');

  t.is(statusCode, 200);
  t.true(body.success);
  t.is(body.data.userId, 1);
  t.is(body.data.email, 'gpapadop@ece.auth.gr');
  t.true(Array.isArray(body.data.roles));
});

test.serial('GET /users/me with Bearer invalid returns 401 UNAUTHORIZED', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/users/me', {
    headers: { authorization: 'Bearer invalid' }
  });

  t.is(statusCode, 401);
  t.false(body.success);
  t.is(body.error.code, 'UNAUTHORIZED');
});

test.serial('PUT /users/me updates editable fields and ignores protected fields', async (t) => {
  const { statusCode, body } = await t.context.got.put('api/v1/users/me', {
    headers: AS_ELENA,
    json: {
      phone: '+306999999999',
      userId: 999,
      roles: ['admin'],
      isVerified: false,
      averageRating: 1.0
    }
  });

  t.is(statusCode, 200);
  t.true(body.success);
  t.is(body.data.phone, '+306999999999');
  t.is(body.data.userId, 4);
  t.deepEqual(body.data.roles, ['passenger']);
  t.true(body.data.isVerified);
  t.is(body.data.averageRating, 5.0);
});

test.serial('PUT /users/me rejects a non-string phone with 400 VALIDATION_ERROR', async (t) => {
  const { statusCode, body } = await t.context.got.put('api/v1/users/me', {
    headers: AS_ELENA,
    json: { phone: 6934445566 }
  });

  t.is(statusCode, 400);
  t.false(body.success);
  t.is(body.error.code, 'VALIDATION_ERROR');
});

// ---------------------------------------------------------------------------
// GDPR R-27 Compliance: GET /api/v1/users/:userId
// ---------------------------------------------------------------------------

test.serial('GDPR R-27: public profile hides phone & email when users do not share an accepted booking', async (t) => {
  // User 1 (Georgios) has no accepted booking with User 4 (Elena)
  const { statusCode, body } = await t.context.got('api/v1/users/4');

  t.is(statusCode, 200);
  t.true(body.success);
  t.is(body.data.userId, 4);
  t.is(body.data.fullName, 'Elena Dimitriou');
  t.false(body.data.contactRevealed);
  t.is(body.data.phone, null);
  t.is(body.data.email, null);
});

test.serial('GDPR R-27: pending join request does NOT reveal driver contact details', async (t) => {
  // User 4 (Elena) only has a PENDING request on User 2 (Maria)'s ride 102
  const { statusCode, body } = await t.context.got('api/v1/users/2', { headers: AS_ELENA });

  t.is(statusCode, 200);
  t.false(body.data.contactRevealed);
  t.is(body.data.phone, null);
  t.is(body.data.email, null);
});

test.serial('GDPR R-27: accepted passenger can view driver contact details', async (t) => {
  // User 3 (Nikos) has ACCEPTED joinRequest 201 on User 1 (Georgios)'s ride 101
  const { statusCode, body } = await t.context.got('api/v1/users/1', { headers: AS_NIKOS });

  t.is(statusCode, 200);
  t.true(body.data.contactRevealed);
  t.is(body.data.phone, '+306971112233');
  t.is(body.data.email, 'gpapadop@ece.auth.gr');
});

test.serial('GDPR R-27: driver can view accepted passenger contact details', async (t) => {
  // User 1 (Georgios) is driver of ride 101 where User 3 (Nikos) is ACCEPTED
  const { statusCode, body } = await t.context.got('api/v1/users/3');

  t.is(statusCode, 200);
  t.true(body.data.contactRevealed);
  t.is(body.data.phone, '+306943334455');
  t.is(body.data.email, 'nkarag@math.auth.gr');
});

test.serial('GDPR R-27: user viewing their own public profile sees contact details', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/users/1');

  t.is(statusCode, 200);
  t.true(body.data.contactRevealed);
  t.is(body.data.phone, '+306971112233');
});

test.serial('GET /users/:userId returns 404 NOT_FOUND for unknown user', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/users/999');

  t.is(statusCode, 404);
  t.is(body.error.code, 'NOT_FOUND');
});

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

  // Another user cannot delete Maria's route (403)
  const forbidden = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_NIKOS
  });
  t.is(forbidden.statusCode, 403);
  t.is(forbidden.body.error.code, 'FORBIDDEN');

  // Owner deletes it (204)
  const deleted = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_MARIA,
    responseType: 'text'
  });
  t.is(deleted.statusCode, 204);

  // Deleting again returns 404
  const notFound = await t.context.got.delete(`api/v1/users/me/favourite-routes/${routeId}`, {
    headers: AS_MARIA
  });
  t.is(notFound.statusCode, 404);
});

// ---------------------------------------------------------------------------
// Ratings Rules (POST /api/v1/ratings) & Pagination (GET /api/v1/users/:userId/ratings)
// ---------------------------------------------------------------------------

for (const [desc, payload] of [
  ['stars = 0', { reviewedId: 1, rideId: 103, stars: 0 }],
  ['stars = 6', { reviewedId: 1, rideId: 103, stars: 6 }],
  ['non-integer stars = 4.5', { reviewedId: 1, rideId: 103, stars: 4.5 }],
  ['non-numeric stars', { reviewedId: 1, rideId: 103, stars: 'five' }],
  ['missing reviewedId', { rideId: 103, stars: 5 }],
  ['missing rideId', { reviewedId: 1, stars: 5 }]
]) {
  test.serial(`POST /ratings rejects ${desc} with 400 VALIDATION_ERROR`, async (t) => {
    const { statusCode, body } = await t.context.got.post('api/v1/ratings', {
      headers: AS_NIKOS,
      json: payload
    });

    t.is(statusCode, 400);
    t.false(body.success);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}

test.serial('POST /ratings rejects banned words in comment with 422 UNPROCESSABLE_ENTITY (S-3)', async (t) => {
  const { statusCode, body } = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: {
      reviewedId: 1,
      rideId: 103,
      stars: 1,
      comment: 'This driver is a total SCAM and spam!'
    }
  });

  t.is(statusCode, 422);
  t.false(body.success);
  t.is(body.error.code, 'UNPROCESSABLE_ENTITY');
});

test.serial('POST /ratings rejects rating a non-completed or unknown ride (403 FORBIDDEN)', async (t) => {
  // Ride 101 is SCHEDULED
  const scheduled = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: { reviewedId: 1, rideId: 101, stars: 5 }
  });
  t.is(scheduled.statusCode, 403);
  t.is(scheduled.body.error.code, 'FORBIDDEN');

  // Ride 9999 does not exist
  const missing = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: { reviewedId: 1, rideId: 9999, stars: 5 }
  });
  t.is(missing.statusCode, 403);
});

test.serial('POST /ratings rejects self-rating and non-participants (403 FORBIDDEN)', async (t) => {
  // Self-rating on completed ride 103
  const selfRate = await t.context.got.post('api/v1/ratings', {
    json: { reviewedId: 1, rideId: 103, stars: 5 }
  });
  t.is(selfRate.statusCode, 403);
  t.is(selfRate.body.error.code, 'FORBIDDEN');

  // Maria (user 2) did not participate in ride 103
  const outsider = await t.context.got.post('api/v1/ratings', {
    headers: AS_MARIA,
    json: { reviewedId: 1, rideId: 103, stars: 5 }
  });
  t.is(outsider.statusCode, 403);

  // Nikos (user 3) cannot rate Elena (user 4) who did not participate in ride 103
  const nonParticipantTarget = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: { reviewedId: 4, rideId: 103, stars: 5 }
  });
  t.is(nonParticipantTarget.statusCode, 403);
});

test.serial('POST /ratings creates valid rating and updates target averageRating', async (t) => {
  // User 1 starts with rating 301 (5 stars). Adding 3 stars => avg = (5 + 3) / 2 = 4.0
  const { statusCode, body } = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: { reviewedId: 1, rideId: 103, stars: 3, comment: '  Good ride!  ' }
  });

  t.is(statusCode, 201);
  t.true(body.success);
  t.is(body.data.reviewerId, 3);
  t.is(body.data.reviewedId, 1);
  t.is(body.data.stars, 3);
  t.is(body.data.comment, 'Good ride!');

  // Driver 1 can also rate passenger 3 on ride 103
  const driverRatesPassenger = await t.context.got.post('api/v1/ratings', {
    json: { reviewedId: 3, rideId: 103, stars: 4 }
  });
  t.is(driverRatesPassenger.statusCode, 201);
  t.is(driverRatesPassenger.body.data.comment, '');

  // Check updated averageRating via GET /users/:userId/ratings
  const ratingsRes = await t.context.got('api/v1/users/1/ratings');
  t.is(ratingsRes.statusCode, 200);
  t.is(ratingsRes.body.data.averageRating, 4);
  t.is(ratingsRes.body.data.total, 2);
});

test.serial('GET /users/:userId/ratings returns accurate paginated slices', async (t) => {
  // Add a 3rd rating for user 1 so we have 3 total items to paginate
  const third = await t.context.got.post('api/v1/ratings', {
    headers: AS_NIKOS,
    json: { reviewedId: 1, rideId: 103, stars: 4, comment: 'Third rating' }
  });
  t.is(third.statusCode, 201);

  const page1 = await t.context.got('api/v1/users/1/ratings', {
    searchParams: { page: 1, pageSize: 2 }
  });
  t.is(page1.statusCode, 200);
  t.is(page1.body.data.page, 1);
  t.is(page1.body.data.pageSize, 2);
  t.is(page1.body.data.total, 3);
  t.is(page1.body.data.items.length, 2);

  const page2 = await t.context.got('api/v1/users/1/ratings', {
    searchParams: { page: 2, pageSize: 2 }
  });
  t.is(page2.statusCode, 200);
  t.is(page2.body.data.page, 2);
  t.is(page2.body.data.items.length, 1);
  t.not(page1.body.data.items[0].ratingId, page2.body.data.items[0].ratingId);
});

test.serial('GET /users/:userId/ratings returns 400 on invalid pagination and 404 for unknown user', async (t) => {
  const badPage = await t.context.got('api/v1/users/1/ratings', { searchParams: { page: 0 } });
  t.is(badPage.statusCode, 400);
  t.is(badPage.body.error.code, 'VALIDATION_ERROR');

  const badPageSize = await t.context.got('api/v1/users/1/ratings', { searchParams: { pageSize: 101 } });
  t.is(badPageSize.statusCode, 400);

  const unknown = await t.context.got('api/v1/users/999/ratings');
  t.is(unknown.statusCode, 404);
  t.is(unknown.body.error.code, 'NOT_FOUND');
});

// ---------------------------------------------------------------------------
// Notifications: GET /api/v1/users/me/notifications & event generation
// ---------------------------------------------------------------------------

test.serial('GET /users/me/notifications returns paginated notifications, unreadCount and unreadOnly filter', async (t) => {
  // User 2 (Maria) has mock notification 402 (isRead: false)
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

  // Elena (user 4) submits a join request to Georgios (user 1)'s ride 101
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

// ---------------------------------------------------------------------------
// Direct userService edge cases (unreachable through auth middleware)
// ---------------------------------------------------------------------------

test.serial('userService throws NotFoundError / ValidationError on invalid internal inputs', async (t) => {
  await t.throwsAsync(userService.getMyProfile(999), { instanceOf: NotFoundError });
  await t.throwsAsync(userService.updateMyProfile(999, { phone: '+306900000000' }), {
    instanceOf: NotFoundError
  });
  await t.throwsAsync(userService.updateMyProfile(1, null), { instanceOf: ValidationError });
});
