# Person C — Frontend Lead Notes (Design System, Templates, Public Site, SEO/OG)

## 1. File Map (Plain-Language Overview)

### Foundation & Shared Contract
- `shared/types.ts`: Byte-identical shared TypeScript contract (`PortfolioData`, `Project`, `Section`, `Editable<T>`, `SnapshotData`) used across all 4 teammates.
- `client/package.json`: Canonical Next.js 14 frontend manifest containing every dependency needed by Person C and Person D (`next`, `tailwindcss`, `recharts`, `framer-motion`, `@dnd-kit/*`, `react-hook-form`, `zod`, `dompurify`, `lucide-react`, `clsx`, `tailwind-merge`).
- `client/next.config.mjs`: Enables `experimental.externalDir: true` so `@shared/*` imports outside `client/` compile cleanly, and whitelists GitHub avatar/image hosts.
- `client/tsconfig.json`, `client/tailwind.config.ts`, `client/postcss.config.mjs`, `client/.eslintrc.json`, `client/.env.example`: Path aliases (`@/*`, `@shared/*`), dark app-shell color tokens (`#4F46E5`, `#A3E635`, `#0B0D12`, `#151922`, `#E6E8EE`, `#EF4444`), and environment variables.

### Libraries
- `client/lib/theme.ts`: Exports `THEME_TOKENS`, `FONT_PAIRS`, `themeToCssVars()`, WCAG ink contrast helper (`getReadableInkOnHex`), and heatmap intensity scale generator.
- `client/lib/track.ts`: Fires `POST /public/portfolios/:slug/events` (`RESUME_DOWNLOAD`, `PROJECT_CLICK`) via `navigator.sendBeacon` / `keepalive` fetch so navigation is never blocked.
- `client/lib/publicApi.ts`: Exports `getPublicPortfolio(slug)`, `runPreview(username)`, `getTemplates()`, and `getPublishedSlugs()`. Returns fixture data from `@shared/fixtures/portfolio.json` when `NEXT_PUBLIC_USE_MOCK=true`, or calls `NEXT_PUBLIC_API_URL` when `false`.

### Shared UI Kit (`client/components/ui/*`)
- `button.tsx`, `card.tsx`, `input.tsx`, `badge.tsx`, `skeleton.tsx`, `spinner.tsx`, `empty-state.tsx`, `error-state.tsx`, `toast.tsx`: Accessible dark-mode primitives with >= 4.5:1 contrast, visible focus rings, and `forwardRef` support for Person D's `react-hook-form` screens.

### Charts & Template Primitives
- `client/components/charts/LanguageDonut.tsx`: Pure SVG interactive donut (top 6 languages + `"Other"`), keeping client JS tiny for Lighthouse Performance >= 90.
- `client/components/charts/ContributionHeatmap.tsx`: 53x7 GitHub-style calendar grid tinted by `theme.accent`, with keyboard-accessible day tooltips and inner horizontal scroll on 360px screens.
- `client/components/templates/shared/SafeText.tsx`: Strips HTML via DOMPurify / SSR sanitizer and validates external link protocols (`http:`, `https:`, `mailto:`). Never renders raw `dangerouslySetInnerHTML`.
- `client/components/templates/shared/TrackedLink.tsx`: Thin client wrapper for event tracking plus resilient avatar/project image fallbacks with `alt` text.
- `client/components/templates/shared/ProjectCard.tsx` & `SectionsBlock.tsx`: Shared rendering helpers for projects and extra portfolio sections.

### Templates & Renderer
- `client/components/templates/minimal/MinimalTemplate.tsx`: Editorial single-column layout with Fraunces serif headings and generous whitespace.
- `client/components/templates/bento/BentoTemplate.tsx`: Asymmetric 12-column rounded gradient card grid with varied project spans and integrated chart cards.
- `client/components/templates/terminal/TerminalTemplate.tsx`: Monospace dark shell with typed-text hero animation, blinking cursor, ASCII dividers, and file/command project explorer.
- `client/components/templates/TemplateRenderer.tsx`: Canonical default export used identically by `/u/[slug]`, `/preview/[username]`, `/` template gallery, and Person D's live editor.

### App Router Pages & SEO
- `client/app/globals.css`, `client/app/layout.tsx`, `client/app/not-found.tsx`: Root fonts (`next/font/google`), `AuthProvider`, `Toaster`, and branded 404 screen.
- `client/app/sitemap.ts` & `client/app/robots.ts`: Dynamic sitemap of published portfolios and crawler rules.
- `client/app/(public)/u/[slug]/page.tsx` & `opengraph-image.tsx`: Server-rendered public portfolio with `generateMetadata`, canonical URL, JSON-LD `Person`, auto-generated 1200x630 `next/og` card, and `notFound()` (404) for unpublished or taken-down slugs.
- `client/app/(public)/preview/[username]/page.tsx`: Calls `POST /preview` with stepwise progress UI, sticky Claim banner (`/signup?username=...`), and explicit 404/429/503 error recovery.
- `client/app/(public)/page.tsx`: Landing page with validated GitHub username input, animated how-it-works steps, live template gallery using real templates, sample links, FAQ accordion, and CTA.

