/**
 * Central API router mounting all resource endpoints.
 * @module routes/index
 */

import { Router } from 'express';
import { users, rides, joinRequests } from '../models/mockData.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, NotFoundError } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/responses.js';

const router = Router();

/**
 * Health check endpoint to verify server availability.
 */
router.get('/health', (_req, res) => {
  return sendSuccess(
    res,
    {
      status: 'UP',
      timestamp: new Date().toISOString(),
      entitiesLoaded: {
        users: users.length,
        rides: rides.length,
        joinRequests: joinRequests.length
      }
    },
    'UniRide AUTH API is running'
  );
});

/**
 * Preview endpoint returning all mock rides (to be extended by Rides router in B3).
 */
router.get(
  '/rides',
  authenticate,
  asyncHandler(async (_req, res) => {
    return sendSuccess(res, { count: rides.length, results: rides }, 'Rides retrieved successfully');
  })
);

/**
 * Preview endpoint returning the currently authenticated user's profile (to be extended in B4).
 */
router.get(
  '/users/me',
  authenticate,
  asyncHandler(async (req, res) => {
    if (!req.user) {
      throw new NotFoundError('Authenticated user not found');
    }
    return sendSuccess(res, req.user, 'User profile retrieved successfully');
  })
);

export default router;