# Secure participation receiver integration

This repository includes only the signature verification module at `server/participation-verification.mjs`, plus tests. It is NOT a deployed receiver.

## Signature contract
- Header `X-USLN-Timestamp`: UTC Unix seconds.
- Header `X-USLN-Signature`: `sha256=<hex HMAC_SHA256(secret, timestamp + "." + raw UTF8 body)>`.
- Use a shared secret of at least 32 bytes from server-only environment configuration. Rotate with coordinated versioning; never expose in the React bundle or Git.
- Maximum 5 minute clock skew. Validate signature over **raw request bytes** before JSON parsing. Enforce body size and content type.
- Expected private fields: `eventType`, `eventId`, `yardId`, `purchaseOrderId`, `status`. The private SalvagePilot pending intent currently uses snake_case and does NOT yet implement dispatch serialization; map at the dispatch boundary.

## Production receiver requirements (not implemented here)
Deploy the receiver on protected PilotCore/FastAPI/Render or equivalent private backend, NOT as a browser endpoint or static Cloudflare Pages asset. Verify source authentication, TLS and HMAC; ensure tenant-safe, approved canonical mapping and transactionally insert unique event ID with yard participation. Race-safe replay protection must persist across instances and restarts, not reside in memory. Record retries, acknowledgement and failure evidence, then issue a cache refresh/rebuild for only affected public pages.

Never publish `purchaseOrderId` or supplier/customer mapping. The directory should expose only the effective yard tier. Preserve Preferred priority. No production writes or HTTP delivery are included in this change.
