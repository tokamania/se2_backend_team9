/**
 * Business logic for Rides (Task B3).
 * @module services/rideService
 */

import { rides, getNextId } from '../models/mockData.js';
import { RIDE_STATUS, FUEL_CONSTANTS } from '../config/constants.js';
import { isFutureDateTime } from '../utils/validators.js';
import { ValidationError, NotFoundError, ForbiddenError } from '../middleware/errorHandler.js';

/**
 * Creates a new ride (S-1 scenario).
 */
export const createRide = async (rideData, driverId) => {
  if (!rideData.departureDateTime || !isFutureDateTime(rideData.departureDateTime)) {
    throw new ValidationError('Η ημερομηνία αναχώρησης πρέπει να είναι στο μέλλον (S-1).');
  }

  const newRide = {
    rideId: getNextId(rides, 'rideId'),
    driverId,
    ...rideData,
    status: RIDE_STATUS.SCHEDULED
  };
  
  rides.push(newRide);
  return newRide;
};

/**
 * Gets all rides, with optional filtering (R-11 scenario).
 */
export const searchRides = async (filters) => {
  let filteredRides = [...rides];

  // 1. Φίλτρο αφετηρίας (origin)
  if (filters.origin) {
    filteredRides = filteredRides.filter(r => 
      r.route.startLocation.toLowerCase().includes(filters.origin.toLowerCase())
    );
  }

  // 2. Φίλτρο Μόνο για Γυναίκες (womenOnly)
  if (filters.womenOnly !== undefined) {
    const isWomenOnly = filters.womenOnly === 'true';
    filteredRides = filteredRides.filter(r => r.womenOnly === isWomenOnly);
  }

  // 3. Φίλτρο Ημερομηνίας (π.χ. "2026-11-25")
  if (filters.date) {
    filteredRides = filteredRides.filter(r => 
      r.departureDateTime.includes(filters.date)
    );
  }

 // 4. Φίλτρο Ώρας Άφιξης (πλέον δέχεται πλήρες ISO DateTime από το Swagger)
  if (filters.arrivalTime) {
    const requestedArrival = new Date(filters.arrivalTime); // Μετατροπή της εισόδου σε Date

    filteredRides = filteredRides.filter(r => {
      const departure = new Date(r.departureDateTime);
      // Υπολογίζουμε την εκτιμώμενη ώρα άφιξης προσθέτοντας τη διάρκεια της διαδρομής
      const estimatedArrival = new Date(departure.getTime() + (r.route.estimatedDuration * 60000));
      
      // Κρατάμε τις διαδρομές που φτάνουν νωρίτερα ή ακριβώς την ώρα που ζήτησε ο χρήστης
      return estimatedArrival <= requestedArrival;
    });
  }

  return filteredRides;
};
/**
 * Retrieves a single ride by ID.
 */
export const getRideById = async (rideId) => {
  const ride = rides.find(r => r.rideId === Number(rideId));
  if (!ride) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);
  return ride;
};

/**
 * Updates an existing ride (only by its driver).
 */
export const updateRide = async (rideId, updateData, userId) => {
  const rideIndex = rides.findIndex(r => r.rideId === Number(rideId));
  if (rideIndex === -1) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);
  
  if (rides[rideIndex].driverId !== userId) {
    throw new ForbiddenError('Μόνο ο οδηγός μπορεί να επεξεργαστεί τη διαδρομή του.');
  }

  rides[rideIndex] = { ...rides[rideIndex], ...updateData };
  return rides[rideIndex];
};

/**
 * Deletes a ride (only by its driver).
 */
export const deleteRide = async (rideId, userId) => {
  const rideIndex = rides.findIndex(r => r.rideId === Number(rideId));
  if (rideIndex === -1) throw new NotFoundError(`Δεν βρέθηκε διαδρομή με ID ${rideId}`);
  
  if (rides[rideIndex].driverId !== userId) {
    throw new ForbiddenError('Μόνο ο οδηγός μπορεί να διαγράψει τη διαδρομή του.');
  }

  const deletedRide = rides.splice(rideIndex, 1);
  return deletedRide[0];
};

/**
 * Estimates cost per passenger based on distance (R-16).
 */
export const estimateCost = async (distanceKm, seats = 1) => {
  if (!distanceKm || distanceKm <= 0) {
    throw new ValidationError('Η απόσταση πρέπει να είναι θετικός αριθμός.');
  }
  const totalCost = (distanceKm / 100) * FUEL_CONSTANTS.DEFAULT_CONSUMPTION_L_PER_100KM * FUEL_CONSTANTS.FUEL_PRICE_EUR_PER_LITER;
  const costPerPassenger = totalCost / Math.max(1, seats);
  
  return {
    distanceKm: Number(distanceKm),
    totalFuelCostEur: Number(totalCost.toFixed(2)),
    suggestedCostPerPassenger: Number(costPerPassenger.toFixed(2))
  };
};