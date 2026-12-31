/**
 * User-saved favourite routes and synced AUTH academic schedules
 * used for recurring commute and timetable matching features.
 * @module models/data/schedules
 */

import { relativeDate } from './helpers.js';

/**
 * Saved origin-destination routes per user.
 * @type {Array<Object>}
 */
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

/**
 * Synced university lecture schedules for individual users.
 * @type {Array<Object>}
 */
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