/**
 * Central API router mounting all resource endpoints.
 * @module routes/index
 */

import { Router } from 'express';
import { users, rides, joinRequests } from '../models/mockData.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler, NotFoundError } from '../middleware/errorHandler.js';
import { sendSuccess } from '../utils/responses.js';

// Εισαγωγή του δικού σου Ride Router (Task B3)
import rideRoutes from './rides.js';

const router = Router();

router.get('/health', (_req, res) => {
  return sendSuccess(res, {
    status: 'UP',
    timestamp: new Date().toISOString(),
    entitiesLoaded: { users: users.length, rides: rides.length, joinRequests: joinRequests.length }
  }, 'UniRide AUTH API is running');
});

// Εδώ συνδέουμε το δικό σου αρχείο! Οτιδήποτε ξεκινάει από /rides θα το διαχειρίζεται το routes/rides.js
router.use('/rides', rideRoutes);

// Endpoint του Θάνου για τους Users (Θα το φτιάξει ο Γιάννης στο B4)
router.get('/users/me', authenticate, asyncHandler(async (req, res) => {
  if (!req.user) throw new NotFoundError('Authenticated user not found');
  return sendSuccess(res, req.user, 'User profile retrieved successfully');
}));

export default router;