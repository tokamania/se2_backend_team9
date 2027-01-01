/**
 * Central API router mounting all UniRide AUTH resources.
 * @module routes/index
 */

import { Router } from 'express';
import { users, rides, joinRequests, ratings, favouriteRoutes } from '../models/mockData.js';
import { sendSuccess } from '../utils/responses.js';

import rideRoutes from './rides.js';
import userRoutes from './users.js';
import bookingRoutes from './bookings.js';

const router = Router();

// Health Check
// eslint-disable-next-line no-unused-vars
router.get('/health', (_req, res) => {
  return sendSuccess(res, {
    status: 'UP',
    timestamp: new Date().toISOString(),
    entitiesLoaded: {
      users: users.length,
      rides: rides.length,
      joinRequests: joinRequests.length,
      ratings: ratings.length,
      favouriteRoutes: favouriteRoutes.length
    }
  }, 'UniRide AUTH API is running smoothly');
});

// Mounted resource routers
router.use('/rides', rideRoutes);
router.use('/users', userRoutes);
router.use('/', bookingRoutes);

export default router;
