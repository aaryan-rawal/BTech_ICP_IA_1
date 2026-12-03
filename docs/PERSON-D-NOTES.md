# Person D — Foundation, Auth, Portfolio API, Editor, Analytics & Admin

## 1. Plain-Language File Guide

### Shared Contract
- `shared/types.ts`: Canonical TypeScript types (`Editable<T>`, `Project`, `Section`, `PortfolioData`, `SnapshotData`) shared across frontend and backend.

### Server Foundation & Security
- `server/package.json`: Declares all backend dependencies (`express`, `mongoose`, `zod`, `@octokit/*`, `@google/generative-ai`, `@react-pdf/renderer`, `bcrypt`, `jsonwebtoken`, etc.) and scripts (`dev`, `start`, `seed`, `gen`, `test`, `lint`).
- `server/.env.example`: Documented environment variables required to boot the server.
- `server/src/config/env.js`: Validates environment variables with Zod on startup and exits early if required keys (`MONGO_URI`, `JWT_SECRET`, `TOKEN_ENC_KEY`) are missing or malformed.
- `server/src/config/db.js`: Connects and cleanly disconnects Mongoose.
- `server/src/utils/ApiError.js`: Standard error class carrying HTTP `status`, machine `code`, `message`, and optional `details`.
- `server/src/utils/asyncHandler.js`: Wraps async Express route handlers so rejected promises always reach the central error middleware.
- `server/src/utils/crypto.js`: AES-256-GCM `encrypt` and `decrypt` helpers using `TOKEN_ENC_KEY` (output format `iv:tag:data` in hex) to protect stored GitHub OAuth tokens.
- `server/src/middlewares/auth.middleware.js`: `requireAuth`, `requireAuthOrQueryToken` (supports `?token=` for SSE), and `requireRole` verify JWTs, check `User.isActive`, decrypt `githubToken` into `req.user.githubAccessToken`, and enforce role permissions.
- `server/src/middlewares/validate.middleware.js`: Runs Zod schemas on `body`, `query`, or `params`, replacing the target with parsed data or throwing `400 VALIDATION_ERROR`.
- `server/src/middlewares/error.middleware.js`: Maps `ApiError`, Zod, Mongoose, duplicate-key, and JWT errors to `{ success: false, error: { code, message, details? } }` without leaking stack traces.
- `server/src/middlewares/rateLimiters.js`: IP rate limiters for auth endpoints, public event ingestion, and general API traffic.
- `server/src/app.js`: Configures Helmet, CORS (`CLIENT_URL`), JSON body limit, cookie-parser, Morgan, MongoDB operator sanitization, health check, and automatic loading of `server/src/routes/*.routes.js`.
- `server/src/server.js`: Connects MongoDB and starts HTTP server with graceful `SIGINT`/`SIGTERM` shutdown.

### Models & Validators
- `server/src/models/User.js`: User schema with unique lowercase `email`, hidden `passwordHash`, sparse `githubId`/`githubUsername`, hidden encrypted `githubToken`, `role`, and `isActive`.
- `server/src/models/Portfolio.js`: Editable portfolio layer (`ownerId` unique, `slug` unique `/^[a-z0-9-]{3,30}$/`, status lifecycle, `Editable` headline/bio/descriptions, projects, languages, contributions, sections, theme, `takedown`).
- `server/src/models/Event.js`: Analytics event log (`VIEW`, `RESUME_DOWNLOAD`, `PROJECT_CLICK`) with a 180-day MongoDB TTL index on `at`.
- `server/src/models/Template.js`: Template catalog metadata (`minimal`, `bento`, `terminal`).
- `server/src/validators/{auth,portfolio,event,admin}.validator.js`: Zod validation schemas for all Person D endpoints.

### Controllers, Routes & Tests
- `server/src/controllers/auth.controller.js` & `routes/auth.routes.js`: Registration (bcrypt cost 12), login, `/auth/me`, and GitHub OAuth (`/auth/github` + `/auth/github/callback` with CSRF state cookie and AES-256-GCM token encryption).
- `server/src/controllers/portfolio.controller.js` & `routes/portfolio.routes.js`: `GET/PATCH /portfolios/me` (auto-sets `isEdited: true` on text edits, enforces ownership), `POST /portfolios/me/publish` (READY only, returns 3 slug suggestions on 409 conflict, blocks TAKEN_DOWN), `POST /portfolios/me/unpublish`.
- `server/src/controllers/public.controller.js` & `routes/public.routes.js`: `GET /public/portfolios/:slug` (404 unless PUBLISHED; records daily deduplicated `VIEW` via SHA-256 of IP + UA + UTC date) and `POST /public/portfolios/:slug/events`.
- `server/src/controllers/analytics.controller.js`: `GET /portfolios/me/analytics` aggregating daily views, downloads, clicks, top clicked projects, and referrers.
- `server/src/controllers/template.controller.js` & `routes/template.routes.js`: `GET /templates`.
- `server/src/controllers/admin.controller.js` & `routes/admin.routes.js`: ADMIN-only `/admin/stats`, `/admin/quota` (reads `ApiQuota`), paginated `/admin/generations` & `/admin/users`, and `PATCH /admin/portfolios/:id` (`TAKEDOWN` requiring reason, `RESTORE`).
- `server/tests/ownership.test.js`: Supertest + Vitest suite verifying cross-user `PATCH /portfolios/me` isolation, `isEdited` tracking, unpublished/taken-down `404` public checks, and admin takedown reason enforcement.

