
import fs from "fs/promises";
import Papa from "papaparse";

const isMissing = (value) =>
  value === null ||
  value === undefined ||
  String(value).trim() === "";

const isNumeric = (value) =>
  !isMissing(value) &&
  Number.isFinite(Number(value));

const median = (values) => {
  if (values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const detectDataType = (values) => {
  const nonEmpty = values.filter((value) => !isMissing(value));

  if (nonEmpty.length === 0) return "empty";

  if (nonEmpty.every(isNumeric)) return "number";

  if (
    nonEmpty.every((value) =>
      ["true", "false"].includes(String(value).toLowerCase())
    )
  ) {
    return "boolean";
  }

  const dateValues = nonEmpty.filter(
    (value) => !Number.isNaN(Date.parse(value))
  );

  if (dateValues.length === nonEmpty.length) return "date";

  if (nonEmpty.some(isNumeric)) return "mixed";

  return "string";
};

const analyzeNumericColumn = (values) => {
  const numbers = values
    .filter(isNumeric)
    .map(Number);

  if (numbers.length === 0) {
    return {
      min: null,
      max: null,
      mean: null,
      median: null,
      outlierCount: 0,
    };
  }

  const sorted = [...numbers].sort((a, b) => a - b);

  const q1 = median(sorted.slice(0, Math.floor(sorted.length / 2)));

  const upperHalfStart = Math.ceil(sorted.length / 2);
  const q3 = median(sorted.slice(upperHalfStart));

  let outlierCount = 0;

  if (q1 !== null && q3 !== null) {
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    outlierCount = numbers.filter(
      (value) => value < lowerBound || value > upperBound
    ).length;
  }

  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean: Number(
      (numbers.reduce((sum, value) => sum + value, 0) / numbers.length).toFixed(2)
    ),
    median: median(sorted),
    outlierCount,
  };
};

const isValidEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());

export const analyzeCSV = async (filePath) => {
  const content = await fs.readFile(filePath, "utf8");

  const result = Papa.parse(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim(),
    dynamicTyping: false,
  });

  if (result.errors.length > 0) {
    throw new Error(
      `CSV parsing failed: ${result.errors[0].message}`
    );
  }

  const rows = result.data;
  const headers = result.meta.fields || [];

  if (headers.length === 0 || rows.length === 0) {
    throw new Error(
      "CSV must contain headers and at least one data row."
    );
  }

  if (headers.some((header) => !header)) {
    throw new Error("CSV contains an empty column name.");
  }

  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV contains duplicate column names.");
  }

  // 1. Detect duplicate rows
  const seenRows = new Set();
  let duplicateCount = 0;

  for (const row of rows) {
    const rowKey = JSON.stringify(
      headers.map((header) => String(row[header] ?? "").trim())
    );

    if (seenRows.has(rowKey)) {
      duplicateCount++;
    } else {
      seenRows.add(rowKey);
    }
  }

  // 2. Analyze individual columns
  const columnDetails = headers.map((name) => {
    const values = rows.map((row) => row[name]);
    const nonMissing = values.filter((value) => !isMissing(value));

    const missingCount = values.length - nonMissing.length;
    const dataType = detectDataType(values);

    const numericValues = nonMissing.filter(isNumeric);
    const numericInvalidCount =
      dataType === "mixed"
        ? nonMissing.length - numericValues.length
        : 0;

    const emailInvalidCount = name.toLowerCase().includes("email")
      ? nonMissing.filter((value) => !isValidEmail(value)).length
      : 0;

    const numericStats =
      dataType === "number" || dataType === "mixed"
        ? analyzeNumericColumn(values)
        : null;

    return {
      name,
      dataType,
      missingCount,
      uniqueCount: new Set(nonMissing.map(String)).size,
      invalidCount: Math.max(numericInvalidCount, emailInvalidCount),
      statistics: numericStats,
    };
  });

  // 3. Calculate overall metrics
  const totalCells = rows.length * headers.length;

  const missingCount = columnDetails.reduce(
    (sum, column) => sum + column.missingCount,
    0
  );

  const invalidCount = columnDetails.reduce(
    (sum, column) => sum + column.invalidCount,
    0
  );

  const outlierCount = columnDetails.reduce(
    (sum, column) =>
      sum + (column.statistics?.outlierCount || 0),
    0
  );

  const completenessScore =
    totalCells === 0
      ? 100
      : ((totalCells - missingCount) / totalCells) * 100;

  const uniquenessScore =
    rows.length === 0
      ? 100
      : ((rows.length - duplicateCount) / rows.length) * 100;

  const validityScore =
    totalCells === 0
      ? 100
      : ((totalCells - invalidCount) / totalCells) * 100;

  // Weighted score: completeness 40%, uniqueness 30%, validity 30%.
  const qualityScore = Number(
    (
      completenessScore * 0.4 +
      uniquenessScore * 0.3 +
      validityScore * 0.3
    ).toFixed(2)
  );

  return {
    rows,
    rowCount: rows.length,
    columnCount: headers.length,
    columns: columnDetails.map((column) => ({
      name: column.name,
      dataType: column.dataType,
      missingCount: column.missingCount,
      uniqueCount: column.uniqueCount,
    })),
    profile: {
      missingCount,
      duplicateCount,
      invalidCount,
      outlierCount,
      completenessScore: Number(completenessScore.toFixed(2)),
      uniquenessScore: Number(uniquenessScore.toFixed(2)),
      validityScore: Number(validityScore.toFixed(2)),
      columnDetails,
    },
    qualityScore,
  };
};
