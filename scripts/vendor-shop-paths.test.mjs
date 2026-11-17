import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const compiled=await build({entryPoints:[fileURLToPath(new URL('../functions/_middleware.ts',import.meta.url))],bundle:true,write:false,platform:'node',format:'esm'});
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const base='https://www.uslargestsalvagenetwork.com/bigskysalvage/sales1';
const vendor={slug:'team-shop',url:base,shop_url:base+'/shop',home_url:base+'/home',name:'Big Sky · Sales 1'};
const app='<html><head><title>SalvagePilot</title></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>';
const code='2018-honda-civic-engine-orlando-fl-0123456789abcdef0123456789abcdef';
const canonical=vendor.shop_url+'/'+code;
const document={canonical_url:canonical,redirect_url:null,
 head_html:'<title>2018 Honda Civic engine</title><link rel="canonical" href="'+canonical+'"><script type="application/ld+json">{"@type":"Product"}</script>',
 body_html:'<article><h1>2018 Honda Civic engine</h1><p>125.00 USD</p></article>'};
async function run(path,reply,options={}){
 const previous=globalThis.fetch,calls=[];
 globalThis.fetch=async(input,settings)=>{
  if(settings?.redirect==='error')throw new TypeError('Workers does not implement redirect error mode');
  calls.push([String(input),settings]);return reply(String(input),settings);
 };
 try{
  const response=await onRequest({request:new Request(path,{...options}),next:async()=>new Response('directory')});
  return {response,calls};
 }finally{globalThis.fetch=previous;}
}
const normal=(url)=>url.includes('resolve-address')?Response.json(vendor):new Response(app,{headers:{'content-type':'text/html'}});

