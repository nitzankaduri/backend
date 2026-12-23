function errorHandler(err, req, res, next) {
  if (err && err.code === 11000) {
    return res.status(409).json({
      error: 'Conflict',
      message: 'Duplicate record violates unique constraint',
      fields: err.keyValue || undefined,
    });
  }

  const status = err.status || err.statusCode || 500;
  return res.status(status).json({
    error: status === 500 ? 'Internal Server Error' : err.name || 'Error',
    message: err.message || 'An unexpected error occurred',
  });
}

module.exports = errorHandler;
