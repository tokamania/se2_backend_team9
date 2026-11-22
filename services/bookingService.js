/**
 * Business logic for JoinRequests (Bookings) & Ratings (Task B4 - Giannis).
 * @module services/bookingService
 */

import { joinRequests, rides, notifications, ratings, users, getNextId } from '../models/mockData.js';
import { REQUEST_STATUS, RIDE_STATUS } from '../config/constants.js';
import { containsBannedWords } from '../utils/validators.js';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError, UnprocessableEntityError } from '../middleware/errorHandler.js';

/**
 * Creates a join request for a passenger on a scheduled ride.
 */
export const createJoinRequest = async (rideId, passengerId, requestData) => {
  const ride = rides.find((r) => r.rideId === Number(rideId));
  if (!ride) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);

  if (ride.driverId === passengerId) {
    throw new ForbiddenError('Δεν μπορείτε να κάνετε αίτηση στη δική σας διαδρομή.');
  }

  if (ride.availableSeats <= 0) {
    throw new ConflictError('Δεν υπάρχουν διαθέσιμες θέσεις σε αυτή τη διαδρομή.');
  }

  // Έλεγχος αν υπάρχει ήδη ενεργή αίτηση
  const existing = joinRequests.find(
    (req) => req.rideId === Number(rideId) && req.passengerId === passengerId && req.requestStatus === REQUEST_STATUS.PENDING
  );
  if (existing) {
    throw new ConflictError('Έχετε ήδη υποβάλει εκκρεμή αίτηση για αυτή τη διαδρομή.');
  }

  const newRequest = {
    requestId: getNextId(joinRequests, 'requestId'),
    rideId: Number(rideId),
    passengerId,
    pickupWaypointIndex: requestData?.pickupWaypointIndex !== undefined ? Number(requestData.pickupWaypointIndex) : 0,
    message: requestData?.message?.trim() || 'Θα ήθελα να συμμετάσχω στη διαδρομή σας.',
    requestStatus: REQUEST_STATUS.PENDING,
    requestTimestamp: new Date().toISOString()
  };

  joinRequests.push(newRequest);

  // Δημιουργία ειδοποίησης για τον οδηγό
  const passenger = users.find((u) => u.userId === passengerId);
  notifications.push({
    notificationId: getNextId(notifications, 'notificationId'),
    userId: ride.driverId,
    type: 'BOOKING_REQUESTED',
    message: `${passenger ? `${passenger.firstName} ${passenger.lastName}` : 'Ένας επιβάτης'} ζήτησε να μπει στη διαδρομή σας (#${ride.rideId}).`,
    isRead: false,
    createdAt: new Date().toISOString()
  });

  return newRequest;
};

/**
 * Lists all join requests for a specific ride.
 */
export const listRideJoinRequests = async (rideId, userId) => {
  const ride = rides.find((r) => r.rideId === Number(rideId));
  if (!ride) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);

  if (ride.driverId !== userId) {
    throw new ForbiddenError('Μόνο ο οδηγός μπορεί να δει όλες τις αιτήσεις της διαδρομής.');
  }

  return joinRequests.filter((req) => req.rideId === Number(rideId));
};

/**
 * Driver accepts or rejects a join request, mutating available seats dynamically.
 */
export const decideJoinRequest = async (requestId, driverId, statusDecision) => {
  const request = joinRequests.find((r) => r.requestId === Number(requestId));
  if (!request) throw new NotFoundError(`Δεν βρέθηκε αίτηση με ID ${requestId}`);

  const ride = rides.find((r) => r.rideId === request.rideId);
  if (!ride) throw new NotFoundError('Η διαδρομή της αίτησης δεν βρέθηκε.');

  if (ride.driverId !== driverId) {
    throw new ForbiddenError('Μόνο ο οδηγός της διαδρομής μπορεί να διαχειριστεί την αίτηση.');
  }

  const normalizedStatus = statusDecision?.toUpperCase();
  if (![REQUEST_STATUS.ACCEPTED, REQUEST_STATUS.REJECTED].includes(normalizedStatus)) {
    throw new ValidationError('Η απόφαση πρέπει να είναι είτε ACCEPTED είτε REJECTED.');
  }

  if (normalizedStatus === REQUEST_STATUS.ACCEPTED && ride.availableSeats <= 0) {
    throw new ConflictError('Δεν υπάρχουν άλλες διαθέσιμες θέσεις στη διαδρομή.');
  }

  request.requestStatus = normalizedStatus;

  // Αν έγινε δεκτή η αίτηση, μειώνουμε τις διαθέσιμες θέσεις
  if (normalizedStatus === REQUEST_STATUS.ACCEPTED) {
    ride.availableSeats = Math.max(0, ride.availableSeats - 1);
  }

  // Ειδοποίηση στον επιβάτη
  notifications.push({
    notificationId: getNextId(notifications, 'notificationId'),
    userId: request.passengerId,
    type: normalizedStatus === REQUEST_STATUS.ACCEPTED ? 'BOOKING_CONFIRMED' : 'BOOKING_REJECTED',
    message: `Η αίτησή σας για τη διαδρομή #${ride.rideId} ${normalizedStatus === REQUEST_STATUS.ACCEPTED ? 'έγινε δεκτή!' : 'απορρίφθηκε.'}`,
    isRead: false,
    createdAt: new Date().toISOString()
  });

  return request;
};

