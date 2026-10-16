# SalvagePilot → USLN participation event

## Lifecycle trigger
Emit after a durable, authorized purchase order transitions from Draft to Issued or a later first outbound state. Never emit from Draft. Use the existing PO lifecycle transaction/outbox; do not call public USLN directly inside an uncommitted PO transaction.

## Minimum private event envelope
```json
{"eventId":"stable UUID","eventType":"purchase_order.supplier_participation","purchaseOrderId":"internal ID","canonicalSupplierId":"internal vendor ID","yardId":"verified USLN canonical yard ID","status":"issued","occurredAt":"ISO-8601 UTC"}
```
Do not transmit customer names, contact information, item descriptions, cost, quantities, buyer tenant, or team identity to USLN's public site.

## Ingestion requirements
- PilotCore signs event delivery; receiving private backend validates signature, timestamp, replay window and service authentication.
- Canonical supplier→directory-yard mapping must be proven; if missing or ambiguous, queue for review and do NOT silently associate by business name.
- Persist eventId uniqueness, PO ID and first qualified transition with tenant-safe audit metadata in private storage.
- Retry via outbox and reconciliation; only verified server-side events can change participation.
- Maintain an active preferred-owned/paid listing record separately; calculate effective tier Preferred > Participating > Free.
- Render the public projection without private PO metadata. Rebuild or purge relevant Cloudflare cache when classification changes.
- This PR adds offline projection code and tests, NOT a production webhook or purchasing API integration.

## Offline projection verification
`node --test scripts/project-listing-tiers.test.mjs`.
`node scripts/project-listing-tiers.mjs src/data/yards.generated.json private/verified-po-events.json private/preferred-contracts.json src/data/yards.generated.json`.
Do not commit private PO event inputs or billing data to the public website repository.
