# Changelog

## v0.2.5 — Automatic sitemap registration
- Discover all eligible public HTML/canonical URLs on every build, with duplicate/private/noindex exclusion and automatic file splitting.
- Publish a master sitemap index covering static pages, current master products and flattened current team-shop sitemap files.
- Register the existing SalvagePilot marketing page with route-specific metadata, and add coverage and middleware tests.


## v0.2.4 — City and state discovery
- Add exactly 100 city pages selected by official Census population, grouped under 35 state/DC indexes.
- Show all source makes, models and parts on every city page with a searchable crawlable directory.
- Add city quote forms, footer discovery and sitemap coverage; link existing geographic yard directories only when available.


## v0.2.3 — Parts Atlas
- Add 718 static category, system, part, make and model pages with canonical URLs and footer discovery.
- Consolidate 273 owned source pages into 187 distinct part guides and preserve aliases as redirects.
- Add context-prefilled lead forms to every make/model page and link existing master product pages.
- Include generated pages in the XML sitemap; retain yard and product sitemap behavior.


## v0.2.2 — Consolidated customer information
- Add static warranty/returns, terms, privacy, shipping and return-assistance pages.
- Introduce an original responsive USLN Parts Atlas design and customer-care footer links.
- Preserve the privacy canonical, existing order-specific terms and shop sitemap routing.
- Add legacy URL redirects and static HTML/schema/link verification.

## v0.2.1 — Vendor shop addresses
- Serve email-derived company/sales-team shop paths under the USLN domain.
- Resolve enabled vendor addresses from Superadmin settings while preserving directory routes and legacy shop links.
- Preserve browser/device and coarse-geography context through the shop API proxy.
- Add focused middleware routing tests.

## v0.2.0 — Email-first SalvagePilot signup
- Add email-only signup, verification email delivery through SalvagePilot, and post-login company and team subscription setup with a five-license minimum.
- Retain all team requests through a structured private persistence contract with safe retries.
- Align trial wording to two calendar months and explain manual verification before activation.
- Add form, API and security validation tests; fix existing importer test shadowing and malformed parser regexes.
- Keep free directory requests separate from SalvagePilot enrollment and document deployment prerequisites.

## v0.1.0 — Directory foundation
- Align public website with MySafariLaw React/TypeScript/Vite/Cloudflare standard.
- Add responsive directory homepage, search and three listing tiers.
- Add full-feature SalvagePilot pricing page with 60-day trial disclosure and $30/user/month pricing.
- Add reviewed JSON yard importer with stable IDs, duplicate report, validation and UI dataset linkage.
- Generate crawlable state, city and yard pages plus sitemap.xml as a post-Vite build step.
- Keep production yard dataset empty until source rights and records are verified.
- Do not enable paid checkout until PilotCore provisioning and billing are functional.

