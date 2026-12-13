# DataHarmonist

### Harmonize Data. Eliminate Noise. Build Trust.

DataHarmonist is a MERN-based Data Quality and Data Cleaning platform that analyzes CSV datasets, detects missing values, duplicates, invalid entries, and outliers, performs data cleaning and standardization, manages columns, generates data quality profiles, previews cleaning results, tracks cleaning history, and exports cleaned datasets.

It transforms raw, inconsistent data into clean, structured, and reliable datasets ready for analysis.

---

## 1. Problem Statement

Raw datasets frequently contain missing values, duplicate records, inconsistent formats, invalid entries, and outliers. These issues reduce data reliability and make analysis difficult.

Manually identifying and correcting these problems is time-consuming and error-prone.

DataHarmonist addresses this problem through a centralized platform for dataset profiling, quality analysis, data cleaning, and export.

## 2. Features and Functionality

### Dataset Management

- Upload CSV datasets.
- Validate file type and size.
- View uploaded datasets and their metadata.
- Track dataset status and upload dates.
- Maintain original and cleaned dataset files separately.

### Data Profiling

- Analyze dataset structure and column information.
- Identify missing values.
- Detect duplicate records.
- Identify invalid values.
- Detect numerical outliers.
- Generate data quality scores.
- Display completeness, uniqueness, and validity metrics.

### Data Cleaning

Supports 11 cleaning operations:

1. Remove duplicate records.
2. Fill missing values.
3. Remove rows containing missing values.
4. Remove numerical outliers.
5. Trim whitespace.
6. Normalize text case.
7. Standardize inconsistent values.
8. Rename columns.
9. Drop unnecessary columns.
10. Reorder columns.
11. Convert column data types.

### Cleaning Preview and History

- Preview cleaning operations before applying them.
- Inspect the resulting dataset.
- Apply selected cleaning operations.
- Preserve the original uploaded dataset.
- Maintain cleaning history and operation details.
- Track changes in dataset quality.

### Data Export

- Export cleaned datasets as CSV files.
- Preserve the cleaned dataset separately from the original.

### Dashboard

- View dataset statistics.
- Monitor data quality scores.
- Track cleaned datasets.
- View recent uploads and quality trends.
- Access dataset profiles and cleaning history.

---

## 3. Technology Stack

| Layer             | Technologies                |
| ----------------- | --------------------------- |
| Frontend          | React 19, JavaScript, CSS   |
| Build Tool        | Vite                        |
| Backend           | Node.js, Express.js         |
| Database          | MongoDB, Mongoose           |
| CSV Processing    | PapaParse                   |
| Icons             | Lucide React                |
| API Communication | Fetch API                   |
| Development Tools | VS Code, Git, GitHub, Code0 |

---

## 4. Application Architecture

DataHarmonist follows a modular MERN architecture.

```text
DataHarmonist/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   ├── styles.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── .env.example
├── .gitignore
└── README.md
```

### Architecture Workflow

1. React frontend accepts CSV uploads and user-selected cleaning operations.
2. Express.js exposes REST APIs and handles incoming requests.
3. Multer manages uploaded files.
4. PapaParse reads, parses, and generates CSV data.
5. Service modules handle profiling and cleaning operations.
6. Mongoose manages dataset metadata and cleaning history in MongoDB.
7. Original and cleaned CSV files are stored separately on the server.
8. The frontend retrieves results and displays dataset profiles, cleaning history, and export options.

---

## 5. Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB
- Git
- VS Code

### Clone the Repository

```bash
git clone https://github.com/karthick-anandh-13/Data-Harmonist.git
cd Data-Harmonist
```

### Backend Setup

```bash
cd server
npm install
```

