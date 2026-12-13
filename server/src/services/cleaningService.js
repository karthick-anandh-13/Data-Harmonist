
import fs from "fs/promises";
import Papa from "papaparse";

// ==========================================
// 1. COMMON HELPERS
// ==========================================

const createValidationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const isMissing = (value) =>
  value === null ||
  value === undefined ||
  String(value).trim() === "";

const isNumeric = (value) => {
  if (isMissing(value)) return false;

  const number = Number(value);
  return Number.isFinite(number);
};

// Calculate the mathematical median.
const getMedian = (values) => {
  const sorted = values
    .filter(isNumeric)
    .map(Number)
    .sort((a, b) => a - b);

  if (sorted.length === 0) return null;

  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
};

const getMean = (values) => {
  const numbers = values
    .filter(isNumeric)
    .map(Number);

  if (numbers.length === 0) return null;

  return (
    numbers.reduce((sum, value) => sum + value, 0) /
    numbers.length
  );
};

const getMode = (values) => {
  const counts = new Map();

  for (const value of values) {
    if (!isMissing(value)) {
      const key = String(value).trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }

  if (counts.size === 0) return null;

  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1]
  )[0][0];
};

// ==========================================
// 2. COLUMN VALIDATION
// ==========================================

const isIdentifierColumn = (column) => {
  const normalizedName = column
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();

  const tokens = normalizedName.split(/[^a-z0-9]+/);

  const restrictedNames = [
    "id",
    "uuid",
    "identifier",
    "email",
    "phone",
    "mobile",
    "contact",
    "token",
    "password",
  ];

  return tokens.some((token) =>
    restrictedNames.includes(token)
  );
};

const validateColumn = (column, headers) => {
  if (typeof column !== "string" || !column.trim()) {
    throw createValidationError(
      "Select a valid column for this operation."
    );
  }

  if (!headers.includes(column)) {
    throw createValidationError(
      `Unknown column: ${column}`
    );
  }
};

const detectColumnType = (values) => {
  const nonMissing = values.filter(
    (value) => !isMissing(value)
  );

  if (nonMissing.length === 0) return "empty";

  if (nonMissing.every(isNumeric)) return "number";

  if (
    nonMissing.every((value) =>
      ["true", "false"].includes(
        String(value).toLowerCase()
      )
    )
  ) {
    return "boolean";
  }

  return "string";
};

// ==========================================
// 3. VALUE TRANSFORMATION HELPERS
// ==========================================

const normalizeTextCase = (value, method) => {
  const text = String(value);

  if (method === "lowercase") {
    return text.toLowerCase();
  }

  if (method === "uppercase") {
    return text.toUpperCase();
  }

  if (method === "title_case") {
    return text
      .toLowerCase()
      .replace(/\b\w/g, (character) =>
        character.toUpperCase()
      );
  }

  throw createValidationError(
    "Invalid case method. Use lowercase, uppercase, or title_case."
  );
};

// ==========================================
// 4. COLUMN MANAGEMENT HELPERS
// ==========================================

const validateNewColumnName = (
  newName,
  headers,
  oldName
) => {
  if (
    typeof newName !== "string" ||
    !newName.trim()
  ) {
    throw createValidationError(
      "A valid new column name is required."
    );
  }

  const normalizedName = newName.trim();

  if (
    normalizedName !== oldName &&
    headers.includes(normalizedName)
  ) {
    throw createValidationError(
      `Column "${normalizedName}" already exists.`
    );
  }

  return normalizedName;
};

// ==========================================
// 5. DATA TYPE CONVERSION
// ==========================================

