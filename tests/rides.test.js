/**
 * Integration tests for the read-only /rides endpoints (Task 4.2):
 * authentication, search, ride details and cost estimate.
 *
 * Write operations (POST/PUT/DELETE) live in rides-write.test.js, so that they
 * run in a separate process and cannot change the data these tests expect.
 *
 * Mock data used (models/mockData.js):
 *   101  Kamara    → AUTH Campus  4.2 km, 15 min, driver 1, womenOnly false, SCHEDULED
 *   102  Thermi    → AUTH Campus 13.5 km, 25 min, driver 2, womenOnly true,  SCHEDULED (departs after 101)
 *   103  Nea Krini → AUTH Campus  9.8 km, 22 min, driver 1, womenOnly false, COMPLETED (in the past)
 *
 * Dates are read from the mock data instead of being hard-coded, so these
 * tests keep working if the mock dates change.
 *
 * @module tests/rides
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';
import { rides } from '../models/mockData.js';

test.before(startServer);
test.after.always(stopServer);

/** Returns the sorted rideIds of a search response. */
const idsOf = (body) => body.data.results.map((r) => r.rideId).sort((a, b) => a - b);

/** Mock ride by id. */
const ride = (id) => rides.find((r) => r.rideId === id);

/** YYYY-MM-DD part of a ride's departure. */
const dayOf = (id) => ride(id).departureDateTime.slice(0, 10);

/** Estimated arrival of a ride as a Date. */
const arrivalOf = (id) =>
  new Date(Date.parse(ride(id).departureDateTime) + ride(id).route.estimatedDuration * 60000);

// ---------------------------------------------------------------------------
// Authentication (middleware/auth.js, R-23)
// ---------------------------------------------------------------------------

test('Without auth headers the request runs as the default mock user', async (t) => {
  const { statusCode } = await t.context.got('api/v1/rides/search');
  t.is(statusCode, 200);
});

test('A valid mock SSO token is accepted', async (t) => {
  const { statusCode } = await t.context.got('api/v1/rides/search', {
    headers: { authorization: 'Bearer mock-auth-sso-token-2' }
  });
  t.is(statusCode, 200);
});

test('"Bearer invalid" returns 401 UNAUTHORIZED', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/search', {
    headers: { authorization: 'Bearer invalid' }
  });
  t.is(statusCode, 401);
  t.false(body.success);
  t.is(body.error.code, 'UNAUTHORIZED');
});

test('An unknown SSO token returns 401', async (t) => {
  const { statusCode } = await t.context.got('api/v1/rides/search', {
    headers: { authorization: 'Bearer no-such-session' }
  });
  t.is(statusCode, 401);
});

test('An x-user-id that does not exist returns 401', async (t) => {
  const { statusCode } = await t.context.got('api/v1/rides/search', {
    headers: { 'x-user-id': '999' }
  });
  t.is(statusCode, 401);
});

// ---------------------------------------------------------------------------
// GET /rides/search
// ---------------------------------------------------------------------------

test('Search without filters returns all rides with a matching count', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/search');

  t.is(statusCode, 200);
  t.true(body.success);
  t.true(Array.isArray(body.data.results));
  t.is(body.data.count, body.data.results.length);
  t.deepEqual(idsOf(body), [101, 102, 103]);
});

test('Search by origin is case-insensitive and matches partially', async (t) => {
  const { body } = await t.context.got('api/v1/rides/search', {
    searchParams: { origin: 'kAMa' }
  });
  t.deepEqual(idsOf(body), [101]);
});

test('Search with womenOnly=true returns only women-only rides', async (t) => {
  const { body } = await t.context.got('api/v1/rides/search', {
    searchParams: { womenOnly: 'true' }
  });
  t.deepEqual(idsOf(body), [102]);
  t.true(body.data.results.every((r) => r.womenOnly === true));
});

test('Search with womenOnly=false does not filter', async (t) => {
  const { body } = await t.context.got('api/v1/rides/search', {
    searchParams: { womenOnly: 'false' }
  });
  t.deepEqual(idsOf(body), [101, 102, 103]);
});

test('Search by date returns exactly the rides departing on that day', async (t) => {
  const date = dayOf(103);
  const expected = rides
    .filter((r) => r.departureDateTime.startsWith(date))
    .map((r) => r.rideId)
    .sort((a, b) => a - b);

  const { body } = await t.context.got('api/v1/rides/search', { searchParams: { date } });

  t.true(idsOf(body).includes(103));
  t.deepEqual(idsOf(body), expected);
});

test('Search by date with a day that has no rides returns an empty list', async (t) => {
  const { body } = await t.context.got('api/v1/rides/search', { searchParams: { date: '1999-01-01' } });
  t.is(body.data.count, 0);
});

