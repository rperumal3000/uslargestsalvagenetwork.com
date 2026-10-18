import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const dir=resolve('node_modules/.cache/directory-test');
await mkdir(dir,{recursive:true});
await build({entryPoints:['functions/api/directory.ts','shared/communication-hub.ts'],outdir:dir,bundle:true,platform:'node',format:'esm'});
const {onRequestGet}=await import(pathToFileURL(dir+'/functions/api/directory.js').href);
const {quoteReceiptMessage}=await import(pathToFileURL(dir+'/shared/communication-hub.js').href);
test('directory proxy reads database projection and fails clearly when unavailable',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{assert.equal(url,'https://api.salvagepilot.com/api/v1/public/usln/directory');return Response.json({yards:[],businesses:[],source:'database'});});
  const response=await onRequestGet();assert.equal(response.status,200);assert.equal((await response.json()).source,'database');
  globalThis.fetch=async()=>new Response('',{status:503});
  assert.equal((await onRequestGet()).status,503);
});
test('saved lead receipt does not ask customers to repeat a request after email failure',()=>{
  assert.match(quoteReceiptMessage('failed'),/request is saved/);
  assert.match(quoteReceiptMessage('failed'),/do not submit it again/);
});
test('new section-04 source excludes already listed businesses and volatile ratings',()=>{
  const additions=JSON.parse(fs.readFileSync('data/additional-resellers.json','utf8'));
  assert.equal(additions.length,16);assert.equal(new Set(additions.map(x=>x.name)).size,16);
  assert.ok(!additions.some(x=>['Car-Part.com','ACE Used Auto Parts','ABC Used Auto Parts UAPFL'].includes(x.name)));
  assert.ok(additions.every(x=>!('rating' in x)&&!('hours' in x)&&x.category==='reseller'));
});
