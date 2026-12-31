/**
 * Seeded ride listings for UniRide AUTH, covering both upcoming scheduled rides
 * and historical completed rides for search, booking, and rating flows.
 * @module models/data/rides
 */

import { RIDE_STATUS } from '../../config/constants.js';
import { relativeDate } from './helpers.js';

/** @type {Array<Object>} */
export const rides = [
  // Ride 101: scheduled ride from Kamara to AUTH Campus by driver 1 (pets allowed)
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
  // Ride 102: scheduled women-only ride from Thermi via Kalamaria by driver 2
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
  // Ride 103: completed past ride from Nea Krini by driver 1 (used for rating tests)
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