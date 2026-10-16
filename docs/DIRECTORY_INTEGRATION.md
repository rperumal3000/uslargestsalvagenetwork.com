# Directory listing and integration contract

Listing tier is the effective public classification: `free`, `participating`, or `preferred`.
- Free: verified imported business listing.
- Participating: a qualifying purchase order has been sent through SalvagePilot to this supplier; process verified event idempotently, only after matching the canonical supplier/yard identity.
- Preferred: owned yard or an active paid preferred-placement contract. Preferred wins over Participating; retain participation as separate metadata.
- Do not reveal purchasing customer names, amounts, pricing, order details, or other confidential commercial data.
- Never downgrade an active Preferred yard because of a purchase-order event.
- No synthetic yard listings, and no bulk republishing of data before confirming rights and accuracy.

Future business entities: directory_yards, yard_sources, yard_claims, purchase_order_participation_events, preferred_listing_contracts.
Important: `listing_tier` is a public classification projection, not an authorization boundary.

SaaS subscription: each team gets an independent subscription and 60-day trial; $30 per active billable user per month; multiple Business Owners can access consolidated views within their own tenant. PilotCore owns billing, identity, provisioning and entitlements; this website is public presentation only.
