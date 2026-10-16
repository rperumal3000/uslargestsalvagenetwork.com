# USLN directory ingestion and quality gate

## Input
Run `node scripts/import-yards.mjs path/to/approved-yards.json`.

The input is an array with `name`, `city`, `state`, `country` (US or CA), optionally `website`, `phone`, `verified` and `sourceUrl`. Directory inclusion defaults to approved on import. Set `declined: true` or `approvedForPublication: false` to exclude a yard. `verified: true` is a separate factual assertion and must not be fabricated. Confirm rights to use third-party data before importing.

Example structure, NOT a real business:
```json
[{"name":"Example Yard","city":"Example City","state":"FL","country":"US","verified":false,"sourceUrl":"https://example.org/source"}]
```
Never commit or publish this illustrative example as a yard.

Output: `src/data/yards.generated.json` and `reports/directory-import-report.json`. Deduplication key is normalized business name+city+state+country, retaining distinct locations. Review error and duplicate reports. Reimporting the same file produces the same identifiers.

## Publishing policy
- Directory review defaults to inclusion for legitimately obtained records; operators can decline and reinstate individual yards in SalvagePilot. Third-party directory collection may have database/compilation rights and terms; verify use rights first.
- Initial tier is FREE, irrespective of assertions inside import files.
- Participation requires trusted, deduplicated SalvagePilot purchase-order events and canonical supplier matching. Do not derive it from guessed vendors or send purchase details publicly.
- Preferred tier requires an owned-yard record or a current paid placement; retain participation history separately.
- Never claim businesses are verified unless `verified: true` is substantiated. Never use sample/demo yards to inflate listing totals.
- The importer skips explicitly declined entries; SalvagePilot stores audited decline/reinstate decisions for registered canonical yard IDs. Configure public tier projection and rebuild SEO output for declines to propagate to the public site.

## Zero-record safety

An import that produces zero publishable yards is rejected by default, leaving the previous `src/data/yards.generated.json` unchanged. An intentional reset requires `USLN_ALLOW_EMPTY_IMPORT=1 node scripts/import-yards.mjs <source.json>` and should only be performed after operator review. Successfully validated imports are written to a temporary file and atomically renamed over the generated dataset. Review the generated rejection report before committing and deploying.
