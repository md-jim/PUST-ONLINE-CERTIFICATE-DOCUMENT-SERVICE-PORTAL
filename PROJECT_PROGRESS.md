# PUST Online Certificate & Document Service Portal — Project Progress

**Current Status:** Full-Stack Backend + Frontend Integration Implemented (Awaiting Local MySQL `.env` Credentials for Live DB Execution)  
**Last Updated:** 2026-12-05  
**Target Stack:** React + Vite + Tailwind CSS + React Router + React Hook Form + Zod (Frontend) · Go + MySQL 8+ (Backend)

---

## 1. Project Overview

The **PUST Online Certificate & Document Service Portal** now includes a complete modular Go REST API (`backend/`) targeting **MySQL 8.0+** (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`), along with frontend service-layer integration (`src/api/` and `src/services/*`) wired through Vite's `/api` proxy while preserving the entire existing React UI design, routes, roles, statuses, and English/Bangla translations.

- All official university fees, policies, processing times, departments/offices, and contact details remain placeholders until confirmed by Pabna University of Science and Technology (PUST).

---

## 2. Implemented Backend Architecture (`backend/`)

- **Entrypoints**:
  - `backend/cmd/server/main.go` — HTTP API server (`GET /api/v1/health`, auth, files, public, student, staff, super-admin routes), middleware chain, graceful shutdown.
  - `backend/cmd/migrate/main.go` — Ordered MySQL 8+ up/down migration CLI (`internal/database/migrate.go`).
  - `backend/cmd/seed/main.go` — Idempotent development fixture seeder (`internal/seed/seed.go`: org units, 5 students + 6 staff with bcrypt password hashes, 20 services, workflows, 15 applications `APP-0001`..`APP-0015`, notifications, notices, settings, audit logs).
- **Security & Auth (`internal/auth/`, `internal/middleware/`)**:
  - `bcrypt` password hashing, short-lived HS256 JWT access tokens (`15m`), rotated `HttpOnly; SameSite=Lax` refresh cookies (`refresh_tokens`), password reset token flow (`password_reset_tokens`), active-account DB re-validation (`RequireAuth`), role guards (`RequireRoles`), and IP rate limiting (`RateLimit`).
- **Workflow Engine & Permissions (`internal/workflow/`, `internal/permissions/`, `internal/portal/`)**:
  - Full Go port of `mergeStages`, `assignmentFor`, `permissions.js` (`CanView`, `WithMyUnit`, `Can`), and all 17 workflow actions (`advance`, `deptApprove`, `recommend`, `verifyAcademic`, `verifyClearance`, `verifyDocuments`, `setProcessing`, `setCollection`, `approve`, `reject`, `requestCorrection`, `ackReply`, `assign`, `forward`, `messageStudent`, `addRemark`, `setPayment`, `updateStatus`, `studentReply`) running inside MySQL InnoDB transactions with `SELECT ... FOR UPDATE` and optimistic `version` checks.
  - Collision-safe `APP-XXXX` ID generation via `application_sequences`.
- **Real File Storage (`internal/files/`)**:
  - Multipart uploads (`POST /api/v1/files`) validated by extension, magic bytes (`%PDF-`, JPEG, PNG), and DB `settings.files` limits; authorized downloads (`GET /api/v1/files/{id}`).
- **MySQL 8+ Migrations (`backend/migrations/`, `backend/docs/DATABASE_SCHEMA.md`)**:
  - 5 ordered `.up.sql` / `.down.sql` pairs covering 22 tables.

---

## 3. Frontend Integration (`src/`)

- **UI Preserved**: No UI pages, layouts, routes, Tailwind styles, or Bangla dictionaries were redesigned or deleted.
- **API Client & Reactive Cache (`src/api/client.js`, `src/api/store.js`, `vite.config.js`)**:
  - Vite dev server proxies `/api` → `http://localhost:8080`.
  - `apiFetch` attaches Bearer JWTs, retries once on `401` via `POST /api/v1/auth/refresh` cookie, and translates backend errors via `tr()`.
  - `liveFetch` + `invalidateCache` keep `useLiveData`, `useLiveQuery`, `AuthContext`, and `NotificationContext` reactive against live API responses.
  - `FileUploader.jsx` uploads files via `POST /api/v1/files` (`src/services/fileService.js`); `ContactPage.jsx` submits via `POST /api/v1/contact-messages` (`src/services/contactService.js`).

---

## 4. Verification Results (2026-12-05)

- **Go Tests (`go test -v ./...`)**: **Passed** across all packages with test suites (`cmd/server`, `internal/auth`, `internal/config`, `internal/database`, `internal/files`, `internal/httputil`, `internal/middleware`, `internal/permissions`, `internal/portal`, `internal/workflow`, `migrations`).
- **Go Vet (`go vet ./...`)**: **Passed** with zero warnings.
- **Go Binary Builds (`go build -buildvcs=false`)**: `cmd/server`, `cmd/migrate`, and `cmd/seed` all compiled with exit code `0`.
- **Frontend Build (`npm run build`)**: **Passed** in `1.58s` (`2440` modules transformed, exit code `0`; non-blocking `> 500 kB` chunk warning).
- **Frontend Route Checks (`npm run test:routes`)**: **Passed** (36 `PATHS` entries, menus, role access).
- **Live MySQL Execution**: **Pending local credentials** — MySQL Server `8.0.44` is running on `127.0.0.1:3306`, but `backend/.env` has not yet been provisioned with your local MySQL username/password and `pust_portal` database.

---

## 5. Known Issues & Next Steps to Run Live

1. **Provision `backend/.env` & Run Migrations/Seed**: Create the `pust_portal` database in MySQL 8.0, copy `backend/.env.example` → `backend/.env` with your `MYSQL_DSN`, and run:
   - `cd backend && go run ./cmd/migrate -dir up`
   - `cd backend && go run ./cmd/seed`
2. **Legacy LocalStorage Node Tests**: `tests/workflow.e2e.mjs`, `tests/allWorkflows.e2e.mjs`, `tests/roles.e2e.mjs`, and `tests/persistence.e2e.mjs` were written for the old synchronous `localStorage` mock services and are superseded by Go backend tests + live API/browser verification once MySQL `.env` is active.
3. **`go build` VCS Stamping**: Use `-buildvcs=false` when building without an initialized `.git` repo.
4. **Live End-to-End Verification**: Once `backend/.env` is configured, start `go run ./cmd/server` and `npm run dev` to verify all Student, Officer, Super Admin, and Public flows against live MySQL 8+.
