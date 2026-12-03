# Person A Notes — GitHub, Cache, Generation, SSE & Sync

## 1. File-by-File Guide (Plain English)

- **`shared/types.ts`**: Shared TypeScript types (`PortfolioData`, `SnapshotData`, `Project`, `Editable<T>`, etc.) kept byte-identical across all four teammates so backend and frontend agree on field names.
- **`server/src/models/Snapshot.js`**: Stores raw GitHub data (profile, up to 300 repos, aggregated language bytes, GraphQL contributions, and HTTP ETags) separately from the user's edited portfolio. Has a MongoDB TTL index on `expiresAt` so stale caches expire automatically.
- **`server/src/models/Generation.js`**: Tracks each portfolio generation job (`GENERATING`, `READY`, `FAILED`), per-step timings, `githubCalls`, `cacheHits`, `aiTokens`, and any failure details for SSE fallback and admin monitoring.
- **`server/src/models/ApiQuota.js`**: Records snapshots of GitHub rate-limit headers (`x-ratelimit-remaining`, `x-ratelimit-reset`) tagged by `tokenType` (`APP`, `OAUTH`, `UNAUTHENTICATED`) so admins can monitor API budget.
- **`server/src/utils/sse.js`**: Manages Server-Sent Events streams per `jobId`. Buffers emitted events in memory so late-connecting clients receive full replay, sends keep-alive comments every 15s, and cleans up sockets on disconnect.
- **`server/src/utils/jobLock.js`**: Lightweight in-memory single-flight lock preventing the same user from running overlapping generation or sync jobs (returns 409 conflict).
- **`server/src/services/github.service.js`**: The single gateway to GitHub (Octokit REST + GraphQL). Handles TTL snapshot caching, `If-None-Match` ETag conditional requests (304 hits cost zero quota), quota logging, 300-repo pagination, selective README/language fetching for top ~12 candidates, GraphQL contributions, `404` case suggestions, and rate-limit fallback to stale cache.
- **`server/src/services/generation.service.js`**: Orchestrates `runGeneration` (persisted pipeline updating `Portfolio` and `Generation`) and `runPreview` (unsaved preview pipeline). Calls Person B's static exports (`prescore`, `scoreRepos`, `cleanReadme`, `describeProject`, `writeBio`, `buildPortfolio`) and emits SSE `step`, `complete`, and `error` events.
- **`server/src/services/sync.service.js`**: Refreshes an existing portfolio's snapshot using forced ETag conditional fetches, computes `added`, `updated`, and `missing` repository counts, calls Person B's `mergeSync` to preserve manual edits (`isEdited: true`), and saves the updated portfolio.
- **`server/src/validators/generation.validator.js` & `preview.validator.js`**: Zod schemas validating GitHub username syntax and MongoDB `jobId` format.
- **`server/src/controllers/generation.controller.js`**: Starts async generation (`201 { jobId }`) with 409 lock checking and streams SSE events on `GET /generations/:jobId/stream` with strict owner authorization (`403` otherwise).
- **`server/src/controllers/preview.controller.js`**: Runs unsaved `runPreview` for public visitors.
- **`server/src/controllers/sync.controller.js`**: Enforces single-flight lock (`409 SYNC_IN_PROGRESS`) and 10-minute per-user cooldown (`429`) before invoking `runSync`.
- **`server/src/routes/generation.routes.js`, `preview.routes.js`, `sync.routes.js`**: Express routers exporting `basePath` for Person D's route auto-loader, wired with auth, Zod validation, and `express-rate-limit` (including 3/hour/IP on `/preview`).
- **`server/scripts/gen.js`**: CLI runner (`node scripts/gen.js <username>`) that runs `runGeneration` end-to-end and logs step durations, `githubCalls`, and `cacheHits` so you can prove caching on the second run.
- **`_stubs_for_A/`**: Temporary stand-ins for Person B and Person D modules so Person A can run and test standalone before merging.

---

## 2. How to Install, Configure, Run & Test (In Order)

