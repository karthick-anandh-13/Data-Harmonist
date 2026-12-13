
import fs from "fs/promises";
import path from "path";

import Dataset from "../models/Dataset.js";
import CleaningHistory from "../models/CleaningHistory.js";

import { analyzeCSV } from "../services/datasetService.js";

import {
  readDataset,
  cleanDataset,
  writeCleanedCSV,
} from "../services/cleaningService.js";

// ==========================================
// COMMON HELPERS
// ==========================================

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const removeFile = async (filePath) => {
  if (!filePath) return;

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("File cleanup failed:", error.message);
    }
  }
};

const safeFileMetadata = (file) => {
  if (!file) return null;

  return {
    filename: file.filename,
    mimetype: file.mimetype,
    size: file.size,
  };
};

// ==========================================
// 1. UPLOAD AND ANALYZE DATASET
// ==========================================

export const uploadDataset = async (req, res, next) => {
  let uploadedFilePath;

  try {
    if (!req.file) {
      throw createError("Please upload a CSV file.");
    }

    uploadedFilePath = req.file.path;

    const analysis = await analyzeCSV(uploadedFilePath);

    const dataset = await Dataset.create({
      name: req.body.name?.trim() || req.file.originalname,

      originalFile: {
        filename: req.file.originalname,
        path: uploadedFilePath,
        mimetype: req.file.mimetype,
        size: req.file.size,
      },

      rowCount: analysis.rowCount,
      columnCount: analysis.columnCount,
      columns: analysis.columns,
      profile: analysis.profile,
      qualityScore: analysis.qualityScore,
      status: "analyzed",
    });

    return res.status(201).json({
      success: true,
      message: "Dataset uploaded and analyzed successfully.",
      data: {
        ...dataset.toObject(),
        originalFile: safeFileMetadata(dataset.originalFile),
      },
    });
  } catch (error) {
    await removeFile(uploadedFilePath);
    next(error);
  }
};

// ==========================================
// 2. GET DATASET PROFILE
// ==========================================

