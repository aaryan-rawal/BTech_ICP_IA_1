# PROMPTS.md

The following prompt log captures the major implementation prompts used to assemble this project. It is divided by team role so every contributor can explain their own work in the viva.

## Person A - GitHub, caching, generation and sync

1. **Foundation models**
   - Prompt: "Create Mongoose models for Snapshot, Generation and ApiQuota with the exact fields in SPEC.md, including snapshot TTL and 300-repository limits."
   - Result: Added raw GitHub snapshot storage, generation job state and quota samples.

2. **GitHub gateway**
   - Prompt: "Implement github.service.js as the only GitHub API gateway using Octokit, pagination, conditional ETags, cached responses and rate-limit logging."
   - Result: Added profile/repository/README/language/GraphQL fetching and quota tracking.

3. **Generation pipeline**
   - Prompt: "Build generation.service.js with the ordered SSE steps: fetch profile, fetch repos, fetch candidate READMEs, AI describe and build."
   - Result: Persisted `GENERATING`, `READY` and `FAILED` states with cache and API counters.

4. **Sync pipeline**
   - Prompt: "Implement sync as a 10-minute, single-flight operation that replaces the snapshot and calls mergeSync instead of overwriting edited fields."
   - Result: Added sync lock, cooldown, diff counts and field-preserving merge.

## Person B - scoring, AI, PDF and data

5. **Project scoring**
   - Prompt: "Implement the PS01 scoring formula exactly, exclude forks/archived/empty repositories and add Vitest unit coverage."
   - Result: Added `SCORE_WEIGHTS`, recency decay, README quality and deterministic ranking.

6. **README and AI sanitization**
   - Prompt: "Clean README content before AI use, validate Gemini JSON with Zod, retry invalid JSON once and fall back safely."
   - Result: Added prompt files, description/bio fallbacks and low-confidence marking.

7. **Portfolio merge and PDF**
   - Prompt: "Build the portfolio from a snapshot and implement field-level sync merge plus a one-page React PDF resume."
   - Result: Added editable portfolio construction, merge rules and ATS-friendly resume generation.

8. **Seed fixtures**
   - Prompt: "Create realistic fixture data and an idempotent seed script for one admin and three creators using different templates."
   - Result: Added seed/demo data and shared JSON fixtures.

## Person C - frontend and public templates

9. **Design system**
   - Prompt: "Create a Next.js dark app shell using the PS01 indigo/lime design tokens with accessible loading, error and empty states."
   - Result: Added shared UI primitives, theme helpers and responsive application styling.

10. **Three templates**
    - Prompt: "Create visibly distinct Minimal, Bento and Terminal portfolio components using one PortfolioData contract."
    - Result: Added a shared renderer and three template implementations.

11. **Public SEO**
    - Prompt: "Implement server-rendered public portfolio pages with metadata, canonical URLs, sitemap, robots and an Open Graph image."
    - Result: Added public routes and 404 behavior for unpublished portfolios.

## Person D - authentication, API, editor and admin

12. **Server foundation**
    - Prompt: "Configure Express with security middleware, Zod environment validation, route auto-loading and a consistent error envelope."
    - Result: Added server startup, health endpoint, ownership middleware and central error handling.

13. **Auth and portfolio APIs**
    - Prompt: "Implement bcrypt/JWT authentication and protected portfolio CRUD with server-side ownership checks and publish/unpublish rules."
    - Result: Added auth, portfolio, public, analytics and template endpoints.

14. **Editor and admin UI**
    - Prompt: "Create the creator workspace, drag-reorder editor, autosave preview, analytics, template gallery and admin takedown dashboard."
    - Result: Added the `/app/*` and `/admin` routes with loading and success feedback.
