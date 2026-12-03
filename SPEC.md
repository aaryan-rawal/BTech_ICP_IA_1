# GitHub Portfolio Generator - Technical Specification

## 1. Product scope

The application converts a public GitHub username into an editable portfolio and ATS-friendly resume. It uses separate raw snapshots and editable portfolio documents, caches GitHub data, ranks repositories, uses Gemini for optional copy generation and publishes public pages by slug.

## 2. Roles

| Role | Allowed operations |
|---|---|
| Visitor | Preview, view published portfolios, download published resumes and send public events |
| Creator | Register/login, generate one portfolio, edit, publish, sync and view analytics |
| Admin | View platform/quota/generation data, manage users and take down or restore portfolios |

All authorization decisions are enforced in API handlers. The frontend never substitutes for server-side ownership or role checks.

## 3. Canonical status lifecycle

`DRAFT -> GENERATING -> READY | FAILED`

- `READY -> PUBLISHED`
- `PUBLISHED -> READY` through unpublish
- `PUBLISHED -> TAKEN_DOWN` by an admin
- `TAKEN_DOWN` cannot be republished

Generation AI failures do not fail the complete job; the GitHub description is used as fallback.

## 4. Architecture

- Frontend: Next.js App Router, React, TypeScript and Tailwind.
- Backend: Node.js, Express ES modules and Mongoose.
- Database: MongoDB collections for users, snapshots, portfolios, generations, events, API quota samples and templates.
- GitHub: Octokit REST and GraphQL.
- AI: Gemini-compatible API with Zod validation.
- PDF: `@react-pdf/renderer`.
- Analytics: deduplicated view/download/click events with 180-day expiry.

See [docs/architecture.png](docs/architecture.png).

## 5. API contract

All endpoints use the `/api/v1` base. Success responses use:

```json
{ "success": true, "data": {}, "message": "Optional" }
```

Error responses use:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message",
    "details": []
  }
}
```

List endpoints accept `page`, `limit`, `sort` and `search`, and return `items`, `page`, `limit`, `total` and `totalPages`.

### P0 endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Email registration |
| POST | `/auth/login` | Email login |
| GET | `/auth/me` | Current authenticated user |
| GET | `/auth/github` and `/auth/github/callback` | GitHub OAuth sign-in |
| POST | `/generations` | Start a generation |
| GET | `/generations/:jobId/stream` | Read generation progress |
| POST | `/preview` | Generate an unsaved preview |
| GET/PATCH | `/portfolios/me` | Read/update owned portfolio |
| PATCH | `/portfolios/:id` | Update a portfolio by ID; returns 403 when owned by another user |
| POST | `/portfolios/me/sync` | Refresh GitHub data safely |
| POST | `/portfolios/me/publish` | Publish portfolio |
| POST | `/portfolios/me/unpublish` | Move portfolio to READY |
| GET | `/public/portfolios/:slug` | Read published portfolio |
| GET | `/public/portfolios/:slug/resume.pdf` | Download resume |
| POST | `/public/portfolios/:slug/events` | Record analytics event |

Additional P1 endpoints cover analytics, public templates (`GET /templates`), and admin operations. Admins can list templates with `GET /admin/templates` and update a template's name, description, preview image, active status, or default theme with `PATCH /admin/templates/:id`. Only active templates appear in the public template list.

## 6. Data model

### users

`name`, `email`, `passwordHash`, `githubId`, `githubUsername`, `githubToken`, `role`, `isActive`.

### snapshots

`githubUsername`, `profile`, `repos`, `languages`, `contributions`, `etags`, `fetchedAt`, `expiresAt`. `expiresAt` uses a TTL index.

### portfolios

`ownerId`, `slug`, `status`, `headline`, `bio`, `projects`, `sections`, `templateId`, `theme`, `snapshotId`, `lastSyncedAt`, `takedown`.

Editable text fields contain:

```json
{ "value": "Text", "isEdited": false }
```

### generations

`userId`, `username`, `status`, `steps`, `githubCalls`, `cacheHits`, `aiTokens`, `portfolioId`, `error`, `startedAt`, `finishedAt`.

## 7. Repository scoring

`score = 30 * log10(stars+1)/log10(101) + 25 * recency + 20 * readmeQuality + 15 * homepage + 10 * topics`

- Fork, archived or size-zero repositories are excluded.
- Recency is 1.0 before 30 days and decays linearly to zero at 730 days.
- README quality considers length, headings, images and setup/install sections.
- The top six eligible repositories become featured.
- Ties are resolved by the most recent `pushedAt`.

## 8. GitHub caching

The snapshot cache is valid for `SNAPSHOT_TTL_HOURS`, default 24. A fresh snapshot makes zero GitHub calls. Forced refreshes send stored ETags; HTTP 304 responses count as cache hits and do not consume the GitHub quota. Profile and repository calls are paginated and repository scoring is capped at 300 entries. READMEs and language calls are limited to the top 12 candidates.

Rate-limit headers update `ApiQuota`. Cached data can be served if a live refresh is rejected for quota reasons.

## 9. Sync merge

For every editable field:

- `isEdited: true` keeps the user's value.
- `isEdited: false` receives fresh GitHub or AI data.
- New repositories are appended as hidden projects unless their ranking enters the featured six.
- Deleted repositories retain `missing: true` instead of being removed silently.
- Custom projects with `repoId: null` are never replaced.
- Template, theme, section and project order/visibility edits are retained.

## 10. Public and resume behavior

Only `PUBLISHED` portfolios are publicly readable. Unpublished and taken-down slugs produce 404, not 403. Resume PDFs are one-page, single-column and generated from the same portfolio data as the public templates.

## 11. Security rules

- bcrypt password hashing at cost 12
- JWT bearer authentication
- GitHub OAuth tokens encrypted with AES-256-GCM
- Helmet, CORS allowlisting and MongoDB operator sanitization
- Strict Zod validation
- Auth and public rate limiting
- Plain-text rendering of GitHub/AI content
- No secrets, passwords or GitHub tokens in responses/logs

## 12. UI requirements

The app shell uses the PS01 colors: indigo `#4F46E5`, lime `#A3E635`, background `#0B0D12`, surface `#151922`, text `#E6E8EE` and danger `#EF4444`. Minimal, Bento and Terminal must have clearly different layouts. All data-driven views must include loading, empty, error and success states.
