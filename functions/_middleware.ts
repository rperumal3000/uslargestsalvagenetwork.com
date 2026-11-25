import privateRoutes from '../shared/private-routes.json';
import {mergeSitemapIndexes} from '../shared/sitemaps';
/** Route public vendor pages to pre-rendered shop content and keep workspace private. */
interface Context { request: Request; next(): Promise<Response>; }
const appRoutes = new Set(privateRoutes);
const API='https://salvagepilot-api.onrender.com';
const APP='https://app.salvagepilot.com';
const htmlEntities:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'};
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>htmlEntities[char]);
type YardProfile={name?:string;address?:string;phone?:string;email?:string;description?:string;logo_url?:string;photo_urls?:string[];hours?:string;pickup_available?:boolean;delivery_available?:boolean};
type Vendor={slug:string;url:string;shop_url:string;home_url:string;name:string;redirect?:boolean;vendor_url?:string;teams?:{slug:string;name:string}[];profile?:YardProfile;seo?:{title?:string;description?:string;canonical_url?:string}};
type Document={canonical_url?:string;redirect_url?:string|null;head_html:string;body_html:string};

function vendorHead(name:string,canonical:string,title=name+' · Parts and quotes | USLN',profile?:YardProfile,seo?:Vendor['seo']):string{
 const origin=new URL(canonical).origin;
 const description=(seo?.description||profile?.description||'Request used auto parts from '+name+'. Browse sales-team catalogs and ask sales to confirm vehicle fitment, availability and delivery.').slice(0,320);
 title=seo?.title||title;
 const publisher=origin+'/#organization',website=origin+'/#website',organization=canonical+'#vendor';
 const data=[
  {'@context':'https://schema.org','@type':'WebPage','@id':canonical+'#webpage',url:canonical,name:title,description,inLanguage:'en-US',isPartOf:{'@id':website},publisher:{'@id':publisher},about:{'@id':organization}},
  {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:origin+'/'},{'@type':'ListItem',position:2,name,item:canonical}]},
  {'@context':'https://schema.org','@type':profile?.address||profile?.phone?'LocalBusiness':'Organization','@id':organization,name:profile?.name||name,url:canonical,
   ...(profile?.description?{description:profile.description}:{}),
   ...(profile?.address?{address:profile.address}:{}),
   ...(profile?.phone?{telephone:profile.phone}:{}),
   ...(profile?.email?{email:profile.email}:{}),
   ...(profile?.logo_url?.startsWith('https://')?{logo:profile.logo_url}:{}),
   ...(profile?.photo_urls?.length?{image:profile.photo_urls.filter(value=>value.startsWith('https://')).slice(0,12)}:{})},
  {'@context':'https://schema.org','@type':'Organization','@id':publisher,name:'US Largest Salvage Network',alternateName:'USLN',url:origin+'/'},
  {'@context':'https://schema.org','@type':'WebSite','@id':website,name:'US Largest Salvage Network',url:origin+'/',publisher:{'@id':publisher}}
 ];
 return '<title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'"><link rel="canonical" href="'+escapeHtml(canonical)+'"><meta name="robots" content="index,follow,max-image-preview:large">'+
  '<meta property="og:type" content="website"><meta property="og:title" content="'+escapeHtml(title)+'"><meta property="og:description" content="'+escapeHtml(description)+'"><meta property="og:url" content="'+escapeHtml(canonical)+'"><meta property="og:site_name" content="US Largest Salvage Network">'+
  '<script type="application/ld+json">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>';
}

async function publicXml(path:string,method:string):Promise<Response>{
 try{
  const response=await fetch(new URL(path,API),{method:'GET',headers:{accept:'application/xml'},redirect:'manual'});
  if(response.status>=300&&response.status<400)return new Response('Unexpected upstream redirect',{status:502});
  const headers=new Headers(response.headers);headers.delete('set-cookie');headers.delete('access-control-allow-origin');
  headers.set('cache-control','no-store');
  if(method==='HEAD'){await response.body?.cancel();return new Response(null,{status:response.status,headers});}
  return new Response(response.body,{status:response.status,headers});
 }catch{return new Response('Shop sitemap is temporarily unavailable.',{status:503});}
}

