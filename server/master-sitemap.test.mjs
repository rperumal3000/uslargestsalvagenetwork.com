import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const dir=resolve('node_modules/.cache/master-sitemap-test');fs.mkdirSync(dir,{recursive:true});
await build({entryPoints:['functions/_middleware.ts'],outfile:dir+'/middleware.mjs',bundle:true,platform:'node',format:'esm'});
const {onRequest}=await import(pathToFileURL(dir+'/middleware.mjs').href);
const start='<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
const item=url=>'<sitemap><loc>https://www.uslargestsalvagenetwork.com'+url+'</loc></sitemap>';
const base=start+item('/static-pages-sitemap-1.xml')+item('/shop/sitemap.xml')+'</sitemapindex>';
const context=method=>({request:new Request('https://www.uslargestsalvagenetwork.com/sitemap.xml',{method}),next:async()=>new Response(base,{headers:{'Content-Type':'application/xml'}})});
test('master sitemap flattens current team files without nested indexes or off-site injection',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(new URL(url).origin,'https://salvagepilot-api.onrender.com');
  assert.equal(new URL(url).searchParams.get('base_domain'),'www.uslargestsalvagenetwork.com');
  return new Response(start+item('/company/team/shop/sitemap.xml')+item('/shop/sitemap.xml')+'<sitemap><loc>https://other.example/shop/sitemap.xml</loc></sitemap></sitemapindex>');
 });
 const response=await onRequest(context('GET')),xml=await response.text();
 assert.match(xml,/company\/team\/shop\/sitemap.xml/);
 assert.equal((xml.match(/<sitemap>/g)||[]).length,3);
 assert.doesNotMatch(xml,/other.example|vendor-shops-sitemap.xml/);
 assert.match(response.headers.get('content-type'),/xml/);
});
test('team outage preserves static/product discovery and HEAD has no body',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('Unavailable')});
 const response=await onRequest(context('GET'));assert.equal(response.status,200);
 assert.match(await response.text(),/static-pages-sitemap-1.xml/);
 const head=await onRequest(context('HEAD'));assert.equal(await head.text(),'');
});
