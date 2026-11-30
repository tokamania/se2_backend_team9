/**
 * Hardcoded in-memory mock data for UniRide AUTH (Users, Rides, JoinRequests, Ratings, Notifications, Schedules).
 * All entity IDs are cross-referenced so relational queries and GDPR rules work out of the box.
 * @module models/mockData
 */

import { RIDE_STATUS, REQUEST_STATUS } from '../config/constants.js';

/**
 * Builds an ISO date-time relative to today (UTC), so the mock data never goes stale:
 * upcoming rides stay in the future and completed ones stay in the past.
 * The dates are computed once, when the server starts.
 *
 * @param {number} daysFromToday - Day offset from today (negative = past)
 * @param {number} hours - UTC hour (0-23)
 * @param {number} [minutes=0] - Minutes (0-59)
 * @returns {string} ISO 8601 date-time string
 */
const relativeDate = (daysFromToday, hours, minutes = 0) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  date.setUTCHours(hours, minutes, 0, 0);
  return date.toISOString();
};

/** @type {Array<Object>} */
export const users = [
  {
    userId: 1,
    firstName: 'Georgios',
    lastName: 'Papadopoulos',
    email: 'gpapadop@ece.auth.gr',
    phone: '+306971112233',
    gender: 'MALE',
    averageRating: 4.8,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user1.png',
    roles: ['driver', 'passenger']
  },
  {
    userId: 2,
    firstName: 'Maria',
    lastName: 'Papadaki',
    email: 'mpapadaki@csd.auth.gr',
    phone: '+306982223344',
    gender: 'FEMALE',
    averageRating: 4.9,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user2.png',
    roles: ['driver', 'passenger']
  },
  {
    userId: 3,
    firstName: 'Nikos',
    lastName: 'Karagiannis',
    email: 'nkarag@math.auth.gr',
    phone: '+306943334455',
    gender: 'MALE',
    averageRating: 4.6,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user3.png',
    roles: ['passenger']
  },
  {
    userId: 4,
    firstName: 'Elena',
    lastName: 'Dimitriou',
    email: 'edimitri@med.auth.gr',
    phone: '+306934445566',
    gender: 'FEMALE',
    averageRating: 5.0,
    isVerified: true,
    profilePicture: 'https://api.uniride.auth.gr/avatars/user4.png',
    roles: ['passenger']
  }
];

/** @type {Array<Object>} */
export const sessions = [
  {
    sessionId: 'mock-auth-sso-token-1',
    userId: 1,
    roles: ['driver', 'passenger'],
    expiresAt: relativeDate(90, 23, 59)
  },
  {
    sessionId: 'mock-auth-sso-token-2',
    userId: 2,
    roles: ['driver', 'passenger'],
    expiresAt: relativeDate(90, 23, 59)
  },
  {
    sessionId: 'mock-auth-sso-token-3',
    userId: 3,
    roles: ['passenger'],
    expiresAt: relativeDate(90, 23, 59)
  }
];

/** @type {Array<Object>} */
export const rides = [
  {
    rideId: 101,
    driverId: 1,
    route: {
      startLocation: 'Kamara',
      endLocation: 'AUTH Campus',
      distanceKm: 4.2,
      estimatedDuration: 15,
      waypoints: [
        { stopName: 'Kamara Arch', stopIndex: 0, coordinates: { lat: 40.6322, lon: 22.9516 } },
        { stopName: 'Sintrivani', stopIndex: 1, coordinates: { lat: 40.6305, lon: 22.9562 } }
      ]
    },
    car: {
      model: 'Toyota Yaris',
      color: 'Silver',
      licensePlate: 'NKA-4521',
      capacity: 4
    },
    departureDateTime: relativeDate(1, 8, 30), // tomorrow
    availableSeats: 2,
    costPerPassenger: 1.5,
    womenOnly: false,
    smokingAllowed: false,
    petsAllowed: true,
    status: RIDE_STATUS.SCHEDULED
  },
  {
    rideId: 102,
    driverId: 2,
    route: {
      startLocation: 'Thermi',
      endLocation: 'AUTH Campus',
      distanceKm: 13.5,
      estimatedDuration: 25,
      waypoints: [
        { stopName: 'Thermi Central Square', stopIndex: 0, coordinates: { lat: 40.5486, lon: 23.0195 } },
        { stopName: 'Kalamaria', stopIndex: 1, coordinates: { lat: 40.5822, lon: 22.9523 } }
      ]
    },
    car: {
      model: 'Peugeot 208',
      color: 'White',
      licensePlate: 'NKB-8890',
      capacity: 4
    },
    departureDateTime: relativeDate(1, 10, 30), // tomorrow
    availableSeats: 3,
    costPerPassenger: 2.2,
    womenOnly: true,
    smokingAllowed: false,
    petsAllowed: false,
    status: RIDE_STATUS.SCHEDULED
  },
  {
    rideId: 103,
    driverId: 1,
    route: {
      startLocation: 'Nea Krini',
      endLocation: 'AUTH Campus',
      distanceKm: 9.8,
      estimatedDuration: 22,
      waypoints: []
    },
    car: {
      model: 'Toyota Yaris',
      color: 'Silver',
      licensePlate: 'NKA-4521',
      capacity: 4
    },
    departureDateTime: relativeDate(-15, 9, 0), // completed, 15 days ago
    availableSeats: 2,
    costPerPassenger: 1.8,
    womenOnly: false,
    smokingAllowed: false,
    petsAllowed: false,
    status: RIDE_STATUS.COMPLETED
  }
];

/** @type {Array<Object>} */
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

/** @type {Array<Object>} */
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

/** @type {Array<Object>} */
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

/** @type {Array<Object>} */
export const favouriteRoutes = [
  {
    favouriteRouteId: 501,
    userId: 3,
    label: 'Home to Polytechnic School',
    origin: 'Kamara',
    destination: 'AUTH Campus',
    createdAt: relativeDate(-20, 9, 0)
  }
];

/** @type {Array<Object>} */
export const academicSchedules = [
  {
    scheduleId: 601,
    userId: 1,
    lastSynced: relativeDate(-1, 8, 0),
    events: [
      {
        eventId: 1,
        title: 'Software Engineering II',
        location: 'AUTH Campus - Building D',
        startTime: relativeDate(1, 9, 0),
        endTime: relativeDate(1, 11, 0)
      }
    ]
  }
];

/**
 * Generates the next sequential numeric ID for an in-memory collection.
 *
 * @param {Array<Object>} collection - Array of entity objects
 * @param {string} idField - Name of the numeric ID property
 * @returns {number} Next unique integer ID
 */
export const getNextId = (collection, idField) => {
  if (!collection.length) return 1;
  return Math.max(...collection.map((item) => Number(item[idField]) || 0)) + 1;
};