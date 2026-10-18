# USLN email-first SalvagePilot signup

The `/salvagepilot` page asks only for an email. It does not collect company, team, license or password details. The public Pages Function validates same-origin JSON, an 8 KB limit, a honeypot and a required Cloudflare Turnstile challenge with matching hostname. It forwards only the normalized email and a keyed source hash to the private SalvagePilot email signup endpoint. A generic receipt prevents account enumeration; existing accounts are never reset or claimed.

After explicit email confirmation, SalvagePilot sends a temporary password. The existing User security module requires the first password change and MFA. The person then enters their name before reaching the assigned portal. This same identity process applies to employees, parts purchasers, suppliers/vendors and subscribers. Internal roles require authorized assignment.

A USLN SalvagePilot signup opens the subscriber portal after onboarding. The business administrator enters company name, sales team name (initially Sales 1) and license count. Each team requires at least five licenses: sales, support, purchase, accounting and delivery manager. Additional licenses can use those roles. A company may add more teams, each with an independent subscription and 60-day trial. Current pricing is USD 30/license/month, with a minimum USD 150/team/month after the trial. No payment is collected at signup. Chase/Zelle access activates only after staff verifies payment.

The business administrator manages subscriptions without receiving platform administrator permissions. New team users first receive email verification, then temporary credentials; each uses the same password/MFA/name setup. Existing company names require an audited staff ownership link. For Big Sky Salvage LLC, staff must link the existing tenant and reconcile existing team users rather than claim or duplicate them by company name.

## Deployment

1. Deploy SalvagePilot migration `0134_subscription_email_signup` after its predecessors, then the matching backend/frontend. Keep signup disabled until sender and origins are verified.
2. Set backend `SUBSCRIPTION_EMAIL_SIGNUP_ENABLED=true`, an HTTPS `APP_BASE_URL` (or `FRONTEND_URL`) for the SalvagePilot frontend, and `SUBSCRIPTION_ONBOARDING_MAILBOX_ID` for the authorized, active, ready platform Google Workspace mailbox. Set `TURNSTILE_SECRET_KEY` for native SalvagePilot signup and frontend `VITE_TURNSTILE_SITE_KEY` for that hostname.
3. Set Cloudflare Pages server-only `USLN_PRIVATE_API_URL`, `USLN_LISTING_INTAKE_KEY` (at least 32 characters, matching backend), and `TURNSTILE_SECRET_KEY`. Set public `VITE_TURNSTILE_SITE_KEY` for the USLN hostname. Never expose integration keys in Vite variables.
4. USLN forwards to `/api/v1/internal/usln/subscription-email-signup` with `X-USLN-Intake-Key` and `X-USLN-Source-Hash`. Cloudflare must supply `CF-Connecting-IP`; its HMAC is used for the persistent five-attempts/hour signup limit. Configure the native API proxy to preserve the real client address for rate limits.
5. Run a controlled staging signup and verify actual email delivery, one-use/24-hour verification, temporary-password delivery, first password change, MFA/recovery codes, name entry, portal routing, five-role licensing, independent trials and manual payment restoration before customer launch.

Email transport is mocked in automated tests. Production secrets, real email delivery and production deployment have not been verified. Both public flows fail closed when required configuration is missing. The older structured review intake remains available for historical requests but the new USLN form no longer sends business/team arrays.


Read-only configuration check: GET `/api/salvagepilot-registration` reports whether the public site key, server secret, private relay and enabled backend are configured. It does not send email or create an account. Gmail authorization and a complete live signup test remain separate.
