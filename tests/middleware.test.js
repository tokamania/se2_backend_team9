/**
 * Unit & integration tests for middleware and utility helpers (Task 4.6):
 * - middleware/errorHandler.js (ApiError subclasses, asyncHandler, errorHandler 400 INVALID_JSON & 500)
 * - utils/helpers.js (parsePagination, paginate)
 * - utils/validators.js (isFutureDateTime, containsBannedWords)
 * - utils/responses.js (sendSuccess, sendError)
 * - models/mockData.js (getNextId on empty collection)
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
import { parsePagination, paginate } from '../utils/helpers.js';
import { isFutureDateTime, containsBannedWords } from '../utils/validators.js';
import { sendSuccess, sendError } from '../utils/responses.js';
import { getNextId } from '../models/mockData.js';

test.before(startServer);
test.after.always(stopServer);

/** Creates a minimal Express-like response mock for unit testing middleware/responses. */
const createMockRes = () => {
  const res = {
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
  };
  return res;
};

// ---------------------------------------------------------------------------
// middleware/errorHandler.js
// ---------------------------------------------------------------------------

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

  const sentErr = new Error('Already streaming');
  let delegatedErr = null;
  errorHandler(sentErr, { method: 'GET', originalUrl: '/api/v1/rides' }, { headersSent: true }, (e) => {
    delegatedErr = e;
  });
  t.is(delegatedErr, sentErr);
});

test('asyncHandler forwards rejected async errors to next()', async (t) => {
  const boom = new Error('Async failure');
  let captured = null;
  const wrapped = asyncHandler(async () => {
    throw boom;
  });

  await wrapped({}, {}, (err) => {
    captured = err;
  });
  // Allow microtask queue to flush
  await Promise.resolve();

  t.is(captured, boom);
});

// ---------------------------------------------------------------------------
// utils/helpers.js
// ---------------------------------------------------------------------------

test('parsePagination returns defaults and parses valid page/pageSize', (t) => {
  t.deepEqual(parsePagination(), { page: 1, pageSize: 20 });
  t.deepEqual(parsePagination({}, 10), { page: 1, pageSize: 10 });
  t.deepEqual(parsePagination({ page: '3', pageSize: '50' }), { page: 3, pageSize: 50 });
});

for (const [desc, query] of [
  ['page = 0', { page: 0 }],
  ['negative page', { page: -1 }],
  ['non-integer page', { page: '1.5' }],
  ['pageSize = 0', { pageSize: 0 }],
  ['pageSize > 100', { pageSize: 101 }],
  ['non-numeric pageSize', { pageSize: 'many' }]
]) {
  test(`parsePagination rejects ${desc} with ValidationError`, (t) => {
    t.throws(() => parsePagination(query), { instanceOf: ValidationError });
  });
}

test('paginate slices items accurately for given page and pageSize', (t) => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  t.deepEqual(paginate(items, { page: 1, pageSize: 2 }), {
    page: 1,
    pageSize: 2,
    total: 5,
    items: ['a', 'b']
  });
  t.deepEqual(paginate(items, { page: 3, pageSize: 2 }), {
    page: 3,
    pageSize: 2,
    total: 5,
    items: ['e']
  });
  t.deepEqual(paginate(items, { page: 4, pageSize: 2 }), {
    page: 4,
    pageSize: 2,
    total: 5,
    items: []
  });
});

// ---------------------------------------------------------------------------
// utils/validators.js, utils/responses.js & models/mockData.js
// ---------------------------------------------------------------------------

test('validators check future dates and banned words accurately', (t) => {
  const future = new Date(Date.now() + 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();

  t.true(isFutureDateTime(future));
  t.false(isFutureDateTime(past));
  t.false(isFutureDateTime('not-a-date'));

  t.false(containsBannedWords());
  t.false(containsBannedWords(null));
  t.false(containsBannedWords(123));
  t.false(containsBannedWords('Great carpool experience!'));
  t.true(containsBannedWords('Total SPAM message'));
});

test('responses helpers build standard envelopes with defaults', (t) => {
  const okRes = createMockRes();
  sendSuccess(okRes, { ok: true });
  t.is(okRes.statusCode, 200);
  t.deepEqual(okRes.body, {
    success: true,
    data: { ok: true },
    error: null,
    message: 'Operation successful'
  });

  const errRes = createMockRes();
  sendError(errRes, { message: 'Something went wrong' });
  t.is(errRes.statusCode, 500);
  t.deepEqual(errRes.body, {
    success: false,
    data: null,
    error: { code: 'INTERNAL_ERROR', details: null },
    message: 'Something went wrong'
  });
});

test('getNextId returns 1 for an empty collection', (t) => {
  t.is(getNextId([], 'id'), 1);
  t.is(getNextId([{ id: 'not-a-number' }], 'id'), 1);
});
