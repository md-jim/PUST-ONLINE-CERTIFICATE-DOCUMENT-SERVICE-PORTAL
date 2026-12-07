# PUST Online Certificate & Document Service Portal — frontend prototype

React + Vite + Tailwind CSS 4 + React Router 7 + React Hook Form + Zod + Lucide, with **all data in the browser's LocalStorage**.

> **This is a frontend prototype for demonstration and for planning a future backend.**
> There is **no backend, no real authentication, no real payments and no real file storage**. Accounts and passwords are fake demo data.
> No official PUST logo, fees, policies or contact details are included; unverified information is shown as `[placeholder]` / "to be confirmed".

---

## Contents

1. [Quick start](#1-quick-start)
2. [Demo credentials and roles](#2-demo-credentials-and-roles)
3. [What the prototype does](#3-what-the-prototype-does)
4. [Application workflow](#4-application-workflow)
5. [Project structure](#5-project-structure)
6. [LocalStorage mock data](#6-localstorage-mock-data)
7. [Languages and responsive design](#7-languages-and-responsive-design)
8. [Testing and verification status](#8-testing-and-verification-status)
9. [Known limitations](#9-known-limitations)
10. [Backend integration guide (suggested Go REST API + PostgreSQL)](#10-backend-integration-guide-suggested-go-rest-api--postgresql)

---

## 1. Quick start

Requirements: a current **Node.js LTS** and npm (Vite 8 needs a recent Node — see Vite's documentation for the exact minimum).

```bash
npm install          # install dependencies
npm run dev          # development server → http://localhost:5173
npm run build        # production build → dist/
npm run preview      # serve the production build locally
npm test             # run all automated test suites (Node only, no browser needed)
```

| Script | What it runs |
|---|---|
| `npm run dev` / `build` / `preview` | Vite |
| `npm test` | all suites below, in order |
| `npm run test:workflow` | one application through the whole lifecycle + visibility + persistence |
| `npm run test:workflows` | **every one of the 20 services** through its own workflow, plus merged / rejected / corrected cases |
| `npm run test:roles` | every role: what it can do and what must be refused |
| `npm run test:i18n` | dictionary integrity, language persistence, stored-text translation, registration, verification |
| `npm run test:validation` | every Zod schema, valid + invalid input, and that every message has a Bangla translation |
| `npm run test:persistence` | notifications, and a simulated **page refresh** (a second process reloads the saved LocalStorage) |
| `npm run test:routes` | every route and menu entry resolves; each role sees only what it may open |

The tests run the real `src/services`, `src/validation`, `src/i18n` code in Node with an in-memory LocalStorage (`tests/register.mjs`). They do **not** render React or click buttons — see [section 8](#8-testing-and-verification-status).

---

## 2. Demo credentials and roles

All demo passwords are **`demo1234`**. They are stored in plain text in LocalStorage — this is a demo, not security.

### Three areas

| Area | URL | Sign-in |
|---|---|---|
| Public website | `/` | none |
| Student Portal | `/login` → `/student` | roll number + registration number + password |
| Administration Portal | `/admin/login` → `/admin` | e-mail + password |

### Administration accounts

| Role | E-mail | Scope |
|---|---|---|
| Super Admin | `super@demo.test` | everything |
| Department Officer | `dept@demo.test` | Department 1 only |
| Department Officer | `dept2@demo.test` | Department 2 only |
| Office Officer | `office@demo.test` | Registrar Office |
| Office Officer | `exam@demo.test` | Controller of Examinations Office |
| Office Officer | `accounts@demo.test` | Accounts Office |

### Student accounts (registration number = `REG-` + roll number)

| Roll number | Registration number | Department |
|---|---|---|
| `DEMO-0001` | `REG-DEMO-0001` | Department 1 |
| `DEMO-0002` | `REG-DEMO-0002` | Department 2 |
| `DEMO-0003` | `REG-DEMO-0003` | Department 2 |
| `DEMO-0004` | `REG-DEMO-0004` | Department 3 (no demo department officer) |
| `DEMO-0005` | `REG-DEMO-0005` | Department 1 |

You can also create your own student at `/register` (demo only — the account lives in your browser).
Department / office / faculty names are placeholders (`Department 1 [placeholder]`, …).

### What each role can do

| | Super Admin | Department Officer | Office Officer | Student |
|---|---|---|---|---|
| Applications visible | all | own department | tasks of own office | own only |
| Students, departments, offices, officers, services, workflows, notices, settings, audit logs | manage | – (students: view own department) | – | – |
| Assign / forward | yes | own unit | own unit | – |
| Verify academic information, recommend approval / rejection | yes | yes | – | – |
| Verify clearance and supporting documents, update processing, record collection details, record collection | yes | – | yes | – |
| Request correction, internal remarks, student-visible messages | yes | yes | yes | reply to corrections |
| Final approval, rejection, status override | yes | – | – | – |
| Payments (placeholder records) | yes | – | yes | – |

Permissions are enforced in three places (all **frontend only** — see limitations):
1. **Routes** — `ADMIN_NAV` in `src/constants/routes.js` drives both the sidebar and the route guard (`RequireAuth`).
2. **Application actions** — `can()` / `requirePermission()` in `src/services/permissions.js`: scope, workflow stage and role.
3. **Management modules** — `requireRole()` in the student, officer, organisation, service, workflow, notice and settings services.

A signed-in session is re-validated whenever shared data changes: a deactivated account is signed out; a changed role / department / office applies immediately.

---

## 3. What the prototype does

**Public website** — Home, About, Services (search + categories) and service detail, Guidelines, Process, Notices (search + categories), FAQ, Contact (message saved to LocalStorage only), **Track Application** (Application ID + Student ID, limited information, live), **Verify Document**, **Student Registration**, student / staff sign-in, forgot-password (demo: nothing is sent), 404 page.

**Student Portal** — Dashboard (live counts, draft banner, quick track), **6-step application wizard** (personal → academic → documents → supporting files → review & declaration → submission; auto-saved draft per student; file *metadata only*), My Applications (search + status filter), application detail (progress timeline, office messages, **correction reply with optional file attachments**), Track, Notifications (live badge), Profile (contact details editable), Help.

**Administration Portal** — Dashboard (statistics, charts, pending tasks, activity), All / New / Pending applications with filters, **application review page** with every workflow action, staff **Notifications** (live badge), and — Super Admin — Document Services, Student / Department / Officer management, **Workflow Management** (configurable stages per service), Payment records (placeholder), Notice management (publish / schedule / unpublish), Reports, Audit Logs, Settings (public contact details, file limits, *Reset demo data*).

**Cross-cutting** — English / বাংলা switcher, shared LocalStorage as the single source of truth, status history and audit log for every action, student *and* staff notifications, error boundary, loading / empty / error / success states.

---

## 4. Application workflow

```
Student submission → Admin assignment → Department verification → Clearance
→ Office processing → Final approval → Document preparation → Collection (student collects)
```

Stages (`src/constants/workflow.js`): `submission`, `department_verification`, `clearance`, `office_processing`, `final_approval`, `document_preparation`, `collection`.

Statuses (`src/constants/status.js`): `draft`, `submitted`, `department_review`, `office_review`, `final_approval`, `correction_requested`, `approved`, `rejected`, `ready_for_collection`, `completed`.

* **Configurable per service.** Super Admin → *Workflow Management* chooses the stages (and an optional fixed office per stage) for each document service. The shipped defaults have four shapes (5, 5, 6 and 7 stages). **A workflow is copied into each application when it is submitted**, so changing it affects only new applications.
* **Several services in one application** are merged into one ordered pipeline.
* **Assignment.** A new application is with its department; officers accept it, and a Super Admin / the unit's officers can assign it to a specific officer (or "assign to me"). Each hand-off notifies the staff of the receiving unit.
* **Gates.** Department approval needs academic information verified; leaving *clearance* needs a successful clearance result; leaving *office processing* needs documents verified; only a Super Admin gives *final approval*; completion needs "collected by".
* **Correction.** Any open stage can request a correction (with a message). The application waits for the student, who replies (optionally attaching files); it then **resumes at the same stage**. The officers handling it are notified.
* **Rejection** ends the application and notifies the student; a rejected or completed application cannot be advanced.
* **History & notifications.** Every action adds a status-history entry (student-visible or internal), an audit-log row, and — where relevant — a student notification and / or staff notification.

---

## 5. Project structure

```
pust-portal/
├─ index.html              # Vite entry (favicon, Noto Sans Bengali font)
├─ vite.config.js          # React + Tailwind (v4 Vite plugin)
├─ package.json
├─ public/favicon.svg      # neutral placeholder icon (not an official logo)
├─ tests/                  # Node test suites + tiny test bootstrap (see section 8)
└─ src/
   ├─ main.jsx             # seeds mock data, repairs stored data, applies saved language, renders <App/>
   ├─ App.jsx              # I18nProvider → Router → AuthProvider → ErrorBoundary → routes
   ├─ index.css            # Tailwind 4 theme tokens (institutional blue palette), base + component styles
   ├─ router/              # index.jsx (all routes), guards.jsx (RequireAuth), placeholderRoutes.js
   ├─ layouts/             # PublicLayout, StudentLayout, AdminLayout, PortalShell (top bar + sidebar drawer)
   ├─ pages/
   │  ├─ public/           # Home, About, Services, ServiceDetail, Guidelines, Process, Notices, Faq, Contact,
   │  │                    # Track, Register, VerifyDocument, StudentLogin, AdminLogin, ForgotPassword, NotFound
   │  ├─ student/          # Dashboard, Apply, MyApplications, ApplicationDetail, TrackApplication,
   │  │                    # Notifications, Profile, Help
   │  └─ admin/            # Dashboard, ApplicationsList, ApplicationReview, AdminNotifications, DocumentServices,
   │                       # Workflow, Students, StudentProfile, Departments, Officers, Payments,
   │                       # NoticesAdmin, Reports, AuditLogs, Settings
   ├─ components/
   │  ├─ ui/               # Button, FormField, Modal, ActionDialog, FormModal, DataTable, Pagination, Badge,
   │  │                    # StatusBadge, States (loading/empty/error), Accordion, LanguageSwitcher,
   │  │                    # NotificationList, ErrorBoundary, PageHeader, SectionHeading …
   │  ├─ layout/           # Header, Navbar, Footer, Logo, Sidebar
   │  ├─ public/           # ServiceCard, NoticeCard, ProcessSteps, ContactInfo, PageIntro
   │  ├─ application/      # ApplicationWizard (+ steps/), FileUploader, ApplicationSummary, ReplyForm,
   │  │                    # OfficeMessages, ServiceSelectCard, QuantityStepper, ConfirmationScreen …
   │  ├─ student/          # ApplicationsTable, ApplicationTimeline, StatCard
   │  └─ admin/            # AdminApplicationRow, AdminHistory, StageTracker, Charts, PermissionMatrix …
   ├─ context/             # AuthContext (session + live re-validation), NotificationContext (student, live)
   ├─ hooks/               # useLiveData / useLiveQuery (re-read LocalStorage on change), useAsyncData,
   │                       # useSimulatedLoad, useStaffNotifications, useDocumentTitle, useAuth …
   ├─ services/            # ★ the data layer — see below
   ├─ validation/          # Zod schemas: authSchema, publicSchemas, applicationSchemas
   ├─ constants/           # config (storage keys), roles, routes (+ nav / role access), status, workflow, payment …
   ├─ mockData/            # seed data: users, students, applications, services, notices, notifications, FAQ …
   ├─ i18n/                # translate.js, I18nContext.jsx, bn/*.js (English → Bangla dictionary)
   └─ utils/               # storage.js (LocalStorage wrapper), workflowCore.js (stage logic), format, lookups …
```

**`src/services/` is the integration boundary.** Components never touch LocalStorage directly; they call these modules, which read / write through `utils/storage.js`:

| Service | Responsibility |
|---|---|
| `authService` | student / staff sign-in, session, live re-validation |
| `applicationService` | create / read / list (scoped) applications, history views |
| `applicationActions` | **every workflow action** (advance, verify, recommend, approve, reject, correction, assign, forward, remark, message, payment, collection …) with permission + gate checks |
| `permissions` | `can()` per role / scope / stage; `requireRole()` for management modules |
| `submissionService`, `draftService` | wizard submission (validated) and per-student draft |
| `workflowService`, `utils/workflowCore` | per-service workflows, stage → status → handler logic |
| `notificationService` | student and staff notifications |
| `auditService`, `reportService` | audit log, dashboard / report aggregates |
| `studentService`, `officerService`, `orgService`, `serviceCatalog`, `noticeService`, `settingsService` | management modules (Super Admin) |
| `trackingService`, `verificationService` | public tracking and document check (limited fields) |
| `dataMigration` | repairs stored applications on every start (never reseeds) |

---

## 6. LocalStorage mock data

Every key is prefixed **`pust-portal:`** (e.g. `pust-portal:applications`). Values are JSON. `utils/storage.js` is the only reader / writer; every write dispatches a `pust:storage` event and the hooks re-read, so all screens (and other browser tabs) stay in step.

| Key | Content | Written by |
|---|---|---|
| `seedVersion` | number (currently `5`); seed data is written only when it differs | `mockData/index.js` |
| `session` | signed-in user (no password) | `authService` |
| `language` | `"en"` or `"bn"` | `i18n/translate.js` |
| `users` | 5 students + 6 staff (role, department / office, **plain-text demo password**, active) | `studentService`, `officerService`, `authService` |
| `applications` | applications (see shape below) — 15 seeded, covering every status | `applicationService`, `applicationActions` |
| `applicationDrafts` | `{ [studentId]: { values, step, updatedAt } }` — wizard draft, file *names* only | `draftService` |
| `services` | 20 document services (EN + BN names, requirements, fee = `null`, active) | `serviceCatalog` |
| `workflows` | `{ [serviceSlug]: [{ id, officeId }] }` | `workflowService` |
| `notifications` | student notifications (`studentId`) **and** staff notifications (`staffId`) | `notificationService` |
| `notices` | 6 notices (one unpublished draft) | `noticeService` |
| `auditLogs` | every action, newest first | `auditService` |
| `faculties`, `departments`, `offices` | 1 faculty, 3 departments, 3 offices (placeholder names) | `orgService` |
| `settings` | public contact details + file limits (absent = defaults) | `settingsService` |
| `contactMessages` | messages from the Contact form (created on first use) | `ContactPage` |
| `documentTypes`, `messages` | **legacy** — seeded but not used by any current code; kept for compatibility | – |

### Application record (abridged)

```jsonc
{
  "id": "APP-0001", "studentId": "u-student-1",
  "applicant": { "fullName": "…", "roll": "DEMO-0001", "registration": "REG-DEMO-0001", "fatherName": "…", "motherName": "…", "mobile": "…", "email": "…" },
  "academic":  { "facultyId": "fac-1", "departmentId": "dept-1", "degree": "…", "session": "…", "examYear": "2024", "passingYear": "2025" },
  "items":     [{ "serviceSlug": "academic-transcript", "serviceName": "…", "serviceNameBn": "…", "quantity": 2, "unitFee": null }],
  "files":     [{ "id": "…", "name": "student-id-card.jpg", "size": 184320, "type": "image/jpeg", "kind": "id", "addedAt": "…" }],   // metadata only
  "status": "department_review",
  "workflow":  { "stages": [{ "id": "submission", "officeId": null }, …], "index": 1 },            // snapshot copied at submission
  "assignedTo": { "type": "department", "id": "dept-1", "name": "…" },  "assignedOfficerId": "u-dept-1",
  "verification": { "academic": null, "clearance": null, "documents": null },
  "flags": { "studentReplied": false },  "resumeStatus": null,
  "messages": [{ "id": "…", "from": "student|office", "text": "…", "at": "…", "attachments": [{ "id": "…", "name": "…", "size": 0 }] }],
  "history":  [{ "id": "…", "type": "status|remark|…", "status": "…", "prevStatus": "…", "internal": false, "by": "student|department|office|admin",
                 "actor": { "id": "…", "name": "…", "role": "…" }, "unitId": "…", "note": "…", "remark": "…", "at": "…" }],
  "payment":    { "status": "pending", "amount": null, "currency": "BDT", "method": null, "transactionId": null },   // placeholder
  "processing": { "status": "in_progress", "note": "…" },  "collection": { "status": "ready", "instructions": "…", "collectedBy": "…", "collectedAt": "…" },
  "createdAt": "…", "updatedAt": "…"
}
```

**Notes**
* Notification and history text is stored in **English** and translated when displayed (see section 7).
* **Reset demo data** (Admin → Settings) deletes every `pust-portal:` key, re-seeds, and keeps the chosen language. Changing `SEED_VERSION` in `mockData/index.js` makes every browser re-seed on next load — which **erases local changes**; only do that deliberately.
* LocalStorage holds roughly 5 MB per origin. If a write fails the app shows "Could not save…" instead of losing data silently.
* Browsers keep the data until it is cleared; opening the app in a private window starts from the seed data.

---

## 7. Languages and responsive design

**English | বাংলা** — a switcher in the public header and the Student / Admin top bars; the choice is saved (`language` key), sets `<html lang>`, and is shared between tabs. The English text is the translation key (`t('Sign in')`); `src/i18n/bn/*.js` maps English → Bangla and `{0}`, `{1}` are placeholders. Text without an entry falls back to English. English text **stored** by services (notifications, history, audit log, error messages) is translated at display time through pattern entries. Dates and counts use Bangla numerals in Bangla mode; IDs, roll numbers, e-mails and file names are never changed. Not translated: names of people and text typed in by administrators. **The Bangla wording should be reviewed by a native speaker or the university before launch.** To add a string: wrap it with `t('…')` (or `tr('…')` outside components), add the pair to `src/i18n/bn/`, run `npm run test:i18n`.

**Responsive** — checked on every public, student and admin page, in both languages, at 375 px (phone), 768 px (tablet) and 1280 px (desktop): no horizontal page scrolling; wide tables scroll inside their own container; lists become cards on phones; the sidebar becomes a drawer; Bangla text gets extra line-height.

---

## 8. Testing and verification status

### Automated (`npm test`) — all passing when this README was written

| Suite | Covers |
|---|---|
| workflow | submission → assignment → correction + reply → department verification → clearance → processing → final approval → preparation → collection; scoping of visibility; student / public / internal history; custom workflow |
| workflows | all 20 services end to end with the correct officer at every stage; merged multi-service application; rejection; correction at clearance and resume |
| roles | allowed and refused actions for Super Admin, both officer roles and students; management modules refused to non-Super-Admins; live session sync (reassign / deactivate) |
| i18n | ≥1,200 translations, placeholder safety, persisted language, English → Bangla stored text, error messages in the active language, Bangla dates, registration, verification privacy |
| validation | every Zod schema (login, registration, verification, contact, tracking, 6-step wizard) with valid and invalid input; every message translated |
| persistence | notifications to students and staff; attachments on correction replies; repair of legacy data; **simulated page refresh**; finishing the workflow after refresh; *Reset demo data* |
| routes | all routes / menus resolve; role-specific menus |

### Additional checks run during development (not shipped as scripts)

* All 59 pages (public, student, each admin role) were server-rendered in both languages with stand-ins for the router / icon / form libraries: **0 render errors, 0 console warnings, 0 untranslated UI strings in Bangla mode, 0 Bangla leaking into English mode**.
* The same pages were laid out with the real compiled Tailwind CSS in headless Chromium at 375 / 768 / 1280 px: **no horizontal page overflow**; key pages were also inspected as screenshots.
* Every internal link on every rendered page resolves to a route; every `<Button>` / `<Link>` has an action or destination (static scan).
* A full `esbuild` bundle of the app (all internal imports / exports resolve) and a check that every imported package is declared in `package.json`.

### Not verified (please run these once)

* **`npm run build` and `npm run dev` were not run by the author of this phase** (the build environment had no network, so Vite and the other packages could not be installed). Run `npm install && npm run build` first; if it reports an error, that is new information.
* **Real-browser behaviour was not tested**: clicking, typing into forms with React Hook Form, modal focus handling, drag-and-drop file upload, the mobile menu drawer, cross-tab live updates, keyboard navigation and screen-reader behaviour.
* The Zod tests were run against Zod 3.25 (the only copy available offline); the project uses Zod 4 — `npm run test:validation` after `npm install` runs them against the real version.
* Browsers other than headless Chromium; printing; very old devices.

### Manual browser checklist (≈15 minutes)

1. `/` → click every header / footer link; switch to বাংলা and back; reload (language stays).
2. `/register` → create a student → sign in at `/login`.
3. Student: Apply → complete all 6 steps (try invalid input first) → submit → note the Application ID → Track it on the public Track page.
4. `/admin/login` as `dept@demo.test` → accept it, verify academic info, request a correction. Student: open the application → reply (attach a file).
5. Department Officer: approve → Office officers (`accounts@…`, `exam@…`) → clearance → documents → processing. Super Admin: final approval. Office: prepare, then record "collected by".
6. At each step watch the notification badges (student and staff), the status history, and the Student dashboard; refresh the page — nothing should change.
7. Resize the window to phone width on a list page, a review page and the wizard.
8. Super Admin → Settings → *Reset demo data*.

---

## 9. Known limitations

* **Not secure.** Passwords are plain text in LocalStorage; every permission check runs in the browser and anyone can edit LocalStorage. Real authorization must be done on a server.
* **No real files.** Only name / type / size are stored; nothing is uploaded or downloadable (notice attachments are placeholders).
* **No real payments.** Amounts stay empty until fees are configured; "paid" is a manual flag.
* **No e-mail / SMS.** Forgot-password and Contact send nothing; "notifications" are in-app only.
* **Single browser.** Data is per browser profile; users do not share data, and two tabs use last-write-wins (no conflict handling).
* **Verify Document** checks Application IDs of *completed* demo applications only; it is not an official verification service (documents carry no serial number / QR code here).
* **Seed data is fictional:** names, departments, offices, session / degree values and every fee are placeholders. The university name is shown with its Bangla name; official addresses, phone numbers, e-mail and office hours are placeholders.
* **Bangla translations are unreviewed** by a native speaker; the secondary-language labels for services use the seed Bangla names.
* **Pagination:** only the admin applications list is paginated (10 per page); other lists show everything. Performance with thousands of records was not tested.
* The unit tests do not render React; UI behaviour relies on the checks listed in section 8.

---

## 10. Backend integration guide (suggested Go REST API + PostgreSQL)

> **Everything in this section is a suggested design. None of it is implemented or tested.** No Go code, database or real authentication exists in this repository.

### 10.1 How to integrate

`src/services/*` is the only layer that knows where data lives. To connect a backend:

1. Keep every service's exported function names and return shapes; replace the body with an API call (`fetch` / a small client in `src/api/`). Pages and components then need no change.
2. Make service methods `async` and move loading to a data-fetching hook (`useLiveData` / `useLiveQuery` currently re-read LocalStorage synchronously; replace them with TanStack Query, SWR or a small hook with polling / Server-Sent Events). `useAsyncData` and `useSimulatedLoad` already model loading and error states.
3. **Port the rules, not just the data.** `services/permissions.js`, `utils/workflowCore.js` and `services/applicationActions.js` contain the business rules (who may do what, stage gates, what status follows, who is notified). The server must implement them; the frontend copy should then only hide / disable controls.
4. Delete the seeding / repair / reset code (`mockData/`, `dataMigration`) and the `pust-portal:*` storage once the API is the source of truth; keep `language` and the in-progress wizard draft client-side if wanted.
5. Replace `authService` with real login (below). Stop storing `password` anywhere in the client.

### 10.2 Authentication and authorisation (suggested)

* Two login flows kept as today: students (`roll` + `registration` + password) and staff (e-mail + password). Store **password hashes (argon2id or bcrypt)**, never plain text.
* Issue short-lived access tokens (JWT) with a refresh token in an `HttpOnly; Secure; SameSite` cookie, or server-side sessions. Rate-limit and lock out repeated failures. Provide a real password-reset flow (e-mailed single-use token).
* Authorise **on the server** from the token's role + department / office + the application's current stage. Use database transactions for every workflow action and an `updated_at` / `version` check (`If-Match` header or `409 Conflict`) to replace today's last-write-wins.
* Students may only read / write their own applications; officers only those in their scope; the public endpoints below must return only the limited fields the frontend shows today.

### 10.3 Suggested REST API (`/api/v1`, JSON)

Roles: **P** public · **S** student · **D** department officer · **O** office officer · **A** super admin. "scoped" = server filters to the caller's department / office / own records. The last column is the frontend function that would call it.

**Auth**

| Method & path | Role | Purpose | Frontend |
|---|---|---|---|
| `POST /auth/student/login` | P | roll + registration + password → tokens + user | `authService.loginStudent` |
| `POST /auth/staff/login` | P | e-mail + password → tokens + user | `authService.loginStaff` |
| `POST /auth/refresh`, `POST /auth/logout` | any | rotate / revoke | `authService.logout` |
| `GET /auth/me` | any | current user (replaces live session sync) | `authService.syncSession` |
| `POST /auth/password-reset`, `POST /auth/password-reset/confirm` | P | forgot-password | Forgot page |
| `POST /students/register` | P | self-registration | `studentService.register` |

**Public**

| Method & path | Role | Purpose | Frontend |
|---|---|---|---|
| `GET /services`, `GET /services/{slug}` | P | active catalogue (EN + BN fields, requirements, fee, workflow summary) | `getActiveServices`, `getServiceBySlug` |
| `GET /notices` (`?category=&q=`) | P | published notices whose date has arrived | `noticeService` |
| `GET /settings/public` | P | contact details | `settingsService` |
| `POST /contact-messages` | P | contact form | `ContactPage` |
| `GET /public/track?applicationId=&studentId=` | P | limited status view (no personal data) | `trackingService.lookup` |
| `GET /public/verify/{applicationId}` | P | document check — `404` for unknown **and** not-completed | `verificationService.verify` |

**Student (own data only)**

| Method & path | Role | Purpose | Frontend |
|---|---|---|---|
| `GET /me/applications` (`?status=&q=&page=`) | S | my applications | `applicationService.listByStudent` |
| `POST /applications` | S | submit (validated; server copies the service workflow into the application, generates `APP-xxxx`, notifies the department) | `submissionService.submit` |
| `GET /me/applications/{id}` | S | detail incl. student-visible history and messages | `applicationService.getOwned` |
| `POST /me/applications/{id}/replies` | S | reply to a correction (`multipart`: text + files) | `applicationActions.studentReply` |
| `GET / PUT / DELETE /me/draft` | S | wizard draft | `draftService` |
| `GET /me/notifications`, `POST /me/notifications/{id}/read`, `POST /me/notifications/read-all` | S | notifications | `notificationService` |
| `GET / PATCH /me/profile` | S | read; edit contact details only | `studentService` |
| `POST /files` (or pre-signed upload URL) | S / staff | upload a supporting file → `{ id, name, size, type }` | `FileUploader` |

**Staff — applications** (each action is one `POST`; the server checks role, scope, stage gates and returns the updated application)

| Method & path | Role | Purpose | Frontend |
|---|---|---|---|
| `GET /admin/applications` (`?scope=all\|new\|pending\|mine&status=&department=&service=&q=&page=`) | A D O (scoped) | lists | `applicationService.listScoped` |
| `GET /admin/applications/{id}` | A D O (scoped) | full record + internal history | `getById` |
| `POST /admin/applications/{id}/advance` | A D O | accept / forward to the next stage (`collectionNote`, `collectedBy` in body) | `A.advance` |
| `POST …/department-approve` | A D | department approval | `A.deptApprove` |
| `POST …/recommend` | A D | `{ decision: approve\|reject, note }` | `A.recommend` |
| `POST …/verify-academic`, `…/verify-clearance`, `…/verify-documents` | D · O · O (A all) | record a verification result | `A.verify*` |
| `POST …/approve`, `POST …/reject` | A | final decision | `A.approve`, `A.reject` |
| `POST …/request-correction` | A D O | `{ message }` | `A.requestCorrection` |
| `POST …/ack-reply` | A D O | clear the "student replied" flag | `A.ackReply` |
| `POST …/assign` (`{ officerId }`), `POST …/forward` (`{ unitType, unitId }`) | A D O | assignment / forwarding | `A.assign`, `A.forward` |
| `POST …/messages`, `POST …/remarks` | A D O | student-visible message / internal remark | `A.messageStudent`, `A.addRemark` |
| `POST …/progress`, `POST …/processing`, `PUT …/collection` | A O (progress also D) | progress note; processing status; collection details | `A.postProgress`, `A.setProcessing`, `A.setCollection` |
| `PUT …/payment` | A O | placeholder payment status | `A.setPayment` |
| `POST …/status` | A | manual status override | `A.updateStatus` |
| `GET /admin/notifications`, `POST …/{id}/read`, `POST …/read-all` | A D O | staff notifications | `useStaffNotifications` |
| `GET /admin/officers/eligible?applicationId=` | A D O | officers who may take the application | `officerService.eligibleFor` |

**Staff — management (Super Admin unless noted)**

| Method & path | Purpose | Frontend |
|---|---|---|
| `GET / POST /admin/students`, `GET / PUT /admin/students/{id}`, `POST …/{id}/activate`, `…/deactivate` | students (`GET` also D, own department) | `studentService` |
| `GET / POST / PUT /admin/departments`, `/admin/offices`, `GET /admin/faculties` | organisation | `orgService` |
| `GET / POST / PUT /admin/officers`, activate / deactivate | officer accounts | `officerService` |
| `GET / POST / PUT / DELETE /admin/services`, `POST …/{slug}/activate`, `…/deactivate` | document services (`DELETE` → `409` if applications use it) | `serviceCatalog` |
| `GET / PUT /admin/workflows/{slug}` | stages for a service | `workflowService` |
| `GET / POST / PUT / DELETE /admin/notices`, `POST …/{id}/publish`, `…/unpublish` | notices | `noticeService` |
| `GET / PUT /admin/settings` | contact details, file limits | `settingsService` |
| `GET /admin/payments` (`A`, `O` scoped) | payment placeholder list | `PaymentsPage` |
| `GET /admin/reports/summary`, `GET /admin/dashboard` (scoped) | statistics / charts | `reportService`, `applicationStats` |
| `GET /admin/audit-logs` (`?q=&page=`) | audit trail | `auditService` |

**Conventions (suggested):** versioned prefix `/api/v1`; `Content-Type: application/json`; pagination `?page=&pageSize=` returning `{ items, total }`; errors as `{ "error": { "code": "validation_failed", "message": "…", "fields": { "email": "…" } } }` with `400 / 401 / 403 / 404 / 409 / 422`; ISO-8601 UTC timestamps; ids as strings. The frontend already treats service errors as `Error(message)`, so mapping `error.message` keeps the UI unchanged — but send **message keys + params** (see 10.6) so Bangla works.

### 10.4 PostgreSQL schema sketch (suggested)

```sql
CREATE TYPE user_role AS ENUM ('student','super_admin','department_officer','office_officer');
CREATE TYPE app_status AS ENUM ('draft','submitted','department_review','office_review','final_approval',
  'correction_requested','approved','rejected','ready_for_collection','completed');
CREATE TYPE stage_id AS ENUM ('submission','department_verification','clearance','office_processing',
  'final_approval','document_preparation','collection');
CREATE TYPE payment_status AS ENUM ('pending','paid','failed','refunded');

CREATE TABLE faculties   (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE departments (id text PRIMARY KEY, faculty_id text REFERENCES faculties(id), name text NOT NULL UNIQUE);
CREATE TABLE offices     (id text PRIMARY KEY, name text NOT NULL UNIQUE);

CREATE TABLE users (                       -- students and staff
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role user_role NOT NULL,
  name text NOT NULL, email text UNIQUE, mobile text,
  password_hash text NOT NULL,
  roll text, registration text,            -- students
  department_id text REFERENCES departments(id),   -- students, department officers
  office_id text REFERENCES offices(id),           -- office officers
  degree text, session text, father_name text, mother_name text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (roll), UNIQUE (registration),
  CHECK (role <> 'department_officer' OR department_id IS NOT NULL),
  CHECK (role <> 'office_officer' OR office_id IS NOT NULL)
);

CREATE TABLE document_services (
  slug text PRIMARY KEY, category text NOT NULL,
  name_en text NOT NULL, name_bn text NOT NULL, description text,
  required_documents text[] NOT NULL DEFAULT '{}',
  fee numeric(12,2),                       -- NULL = "to be confirmed"
  processing_time text, delivery_method text, eligibility text,
  active boolean NOT NULL DEFAULT true
  -- the frontend lets some CATEGORIES order several copies (QUANTITY_CATEGORIES in constants/applicationConfig.js);
  -- a backend could instead store a per-service max_quantity int NOT NULL DEFAULT 1
);
CREATE TABLE service_workflow_stages (     -- the *template* edited in Workflow Management
  service_slug text REFERENCES document_services(slug) ON DELETE CASCADE,
  position int NOT NULL, stage stage_id NOT NULL, office_id text REFERENCES offices(id),
  PRIMARY KEY (service_slug, position)
);

CREATE SEQUENCE application_seq;
CREATE TABLE applications (
  id text PRIMARY KEY DEFAULT 'APP-' || lpad(nextval('application_seq')::text, 4, '0'),
  student_id uuid NOT NULL REFERENCES users(id),
  applicant jsonb NOT NULL, academic jsonb NOT NULL,        -- snapshot at submission
  department_id text NOT NULL REFERENCES departments(id),   -- denormalised from academic, used for scoping
  status app_status NOT NULL, resume_status app_status,
  stage_index int NOT NULL,
  assigned_unit_type text CHECK (assigned_unit_type IN ('department','office','authority')),
  assigned_unit_id text, assigned_officer_id uuid REFERENCES users(id),
  student_replied boolean NOT NULL DEFAULT false,
  verification jsonb NOT NULL DEFAULT '{}',                 -- academic / clearance / documents results
  payment_status payment_status NOT NULL DEFAULT 'pending', payment jsonb,
  processing jsonb, collection jsonb,
  version int NOT NULL DEFAULT 1,                           -- optimistic concurrency
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE application_stages (          -- the workflow COPIED at submission (so later template edits don't affect it)
  application_id text REFERENCES applications(id) ON DELETE CASCADE,
  position int NOT NULL, stage stage_id NOT NULL, office_id text REFERENCES offices(id),
  PRIMARY KEY (application_id, position)
);
CREATE TABLE application_items (
  application_id text REFERENCES applications(id) ON DELETE CASCADE,
  service_slug text REFERENCES document_services(slug), quantity int NOT NULL CHECK (quantity > 0), unit_fee numeric(12,2),
  PRIMARY KEY (application_id, service_slug)
);
CREATE TABLE application_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id text REFERENCES applications(id) ON DELETE CASCADE,
  name text NOT NULL, size_bytes bigint, mime_type text, kind text,
  storage_key text NOT NULL,               -- object-storage key (S3 / MinIO); never the file in the DB
  uploaded_by uuid REFERENCES users(id), added_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE application_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id text REFERENCES applications(id) ON DELETE CASCADE,
  from_student boolean NOT NULL, sender_id uuid REFERENCES users(id), office_name text, body text NOT NULL,
  attachment_file_ids uuid[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE application_history (         -- the timeline; append-only
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id text REFERENCES applications(id) ON DELETE CASCADE,
  type text NOT NULL, status app_status, prev_status app_status, internal boolean NOT NULL DEFAULT false,
  actor_id uuid REFERENCES users(id), actor_name text, actor_kind text,   -- student | department | office | admin
  unit_id text, note_key text, note_params jsonb, remark text,             -- see 10.6
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES users(id),                         -- student OR staff member
  type text NOT NULL, title_key text NOT NULL, message_key text NOT NULL, params jsonb,
  application_id text REFERENCES applications(id) ON DELETE SET NULL,
  read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE application_drafts (student_id uuid PRIMARY KEY REFERENCES users(id), step int, values jsonb, updated_at timestamptz);
CREATE TABLE notices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text, category text, summary text,
  published boolean NOT NULL DEFAULT false, publish_date date, attachment_key text);
CREATE TABLE contact_messages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, email text, subject text, body text, created_at timestamptz DEFAULT now());
CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE audit_logs (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), actor_id uuid, actor_name text, actor_role text,
  action_key text, params jsonb, application_id text, prev_status app_status, new_status app_status, details text);

CREATE INDEX ON applications (student_id);
CREATE INDEX ON applications (department_id, status);
CREATE INDEX ON applications (assigned_unit_type, assigned_unit_id, status);
CREATE INDEX ON applications (assigned_officer_id) WHERE assigned_officer_id IS NOT NULL;
CREATE INDEX ON application_history (application_id, at);
CREATE INDEX ON notifications (recipient_id, read_at, created_at DESC);
CREATE INDEX ON audit_logs (at DESC);
```

Tune types and constraints with your DBA; the shape above mirrors what the frontend already stores.

### 10.5 Mapping from today's LocalStorage records

| LocalStorage | PostgreSQL |
|---|---|
| `users` | `users` (hash the passwords on import; students and staff in one table) |
| `applications[]` (nested object) | `applications` + `application_items` + `application_files` + `application_messages` + `application_history` + `application_stages` |
| `applications[].workflow` | `application_stages` (+ `applications.stage_index`) |
| `workflows[slug]` | `service_workflow_stages` |
| `notifications` (`studentId` / `staffId`) | `notifications.recipient_id` |
| `services`, `notices`, `settings`, `auditLogs`, `faculties/departments/offices` | same-named tables |
| `applicationDrafts` | `application_drafts` |

### 10.6 Further integration notes

* **Server-side workflow engine.** Implement the stage machine once (Go package), driven by `application_stages`: `advance` = next stage → status via the stage→status map → assignee via the stage's office or the application's department → history row → notifications → audit row, all in **one transaction**. The frontend's `utils/workflowCore.js` and the test suites (`tests/*.e2e.mjs`) describe the expected behaviour precisely and can be turned into API tests.
* **i18n of stored text.** Today notification / history / audit text is stored as English sentences and translated for display. With a backend, store a **message key + params** (`note_key`, `params`) and let the client translate (reuse `src/i18n/bn/*.js`, keyed by the same English templates). Return validation errors the same way.
* **Files.** Upload to object storage (S3 / MinIO) through the API or pre-signed URLs; validate size / MIME / extension on the server (the client rules in `utils/fileValidation.js` and Settings → file limits are advisory); virus-scan; stream downloads only to authorised users. Replace the metadata-only `files[]` with `application_files`.
* **Real-time.** Replace the `pust:storage` event with polling, Server-Sent Events or WebSockets; push staff / student notifications and "student replied" flags.
* **Payments.** Not implemented. `payment` is a placeholder flag; a gateway integration would need its own tables (invoice / transaction), webhooks and reconciliation. Fees are `NULL` until the university confirms them.
* **Data import.** `src/mockData/` is a ready-made fixture set for seeding a development database.
* **Operational checklist:** CORS limited to the frontend origin, HTTPS only, security headers, request-size limits, structured logging, audit-log retention, backups, rate limiting on login / public endpoints, and a privacy review of the public tracking / verification endpoints.
