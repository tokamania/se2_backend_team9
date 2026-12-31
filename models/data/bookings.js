/**
 * Mock booking-related collections: passenger join requests, post-ride ratings,
 * and booking notifications linked to seeded users and rides.
 * @module models/data/bookings
 */

import { REQUEST_STATUS } from '../../config/constants.js';
import { relativeDate } from './helpers.js';

/**
 * Passenger join requests covering accepted and pending booking states.
 * @type {Array<Object>}
 */
export const joinRequests = [
  {
    requestId: 201,
    rideId: 101,
    passengerId: 3,
    pickupWaypointIndex: 0,
    message: 'Hi! Can you pick me up right outside Kamara?',
    requestStatus: REQUEST_STATUS.ACCEPTED,
    requestTimestamp: relativeDate(-1, 12, 0)
  },
  {
    requestId: 202,
    rideId: 102,
    passengerId: 4,
    pickupWaypointIndex: 1,
    message: 'Joining from Kalamaria stop!',
    requestStatus: REQUEST_STATUS.PENDING,
    requestTimestamp: relativeDate(-1, 14, 15)
  },
  {
    requestId: 203,
    rideId: 103,
    passengerId: 3,
    pickupWaypointIndex: 0,
    message: 'Going to morning lecture.',
    requestStatus: REQUEST_STATUS.ACCEPTED,
    requestTimestamp: relativeDate(-16, 18, 0)
  }
];

/**
 * Completed ride ratings submitted by passengers for drivers.
 * @type {Array<Object>}
 */
export const ratings = [
  {
    ratingId: 301,
    reviewerId: 3,
    reviewedId: 1,
    rideId: 103,
    stars: 5,
    comment: 'Very punctual driver and smooth ride to campus!',
    createdAt: relativeDate(-15, 10, 0)
  }
];

/**
 * In-app notifications triggered by join request creation and acceptance.
 * @type {Array<Object>}
 */
export const notifications = [
  {
    notificationId: 401,
    userId: 3,
    type: 'BOOKING_CONFIRMED',
    message: 'Your join request for ride #101 (Kamara -> AUTH Campus) was accepted.',
    isRead: false,
    createdAt: relativeDate(-1, 12, 5)
  },
  {
    notificationId: 402,
    userId: 2,
    type: 'BOOKING_CONFIRMED',
    message: 'Elena Dimitriou requested to join your ride #102.',
    isRead: false,
    createdAt: relativeDate(-1, 14, 15)
  }
];