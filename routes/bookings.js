/**
 * Express router for join requests (bookings) and ratings (Task B4 - Giannis).
 * @module routes/bookings
 */

import { Router } from 'express';
import * as bookingController from '../controllers/bookingController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.use(authenticate);

// Join requests on specific ride
router.post('/rides/:rideId/join-requests', asyncHandler(bookingController.createJoinRequest));
router.get('/rides/:rideId/join-requests', asyncHandler(bookingController.listRideJoinRequests));

// Join request decision & cancellation
router.put('/join-requests/:requestId', asyncHandler(bookingController.decideJoinRequest));
router.delete('/join-requests/:requestId', asyncHandler(bookingController.cancelJoinRequest));

// Ratings
router.post('/ratings', asyncHandler(bookingController.submitRating));

export default router;
