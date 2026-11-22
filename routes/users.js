/**
 * Express router for /users endpoints (Task B4 - Giannis).
 * @module routes/users
 */

import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Όλα τα user endpoints απαιτούν πιστοποίηση
router.use(authenticate);

// Profile
router.get('/me', asyncHandler(userController.getMyProfile));
router.put('/me', asyncHandler(userController.updateMyProfile));

// Favourite routes (Πλήρες CRUD)
router.get('/me/favourite-routes', asyncHandler(userController.listFavouriteRoutes));
router.post('/me/favourite-routes', asyncHandler(userController.addFavouriteRoute));
router.delete('/me/favourite-routes/:favouriteRouteId', asyncHandler(userController.deleteFavouriteRoute));

// Notifications feed
router.get('/me/notifications', asyncHandler(userController.listNotifications));

// Public profile & ratings
router.get('/:userId', asyncHandler(userController.getUserById));
router.get('/:userId/ratings', asyncHandler(userController.getUserRatings));

export default router;
