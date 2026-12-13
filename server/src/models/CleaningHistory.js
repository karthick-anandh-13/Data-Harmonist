
import mongoose from "mongoose";

// ==========================================
// 1. CLEANING OPERATION SCHEMA
// ==========================================

const operationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        // Data cleaning
        "remove_duplicates",
        "fill_missing",
        "remove_missing",
        "remove_outliers",

        // Data transformations
        "trim_whitespace",
        "normalize_case",
        "standardize_values",

        // Column management
        "rename_column",
        "drop_column",
        "reorder_columns",
        "convert_data_type",
      ],
    },

    column: {
      type: String,
      default: null,
      trim: true,
    },

    method: {
      type: String,
      default: null,
      trim: true,
    },

    // Replacement mappings used in standardization.
    mapping: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Additional operation-specific details.
    // Examples: oldName, newName, targetType, columnOrder.
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    affectedRows: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

// ==========================================
// 2. DATASET METRICS SCHEMA
// ==========================================

const metricsSchema = new mongoose.Schema(
  {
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

    missingCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    duplicateCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    invalidCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    outlierCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    qualityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
  },
  { _id: false }
);

// ==========================================
// 3. CLEANING HISTORY SCHEMA
// ==========================================

const cleaningHistorySchema = new mongoose.Schema(
  {
    datasetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dataset",
      required: true,
      index: true,
    },

    operations: {
      type: [operationSchema],
      required: true,
      validate: {
        validator: (operations) =>
          Array.isArray(operations) &&
          operations.length > 0,
        message: "At least one cleaning operation is required.",
      },
    },

    // Dataset metrics before cleaning.
    beforeMetrics: {
      type: metricsSchema,
      default: () => ({}),
    },

    // Dataset metrics after cleaning.
    afterMetrics: {
      type: metricsSchema,
      default: () => ({}),
    },

    summary: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },

    // Total time taken to execute cleaning.
    executionTimeMs: {
      type: Number,
      default: null,
      min: 0,
    },

    status: {
      type: String,
      enum: ["completed", "failed"],
      default: "completed",
    },
  },
  {
    timestamps: true,
  }
);

// ==========================================
// 4. INDEXES
// ==========================================

// Efficiently retrieve the newest history for a dataset.
cleaningHistorySchema.index({
  datasetId: 1,
  createdAt: -1,
});

// ==========================================
// 5. MODEL EXPORT
// ==========================================

const CleaningHistory =
  mongoose.models.CleaningHistory ||
  mongoose.model("CleaningHistory", cleaningHistorySchema);

export default CleaningHistory;
