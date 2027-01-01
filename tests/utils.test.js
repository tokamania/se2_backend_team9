/**
 * Unit tests for shared utility modules and ID generation helpers (Task 4.6):
 * - utils/helpers.js (parsePagination, paginate)
 * - utils/validators.js (isFutureDateTime, containsBannedWords)
 * - utils/responses.js (sendSuccess, sendError)
 * - models/mockData.js (getNextId on empty or non-numeric collections)
 *
 * @module tests/utils
 */

import test from 'ava';
import { ValidationError } from '../middleware/errorHandler.js';
import { parsePagination, paginate } from '../utils/helpers.js';
import { isFutureDateTime, containsBannedWords } from '../utils/validators.js';
import { sendSuccess, sendError } from '../utils/responses.js';
import { getNextId } from '../models/mockData.js';

/** Creates a minimal Express-like response mock for unit testing response envelopes. */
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
// utils/helpers.js
// ---------------------------------------------------------------------------

// Valid query parameters and default pagination fallbacks.
test('parsePagination returns defaults and parses valid page/pageSize', (t) => {
  t.deepEqual(parsePagination(), { page: 1, pageSize: 20 });
  t.deepEqual(parsePagination({}, 10), { page: 1, pageSize: 10 });
  t.deepEqual(parsePagination({ page: '3', pageSize: '50' }), { page: 3, pageSize: 50 });
});

// Out-of-range or non-integer pagination values throw ValidationError (400).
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

// Page slicing across first, partial last, and out-of-bounds pages.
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

// Future timestamp check (S-1) and case-insensitive banned words check (S-3).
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

// Standard API success (200) and error (500 default) response envelopes.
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

// Sequential ID helper returns 1 when collection is empty or non-numeric.
test('getNextId returns 1 for an empty collection', (t) => {
  t.is(getNextId([], 'id'), 1);
  t.is(getNextId([{ id: 'not-a-number' }], 'id'), 1);
});
