/**
 * Integration tests for GET /api/v1/rides/cost-estimate (Task 4.2):
 * fuel cost calculation, passenger splitting, route lookup fallback, and input validation.
 *
 * @module tests/rides-cost
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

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
