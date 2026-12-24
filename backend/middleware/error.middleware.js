const { logServerError } = require("../utils/monitoring");

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
}

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  if (process.env.NODE_ENV !== "test") console.error(err);
  if (statusCode >= 500) logServerError(err, req, statusCode);
  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : err.message,
  });
}

module.exports = { notFound, errorHandler };
