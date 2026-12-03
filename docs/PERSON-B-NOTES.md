# Person B — AI, Scoring, README, Merge and PDF

## File guide

- `shared/schemas.js`: Zod schemas for AI project descriptions, bios and complete portfolio/snapshot data.
- `shared/fixtures/*.json`: Demo snapshot, portfolio and SSE event data used for tests and frontend mock mode.
- `server/src/services/score.service.js`: Implements repository exclusion and the PS01 weighted score formula.
- `server/src/services/readme.service.js`: Removes README badges/HTML and calculates README quality.
- `server/src/services/ai.service.js`: Calls Gemini in JSON mode, validates responses and provides fallbacks.
- `server/src/services/portfolio.builder.js`: Converts a snapshot and AI results into the editable portfolio model.
- `server/src/services/merge.service.js`: Preserves creator edits while merging newly fetched GitHub data.
- `server/src/services/pdf.service.js`: Generates a one-page ATS-friendly React PDF resume.
- `server/prompts/*.md`: Prompt templates used by the Gemini service.
- `server/src/controllers/resume.controller.js` and `server/src/routes/resume.routes.js`: Serve published resume PDFs.
- `server/scripts/seed.js`: Seeds one admin and three creator portfolios.
- `server/tests/*.test.js`: Vitest coverage for scoring, README cleaning, AI fallbacks and merge behavior.

## Scoring formula

The implementation uses:

- 30 points: normalized star count
- 25 points: recency
- 20 points: README quality
- 15 points: homepage presence
- 10 points: topic presence

A fork, archived repository or repository with `size === 0` is excluded. Recency is linear from 30 days to two years. The top six repositories become featured and ties use the newest push date.

## Run and test

```bash
cd server
npm install
cp .env.example .env
npm test
npm run lint
```

Generate PDF output and portfolio data by starting MongoDB and running:

```bash
npm run seed
npm run dev
```

AI keys are optional. With no Gemini key or a provider failure, project descriptions and the profile bio fall back to repository/profile text.

## Viva questions

1. **Why is README content trimmed before AI generation?**
   It keeps provider cost and prompt size bounded and avoids sending large or hidden README content.

2. **How are invalid AI responses handled?**
   Gemini output is parsed and validated with Zod. Invalid output gets one retry, then the service safely uses a repository description fallback.

3. **How does sync preserve manual edits?**
   The merge function checks every editable field's `isEdited` flag. Edited values stay unchanged; unedited values receive fresh data.

4. **How are deleted repositories handled?**
   They remain in the project list with `missing: true` instead of disappearing silently.

5. **Why is the resume PDF ATS-friendly?**
   It uses a single React-PDF column, text sections and clickable URLs without decorative tables or body images.
