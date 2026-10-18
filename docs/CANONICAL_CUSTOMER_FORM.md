# Canonical PilotCore customer form

USLN's `src/QuoteLeadForm.tsx` and `shared/lead-form.ts` are the base for future yard sites. Reuse the component with `brandName`, `catalogUrl`, `submitUrl`, `parts`, and optional `lookupAvailability` props. Keep routing and credentials server-side; do not hardcode BigSky's sales team into other sites.

Compared with bigskysalvage.us `site-core.js`, this implementation retains the two-step vehicle/contact flow, make-dependent models, year range, optional VIN, summary, catalog caching, campaign attribution, bot gate, durable submission receipt, and conversion event. It adds catalog retry, field validation, duplicate-submit prevention and a reset security challenge after each submission attempt. Submission success is shown only after the backend confirms the persisted lead ID.

BigSky's units/locations banner uses Math.random rather than an inventory query. Following the requested UI behavior, USLN generates 1–12 units and 1–5 locations when the customer advances to contact details. The banner uses the requested “matching units available.” wording, followed by the network-location line and the specialist-confirmation note. These display numbers still use the BigSky random-number logic; no inventory backend is connected. Separate lines and spacing prevent the units and locations text from running together. A configured `lookupAvailability(selection, signal)` provider takes precedence when it returns fresh confirmed inventory; those counts must be nonnegative integers and at most fifteen minutes old. This release does not add an inventory backend or connect Gmail.

Customer quote and listing errors use a red alert with a pale-red background and border. Success confirmations retain their separate styling. The footer follows MySafariLaw's source structure and styling: brand mark/name/tagline, muted disclaimer, and a responsive bottom copyright/link row, with USLN-specific content.

Attribution uses the same allowlist as BigSky. First-touch and last-touch values survive page changes where browser storage is available. The intake function forwards only allowlisted values to SalvagePilot. Contact information is not placed in analytics events.

## Directory reconciliation — 18 October 2026

The published Participating source contains 309 distinct businesses: the original 229 plus 80 new suppliers from the MSAP column-R import (14 of 94 MSAP suppliers already existed). Three suppliers have no confirmed city/state; their public rows have empty location fields with `locationPending: true`. They are included in the nationwide count, marked "Location awaiting confirmation", excluded from state/city filters and location SEO pages. No private workbook contacts or transaction information is published.

Four owned brands are Preferred: Big Sky Salvage, My Safari Auto Parts, Spikey Salvage, and Safari Salvage. Cities come from their public business sites/configuration or public company record; no unconfirmed street addresses are shown. Spikey's requested .com domain currently serves BigSky-branded content; its separate source configuration identifies Spikey Salvage in St. Cloud. The owned brands do not match the unrelated Safari Auto Wrecking in Washington.

This is a public directory update. The private purchase-order catalog remains the already imported 309 Participating suppliers. The existing public tier endpoint is disabled in production; enabling live tier sync later must also reconcile these new canonical IDs and ownership classifications in the backend.


## Sold-part options

The default part dropdown reads `data/sold-parts.json`, normalized from the four supplied BigSky Sales2, Sales3, BigSky and MSAP trackers. Existing options stay available, and Other remains last. `data/sold-parts-provenance.json` records source file hashes, reviewed cell counts and category mentions without customer records, VINs or transaction notes. Replacement/refund-only sheets and repeated header/non-product rows are not treated as sales. Mention counts are not sales quantities.
