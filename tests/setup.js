/**
 * Shared test helpers (Task 4.1).
 *
 * Starts the Express app on a random free port before the tests of a file run
 * and closes it afterwards, the same way as in Lab 6 (sgarden-backend).
 *
 * Usage in a test file:
 *   import test from 'ava';
 *   import { startServer, stopServer } from './setup.js';
 *   test.before(startServer);
 *   test.after.always(stopServer);
 *   test('...', async (t) => { const res = await t.context.got('api/v1/health'); });
 *
 * AVA runs every test file in its own process, so each file gets a fresh copy
 * of the in-memory mock data. Inside one file, tests run concurrently: use
 * test.serial for tests that change data (POST/PUT/DELETE).
 *
 * @module tests/setup
 */

import http from 'node:http';
import got from 'got';
import app from '../app.js';

/**
 * AVA `before` hook: starts the server and puts a configured `got` client on t.context.
 * The client never throws on 4xx/5xx, so tests can assert on error status codes directly.
 *
 * @param {import('ava').ExecutionContext} t - AVA execution context
 */
export const startServer = async (t) => {
  t.context.server = http.createServer(app);
  await new Promise((resolve) => t.context.server.listen(0, resolve));
  const { port } = t.context.server.address();

  t.context.got = got.extend({
    prefixUrl: `http://localhost:${port}`,
    responseType: 'json',
    throwHttpErrors: false
  });
};

/**
 * AVA `after.always` hook: closes the server.
 *
 * @param {import('ava').ExecutionContext} t - AVA execution context
 */
export const stopServer = (t) => {
  t.context.server?.close();
};
