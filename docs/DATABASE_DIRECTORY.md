# Database-owned USLN directory

All seven sections are stored in SalvagePilot's global `usln_directory_entries` table. Migration 0137 seeds 3,825 approved business entries: 6 networks, 5 other directories, 5 OEM suppliers, 24 resellers, 4 Preferred yards, 309 Participating yards and 3,472 Free yards. Only public business fields are stored here; private PO contacts and workbook data remain in their separate catalog.

The 56 supplied listings were reconciled by company/location, phone or reviewed alias. 39 already occur in the Free source. Car-Part.com already occurs in section 01 and is not duplicated. The remaining 16 appear in section 04. See `data/reseller-reconciliation.json`. Volatile ratings, opening times, reviews and unverified website URLs are omitted. AM Used Auto Parts has no city in the supplied data, so none is guessed.

USLN calls `/api/directory`, a Cloudflare proxy for `/api/v1/public/usln/directory`. It refreshes every minute and retains the published baseline during outages. The backend applies existing PO participation, Preferred and decline flags; inactive/declined entries do not reappear through static tier overlays. Unlocated suppliers stay visible nationwide and out of location SEO pages.

Platform super administrators can maintain entries through authenticated `GET /api/v1/internal/usln/directory` and `PUT /api/v1/internal/usln/directory/{entry_id}`. Write shape: `{section, payload, active}`. Private fields and unsafe URLs are rejected. Setting `active: false` hides an entry without removing history. Changes are audited. Preserve canonical IDs; use separate identities for editorial businesses and yard locations. A management UI is not added in this release.

The seed runs once as a migration and does not overwrite later edits or existing decline/PO history. API changes appear within the cache/refresh interval. Static SEO baseline updates on a site rebuild; a recurring database-to-SEO publishing job is not enabled in this release.
