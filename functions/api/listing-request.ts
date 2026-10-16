/** Manual-review-only new yard/claim intake. Never publishes user submissions. */
interface Env { RESEND_API_KEY?:string; USLN_LEAD_FROM?:string; TURNSTILE_SECRET_KEY?:string; USLN_PRIVATE_API_URL?:string; USLN_LISTING_INTAKE_KEY?:string; }
interface Context { request:Request; env:Env; }
const recipient='sales3@bigskysalvage.com';
const json=(payload:object,status=200)=>new Response(JSON.stringify(payload),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const clean=(value:unknown,max=180)=>typeof value==='string'?value.trim().slice(0,max):'';
export async function onRequestPost({request,env}:Context):Promise<Response>{
  if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return json({error:'Invalid content type'},415);
  const origin=request.headers.get('origin');
  if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:'Invalid origin'},403);
  let payload:Record<string,unknown>;
  try{
    const raw=await request.text();
    if(raw.length>10000)return json({error:'Too large'},413);
    payload=JSON.parse(raw);
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error();
  }catch{return json({error:'Invalid request'},400);}
  if(clean(payload.websiteTrap))return json({received:true});
  const keys=['businessName','city','state','country','contactName','email','phone','relationship'];
  if(keys.some(key=>!clean(payload[key])))return json({error:'Complete all required fields'},400);
  if(!/^\S+@\S+\.\S+$/.test(clean(payload.email)))return json({error:'Invalid email'},422);
  if(!['US','CA'].includes(clean(payload.country)))return json({error:'Invalid country'},422);
  if(!['owner','authorized-representative'].includes(clean(payload.relationship)))return json({error:'Authorized contact required'},422);
  if(payload.consent!==true)return json({error:'Consent required'},422);
  if(env.TURNSTILE_SECRET_KEY){
    const token=clean(payload.turnstileToken,2048);
    if(!token)return json({error:'Verification required'},403);
    const verified=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip:request.headers.get('CF-Connecting-IP')||undefined}),
    }).catch(()=>null);
    if(!verified?.ok)return json({error:'Verification unavailable'},503);
    const result=await verified.json() as {success?:boolean};
    if(!result.success)return json({error:'Verification failed'},403);
  }
  // Persist first. Email is a best-effort notification; it must not be
  // mistaken for the durable staff review queue.
  const durableQueueConfigured=Boolean(env.USLN_PRIVATE_API_URL || env.USLN_LISTING_INTAKE_KEY);
  if(!durableQueueConfigured && (!env.RESEND_API_KEY || !env.USLN_LEAD_FROM))
    return json({error:'Listing intake is not configured'},503);
  if(durableQueueConfigured){
    if(!env.USLN_PRIVATE_API_URL?.startsWith('https://') || !env.USLN_LISTING_INTAKE_KEY || env.USLN_LISTING_INTAKE_KEY.length<32)
      return json({error:'Review queue is not configured'},503);
    const backend=new URL(env.USLN_PRIVATE_API_URL);
    if(backend.username || backend.password || backend.search || backend.hash)
      return json({error:'Invalid private API URL'},503);
    const endpoint=backend.origin+backend.pathname.replace(/\/$/,'')+'/api/v1/internal/usln/listing-intake';
    const persisted=await fetch(endpoint,{
      method:'POST',headers:{'Content-Type':'application/json','X-USLN-Intake-Key':env.USLN_LISTING_INTAKE_KEY},
      body:JSON.stringify(payload),
    }).catch(()=>null);
    if(!persisted?.ok)return json({error:'Unable to record listing for review'},502);
  }
  const fields=[...keys,'businessWebsite','yardAddress','notes'];
  const body='Manual review required; do not auto-publish.\n\n'
    + fields.map(key=>key+': '+clean(payload[key],key==='notes'?2000:350)).join('\n');
  const outgoing=env.RESEND_API_KEY && env.USLN_LEAD_FROM ? await fetch('https://api.resend.com/emails',{
    method:'POST',
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.USLN_LEAD_FROM,to:[recipient],reply_to:clean(payload.email),subject:'USLN yard listing review - '+clean(payload.businessName),text:body}),
  }).catch(()=>null) : null;
  if(!outgoing?.ok && !durableQueueConfigured)return json({error:'Unable to submit listing request'},502);
  return json({received:true,reviewRequired:true});
}