async function withVisitorTracking(response:Response,method:string):Promise<Response>{
 if(method!=='GET'||!response.ok||!(response.headers.get('content-type')||'').includes('text/html'))return response;
 const headers=new Headers(response.headers);
 const html=await response.text();
 if(html.includes('/pilotcore-visitor.js'))return new Response(html,{status:response.status,headers});
 headers.delete('content-length');headers.delete('content-encoding');
 return new Response(html.replace(/<\/head>/i,'<script defer src="/pilotcore-visitor.js"></script></head>'),{status:response.status,headers});
}

export async function onRequest({request,next}:Context):Promise<Response>{
 const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean),first=parts[0]||'';
 const api=url.pathname.startsWith('/api/v1/');
 const read=['GET','HEAD'].includes(request.method);
 if(url.pathname==='/llms.txt'&&read){
  const response=await next();
  if(!response.ok)return response;
  const headers=new Headers(response.headers);
  headers.set('content-type','text/plain; charset=utf-8');
  headers.set('cache-control','public, max-age=300');
  headers.set('x-content-type-options','nosniff');
  return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
 }
 if(url.pathname==='/sitemap.xml'&&read){
  const response=await next();if(!response.ok)return response;
  const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('content-encoding');
  headers.set('content-type','application/xml; charset=utf-8');headers.set('cache-control','public, max-age=300');
  if(request.method==='HEAD')return new Response(null,{status:response.status,headers});
  const base=await response.text();let teams='';
  try{
   const target=new URL('/api/v1/shops/sitemaps/index.xml',API);target.searchParams.set('base_domain','www.uslargestsalvagenetwork.com');
   const upstream=await fetch(target,{headers:{accept:'application/xml'},redirect:'manual',signal:AbortSignal.timeout(5000)});
   if(upstream.ok)teams=await upstream.text();
  }catch{/* Static and master-product discovery remain available during a team-feed outage. */}
  return new Response(mergeSitemapIndexes(base,teams),{status:response.status,headers});
 }
 if(url.pathname==='/vendor-shops-sitemap.xml'&&read){
  return publicXml('/api/v1/shops/sitemaps/index.xml?'+new URLSearchParams({base_domain:url.hostname}),request.method);
 }
 if(url.pathname==='/robots.txt'&&request.method==='GET'){
  const response=await next();
  if(!response.ok)return response;
  const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('content-encoding');
  headers.set('content-type','text/plain; charset=utf-8');
  return new Response((await response.text())+'\nSitemap: '+url.origin+'/vendor-shops-sitemap.xml\nSitemap: '+url.origin+'/shop/sitemap.xml\n',{status:response.status,headers});
 }
 let vendor:Vendor|null=null,document:Document|null=null;
 const filteredCatalog=first==='shop'&&parts.length===1&&['q','year','make','model','part','page'].some(key=>url.searchParams.has(key));
 const network=first==='shop'&&read&&(parts.length===1||parts.length===2&&(parts[1]==='sitemap.xml'||/^[a-z0-9][a-z0-9-]{0,499}$/.test(parts[1])));
 if(first==='shop'&&!network)return new Response('Shop page not found.',{status:read?404:405});
 if(network){
  if(parts[1]==='sitemap.xml')return publicXml('/api/v1/shops/network/sitemap.xml',request.method);
  if(parts[1]==='checkout'){
   document={head_html:'<title>Checkout | USLN</title><meta name="robots" content="noindex,nofollow">',body_html:'<main><h1>Checkout</h1><p>Review your basket and delivery details.</p></main>'};
  }else if(parts.length===2){
   try{
    const response=await fetch(new URL('/api/v1/shops/network/products/'+encodeURIComponent(parts[1])+'/document'+(url.searchParams.get('vendor')?'?'+new URLSearchParams({vendor:url.searchParams.get('vendor')!}):''),API),{headers:{accept:'application/json'},redirect:'manual'});
    if(!response.ok)return new Response(response.status===404?'Product not found.':'Product page is being prepared.',{status:response.status===404?404:503,headers:{'retry-after':'5'}});
    document=await response.json() as Document;
    const canonical=document.canonical_url||'';
    if(!canonical.startsWith('https://www.uslargestsalvagenetwork.com/shop/')||typeof document.head_html!=='string'||typeof document.body_html!=='string')return new Response('Product page unavailable.',{status:503});
    if(document.redirect_url||new URL(canonical).pathname!==url.pathname)return Response.redirect(canonical+url.search,308);
   }catch{return new Response('Product page is temporarily unavailable.',{status:503});}
  }else document={head_html:'<title>USLN Parts Shop</title><link rel="canonical" href="https://www.uslargestsalvagenetwork.com/shop"><meta name="robots" content="'+(filteredCatalog?'noindex,follow':'index,follow')+'">',body_html:'<main><h1>USLN Parts Shop</h1><p>Browse parts from across the network.</p></main>'};
 }

 const reserved=['api','assets','directory','yards','states','cities','privacy','salvagepilot','shop','account','auto-parts','engine','transmission','parts','used-auto-parts','makes','about','used-auto-parts-buying-guide','warranty-and-returns','terms-and-conditions','shipping-and-delivery','returns'];
 const states=new Set('alabama alaska arizona arkansas california colorado connecticut delaware district-of-columbia florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new-hampshire new-jersey new-mexico new-york north-carolina north-dakota ohio oklahoma oregon pennsylvania rhode-island south-carolina south-dakota tennessee texas utah vermont virginia washington west-virginia wisconsin wyoming puerto-rico guam virgin-islands'.split(' '));
 const geographic=states.has(first)&&parts.length>=3;
 if(geographic){
  if(!read)return new Response('Method not allowed',{status:405});
  if(parts.length>4||parts.length===4&&parts[3]!=='sitemap.xml'||!parts.slice(0,3).every(p=>/^[a-z0-9][a-z0-9-]{0,79}$/.test(p)))return new Response('Vendor page not found.',{status:404});
  const resolve=new URL('/api/v1/shops/resolve-vendor',API);
  for(const [key,value] of Object.entries({state:parts[0],city:parts[1],vendor:parts[2],base_domain:url.hostname}))resolve.searchParams.set(key,value);
  try{
   const response=await fetch(resolve,{headers:{accept:'application/json'},redirect:'manual'});
   if(!response.ok)return new Response(response.status===404?'Vendor not found.':'Vendor page is temporarily unavailable.',{status:response.status===404?404:503});
   vendor=await response.json() as Vendor;
   const canonical=new URL(vendor.url);
   if(canonical.origin!==url.origin||canonical.pathname!=='/'+parts.slice(0,3).join('/')+'/')return new Response('Vendor address unavailable.',{status:503});
   if(!vendor.slug||!vendor.teams?.length)return new Response('Vendor teams unavailable.',{status:503});
   if(parts[3]==='sitemap.xml')return publicXml('/api/v1/shops/'+encodeURIComponent(vendor.slug)+'/vendor-sitemap.xml',request.method);
   const team=url.searchParams.get('team');
   if(team&&!vendor.teams.some(item=>item.slug===team))return new Response('Vendor team not found.',{status:404});
   if(url.pathname!==canonical.pathname)return Response.redirect(canonical.toString()+url.search,308);
   const profile=vendor.profile;
   const contact=profile?'<section aria-label="Yard business information">'+(profile.address?'<p>Address: '+escapeHtml(profile.address)+'</p>':'')+
    (profile.phone?'<p>Phone: <a href="tel:'+escapeHtml(profile.phone.replace(/[^+0-9]/g,''))+'">'+escapeHtml(profile.phone)+'</a></p>':'')+
    (profile.hours?'<p>Hours: '+escapeHtml(profile.hours)+'</p>':'')+
    (profile.pickup_available?'<p>Customer pickup available</p>':'')+(profile.delivery_available?'<p>Parts delivery available</p>':'')+'</section>':'';
   document={head_html:vendorHead(vendor.name,vendor.url,undefined,profile,vendor.seo),
    body_html:'<main><h1>'+escapeHtml(vendor.name)+'</h1><p>'+escapeHtml(profile?.description||'Explore used auto parts, browse team catalogs, and request a vehicle parts quote.')+'</p>'+contact+
    '<nav aria-label="Yard enquiries"><a href="#quote">Request Quote</a> <a href="#parts">Search Parts</a></nav>'+
    '<nav aria-label="Vendor teams">'+vendor.teams.map(item=>'<a href="'+escapeHtml(vendor!.url+'?team='+encodeURIComponent(item.slug))+'#parts">'+escapeHtml(item.name)+'</a>').join('')+'</nav></main>'};
  }catch{return new Response('Vendor page is temporarily unavailable.',{status:503});}
 }
 const pair=parts.length>=2&&parts.slice(0,2).every(part=>/^[a-z0-9][a-z0-9-]{0,79}$/i.test(part));
 const vendorPath=parts.length===2||(parts.length===3&&['home','shop'].includes(parts[2]))
  ||(parts.length===4&&parts[2]==='shop'&&(parts[3]==='sitemap.xml'||/^[a-z0-9][a-z0-9-]{0,499}$/.test(parts[3])));
 if(!geographic&&read&&!api&&!appRoutes.has(first)&&!reserved.includes(first)&&pair&&vendorPath){
  const resolve=new URL('/api/v1/shops/resolve-address',API);
  resolve.searchParams.set('company',parts[0]);resolve.searchParams.set('team',parts[1]);resolve.searchParams.set('base_domain',url.hostname);
  try{
   const response=await fetch(resolve,{headers:{accept:'application/json'},redirect:'manual'});
   if(response.ok){vendor=await response.json() as Vendor;
    if(!vendor.slug||!vendor.shop_url||!vendor.home_url||!vendor.url)return new Response('Shop address is being configured.',{status:503});
   }else if(response.status!==404)return new Response('Shop is temporarily unavailable.',{status:503});
  }catch{return new Response('Shop is temporarily unavailable.',{status:503});}
  if(vendor){
   if(vendor.vendor_url&&parts.length<4){const target=new URL(vendor.vendor_url);target.search=url.search;target.searchParams.set('team',vendor.slug);return Response.redirect(target.toString(),301);}
   if(vendor.redirect)return Response.redirect(vendor.url+'/'+(parts.slice(2).join('/')||'shop')+url.search,308);
   if(parts.length===2)return Response.redirect(vendor.shop_url+url.search,308);
   if(parts.length===4&&parts[3]==='sitemap.xml')return publicXml('/api/v1/shops/'+encodeURIComponent(vendor.slug)+'/sitemap.xml',request.method);
   if(parts.length===4){
    try{
     const response=await fetch(new URL('/api/v1/shops/'+encodeURIComponent(vendor.slug)+'/products/'+encodeURIComponent(parts[3])+'/document',API),
      {headers:{accept:'application/json'},redirect:'manual'});
     if(!response.ok)return new Response(response.status===404?'Product not found.':'Product page is being prepared.',{status:response.status===404?404:503,headers:{'retry-after':'5'}});
     document=await response.json() as Document;
     if(typeof document.head_html!=='string'||typeof document.body_html!=='string')return new Response('Product page is unavailable.',{status:503});
     const canonical=document.canonical_url||'';
     if(canonical.startsWith('https://www.uslargestsalvagenetwork.com/shop/')){
      const target=new URL(canonical);target.searchParams.set('vendor',vendor.slug);
      url.searchParams.forEach((value,key)=>{if(key!=='vendor')target.searchParams.append(key,value);});
      return Response.redirect(target.toString(),308);
     }
     if(!canonical.startsWith(vendor.shop_url+'/'))return new Response('Product address is unavailable.',{status:503});
     if(document.redirect_url||new URL(canonical).pathname!==url.pathname)return Response.redirect(canonical+url.search,308);
    }catch{return new Response('Product page is temporarily unavailable.',{status:503});}
   }else{
    const canonical=parts[2]==='home'?vendor.home_url:vendor.shop_url;
    if(new URL(canonical).pathname!==url.pathname)return Response.redirect(canonical+url.search,308);
    const title=vendor.name+(parts[2]==='home'?' · Parts quotes':' · Parts shop');
    document={head_html:vendorHead(vendor.name,canonical,title),
     body_html:'<main><h1>'+escapeHtml(vendor.name)+'</h1><p>'+(parts[2]==='home'?'Request a vehicle parts quote from this sales team.':'Browse this sales team’s parts shop.')+'</p></main>'};
   }
  }
 }
 const asset=first==='assets'||['/favicon.ico','/favicon.svg'].includes(url.pathname);
 if(!api&&!asset&&!vendor&&!network&&first!=='shops'&&!appRoutes.has(first))return withVisitorTracking(await next(),request.method);
 if(!api&&!read)return new Response('Method not allowed',{status:405});
 const upstream=new URL(api?url.pathname+url.search:asset?url.pathname:'/',api?API:APP);
 const headers=new Headers();
 if(api){for(const name of ['authorization','content-type','accept','if-match','idempotency-key','user-agent','cf-connecting-ip','origin','x-client-timezone']){const value=request.headers.get(name);if(value)headers.set(name,value);}}
 else headers.set('accept',asset?'*/*':'text/html');
 let response:Response;
 try{response=await fetch(upstream,{method:request.method,headers,body:api&&!read?request.body:undefined,redirect:'manual'});}
 catch{return new Response('SalvagePilot is temporarily unavailable.',{status:503});}
 if(response.status>=300&&response.status<400)return new Response('Unexpected upstream redirect',{status:502});
 const result=new Headers(response.headers);result.delete('set-cookie');result.delete('access-control-allow-origin');
 if(api||!asset)result.set('cache-control','no-store');
 if(api&&(result.get('content-type')||'').includes('application/json'))result.set('x-robots-tag','noindex');
 if(!api&&!asset){result.set('x-robots-tag',filteredCatalog?'noindex, follow':vendor||network&&parts[1]!=='checkout'?'index, follow':'noindex, nofollow');result.delete('content-length');}
 if(document&&response.ok&&request.method==='GET'){
  let html=await response.text();
  html=html.replace(/<title[^>]*>[\s\S]*?<\/title>/gi,'')
   .replace(/<meta\s+[^>]*name=["'](?:description|robots)["'][^>]*>/gi,'')
   .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi,'');
  if(!/<div\s+id=["']root["']\s*>\s*<\/div>/.test(html))return new Response('Shop application is temporarily unavailable.',{status:503});
  html=html.replace(/<\/head>/i,()=>document!.head_html+'</head>')
   .replace(/<div\s+id=["']root["']\s*>\s*<\/div>/,()=>'<div id="root">'+document!.body_html+'</div>');
  result.delete('content-encoding');result.set('content-type','text/html; charset=utf-8');
  return withVisitorTracking(new Response(html,{status:response.status,headers:result}),request.method);
 }
 const delivered=new Response(response.body,{status:response.status,headers:result});
 return !api&&!asset&&!appRoutes.has(first)?withVisitorTracking(delivered,request.method):delivered;
}

