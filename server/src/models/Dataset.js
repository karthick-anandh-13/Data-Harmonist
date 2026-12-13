
import mongoose from "mongoose";

// ==========================================
// 1. FILE SCHEMA
// ==========================================

const fileSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
      trim: true,
    },
    path: {
      type: String,
      required: true,
    },
    mimetype: {
      type: String,
      default: "text/csv",
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// ==========================================
// 2. COLUMN SCHEMA
// ==========================================

const columnSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    dataType: {
      type: String,
      default: "unknown",
      trim: true,
    },
    missingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    uniqueCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

// ==========================================
// 3. DATASET SCHEMA
// ==========================================

const datasetSchema = new mongoose.Schema(
  {
    // Dataset information
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // Original uploaded CSV (never overwritten)
    originalFile: {
      type: fileSchema,
      required: true,
    },

    // Separately stored cleaned CSV
    cleanedFile: {
      type: fileSchema,
      default: null,
    },

    // ======================================
    // ORIGINAL DATASET STATISTICS
    // ======================================

    rowCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    columnCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    columns: {
      type: [columnSchema],
      default: [],
    },

    qualityScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    profile: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },

    // ======================================
    // CLEANED DATASET STATISTICS
    // ======================================

    cleanedRowCount: {
      type: Number,
      default: null,
      min: 0,
    },

    cleanedColumns: {
      type: [columnSchema],
      default: [],
    },

    cleanedProfile: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    cleanedQualityScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    // ======================================
    // PROCESSING STATUS
    // ======================================

    status: {
      type: String,
      enum: [
        "uploaded",
        "analyzing",
        "analyzed",
        "cleaning",
        "cleaned",
        "failed",
      ],
      default: "uploaded",
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
  }
);

// ==========================================
// 4. INDEXES
// ==========================================

// Useful for listing datasets by latest upload.
datasetSchema.index({ createdAt: -1 });

// Useful for filtering datasets by processing status.
datasetSchema.index({ status: 1, createdAt: -1 });

// ==========================================
// 5. MODEL EXPORT
// ==========================================

const Dataset =
  mongoose.models.Dataset ||
  mongoose.model("Dataset", datasetSchema);

export default Dataset;
