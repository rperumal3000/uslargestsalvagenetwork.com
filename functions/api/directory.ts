/** Public directory projection; backend returns only approved business fields. */
export async function onRequestGet():Promise<Response>{
  const upstream=await fetch('https://api.salvagepilot.com/api/v1/public/usln/directory',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)}).catch(()=>null);
  if(!upstream?.ok)return Response.json({error:'Directory temporarily unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
  const data=await upstream.json().catch(()=>null) as {yards?:unknown;businesses?:unknown}|null;
  if(!Array.isArray(data?.yards)||!Array.isArray(data?.businesses))return Response.json({error:'Invalid directory response'},{status:502});
  return Response.json(data,{headers:{'Cache-Control':'public, max-age=60'}});
}
