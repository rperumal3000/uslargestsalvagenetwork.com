# USLN forms and SalvagePilot Communication Hub

USLN submits forms to its same-origin Cloudflare functions. Credentials and sender selection are server-side. There are no browser Gmail tokens, SMTP settings, Resend requests, or alternate mail providers.

| Form | USLN endpoint | SalvagePilot destination |
| --- | --- | --- |
| Parts quote | `/api/quote` | `/api/leads` |
| Yard listing review | `/api/listing-request` | `/api/v1/internal/usln/listing-intake` |
| SalvagePilot signup | `/api/salvagepilot-registration` | `/api/v1/internal/usln/subscription-email-signup` |

Cloudflare uses `USLN_PRIVATE_API_URL`, `USLN_LISTING_INTAKE_KEY` and `TURNSTILE_SECRET_KEY`; the only public key is `VITE_TURNSTILE_SITE_KEY`. Quote routing is fixed to api.salvagepilot.com. Backend domain/form configuration resolves the correct team and permissions. Never accept a sender or arbitrary destination URL from form input.

SalvagePilot's Communication Hub owns email delivery through Google Workspace Gmail API. The platform sender is fixed to `peru@mysafarilaw.com`. Gmail authorization remains on hold. The existing backend selects the platform mailbox using server-only `USLN_PLATFORM_MAILBOX_ID` and fails closed if that Gmail mailbox is unavailable. Do not configure SMTP or fall back to a subscriber mailbox.

A quote is successful only after the backend returns `success: true` with a durable `lead_id`. The proxy exposes only a safe `emailStatus`; it never exposes backend provider errors or tokens. If the lead is saved but notification delivery fails or is skipped, the customer sees a saved-request receipt explaining email confirmation is not yet available and asking them not to resubmit. A failed persistence response remains a red error and retains entered data. Signup still requires the backend verification-email receipt; it does not claim an unconnected mailbox sent anything.

Privacy contact is `support@uslargestsalvagenetwork.com`; that does not change the Gmail sending identity.

## Remaining activation

Connect the platform Gmail mailbox in the Communication Hub when authorized, verify the server mailbox ID and the active Main Contact configuration for USLN, then verify deliveries for quote notifications, listing review and subscription verification. No production test emails were sent as part of this frontend release.
