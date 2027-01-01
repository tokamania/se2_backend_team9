/**
 * Business logic for Rides (Task B3).
 * @module services/rideService
 */

import { rides, getNextId } from '../models/mockData.js';
import { RIDE_STATUS, FUEL_CONSTANTS } from '../config/constants.js';
import { isFutureDateTime } from '../utils/validators.js';
import { ValidationError, NotFoundError, ForbiddenError } from '../middleware/errorHandler.js';

export const createRide = async (rideData, driverId) => {
  if (!rideData || typeof rideData !== 'object') {
    throw new ValidationError('Απαιτούνται έγκυρα δεδομένα διαδρομής.');
  }

  const {
    route,
    car,
    departureDateTime,
    availableSeats,
    costPerPassenger,
    womenOnly = false,
    smokingAllowed = false,
    petsAllowed = false,
  } = rideData;

  if (!route || !route.startLocation?.trim() || !route.endLocation?.trim()) {
    throw new ValidationError('Απαιτούνται τα πεδία route.startLocation και route.endLocation.');
  }

  if (!departureDateTime || !isFutureDateTime(departureDateTime)) {
    throw new ValidationError('Η ημερομηνία αναχώρησης πρέπει να είναι στο μέλλον (S-1).');
  }

  if (
    availableSeats === undefined ||
    !Number.isInteger(Number(availableSeats)) ||
    Number(availableSeats) < 1
  ) {
    throw new ValidationError('Το πεδίο availableSeats πρέπει να είναι θετικός ακέραιος.');
  }

  // Κατασκευάζουμε ρητά το αντικείμενο ώστε ο client να μην μπορεί να αλλάξει rideId, driverId ή status
  const newRide = {
    rideId: getNextId(rides, 'rideId'),
    driverId,
    route: {
      startLocation: route.startLocation.trim(),
      endLocation: route.endLocation.trim(),
      distanceKm: route.distanceKm !== undefined ? Number(route.distanceKm) : 5,
      estimatedDuration: route.estimatedDuration !== undefined ? Number(route.estimatedDuration) : 15,
      waypoints: Array.isArray(route.waypoints) ? route.waypoints : [],
    },
    ...(car ? { car } : {}),
    departureDateTime,
    availableSeats: Number(availableSeats),
    ...(costPerPassenger !== undefined ? { costPerPassenger: Number(costPerPassenger) } : {}),
    womenOnly: Boolean(womenOnly),
    smokingAllowed: Boolean(smokingAllowed),
    petsAllowed: Boolean(petsAllowed),
    status: RIDE_STATUS.SCHEDULED,
  };

  rides.push(newRide);
  return newRide;
};

export const searchRides = async (filters) => {
  let filteredRides = [...rides];

  if (filters.origin) {
    filteredRides = filteredRides.filter((r) =>
      r.route?.startLocation?.toLowerCase().includes(filters.origin.toLowerCase())
    );
  }
if (filters.womenOnly === 'true' || filters.womenOnly === true) {
    filteredRides = filteredRides.filter((r) => r.womenOnly === true);
  }
  if (filters.date) {
    filteredRides = filteredRides.filter((r) =>
      r.departureDateTime.includes(filters.date)
    );
  }
  if (filters.arrivalTime) {
    const requestedArrival = new Date(filters.arrivalTime);
    filteredRides = filteredRides.filter((r) => {
      const departure = new Date(r.departureDateTime);
      const estimatedArrival = new Date(departure.getTime() + (r.route.estimatedDuration * 60000));
      return estimatedArrival <= requestedArrival;
    });
  }

  return filteredRides;
};

export const getRideById = async (rideId) => {
  const ride = rides.find((r) => r.rideId === Number(rideId));
  if (!ride) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);
  return ride;
};

