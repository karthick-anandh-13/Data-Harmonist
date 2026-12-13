
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Database,
  Eye,
  FileSpreadsheet,
  FileUp,
  History,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Star,
  UploadCloud,
  WandSparkles,
  X,
} from 'lucide-react';

// ==========================================
// 1. API CONFIGURATION
// ==========================================

const API =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API}${path}`, options);
  } catch {
    throw new Error(
      'Cannot connect to the backend. Make sure the server is running.'
    );
  }

  const contentType = response.headers.get('content-type') || '';

  const payload = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new Error(
      payload?.message || `Request failed (${response.status})`
    );
  }

  return payload;
}

// ==========================================
// 2. COMMON HELPERS
// ==========================================

const asNumber = (value, fallback = 0) => {
  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
};

const formatDate = (value) => {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const fileName = (dataset) =>
  dataset?.originalFile?.filename ||
  dataset?.name ||
  'Untitled dataset';

const isCleaned = (dataset) =>
  dataset?.status === 'cleaned' ||
  Boolean(dataset?.cleanedFile);

const scoreOf = (dataset) => {
  if (isCleaned(dataset)) {
    return asNumber(
      dataset?.cleanedQualityScore,
      asNumber(dataset?.qualityScore)
    );
  }

  return asNumber(dataset?.qualityScore);
};

const rowsOf = (dataset) => {
  if (isCleaned(dataset)) {
    return asNumber(
      dataset?.cleanedRowCount,
      asNumber(dataset?.rowCount)
    );
  }

  return asNumber(dataset?.rowCount);
};

const originalRowsOf = (dataset) =>
  asNumber(dataset?.rowCount);

const originalColumnsOf = (dataset) =>
  Array.isArray(dataset?.columns)
    ? dataset.columns.length
    : asNumber(dataset?.columnCount);

const originalScoreOf = (dataset) =>
  asNumber(dataset?.qualityScore);

const columnsOf = (dataset) => {
  if (
    isCleaned(dataset) &&
    Array.isArray(dataset?.cleanedColumns)
  ) {
    return dataset.cleanedColumns.length;
  }

  return asNumber(dataset?.columnCount);
};

const getProfileScore = (profile, key) =>
  asNumber(profile?.qualityBreakdown?.[key], 0);

const getPreviewRows = (preview) => {
  if (Array.isArray(preview?.preview)) {
    return preview.preview;
  }

  if (Array.isArray(preview?.previewRows)) {
    return preview.previewRows;
  }

  if (Array.isArray(preview?.rows)) {
    return preview.rows;
  }

  return [];
};

const getPreviewOperations = (preview) => {
  if (Array.isArray(preview?.operations)) {
    return preview.operations;
  }

  if (Array.isArray(preview?.operationResults)) {
    return preview.operationResults;
  }

  return [];
};

const OPERATION_OPTIONS = [
  {
    type: 'remove_duplicates',
    title: 'Remove duplicate rows',
    desc: 'Keep the first occurrence of each identical row.',
  },
  {
    type: 'fill_missing',
    title: 'Fill missing values',
    desc: 'Use mean, median, or mode for a selected column.',
  },
  {
    type: 'remove_missing',
    title: 'Remove rows with missing values',
    desc: 'Remove rows containing one or more empty cells.',
  },
  {
    type: 'remove_outliers',
    title: 'Remove numeric outliers',
    desc: 'Filter numeric values outside the IQR bounds.',
  },
  {
    type: 'trim_whitespace',
    title: 'Trim whitespace',
    desc: 'Remove leading and trailing whitespace from a column.',
  },
  {
    type: 'normalize_case',
    title: 'Normalize case',
    desc: 'Convert text in a selected column to a chosen case.',
  },
  {
    type: 'standardize_values',
    title: 'Standardize values',
    desc: 'Replace exact values using a JSON mapping.',
  },
  {
    type: 'rename_column',
    title: 'Rename a column',
    desc: 'Change the name of an existing column.',
  },
  {
    type: 'drop_column',
    title: 'Drop a column',
    desc: 'Remove one column from the dataset.',
  },
  {
    type: 'reorder_columns',
    title: 'Reorder columns',
    desc: 'Provide every existing column in the desired order.',
  },
  {
    type: 'convert_data_type',
    title: 'Convert data type',
    desc: 'Convert a column to string, number, boolean, or date.',
  },
];

const createOperation = (type) => {
  const operation = { type };

  if (type === 'fill_missing') {
    operation.column = '';
    operation.method = 'median';
  } else if (type === 'remove_outliers') {
    operation.column = '';
  } else if (type === 'trim_whitespace') {
    operation.column = '';
  } else if (type === 'normalize_case') {
    operation.column = '';
    operation.method = 'lowercase';
  } else if (type === 'standardize_values') {
    operation.column = '';
    operation.mappingText = '{}';
  } else if (type === 'rename_column') {
    operation.column = '';
    operation.newName = '';
  } else if (type === 'drop_column') {
    operation.column = '';
  } else if (type === 'reorder_columns') {
    operation.columnOrderText = '';
  } else if (type === 'convert_data_type') {
    operation.column = '';
    operation.targetType = 'string';
  }

  return operation;
};

const buildOperationPayload = (operation) => {
  const payload = { type: operation.type };

  if (
    [
      'fill_missing',
      'remove_outliers',
      'trim_whitespace',
      'normalize_case',
      'standardize_values',
      'rename_column',
      'drop_column',
      'convert_data_type',
    ].includes(operation.type)
  ) {
    payload.column = operation.column;
  }

  if (operation.type === 'fill_missing') {
    payload.method = operation.method;
  }

  if (operation.type === 'normalize_case') {
    payload.method = operation.method;
  }

  if (operation.type === 'standardize_values') {
    let mapping;

    try {
      mapping = JSON.parse(operation.mappingText || '{}');
    } catch {
      throw new Error(
        'Value mapping must be a valid JSON object.'
      );
    }

    if (
      !mapping ||
      typeof mapping !== 'object' ||
      Array.isArray(mapping)
    ) {
      throw new Error(
        'Value mapping must be a valid JSON object.'
      );
    }

    payload.mapping = mapping;
  }

  if (operation.type === 'rename_column') {
    payload.newName = operation.newName;
  }

  if (operation.type === 'reorder_columns') {
    payload.columns = operation.columnOrderText
      .split(',')
      .map((column) => column.trim())
      .filter(Boolean);
  }

  if (operation.type === 'convert_data_type') {
    payload.targetType = operation.targetType;
  }

  return payload;
};

// ==========================================
// 3. BRAND
// ==========================================

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <span />
        <span />
        <span />
      </span>

      <span>
        Data<span className="brand-aqua">Harmonist</span>
      </span>
    </div>
  );
}

// ==========================================
// 4. METRIC CARD
// ==========================================

function MetricCard({ icon: Icon, label, value, hint }) {
  return (
    <article className="metric-card">
      <div className="metric-icon">
        <Icon size={23} strokeWidth={2.2} />
      </div>

      <div className="metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{hint}</small>
      </div>

      <ArrowRight className="metric-arrow" size={18} />
    </article>
  );
}

// ==========================================
// 5. QUALITY RING
// ==========================================

function QualityRing({ score }) {
  const safe = Math.max(0, Math.min(100, asNumber(score)));

  return (
    <div
      className="quality-ring"
      style={{
        '--score': `${safe * 3.6}deg`,
      }}
    >
      <div className="ring-inner">
        <strong>{Math.round(safe)}%</strong>
        <span>Quality Score</span>
      </div>
    </div>
  );
}

// ==========================================
// 6. QUALITY TREND CHART
// ==========================================

function TrendChart({ datasets, rangeDays }) {
  const [now] = useState(() => Date.now());

  const points = [...datasets]
    .filter((dataset) => {
      if (!dataset.createdAt) return false;

      const createdAt = new Date(dataset.createdAt).getTime();

      if (!Number.isFinite(createdAt)) return false;

      if (rangeDays === 0) return true;

      const cutoff =
        now - rangeDays * 24 * 60 * 60 * 1000;

      return createdAt >= cutoff;
    })
    .sort(
      (a, b) =>
        new Date(a.createdAt) - new Date(b.createdAt)
    );

  if (points.length < 2) {
    return (
      <div className="chart-empty">
        <Activity size={23} />
        <span>
          Upload and analyze more datasets in this period to build your quality trend.
        </span>
      </div>
    );
  }

  const width = 520;
  const height = 170;
  const left = 34;
  const top = 14;
  const bottom = 30;

  const values = points.map((dataset) => scoreOf(dataset));

  const min = Math.max(
    0,
    Math.floor((Math.min(...values) - 10) / 10) * 10
  );

  const max = Math.min(
    100,
    Math.ceil((Math.max(...values) + 5) / 10) * 10 || 100
  );

  const range = Math.max(10, max - min);

  const coords = points.map((dataset, index) => ({
    x:
      left +
      (index * (width - left - 10)) /
        Math.max(1, points.length - 1),

    y:
      top +
      ((max - scoreOf(dataset)) / range) *
        (height - top - bottom),
  }));

  const line = coords
    .map((point) => `${point.x},${point.y}`)
    .join(' ');

  const area = `${coords[0].x},${height - bottom} ${line} ${
    coords[coords.length - 1].x
  },${height - bottom}`;

  return (
    <div className="chart-wrap">
      <div className="chart-axis">
        <span>{max}%</span>
        <span>{Math.round((max + min) / 2)}%</span>
        <span>{min}%</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Quality scores across dataset uploads"
      >
        <defs>
          <linearGradient
            id="trendFill"
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#00bfae"
              stopOpacity=".25"
            />
            <stop
              offset="100%"
              stopColor="#00bfae"
              stopOpacity=".02"
            />
          </linearGradient>
        </defs>

        {[0, 1, 2].map((index) => (
          <line
            key={index}
            x1={left}
            x2={width - 8}
            y1={top + (index * (height - top - bottom)) / 2}
            y2={top + (index * (height - top - bottom)) / 2}
            className="chart-grid"
          />
        ))}

        <polygon points={area} fill="url(#trendFill)" />

        <polyline points={line} className="chart-line" />

        {coords.map((point, index) => (
          <circle
            key={points[index]._id || index}
            cx={point.x}
            cy={point.y}
            r="4.5"
            className="chart-dot"
          >
            <title>{Math.round(values[index])}%</title>
          </circle>
        ))}
      </svg>

      <div className="chart-labels">
        {points.map((point, index) => (
          <span key={point._id || index}>
            {new Date(point.createdAt).toLocaleDateString(
              undefined,
              { weekday: 'short' }
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 7. MODAL
// ==========================================

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section className={`modal ${wide ? 'modal-wide' : ''}`}>
        <header className="modal-header">
          <h2>{title}</h2>

          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </header>

        {children}
      </section>
    </div>
  );
}

// ==========================================
// 8. MAIN APPLICATION
// ==========================================

export default function App() {
  // ----------------------------------------
  // STATE
  // ----------------------------------------

  const [datasets, setDatasets] = useState([]);
  const [selected, setSelected] = useState(null);

  const [history, setHistory] = useState([]);
  const [preview, setPreview] = useState(null);

  const [operations, setOperations] = useState([
    createOperation('remove_duplicates'),
  ]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modal, setModal] = useState('');

  const [profile, setProfile] = useState(null);
  const [latestProfile, setLatestProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [latestProfileLoading, setLatestProfileLoading] =
    useState(false);
  const [profileError, setProfileError] = useState('');

  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  // 7, 30, 90 or 0 (all uploads)
  const [trendRange, setTrendRange] = useState('7');

  const fileInput = useRef(null);
  const initialLoadRef = useRef(false);
  const profileRequestRef = useRef(0);
  const historyRequestRef = useRef(0);

  // ----------------------------------------
  // LOAD / REFRESH DATASETS
  // ----------------------------------------

  const loadDatasets = useCallback(async (options = {}) => {
    setRefreshing(true);

    try {
      setError('');

      const firstResult = await request(
        '/datasets?limit=100&page=1'
      );

      const firstPage = Array.isArray(firstResult?.data)
        ? firstResult.data
        : [];

      const totalPages = asNumber(
        firstResult?.pagination?.totalPages,
        1
      );

      const remainingPages = [];

      for (
        let page = 2;
        page <= totalPages;
        page++
      ) {
        const result = await request(
          `/datasets?limit=100&page=${page}`
        );

        if (Array.isArray(result?.data)) {
          remainingPages.push(...result.data);
        }
      }

      setDatasets([...firstPage, ...remainingPages]);

      if (options.showNotice) {
        setNotice('Workspace synced successfully.');
      }

      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (initialLoadRef.current) return;

    initialLoadRef.current = true;
    loadDatasets();
  }, [loadDatasets]);

  // ----------------------------------------
  // LATEST DATASET
  // ----------------------------------------

  const latest = useMemo(() => {
    return [...datasets].sort(
      (a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
    )[0];
  }, [datasets]);

  const latestProfileForDisplay = latest?._id
    ? latestProfile
    : null;

  const latestProfileLoadingForDisplay = latest?._id
    ? latestProfileLoading
    : false;

  // ----------------------------------------
  // LOAD LATEST DATASET PROFILE
  // ----------------------------------------

  useEffect(() => {
    if (!latest?._id) return;

    let active = true;

    const loadLatestProfile = async () => {
      setLatestProfileLoading(true);

      try {
        const result = await request(
          `/datasets/${latest._id}/profile`
        );

        if (active) {
          setLatestProfile(result?.data || result);
        }
      } catch {
        if (active) {
          setLatestProfile(null);
          setError(
            'Unable to load the latest dataset profile.'
          );
        }
      } finally {
        if (active) {
          setLatestProfileLoading(false);
        }
      }
    };

    loadLatestProfile();

    return () => {
      active = false;
    };
  }, [latest?._id, latest?.status]);

  // ----------------------------------------
  // DASHBOARD STATISTICS
  // ----------------------------------------

  const averageScore = datasets.length
    ? Math.round(
        datasets.reduce(
          (sum, dataset) => sum + scoreOf(dataset),
          0
        ) / datasets.length
      )
    : 0;

  const cleanedCount = datasets.filter(
    (dataset) => isCleaned(dataset)
  ).length;

  const completeness = getProfileScore(
    latestProfileForDisplay,
    'completeness'
  );

  const uniqueness = getProfileScore(
    latestProfileForDisplay,
    'uniqueness'
  );

  const validity = getProfileScore(
    latestProfileForDisplay,
    'validity'
  );

  // ----------------------------------------
  // UPLOAD DATASET
  // ----------------------------------------

  const uploadFile = async (file) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please choose a CSV file.');
      return;
    }

    const allowedMimeTypes = [
      'text/csv',
      'application/csv',
      'text/comma-separated-values',
      'application/vnd.ms-excel',
    ];

    if (!allowedMimeTypes.includes(file.type)) {
      setError(
        'Please choose a valid CSV file with a CSV MIME type.'
      );
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('The maximum file size is 10 MB.');
      return;
    }

    const body = new FormData();

    body.append('file', file);

    setBusy(true);
    setError('');
    setNotice('');

    try {
      await request('/datasets/upload', {
        method: 'POST',
        body,
      });

      setNotice(
        `${file.name} uploaded and profiled successfully.`
      );

      await loadDatasets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);

      if (fileInput.current) {
        fileInput.current.value = '';
      }
    }
  };

  // ----------------------------------------
  // OPEN DATASET PROFILE
  // ----------------------------------------

  const openProfile = async (dataset) => {
    const requestId = ++profileRequestRef.current;

    setSelected(dataset);
    setModal('profile');
    setProfile(null);
    setProfileError('');
    setProfileLoading(true);
    setError('');

    try {
      const result = await request(
        `/datasets/${dataset._id}/profile`
      );

      if (requestId === profileRequestRef.current) {
        setProfile(result?.data || result);
      }
    } catch (err) {
      if (requestId === profileRequestRef.current) {
        setProfileError(err.message);
      }
    } finally {
      if (requestId === profileRequestRef.current) {
        setProfileLoading(false);
      }
    }
  };

  // ----------------------------------------
  // OPEN CLEANING HISTORY
  // ----------------------------------------

  const openHistory = async (dataset) => {
    const requestId = ++historyRequestRef.current;

    setSelected(dataset);
    setModal('history');
    setHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    setError('');

    try {
      const result = await request(
        `/datasets/${dataset._id}/history`
      );

      if (requestId === historyRequestRef.current) {
        setHistory(
          Array.isArray(result?.data) ? result.data : []
        );
      }
    } catch (err) {
      if (requestId === historyRequestRef.current) {
        setHistoryError(err.message);
      }
    } finally {
      if (requestId === historyRequestRef.current) {
        setHistoryLoading(false);
      }
    }
  };

  // ----------------------------------------
  // TOGGLE CLEANING OPERATIONS
  // ----------------------------------------

  const toggleOperation = (type) => {
    setOperations((current) => {
      const exists = current.some(
        (operation) => operation.type === type
      );

      if (exists) {
        return current.filter(
          (operation) => operation.type !== type
        );
      }

      return [
        ...current,
        createOperation(type),
      ];
    });

    setPreview(null);
  };

  const updateOperation = (type, patch) => {
    setOperations((current) =>
      current.map((operation) =>
        operation.type === type
          ? { ...operation, ...patch }
          : operation
      )
    );

    setPreview(null);
  };

  const prepareOperations = () =>
    operations.map(buildOperationPayload);

  // ----------------------------------------
  // PREVIEW CLEANING
  // ----------------------------------------

  const previewCleaning = async () => {
    if (!selected || !operations.length) {
      setError('Select at least one cleaning operation.');
      return;
    }

    let payload;

    try {
      payload = prepareOperations();
    } catch (err) {
      setError(err.message);
      return;
    }

    setBusy(true);
    setError('');
    setPreview(null);

    try {
      const result = await request(
        `/datasets/${selected._id}/clean/preview`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            operations: payload,
          }),
        }
      );

      setPreview(result?.data || result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ----------------------------------------
  // APPLY CLEANING
  // ----------------------------------------

  const applyCleaning = async () => {
    if (!selected || !operations.length) return;

    let payload;

    try {
      payload = prepareOperations();
    } catch (err) {
      setError(err.message);
      return;
    }

    setBusy(true);
    setError('');

    try {
      await request(
        `/datasets/${selected._id}/clean`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            operations: payload,
          }),
        }
      );

      setNotice(
        'Cleaning completed. Your cleaned dataset is ready to export.'
      );

      setModal('');
      setPreview(null);

      await loadDatasets();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ----------------------------------------
  // EXPORT CLEANED DATASET
  // ----------------------------------------

  const exportDataset = async (dataset) => {
    setError('');

    try {
      const response = await fetch(
        `${API}/datasets/${dataset._id}/export`
      );

      if (!response.ok) {
        const data = await response
          .json()
          .catch(() => null);

        throw new Error(
          data?.message || 'Export failed.'
        );
      }

      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');

      anchor.href = url;

      anchor.download =
        dataset.cleanedFile?.filename ||
        `cleaned-${fileName(dataset)}`;

      document.body.appendChild(anchor);

      anchor.click();

      anchor.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (err) {
      setError(err.message);
    }
  };

  // ----------------------------------------
  // OPEN CLEANING MODAL
  // ----------------------------------------

  const openCleaner = (dataset = latest) => {
    if (!dataset) {
      setError(
        'Upload a CSV dataset before starting a cleaning job.'
      );

      fileInput.current?.click();

      return;
    }

    setSelected(dataset);

    setOperations([
      createOperation('remove_duplicates'),
    ]);

    setPreview(null);
    setModal('clean');
    setError('');
  };

  const selectedColumns = Array.isArray(selected?.columns)
    ? selected.columns
    : [];

  // ========================================
  // 9. UI
  // ========================================

  return (
    <main className="app-shell">

      {/* HEADER */}

      <header className="topbar">
        <Brand />

        <div className="topbar-right">
          <span className="topline">
            Clean Data. Better Decisions.
          </span>

          <button className="avatar" title="Account" type="button">
            DH
          </button>
        </div>
      </header>

      {/* HERO */}

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            YOUR DATA QUALITY WORKSPACE
          </p>

          <h1>
            Welcome to <span>DataHarmonist</span>
          </h1>

          <p>
            Upload, profile and clean your data with confidence.
          </p>

          <div className="hero-actions">
            <button
              className="button button-primary"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
            >
              <UploadCloud size={17} />
              Upload CSV File
            </button>

            <button
              className="button button-outline"
              onClick={() =>
                document
                  .getElementById('datasets')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              View All Datasets
            </button>
          </div>
        </div>

        <div className="hero-wave" aria-hidden="true">
          <div className="wave wave-one" />
          <div className="wave wave-two" />
          <div className="wave wave-three" />
        </div>
      </section>

      {/* FILE INPUT */}

      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(event) =>
          uploadFile(event.target.files?.[0])
        }
      />

      {/* ALERTS */}

      {error && (
        <div className="alert alert-error">
          <CircleHelp size={17} />

          <span>{error}</span>

          <button onClick={() => setError('')} type="button">
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="alert alert-success">
          <CheckCircle2 size={17} />

          <span>{notice}</span>

          <button onClick={() => setNotice('')} type="button">
            <X size={16} />
          </button>
        </div>
      )}

      {/* DASHBOARD STATISTICS */}

      <section
        className="metrics-grid"
        aria-label="Dataset statistics"
      >
        <MetricCard
          icon={Database}
          label="Total Datasets"
          value={loading ? '—' : datasets.length}
          hint="Stored in your workspace"
        />

        <MetricCard
          icon={Star}
          label="Average Quality Score"
          value={loading ? '—' : `${averageScore}%`}
          hint="Across analyzed datasets"
        />

        <MetricCard
          icon={CheckCircle2}
          label="Cleaned Datasets"
          value={loading ? '—' : cleanedCount}
          hint="Ready for export"
        />

        <MetricCard
          icon={Clock3}
          label="Last Upload"
          value={
            latest?.createdAt
              ? formatDate(latest.createdAt)
              : '—'
          }
          hint={
            latest
              ? fileName(latest)
              : 'No uploads yet'
          }
        />
      </section>

      {/* OVERVIEW */}

      <section className="overview-grid">

        {/* UPLOAD */}

        <article className="panel upload-panel">
          <div
            className="dropzone"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();

              uploadFile(event.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInput.current?.click()}
            role="button"
            tabIndex="0"
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                fileInput.current?.click();
              }
            }}
          >
            <UploadCloud size={49} />

            <h2>
              {busy
                ? 'Processing your file…'
                : 'Upload Your CSV File'}
            </h2>

            <p>
              Drag and drop your file here, or click to browse
            </p>

            <button
              className="button button-primary upload-choose"
              disabled={busy}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                fileInput.current?.click();
              }}
            >
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <FileUp size={17} />
              )}

              Choose File
            </button>

            <small>
              Supports CSV files up to 10 MB
            </small>
          </div>
        </article>

        {/* QUALITY OVERVIEW */}

        <article className="panel quality-panel">
          <h2>Data Quality Overview</h2>

          {latest ? (
            <div className="quality-content">
              <QualityRing score={scoreOf(latest)} />

              <div className="quality-legend">
                <div>
                  <i />
                  <span>Completeness</span>
                  <strong>
                    {latestProfileLoadingForDisplay
                      ? '—'
                      : `${completeness}%`}
                  </strong>
                </div>

                <div>
                  <i />
                  <span>Uniqueness</span>
                  <strong>
                    {latestProfileLoadingForDisplay
                      ? '—'
                      : `${uniqueness}%`}
                  </strong>
                </div>

                <div>
                  <i />
                  <span>Validity</span>
                  <strong>
                    {latestProfileLoadingForDisplay
                      ? '—'
                      : `${validity}%`}
                  </strong>
                </div>

                <p className="quality-caption">
                  Latest dataset: {fileName(latest)}
                </p>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <Database size={28} />

              <strong>No quality profile yet</strong>

              <span>
                Upload a CSV to see its quality breakdown.
              </span>
            </div>
          )}
        </article>

        {/* TREND */}

        <article className="panel trend-panel">
          <div className="panel-heading">
            <h2>Quality Trend</h2>

            <select
              className="range-pill"
              value={trendRange}
              onChange={(event) =>
                setTrendRange(event.target.value)
              }
              aria-label="Select quality trend date range"
              title="Change chart date range"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="0">All uploads</option>
            </select>
          </div>

          <TrendChart
            datasets={datasets}
            rangeDays={Number(trendRange)}
          />
        </article>
      </section>

      {/* DATASETS AND PROMO */}

      <section className="bottom-grid" id="datasets">

        {/* DATASET TABLE */}

        <article className="panel datasets-panel">
          <div className="section-heading">
            <div>
              <Database size={19} />
              <h2>Recent Datasets</h2>
            </div>

            <button
              className="text-link"
              onClick={loadDatasets}
              disabled={refreshing}
              type="button"
              title="Refresh dataset list"
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}

              <RefreshCw
                size={14}
                className={refreshing ? 'spin' : ''}
              />
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Rows</th>
                  <th>Columns</th>
                  <th>Quality Score</th>
                  <th>Status</th>
                  <th>Uploaded</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="table-message">
                      <LoaderCircle className="spin" size={18} />
                      {' '}Loading datasets…
                    </td>
                  </tr>
                ) : datasets.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="table-message">
                      Your uploaded datasets will appear here.
                    </td>
                  </tr>
                ) : (
                  [...datasets]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt || 0) -
                        new Date(a.createdAt || 0)
                    )
                    .slice(0, 5)
                    .map((dataset) => (
                      <tr key={dataset._id}>
                        <td>
                          <span className="file-cell">
                            <FileSpreadsheet size={17} />
                            {fileName(dataset)}
                          </span>
                        </td>

                        <td>
                          {rowsOf(dataset).toLocaleString()}
                        </td>

                        <td>
                          {columnsOf(dataset)}
                        </td>

                        <td>
                          <strong>
                            {Math.round(scoreOf(dataset))}%
                          </strong>
                        </td>

                        <td>
                          <span
                            className={`status status-${
                              dataset.status || 'uploaded'
                            }`}
                          >
                            {dataset.status || 'uploaded'}
                          </span>
                        </td>

                        <td>{formatDate(dataset.createdAt)}</td>

                        <td>
                          <div className="row-actions">

                            <button
                              className="icon-button"
                              title="View profile"
                              onClick={() => openProfile(dataset)}
                              type="button"
                            >
                              <Eye size={16} />
                            </button>

                            <button
                              className="icon-button"
                              title="Export cleaned CSV"
                              onClick={() => exportDataset(dataset)}
                              disabled={!dataset.cleanedFile}
                              type="button"
                            >
                              <ArrowDownToLine size={16} />
                            </button>

                            <button
                              className="icon-button"
                              title="Cleaning history"
                              onClick={() => openHistory(dataset)}
                              type="button"
                            >
                              <History size={16} />
                            </button>

                            <button
                              className="icon-button"
                              title="Start cleaning"
                              onClick={() => openCleaner(dataset)}
                              type="button"
                            >
                              <WandSparkles size={16} />
                            </button>

                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* PROMO CARD */}

        <article className="promo-card">
          <div className="promo-decoration">
            <WandSparkles size={54} />
          </div>

          <div className="promo-copy">
            <p className="promo-kicker">
              A BETTER DATA WORKFLOW
            </p>

            <h2>
              Clean Data.
              <br />
              Better Decisions.
            </h2>

            <p>
              Transform raw files into reliable data you can work with.
            </p>

            <button
              className="button button-light"
              onClick={() => openCleaner()}
              type="button"
            >
              Start Cleaning
              <ArrowRight size={16} />
            </button>
          </div>

          <div className="promo-wave" />
        </article>
      </section>

      {/* FEATURE STRIP */}

      <section className="feature-strip">

        <div className="feature-item">
          <span className="feature-icon">
            <Activity size={20} />
          </span>

          <div>
            <strong>Data Profiling</strong>

            <p>
              Understand structure, completeness and data quality.
            </p>
          </div>

          <button
            onClick={() => latest && openProfile(latest)}
            disabled={!latest}
            type="button"
          >
            View Profile
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <Sparkles size={20} />
          </span>

          <div>
            <strong>Data Cleaning</strong>

            <p>
              Remove duplicates, fill missing values and handle outliers.
            </p>
          </div>

          <button
            onClick={() => openCleaner()}
            type="button"
          >
            Start Cleaning
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <History size={20} />
          </span>

          <div>
            <strong>Cleaning History</strong>

            <p>
              Review past operations and track affected records.
            </p>
          </div>

          <button
            onClick={() => latest && openHistory(latest)}
            disabled={!latest}
            type="button"
          >
            View History
            <ArrowRight size={14} />
          </button>
        </div>

      </section>

      {/* FOOTER */}

      <footer className="footer">
        <Brand />

        <span>
          Make every dataset more dependable.
        </span>

        <button
          onClick={() =>
            loadDatasets({ showNotice: true })
          }
          disabled={refreshing}
          type="button"
          title="Reload workspace data from the server"
        >
          <RefreshCw
            size={14}
            className={refreshing ? 'spin' : ''}
          />

          {refreshing ? 'Syncing…' : 'Sync workspace'}
        </button>
      </footer>

      {/* ================================== */}
      {/* PROFILE MODAL */}
      {/* ================================== */}

      {modal === 'profile' && (
        <Modal
          title="Dataset quality profile"
          onClose={() => setModal('')}
          wide
        >
          <div className="modal-body">
            {profileLoading ? (
              <div className="modal-loading">
                <LoaderCircle className="spin" />
                Loading profile…
              </div>
            ) : profileError ? (
              <div className="modal-error">{profileError}</div>
            ) : profile ? (
              <>
                <div className="profile-summary">
                  <QualityRing score={profile.qualityScore} />

                  <div>
                    <h3>{fileName(selected)}</h3>

                    <p>
                      {asNumber(profile.rowCount).toLocaleString()}
                      {' '}rows · {asNumber(profile.columnCount)}
                      {' '}columns · Uploaded{' '}
                      {formatDate(selected?.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="profile-stats">
                  <div>
                    <span>Completeness</span>

                    <strong>
                      {getProfileScore(profile, 'completeness')}%
                    </strong>
                  </div>

                  <div>
                    <span>Uniqueness</span>

                    <strong>
                      {getProfileScore(profile, 'uniqueness')}%
                    </strong>
                  </div>

                  <div>
                    <span>Validity</span>

                    <strong>
                      {getProfileScore(profile, 'validity')}%
                    </strong>
                  </div>
                </div>

                <h3 className="subheading">
                  Data quality summary
                </h3>

                <div className="profile-stats">
                  <div>
                    <span>Missing values</span>
                    <strong>
                      {asNumber(profile.summary?.missingCount)}
                    </strong>
                  </div>

                  <div>
                    <span>Duplicates</span>
                    <strong>
                      {asNumber(profile.summary?.duplicateCount)}
                    </strong>
                  </div>

                  <div>
                    <span>Outliers</span>
                    <strong>
                      {asNumber(profile.summary?.outlierCount)}
                    </strong>
                  </div>

                  <div>
                    <span>Invalid values</span>
                    <strong>
                      {asNumber(profile.summary?.invalidCount)}
                    </strong>
                  </div>
                </div>

                <h3 className="subheading">
                  Column analysis
                </h3>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Column</th>
                        <th>Data type</th>
                        <th>Missing</th>
                        <th>Unique</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(profile.columns || []).map(
                        (column, index) => (
                          <tr key={column.name || index}>
                            <td>{column.name}</td>

                            <td>{column.dataType || '—'}</td>

                            <td>
                              {asNumber(column.missingCount)}
                            </td>

                            <td>
                              {asNumber(column.uniqueCount)}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <Database size={28} />
                <strong>Profile unavailable</strong>
                <span>No profile data was returned.</span>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ================================== */}
      {/* HISTORY MODAL */}
      {/* ================================== */}

      {modal === 'history' && (
        <Modal
          title="Cleaning history"
          onClose={() => setModal('')}
          wide
        >
          <div className="modal-body">
            <p className="modal-description">
              {fileName(selected)} · {history.length}
              {' '}recorded cleaning run(s)
            </p>

            {historyLoading ? (
              <div className="modal-loading">
                <LoaderCircle className="spin" />
                Loading history…
              </div>
            ) : historyError ? (
              <div className="modal-error">{historyError}</div>
            ) : history.length ? (
              <div className="history-list">
                {history.map((item) => (
                  <article
                    className="history-entry"
                    key={item._id}
                  >
                    <div className="history-entry-head">
                      <span>
                        <CheckCircle2 size={17} />
                        Cleaning run
                      </span>

                      <time>
                        {formatDate(item.createdAt)}
                        {' · '}
                        {item.status || 'completed'}
                        {' · '}
                        {asNumber(item.executionTimeMs)}
                        {' ms'}
                      </time>
                    </div>

                    <p>
                      {item.summary ||
                        'Cleaning operations applied successfully.'}
                    </p>

                    <div className="operation-chips">
                      {(item.operations || []).map(
                        (operation, index) => (
                          <span key={index}>
                            {operation.type.replaceAll('_', ' ')}
                            {' · '}
                            {asNumber(operation.affectedRows)}
                            {' '}affected
                          </span>
                        )
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <History size={28} />

                <strong>No cleaning history</strong>

                <span>
                  Cleaning runs will be recorded here.
                </span>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ================================== */}
      {/* CLEANING MODAL */}
      {/* ================================== */}

      {modal === 'clean' && (
        <Modal
          title="Clean your dataset"
          onClose={() => {
            setModal('');
            setPreview(null);
          }}
          wide
        >
          <div className="modal-body">

            {/* SELECTED DATASET */}

            <div className="selected-file">
              <FileSpreadsheet size={21} />

              <div>
                <strong>{fileName(selected)}</strong>

                <span>
                  {originalRowsOf(selected).toLocaleString()}
                  {' '}rows · {originalColumnsOf(selected)} columns
                </span>
              </div>

              <span className="score-mini">
                {Math.round(originalScoreOf(selected))}% quality
              </span>
            </div>

            <p className="modal-description">
              Choose the transformations to apply. Review the
              preview before saving a cleaned copy.
            </p>

            {/* CLEANING OPTIONS */}

            <div className="operation-options">
              {OPERATION_OPTIONS.map((operation) => {
                const activeOperation = operations.find(
                  (item) => item.type === operation.type
                );

                const needsColumn = [
                  'fill_missing',
                  'remove_outliers',
                  'trim_whitespace',
                  'normalize_case',
                  'standardize_values',
                  'rename_column',
                  'drop_column',
                  'convert_data_type',
                ].includes(operation.type);

                return (
                  <div
                    className="operation-card"
                    key={operation.type}
                  >
                    <label className="operation-option">
                      <input
                        type="checkbox"
                        checked={Boolean(activeOperation)}
                        onChange={() =>
                          toggleOperation(operation.type)
                        }
                      />

                      <span className="custom-check">
                        <Check size={13} />
                      </span>

                      <span className="operation-text">
                        <strong>{operation.title}</strong>
                        <small>{operation.desc}</small>
                      </span>
                    </label>

                    {activeOperation && (
                      <div className="operation-fields">
                        {needsColumn && (
                          <label>
                            Column
                            <select
                              value={activeOperation.column}
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    column: event.target.value,
                                  }
                                )
                              }
                            >
                              <option value="">
                                Select a column
                              </option>

                              {selectedColumns.map((column) => (
                                <option
                                  key={column.name}
                                  value={column.name}
                                >
                                  {column.name}
                                  {column.dataType
                                    ? ` (${column.dataType})`
                                    : ''}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}

                        {operation.type === 'fill_missing' && (
                          <label>
                            Fill method
                            <select
                              value={activeOperation.method}
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    method: event.target.value,
                                  }
                                )
                              }
                            >
                              <option value="mean">Mean</option>
                              <option value="median">
                                Median
                              </option>
                              <option value="mode">Mode</option>
                            </select>
                            <small>
                              Numeric columns require mean or
                              median. Categorical columns require
                              mode.
                            </small>
                          </label>
                        )}

                        {operation.type ===
                          'normalize_case' && (
                          <label>
                            Case method
                            <select
                              value={activeOperation.method}
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    method: event.target.value,
                                  }
                                )
                              }
                            >
                              <option value="lowercase">
                                Lowercase
                              </option>
                              <option value="uppercase">
                                Uppercase
                              </option>
                              <option value="title_case">
                                Title case
                              </option>
                            </select>
                          </label>
                        )}

                        {operation.type ===
                          'standardize_values' && (
                          <label>
                            Value mapping (JSON)
                            <textarea
                              rows="3"
                              value={
                                activeOperation.mappingText
                              }
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    mappingText:
                                      event.target.value,
                                  }
                                )
                              }
                              placeholder={'{"N/A":"Unknown"}'}
                            />
                          </label>
                        )}

                        {operation.type === 'rename_column' && (
                          <label>
                            New column name
                            <input
                              type="text"
                              value={activeOperation.newName}
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    newName: event.target.value,
                                  }
                                )
                              }
                              placeholder="New name"
                            />
                          </label>
                        )}

                        {operation.type ===
                          'reorder_columns' && (
                          <label>
                            Column order
                            <input
                              type="text"
                              value={
                                activeOperation.columnOrderText
                              }
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    columnOrderText:
                                      event.target.value,
                                  }
                                )
                              }
                              placeholder={selectedColumns
                                .map((column) => column.name)
                                .join(', ')}
                            />
                            <small>
                              Enter every column exactly once,
                              separated by commas.
                            </small>
                          </label>
                        )}

                        {operation.type ===
                          'convert_data_type' && (
                          <label>
                            Target type
                            <select
                              value={
                                activeOperation.targetType
                              }
                              onChange={(event) =>
                                updateOperation(
                                  operation.type,
                                  {
                                    targetType:
                                      event.target.value,
                                  }
                                )
                              }
                            >
                              <option value="string">
                                String
                              </option>
                              <option value="number">
                                Number
                              </option>
                              <option value="boolean">
                                Boolean
                              </option>
                              <option value="date">Date</option>
                            </select>
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ACTIONS */}

            <div className="modal-actions">
              <button
                className="button button-outline"
                onClick={previewCleaning}
                disabled={busy || !operations.length}
                type="button"
              >
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Eye size={16} />
                )}

                Generate Preview
              </button>

              {preview && (
                <button
                  className="button button-primary"
                  onClick={applyCleaning}
                  disabled={busy}
                  type="button"
                >
                  {busy ? (
                    <LoaderCircle className="spin" size={16} />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}

                  Apply Cleaning
                </button>
              )}
            </div>

            {/* CLEANING PREVIEW */}

            {preview && (
              <div className="preview-box">
                <h3>Cleaning preview</h3>

                <div className="preview-metrics">
                  <div>
                    <span>Original rows</span>

                    <strong>
                      {asNumber(preview.originalRowCount)}
                    </strong>
                  </div>

                  <div>
                    <span>Preview rows</span>

                    <strong>
                      {asNumber(
                        preview.previewRowCount ??
                        preview.cleanedRowCount
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>Rows removed</span>

                    <strong>
                      {asNumber(preview.rowsRemoved)}
                    </strong>
                  </div>
                </div>

                <div className="operation-chips">
                  {getPreviewOperations(preview).map(
                    (operation, index) => (
                      <span key={index}>
                        {operation.type?.replaceAll('_', ' ') ||
                          'Operation'}
                        {' · '}
                        {asNumber(operation.affectedRows)}
                        {' '}affected
                      </span>
                    )
                  )}
                </div>

                {/* PREVIEW TABLE */}

                {(() => {
                  const rows = getPreviewRows(preview);

                  if (!rows.length) return null;

                  const headers =
                    Array.isArray(preview.headers) &&
                    preview.headers.length
                      ? preview.headers
                      : Object.keys(rows[0]);

                  return (
                    <div className="table-scroll preview-table">
                      <table>
                        <thead>
                          <tr>
                            {headers.map((header, index) => (
                              <th key={index}>{header}</th>
                            ))}
                          </tr>
                        </thead>

                        <tbody>
                          {rows.slice(0, 5).map(
                            (row, rowIndex) => (
                              <tr key={rowIndex}>
                                {headers.map(
                                  (header, columnIndex) => (
                                    <td key={columnIndex}>
                                      {String(
                                        row?.[header] ?? ''
                                      ) || '—'}
                                    </td>
                                  )
                                )}
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </Modal>
      )}

    </main>
  );
}
