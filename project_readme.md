# AI-Powered Developer Portfolio Generator

A full-stack web application that automatically generates, customizes, and hosts developer portfolios from GitHub profiles. Powered by AI content generation, real-time Server-Sent Events (SSE) progress streaming, customizable themes/templates, PDF resume export, and built-in visitor analytics.

---

## ✨ Key Features

* **GitHub Sync & Ingestion:** Automatically fetches repositories, commit contributions, language statistics, and profile metadata via the GitHub API (`github.service.js`, `sync.service.js`).
* **AI-Powered Content Generation:** Generates tailored developer bios and compelling project descriptions using custom prompt templates (`write-bio.md`, `describe-project.md`) with real-time progress streaming over SSE (`sse.js`).
* **Instant Public Previews:** Generate a live preview of any GitHub user's portfolio before even creating an account (`/preview/[username]`).
* **Interactive Visual Editor:** Customize profile details, reorder sections, manage featured projects, toggle themes, and preview changes across responsive device frames (`DeviceFrame.tsx`).
* **Multiple Portfolio Templates:** Switch seamlessly between curated layouts including **Minimal**, **Bento Grid**, and **Terminal** themes, complete with interactive contribution heatmaps and language donut charts.
* **PDF Resume Export:** Compile portfolio data directly into a downloadable PDF resume (`pdf.service.js`).
* **Portfolio Scoring & README Generation:** Automated portfolio quality scoring (`score.service.js`) and project README synthesis (`readme.service.js`).
* **Built-in Analytics & SEO:** Track page views and outbound link clicks (`TrackedLink.tsx`), with dynamic OpenGraph image generation (`opengraph-image.tsx`), sitemaps, and `robots.txt`.
* **Admin Dashboard & Quota Management:** Monitor system usage, manage API quotas (`ApiQuota.js`), and oversee platform activity (`/admin`).

---

## 🏗️ Project Architecture

The repository is structured as a monorepo divided into three main workspaces:

```text
├── client/                 # Next.js (App Router) + TypeScript + Tailwind CSS frontend
│   ├── app/
│   │   ├── (auth)/         # Login & Signup pages
│   │   ├── (public)/       # Landing page, public portfolios (/u/[slug]), & live previews (/preview/[username])
│   │   ├── app/            # Authenticated dashboard, editor, generator, templates, & analytics
│   │   └── admin/          # Administrative controls & quota monitoring
│   ├── components/         # UI primitives, editor panels, charts, & portfolio templates (Bento, Minimal, Terminal)
│   └── lib/                # API clients, auth context, theme utilities, & event tracking
│
├── server/                 # Node.js + Express REST & SSE backend
│   ├── prompts/            # LLM prompt templates (bio & project descriptions)
│   ├── scripts/            # Database seeding (seed.js) & generation utilities (gen.js)
│   ├── src/
│   │   ├── config/         # Environment & database configuration
│   │   ├── controllers/    # Route handlers (auth, portfolio, generation, sync, resume, analytics, admin)
│   │   ├── middlewares/    # JWT auth, rate limiters, request validation, & error handling
│   │   ├── models/         # Database schemas (User, Portfolio, Snapshot, Generation, Template, Event, ApiQuota)
│   │   ├── routes/         # Express API route definitions
│   │   ├── services/       # Core business logic (AI, GitHub, PDF, Merge, Score, README, Portfolio Builder)
│   │   ├── utils/          # Cryptography, SSE streaming helpers, job locks, & error classes
│   │   └── validators/     # Input validation schemas
│   └── tests/              # Vitest test suites (AI, ownership, scoring, README generation)
│
├── shared/                 # Shared types, validation schemas, & mock fixtures
│   ├── fixtures/           # Sample JSON payloads for portfolios, snapshots, & SSE events
│   ├── schemas.js          # Shared validation schemas
│   └── types.ts            # Shared TypeScript interfaces
│
└── docs/                   # Internal architecture & contributor notes
```

---

## 🛠️ Tech Stack

* **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
* **Backend:** Node.js, Express.js, Server-Sent Events (SSE)
* **Database:** MongoDB / Mongoose (inferred from model definitions)
* **Testing & Quality:** Vitest, ESLint, Prettier

---

## 🚀 Getting Started

### Prerequisites

* **Node.js** (v18+ recommended)
* **npm** or **yarn**
* **MongoDB** instance (local or Atlas)
* **GitHub Personal Access Token / OAuth App** (for GitHub data ingestion)
* **AI Provider API Key** (for bio and project description generation)

### 1. Clone & Install Dependencies

Install dependencies across the root, client, and server workspaces:

```bash
# Install root dependencies
npm install

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### 2. Environment Configuration

Copy the example environment files and populate your credentials:

```bash
# Server environment variables
cp server/.env.example server/.env

# Client environment variables
cp client/.env.example client/.env.local
```

Configure `server/.env` with your database URI, JWT secrets, GitHub credentials, and AI API keys. Configure `client/.env.local` with your backend API URL.

### 3. Seed the Database (Optional)

Populate initial templates and sample data using the included seed script:

```bash
cd server
node scripts/seed.js
```

### 4. Run the Development Servers

Start both the backend API server and the Next.js frontend:

```bash
# Terminal 1: Start the backend server
cd server
npm run dev

# Terminal 2: Start the frontend client
cd client
npm run dev
```

* **Frontend:** `http://localhost:3000`
* **Backend API:** `http://localhost:5000` (or the port specified in `server/.env`)

---

## 🧪 Running Tests

The backend includes a Vitest suite covering AI generation, resource ownership, portfolio scoring, and README synthesis:

```bash
cd server
npm test
```

---

## 📄 License

This project is proprietary or licensed under the terms specified in the root `package.json`.