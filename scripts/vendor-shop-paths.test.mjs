import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
const source=await readFile(new URL('../functions/_middleware.ts',import.meta.url),'utf8');
const compiled=await transform(source,{loader:'ts',format:'esm'});
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(compiled.code).toString('base64'));
test('vendor path serves app with path retained in browser and routes API separately',async()=>{
 const prior=globalThis.fetch,calls=[];
 globalThis.fetch=async(input,options)=>{if(options?.redirect==='error')throw new TypeError('Workers does not implement redirect error mode');calls.push([String(input),options]);return String(input).includes('resolve-address')?Response.json({slug:'team-shop'}):new Response('<html>shop app</html>',{headers:{'content-type':'text/html'}})};
 try{
 const r=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/bigskysalvage/sales1'),next:async()=>new Response('directory')});
 assert.equal(await r.text(),'<html>shop app</html>');
 assert.equal(new URL(calls[0][0]).searchParams.get('base_domain'),'www.uslargestsalvagenetwork.com');
 assert.equal(calls[1][0],'https://app.salvagepilot.com/');
 calls.length=0;
 await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/api/v1/shops/shop/sessions',{method:'POST',body:'{}',headers:{'content-type':'application/json','user-agent':'Buyer browser','cf-connecting-ip':'8.8.8.8'}}),next:async()=>new Response('wrong')});
 assert.equal(calls[0][0],'https://salvagepilot-api.onrender.com/api/v1/shops/shop/sessions');
 assert.equal(calls[0][1].headers.get('user-agent'),'Buyer browser');
 assert.equal(calls[0][1].headers.get('cf-connecting-ip'),'8.8.8.8');
 }finally{globalThis.fetch=prior}
});
test('unknown two-part paths retain directory and reserved paths are not resolved',async()=>{
 const prior=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>{count++;return new Response('missing',{status:404})};
 try{
 const r=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/unknown/sales1'),next:async()=>new Response('directory')});
 assert.equal(await r.text(),'directory');assert.equal(count,1);
 count=0;
 await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/directory/florida'),next:async()=>new Response('directory')});
 assert.equal(count,0);
 }finally{globalThis.fetch=prior}
});
