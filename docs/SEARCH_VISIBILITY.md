# USLN search notifications

The production master sitemap remains the discovery source for published pages,
products and unified vendors. Google Search Console and Bing Webmaster submission
and indexing reports require the authorized verified-property accounts.

## IndexNow

The `Notify search engines with IndexNow` workflow verifies that the configured
ownership file is publicly served before sending canonical sitemap URLs to the
IndexNow global endpoint. It runs once when the ownership setup/workflow changes
on `main`, waiting for the normal Cloudflare deployment. It is not a daily full-site
resubmission. No browser code or customer-facing request waits for this job.

For subsequent content changes, run the workflow manually and provide a JSON array
of the changed canonical URLs. Leave `submit` unchecked for a read-only preview.
A blank URL input discovers all currently published sitemap URLs, intended for
bootstrap or an intentional full reconciliation, not repeated unchanged-content
notifications. Requests are deduplicated and batched at no more than 10,000 URLs.
The first requested URL is submitted alone to confirm provider receipt before
larger batches. A rejected validation request stops the job without bulk posting;
the receipt retains a redacted provider explanation when available.
Read-only network failures get one retry. Notification transport failures and
provider rejections are never automatically retried; an interrupted notification
has unknown receipt status and must not be counted as received. The report records
the failure stage so a discovery outage is separate from provider rejection.
If the first URL returns HTTP 202, the job records `verification_pending` and stops
without bulk requests. Wait for provider verification before running submission
again. `received_urls` and `remaining_urls` expose partial delivery; a completed
Actions job does not mean all discovered URLs were notified or indexed.
Foreign hosts, filtered URLs, private application routes, API and asset URLs are
rejected. There are no payment, mailbox or webmaster-account credentials in this job.

The ownership text file is intentionally hosted publicly as required by IndexNow.
Its value/location are omitted from the receipt. Keep the repository configuration
and matching deployed file together when rotating it.

The Actions artifact `usln-indexnow-receipt` records feed counts, requested URL
counts and each batch's HTTP result. `received` means HTTP 200;
`received_key_validation_pending` means at least one batch returned HTTP 202.
Neither means the pages are indexed or will rank. Errors stop further submissions;
the report retains any batches already received. This is separate from Google
Search Console and verified Bing Webmaster indexing reports.

Protocol: https://www.indexnow.org/documentation
