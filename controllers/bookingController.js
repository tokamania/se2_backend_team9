/**
 * Express controller for JoinRequests & Ratings endpoints (Task B4 - Giannis).
 * @module controllers/bookingController
 */

import * as bookingService from '../services/bookingService.js';
import { sendSuccess } from '../utils/responses.js';
import { HTTP_STATUS } from '../config/constants.js';

export const createJoinRequest = async (req, res) => {
  const request = await bookingService.createJoinRequest(req.params.rideId, req.user.userId, req.body);
  return sendSuccess(res, request, 'Η αίτηση υποβλήθηκε επιτυχώς', HTTP_STATUS.CREATED);
};

export const listRideJoinRequests = async (req, res) => {
  const requests = await bookingService.listRideJoinRequests(req.params.rideId, req.user.userId);
  return sendSuccess(res, requests, 'Οι αιτήσεις της διαδρομής ανακτήθηκαν επιτυχώς');
};

/** Swagger JoinRequestDecision: { decision: "ACCEPT" | "REJECT" } → stored request status. */
const DECISION_TO_STATUS = { ACCEPT: 'ACCEPTED', REJECT: 'REJECTED' };

export const decideJoinRequest = async (req, res) => {
  const { decision, status } = req.body ?? {};
  // Swagger body uses `decision`; the older `status` field is still accepted for compatibility.
  const requestedStatus = decision !== undefined ? DECISION_TO_STATUS[String(decision).toUpperCase()] : status;
  const updatedRequest = await bookingService.decideJoinRequest(req.params.requestId, req.user.userId, requestedStatus);
  return sendSuccess(res, updatedRequest, 'Η αίτηση ενημερώθηκε επιτυχώς');
};

export const cancelJoinRequest = async (req, res) => {
  await bookingService.cancelJoinRequest(req.params.requestId, req.user.userId);
  return sendSuccess(res, null, 'Η αίτηση ακυρώθηκε επιτυχώς', HTTP_STATUS.NO_CONTENT);
};

export const submitRating = async (req, res) => {
  const rating = await bookingService.submitRating(req.user.userId, req.body);
  return sendSuccess(res, rating, 'Η αξιολόγηση καταχωρήθηκε επιτυχώς', HTTP_STATUS.CREATED);
};
