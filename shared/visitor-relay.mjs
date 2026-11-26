/** Same-origin website relay. Provider credentials remain on the server. */
const hosts = new Set(['uslargestsalvagenetwork.com', 'www.uslargestsalvagenetwork.com', 'uslargestsalvagenetwork-com.pages.dev']);
const attributionKeys = new Set(['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','gbraid','wbraid','fbclid','msclkid','keyword','matchtype','device','network','google_ads_account_id','google_ads_campaign_id','google_ads_ad_group_id','google_ads_ad_id']);
const eventKinds = new Set(['page_view','section_view','click','change','form_start','form_submit','form_invalid','form_error','form_step','conversion','exit']);
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const text = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, max) : '';
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {status, headers:{'content-type':'application/json','cache-control':'no-store',...headers}});

export function safePath(value) {
  if (typeof value !== 'string' || /[\u0000-\u001f]/.test(value) || !value.startsWith('/') || value.startsWith('//')) return '';
  return value.split(/[?#]/)[0].slice(0, 1024);
}

export function safeSearch(value) {
  return text(value, 300)
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]')
    .replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi, '[VIN]')
    .replace(/(?:\+?\d[\d ().-]{6,}\d)/g, '[number]').slice(0,160);
}

export function safeTarget(value) {
  const raw = text(value, 1500);
  if (/^(tel|mailto):/i.test(raw)) return raw.split(':')[0].toLowerCase() + ':';
  if (raw.startsWith('#')) return /^#[a-z][a-z0-9_-]{0,99}$/i.test(raw) ? raw : '#';
  if (raw.startsWith('/') && !raw.startsWith('//')) return safePath(raw);
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? (url.origin + url.pathname).slice(0,1000) : '';
  } catch { return ''; }
}

export function sanitizeBatch(input, siteOrigin) {
  if (!input || !uuid(input.visitor_id) || !uuid(input.session_id) || !Array.isArray(input.events) || !input.events.length || input.events.length > 20) throw Error('Invalid batch');
  const events = input.events.map(event => {
    if (!uuid(event.event_id) || !uuid(event.page_id) || !eventKinds.has(event.kind) || !Number.isInteger(event.sequence) || event.sequence < 0 || event.sequence > 10000000 || !Number.isFinite(Date.parse(event.occurred_at)) || !safePath(event.page_path)) throw Error('Invalid event');
    const fields = {event_id:event.event_id, page_id:event.page_id, sequence:event.sequence, occurred_at:new Date(event.occurred_at).toISOString(), kind:event.kind, page_path:safePath(event.page_path)};
    for (const [key, max] of Object.entries({section:100,element_key:250,element_label:160,element_kind:40,form_id:120,field_name:120,choice:160,step:40,outcome:80})) fields[key] = text(event[key], max);
    fields.element_label = safeSearch(fields.element_label);
    fields.target_url = safeTarget(event.target_url);
    fields.search_term = safeSearch(event.search_term);
    if (/name|phone|email|zip|vin|password|address/i.test(fields.field_name)) { fields.choice = ''; fields.search_term = ''; }
    if (typeof event.has_value === 'boolean') fields.has_value = event.has_value;
    return fields;
  });
  let referrer = '';
  try { referrer = new URL(input.referrer || '').hostname.slice(0,250); } catch {}
  const attribution = Object.fromEntries(Object.entries(input.attribution || {})
    .filter(([key, value]) => attributionKeys.has(key) && typeof value === 'string').map(([key, value]) => [key, text(value,180)]));
  return {visitor_id:input.visitor_id, session_id:input.session_id, site_origin:siteOrigin,
    landing_page:safePath(input.landing_page) || '/', referrer_host:referrer,
    traffic_channel:text(input.traffic_channel,50) || 'Direct / Unknown', attribution,
    landing_filters:Object.fromEntries(Object.entries(input.landing_filters || {}).filter(([key]) => ['year','make','model','part','q','state','city'].includes(key)).map(([key,value]) => [key,safeSearch(value)])), events};
}

async function boundedText(request) {
  const declared=request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared)>64000)) {
    if (/^\d+$/.test(declared)) throw new RangeError('Activity batch too large');
    throw Error('Invalid content length');
  }
  if (!request.body) throw Error('Missing activity batch');
  const reader=request.body.getReader(),chunks=[];
  let size=0;
  try {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      if (size>64000) { await reader.cancel(); throw new RangeError('Activity batch too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes=new Uint8Array(size);
  let offset=0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.byteLength; }
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}

export async function onRequestPost({request, env}) {
  const url = new URL(request.url);
  if (!hosts.has(url.hostname)) return json({error:'Unrecognized website'},403);
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return json({error:'Invalid origin'},403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({error:'Invalid content type'},415);
  const key = env.USLN_LISTING_INTAKE_KEY;
  if (!key || key.length < 32) return json({error:'Visitor activity relay is not configured'},503);
  let batch;
  try {
    const raw = await boundedText(request);
    batch = sanitizeBatch(JSON.parse(raw), url.hostname.endsWith('.pages.dev') ? 'https://www.uslargestsalvagenetwork.com' : url.origin);
  } catch (error) { return json({error:error instanceof RangeError?'Batch too large':'Invalid activity batch'},error instanceof RangeError?413:400); }
  const headers = {'content-type':'application/json','x-site-activity-key':key};
  for (const name of ['user-agent','cf-connecting-ip','x-client-timezone']) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  const address = request.headers.get('cf-connecting-ip');
  if (address) headers['x-forwarded-for'] = address;
  let response;
  try {
    response = await fetch('https://salvagepilot-api.onrender.com/api/v1/internal/site-activity', {
      method:'POST', headers, body:JSON.stringify(batch), redirect:'manual',
    });
  } catch { return json({error:'Activity storage unavailable'},503); }
  if (response.status===429) {
    const raw=response.headers.get('retry-after') || '';
    const retry=/^\d{1,6}$/.test(raw)?Math.max(1,Math.min(86400,Number(raw))):60;
    return json({error:'Activity capture temporarily limited; retry later'},429,{'retry-after':String(retry)});
  }
  if (!response.ok) return json({error:'Activity storage unavailable'},503);
  return json({recorded:true,events:batch.events.length});
}


