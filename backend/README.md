# PUST Portal — Go Backend (`backend/`)

**Stack:** Go (`go1.26.2`) + MySQL 8.0+ (`github.com/go-sql-driver/mysql`)

Complete modular Go REST API (`/api/v1`) and MySQL 8+ persistence layer for the PUST Online Certificate and Document Service Portal.

---

## 1. Architecture

```text
backend/
├─ cmd/
│  ├─ server/main.go          # HTTP API server, middleware, graceful shutdown
│  ├─ migrate/main.go         # Ordered MySQL 8+ up/down migration CLI
│  └─ seed/main.go            # Idempotent development fixture seeder CLI
├─ internal/
│  ├─ auth/                   # bcrypt password hashing, JWT access tokens, HttpOnly refresh token rotation, password resets, student registration
│  ├─ config/                 # .env & environment configuration + strict validation
│  ├─ database/               # MySQL 8+ *sql.DB connection pooling, Ping, MigrateUp/MigrateDown
│  ├─ domain/                 # JSON-compatible domain models matching the React frontend
│  ├─ files/                  # Multipart file upload, magic-byte/MIME/size validation, auth-gated download
│  ├─ httputil/               # Standardized JSON and error envelope helpers
│  ├─ middleware/             # Recover, SecurityHeaders, CORS, RequestLogger, RequireAuth, RequireRoles, RateLimit
│  ├─ permissions/            # Role/scope/stage permission matrix matching src/services/permissions.js
│  ├─ portal/                 # Transactional workflow engine, applications, tracking, verification, org, catalog, users, notices, notifications, settings, reports, audit
│  ├─ seed/                   # Development fixture seeder (org, 5 students, 6 staff, 20 services, workflows, 15 apps, notices, notifications, settings)
│  └─ workflow/               # 7-stage catalog, category defaults, mergeStages, unit assignment
├─ migrations/                # Ordered 0001..0005 up/down MySQL 8+ SQL migrations (embedded)
├─ docs/DATABASE_SCHEMA.md    # Full schema & ER documentation
├─ .env.example
├─ go.mod
└─ go.sum
```

---

## 2. Quick Start

### 1) Create MySQL 8+ Database & User
```sql
CREATE DATABASE IF NOT EXISTS pust_portal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'pust_user'@'localhost' IDENTIFIED BY 'your_strong_password';
GRANT ALL PRIVILEGES ON pust_portal.* TO 'pust_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2) Configure `backend/.env`
Copy `.env.example` to `.env` and set `MYSQL_DSN` and `JWT_SECRET`:
```powershell
cd backend
Copy-Item .env.example .env
```

### 3) Run Migrations & Seed Demo Data
```powershell
cd backend
go run ./cmd/migrate -dir up
go run ./cmd/seed
```

### 4) Start Backend & Frontend
```powershell
# Terminal 1 (Go backend on :8080)
cd backend
go run ./cmd/server

# Terminal 2 (React + Vite on :5173 with /api proxy -> :8080)
cd ..
npm run dev
```

*(If `go build` fails on VCS stamping in a folder without `.git`, pass `-buildvcs=false`.)*

---

## 3. Testing

```powershell
cd backend
go test -v ./...
go vet ./...
```
