/**
 * Express controller for Ride endpoints.
 * @module controllers/rideController
 */

import * as rideService from '../services/rideService.js';
import { sendSuccess } from '../utils/responses.js';
import { HTTP_STATUS } from '../config/constants.js';

export const createRide = async (req, res) => {
  const driverId = req.user.userId;
  const newRide = await rideService.createRide(req.body, driverId);
  return sendSuccess(res, newRide, 'Η διαδρομή δημιουργήθηκε επιτυχώς', HTTP_STATUS.CREATED);
};

export const searchRides = async (req, res) => {
  const rides = await rideService.searchRides(req.query);
  return sendSuccess(res, { count: rides.length, results: rides }, 'Αναζήτηση επιτυχής');
};

export const getRideById = async (req, res) => {
  const ride = await rideService.getRideById(req.params.rideId);
  return sendSuccess(res, ride, 'Η διαδρομή βρέθηκε');
};

export const updateRide = async (req, res) => {
  const updatedRide = await rideService.updateRide(req.params.rideId, req.body, req.user.userId);
  return sendSuccess(res, updatedRide, 'Η διαδρομή ενημερώθηκε επιτυχώς');
};

export const deleteRide = async (req, res) => {
  await rideService.deleteRide(req.params.rideId, req.user.userId);
  return sendSuccess(res, null, 'Η διαδρομή διαγράφηκε επιτυχώς', HTTP_STATUS.NO_CONTENT);
};

export const estimateCost = async (req, res) => {
  const { origin, destination, passengers, distanceKm, seats } = req.query;
  const rawPassengers = passengers ?? seats;
  const parsedPassengers = rawPassengers !== undefined ? Number(rawPassengers) : 1;
  const parsedDistance = distanceKm !== undefined ? Number(distanceKm) : undefined;

  const estimate = await rideService.estimateCost({
    origin,
    destination,
    passengers: parsedPassengers,
    distanceKm: parsedDistance,
  });

  return sendSuccess(res, estimate, 'Υπολογισμός κόστους επιτυχής');
};