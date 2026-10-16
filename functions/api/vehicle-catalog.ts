/** Same public vehicle bootstrap used by the Big Sky Salvage lead form. */
interface Context { request:Request }
const source='https://api.salvagepilot.com/api/public/lead-form/bootstrap';
export async function onRequestGet({request}:Context):Promise<Response>{
  const response=await fetch(source,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)}).catch(()=>null);
  if(!response?.ok)return new Response(JSON.stringify({error:'Vehicle catalog unavailable'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  const raw=await response.text();
  if(raw.length>2_000_000)return new Response(JSON.stringify({error:'Vehicle catalog too large'}),{status:502,headers:{'Content-Type':'application/json'}});
  try {
    const parsed=JSON.parse(raw) as {vehicles?:unknown;make_models?:unknown};
    if(!Array.isArray(parsed.vehicles)&&!Array.isArray(parsed.make_models))throw Error('Invalid catalog');
  }catch{return new Response(JSON.stringify({error:'Invalid vehicle catalog'}),{status:502,headers:{'Content-Type':'application/json'}});}
  return new Response(raw,{status:200,headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=900'}});
}