/**
 * Passenger cancels a join request.
 */
export const cancelJoinRequest = async (requestId, passengerId) => {
  const index = joinRequests.findIndex((r) => r.requestId === Number(requestId));
  if (index === -1) throw new NotFoundError(`Δεν βρέθηκε αίτηση με ID ${requestId}`);

  if (joinRequests[index].passengerId !== passengerId) {
    throw new ForbiddenError('Μόνο ο επιβάτης μπορεί να ακυρώσει τη δική του αίτηση.');
  }

  const deleted = joinRequests.splice(index, 1);
  return deleted[0];
};

/**
 * Checks whether a user took part in a ride: as its driver or as a passenger
 * whose join request was accepted.
 *
 * @param {Object} ride
 * @param {number} userId
 * @returns {boolean}
 */
const tookPartInRide = (ride, userId) =>
  ride.driverId === userId ||
  joinRequests.some(
    (req) => req.rideId === ride.rideId && req.passengerId === userId && req.requestStatus === REQUEST_STATUS.ACCEPTED
  );

/**
 * Submits a rating for another participant of a completed ride (R-18, S-3).
 * Swagger POST /ratings: 400 invalid input, 403 not allowed to rate, 422 banned words.
 * On success the reviewed user's averageRating is recalculated.
 */
export const submitRating = async (reviewerId, ratingData) => {
  const { reviewedId, rideId, stars, comment } = ratingData || {};
  const starsNumber = Number(stars);

  if (!reviewedId || !rideId || !Number.isInteger(starsNumber) || starsNumber < 1 || starsNumber > 5) {
    throw new ValidationError('Απαιτούνται reviewedId, rideId και αστέρια (ακέραιος από 1 έως 5).');
  }

  if (containsBannedWords(comment)) {
    throw new UnprocessableEntityError('Το σχόλιο περιέχει απαγορευμένες εκφράσεις (S-3).');
  }

  const targetId = Number(reviewedId);
  const ride = rides.find((r) => r.rideId === Number(rideId));

  if (!ride || ride.status !== RIDE_STATUS.COMPLETED) {
    throw new ForbiddenError('Μπορείτε να αξιολογήσετε μόνο μετά την ολοκλήρωση της διαδρομής.');
  }
  if (targetId === reviewerId) {
    throw new ForbiddenError('Δεν μπορείτε να αξιολογήσετε τον εαυτό σας.');
  }
  if (!tookPartInRide(ride, reviewerId) || !tookPartInRide(ride, targetId)) {
    throw new ForbiddenError('Μόνο συμμετέχοντες της ίδιας διαδρομής μπορούν να αξιολογήσουν ο ένας τον άλλον.');
  }

  const newRating = {
    ratingId: getNextId(ratings, 'ratingId'),
    reviewerId,
    reviewedId: targetId,
    rideId: ride.rideId,
    stars: starsNumber,
    comment: comment?.trim() || '',
    createdAt: new Date().toISOString()
  };

  ratings.push(newRating);

  // Swagger 201: "Rating submitted; target average updated"
  const reviewed = users.find((u) => u.userId === targetId);
  if (reviewed) {
    const received = ratings.filter((r) => r.reviewedId === targetId);
    const average = received.reduce((sum, r) => sum + r.stars, 0) / received.length;
    reviewed.averageRating = Number(average.toFixed(1));
  }

  return newRating;
};
