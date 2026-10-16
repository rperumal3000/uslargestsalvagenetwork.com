/** Cloudflare Pages Function: server-side quote email, no API keys in browser. */
interface Env { RESEND_API_KEY?:string; USLN_LEAD_FROM?:string; TURNSTILE_SECRET_KEY?:string; }
interface Context { request:Request; env:Env; }
const recipient='sales3@bigskysalvage.com';
const json=(payload:object,status=200)=>new Response(JSON.stringify(payload),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const clean=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
export async function onRequestPost({request,env}:Context):Promise<Response>{
  if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return json({error:'Invalid content type'},415);
  const origin=request.headers.get('origin');
  if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:'Invalid origin'},403);
  let payload:Record<string,unknown>;
  try{const raw=await request.text();if(raw.length>12000)return json({error:'Request too large'},413);payload=JSON.parse(raw);if(!payload||Array.isArray(payload)||typeof payload!=='object')throw Error();}catch{return json({error:'Invalid request'},400);}
  if(clean(payload.website))return json({received:true});
  const required=['partType','make','model','year','firstName','lastName','phone','email','zip'];
  if(required.some(k=>!clean(payload[k])))return json({error:'Missing required fields'},400);
  if(!/^\S+@\S+\.\S+$/.test(clean(payload.email))||!/^\d{5}$/.test(clean(payload.zip)))return json({error:'Invalid contact details'},400);
  if(!env.RESEND_API_KEY||!env.USLN_LEAD_FROM)return json({error:'Lead email service not configured'},503);
  // Production bot gate. Allow explicitly unconfigured development previews, but
  // require Turnstile in production when the secret is configured.
  if(env.TURNSTILE_SECRET_KEY){
    const token=clean(payload.turnstileToken,2048);
    if(!token)return json({error:'Verification required'},403);
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip:request.headers.get('CF-Connecting-IP')||undefined}),
    }).catch(()=>null);
    if(!verify?.ok)return json({error:'Verification unavailable'},503);
    const result=await verify.json() as {success?:boolean};
    if(!result.success)return json({error:'Verification failed'},403);
  }
  const fields=['partType','make','model','year','firstName','lastName','phone','email','zip','vin','notes','landingPage','submittedAt'];
  const body=fields.map(k=>k+': '+clean(payload[k],k==='notes'?2000:220)).join('\n');
  const outgoing=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.USLN_LEAD_FROM,to:[recipient],subject:'USLN used parts quote - '+clean(payload.year)+' '+clean(payload.make)+' '+clean(payload.model),text:body,reply_to:clean(payload.email)})}).catch(()=>null);
  if(!outgoing?.ok)return json({error:'Unable to deliver request'},502);
  return json({received:true});
}
