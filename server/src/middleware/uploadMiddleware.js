
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

// ==========================================
// 1. UPLOAD DIRECTORY
// ==========================================

// Store uploaded CSV files in the server's uploads directory.
const uploadDirectory = path.resolve("uploads");

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

// ==========================================
// 2. CUSTOM UPLOAD ERROR
// ==========================================

const createUploadError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ==========================================
// 3. FILE STORAGE CONFIGURATION
// ==========================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    // Generate a unique server-controlled filename.
    // Never use the original filename as the storage path.
    const uniqueName = `${randomUUID()}.csv`;

    cb(null, uniqueName);
  },
});

// ==========================================
// 4. FILE TYPE VALIDATION
// ==========================================

const fileFilter = (req, file, cb) => {
  const extension = path
    .extname(file.originalname)
    .toLowerCase();

  if (extension !== ".csv") {
    return cb(
      createUploadError(
        "Invalid file format. Only CSV files are allowed."
      )
    );
  }

  const allowedMimeTypes = [
    "text/csv",
    "application/csv",
    "text/comma-separated-values",
    "application/vnd.ms-excel",
  ];

  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      createUploadError(
        "Invalid file type. Only CSV files are allowed."
      )
    );
  }

  cb(null, true);
};

// ==========================================
// 5. MULTER CONFIGURATION
// ==========================================

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 10 * 1024 * 1024, // Maximum 10 MB
    files: 1,                   // One file per request
    fields: 10,                  // Maximum text fields
    fieldSize: 1024 * 1024,      // Maximum 1 MB per field
    parts: 11,                   // Maximum total multipart parts
  },
});

// ==========================================
// 6. EXPORT
// ==========================================

export default upload;
