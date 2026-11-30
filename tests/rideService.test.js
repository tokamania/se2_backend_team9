/**
 * Unit tests for services/rideService.js (Task 4.3).
 *
 * These call the service functions directly, without HTTP, to check the
 * business rules in isolation and the cases that the HTTP layer cannot reach
 * (e.g. a missing body, which express.json() always turns into {}).
 *
 * Tests that change the in-memory rides are serial and use locations that do
 * not exist in the mock data, so the read-only tests are not affected.
 *
 * @module tests/rideService
 */

import test from 'ava';
import * as rideService from '../services/rideService.js';
import { rides } from '../models/mockData.js';
import { ValidationError, NotFoundError, ForbiddenError } from '../middleware/errorHandler.js';

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const validRide = (overrides = {}) => ({
  route: { startLocation: 'Unit Town', endLocation: 'AUTH Campus' },
  departureDateTime: daysFromNow(3),
  availableSeats: 2,
  ...overrides
});

const ids = (list) => list.map((r) => r.rideId);

// ---------------------------------------------------------------------------
// createRide
// ---------------------------------------------------------------------------

for (const input of [undefined, null, 'ride', 42]) {
  test(`createRide rejects a non-object body (${String(input)})`, async (t) => {
    await t.throwsAsync(rideService.createRide(input, 1), { instanceOf: ValidationError });
  });
}

test.serial('createRide adds the ride to the data store with the next id', async (t) => {
  const before = rides.length;
  const expectedId = Math.max(...ids(rides)) + 1;

  const ride = await rideService.createRide(validRide(), 3);

  t.is(rides.length, before + 1);
  t.is(ride.rideId, expectedId);
  t.is(ride.driverId, 3);
  t.is(rides.at(-1), ride);
});

test.serial('createRide does not include car or costPerPassenger when they are not given', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  t.false('car' in ride);
  t.false('costPerPassenger' in ride);
});

test.serial('createRide ignores a non-array waypoints value', async (t) => {
  const ride = await rideService.createRide(
    validRide({ route: { startLocation: 'Unit Town', endLocation: 'AUTH', waypoints: 'Ippokratio' } }),
    1
  );
  t.deepEqual(ride.route.waypoints, []);
});

test('createRide rejects a departure exactly now or in the past', async (t) => {
  await t.throwsAsync(
    rideService.createRide(validRide({ departureDateTime: new Date().toISOString() }), 1),
    { instanceOf: ValidationError, message: /S-1/ }
  );
});

test('createRide rejects negative availableSeats', async (t) => {
  await t.throwsAsync(rideService.createRide(validRide({ availableSeats: -2 }), 1), {
    instanceOf: ValidationError
  });
});

// ---------------------------------------------------------------------------
// searchRides
// ---------------------------------------------------------------------------

test('searchRides returns a copy, not the data store itself', async (t) => {
  const result = await rideService.searchRides({});
  t.not(result, rides);
  t.true([101, 102, 103].every((id) => ids(result).includes(id)));
});

test('searchRides accepts womenOnly as a boolean', async (t) => {
  const result = await rideService.searchRides({ womenOnly: true });
  t.true(result.length > 0);
  t.true(result.every((r) => r.womenOnly === true));
});

/** Estimated arrival (ms) of mock ride 101: departure + estimatedDuration. */
const arrivalOf101 = () => {
  const ride = rides.find((r) => r.rideId === 101);
  return Date.parse(ride.departureDateTime) + ride.route.estimatedDuration * 60000;
};

test('searchRides keeps a ride that arrives exactly at the requested time', async (t) => {
  const arrivalTime = new Date(arrivalOf101()).toISOString();
  const result = await rideService.searchRides({ arrivalTime });
  t.true(ids(result).includes(101));
});

test('searchRides excludes a ride that arrives one minute late', async (t) => {
  const arrivalTime = new Date(arrivalOf101() - 60000).toISOString();
  const result = await rideService.searchRides({ arrivalTime });
  t.false(ids(result).includes(101));
});

test('searchRides with an unparseable arrivalTime returns no rides', async (t) => {
  const result = await rideService.searchRides({ arrivalTime: 'not-a-date' });
  t.deepEqual(result, []);
});

// ---------------------------------------------------------------------------
// getRideById
// ---------------------------------------------------------------------------

test('getRideById accepts the id as a string', async (t) => {
  const ride = await rideService.getRideById('102');
  t.is(ride.rideId, 102);
});

test('getRideById throws NotFoundError for an unknown id', async (t) => {
  const error = await t.throwsAsync(rideService.getRideById(424242), { instanceOf: NotFoundError });
  t.is(error.statusCode, 404);
  t.true(error.message.includes('424242'));
});

