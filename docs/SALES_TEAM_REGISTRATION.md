# USLN SalvagePilot registration: one company, many teams

A company may own many sales teams. **Every sales team needs its own subscription**. Three teams is the Big Sky example, not a product limit. One company's teams belong to the same verified company tenant; they must not be provisioned as unrelated companies.

## Public flow

The `/salvagepilot` page now has a business-and-teams registration form, separate from free directory listing requests. Collect the legal business name, authorized contact, location and optional website/address once. Add each sales team's name, communication email and expected active users. A blank team email uses the business contact email; the same business owner may request multiple subscriptions.

The estimate uses the existing advertised price of USD 30 per active user per month. Each team has its own estimate and later billing. The combined amount is for budgeting, not a single company subscription. Each team is eligible for a two-calendar-month trial after approval; no payment, account activation or directory publication occurs on submission.

The request batch accepts up to 100 teams to bound request size. This is not a company-wide team limit. The data model has no fixed three-team slots. Future verified company administration can add more teams under the same company tenant.

## Durable contract

`POST /api/salvagepilot-registration` validates the business and team array, consent, same-origin requests, optional Turnstile verification and payload size. Server code owns pricing and trial terms; client prices, tenant IDs or role fields are rejected.

The function forwards the canonical structured request to:

`POST {USLN_PRIVATE_API_URL}/api/v1/internal/usln/salvagepilot-registration`

Use the server-only `X-USLN-Intake-Key` header. Do not put keys or a private API URL in Vite variables. The private API stores one `usln_company_registrations` record plus one `usln_team_registrations` record for every team, in a single transaction. A random `requestId` remains stable for retries. A retry with identical content returns the existing receipt; a reused reference with changed content is rejected instead of overwriting the original.

A successful acknowledgment must include `received=true`, an opaque `id`, `teamCount` equal to the submitted count and `registrationType=salvagepilot_team_registration`. The public function returns a 202 receipt only after that acknowledgment. The receipt lists the individual requested subscriptions and states that nothing is active or charged. No email-only fallback, listing-note truncation or implicit legacy listing conversion is used.

Staff can retrieve these pending registrations and all team records from the protected `GET /api/v1/subscriptions/admin/company-registrations` endpoint. Directory listing review remains independent.

## Big Sky example

One request for **Big Sky Salvage LLC** can include Sales 1, Sales 2 and Sales 3. With 2, 4 and 1 expected active users, the separate monthly estimates are USD 60, USD 120 and USD 30, totaling USD 210. These counts are an illustration; enter the actual user counts when applying. Adding Sales 4 or further teams does not create another company.

## Deployment and remaining activation

1. Deploy the matching SalvagePilot intake endpoint and migration `0133_usln_team_registration` after its prerequisites. Enable `USLN_LISTING_REVIEW_ENABLED=true` and configure a server-only `USLN_LISTING_INTAKE_KEY` of at least 32 characters.
2. Configure Cloudflare Pages Functions with the same key and the correct HTTPS `USLN_PRIVATE_API_URL`. If using Turnstile, match `VITE_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
3. Deploy the USLN build together with `functions/`; Vite static preview alone does not run Pages Functions. Verify deep links to `/salvagepilot` and `/privacy.html`.
4. Submit a controlled test registration, verify every team in the private queue and verify retry behavior before inviting Big Sky to submit its real registration.

**The older single-listing trial/account flow must not be used to activate these multi-team registrations.** Follow-on SalvagePilot work must verify/link the company to its existing tenant, create/link its sales teams, create an independent subscription for each team, and apply trial/renewal enforcement per team. For Big Sky, staff must link the existing business/team records rather than duplicate them. Registration intake does not grant operational access or create active subscriptions.

Production deployment, Cloudflare secret configuration and real registration delivery are not verified by the local tests. The public endpoint fails closed if the new private intake is not ready.
