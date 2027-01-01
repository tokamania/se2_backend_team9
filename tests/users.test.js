/**
 * Integration & service tests for /users profile and GDPR privacy endpoints (Task 4.4):
 * - Profile retrieval & update (GET / PUT /users/me)
 * - GDPR R-27 contact masking (GET /users/:userId)
 * - Direct userService internal validation edge cases
 *
 * Favourite routes & notifications live in users-routes-notifications.test.js,
 * and ratings endpoints live in ratings.test.js.
 *
 * @module tests/users
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';
import * as userService from '../services/userService.js';
import { ValidationError, NotFoundError } from '../middleware/errorHandler.js';

test.before(startServer);
test.after.always(stopServer);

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
  const { statusCode, body } = await t.context.got('api/v1/users/2', { headers: AS_ELENA });

  t.is(statusCode, 200);
  t.false(body.data.contactRevealed);
  t.is(body.data.phone, null);
  t.is(body.data.email, null);
});

test.serial('GDPR R-27: accepted passenger can view driver contact details', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/users/1', { headers: AS_NIKOS });

  t.is(statusCode, 200);
  t.true(body.data.contactRevealed);
  t.is(body.data.phone, '+306971112233');
  t.is(body.data.email, 'gpapadop@ece.auth.gr');
});

test.serial('GDPR R-27: driver can view accepted passenger contact details', async (t) => {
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
// Direct userService edge cases (unreachable through auth middleware)
// ---------------------------------------------------------------------------

test.serial('userService throws NotFoundError / ValidationError on invalid internal inputs', async (t) => {
  await t.throwsAsync(userService.getMyProfile(999), { instanceOf: NotFoundError });
  await t.throwsAsync(userService.updateMyProfile(999, { phone: '+306900000000' }), {
    instanceOf: NotFoundError
  });
  await t.throwsAsync(userService.updateMyProfile(1, null), { instanceOf: ValidationError });
});
