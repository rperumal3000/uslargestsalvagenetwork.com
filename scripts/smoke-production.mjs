/** Read-only production smoke test. No actual leads submitted. */
const base = (process.env.USLN_SMOKE_URL || 'https://www.uslargestsalvagenetwork.com').replace(/\/$/, '');
if (!/^https:\/\/[^/]+$/.test(base)) throw Error('USLN_SMOKE_URL must be an HTTPS origin');
let failed = 0;
for (const route of ['/', '/privacy.html', '/yards/', '/sitemap.xml']) {
  try {
    const response = await fetch(base + route, { redirect: 'follow', signal: AbortSignal.timeout(12000) });
    const type = response.headers.get('content-type') || '';
    const body = await response.text();
    const html = route !== '/sitemap.xml';
    const ok = response.ok && body.length > 100 && (html ? type.includes('text/html') : type.includes('xml'));
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + route + ': ' + response.status + ' ' + type);
    if (!ok) failed++;
  } catch (error) {
    console.error('FAIL ' + route + ': ' + String(error));
    failed++;
  }
}
if (failed) process.exitCode = 1;
