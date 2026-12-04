export const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Resource not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || 'An unexpected server error occurred.';
  let code = err.code || 'INTERNAL_SERVER_ERROR';

  // Map common database & authentication errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    message = messages.length > 0 ? messages.join(', ') : 'Validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    const field = Object.keys(err.keyValue || {})[0] || 'Field';
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.`;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'Invalid resource identifier format.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Session token is invalid or corrupted. Please sign in again.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Your session has expired. Please sign in again.';
  }

  // Map known Google errors
  if (err.message && err.message.includes('invalid_grant')) {
    statusCode = 401;
    code = 'GOOGLE_TOKEN_EXPIRED';
    message = 'Your Google Business connection has expired. Please reconnect in Settings.';
  } else if (err.message && err.message.includes('insufficientPermissions')) {
    statusCode = 403;
    code = 'GOOGLE_PERMISSION_DENIED';
    message = 'Your Google account does not have sufficient permissions to manage this location.';
  }

  // Structured logging
  console.error(`[${new Date().toISOString()}] [${req.id || 'N/A'}] ERROR ${statusCode} ${req.method} ${req.originalUrl}:`, err.message);

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(isProduction ? {} : { stack: err.stack }),
  });
};