const unified={slug:'team-shop',url:'https://www.uslargestsalvagenetwork.com/florida/orlando/abc-auto-salvage/',name:'ABC Auto Salvage',teams:[{slug:'team-shop',name:'Sales 1'},{slug:'team-two',name:'Sales 2'}]};
test('geographic vendor page has one canonical and team links, with trailing slash normalization',async()=>{
 const reply=url=>url.includes('resolve-vendor')?Response.json(unified):new Response(app);
 const normalized=await run(unified.url.slice(0,-1)+'?team=team-two',reply);
 assert.equal(normalized.response.status,308);assert.equal(normalized.response.headers.get('location'),unified.url+'?team=team-two');
 const {response,calls}=await run(unified.url+'?team=team-two',reply);
 assert.equal(response.status,200);const html=await response.text();
 assert.match(html,/ABC Auto Salvage/);assert.match(html,/Sales 2/);
 assert.ok(html.includes('rel="canonical" href="'+unified.url+'"'));
 assert.equal(new URL(calls[0][0]).searchParams.get('city'),'orlando');
 const foreign=await run(unified.url+'?team=foreign-team',reply);assert.equal(foreign.response.status,404);
});
test('unified vendor metadata describes the company with canonical publisher and breadcrumb identities',async()=>{
 const {response,calls}=await run(unified.url+'?team=team-two',url=>url.includes('resolve-vendor')?Response.json(unified):new Response(app));
 const html=await response.text();
 assert.equal(calls.length,2); // Metadata adds no API or image requests.
 assert.equal((html.match(/name="description"/g)||[]).length,1);
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
 assert.match(html,/property="og:description"/);assert.ok(html.includes('property="og:url" content="'+unified.url+'"'));
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const page=data.find(item=>item['@type']==='WebPage'),vendor=data.find(item=>item['@id']===unified.url+'#vendor');
 assert.equal(page.url,unified.url);assert.equal(page.about['@id'],vendor['@id']);assert.equal(vendor.name,unified.name);
 assert.equal(page.publisher['@id'],'https://www.uslargestsalvagenetwork.com/#organization');
 assert.deepEqual(data.find(item=>item['@type']==='BreadcrumbList').itemListElement.map(item=>item.item),['https://www.uslargestsalvagenetwork.com/',unified.url]);
 assert.ok(!JSON.stringify(data).includes('LocalBusiness'));assert.equal(vendor.address,undefined);assert.equal(vendor.aggregateRating,undefined);
});
test('approved yard with zero inventory has crawlable contact, quote link and LocalBusiness schema',async()=>{
 const profiled={...unified,profile:{name:'ABC Auto Salvage',address:'123 Main St, Orlando, FL 32801',phone:'407-555-0100',email:'parts@example.test',description:'Used auto parts in Orlando.',logo_url:'https://example.test/logo.png',photo_urls:['https://example.test/yard.png'],hours:'Mon-Fri 9-5',pickup_available:true,delivery_available:false},seo:{title:'ABC Auto Salvage | Used Auto Parts in Orlando, FL',description:'Used auto parts in Orlando.',canonical_url:unified.url}};
 const {response}=await run(unified.url,url=>url.includes('resolve-vendor')?Response.json(profiled):new Response(app));
 assert.equal(response.status,200);
 const html=await response.text();
 assert.match(html,/Request Quote/);assert.match(html,/Search Parts/);assert.match(html,/123 Main St, Orlando/);
 assert.match(html,/tel:4075550100/);assert.match(html,/Customer pickup available/);
 assert.match(html,/ABC Auto Salvage \| Used Auto Parts in Orlando, FL/);
 const data=JSON.parse(html.match(/<script type="application\\/ld\\+json">([\\s\\S]*?)<\\/script>/)[1]);
 const business=data.find(item=>item['@type']==='LocalBusiness');
 assert.equal(business.telephone,'407-555-0100');
 assert.equal(business.url,unified.url);
 assert.equal(business.address,'123 Main St, Orlando, FL 32801');
 assert.equal(business.image[0],'https://example.test/yard.png');
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
});
test('legacy home and shop return 301 with team selection preserved',async()=>{
 for(const view of ['home','shop']){
  const {response}=await run(base+'/'+view+'?q=engine',()=>Response.json({...vendor,vendor_url:unified.url}));
  assert.equal(response.status,301);
  const target=new URL(response.headers.get('location'));
  assert.equal(target.pathname,'/florida/orlando/abc-auto-salvage/');
  assert.equal(target.searchParams.get('team'),'team-shop');
  assert.equal(target.searchParams.get('q'),'engine');
 }
});
test('vendor names cannot escape metadata attributes or JSON-LD script data',async()=>{
 const name='Parts "special" </script><script>alert(1)</script>';
 const {response}=await run(unified.url,url=>url.includes('resolve-vendor')?Response.json({...unified,name}):new Response(app));
 const html=await response.text();assert.ok(!html.includes('<script>alert(1)</script>'));
 assert.match(html,/Parts &quot;special&quot;/);
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(data.find(item=>item['@id']===unified.url+'#vendor').name,name);
});
test('legacy team home and shop redirect to unified page preserving team, filters and quote anchors',async()=>{
 for(const view of ['home','shop']){
  const {response}=await run(base+'/'+view+'?q=engine',()=>Response.json({...vendor,vendor_url:unified.url}));
  const target=new URL(response.headers.get('location'));
  assert.equal(response.status,301);assert.equal(target.pathname,'/florida/orlando/abc-auto-salvage/');
  assert.equal(target.searchParams.get('team'),'team-shop');assert.equal(target.searchParams.get('q'),'engine');
  assert.equal(target.hash,'');
 }
});
test('geographic sitemap uses vendor feed; errors and unsafe canonical fail closed',async()=>{
 const mapped=await run(unified.url+'sitemap.xml',url=>url.includes('resolve-vendor')?Response.json(unified):new Response('<urlset/>'));
 assert.equal(await mapped.response.text(),'<urlset/>');assert.ok(mapped.calls[1][0].endsWith('/team-shop/vendor-sitemap.xml'));
 for(const status of [404,500]){
  const {response}=await run(unified.url,()=>new Response('error',{status}));assert.equal(response.status,status===404?404:503);
 }
 const unsafe=await run(unified.url,()=>Response.json({...unified,url:'https://evil.example/florida/orlando/abc-auto-salvage/'}));
 assert.equal(unsafe.response.status,503);
});

