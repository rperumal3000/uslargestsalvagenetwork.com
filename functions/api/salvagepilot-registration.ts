/** Team enrollment is a review request, never a payment or automatic activation. */
import { validateRegistration, registrationSummary, RegistrationError } from '../../shared/salvagepilot-registration';
interface Env { TURNSTILE_SECRET_KEY?: string; USLN_PRIVATE_API_URL?: string; USLN_LISTING_INTAKE_KEY?: string; }
interface Context { request: Request; env: Env; }
const json = (payload: object, status = 200) => new Response(JSON.stringify(payload), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
export async function onRequestPost({ request, env }: Context): Promise<Response> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'Invalid content type' }, 415);
  try {
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
  } catch { return json({ error: 'Invalid origin' }, 403); }
  let raw: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).length > 100000) return json({ error: 'Registration is too large' }, 413);
    raw = JSON.parse(body);
  } catch { return json({ error: 'Invalid request' }, 400); }
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && typeof (raw as Record<string, unknown>).websiteTrap === 'string'
    && String((raw as Record<string, unknown>).websiteTrap).trim()) return json({ received: true });
  let registration;
  try { registration = validateRegistration(raw); }
  catch (error) { return json({ error: error instanceof RegistrationError ? error.message : 'Invalid registration' }, 422); }
  if (env.TURNSTILE_SECRET_KEY) {
    const token = (raw as Record<string, unknown>).turnstileToken;
    if (typeof token !== 'string' || !token || token.length > 2048) return json({ error: 'Complete security verification.' }, 403);
    const checked = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
    }).catch(() => null);
    if (!checked?.ok) return json({ error: 'Security verification is unavailable. Please try again.' }, 503);
    const result = await checked.json().catch(() => null) as { success?: boolean } | null;
    if (result?.success !== true) return json({ error: 'Security verification failed. Please try again.' }, 403);
  }
  // Require durable persistence. An email-only fallback cannot safely retain separate subscriptions.
  let backend: URL;
  try {
    backend = new URL(env.USLN_PRIVATE_API_URL || '');
    if (backend.protocol !== 'https:' || backend.username || backend.password || backend.search || backend.hash
      || !env.USLN_LISTING_INTAKE_KEY || env.USLN_LISTING_INTAKE_KEY.length < 32) throw new Error();
  } catch { return json({ error: 'Registration is not available yet. Contact our team at 407-610-1998.' }, 503); }
  const endpoint = backend.origin + backend.pathname.replace(/\/$/, '') + '/api/v1/internal/usln/salvagepilot-registration';
  const persisted = await fetch(endpoint, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'X-USLN-Intake-Key': env.USLN_LISTING_INTAKE_KEY! },
    body: JSON.stringify(registration),
  }).catch(() => null);
  if (!persisted?.ok) return json({ error: 'Unable to record registration. Your details have been kept in this form; please try again.' }, 502);
  const saved = await persisted.json().catch(() => null) as { received?: boolean; id?: string; teamCount?: number; registrationType?: string } | null;
  if (saved?.received !== true || typeof saved.id !== 'string' || !saved.id || saved.id.length > 100 || saved.teamCount !== registration.teams.length || saved.registrationType !== 'salvagepilot_team_registration')
    return json({ error: 'Registration could not be confirmed. Please contact 407-610-1998 before resubmitting.' }, 502);
  return json({ received: true, reviewRequired: true, registrationId: saved.id,
    subscriptionsActive: false, paymentCollected: false, ...registrationSummary(registration) }, 202);
}
