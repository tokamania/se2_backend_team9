/**
 * Centralized error classes and Express error-handling middleware.
 * @module middleware/errorHandler
 */

import { HTTP_STATUS } from '../config/constants.js';
import { sendError } from '../utils/responses.js';

/**
 * Custom operational API error with HTTP status code and error code.
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {string} code - Machine-readable error code
   * @param {string} message - Human-readable error description
   * @param {*} [details=null] - Additional error context
   */
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ApiError {
  constructor(message = 'Invalid input data', details = null) {
    super(HTTP_STATUS.BAD_REQUEST, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = 'Authentication required or invalid AUTH SSO session (R-23)') {
    super(HTTP_STATUS.UNAUTHORIZED, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = 'You do not have permission to perform this action') {
    super(HTTP_STATUS.FORBIDDEN, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends ApiError {
  constructor(message = 'Resource not found') {
    super(HTTP_STATUS.NOT_FOUND, 'NOT_FOUND', message);
  }
}

export class ConflictError extends ApiError {
  constructor(message = 'Resource conflict') {
    super(HTTP_STATUS.CONFLICT, 'CONFLICT', message);
  }
}

export class UnprocessableEntityError extends ApiError {
  constructor(message = 'Content blocked by community guidelines (S-3)') {
    super(HTTP_STATUS.UNPROCESSABLE_ENTITY, 'UNPROCESSABLE_ENTITY', message);
  }
}

/**
 * Wraps async route handlers to propagate rejected promises to Express error middleware.
 *
 * @param {Function} fn - Async Express route/controller handler
 * @returns {Function} Wrapped Express middleware
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Express centralized error handling middleware.
 *
 * @param {Error} err - Caught error object
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 * @param {import('express').NextFunction} next - Express next function
 * @returns {import('express').Response|void} Formatted error response
 */
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err instanceof ApiError) {
    return sendError(res, {
      message: err.message,
      statusCode: err.statusCode,
      code: err.code,
      details: err.details,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      message: 'Malformed JSON request body',
      statusCode: HTTP_STATUS.BAD_REQUEST,
      code: 'INVALID_JSON',
    });
  }

  console.error(`[Unhandled Error] ${req.method} ${req.originalUrl}`, err);
  return sendError(res, {
    message: err.message || 'Internal server error',
    statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    code: 'INTERNAL_SERVER_ERROR',
  });
};