export const getDatasetProfile = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);

    if (!dataset) {
      throw createError("Dataset not found.", 404);
    }

    const useCleaned = Boolean(dataset.cleanedProfile);

    const profile = useCleaned
      ? dataset.cleanedProfile
      : dataset.profile;

    return res.status(200).json({
      success: true,

      data: {
        id: dataset._id,
        name: dataset.name,

        rowCount: useCleaned
          ? dataset.cleanedRowCount
          : dataset.rowCount,

        columnCount: useCleaned
          ? dataset.cleanedColumns?.length ?? dataset.columnCount
          : dataset.columnCount,

        qualityScore: useCleaned
          ? dataset.cleanedQualityScore
          : dataset.qualityScore,

        originalQualityScore: dataset.qualityScore,
        cleanedQualityScore: dataset.cleanedQualityScore,

        columns: profile?.columnDetails || [],

        summary: {
          missingCount: profile?.missingCount ?? 0,
          duplicateCount: profile?.duplicateCount ?? 0,
          invalidCount: profile?.invalidCount ?? 0,
          outlierCount: profile?.outlierCount ?? 0,
        },

        qualityBreakdown: {
          completeness: profile?.completenessScore ?? 0,
          uniqueness: profile?.uniquenessScore ?? 0,
          validity: profile?.validityScore ?? 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 3. PREPARE DATASET FOR CLEANING
// ==========================================

const prepareCleaning = async (datasetId, operations) => {
  if (!Array.isArray(operations) || operations.length === 0) {
    throw createError("Provide at least one cleaning operation.");
  }

  const dataset = await Dataset.findById(datasetId);

  if (!dataset) {
    throw createError("Dataset not found.", 404);
  }

  if (!dataset.originalFile?.path) {
    throw createError("Original dataset file is unavailable.", 404);
  }

  // Always read the original file.
  // Never use the previously cleaned file as input.
  const { rows, headers } = await readDataset(
    dataset.originalFile.path
  );

  const result = cleanDataset(rows, headers, operations);

  return { dataset, result };
};

// ==========================================
// 4. PREVIEW CLEANING
// ==========================================

export const previewCleaning = async (req, res, next) => {
  try {
    const { dataset, result } = await prepareCleaning(
      req.params.id,
      req.body?.operations
    );

    return res.status(200).json({
      success: true,
      message: "Cleaning preview generated successfully.",

      data: {
        datasetId: dataset._id,

        originalRowCount: result.originalRowCount,
        previewRowCount: result.cleanedRowCount,

        originalColumnCount: dataset.columnCount,
        previewColumnCount: result.headers.length,

        rowsRemoved:
          result.originalRowCount - result.cleanedRowCount,

        headers: result.headers,
        operations: result.operationResults,

        preview: result.rows.slice(0, 10),
      },
    });
  } catch (error) {
    next(error);
  }
};


 // ==========================================
 // 5. EXECUTE CLEANING
 // ==========================================

export const cleanDatasetController = async (req, res, next) => {
  let cleanedFilePath;
  let createdHistoryId;

  const startTime = Date.now();

  try {
    const { dataset, result } = await prepareCleaning(
      req.params.id,
      req.body?.operations
    );

    // Remember the previous cleaned file.
    const previousCleanedFilePath = dataset.cleanedFile?.path;

    const filename = `cleaned-${dataset._id}-${Date.now()}.csv`;

    cleanedFilePath = path.resolve("uploads", filename);

    // Write transformed data with updated headers.
    await writeCleanedCSV(
      cleanedFilePath,
      result.rows,
      result.headers
    );

    // Analyze the actual generated CSV.
    const cleanedAnalysis = await analyzeCSV(cleanedFilePath);

    const executionTimeMs = Date.now() - startTime;

    // ==========================================
    // CREATE CLEANING HISTORY
    // ==========================================

    const history = await CleaningHistory.create({
      datasetId: dataset._id,

      operations: result.operationResults,

      // Metrics before cleaning.
      beforeMetrics: {
        rowCount: result.originalRowCount,
        columnCount: dataset.columnCount,
        missingCount: dataset.profile?.missingCount ?? 0,
        duplicateCount: dataset.profile?.duplicateCount ?? 0,
        invalidCount: dataset.profile?.invalidCount ?? 0,
        outlierCount: dataset.profile?.outlierCount ?? 0,
        qualityScore: dataset.qualityScore,
      },

      // Metrics after cleaning.
      afterMetrics: {
        rowCount: cleanedAnalysis.rowCount,
        columnCount: cleanedAnalysis.columnCount,
        missingCount: cleanedAnalysis.profile.missingCount,
        duplicateCount: cleanedAnalysis.profile.duplicateCount,
        invalidCount: cleanedAnalysis.profile.invalidCount,
        outlierCount: cleanedAnalysis.profile.outlierCount,
        qualityScore: cleanedAnalysis.qualityScore,
      },

      summary:
        "Dataset cleaning and transformation completed successfully.",

      executionTimeMs,
      status: "completed",
    });

    createdHistoryId = history._id;

    // ==========================================
    // UPDATE DATASET
    // ==========================================

    dataset.cleanedFile = {
      filename,
      path: cleanedFilePath,
      mimetype: "text/csv",
      size: (await fs.stat(cleanedFilePath)).size,
    };

    dataset.cleanedRowCount = cleanedAnalysis.rowCount;
    dataset.cleanedColumns = cleanedAnalysis.columns;
    dataset.cleanedProfile = cleanedAnalysis.profile;
    dataset.cleanedQualityScore = cleanedAnalysis.qualityScore;
    dataset.status = "cleaned";

    await dataset.save();

    // Delete previous cleaned file only after saving succeeds.
    if (
      previousCleanedFilePath &&
      previousCleanedFilePath !== cleanedFilePath
    ) {
      await removeFile(previousCleanedFilePath);
    }

    // ==========================================
    // SUCCESS RESPONSE
    // ==========================================

    return res.status(200).json({
      success: true,
      message: "Dataset cleaned and transformed successfully.",

      data: {
        datasetId: dataset._id,

        cleanedFile: safeFileMetadata(dataset.cleanedFile),

        originalRowCount: result.originalRowCount,
        cleanedRowCount: cleanedAnalysis.rowCount,

        originalColumnCount: dataset.columnCount,
        cleanedColumnCount: cleanedAnalysis.columnCount,

        originalQualityScore: dataset.qualityScore,
        cleanedQualityScore: cleanedAnalysis.qualityScore,

        qualityImprovement:
          cleanedAnalysis.qualityScore - dataset.qualityScore,

        cleanedProfile: cleanedAnalysis.profile,

        headers: result.headers,
        operations: result.operationResults,

        executionTimeMs,

        historyId: history._id,
      },
    });
  } catch (error) {
    // Remove history if dataset persistence fails.
    if (createdHistoryId) {
      await CleaningHistory.findByIdAndDelete(
        createdHistoryId
      ).catch((cleanupError) => {
        console.error(
          "History rollback failed:",
          cleanupError.message
        );
      });
    }

    // Remove incomplete cleaned output.
    await removeFile(cleanedFilePath);

    next(error);
  }
};

// ==========================================
// 6. GET ALL DATASETS
// Pagination + Search + Filtering + Sorting
// ==========================================

export const getAllDatasets = async (req, res, next) => {
  try {
    const {
      page = "1",
      limit = "10",
      search = "",
      status,
      sortBy = "createdAt",
      order = "desc",
    } = req.query;

    // Validate query parameter types.
    if (
      typeof page !== "string" ||
      typeof limit !== "string" ||
      typeof search !== "string" ||
      typeof sortBy !== "string" ||
      typeof order !== "string"
    ) {
      throw createError("Invalid query parameters.");
    }

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    if (
      !Number.isInteger(parsedPage) ||
      parsedPage < 1
    ) {
      throw createError("Page must be a positive integer.");
    }

    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > 100
    ) {
      throw createError("Limit must be between 1 and 100.");
    }

    const allowedSortFields = [
      "createdAt",
      "name",
      "qualityScore",
      "rowCount",
    ];

    if (!allowedSortFields.includes(sortBy)) {
      throw createError("Invalid sort field.");
    }

    if (!["asc", "desc"].includes(order)) {
      throw createError("Sort order must be asc or desc.");
    }

    const allowedStatuses = [
      "uploaded",
      "analyzing",
      "analyzed",
      "cleaning",
      "cleaned",
      "failed",
    ];

    const filter = {};

    if (search.trim()) {
      const escapedSearch = search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.name = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    if (status) {
      if (
        typeof status !== "string" ||
        !allowedStatuses.includes(status)
      ) {
        throw createError("Invalid dataset status.");
      }

      filter.status = status;
    }

    const totalRecords = await Dataset.countDocuments(filter);

    const datasets = await Dataset.find(filter)
      .select("-profile -cleanedProfile -originalFile.path -cleanedFile.path")
      .sort({
        [sortBy]: order === "asc" ? 1 : -1,
      })
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit)
      .lean();

    const totalPages = Math.ceil(totalRecords / parsedLimit);

    return res.status(200).json({
      success: true,
      data: datasets,

      pagination: {
        totalRecords,
        currentPage: parsedPage,
        totalPages,
        pageSize: parsedLimit,

        hasNextPage: parsedPage < totalPages,
        hasPreviousPage: parsedPage > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 7. GET SINGLE DATASET
// ==========================================

export const getDatasetById = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id)
      .select("-originalFile.path -cleanedFile.path")
      .lean();

    if (!dataset) {
      throw createError("Dataset not found.", 404);
    }

    return res.status(200).json({
      success: true,
      data: dataset,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 8. GET CLEANING HISTORY
// ==========================================

export const getCleaningHistory = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id)
      .select("_id");

    if (!dataset) {
      throw createError("Dataset not found.", 404);
    }

    const history = await CleaningHistory.find({
      datasetId: dataset._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 9. EXPORT CLEANED DATASET
// ==========================================

export const exportCleanedDataset = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);

    if (!dataset) {
      throw createError("Dataset not found.", 404);
    }

    if (!dataset.cleanedFile?.path) {
      throw createError(
        "No cleaned file is available for this dataset.",
        404
      );
    }

    return res.download(
      dataset.cleanedFile.path,
      dataset.cleanedFile.filename,
      (error) => {
        if (error && !res.headersSent) {
          next(error);
        }
      }
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 10. DELETE DATASET
// ==========================================

export const deleteDataset = async (req, res, next) => {
  try {
    const dataset = await Dataset.findById(req.params.id);

    if (!dataset) {
      throw createError("Dataset not found.", 404);
    }

    const filePaths = [
      dataset.originalFile?.path,
      dataset.cleanedFile?.path,
    ].filter(Boolean);

    // Remove database records first.
    await CleaningHistory.deleteMany({
      datasetId: dataset._id,
    });

    await dataset.deleteOne();

    // Clean up files after database deletion.
    await Promise.all(
      filePaths.map((filePath) => removeFile(filePath))
    );

    return res.status(200).json({
      success: true,
      message: "Dataset and associated files deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