// ---------------------------------------------------------------------------
// updateRide
// ---------------------------------------------------------------------------

test.serial('updateRide rejects a missing update body', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  for (const body of [undefined, null, 'seats']) {
    await t.throwsAsync(rideService.updateRide(ride.rideId, body, 1), { instanceOf: ValidationError });
  }
});

test.serial('updateRide checks existence before ownership', async (t) => {
  await t.throwsAsync(rideService.updateRide(424242, {}, 2), { instanceOf: NotFoundError });
});

test.serial('updateRide checks ownership before validating the body', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  await t.throwsAsync(rideService.updateRide(ride.rideId, null, 2), { instanceOf: ForbiddenError });
});

test.serial('updateRide accepts every allowed status', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  for (const status of ['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELED']) {
    const updated = await rideService.updateRide(ride.rideId, { status }, 1);
    t.is(updated.status, status);
  }
});

test.serial('updateRide replaces the stored ride and keeps unchanged fields', async (t) => {
  const ride = await rideService.createRide(validRide({ womenOnly: true }), 1);
  const updated = await rideService.updateRide(ride.rideId, { availableSeats: 4 }, 1);

  t.is(updated.availableSeats, 4);
  t.true(updated.womenOnly);
  t.is(rides.find((r) => r.rideId === ride.rideId), updated);
});

// ---------------------------------------------------------------------------
// deleteRide
// ---------------------------------------------------------------------------

test.serial('deleteRide removes the ride and returns it', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  const before = rides.length;

  const deleted = await rideService.deleteRide(String(ride.rideId), 1);

  t.is(deleted.rideId, ride.rideId);
  t.is(rides.length, before - 1);
  t.false(ids(rides).includes(ride.rideId));
});

test.serial('deleteRide by another user throws ForbiddenError and keeps the ride', async (t) => {
  const ride = await rideService.createRide(validRide(), 1);
  await t.throwsAsync(rideService.deleteRide(ride.rideId, 2), { instanceOf: ForbiddenError });
  t.true(ids(rides).includes(ride.rideId));
});

test.serial('deleteRide throws NotFoundError for an unknown id', async (t) => {
  await t.throwsAsync(rideService.deleteRide(424242, 1), { instanceOf: NotFoundError });
});

// ---------------------------------------------------------------------------
// estimateCost
// ---------------------------------------------------------------------------

test('estimateCost with no arguments needs origin and destination', async (t) => {
  await t.throwsAsync(rideService.estimateCost(), {
    instanceOf: ValidationError,
    message: /origin/
  });
});

test('estimateCost defaults to 1 passenger', async (t) => {
  const result = await rideService.estimateCost({ distanceKm: 100 });
  t.is(result.passengers, 1);
  t.is(result.estimatedFuelCost, result.costPerPassenger);
});

test('estimateCost: total = distance / 100 × 6.5 L × 1.85 €', async (t) => {
  for (const distanceKm of [1, 13.5, 40, 250]) {
    const result = await rideService.estimateCost({ distanceKm });
    const expected = Number(((distanceKm / 100) * 6.5 * 1.85).toFixed(2));
    t.is(result.estimatedFuelCost, expected, `distance ${distanceKm} km`);
  }
});

test('estimateCost: per-passenger cost × passengers ≈ total cost', async (t) => {
  for (const passengers of [1, 2, 3, 4]) {
    const result = await rideService.estimateCost({ distanceKm: 50, passengers });
    t.true(Math.abs(result.costPerPassenger * passengers - result.estimatedFuelCost) <= 0.01);
  }
});

test('estimateCost matches origin/destination against the ride locations', async (t) => {
  const result = await rideService.estimateCost({ origin: 'Thermi', destination: 'Campus' });
  t.is(result.distanceKm, 13.5);
});

test('estimateCost rejects blank origin or destination', async (t) => {
  await t.throwsAsync(rideService.estimateCost({ origin: '  ', destination: 'AUTH' }), {
    instanceOf: ValidationError
  });
  await t.throwsAsync(rideService.estimateCost({ origin: 'Kamara', destination: '' }), {
    instanceOf: ValidationError
  });
});

test('estimateCost rejects NaN distance and non-integer passengers', async (t) => {
  await t.throwsAsync(rideService.estimateCost({ distanceKm: Number.NaN }), { instanceOf: ValidationError });
  await t.throwsAsync(rideService.estimateCost({ distanceKm: 10, passengers: 2.5 }), {
    instanceOf: ValidationError
  });
  await t.throwsAsync(rideService.estimateCost({ distanceKm: 10, passengers: '2' }), {
    instanceOf: ValidationError
  });
});
