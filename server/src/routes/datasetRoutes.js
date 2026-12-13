
import express from "express";
import upload from "../middleware/uploadMiddleware.js";

import {
  uploadDataset,
  getDatasetProfile,
  previewCleaning,
  cleanDatasetController,
  getAllDatasets,
  getDatasetById,
  getCleaningHistory,
  exportCleanedDataset,
  deleteDataset,
} from "../controllers/datasetController.js";

const router = express.Router();

// ==========================================
// 1. DATASET COLLECTION
// ==========================================

// Get all datasets with pagination, search and filters
router.get("/", getAllDatasets);

// Upload a CSV dataset
router.post("/upload", upload.single("file"), uploadDataset);

// ==========================================
// 2. DATASET OPERATIONS
// ==========================================

// Get dataset profile
router.get("/:id/profile", getDatasetProfile);

// Get cleaning history
router.get("/:id/history", getCleaningHistory);

// Export cleaned dataset
router.get("/:id/export", exportCleanedDataset);

// Delete dataset and associated files
router.delete("/:id", deleteDataset);

// Get individual dataset details
router.get("/:id", getDatasetById);

// ==========================================
// 3. DATA CLEANING
// ==========================================

// Preview cleaning operations without saving changes
router.post("/:id/clean/preview", previewCleaning);

// Apply cleaning and save the cleaned dataset
router.post("/:id/clean", cleanDatasetController);

export default router;
