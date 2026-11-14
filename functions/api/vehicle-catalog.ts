/** Compact public choices for the customer quote form. */
interface Context { request:Request }
const origin='https://api.salvagepilot.com';
const headers={'Content-Type':'application/json'};
const unavailable=(message:string,status=503)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,'Cache-Control':'no-store'}});
export async function onRequestGet(_context:Context):Promise<Response>{
  const get=(path:string)=>fetch(origin+path,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)}).catch(()=>null);
  let response=await get('/api/public/lead-form/vehicles');
  // Allow the website and API to roll out independently.
  if(response?.status===404)response=await get('/api/public/lead-form/bootstrap');
  if(!response?.ok)return unavailable('Vehicle catalog unavailable');
  const raw=await response.text();
  // Legacy bootstrap includes product/price fields which are not dropdown data.
  if(raw.length>8_000_000)return unavailable('Vehicle catalog too large',502);
  try {
    const data=JSON.parse(raw) as Record<string,unknown>;
    const rows=Array.isArray(data.vehicles)?data.vehicles:Array.isArray(data.make_models)?data.make_models:[];
    const vehicles=rows.flatMap((row:unknown)=>{
      if(!row||typeof row!=='object')return [];
      const item=row as Record<string,unknown>;
      if(typeof item.make!=='string'||!item.make.trim())return [];
      const models=(Array.isArray(item.models)?item.models:typeof item.model==='string'?[item.model]:[])
        .filter((model:unknown):model is string=>typeof model==='string'&&!!model.trim()).map(model=>model.trim());
      return models.length?[{make:item.make.trim(),models}]:[];
    });
    if(!vehicles.length)return unavailable('Invalid vehicle catalog',502);
    const body=JSON.stringify({vehicles,catalog_version:typeof data.catalog_version==='string'?data.catalog_version:undefined,
      expires_at:typeof data.expires_at==='string'?data.expires_at:undefined});
    if(body.length>2_000_000)return unavailable('Vehicle catalog too large',502);
    return new Response(body,{status:200,headers:{...headers,'Cache-Control':'public, max-age=900'}});
  }catch{return unavailable('Invalid vehicle catalog',502);}
}
