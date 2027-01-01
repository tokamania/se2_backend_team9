/**
 * Mock AUTH SSO Authentication Middleware (Requirement R-23).
 * @module middleware/auth
 */

import { users, sessions } from '../models/mockData.js';
import { UnauthorizedError } from './errorHandler.js';

/**
 * Extracts and validates the userId associated with a Bearer SSO token.
 *
 * @param {string} authHeader - Authorization HTTP header starting with "Bearer "
 * @returns {number} Resolved session userId
 * @throws {UnauthorizedError} When the SSO session token does not exist
 */
const resolveBearerUserId = (authHeader) => {
  const token = authHeader.slice(7).trim();
  const session = sessions.find((s) => s.sessionId === token);
  if (!session) {
    throw new UnauthorizedError();
  }
  return session.userId;
};

/**
 * Resolves the active userId from request headers (x-user-id, Bearer token, or default dev user 1).
 *
 * @param {import('express').Request['headers']} headers - Incoming request headers
 * @returns {number} Resolved userId
 * @throws {UnauthorizedError} When an invalid Bearer token is supplied
 */
const resolveUserId = (headers) => {
  if (headers['x-user-id']) {
    return Number(headers['x-user-id']);
  }
  if (/^Bearer /.test(headers.authorization)) {
    return resolveBearerUserId(headers.authorization);
  }
  return 1;
};

/**
 * Looks up a user by ID and verifies their active AUTH SSO status.
 *
 * @param {number} userId - Target user ID
 * @returns {Object} Verified user record
 * @throws {UnauthorizedError} When the user is missing or unverified
 */
const findVerifiedUser = (userId) => {
  const user = users.find((u) => u.userId === userId);
  if (!user || !user.isVerified) {
    throw new UnauthorizedError();
  }
  return user;
};

/**
 * Resolves the active user from Authorization Bearer token or x-user-id header.
 * Defaults to mock userId=1 in development if no header is supplied so frontend/Postman tests work seamlessly.
 * Pass `Authorization: Bearer invalid` to test 401 Unauthorized behavior.
 *
 * @async
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} _res - Express response
 * @param {import('express').NextFunction} next - Next middleware
 */
// eslint-disable-next-line no-unused-vars
export const authenticate = async (req, _res, next) => {
  try {
    const resolvedUserId = resolveUserId(req.headers);
    req.user = findVerifiedUser(resolvedUserId);
    next();
  } catch (error) {
    next(error);
  }
};
