/**
 * Express controller for User endpoints (Task B4 - Giannis).
 * @module controllers/userController
 */

import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/responses.js';
import { HTTP_STATUS } from '../config/constants.js';

export const getMyProfile = async (req, res) => {
  const profile = await userService.getMyProfile(req.user.userId);
  return sendSuccess(res, profile, 'Το προφίλ ανακτήθηκε επιτυχώς');
};

export const updateMyProfile = async (req, res) => {
  const updatedProfile = await userService.updateMyProfile(req.user.userId, req.body);
  return sendSuccess(res, updatedProfile, 'Το προφίλ ενημερώθηκε επιτυχώς');
};

export const getUserById = async (req, res) => {
  const user = await userService.getUserById(req.params.userId, req.user.userId);
  return sendSuccess(res, user, 'Στοιχεία χρήστη ανακτήθηκαν επιτυχώς');
};

export const listFavouriteRoutes = async (req, res) => {
  const favourites = await userService.getFavouriteRoutes(req.user.userId);
  return sendSuccess(res, favourites, 'Αγαπημένες διαδρομές ανακτήθηκαν επιτυχώς');
};

export const addFavouriteRoute = async (req, res) => {
  const newFavourite = await userService.addFavouriteRoute(req.user.userId, req.body);
  return sendSuccess(res, newFavourite, 'Η αγαπημένη διαδρομή αποθηκεύτηκε επιτυχώς', HTTP_STATUS.CREATED);
};

export const deleteFavouriteRoute = async (req, res) => {
  await userService.deleteFavouriteRoute(req.params.favouriteRouteId, req.user.userId);
  return sendSuccess(res, null, 'Η αγαπημένη διαδρομή διαγράφηκε επιτυχώς', HTTP_STATUS.NO_CONTENT);
};

export const getUserRatings = async (req, res) => {
  const userRatings = await userService.getUserRatings(req.params.userId, req.query);
  return sendSuccess(res, userRatings, 'Αξιολογήσεις χρήστη ανακτήθηκαν επιτυχώς');
};

export const listNotifications = async (req, res) => {
  const notifs = await userService.getMyNotifications(req.user.userId, req.query);
  return sendSuccess(res, notifs, 'Ειδοποιήσεις ανακτήθηκαν επιτυχώς');
};
