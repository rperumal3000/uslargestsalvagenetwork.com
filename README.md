# US Largest Salvage Network

USLN public salvage yard directory and SalvagePilot subscription storefront.

## Standard stack
React + TypeScript + Vite + Lucide React; Cloudflare Pages static hosting. PilotCore/FastAPI on Render owns private operations, billing and tenant provisioning. PostgreSQL is the system of record.

## Development
`npm install && npm run dev`; `npm run build` outputs `dist/` and generates crawlable directory state/city/yard HTML pages plus sitemap.xml.

## Import verified yards
`node scripts/import-yards.mjs <path-to-approved-yards.json>`; review `reports/directory-import-report.json`. Each input record requires `approvedForPublication: true`. Runbook: `docs/YARD_IMPORT_RUNBOOK.md`. The import generates `src/data/yards.generated.json` consumed directly by the yard search UI and static SEO generator. No source yards have yet been approved or loaded.

## SEO publishing
Customer information pages are generated as complete static HTML after Vite by
`scripts/customer-pages.mjs`, using the shared USLN Parts Atlas template and
`public/usln-atlas.css`. They reuse `/privacy.html` and are included in the main
sitemap. Source and policy reconciliation notes: `docs/CONTENT_CONSOLIDATION.md`.

`node scripts/generate-seo.mjs` runs after the Vite build. It generates static country/state/city/yard URL paths and a sitemap for approved imported yards. Existing canonical URLs use www.uslargestsalvagenetwork.com. Avoid duplicate names by including a stable ID in yard URLs. No fictitious listings are generated.

## Release process
Semantic versions, version-prefixed commits, focused pull requests, README and CHANGELOG updates, build verification, Cloudflare Pages production verification.

## Important
Public directory entries are only published after verified permitted-source import. Do not place synthetic yard names in production. Free, Participating and Preferred tiers are derived from validated directory records, PO participation events and paid/owned-yard status respectively. Subscription checkout is not live yet.

## Release 1/2 implementation status (October 2026)
- Directory, section 4–6 editorial catalogs, quote forms, approved-yard importer, canonical state/city/yard SEO generation, dynamic public tier display, and build-time tier reconciliation are implemented.
- Owner/authorized-representative listing requests are collected by `POST /api/listing-request` and sent to staff for manual approval only. Requests never create public directory entries.
- Quote and listing intake use Cloudflare Turnstile when both public site key and server secret are configured. Configure matching `VITE_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
- CI verifies TypeScript/Vite build and the tier/signature test suites. A scheduled Cloudflare deployment hook can refresh SEO tier pages daily after activation.
- Backend PilotCore contains protected canonical yard seeding, supplier identity mapping, participation receiver, outbox and signed delivery worker, all disabled by default until reviewed and configured.
- Detailed launch steps: [Release 2 activation](docs/RELEASE_2_ACTIVATION.md).

**Not auto-provisioned:** verified third-party yard data, DNS/Cloudflare accounts, Resend sender verification, Turnstile credentials, backend migrations and production worker schedules. No unverified business is published.

**Not part of the directory release:** paid subscription checkout, payment processing, and fully automated tenant provisioning. Those are independent commercial integrations.


## Company and sales-team signup (v0.2.0)
The SalvagePilot page starts signup with email only. Verification, a temporary password, first password change, MFA and name entry use the common SalvagePilot identity flow. Company and team license setup follows secure login. Every team has a separate subscription with at least five licenses. See [Registration and deployment](docs/SALES_TEAM_REGISTRATION.md). Run `npm test` and `npm run build`.

## Vendor shop URLs
Every active sales team is a separate vendor. Enabled shops resolve at `https://www.uslargestsalvagenetwork.com/company/team`, derived from the team's login email (for example `sales1@bigskysalvage.com`). Superadmin Settings → Shop URLs can override the default base domain and each vendor's company/team path or domain. Custom domains require the same application/API routing. Duplicate addresses must be resolved explicitly; no arbitrary shop is selected. Legacy `/shops/slug` links remain supported.

## Parts Atlas pages
`data/parts-content.json` consolidates the owner-approved Parts Central labels and component descriptions (34 makes, 474 source-listed model labels, 230 part names). `scripts/parts-pages.mjs` emits static category, system, part, make and model guides; aliases redirect to a single canonical guide. Product examples link to existing master-shop URLs and contain no static price promises.

The small `src/seo-lead.tsx` entry mounts the shared quote form on generated pages, using `/parts-vehicle-catalog.json` and preserving page context, attribution, bot protection and durable receipt checks. These forms do not display illustrative inventory counts.

## City discovery
`data/top-cities.json` records the official Census Vintage 2025 top 100 incorporated places, with source URL, population estimate date and original geographic labels. The owner selected population as the ranking basis. `scripts/city-pages.mjs` publishes a national hub, selected state/DC indexes and exactly 100 city pages, each with the complete source vehicle/part directory and a contextual quote form. These pages do not claim local inventory or a warehouse.

## Automatic sitemap registration
Each production build discovers eligible HTML files in `dist`, deduplicates canonical www URLs, excludes private/noindex pages, splits static URL sets and writes `/sitemap.xml` as the master index. No hand-maintained sitemap URL list is required for new public HTML pages. Register public SPA-only routes in `data/public-routes.json`; existing private app routes live in `shared/private-routes.json`. The master index adds live team sitemap files at request time and links the live master-product feed without nesting sitemap indexes. `/sitemap-report.json` reports static coverage.