export const updateRide = async (rideId, updateData, userId) => {
  const rideIndex = rides.findIndex((r) => r.rideId === Number(rideId));
  if (rideIndex === -1) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);

  if (rides[rideIndex].driverId !== userId) {
    throw new ForbiddenError('Μόνο ο οδηγός μπορεί να επεξεργαστεί τη διαδρομή του.');
  }

  if (!updateData || typeof updateData !== 'object') {
    throw new ValidationError('Απαιτούνται έγκυρα δεδομένα για ενημέρωση.');
  }

  const safeUpdates = { ...updateData };
  delete safeUpdates.rideId;
  delete safeUpdates.driverId;

  if (safeUpdates.route !== undefined) {
    if (
      !safeUpdates.route ||
      !safeUpdates.route.startLocation?.trim() ||
      !safeUpdates.route.endLocation?.trim()
    ) {
      throw new ValidationError('Το πεδίο route πρέπει να περιέχει έγκυρα startLocation και endLocation.');
    }
    safeUpdates.route = {
      ...rides[rideIndex].route,
      ...safeUpdates.route,
      startLocation: safeUpdates.route.startLocation.trim(),
      endLocation: safeUpdates.route.endLocation.trim(),
    };
  }

  if (safeUpdates.departureDateTime !== undefined && !isFutureDateTime(safeUpdates.departureDateTime)) {
    throw new ValidationError('Η ημερομηνία αναχώρησης πρέπει να είναι στο μέλλον (S-1).');
  }

  if (safeUpdates.availableSeats !== undefined) {
    if (!Number.isInteger(Number(safeUpdates.availableSeats)) || Number(safeUpdates.availableSeats) < 0) {
      throw new ValidationError('Το πεδίο availableSeats πρέπει να είναι μη αρνητικός ακέραιος.');
    }
    safeUpdates.availableSeats = Number(safeUpdates.availableSeats);
  }

  if (safeUpdates.status !== undefined) {
    const allowedStatuses = ['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELED'];
    if (!allowedStatuses.includes(safeUpdates.status)) {
      throw new ValidationError(
        `Μη έγκυρο status. Επιτρεπόμενες τιμές: ${allowedStatuses.join(', ')}.`
      );
    }
  }

  rides[rideIndex] = { ...rides[rideIndex], ...safeUpdates };
  return rides[rideIndex];
};

export const deleteRide = async (rideId, userId) => {
  const rideIndex = rides.findIndex((r) => r.rideId === Number(rideId));
  if (rideIndex === -1) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);

  if (rides[rideIndex].driverId !== userId) {
    throw new ForbiddenError('Μόνο ο οδηγός μπορεί να διαγράψει τη διαδρομή του.');
  }

  const deletedRide = rides.splice(rideIndex, 1);
  return deletedRide[0];
};

export const estimateCost = async ({ origin, destination, passengers = 1, distanceKm } = {}) => {
  if (!Number.isInteger(passengers) || passengers < 1) {
    throw new ValidationError('Ο αριθμός επιβατών (passengers) πρέπει να είναι θετικός ακέραιος.');
  }

  let resolvedDistance = distanceKm;

  if (resolvedDistance === undefined) {
    if (!origin?.trim() || !destination?.trim()) {
      throw new ValidationError('Απαιτούνται τα πεδία origin και destination.');
    }

    const matchingRide = rides.find(
      (r) =>
        r.route.startLocation.toLowerCase().includes(origin.trim().toLowerCase()) &&
        r.route.endLocation.toLowerCase().includes(destination.trim().toLowerCase())
    );
    resolvedDistance = matchingRide ? matchingRide.route.distanceKm : 5;
  } else if (Number.isNaN(resolvedDistance) || resolvedDistance <= 0) {
    throw new ValidationError('Η απόσταση (distanceKm) πρέπει να είναι θετικός αριθμός.');
  }

  const totalCost =
    (resolvedDistance / 100) *
    FUEL_CONSTANTS.DEFAULT_CONSUMPTION_L_PER_100KM *
    FUEL_CONSTANTS.FUEL_PRICE_EUR_PER_LITER;
  const costPerPassenger = totalCost / passengers;

 return {
    origin: origin?.trim() || null,
    destination: destination?.trim() || null,
    distanceKm: Number(resolvedDistance),
    passengers,
    estimatedFuelCost: Number(totalCost.toFixed(2)),
    costPerPassenger: Number(costPerPassenger.toFixed(2)),
    currency: 'EUR',
  };
};