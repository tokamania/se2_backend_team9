/**
 * Integration tests for participant ratings creation and pagination (Task 4.4):
 * - POST /api/v1/ratings (star validation, S-3 banned words, ride completion & participation rules)
 * - GET /api/v1/users/:userId/ratings (average recalculation & paginated slices)
 *
 * @module tests/ratings
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

const AS_MARIA = { 'x-user-id': '2' };
const AS_NIKOS = { 'x-user-id': '3' };

/** Sends a POST /api/v1/ratings request with the given payload and optional user headers. */
const postRating = (t, json, headers = {}) =>
  t.context.got.post('api/v1/ratings', { headers, json });

/** Fetches paginated ratings for `userId` with optional query parameters. */
const getUserRatings = (t, userId, searchParams = {}) =>
  t.context.got(`api/v1/users/${userId}/ratings`, { searchParams });

// ---------------------------------------------------------------------------
// Ratings Rules (POST /api/v1/ratings) & Pagination (GET /api/v1/users/:userId/ratings)
// ---------------------------------------------------------------------------

// Invalid star values (outside 1..5 or non-integer) and missing required IDs return 400.
for (const [desc, payload] of [
  ['stars = 0', { reviewedId: 1, rideId: 103, stars: 0 }],
  ['stars = 6', { reviewedId: 1, rideId: 103, stars: 6 }],
  ['non-integer stars = 4.5', { reviewedId: 1, rideId: 103, stars: 4.5 }],
  ['non-numeric stars', { reviewedId: 1, rideId: 103, stars: 'five' }],
  ['missing reviewedId', { rideId: 103, stars: 5 }],
  ['missing rideId', { reviewedId: 1, stars: 5 }]
]) {
  test.serial(`POST /ratings rejects ${desc} with 400 VALIDATION_ERROR`, async (t) => {
    const { statusCode, body } = await postRating(t, payload, AS_NIKOS);

    t.is(statusCode, 400);
    t.false(body.success);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}

// Community guideline moderation (Requirement S-3) blocks offensive comments with 422.
test.serial('POST /ratings rejects banned words in comment with 422 UNPROCESSABLE_ENTITY (S-3)', async (t) => {
  const { statusCode, body } = await postRating(
    t,
    { reviewedId: 1, rideId: 103, stars: 1, comment: 'This driver is a total SCAM and spam!' },
    AS_NIKOS
  );

  t.is(statusCode, 422);
  t.false(body.success);
  t.is(body.error.code, 'UNPROCESSABLE_ENTITY');
});

test.serial('POST /ratings rejects rating a non-completed or unknown ride (403 FORBIDDEN)', async (t) => {
  // Ride 101 is still SCHEDULED
  const scheduled = await postRating(t, { reviewedId: 1, rideId: 101, stars: 5 }, AS_NIKOS);
  t.is(scheduled.statusCode, 403);
  t.is(scheduled.body.error.code, 'FORBIDDEN');

  // Ride 9999 does not exist
  const missing = await postRating(t, { reviewedId: 1, rideId: 9999, stars: 5 }, AS_NIKOS);
  t.is(missing.statusCode, 403);
});

test.serial('POST /ratings rejects self-rating and non-participants (403 FORBIDDEN)', async (t) => {
  // Driver 1 cannot rate themselves on completed ride 103
  const selfRate = await postRating(t, { reviewedId: 1, rideId: 103, stars: 5 });
  t.is(selfRate.statusCode, 403);
  t.is(selfRate.body.error.code, 'FORBIDDEN');

  // Maria (user 2) and Elena (user 4) did not participate in ride 103
  const outsider = await postRating(t, { reviewedId: 1, rideId: 103, stars: 5 }, AS_MARIA);
  t.is(outsider.statusCode, 403);

  const nonParticipantTarget = await postRating(t, { reviewedId: 4, rideId: 103, stars: 5 }, AS_NIKOS);
  t.is(nonParticipantTarget.statusCode, 403);
});

test.serial('POST /ratings creates valid rating and updates target averageRating', async (t) => {
  // User 1 starts with mock rating 301 (5 stars); adding 3 stars yields average 4.0
  const { statusCode, body } = await postRating(
    t,
    { reviewedId: 1, rideId: 103, stars: 3, comment: '  Good ride!  ' },
    AS_NIKOS
  );

  t.is(statusCode, 201);
  t.true(body.success);
  t.is(body.data.reviewerId, 3);
  t.is(body.data.reviewedId, 1);
  t.is(body.data.stars, 3);
  t.is(body.data.comment, 'Good ride!');

  // Driver 1 reciprocally rates accepted passenger 3 on completed ride 103
  const driverRatesPassenger = await postRating(t, { reviewedId: 3, rideId: 103, stars: 4 });
  t.is(driverRatesPassenger.statusCode, 201);
  t.is(driverRatesPassenger.body.data.comment, '');

  // Verify recalculated averageRating and total count via GET /users/1/ratings
  const ratingsRes = await getUserRatings(t, 1);
  t.is(ratingsRes.statusCode, 200);
  t.is(ratingsRes.body.data.averageRating, 4);
  t.is(ratingsRes.body.data.total, 2);
});

test.serial('GET /users/:userId/ratings returns accurate paginated slices', async (t) => {
  // Add a 3rd rating for user 1 so 3 total items can be sliced across 2 pages
  const third = await postRating(
    t,
    { reviewedId: 1, rideId: 103, stars: 4, comment: 'Third rating' },
    AS_NIKOS
  );
  t.is(third.statusCode, 201);

  const page1 = await getUserRatings(t, 1, { page: 1, pageSize: 2 });
  t.is(page1.statusCode, 200);
  t.is(page1.body.data.page, 1);
  t.is(page1.body.data.pageSize, 2);
  t.is(page1.body.data.total, 3);
  t.is(page1.body.data.items.length, 2);

  const page2 = await getUserRatings(t, 1, { page: 2, pageSize: 2 });
  t.is(page2.statusCode, 200);
  t.is(page2.body.data.page, 2);
  t.is(page2.body.data.items.length, 1);
  t.not(page1.body.data.items[0].ratingId, page2.body.data.items[0].ratingId);
});

// Invalid page/pageSize query parameters return 400 and unknown userId returns 404.
test.serial('GET /users/:userId/ratings returns 400 on invalid pagination and 404 for unknown user', async (t) => {
  const badPage = await getUserRatings(t, 1, { page: 0 });
  t.is(badPage.statusCode, 400);
  t.is(badPage.body.error.code, 'VALIDATION_ERROR');

  const badPageSize = await getUserRatings(t, 1, { pageSize: 101 });
  t.is(badPageSize.statusCode, 400);

  const unknown = await getUserRatings(t, 999);
  t.is(unknown.statusCode, 404);
  t.is(unknown.body.error.code, 'NOT_FOUND');
});
