/**
 * Standardized API response helpers following { success, data, error, message }.
 * @module utils/responses
 */

import { HTTP_STATUS } from '../config/constants.js';

/**
 * Sends a standardized successful JSON response.
 *
 * @param {import('express').Response} res - Express response object
 * @param {*} data - Payload to return to the client
 * @param {string} [message='Operation successful'] - Human-readable status message
 * @param {number} [statusCode=200] - HTTP status code
 * @returns {import('express').Response} Express JSON response
 */
export const sendSuccess = (res, data, message = 'Operation successful', statusCode = HTTP_STATUS.OK) => {
  return res.status(statusCode).json({
    success: true,
    data,
    error: null,
    message
  });
};

/**
 * Sends a standardized error JSON response.
 *
 * @param {import('express').Response} res - Express response object
 * @param {string} message - Human-readable error summary
 * @param {number} [statusCode=500] - HTTP status code
 * @param {string} [errorCode='INTERNAL_ERROR'] - Machine-readable error identifier
 * @param {*} [details=null] - Optional validation or debug details
 * @returns {import('express').Response} Express JSON response
 */
export const sendError = (
  res,
  message,
  statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
  errorCode = 'INTERNAL_ERROR',
  details = null
) => {
  return res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      code: errorCode,
      details
    },
    message
  });
};