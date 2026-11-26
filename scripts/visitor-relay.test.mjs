import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {sanitizeBatch,safeTarget,onRequestPost} from '../shared/visitor-relay.mjs';

const origin='https://www.uslargestsalvagenetwork.com';
const batch=()=>({visitor_id:randomUUID(),session_id:randomUUID(),landing_page:'/shop?q=private',
 referrer:'https://www.google.com/search?q=private',attribution:{utm_source:'google',gclid:'click-id'},
 landing_filters:{part:'Engine',q:'customer@example.test'},events:[{
 event_id:randomUUID(),page_id:randomUUID(),sequence:1,occurred_at:new Date().toISOString(),
 kind:'click',page_path:'/shop?email=private',element_label:'Call +13215550123',
 target_url:'tel:+13215550123',field_name:'contactEmail',choice:'customer@example.test',search_term:'private',has_value:true}]});

test('relay keeps behaviour and attribution while removing contact values and URL queries',()=>{
 const data=sanitizeBatch(batch(),origin);
 assert.equal(data.landing_page,'/shop');assert.equal(data.referrer_host,'www.google.com');
 assert.equal(data.attribution.gclid,'click-id');assert.equal(data.landing_filters.part,'Engine');
 assert.equal(data.events[0].target_url,'tel:');assert.equal(data.events[0].choice,'');
 assert.equal(data.events[0].search_term,'');assert.equal(data.events[0].has_value,true);
 assert.equal(data.events[0].page_path,'/shop');
 assert.ok(!JSON.stringify(data).includes('customer@example.test'));
 assert.ok(!JSON.stringify(data).includes('13215550123'));
});
test('relay rejects malformed identities, events, paths and oversized batches',()=>{
 for(const change of [b=>b.visitor_id='invalid',b=>b.events[0].kind='login',
  b=>b.events[0].page_path='//other.test/private',b=>b.events[0].sequence=-1,
  b=>b.events[0].occurred_at='bad',b=>b.events=Array(21).fill(b.events[0])]){
  const value=batch();change(value);assert.throws(()=>sanitizeBatch(value,origin));
 }
});
test('targets remove contact destinations, credentials, fragments and query data',()=>{
 assert.equal(safeTarget('mailto:private@example.test'),'mailto:');
 assert.equal(safeTarget('https://yard.test/parts?q=private#fragment'),'https://yard.test/parts');
 assert.equal(safeTarget('https://user:password@yard.test/parts'),'');
 assert.equal(safeTarget('javascript:alert(1)'),'');
});
const request=(body,headers={})=>new Request(origin+'/api/visitor-activity',{
 method:'POST',headers:{'content-type':'application/json',origin,...headers},body:JSON.stringify(body)});
test('untrusted origin and missing server configuration never reach storage',async()=>{
 assert.equal((await onRequestPost({request:request(batch(),{origin:'https://other.test'}),env:{}})).status,403);
 assert.equal((await onRequestPost({request:request(batch()),env:{}})).status,503);
});
test('relay sends the server key and visitor context only to the fixed backend',async()=>{
 let forwarded;
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{forwarded={url,...options};return new Response('{}');};
 try{
  const response=await onRequestPost({request:request(batch(),{'cf-connecting-ip':'8.8.8.8','x-client-timezone':'America/New_York'}),env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}});
  assert.equal(response.status,200);
  assert.equal(forwarded.url,'https://salvagepilot-api.onrender.com/api/v1/internal/site-activity');
  assert.equal(forwarded.headers['x-site-activity-key'],'s'.repeat(40));
  assert.equal(forwarded.headers['x-forwarded-for'],'8.8.8.8');
  assert.equal(forwarded.headers['x-client-timezone'],'America/New_York');
  assert.ok(!await response.text().then(t=>t.includes('s'.repeat(40))));
 }finally{globalThis.fetch=original;}
});
test('upstream failure is retryable and does not acknowledge the batch',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>new Response('',{status:500});
 try{assert.equal((await onRequestPost({request:request(batch()),env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}})).status,503);}
 finally{globalThis.fetch=original;}
});

test('upstream rate limit preserves retry delay without exposing server details',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response('private upstream detail',{status:429,headers:{'retry-after':'45'}});
 try{
  const response=await onRequestPost({request:request(batch()),env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}});
  assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),'45');
  assert.ok(!await response.text().then(value=>value.includes('private upstream detail')));
 }finally{globalThis.fetch=original;}
});
test('invalid retry header receives a bounded safe fallback',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response('',{status:429,headers:{'retry-after':'not-a-number'}});
 try{
  const response=await onRequestPost({request:request(batch()),env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}});
  assert.equal(response.headers.get('retry-after'),'60');
 }finally{globalThis.fetch=original;}
});
test('declared or multibyte oversize bodies never reach the backend',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('Must not forward');};
 try{
  for(const requestValue of [request(batch(),{'content-length':'64001'}),
   new Request(origin+'/api/visitor-activity',{method:'POST',headers:{'content-type':'application/json',origin},body:'{"value":"'+'🚘'.repeat(17000)+'"}'})]){
   const response=await onRequestPost({request:requestValue,env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}});
   assert.equal(response.status,413);
  }
  assert.equal(calls,0);
 }finally{globalThis.fetch=original;}
});
test('chunked request is cancelled when streamed bytes exceed the cap',async()=>{
 let cancelled=false;
 const body=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(32000));controller.enqueue(new Uint8Array(32001));},cancel(){cancelled=true;}});
 const input=new Request(origin+'/api/visitor-activity',{method:'POST',headers:{'content-type':'application/json',origin},body,duplex:'half'});
 const response=await onRequestPost({request:input,env:{USLN_LISTING_INTAKE_KEY:'s'.repeat(40)}});
 assert.equal(response.status,413);assert.equal(cancelled,true);
});