Create a `.env` file inside the `server/` directory:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/dataharmonist_db
```

Start the backend:

```bash
npm run dev
```

Backend API:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### Frontend Setup

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file inside the `client/` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## 6. API Overview

| Method | Endpoint                          | Functionality               |
| ------ | --------------------------------- | --------------------------- |
| GET    | `/api/health`                     | Check server health         |
| GET    | `/api/datasets`                   | Retrieve datasets           |
| POST   | `/api/datasets/upload`            | Upload CSV dataset          |
| GET    | `/api/datasets/:id`               | Retrieve dataset details    |
| GET    | `/api/datasets/:id/profile`       | Retrieve data profile       |
| GET    | `/api/datasets/:id/history`       | Retrieve cleaning history   |
| POST   | `/api/datasets/:id/clean/preview` | Preview cleaning operations |
| POST   | `/api/datasets/:id/clean`         | Apply cleaning operations   |
| GET    | `/api/datasets/:id/export`        | Export cleaned CSV          |
| DELETE | `/api/datasets/:id`               | Delete dataset              |

---

## 7. Testing and Verification

The following checks have been performed during development:

- Frontend production build.
- Frontend lint checks.
- Backend JavaScript syntax checks.
- MongoDB connection and server startup.
- API health and dataset retrieval.
- Dataset profile and cleaning history endpoints.
- Invalid dataset ID handling.
- CSV MIME type validation.
- Direct execution of all 11 cleaning operation payloads.
- Cleaning preview.
- Existing cleaned CSV export verification.
- Browser dashboard and responsive layout smoke tests.

**Remaining verification:**

- Complete browser-based CSV upload and cleaning workflow using a disposable database.
- Verify newly generated cleaning history and cleaned CSV export.
- Add automated backend tests.
- Capture final application screenshots.

---

## 8. AI Development Experience — Code0

Code0 VS Code Extension:

https://marketplace.visualstudio.com/items?itemName=frigga.code0

Code0 assisted the development workflow by supporting codebase understanding, frontend improvements, backend integration, data-cleaning implementation, and debugging.

### Development Activities

| Activity | How Code0 helped | Independent verification | Outcome |
|---|---|---|---|
| Application Understanding | Analyzed the existing MERN project structure, identified the responsibilities of frontend components, backend services, API routes, and database models. | Reviewed the project structure, route definitions, controllers, services, and Mongoose schemas. | Gained a clear understanding of the application architecture and identified areas requiring improvement. |
| Frontend Development | Assisted in improving the React dashboard, implementing cleaning-operation controls, and handling loading, error, and success states. | Tested dashboard metrics, cleaning controls, profile and history modals, and responsive layouts in the browser. | Improved frontend functionality and usability while preserving the existing design. |
| API Integration | Assisted in connecting frontend components with Express APIs for dataset retrieval, profiling, cleaning previews, cleaning history, and CSV export. | Verified HTTP methods, request payloads, API responses, and error handling using API requests. | Established consistent frontend-backend communication using the existing API architecture. |
| Data Cleaning Implementation | Helped implement parameter-aware interfaces for the 11 supported cleaning operations and construct their corresponding request payloads. | Executed the operation payloads directly and verified cleaning preview results against backend responses. | Made the existing backend cleaning capabilities accessible through the frontend. |
| Debugging and Testing | Assisted in identifying pagination issues, missing validation, asynchronous state-handling problems, and incomplete user feedback. | Ran production builds, lint checks, backend syntax checks, API smoke tests, and browser responsiveness checks. | Resolved identified issues and improved application reliability. |

### Independent Verification

AI-assisted code was not treated as automatically correct. Changes were reviewed against the existing backend implementation and verified through API requests, build checks, and browser testing.

The final implementation was evaluated based on actual application behavior rather than generated code alone.
## 9. Known Limitations

- CSV is the currently supported dataset format.
- Uploaded files are stored locally on the backend server.
- Automated test coverage is not yet implemented.
- Full mutation-based end-to-end verification remains pending.

---

## 10. Future Improvements

- Support Excel and additional structured data formats.
- Add automated testing and continuous integration.
- Introduce database connectors.
- Add advanced data profiling and validation rules.
- Provide downloadable data-quality reports.
- Support larger datasets through streaming and optimized processing.

---

## 11. GitHub Repository

**Repository:** [https://github.com/karthick-anandh-13/Data-Harmonist](https://github.com/karthick-anandh-13/Data-Harmonist)

**Project:** DataHarmonist

**Category:** Data Quality and Data Cleaning Platform

---

### Development Objective

The objective of DataHarmonist is to demonstrate practical full-stack engineering through a real-world data-quality problem, modular application architecture, backend API development, database integration, data-processing logic, and a functional user interface.
