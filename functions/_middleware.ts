/** Serve the shared SalvagePilot app on USLN, with isolated API forwarding. */
interface Context { request: Request; next(): Promise<Response>; }
const appRoutes = new Set(['workspace','login','subscription','subscription-payment','subscription-verify','complete-profile','signup','account-pending','customer','customer-portal','supplier-portal','vendor-portal','customer-invite','pay','business-licenses','business-organization','business-users','organization','screen-settings','my-settings','dashboard','leads','auto-quote-engine','quotes','orders','invoices','payments','purchase-orders','inventory-receiving','yard-portal','shipping-delivery','returns-warranty','reporting','communications','payment-risk','customer-intelligence','supplier-intelligence','pricing-intelligence','campaign-intelligence','publisher','google-ads-forms','seo-engine','marketplace-engine','workflow-automation','ai-sales-coach','ai-purchase-coach','ai-support-coach','ai-marketing-coach','ai-manager','ai-assistant','prices','products','platform-settings','platform-admin','users','roles','security','permissions','audit-logs','workspace-mailboxes','usln-directory','usln-supplier-mappings','provider-configuration','production-readiness','operational-controls','ai-policy-admin','ai-exception-admin','settlement-reconciliation-admin','subscription-payment-admin']);
export async function onRequest({request,next}:Context):Promise<Response>{
 const url=new URL(request.url);const first=url.pathname.split('/')[1];
 const api=url.pathname.startsWith('/api/v1/');
 let vendorShop=false;
 // Resolve exactly one company/team path; never replace existing site/app routes.
 const parts=url.pathname.split('/').filter(Boolean);
 if(!api&&!appRoutes.has(first)&&!['api','assets','directory','yards','states','cities','privacy','salvagepilot'].includes(first)
    && parts.length===2 && parts.every(part=>/^[a-z0-9][a-z0-9-]{0,79}$/i.test(part)) && ['GET','HEAD'].includes(request.method)){
  const resolve=new URL('/api/v1/shops/resolve-address','https://salvagepilot-api.onrender.com');
  resolve.searchParams.set('company',parts[0]);resolve.searchParams.set('team',parts[1]);resolve.searchParams.set('base_domain',url.hostname);
  try{const found=await fetch(resolve,{headers:{accept:'application/json'},redirect:'manual'});vendorShop=found.ok;}catch{return new Response('Shop is temporarily unavailable.',{status:503});}
 }

 const asset=first==='assets'||['/favicon.ico','/favicon.svg'].includes(url.pathname);
 if(!api&&!asset&&!vendorShop&&first!=='shops'&&!appRoutes.has(first))return next();
 if(!api&&!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 const upstream=new URL(api?url.pathname+url.search:asset?url.pathname:'/',api?'https://salvagepilot-api.onrender.com':'https://app.salvagepilot.com');
 const headers=new Headers();
 if(api){for(const name of ['authorization','content-type','accept','if-match','idempotency-key','user-agent','cf-connecting-ip']){const value=request.headers.get(name);if(value)headers.set(name,value);}}
 else headers.set('accept',asset?'*/*':'text/html');
 let response:Response;
 try{response=await fetch(upstream,{method:request.method,headers,body:api&&!['GET','HEAD'].includes(request.method)?request.body:undefined,redirect:'manual'});}catch{return new Response('SalvagePilot is temporarily unavailable.',{status:503});}
 if(response.status>=300&&response.status<400)return new Response('Unexpected upstream redirect',{status:502});
 const result=new Headers(response.headers);result.delete('set-cookie');result.delete('access-control-allow-origin');
 if(api||!asset)result.set('cache-control','no-store');
 if(!api&&!asset)result.set('x-robots-tag','noindex, nofollow');
 return new Response(response.body,{status:response.status,headers:result});
}
