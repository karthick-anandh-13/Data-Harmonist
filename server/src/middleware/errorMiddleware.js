
export const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error("Application Error:", err);

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";
  let errors = [];

  // 1. Invalid JSON request body
  if (
    err instanceof SyntaxError &&
    (err.status === 400 || err.type === "entity.parse.failed")
  ) {
    statusCode = 400;
    message = "Invalid JSON request body.";
  }

  // 2. Mongoose validation errors
  else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Request validation failed.";

    errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  }

  // 3. Invalid MongoDB ObjectId
  else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier.";
  }

  // 4. Duplicate MongoDB records
  else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0];

    message = duplicateField
      ? `A record with this ${duplicateField} already exists.`
      : "Duplicate record.";
  }

  // 5. Multer upload errors
  else if (err.name === "MulterError") {
    statusCode = 400;

    switch (err.code) {
      case "LIMIT_FILE_SIZE":
        statusCode = 413;
        message = "File size exceeds the 10 MB limit.";
        break;

      case "LIMIT_FILE_COUNT":
        message = "Only one file can be uploaded at a time.";
        break;

      case "LIMIT_UNEXPECTED_FILE":
        message = "Unexpected file field. Use the field name 'file'.";
        break;

      case "LIMIT_FIELD_COUNT":
        message = "Too many form fields.";
        break;

      case "LIMIT_FIELD_VALUE":
        message = "Form field value exceeds the allowed size.";
        break;

      case "LIMIT_PART_COUNT":
        message = "Too many multipart form parts.";
        break;

      default:
        message = "File upload failed.";
    }
  }

  // 6. CSV and custom validation errors
  else if (
    err.message?.includes("Only CSV files are allowed") ||
    err.message?.includes("CSV parsing failed") ||
    err.message?.includes("CSV must contain") ||
    err.message?.includes("Invalid CSV")
  ) {
    statusCode = 400;
    message = err.message;
  }

  // 7. Unknown server errors
  if (statusCode >= 500) {
    statusCode = 500;
    message =
      process.env.NODE_ENV === "production"
        ? "Internal server error."
        : err.message || "Internal server error.";
  }

  // 8. Standard API error response
  res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
};