### Client Foundation, Auth, Workspace, Editor & Admin
- `client/lib/api.ts`: `apiFetch` (Bearer token attachment + `{success, data}` unwrapping + `ApiClientError`) and `streamGeneration` (SSE over `fetch` + `ReadableStream`).
- `client/lib/auth-context.tsx` & `client/components/AuthGuard.tsx`: Session provider (`AuthProvider`, `useAuth`) and route guard supporting role checks.
- `client/app/(auth)/{login,signup}/page.tsx`: RHF + Zod forms with show/hide password, toasts, OAuth support, and role-based redirects.
- `client/app/app/layout.tsx`: Responsive creator workspace shell with sidebar/drawer navigation.
- `client/app/app/page.tsx`: Creator dashboard with status, sync trigger, PDF link, copy link, and traffic chart.
- `client/app/app/generate/page.tsx`: Real-time SSE generation checklist with spinners, per-step elapsed ms, retry, and fixture mock mode.
- `client/app/app/editor/page.tsx` & `client/components/editor/*`: Split-screen editor with Profile, Projects (`dnd-kit` reorder + custom projects), Sections, and Theme panels, debounced autosave (`Saving...`/`Saved`), one-step undo, and desktop/mobile live `<TemplateRenderer>` preview.
- `client/app/app/templates/page.tsx`: Interactive templates switcher preserving edits.
- `client/app/app/analytics/page.tsx` & `client/components/charts-app/ViewsChart.tsx`: Creator analytics dashboard with Recharts area chart, top projects, and referrers.
- `client/app/admin/page.tsx` & `client/components/charts-app/QuotaChart.tsx`: Admin console with KPIs, GitHub API quota chart, paginated tables, search, and takedown dialog requiring a reason.

---

## 2. Commands to Install, Configure, Run, and Test (In Order)

### Standalone Setup (before merging teammates' code)
1. Install server dependencies:
   ```bash
   cd server
   npm install
   ```
2. Configure server environment:
   ```bash
   cp .env.example .env
   # Edit .env and set MONGO_URI, JWT_SECRET, CLIENT_URL, and 64-hex TOKEN_ENC_KEY
   ```
3. If testing the server standalone before Person A merges `Generation.js` and `ApiQuota.js`, temporarily copy `_stubs_for_D/server/src/models/*` into `server/src/models/` (delete them once merged).
4. Run Person D's server ownership & security tests (no MongoDB required):
   ```bash
   cd server
   npm test
   ```
5. Run ESLint on server code:
   ```bash
   cd server
   npm run lint
   ```
6. Start the server:
   ```bash
   cd server
   npm run dev
   ```
7. Client standalone/integrated check (after Person C merges `client/package.json`, `ui/*`, `TemplateRenderer.tsx`, `lib/theme.ts`, or using `_stubs_for_D/client/` temporarily):
   ```bash
   cd client
   npm install
   cp .env.example .env.local
   npm run dev
   ```

---

## 3. Five Likely Viva Questions & Answers

1. **Q: How do you guarantee one creator can never edit another creator's portfolio?**
   **A:** Every authenticated request goes through `requireAuth`, which verifies the JWT signature and sets `req.user.id` from the token's `sub` claim—never from request body or URL params. In `PATCH /api/v1/portfolios/me`, we query `Portfolio.findOne({ ownerId: req.user.id })` and perform an explicit `portfolio.ownerId.toString() !== req.user.id` check (`403 FORBIDDEN`), while `updatePortfolioSchema.strict()` rejects unexpected ownership fields. This is directly verified in `server/tests/ownership.test.js`.

2. **Q: Why does `streamGeneration` use `fetch` + `ReadableStream` instead of the browser's built-in `EventSource`?**
   **A:** Standard `EventSource` cannot attach custom `Authorization: Bearer <token>` headers, which would force putting sensitive JWTs in query strings (risking exposure in server/proxy logs). Using `fetch` with `ReadableStream` lets the client send the `Authorization` header while still parsing `event:` and `data:` SSE frames incrementally.

3. **Q: How are GitHub OAuth access tokens protected in MongoDB, and how do you avoid leaking them?**
   **A:** Tokens are encrypted using AES-256-GCM (`server/src/utils/crypto.js`) with a 12-byte random IV and 32-byte key (`TOKEN_ENC_KEY`), stored as `iv:tag:data` hex. On the `User` schema, `githubToken` and `passwordHash` have `select: false` plus a `toJSON` transform that strips them, so they are never returned in API responses. `requireAuth` explicitly selects and decrypts `githubToken` only into `req.user.githubAccessToken` in memory.

4. **Q: How do you preserve manual edits when a creator clicks "Sync GitHub" later?**
   **A:** The raw GitHub `Snapshot` and editable `Portfolio` are separate documents. Whenever a creator edits `headline`, `bio`, or a project's `description` via `PATCH /portfolios/me`, the controller marks `isEdited: true` on that field. During sync, `mergeSync()` checks `isEdited` and keeps the user's manual text instead of overwriting it.

5. **Q: How do you count unique daily portfolio views without storing visitors' raw IP addresses?**
   **A:** In `public.controller.js`, `computeVisitorHash()` computes a one-way SHA-256 hash of `ip + userAgent + YYYY-MM-DD` (UTC date). We check whether an `Event` with that `portfolioId`, `type: 'VIEW'`, and `visitorHash` already exists since UTC midnight; if not, we insert the event storing only the hash, never the raw IP. Events automatically expire after 180 days via a MongoDB TTL index.
