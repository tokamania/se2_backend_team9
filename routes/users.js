/**
 * Express router for /users endpoints (Task B4 - Giannis).
 * @module routes/users
 */

import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * Registers authenticated self-service routes (/me, favourite-routes, notifications).
 *
 * @param {import('express').Router} router - Target Express router
 */
const registerSelfRoutes = (router) => {
  router
    .route('/me')
    .get(asyncHandler(userController.getMyProfile))
    .put(asyncHandler(userController.updateMyProfile));

  router
    .route('/me/favourite-routes')
    .get(asyncHandler(userController.listFavouriteRoutes))
    .post(asyncHandler(userController.addFavouriteRoute));

  router.delete(
    '/me/favourite-routes/:favouriteRouteId',
    asyncHandler(userController.deleteFavouriteRoute)
  );
  router.get('/me/notifications', asyncHandler(userController.listNotifications));
};

/**
 * Registers public user profile (GDPR R-27) and paginated ratings routes.
 *
 * @param {import('express').Router} router - Target Express router
 */
const registerPublicUserRoutes = (router) => {
  router.get('/:userId', asyncHandler(userController.getUserById));
  router.get('/:userId/ratings', asyncHandler(userController.getUserRatings));
};

const router = Router();

// All /users endpoints require AUTH SSO authentication.
router.use(authenticate);
registerSelfRoutes(router);
registerPublicUserRoutes(router);

export default router;
