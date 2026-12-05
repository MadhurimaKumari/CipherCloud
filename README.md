# CipherCloud — Cloud Data Encryption & Security Simulator

CipherCloud is a full-stack educational cloud security application that demonstrates **AES-256-GCM authenticated encryption**, **per-file Data Encryption Key (DEK) envelope wrapping**, **zero-disk memory ingestion**, and **private Supabase Storage & PostgreSQL metadata auditing**.

> **Important Security Scope Notice (Version 1)**
> - CipherCloud performs **server-side encryption (SSE)** in the Node.js/Express backend *before* uploading ciphertext to Supabase Storage. It does **not** implement zero-knowledge client-side encryption or end-to-end encryption (E2EE).
> - Version 1 is a **single-user educational demonstration** without multi-user login. Row Level Security (RLS) is enabled on PostgreSQL tables to block anonymous browser access, while the backend accesses Supabase exclusively on the server using `SUPABASE_SERVICE_ROLE_KEY`.

---

## 1. System Architecture & Data Flow

```text
[React + Vite Frontend (Vercel)]
        │
        │ HTTPS (TLS) + Axios + CORS
        ▼
[Node.js + Express REST API (Render)]
  ├── Multer memoryStorage()  (plaintext stays in RAM, never written to disk)
  ├── Node.js crypto          (AES-256-GCM + unique DEK + 96-bit IV + 128-bit Auth Tag)
  └── Key Wrapping            (DEK wrapped with ENCRYPTION_MASTER_KEY)
        │
        ├──▶ [Supabase Private Storage Bucket]  -> Encrypted .enc ciphertext blobs
        └──▶ [Supabase PostgreSQL]              -> Metadata (IV, auth tag, wrapped DEK) & activity logs
```

---

## 2. Project Folder Structure

```text
CipherCloud/
├── supabase/
│   └── schema.sql                   # PostgreSQL tables (files, activities), indexes, triggers, RLS
├── backend/
│   ├── config/
│   │   ├── env.js                   # Environment variable parsing and limits
│   │   └── supabase.js              # Server-side Supabase SDK singleton
│   ├── controllers/
│   │   ├── activityController.js    # GET /api/activities
│   │   ├── dashboardController.js   # GET /api/dashboard/stats
│   │   ├── fileController.js        # Upload, list, metadata, decrypt, delete handlers
│   │   └── healthController.js      # GET /api/health
│   ├── middleware/
│   │   ├── errorHandler.js          # Safe JSON error formatting (no secret/stack leaks)
│   │   ├── rateLimiter.js           # Express rate limiting for API & crypto endpoints
│   │   ├── upload.js                # Multer memoryStorage() configuration
│   │   └── validate.js              # UUID route param validation
│   ├── routes/
│   │   ├── activityRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── fileRoutes.js
│   │   └── healthRoutes.js
│   ├── services/
│   │   ├── activityService.js       # Audit log persistence and filtered queries
│   │   ├── cryptoService.js         # AES-256-GCM encryption, decryption, DEK wrapping
│   │   ├── fileService.js           # Orchestrates upload, encryption, decryption, stats, deletion
│   │   └── storageService.js        # Private Supabase Storage upload/download/remove
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── fileValidation.js        # Size, MIME/extension allowlist, filename sanitization
│   │   └── logger.js                # Structured logger without secrets or file contents
│   ├── tests/
│   │   ├── api.test.js              # REST endpoint validation & error-handling tests
│   │   └── cryptoService.test.js    # AES-256-GCM, tampering, auth-tag & key-wrapping tests
│   ├── app.js                       # Express app, Helmet, CORS, rate limiting, routes
│   ├── server.js                    # HTTP server entry point
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── cipherApi.js         # Typed REST client functions matching backend API
│   │   │   └── client.js            # Axios instance & Blob/JSON error extractor
│   │   ├── components/
│   │   │   ├── ConfirmModal.jsx
│   │   │   ├── EmptyState.jsx
│   │   │   ├── FileMetadataModal.jsx
│   │   │   ├── FileUploadDropzone.jsx
│   │   │   ├── Layout.jsx           # Dark cybersecurity sidebar & live health status
│   │   │   ├── PerformanceChart.jsx # Encryption vs decryption latency visualization
│   │   │   ├── StatCard.jsx
│   │   │   └── StatusBadge.jsx
│   │   ├── pages/
│   │   │   ├── ActivityHistory.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── DecryptionCenter.jsx
│   │   │   ├── MySecureFiles.jsx
│   │   │   ├── SecurityOverview.jsx
│   │   │   └── UploadEncrypt.jsx
│   │   ├── utils/
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.js
│   ├── vercel.json
│   └── .env.example
└── README.md
```

---

