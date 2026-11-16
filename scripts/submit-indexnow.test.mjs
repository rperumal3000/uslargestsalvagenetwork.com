import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {configuration,canonical,verifyOwnership,collect,run} from './submit-indexnow.mjs';

const origin='https://www.uslargestsalvagenetwork.com',key='a'.repeat(32);
const config={origin,key,keyFile:'/'+key+'.txt',privateRoutes:new Set(['tasks','account','login'])};
const xml=(type,urls)=>'<'+type+'>'+urls.map(url=>'<loc>'+url+'</loc>').join('')+'</'+type+'>';
function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-indexnow-'));
 fs.mkdirSync(path.join(root,'shared'));fs.mkdirSync(path.join(root,'public'));
 fs.writeFileSync(path.join(root,'shared/indexnow.json'),JSON.stringify({origin,keyFile:config.keyFile}));
 fs.writeFileSync(path.join(root,'shared/private-routes.json'),'["tasks","account","login"]');
 fs.writeFileSync(path.join(root,'public',key+'.txt'),key+'\n');
 return {root,cleanup:()=>fs.rmSync(root,{recursive:true,force:true})};
}

test('production ownership configuration matches the published file',()=>{
 const c=configuration(process.cwd());assert.equal(c.origin,origin);assert.equal(c.keyFile,'/'+c.key+'.txt');
});

test('only canonical public pages from the owned origin are eligible',()=>{
 assert.equal(canonical(origin+'/engine/',config),origin+'/engine/');
 for(const value of ['https://evil.test/','http://www.uslargestsalvagenetwork.com/','https://user@www.uslargestsalvagenetwork.com/',
  origin+'/tasks',origin+'/api/v1/shops/network',origin+'/%61pi/v1',origin+'/shop/checkout/',origin+'/shop/checkout/payment',
  origin+'/shop?q=engine',origin+'/shop#quote',origin+'/assets/site.js',origin+'/robots.txt'])
  assert.throws(()=>canonical(value,config),value);
});

test('sitemap traversal deduplicates pages and visits each child feed once',async()=>{
 const reads=[];const feeds=new Map([
  [origin+'/sitemap.xml',xml('sitemapindex',[origin+'/static.xml',origin+'/products.xml',origin+'/static.xml'])],
  [origin+'/static.xml',xml('urlset',[origin+'/',origin+'/engine/'])],
  [origin+'/products.xml',xml('urlset',[origin+'/shop',origin+'/engine/'])]
 ]);
 const found=await collect(config,async url=>{reads.push(url);return new Response(feeds.get(url));});
 assert.deepEqual(found.urls,[origin+'/',origin+'/engine/',origin+'/shop']);assert.equal(reads.length,3);
 await assert.rejects(()=>collect(config,async()=>new Response('<html>App fallback</html>')),/sitemap XML/);
 await assert.rejects(()=>collect(config,async()=>new Response(xml('sitemapindex',['https://evil.test/feed.xml']))),/noncanonical/);
});

test('ownership waits for deployment but stops immediately on access rejection',async()=>{
 let calls=0,waits=0;
 await verifyOwnership(config,async()=>++calls===1?new Response('not deployed',{status:404}):new Response(key+'\n'),{attempts:2,wait:async()=>waits++});
 assert.equal(waits,1);
 calls=0;
 await assert.rejects(()=>verifyOwnership(config,async()=>{calls++;return new Response('Forbidden',{status:403});},{attempts:5,wait:async()=>assert.fail('Do not retry forbidden requests')}),/HTTP 403/);
 assert.equal(calls,1);
});

test('preview discovers live canonical pages without verifying ownership or posting',async()=>{
 const f=fixture(),requests=[];
 try{
  const report=await run({root:f.root,fetchImpl:async(url,options)=>{requests.push(options.method||'GET');return new Response(xml('urlset',[origin+'/engine/']));}});
  assert.equal(report.status,'preview');assert.equal(report.url_count,1);assert.equal(report.ownership_verified,false);
  assert.deepEqual(requests,['GET']);assert.equal(report.received_urls,0);
 }finally{f.cleanup();}
});

