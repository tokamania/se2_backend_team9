/**
 * Unit & integration tests for centralized Express error-handling middleware (Task 4.6):
 * - HTTP malformed JSON request handling (400 INVALID_JSON)
 * - ApiError operational subclasses (400, 401, 403, 404, 409, 422)
 * - errorHandler response formatting, 500 fallback, and res.headersSent delegation
 * - asyncHandler promise rejection forwarding
 *
 * Utility helper tests live in utils.test.js.
 *
 * @module tests/middleware
 */

import test from 'ava';
import { startServer, stopServer } from './setup.js';
import {
  ApiError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnprocessableEntityError,
  asyncHandler,
  errorHandler
} from '../middleware/errorHandler.js';

test.before(startServer);
test.after.always(stopServer);

/** Creates a minimal Express-like response mock for unit testing middleware. */
const createMockRes = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  }
});

// ---------------------------------------------------------------------------
// middleware/errorHandler.js
// ---------------------------------------------------------------------------

// Malformed JSON payload sent over HTTP is caught and formatted as 400 INVALID_JSON.
test('HTTP malformed JSON body triggers errorHandler 400 INVALID_JSON', async (t) => {
  const { statusCode, body } = await t.context.got.post('api/v1/rides', {
    headers: { 'content-type': 'application/json' },
    body: '{invalid-json'
  });

  t.is(statusCode, 400);
  t.false(body.success);
  t.is(body.data, null);
  t.is(body.error.code, 'INVALID_JSON');
  t.is(body.message, 'Malformed JSON request body');
});

// Operational error subclasses map to their documented HTTP status and machine code.
test('ApiError subclasses expose expected status codes, error codes and default messages', (t) => {
  const cases = [
    [new ValidationError(), 400, 'VALIDATION_ERROR'],
    [new UnauthorizedError(), 401, 'UNAUTHORIZED'],
    [new ForbiddenError(), 403, 'FORBIDDEN'],
    [new NotFoundError(), 404, 'NOT_FOUND'],
    [new ConflictError(), 409, 'CONFLICT'],
    [new UnprocessableEntityError(), 422, 'UNPROCESSABLE_ENTITY']
  ];

  for (const [err, expectedStatus, expectedCode] of cases) {
    t.true(err instanceof ApiError);
    t.is(err.statusCode, expectedStatus);
    t.is(err.code, expectedCode);
    t.truthy(err.message);
  }
});

// Direct unit checks for ApiError, body-parser SyntaxError, 500 fallback, and headersSent guard.
test('errorHandler formats ApiError, SyntaxError (body), and unhandled Errors (500)', (t) => {
  const apiRes = createMockRes();
  errorHandler(new ConflictError('Seat already taken'), {}, apiRes, () => {});
  t.is(apiRes.statusCode, 409);
  t.is(apiRes.body.error.code, 'CONFLICT');
  t.is(apiRes.body.message, 'Seat already taken');

  const syntaxErr = new SyntaxError('Unexpected token');
  syntaxErr.status = 400;
  syntaxErr.body = '{';
  const syntaxRes = createMockRes();
  errorHandler(syntaxErr, {}, syntaxRes, () => {});
  t.is(syntaxRes.statusCode, 400);
  t.is(syntaxRes.body.error.code, 'INVALID_JSON');

  // Unhandled Error with and without message
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const errRes1 = createMockRes();
    errorHandler(new Error('Database exploded'), {}, errRes1, () => {});
    t.is(errRes1.statusCode, 500);
    t.is(errRes1.body.error.code, 'INTERNAL_SERVER_ERROR');
    t.is(errRes1.body.message, 'Database exploded');

    const errRes2 = createMockRes();
    errorHandler(new Error(''), {}, errRes2, () => {});
    t.is(errRes2.statusCode, 500);
    t.is(errRes2.body.message, 'Internal server error');
  } finally {
    console.error = origConsoleError;
  }

  // Delegate to Express default handler when response headers were already sent
  const sentErr = new Error('Already streaming');
  let delegatedErr = null;
  errorHandler(sentErr, { method: 'GET', originalUrl: '/api/v1/rides' }, { headersSent: true }, (e) => {
    delegatedErr = e;
  });
  t.is(delegatedErr, sentErr);
});

// Rejected async route handlers forward their error to next().
test('asyncHandler forwards rejected async errors to next()', async (t) => {
  const boom = new Error('Async failure');
  let captured = null;
  const wrapped = asyncHandler(async () => {
    throw boom;
  });

  await wrapped({}, {}, (err) => {
    captured = err;
  });
  await Promise.resolve();

  t.is(captured, boom);
});