### Step 1 — Install server dependencies (when running standalone with stubs)
```bash
cd gh-portfolio/server
npm init -y
npm pkg set type=module
npm install express mongoose zod express-rate-limit dotenv @octokit/rest @octokit/graphql
```
*(When merged with Person D's `server/package.json`, simply run `npm install` inside `gh-portfolio/server`.)*

### Step 2 — If testing Person A alone before merging teammates' code
Copy the stub files from `_stubs_for_A/server/src/*` into `server/src/*` (only temporarily for isolated testing—remove stubs before merging real Person B/D files):
```bash
cp -r ../_stubs_for_A/server/src/* ./src/
```

### Step 3 — Configure environment variables
Create `gh-portfolio/server/.env` with at least:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/gh_portfolio
GITHUB_APP_TOKEN=ghp_your_personal_access_token_optional
SNAPSHOT_TTL_HOURS=24
```

### Step 4 — Run the CLI generation & cache proof script
Run twice for the same GitHub username (e.g. `octocat`):
```bash
node scripts/gen.js octocat
node scripts/gen.js octocat
```
- **Run 1**: Fetches profile, repos, and top-12 READMEs/languages; prints `githubCalls > 0` and `cacheHits: 0`.
- **Run 2**: Hits the fresh MongoDB `Snapshot` (younger than `SNAPSHOT_TTL_HOURS`); prints `githubCalls: 0` and `cacheHits: 1`.
- Pass `--force` (`node scripts/gen.js octocat --force`) to exercise ETag `If-None-Match` conditional requests (`304 Not Modified`).

### Step 5 — Test HTTP & SSE endpoints (with Person D's `app.js` / `server.js`)
```bash
# 1. Start the API server
npm run dev

# 2. Public preview (3/hour/IP limit)
curl -X POST http://localhost:5000/api/v1/preview \
  -H "Content-Type: application/json" \
  -d '{"username":"octocat"}'

# 3. Start authenticated generation
curl -X POST http://localhost:5000/api/v1/generations \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"username":"octocat"}'

# 4. Stream SSE events (supports Bearer header or ?token=)
curl -N -H "Authorization: Bearer <TOKEN>" \
  http://localhost:5000/api/v1/generations/<JOB_ID>/stream

# 5. Sync portfolio (max 1 per 10 min)
curl -X POST http://localhost:5000/api/v1/portfolios/me/sync \
  -H "Authorization: Bearer <TOKEN>"
```

---

## 3. Five Likely Viva Questions & Answers

1. **Why do you store `Snapshot` and `Portfolio` as separate MongoDB collections instead of embedding GitHub data inside `Portfolio`?**
   - Keeping `Snapshot` separate decouples raw GitHub caching (with a TTL expiration index and ETags) from the user's curated, editable portfolio layer. Multiple generations or previews for the same GitHub username can reuse the cached `Snapshot`, and during `Sync`, we can safely replace the `Snapshot` and run `mergeSync()` without accidentally wiping out fields where `isEdited === true`.

2. **How do you stay within GitHub's 60 req/hr unauthenticated or 5,000 req/hr authenticated rate limit?**
   - Four layers: (1) TTL snapshot cache (`getOrCreateSnapshot` returns cached data with 0 GitHub calls when younger than `SNAPSHOT_TTL_HOURS`), (2) conditional `If-None-Match` ETag requests (`304 Not Modified` costs zero quota), (3) capping repo pagination to 3 pages (300 most recently pushed repos), and (4) fetching READMEs and language breakdowns only for the top ~12 pre-scored candidates instead of all repos.

3. **Why does the client not use the browser's native `EventSource` for the generation SSE stream?**
   - Standard browser `EventSource` does not support sending custom HTTP headers such as `Authorization: Bearer <token>`. Therefore, the frontend uses `fetch()` with a `ReadableStream` reader (sending the Bearer header), while our server route also accepts `?token=` via `requireAuthOrQueryToken` and verifies `job.userId === req.user.id` (returning `403` to any other user).

4. **What happens if a client connects to `/generations/:jobId/stream` slightly after generation has already started or even finished?**
   - `sse.js` keeps an in-memory replay buffer of every emitted event (`step`, `complete`, `error`) per `jobId` for 5 minutes after completion. Any late subscriber immediately receives all missed events in order, and if the in-memory channel was already evicted, `streamGeneration` reconstructs and replays the events directly from the persisted `Generation` MongoDB document.

5. **How do you prevent race conditions between concurrent sync requests (`409`) and the 10-minute sync cooldown (`429`)?**
   - In `sync.controller.js`, we acquire the single-flight `jobLock('sync', userId)` *first*. If a sync is already running, a second concurrent request immediately gets `409 SYNC_IN_PROGRESS`. Only after the lock is acquired do we check the 10-minute cooldown timestamp (`429 SYNC_RATE_LIMITED` with `minutesRemaining`), and the cooldown timestamp is recorded only when `runSync` succeeds, with the lock always released in a `finally` block.