test('verified submissions batch at 10000 and retain pending-validation semantics',async()=>{
 const f=fixture(),bodies=[];
 try{
  const urls=Array.from({length:10001},(_,i)=>origin+'/shop/part-'+i);
  const report=await run({root:f.root,submit:true,urls:[...urls,urls[0]],fetchImpl:async(url,options)=>{
   if(options.method==='POST'){bodies.push(JSON.parse(options.body));return new Response('',{status:bodies.length===1?200:202});}
   assert.equal(url,origin+config.keyFile);return new Response(key);
  }});
  assert.equal(report.status,'received_key_validation_pending');assert.equal(report.received_urls,10001);
  assert.deepEqual(bodies.map(body=>body.urlList.length),[1,10000]);assert.ok(bodies.every(body=>body.host===new URL(origin).host&&body.key===key));
  assert.ok(!JSON.stringify(report).includes(key));assert.match(report.note,/not guaranteed/);
 }finally{f.cleanup();}
});

test('verification failure prevents posts; API failure stops later batches and preserves receipts',async()=>{
 const f=fixture();
 try{
  let posts=0;
  const failed=await run({root:f.root,submit:true,urls:[origin+'/engine/'],fetchImpl:async()=>new Response('missing',{status:404})});
  assert.equal(failed.status,'failed');assert.equal(failed.received_urls,0);
  const urls=Array.from({length:20001},(_,i)=>origin+'/shop/part-'+i);
  const partial=await run({root:f.root,submit:true,urls,fetchImpl:async(_url,options)=>{
   if(options.method==='POST')return new Response('',{status:++posts===1?200:429});
   return new Response(key);
  }});
  assert.equal(partial.status,'failed');assert.equal(posts,2);assert.equal(partial.received_urls,1);
  assert.deepEqual(partial.batches.map(batch=>batch.http_status),[200,429]);
 }finally{f.cleanup();}
});

test('IndexNow validation rejection stops bulk requests and records a redacted provider reason',async()=>{
 const f=fixture();let posts=0;
 try{
  const report=await run({root:f.root,submit:true,urls:[origin+'/',origin+'/engine/'],fetchImpl:async(_url,options)=>{
   if(options.method==='POST'){posts++;return Response.json({message:'Unable to validate key '+key},{status:403});}
   return new Response(key);
  }});
  assert.equal(report.status,'failed');assert.equal(posts,1);assert.equal(report.batches[0].phase,'validation');
  assert.equal(report.batches[0].urls,1);assert.equal(report.received_urls,0);
  assert.match(report.error,/Unable to validate key/);assert.ok(!JSON.stringify(report).includes(key));
 }finally{f.cleanup();}
});

test('a failed read is retried once without repeating notifications',async()=>{
 const f=fixture();let reads=0;
 try{
  const report=await run({root:f.root,fetchImpl:async()=>{
   if(++reads===1)throw new TypeError('Transient connection failure');
   return new Response(xml('urlset',[origin+'/engine/']));
  }});
  assert.equal(reads,2);assert.equal(report.status,'preview');assert.equal(report.url_count,1);
 }finally{f.cleanup();}
});

test('a notification transport failure is not retried or reported as a receipt',async()=>{
 const f=fixture();let posts=0;
 try{
  const report=await run({root:f.root,submit:true,urls:[origin+'/engine/'],fetchImpl:async(_url,options)=>{
   if(options.method==='POST'){posts++;throw new TypeError('Connection interrupted');}
   return new Response(key);
  }});
  assert.equal(posts,1);assert.equal(report.stage,'validation');assert.equal(report.status,'failed');
  assert.equal(report.received_urls,0);assert.match(report.error,/receipt is unknown/);
 }finally{f.cleanup();}
});

test('pending provider verification is an explicit partial receipt and never triggers bulk requests',async()=>{
 const f=fixture();let posts=0;
 try{
  const report=await run({root:f.root,submit:true,urls:[origin+'/',origin+'/engine/'],fetchImpl:async(_url,options)=>{
   if(options.method==='POST'){posts++;return new Response('',{status:202});}
   return new Response(key);
  }});
  assert.equal(posts,1);assert.equal(report.status,'received_key_validation_pending');assert.equal(report.stage,'verification_pending');
  assert.equal(report.received_urls,1);assert.equal(report.remaining_urls,1);assert.equal(report.batches.length,1);
 }finally{f.cleanup();}
});