test('legacy vendor base redirects to canonical shop and home/shop remain public',async()=>{
 const legacy=await run(base,normal);
 assert.equal(legacy.response.status,308);assert.equal(legacy.response.headers.get('location'),vendor.shop_url);
 for(const view of ['home','shop']){
  const {response,calls}=await run(base+'/'+view,normal);
  const html=await response.text();
  assert.equal(response.status,200);assert.equal(response.headers.get('x-robots-tag'),'index, follow');
  assert.ok(html.includes('rel="canonical" href="'+base+'/'+view+'"'));
  assert.ok(html.includes('Big Sky · Sales 1'));assert.ok(!html.includes('<title>SalvagePilot</title>'));
  assert.equal(new URL(calls[0][0]).searchParams.get('base_domain'),'www.uslargestsalvagenetwork.com');
  assert.equal(calls[1][0],'https://app.salvagepilot.com/');
 }
});

test('product route includes initial content, structured data and one canonical title',async()=>{
 const {response,calls}=await run(canonical,url=>url.includes('resolve-address')?Response.json(vendor):url.includes('/document')?Response.json(document):new Response(app));
 const html=await response.text();
 assert.equal(response.status,200);assert.equal(calls.length,3);
 assert.ok(calls[1][0].startsWith('https://salvagepilot-api.onrender.com/api/v1/shops/team-shop/products/'));
 assert.ok(html.includes('<div id="root"><article>'));
 assert.ok(html.includes('application/ld+json'));assert.ok(html.includes('125.00 USD'));
 assert.equal((html.match(/<title>/g)||[]).length,1);
 assert.equal(response.headers.get('cache-control'),'no-store');
});

test('changed product slug redirects and does not serve duplicate application content',async()=>{
 const old=base+'/shop/old-city-'+code.slice(-32);
 const {response,calls}=await run(old,url=>url.includes('resolve-address')?Response.json(vendor):Response.json({...document,redirect_url:canonical}));
 assert.equal(response.status,308);assert.equal(response.headers.get('location'),canonical);assert.equal(calls.length,2);
});

test('missing or pending product pages retain correct errors without a directory fallback',async()=>{
 for(const status of [404,503]){
  const {response,calls}=await run(canonical,url=>url.includes('resolve-address')?Response.json(vendor):new Response('unavailable',{status}));
  assert.equal(response.status,status);assert.equal(calls.length,2);
  assert.notEqual(await response.text(),'directory');
 }
});

test('company/team address alias redirects into the current configured path',async()=>{
 const renamed={...vendor,redirect:true,url:'https://www.uslargestsalvagenetwork.com/big-sky/sales-one'};
 const {response}=await run(canonical,()=>Response.json(renamed));
 assert.equal(response.status,308);
 assert.equal(response.headers.get('location'),renamed.url+'/shop/'+code);
});

test('sitemaps use backend XML and canonical product response cannot redirect off-shop',async()=>{
 const {response,calls}=await run(base+'/shop/sitemap.xml',url=>url.includes('resolve-address')?Response.json(vendor):new Response('<urlset/>',{headers:{'content-type':'application/xml'}}));
 assert.equal(await response.text(),'<urlset/>');assert.ok(calls[1][0].endsWith('/api/v1/shops/team-shop/sitemap.xml'));
 const root=await run('https://www.uslargestsalvagenetwork.com/vendor-shops-sitemap.xml',()=>new Response('<sitemapindex/>'));
 assert.equal(await root.response.text(),'<sitemapindex/>');
 assert.equal(new URL(root.calls[0][0]).searchParams.get('base_domain'),'www.uslargestsalvagenetwork.com');
 const unsafe=await run(canonical,url=>url.includes('resolve-address')?Response.json(vendor):Response.json({...document,canonical_url:'https://other.example/product'}));
 assert.equal(unsafe.response.status,503);
});

