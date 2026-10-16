# USLN directory ingestion and quality gate

## Input
Run `node scripts/import-yards.mjs path/to/approved-yards.json`.

The input is an array with `name`, `city`, `state`, `country` (US or CA), optionally `website`, `phone`, `verified` and `sourceUrl`. Every published record MUST have `approvedForPublication: true` after review of data rights and independent validation.

Example structure, NOT a real business:
```json
[{"name":"Example Yard","city":"Example City","state":"FL","country":"US","approvedForPublication":true,"verified":false,"sourceUrl":"https://example.org/source"}]
```
Never commit or publish this illustrative example as a yard.

Output: `src/data/yards.generated.json` and `reports/directory-import-report.json`. Deduplication key is normalized business name+city+state+country, retaining distinct locations. Review error and duplicate reports. Reimporting the same file produces the same identifiers.

## Publishing policy
- Source discovery is NOT publication authorization. Third-party directory collection may have database/compilation rights and terms. Verify use rights first.
- Initial tier is FREE, irrespective of assertions inside import files.
- Participation requires trusted, deduplicated SalvagePilot purchase-order events and canonical supplier matching. Do not derive it from guessed vendors or send purchase details publicly.
- Preferred tier requires an owned-yard record or a current paid placement; retain participation history separately.
- Search only approved data. Never use sample/demo yards to inflate listing totals.
- Current importer is a staging foundation, not an automated live sync or admin review system.