test('Search by arrivalTime keeps rides that arrive on time and drops later ones', async (t) => {
  // Ask to arrive exactly when 101 arrives: 101 (on time) and 103 (in the past) stay,
  // 102 departs later than 101 and is dropped.
  const { body } = await t.context.got('api/v1/rides/search', {
    searchParams: { arrivalTime: arrivalOf(101).toISOString() }
  });

  t.true(idsOf(body).includes(101));
  t.true(idsOf(body).includes(103));
  t.false(idsOf(body).includes(102));
});

test('Search with combined filters applies all of them', async (t) => {
  const { body } = await t.context.got('api/v1/rides/search', {
    searchParams: { origin: 'Thermi', womenOnly: 'true', date: dayOf(102) }
  });
  t.deepEqual(idsOf(body), [102]);
});

test('Search with no matches returns 200 and an empty list (M-6)', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/search', {
    searchParams: { origin: 'Nowhere' }
  });
  t.is(statusCode, 200);
  t.is(body.data.count, 0);
  t.deepEqual(body.data.results, []);
});

// ---------------------------------------------------------------------------
// GET /rides/:rideId
// ---------------------------------------------------------------------------

test('GET /rides/101 returns the ride', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/101');

  t.is(statusCode, 200);
  t.true(body.success);
  t.is(body.data.rideId, 101);
  t.is(body.data.driverId, 1);
  t.is(body.data.route.startLocation, 'Kamara');
  t.is(body.data.status, 'SCHEDULED');
});

test('GET a ride that does not exist returns 404 NOT_FOUND', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/9999');

  t.is(statusCode, 404);
  t.false(body.success);
  t.is(body.data, null);
  t.is(body.error.code, 'NOT_FOUND');
});

test('GET a ride with a non-numeric id returns 404', async (t) => {
  const { statusCode } = await t.context.got('api/v1/rides/abc');
  t.is(statusCode, 404);
});

// ---------------------------------------------------------------------------
// GET /rides/cost-estimate
// ---------------------------------------------------------------------------

test('Cost estimate by distance uses 6.5 L/100km at 1.85 €/L', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { distanceKm: 40 }
  });

  t.is(statusCode, 200);
  t.is(body.data.distanceKm, 40);
  t.is(body.data.passengers, 1);
  t.is(body.data.estimatedFuelCost, 4.81); // 0.4 × 6.5 × 1.85
  t.is(body.data.costPerPassenger, 4.81);
  t.is(body.data.currency, 'EUR');
  t.is(body.data.origin, null);
  t.is(body.data.destination, null);
});

test('Cost estimate splits the cost between passengers', async (t) => {
  const { body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { distanceKm: 80, passengers: 4 }
  });

  t.is(body.data.passengers, 4);
  t.is(body.data.estimatedFuelCost, 9.62); // 0.8 × 6.5 × 1.85
  t.is(body.data.costPerPassenger, 2.41); // 9.62 / 4
});

test('Cost estimate accepts "seats" as an alias of "passengers"', async (t) => {
  const { body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { distanceKm: 40, seats: 2 }
  });
  t.is(body.data.passengers, 2);
});

test('Cost estimate by origin/destination uses the distance of a matching ride', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { origin: ' kamara ', destination: 'auth' }
  });

  t.is(statusCode, 200);
  t.is(body.data.origin, 'kamara');
  t.is(body.data.destination, 'auth');
  t.is(body.data.distanceKm, 4.2);
});

test('Cost estimate falls back to 5 km when no ride matches', async (t) => {
  const { body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { origin: 'Kalamaria', destination: 'Airport' }
  });
  t.is(body.data.distanceKm, 5);
});

test('Cost estimate without distance or origin/destination returns 400', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/cost-estimate', {
    searchParams: { origin: 'Kamara' }
  });
  t.is(statusCode, 400);
  t.is(body.error.code, 'VALIDATION_ERROR');
});

for (const passengers of ['0', '-1', '1.5', 'abc']) {
  test(`Cost estimate with passengers=${passengers} returns 400`, async (t) => {
    const { statusCode, body } = await t.context.got('api/v1/rides/cost-estimate', {
      searchParams: { distanceKm: 10, passengers }
    });
    t.is(statusCode, 400);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}

for (const distanceKm of ['0', '-5', 'abc']) {
  test(`Cost estimate with distanceKm=${distanceKm} returns 400`, async (t) => {
    const { statusCode, body } = await t.context.got('api/v1/rides/cost-estimate', {
      searchParams: { distanceKm }
    });
    t.is(statusCode, 400);
    t.is(body.error.code, 'VALIDATION_ERROR');
  });
}