## 3. Important Files Explained

- **`backend/services/cryptoService.js`**: Core cryptographic engine using Node's built-in `crypto` module. Generates a fresh 32-byte DEK and 12-byte IV per file, encrypts using `aes-256-gcm`, wraps the DEK with `ENCRYPTION_MASTER_KEY`, and strictly verifies the 16-byte GCM authentication tag on decryption before returning any plaintext bytes.
- **`backend/middleware/upload.js`**: Configures `multer.memoryStorage()` so uploaded files are kept strictly in RAM and never touch the backend filesystem.
- **`backend/services/fileService.js`**: Coordinates validation, encryption, Supabase Storage upload, PostgreSQL metadata persistence (with storage rollback if DB insert fails), safe DTO mapping (stripping `wrapped_key` from API responses), decryption, deletion, and dashboard aggregation.
- **`supabase/schema.sql`**: Defines `files` and `activities` tables with UUID primary keys, constraints, indexes, `updated_at` trigger, and RLS enabled with zero public policies.
- **`frontend/src/api/cipherApi.js` & `client.js`**: Connects React to the Express REST API via Axios, including upload progress tracking and Blob-to-JSON error parsing when decryption fails.

---

## 4. REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API, master key, and Supabase DB connectivity health check |
| `POST` | `/api/files/upload` | Accepts `multipart/form-data` (`file`), encrypts in memory, stores in Supabase |
| `GET` | `/api/files` | Lists encrypted files (`?search=&type=&status=`) |
| `GET` | `/api/files/:id` | Returns safe cryptographic metadata for one file |
| `POST` | `/api/files/:id/decrypt` | Verifies GCM auth tag, decrypts, and streams original file download |
| `DELETE` | `/api/files/:id` | Deletes encrypted blob from Supabase Storage and row from PostgreSQL |
| `GET` | `/api/activities` | Returns audit history (`?operation_type=&status=&search=&limit=`) |
| `GET` | `/api/dashboard/stats` | Returns aggregated counts, storage totals, and crypto performance series |

---

## 5. Supabase Setup Instructions

1. Create a free project at [supabase.com](https://supabase.com).
2. **Create Database Tables**:
   - Open **SQL Editor** in your Supabase Dashboard.
   - Copy and run the contents of `supabase/schema.sql`.
3. **Create Private Storage Bucket**:
   - Open **Storage** -> **New bucket**.
   - Name: `ciphercloud-encrypted-files`
   - **Public bucket**: Keep **OFF (Private)**.
4. **Collect Server Credentials**:
   - Open **Project Settings** -> **API**.
   - Copy **Project URL** (`SUPABASE_URL`) and **service_role secret** (`SUPABASE_SERVICE_ROLE_KEY`).
   - **Never** place `SUPABASE_SERVICE_ROLE_KEY` in `frontend/.env`.

---

## 6. Local Development Setup

### A. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Generate a secure 256-bit (64-hex-character) `ENCRYPTION_MASTER_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `backend/.env`:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_STORAGE_BUCKET=ciphercloud-encrypted-files
ENCRYPTION_MASTER_KEY=your-64-char-hex-key
MAX_FILE_SIZE_MB=10
DEMO_OWNER_SCOPE=single-user-demo
```

Run tests and start the backend:

```bash
npm test
npm run dev
```

### B. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
```

Verify `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000
```

Start the Vite dev server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 7. Production Deployment

### A. Backend Deployment on Render

1. Push the repository to GitHub.
2. In Render, click **New +** -> **Web Service** and connect your GitHub repository.
3. Configure service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add Environment Variables in Render:
   - `NODE_ENV` = `production`
   - `FRONTEND_URL` = `https://your-vercel-app.vercel.app` (comma-separate if you have multiple domains)
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase Service Role Key
   - `SUPABASE_STORAGE_BUCKET` = `ciphercloud-encrypted-files`
   - `ENCRYPTION_MASTER_KEY` = freshly generated 64-char hex string
   - `MAX_FILE_SIZE_MB` = `10`
5. Deploy and copy your Render URL (e.g., `https://ciphercloud-api.onrender.com`). Verify `https://ciphercloud-api.onrender.com/api/health`.

### B. Frontend Deployment on Vercel

1. In Vercel, click **Add New...** -> **Project** and import the same GitHub repository.
2. Configure project settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable in Vercel:
   - `VITE_API_BASE_URL` = `https://ciphercloud-api.onrender.com` (no trailing slash)
4. Deploy! `frontend/vercel.json` automatically configures SPA rewrites so refreshing routes like `/files` or `/decrypt` works without 404 errors.
5. Finally, confirm `FRONTEND_URL` on Render matches your exact Vercel production URL so CORS allows browser requests.
