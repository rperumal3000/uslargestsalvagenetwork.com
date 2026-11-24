/** Durable customer lead intake. Email delivery is configured separately. */
import {attributionKeys,contactError} from '../../shared/lead-form';
import {emailStatus} from '../../shared/communication-hub';
interface Env { TURNSTILE_SECRET_KEY?:string; USLN_LISTING_INTAKE_KEY?:string; }
interface Context { request:Request; env:Env; }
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
  const detailsError=contactError(Object.fromEntries(['zip','phone','vin'].map(key=>[key,clean(payload[key])])));
  if(detailsError)return json({error:detailsError},400);
  if(!/^\d{4}$/.test(clean(payload.year))||Number(payload.year)<1900||Number(payload.year)>new Date().getFullYear()+1)return json({error:'Invalid model year'},400);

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
  // Use SalvagePilot as the durable source of truth. Email is controlled
  // by the site's Google Ads Form configuration in SalvagePilot administration.
  const host=new URL(request.url).hostname.toLowerCase();
  const allowed=['uslargestsalvagenetwork.com','www.uslargestsalvagenetwork.com','uslargestsalvagenetwork-com.pages.dev'];
  if(!allowed.includes(host))return json({error:'Unrecognized yard domain'},403);
  const siteUrl=host==='uslargestsalvagenetwork-com.pages.dev'
    ? 'https://www.uslargestsalvagenetwork.com' : 'https://'+host;
  const safe=(key:string,max=180)=>clean(payload[key],max);
  const attributionInput=payload.attribution&&typeof payload.attribution==='object'&&!Array.isArray(payload.attribution)?payload.attribution as Record<string,unknown>:{};
  const attribution=Object.fromEntries(attributionKeys.map(key=>[key,clean(attributionInput[key],180)]).filter(([,value])=>value));
  const visitInput=payload.visitAttribution&&typeof payload.visitAttribution==='object'&&!Array.isArray(payload.visitAttribution)
    ?payload.visitAttribution as Record<string,unknown>:{};
  const firstLanding=clean(visitInput.first_landing_page,500);
  const firstReferrer=clean(visitInput.first_referrer,500);
  const trafficChannel=clean(visitInput.traffic_channel,40);
  const data={
    site_url:siteUrl,
    form_name:'Main Contact',
    source:'Website',
    contact_name:(safe('firstName')+' '+safe('lastName')).trim(),
    contact_email:safe('email'),
    contact_phone:safe('phone'),
    first_name:safe('firstName'),last_name:safe('lastName'),zip:safe('zip'),
    referrer:firstReferrer||safe('referrer',500),
    ...attribution,
    landing_page:safe('landingPage',500),
    message:'Need '+[safe('year'),safe('make'),safe('model'),safe('partType')].join(' '),
    business_data:{
      year:safe('year'),make:safe('make'),model:safe('model'),part_type:safe('partType'),
      vin:safe('vin'),delivery_zip:safe('zip'),notes:safe('notes',2000),
      landing_page_url:siteUrl+safe('landingPage',500),
      first_landing_page:firstLanding,first_referrer:firstReferrer,
      traffic_channel:trafficChannel||'Direct / Unknown',...attribution
    }
  };
  if(!env.USLN_LISTING_INTAKE_KEY || env.USLN_LISTING_INTAKE_KEY.length<32)return json({error:'Quote intake is not configured'},503);
  const target='https://api.salvagepilot.com/api/leads';
  const response=await fetch(target,{method:'POST',headers:{'Content-Type':'application/json','X-USLN-Intake-Key':env.USLN_LISTING_INTAKE_KEY},body:JSON.stringify(data)}).catch(()=>null);
  if(!response?.ok)return json({error:'SalvagePilot could not store the request. Confirm this domain has an active Main Contact form.'},502);
  const result=await response.json() as {success?:boolean;lead_id?:string;email_status?:string};
  if(result.success!==true || !result.lead_id)return json({error:'Lead persistence was not confirmed'},502);
  return json({received:true,leadId:result.lead_id,emailStatus:emailStatus(result.email_status)});
}


