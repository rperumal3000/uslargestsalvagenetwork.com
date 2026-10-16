# Dynamic Free / Participating / Preferred on USLN

The homepage searches an independently verified static yard dataset and optionally overlays effective tiers from PilotCore `GET /api/v1/public/usln/listing-tiers` every 60 seconds. This API is read-only and includes **only yard IDs and public tiers**.

## Activation
- The backend must load exactly matching canonical approved yard IDs before enabling its receiver or public projection.
- Configure `USLN_PUBLIC_TIERS_ENABLED=true` only after backend migrations and tests.
- Configure `VITE_USLN_PUBLIC_API_BASE` with the trusted public HTTPS PilotCore API origin in Cloudflare Pages; leave it blank until live API is ready.
- Configure backend CORS for this public website's origin.
- Build and deploy website after directory import and verification.

The UI falls back to the verified, last-published dataset when API is inaccessible. It never creates or lists suppliers by guessing names. The public SEO pages are generated at build time and **will not automatically update when the runtime listing tier changes**. A secure rebuild/invalidation pipeline remains outstanding; public classification on SEO pages may therefore lag.

There are zero verified yard records currently loaded and no production endpoint enabled.