const convertColumnValue = (
  value,
  targetType,
  column
) => {
  if (isMissing(value)) return "";

  const text = String(value).trim();

  if (targetType === "string") {
    return text;
  }

  if (targetType === "number") {
    const numberPattern =
      /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

    if (
      !numberPattern.test(text) ||
      !Number.isFinite(Number(text))
    ) {
      throw createValidationError(
        `Column "${column}" contains an invalid number: "${text}".`
      );
    }

    return String(Number(text));
  }

  if (targetType === "boolean") {
    const normalized = text.toLowerCase();

    if (["true", "1", "yes"].includes(normalized)) {
      return "true";
    }

    if (["false", "0", "no"].includes(normalized)) {
      return "false";
    }

    throw createValidationError(
      `Column "${column}" contains an invalid boolean value: "${text}".`
    );
  }

  if (targetType === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      throw createValidationError(
        `Column "${column}" must use YYYY-MM-DD format.`
      );
    }

    const date = new Date(`${text}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== text
    ) {
      throw createValidationError(
        `Column "${column}" contains an invalid date: "${text}".`
      );
    }

    return text;
  }

  throw createValidationError(
    `Unsupported target data type: ${targetType}.`
  );
};

// ==========================================
// 6. OUTLIER DETECTION
// ==========================================

const getOutlierBounds = (values) => {
  const sorted = values
    .filter(isNumeric)
    .map(Number)
    .sort((a, b) => a - b);

  if (sorted.length < 4) return null;

  const medianOf = (arr) => {
    if (arr.length === 0) return null;

    const middle = Math.floor(arr.length / 2);

    return arr.length % 2 === 0
      ? (arr[middle - 1] + arr[middle]) / 2
      : arr[middle];
  };

  const middle = Math.floor(sorted.length / 2);

  const lower = sorted.slice(0, middle);
  const upper = sorted.slice(
    Math.ceil(sorted.length / 2)
  );

  const q1 = medianOf(lower);
  const q3 = medianOf(upper);

  const iqr = q3 - q1;

  return {
    lower: q1 - 1.5 * iqr,
    upper: q3 + 1.5 * iqr,
  };
};

// ==========================================
// 7. READ ORIGINAL DATASET
// ==========================================

export const readDataset = async (filePath) => {
  const content = await fs.readFile(filePath, "utf8");

  // Remove UTF-8 BOM and normalize line endings.
  const normalizedContent = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n");

  const result = Papa.parse(normalizedContent, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim(),
  });

  if (result.errors.length > 0) {
    throw createValidationError(
      `Unable to read CSV: ${result.errors[0].message}`
    );
  }

  const headers = result.meta.fields || [];

  if (headers.length === 0 || result.data.length === 0) {
    throw createValidationError(
      "CSV must contain headers and at least one data row."
    );
  }

  if (headers.some((header) => !header)) {
    throw createValidationError(
      "CSV contains an empty column name."
    );
  }

  if (new Set(headers).size !== headers.length) {
    throw createValidationError(
      "CSV contains duplicate column names."
    );
  }

  return {
    rows: result.data,
    headers,
  };
};

// ==========================================
// 8. CLEAN AND TRANSFORM DATASET
// ==========================================

export const cleanDataset = (
  originalRows,
  originalHeaders,
  operations
) => {
  if (
    !Array.isArray(originalRows) ||
    !Array.isArray(originalHeaders) ||
    originalHeaders.length === 0
  ) {
    throw createValidationError(
      "Invalid dataset rows or column headers."
    );
  }

  if (
    !Array.isArray(operations) ||
    operations.length === 0
  ) {
    throw createValidationError(
      "Provide at least one cleaning operation."
    );
  }

  if (
    new Set(originalHeaders).size !== originalHeaders.length ||
    originalHeaders.some(
      (header) =>
        typeof header !== "string" || !header.trim()
    )
  ) {
    throw createValidationError(
      "Dataset contains invalid or duplicate column names."
    );
  }

  let headers = [...originalHeaders];

  let rows = originalRows.map((row) => ({ ...row }));

  const operationResults = [];

  for (const operation of operations) {
    if (
      !operation ||
      typeof operation !== "object" ||
      Array.isArray(operation) ||
      typeof operation.type !== "string"
    ) {
      throw createValidationError(
        "Each operation must contain a valid operation type."
      );
    }

    const { type, column, method } = operation;

    let affectedRows = 0;
    const details = {};

    // ======================================
    // A. DATA CLEANING
    // ======================================

    // REMOVE DUPLICATES

    if (type === "remove_duplicates") {
      const seen = new Set();
      const before = rows.length;

      rows = rows.filter((row) => {
        const key = JSON.stringify(
          headers.map((header) =>
            String(row[header] ?? "").trim()
          )
        );

        if (seen.has(key)) return false;

        seen.add(key);
        return true;
      });

      affectedRows = before - rows.length;
      details.removedRows = affectedRows;
    }

    // FILL MISSING VALUES

    else if (type === "fill_missing") {
      validateColumn(column, headers);

      if (isIdentifierColumn(column)) {
        throw createValidationError(
          `Automatic imputation is not allowed for identifier or contact column: ${column}.`
        );
      }

      const values = rows.map((row) => row[column]);
      const columnType = detectColumnType(values);

      let fillValue = null;

      if (columnType === "number") {
        if (!["mean", "median"].includes(method)) {
          throw createValidationError(
            `Numeric column "${column}" requires mean or median imputation.`
          );
        }

        fillValue =
          method === "mean"
            ? getMean(values)
            : getMedian(values);
      } else if (
        ["string", "boolean"].includes(columnType)
      ) {
        if (method !== "mode") {
          throw createValidationError(
            `Categorical column "${column}" requires mode imputation.`
          );
        }

        fillValue = getMode(values);
      } else {
        throw createValidationError(
          `Cannot impute column "${column}" because it contains no valid values.`
        );
      }

      if (fillValue === null) {
        throw createValidationError(
          `No valid replacement value found for column "${column}".`
        );
      }

      for (const row of rows) {
        if (isMissing(row[column])) {
          row[column] = String(fillValue);
          affectedRows++;
        }
      }

      details.fillValue = fillValue;
      details.imputationMethod = method;
    }

    // REMOVE MISSING ROWS

    else if (type === "remove_missing") {
      const before = rows.length;

      rows = rows.filter((row) =>
        headers.every(
          (header) => !isMissing(row[header])
        )
      );

      affectedRows = before - rows.length;
      details.removedRows = affectedRows;
    }

    // REMOVE OUTLIERS

    else if (type === "remove_outliers") {
      validateColumn(column, headers);

      const values = rows.map((row) => row[column]);

      if (
        values
          .filter((value) => !isMissing(value))
          .some((value) => !isNumeric(value))
      ) {
        throw createValidationError(
          `Outlier removal requires a numeric column: ${column}.`
        );
      }

      const bounds = getOutlierBounds(values);

      if (!bounds) {
        throw createValidationError(
          `Not enough numeric values to detect outliers in "${column}".`
        );
      }

      const before = rows.length;

      rows = rows.filter((row) => {
        if (isMissing(row[column])) return true;

        const value = Number(row[column]);

        return (
          value >= bounds.lower &&
          value <= bounds.upper
        );
      });

      affectedRows = before - rows.length;

      details.lowerBound = bounds.lower;
      details.upperBound = bounds.upper;
      details.removedRows = affectedRows;
    }

    // ======================================
    // B. VALUE TRANSFORMATIONS
    // ======================================

    // TRIM WHITESPACE

    else if (type === "trim_whitespace") {
      validateColumn(column, headers);

      for (const row of rows) {
        const value = row[column];

        if (
          typeof value === "string" &&
          value !== value.trim()
        ) {
          row[column] = value.trim();
          affectedRows++;
        }
      }
    }

    // NORMALIZE CASE

    else if (type === "normalize_case") {
      validateColumn(column, headers);

      if (
        !["lowercase", "uppercase", "title_case"].includes(
          method
        )
      ) {
        throw createValidationError(
          "Select lowercase, uppercase, or title_case."
        );
      }

      for (const row of rows) {
        const value = row[column];

        if (isMissing(value)) continue;

        if (typeof value !== "string") {
          throw createValidationError(
            `Case normalization requires a text column: ${column}.`
          );
        }

        const normalizedValue = normalizeTextCase(
          value,
          method
        );

        if (normalizedValue !== value) {
          row[column] = normalizedValue;
          affectedRows++;
        }
      }
    }

    // STANDARDIZE VALUES

    else if (type === "standardize_values") {
      validateColumn(column, headers);

      const mapping = operation.mapping;

      if (
        !mapping ||
        typeof mapping !== "object" ||
        Array.isArray(mapping)
      ) {
        throw createValidationError(
          "Provide a valid value mapping object."
        );
      }

      if (Object.keys(mapping).length === 0) {
        throw createValidationError(
          "Value mapping cannot be empty."
        );
      }

      for (const [sourceValue, targetValue] of Object.entries(
        mapping
      )) {
        if (
          typeof targetValue !== "string" ||
          isMissing(targetValue)
        ) {
          throw createValidationError(
            `Invalid replacement value for "${sourceValue}".`
          );
        }
      }

      for (const row of rows) {
        const currentValue = row[column];

        if (isMissing(currentValue)) continue;

        const key = String(currentValue);

        if (
          Object.prototype.hasOwnProperty.call(
            mapping,
            key
          ) &&
          mapping[key] !== key
        ) {
          row[column] = mapping[key];
          affectedRows++;
        }
      }

      details.mapping = { ...mapping };
    }

    // ======================================
    // C. COLUMN MANAGEMENT
    // ======================================

    // RENAME COLUMN

    else if (type === "rename_column") {
      validateColumn(column, headers);

      const newName = validateNewColumnName(
        operation.newName,
        headers,
        column
      );

      if (newName !== column) {
        rows = rows.map((row) => {
          const updatedRow = { ...row };

          updatedRow[newName] = updatedRow[column];
          delete updatedRow[column];

          return updatedRow;
        });

        headers = headers.map((header) =>
          header === column ? newName : header
        );

        affectedRows = rows.length;
      }

      details.oldName = column;
      details.newName = newName;
    }

    // DROP COLUMN

    else if (type === "drop_column") {
      validateColumn(column, headers);

      if (headers.length <= 1) {
        throw createValidationError(
          "A dataset must contain at least one column."
        );
      }

      rows = rows.map((row) => {
        const updatedRow = { ...row };
        delete updatedRow[column];
        return updatedRow;
      });

      headers = headers.filter(
        (header) => header !== column
      );

      affectedRows = rows.length;
      details.droppedColumn = column;
    }

    // REORDER COLUMNS

    else if (type === "reorder_columns") {
      const requestedColumns = operation.columns;

      if (
        !Array.isArray(requestedColumns) ||
        requestedColumns.length !== headers.length
      ) {
        throw createValidationError(
          "Provide every existing column exactly once to reorder columns."
        );
      }

      const uniqueColumns = new Set(requestedColumns);

      if (
        uniqueColumns.size !== headers.length ||
        requestedColumns.some(
          (header) =>
            typeof header !== "string" ||
            !headers.includes(header)
        )
      ) {
        throw createValidationError(
          "Reordered columns must contain all existing columns exactly once."
        );
      }

      headers = [...requestedColumns];

      rows = rows.map((row) => {
        const reorderedRow = {};

        for (const header of headers) {
          reorderedRow[header] = row[header];
        }

        return reorderedRow;
      });

      affectedRows = rows.length;
      details.columnOrder = [...headers];
    }

    // CONVERT DATA TYPE

    else if (type === "convert_data_type") {
      validateColumn(column, headers);

      const allowedTypes = [
        "string",
        "number",
        "boolean",
        "date",
      ];

      const { targetType } = operation;

      if (!allowedTypes.includes(targetType)) {
        throw createValidationError(
          "Target type must be string, number, boolean, or date."
        );
      }

      // Validate all values before modifying the column.
      const convertedValues = rows.map((row) =>
        convertColumnValue(
          row[column],
          targetType,
          column
        )
      );

      for (let index = 0; index < rows.length; index++) {
        if (
          rows[index][column] !== convertedValues[index]
        ) {
          rows[index][column] = convertedValues[index];
          affectedRows++;
        }
      }

      details.targetType = targetType;
    }

    // UNSUPPORTED OPERATIONS

    else {
      throw createValidationError(
        `Unsupported cleaning operation: ${type}`
      );
    }

    // ======================================
    // D. OPERATION AUDIT HISTORY
    // ======================================

    operationResults.push({
      type,
      column: column || null,
      method: method || null,
      mapping: operation.mapping ?? null,
      details,
      affectedRows,
    });
  }

  return {
    rows,
    headers,
    operationResults,
    originalRowCount: originalRows.length,
    cleanedRowCount: rows.length,
  };
};

// ==========================================
// 9. WRITE CLEANED CSV
// ==========================================

export const writeCleanedCSV = async (
  filePath,
  rows,
  headers = null
) => {
  const csv = headers
    ? Papa.unparse({
        fields: headers,
        data: rows,
      })
    : Papa.unparse(rows);

  await fs.writeFile(filePath, csv, "utf8");
};
