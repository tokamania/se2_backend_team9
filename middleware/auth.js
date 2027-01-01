/**
 * Mock AUTH SSO Authentication Middleware (Requirement R-23).
 * @module middleware/auth
 */

import { users, sessions } from '../models/mockData.js';
import { UnauthorizedError } from './errorHandler.js';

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
    const authHeader = req.headers.authorization;
    const customUserId = req.headers['x-user-id'];

    if (authHeader === 'Bearer invalid') {
      throw new UnauthorizedError();
    }

    let resolvedUserId = 1;

    if (customUserId) {
      resolvedUserId = Number(customUserId);
    } else if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const session = sessions.find((s) => s.sessionId === token);
      if (!session) {
        throw new UnauthorizedError();
      }
      resolvedUserId = session.userId;
    }

    const user = users.find((u) => u.userId === resolvedUserId);
    if (!user || !user.isVerified) {
      throw new UnauthorizedError();
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};