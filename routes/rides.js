/**
 * Express router for /rides endpoints.
 * @module routes/rides
 */

import { Router } from 'express';
import * as rideController from '../controllers/rideController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Όλα τα endpoints των rides απαιτούν αυθεντικοποίηση
router.use(authenticate);

// Προσοχή στη σειρά! Τα στατικά paths (όπως search, cost-estimate) μπαίνουν πάνω από το /:rideId
router.get('/search', asyncHandler(rideController.searchRides));
router.get('/cost-estimate', asyncHandler(rideController.estimateCost));

// CRUD λειτουργίες
router.post('/', asyncHandler(rideController.createRide));
router.get('/:rideId', asyncHandler(rideController.getRideById));
router.put('/:rideId', asyncHandler(rideController.updateRide));
router.delete('/:rideId', asyncHandler(rideController.deleteRide));

export default router;