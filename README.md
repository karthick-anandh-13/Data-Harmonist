# DataHarmonist

DataHarmonist is a MERN data-quality workspace for uploading CSV
datasets, profiling quality, previewing cleaning operations, applying
cleaning, reviewing history, and exporting cleaned CSV files.

## Requirements

- Node.js 20 or newer
- MongoDB instance

## Local setup

1. Create `server/.env` from the root `.env.example` and set
   `MONGODB_URI`.
2. Create `client/.env` from the root `.env.example` if the API URL
   differs from the default.
3. Install dependencies:

   ```bash
   npm install --prefix server
   npm install --prefix client
   ```

4. Start the backend:

   ```bash
   npm --prefix server run dev
   ```

5. Start the frontend:

   ```bash
   npm --prefix client run dev
   ```

The backend defaults to `http://localhost:5000/api`; the frontend
defaults to `http://localhost:5173`.

## Environment variables

### Server

- `PORT`: Express port. Defaults to `5000`.
- `CLIENT_URL`: Allowed frontend origin.
- `MONGODB_URI`: MongoDB connection string.

### Client

- `VITE_API_URL`: Backend API base URL.

Never commit `.env` files or database credentials.

## Verification

```bash
npm --prefix client run build
npm --prefix client run lint
npm --prefix server start
```

The backend has no automated test suite. Use the dashboard to verify
upload, profile, cleaning preview, apply cleaning, history, and export
flows against a disposable MongoDB database.
