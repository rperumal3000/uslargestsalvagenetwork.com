/** Public email-only signup proxy. Credentials and intake keys stay on the server. */
interface Env { VITE_TURNSTILE_SITE_KEY?: string; TURNSTILE_SECRET_KEY?: string; USLN_PRIVATE_API_URL?: string; USLN_LISTING_INTAKE_KEY?: string; }
interface Context { request: Request; env: Env; }
const json = (payload: object, status = 200) => new Response(JSON.stringify(payload), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
export async function onRequestPost({ request, env }: Context): Promise<Response> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'Invalid content type' }, 415);
  try {
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
  } catch { return json({ error: 'Invalid origin' }, 403); }
  let raw: Record<string, unknown>;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).length > 8192) return json({ error: 'Request is too large' }, 413);
    raw = JSON.parse(body);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error();
  } catch { return json({ error: 'Invalid request' }, 400); }
  if (typeof raw.websiteTrap === 'string' && raw.websiteTrap.trim()) return json({ received: true }, 202);
  if (Object.keys(raw).some(key => !['email', 'websiteTrap', 'turnstileToken'].includes(key))) return json({ error: 'Only an email address is needed to sign up.' }, 422);
  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid email address.' }, 422);
  if (!env.TURNSTILE_SECRET_KEY) return json({ error: 'Signup security verification is not configured. Please email support@uslargestsalvagenetwork.com.' }, 503);
  const token = raw.turnstileToken;
  if (typeof token !== 'string' || !token || token.length > 2048) return json({ error: 'Complete security verification.' }, 403);
  const checked = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: request.headers.get('CF-Connecting-IP') || undefined }),
  }).catch(() => null);
  if (!checked?.ok) return json({ error: 'Security verification is unavailable. Please try again.' }, 503);
  const result = await checked.json().catch(() => null) as { success?: boolean; hostname?: string } | null;
  if (result?.success !== true || result.hostname !== new URL(request.url).hostname) return json({ error: 'Security verification failed. Please try again.' }, 403);
  let backend: URL;
  try {
    backend = new URL(env.USLN_PRIVATE_API_URL || '');
    if (backend.protocol !== 'https:' || backend.username || backend.password || backend.search || backend.hash
      || !env.USLN_LISTING_INTAKE_KEY || env.USLN_LISTING_INTAKE_KEY.length < 32) throw new Error();
  } catch { return json({ error: 'Signup is not available yet. Email support@uslargestsalvagenetwork.com.' }, 503); }
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return json({ error: 'Signup source could not be verified.' }, 503);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.USLN_LISTING_INTAKE_KEY!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hashed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip));
  const sourceHash = Array.from(new Uint8Array(hashed), value => value.toString(16).padStart(2, '0')).join('');
  const endpoint = backend.origin + backend.pathname.replace(/\/$/, '') + '/api/v1/internal/usln/subscription-email-signup';
  const saved = await fetch(endpoint, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'X-USLN-Intake-Key': env.USLN_LISTING_INTAKE_KEY!, 'X-USLN-Source-Hash': sourceHash },
    body: JSON.stringify({ email }),
  }).catch(() => null);
  if (saved?.status === 429) return json({ error: 'Too many signup attempts. Please try again later.' }, 429);
  if (!saved?.ok) return json({ error: 'Unable to send the verification email. Please try again.' }, 502);
  const receipt = await saved.json().catch(() => null) as { received?: boolean } | null;
  if (receipt?.received !== true) return json({ error: 'Signup could not be confirmed. Please try again.' }, 502);
  return json({ received: true }, 202);
}


/** Configuration-only check: never creates an enrollment or sends an email. */
export async function onRequestGet({env}:Context):Promise<Response>{
  const status={turnstileSiteKeyConfigured:!!env.VITE_TURNSTILE_SITE_KEY,turnstileSecretConfigured:!!env.TURNSTILE_SECRET_KEY,relayConfigured:false,backendReady:false,senderReady:false,trialDays:60};
  let backend:URL;
  try{
    backend=new URL(env.USLN_PRIVATE_API_URL||'');
    if(backend.protocol!=='https:'||backend.username||backend.password||backend.search||backend.hash||!env.USLN_LISTING_INTAKE_KEY||env.USLN_LISTING_INTAKE_KEY.length<32)throw Error();
    status.relayConfigured=true;
  }catch{return json({configured:false,...status},503);}
  const endpoint=backend.origin+backend.pathname.replace(/\/$/,'')+'/api/v1/internal/usln/subscription-signup-readiness';
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(10000),headers:{'X-USLN-Intake-Key':env.USLN_LISTING_INTAKE_KEY!}}).catch(()=>null);
  if(response?.ok){
    const result=await response.json().catch(()=>null) as {usln_backend_ready?:boolean;trial_days?:number;sender_ready?:boolean}|null;
    status.backendReady=result?.usln_backend_ready===true&&result.trial_days===60;
    status.senderReady=result?.sender_ready===true;
  }
  const configured=status.turnstileSiteKeyConfigured&&status.turnstileSecretConfigured&&status.relayConfigured&&status.backendReady&&status.senderReady;
  return json({configured,...status},configured?200:503);
}
