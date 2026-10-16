# USLN quote lead form / email routing

The quote form is embedded on the React directory and SalvagePilot pages. Generated yard SEO pages include a short part-and-vehicle form that prefills the main site form.

Form submissions POST to the Cloudflare Pages Function at `/api/quote`. The function validates inputs and sends an email to `leads@uslargestsalvagenetwork.com` through Resend. The recipient is server-fixed; user input cannot change it.

**Required Cloudflare Pages production and preview environment settings:**
- `RESEND_API_KEY`: secret API key created in Resend (set as an encrypted secret, never commit).
- `USLN_LEAD_FROM`: a sender email address from a domain verified in Resend, e.g. `USLN Leads <quotes@uslargestsalvagenetwork.com>` after verification.

Verify `leads@uslargestsalvagenetwork.com` mailbox delivery and spam folder, then submit a real end-to-end test quote. Without these settings submissions return an error rather than claiming success. A production anti-spam rate-limit or Turnstile should be added before broad marketing traffic. Site visitors should also have access to an appropriate privacy policy.

The site intentionally does not forward requests directly from a browser to an email API; email credentials remain server-side.