test('API forwarding retains browser context and strips credential response headers',async()=>{
 const {response,calls}=await run('https://www.uslargestsalvagenetwork.com/api/v1/shops/team-shop/lead-form',()=>new Response('{}',{
  headers:{'set-cookie':'should-not-forward','access-control-allow-origin':'*'}}),
  {method:'POST',body:'{}',headers:{'content-type':'application/json','user-agent':'Buyer browser','cf-connecting-ip':'8.8.8.8',origin:'https://www.uslargestsalvagenetwork.com'}});
 assert.equal(calls[0][0],'https://salvagepilot-api.onrender.com/api/v1/shops/team-shop/lead-form');
 assert.equal(calls[0][1].headers.get('user-agent'),'Buyer browser');assert.equal(calls[0][1].headers.get('cf-connecting-ip'),'8.8.8.8');
 assert.equal(calls[0][1].headers.get('origin'),'https://www.uslargestsalvagenetwork.com');
 assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('access-control-allow-origin'),null);
});

test('unknown vendor paths preserve directory and private workspace stays noindex',async()=>{
 const unknown=await run('https://www.uslargestsalvagenetwork.com/unknown/sales1/shop',()=>new Response('missing',{status:404}));
 assert.equal(await unknown.response.text(),'directory');assert.equal(unknown.calls.length,1);
 const directory=await run('https://www.uslargestsalvagenetwork.com/directory/florida',()=>{throw Error('must not resolve');});
 assert.equal(await directory.response.text(),'directory');assert.equal(directory.calls.length,0);
 const privatePage=await run('https://www.uslargestsalvagenetwork.com/platform-settings',()=>new Response(app));
 assert.equal(privatePage.response.headers.get('x-robots-tag'),'noindex, nofollow');
});

test('sitemap HEAD reads upstream GET and returns no body',async()=>{
 const {response,calls}=await run('https://www.uslargestsalvagenetwork.com/vendor-shops-sitemap.xml',(_url,settings)=>{
  assert.equal(settings.method,'GET');return new Response('<sitemapindex/>',{headers:{'content-type':'application/xml'}});
 },{method:'HEAD'});
 assert.equal(response.status,200);assert.equal(await response.text(),'');assert.equal(calls.length,1);
});


test('basket checkout uses the shop application without a product lookup and remains noindex',async()=>{
 const {response,calls}=await run('https://www.uslargestsalvagenetwork.com/shop/checkout',url=>{assert.equal(url,'https://app.salvagepilot.com/');return new Response(app)});
 assert.equal(response.status,200);assert.equal(response.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.match(await response.text(),/<title>Checkout \| USLN<\/title>/);assert.equal(calls.length,1);
});


test('filtered catalog variants are noindex with a stable master canonical',async()=>{
 const {response}=await run('https://www.uslargestsalvagenetwork.com/shop?make=Honda&model=Civic',()=>new Response(app));
 assert.equal(response.headers.get('x-robots-tag'),'noindex, follow');
 const html=await response.text();assert.match(html,/<meta name="robots" content="noindex,follow">/);assert.match(html,/rel="canonical" href="https:\/\/www.uslargestsalvagenetwork.com\/shop"/);
});
test('JSON API resources stay out of search results without blocking approved image resources',async()=>{
 const json=await run('https://www.uslargestsalvagenetwork.com/api/v1/shops/network/products/example',()=>new Response('{}',{headers:{'content-type':'application/json'}}));
 assert.equal(json.response.headers.get('x-robots-tag'),'noindex');
 const image=await run('https://www.uslargestsalvagenetwork.com/api/v1/part-content/images/example/key',()=>new Response('bytes',{headers:{'content-type':'image/webp'}}));
 assert.equal(image.response.headers.get('x-robots-tag'),null);
});
