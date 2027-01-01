/**
 * Business logic for User profiles and favourite routes (Task B4 - Giannis).
 * @module services/userService
 */

import { users, rides, favouriteRoutes, ratings, notifications, joinRequests, getNextId } from '../models/mockData.js';
import { REQUEST_STATUS } from '../config/constants.js';
import { NotFoundError, ValidationError, ForbiddenError } from '../middleware/errorHandler.js';
import { paginate, parsePagination } from '../utils/helpers.js';

/**
 * Retrieves the full profile of the authenticated user.
 *
 * @param {number} userId - ID of current user
 * @returns {Promise<Object>} Full user profile object
 */
export const getMyProfile = async (userId) => {
  const user = users.find((u) => u.userId === userId);
  if (!user) throw new NotFoundError('Ο χρήστης δεν βρέθηκε.');
  return user;
};

/**
 * Updates editable profile fields of the authenticated user.
 *
 * @param {number} userId - ID of current user
 * @param {Object} updateData - Payload with fields to update
 * @returns {Promise<Object>} Updated user profile object
 */
export const updateMyProfile = async (userId, updateData) => {
  const userIndex = users.findIndex((u) => u.userId === userId);
  if (userIndex === -1) throw new NotFoundError('Ο χρήστης δεν βρέθηκε.');

  if (!updateData || typeof updateData !== 'object') {
    throw new ValidationError('Απαιτούνται έγκυρα δεδομένα για την ενημέρωση.');
  }

  // Προστασία πεδίων που δεν πρέπει να αλλοιώνονται (π.χ. userId, roles, email)
  const allowedUpdates = { ...updateData };
  delete allowedUpdates.userId;
  delete allowedUpdates.roles;
  delete allowedUpdates.isVerified;
  delete allowedUpdates.averageRating;

  if (allowedUpdates.phone && typeof allowedUpdates.phone !== 'string') {
    throw new ValidationError('Ο αριθμός τηλεφώνου πρέπει να είναι συμβολοσειρά.');
  }

  users[userIndex] = {
    ...users[userIndex],
    ...allowedUpdates,
  };

  return users[userIndex];
};

/**
 * Retrieves a user's public profile with GDPR privacy mask.
 * Phone and email are hidden unless requester shares an accepted booking.
 *
 * @param {number} targetUserId - Target user ID
 * @param {number} requesterId - Requester user ID
 * @returns {Promise<Object>} Public user profile object
 */
export const getUserById = async (targetUserId, requesterId) => {
  const user = users.find((u) => u.userId === Number(targetUserId));
  if (!user) throw new NotFoundError(`Δεν βρέθηκε χρήστης με ID ${targetUserId}`);

  // GDPR check (R-27): contact details only between the driver of a ride and a
  // passenger whose request for THAT ride was accepted (in either direction).
  const target = user.userId;
  const hasAcceptedBooking = joinRequests.some((req) => {
    if (req.requestStatus !== REQUEST_STATUS.ACCEPTED) return false;
    const ride = rides.find((r) => r.rideId === req.rideId);
    if (!ride) return false;
    return (
      (req.passengerId === requesterId && ride.driverId === target) ||
      (req.passengerId === target && ride.driverId === requesterId)
    );
  });

  if (requesterId === target || hasAcceptedBooking) {
    return {
      userId: user.userId,
      fullName: `${user.firstName} ${user.lastName}`,
      averageRating: user.averageRating,
      isVerified: user.isVerified,
      profilePicture: user.profilePicture,
      contactRevealed: true,
      phone: user.phone,
      email: user.email
    };
  }

  // Δημόσια GDPR-safe προβολή
  return {
    userId: user.userId,
    fullName: `${user.firstName} ${user.lastName}`,
    averageRating: user.averageRating,
    isVerified: user.isVerified,
    profilePicture: user.profilePicture,
    contactRevealed: false,
    phone: null,
    email: null
  };
};

/**
 * Lists all favourite routes for the authenticated user.
 *
 * @param {number} userId - Current user ID
 * @returns {Promise<Array<Object>>} List of favourite routes
 */
export const getFavouriteRoutes = async (userId) => {
  return favouriteRoutes.filter((r) => r.userId === userId);
};

/**
 * Adds a new favourite route for the authenticated user.
 *
 * @param {number} userId - Current user ID
 * @param {Object} routeData - Origin, destination and label
 * @returns {Promise<Object>} Created favourite route
 */
export const addFavouriteRoute = async (userId, routeData) => {
  if (!routeData?.origin?.trim() || !routeData?.destination?.trim()) {
    throw new ValidationError('Απαιτούνται τα πεδία origin και destination.');
  }

  const newFavourite = {
    favouriteRouteId: getNextId(favouriteRoutes, 'favouriteRouteId'),
    userId,
    label: routeData.label?.trim() || `${routeData.origin} -> ${routeData.destination}`,
    origin: routeData.origin.trim(),
    destination: routeData.destination.trim(),
    createdAt: new Date().toISOString()
  };

  favouriteRoutes.push(newFavourite);
  return newFavourite;
};

/**
 * Deletes a favourite route of the authenticated user.
 *
 * @param {number} favouriteRouteId - ID of favourite route
 * @param {number} userId - Current user ID
 * @returns {Promise<Object>} Deleted favourite route
 */
export const deleteFavouriteRoute = async (favouriteRouteId, userId) => {
  const index = favouriteRoutes.findIndex((r) => r.favouriteRouteId === Number(favouriteRouteId));
  if (index === -1) throw new NotFoundError('Η αγαπημένη διαδρομή δεν βρέθηκε.');

  if (favouriteRoutes[index].userId !== userId) {
    throw new ForbiddenError('Δεν έχετε δικαίωμα διαγραφής αυτής της διαδρομής.');
  }

  const deleted = favouriteRoutes.splice(index, 1);
  return deleted[0];
};

/**
 * Lists ratings received by a user, paginated (Swagger: RatingPage).
 *
 * @param {number|string} userId - Target user ID
 * @param {Object} [query] - req.query with optional page, pageSize
 * @returns {Promise<{page: number, pageSize: number, total: number, averageRating: number|null, items: Array<Object>}>}
 */
export const getUserRatings = async (userId, query = {}) => {
  const user = users.find((u) => u.userId === Number(userId));
  if (!user) throw new NotFoundError(`Δεν βρέθηκε χρήστης με ID ${userId}`);

  const pagination = parsePagination(query);
  const received = ratings.filter((r) => r.reviewedId === user.userId);

  return { ...paginate(received, pagination), averageRating: user.averageRating ?? null };
};

/**
 * Lists notifications of the authenticated user, newest first, paginated
 * (Swagger: NotificationPage).
 *
 * @param {number} userId - Current user ID
 * @param {Object} [query] - req.query with optional unreadOnly, page, pageSize
 * @returns {Promise<{page: number, pageSize: number, total: number, unreadCount: number, items: Array<Object>}>}
 */
export const getMyNotifications = async (userId, query = {}) => {
  const pagination = parsePagination(query);
  const mine = notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = mine.filter((n) => !n.isRead).length;
  const list = query.unreadOnly === 'true' ? mine.filter((n) => !n.isRead) : mine;

  return { ...paginate(list, pagination), unreadCount };
};
