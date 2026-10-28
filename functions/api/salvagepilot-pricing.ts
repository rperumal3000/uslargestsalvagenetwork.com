/** Public read-only pricing proxy; same authoritative SalvagePilot values. */
export async function onRequestGet():Promise<Response>{
  const response=await fetch('https://api.salvagepilot.com/api/v1/subscriptions/public/license-offer',{
    headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)
  }).catch(()=>null);
  if(!response?.ok)return Response.json({error:'Pricing temporarily unavailable'},{
    status:503,headers:{'Cache-Control':'no-store'}
  });
  const data=await response.json().catch(()=>null) as Record<string,unknown>|null;
  if(!data||!Number.isInteger(data.trial_days)||Number(data.trial_days)<0||
     typeof data.promotional_monthly_price_per_user!=='string'||
     typeof data.regular_monthly_price_per_user!=='string'||
     !Number.isFinite(Number(data.promotional_monthly_price_per_user))||Number(data.promotional_monthly_price_per_user)<0||
     !Number.isFinite(Number(data.regular_monthly_price_per_user))||Number(data.regular_monthly_price_per_user)<Number(data.promotional_monthly_price_per_user))
    return Response.json({error:'Invalid pricing response'},{status:502,headers:{'Cache-Control':'no-store'}});
  return Response.json({
    currency:'USD',
    trial_days:data.trial_days,
    promotional_monthly_price_per_user:data.promotional_monthly_price_per_user,
    regular_monthly_price_per_user:data.regular_monthly_price_per_user,
    billing_basis:'unique_user_id'
  },{headers:{'Cache-Control':'public, max-age=300'}});
}