---

## 2. How to Install, Configure, Run, and Test Standalone (Zero Backend)

1. Copy the two standalone stubs into the repo (delete these once Person B and Person D merge their real files):
   ```bash
   mkdir -p shared/fixtures client/lib
   cp _stubs_for_C/shared/fixtures/portfolio.json shared/fixtures/portfolio.json
   cp _stubs_for_C/client/lib/auth-context.tsx client/lib/auth-context.tsx
   ```
2. Install frontend dependencies:
   ```bash
   cd client
   npm install
   ```
3. Configure environment for zero-backend mock mode:
   ```bash
   cp .env.example .env.local
   # Verify .env.local contains:
   # NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
   # NEXT_PUBLIC_SITE_URL=http://localhost:3000
   # NEXT_PUBLIC_USE_MOCK=true
   ```
4. Run the development server and lint checks:
   ```bash
   npm run lint
   npm run dev
   ```
5. Test key routes in your browser:
   - `http://localhost:3000/` — Landing page, username validation, live template gallery.
   - `http://localhost:3000/u/demo-bento`, `/u/demo-minimal`, `/u/demo-terminal` — All 3 SSR templates.
   - `http://localhost:3000/u/demo-bento/opengraph-image` — Generated 1200x630 PNG OG card.
   - `http://localhost:3000/u/does-not-exist` — Branded 404 Not Found page.
   - `http://localhost:3000/preview/ananyasharma` — Stepwise loading + sticky Claim banner.
   - `http://localhost:3000/preview/notfound`, `/preview/ratelimit`, `/preview/down` — 404, 429 ("try again in 15 minutes"), and 503 error states.
   - `http://localhost:3000/sitemap.xml` & `/robots.txt` — SEO routes.
6. Switch to the real backend when Person A/B/D are running on port 4000:
   - Delete the copied stub files once real versions are merged.
   - Set `NEXT_PUBLIC_USE_MOCK=false` in `client/.env.local` and restart `npm run dev`.

---

## 3. Five Likely Viva Questions & Answers

1. **Why is `/u/[slug]` Server-Rendered (SSR) instead of Client-Rendered (CSR)?**
   Search crawlers and social link scrapers (LinkedIn, X/Twitter, Slack, Discord) inspect the initial HTML response without executing client-side JavaScript. Server-rendering `/u/[slug]` with `generateMetadata` guarantees `<title>`, `<meta name="description">`, canonical URL, OpenGraph, and Twitter card tags exist immediately in the HTML, while client-side rendering is reserved only for interactive controls like chart tooltips and the editor.

2. **Why do unpublished (`DRAFT`) or `TAKEN_DOWN` portfolios return HTTP 404 instead of 403?**
   Returning 403 confirms that a private or moderated slug exists in the database (slug enumeration). Calling Next.js `notFound()` (HTTP 404) hides internal moderation and draft state from unauthenticated visitors and prevents search engines from indexing unpublished URLs.

3. **How do you prevent XSS from untrusted GitHub READMEs or AI-generated descriptions?**
   Every untrusted string passes through `SafeText` / `sanitizePlainText` (which strips HTML via DOMPurify in the browser and a tag stripper on SSR) and is rendered as a standard React text node — never via raw `dangerouslySetInnerHTML`. External links are also validated by `sanitizeExternalUrl` to allow only `http:`, `https:`, and `mailto:` protocols.

4. **How does `<TemplateRenderer>` avoid code duplication between the public site and Person D's Editor?**
   Every template is a pure presentational component taking only `(data, theme)` and never fetching data internally. Both `/u/[slug]` (feeding API data) and Person D's split-pane editor (feeding unsaved live form state) render the exact same `<TemplateRenderer />`, guaranteeing WYSIWYG parity.

5. **How did you keep Lighthouse Performance >= 90 on public portfolio pages?**
   `MinimalTemplate` and `BentoTemplate` are Server Components with only tiny interactive client leaves (`TrackedLink`, `LanguageDonut`, `ContributionHeatmap`). Both data charts use pure SVG instead of shipping heavy canvas/chart bundles on public routes, fonts load via `next/font/google` with `display: 'swap'`, and `React.cache()` deduplicates the SSR fetch between `generateMetadata` and the page body.
