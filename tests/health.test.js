/**
 * Smoke tests (Task 4.1): the app starts and the basic routes respond.
 * @module tests/health
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

test('GET /api/v1/health returns 200 with status UP', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/health');

  t.is(statusCode, 200);
  t.true(body.success);
  t.is(body.error, null);
  t.is(body.data.status, 'UP');
  t.truthy(Date.parse(body.data.timestamp));
});

test('GET /api/v1/health reports loaded mock entities', async (t) => {
  const { body } = await t.context.got('api/v1/health');
  const { entitiesLoaded } = body.data;

  for (const key of ['users', 'rides', 'joinRequests', 'ratings', 'favouriteRoutes']) {
    t.is(typeof entitiesLoaded[key], 'number', `${key} should be a number`);
  }
  t.true(entitiesLoaded.users > 0);
  t.true(entitiesLoaded.rides > 0);
});

test('GET /v1/health is an alias of /api/v1/health', async (t) => {
  const { statusCode, body } = await t.context.got('v1/health');

  t.is(statusCode, 200);
  t.is(body.data.status, 'UP');
});

test('GET / returns the welcome message', async (t) => {
  const { statusCode, body } = await t.context.got('');

  t.is(statusCode, 200);
  t.is(body.health, '/api/v1/health');
  t.is(body.documentation, '/api-docs');
});

test('Unknown route returns 404 in the standard error format', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/does-not-exist');

  t.is(statusCode, 404);
  t.false(body.success);
  t.is(body.data, null);
  t.is(body.error.code, 'NOT_FOUND');
  t.true(body.message.includes('/api/v1/does-not-exist'));
});
