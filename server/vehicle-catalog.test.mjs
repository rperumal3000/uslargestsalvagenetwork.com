import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const dir=resolve('node_modules/.cache/vehicle-catalog-test');
await mkdir(dir,{recursive:true});
await build({entryPoints:['functions/api/vehicle-catalog.ts'],outdir:dir,bundle:true,platform:'node',format:'esm'});
const {onRequestGet}=await import(pathToFileURL(dir+'/vehicle-catalog.js').href);
const context={request:new Request('https://www.uslargestsalvagenetwork.com/api/vehicle-catalog')};

test('vehicle-only source returns compact validated choices without unused catalog fields',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  assert.match(url,/\/lead-form\/vehicles$/);
  return Response.json({vehicles:[{make:'Honda',models:['Civic','Accord']}],parts:['private product'],price_profiles:[{price:900}],catalog_version:'2026-11-13'});
 });
 const response=await onRequestGet(context),data=await response.json();
 assert.equal(response.status,200);assert.equal(data.vehicles[0].make,'Honda');
 assert.deepEqual(data.vehicles[0].models,['Civic','Accord']);
 assert.equal(data.parts,undefined);assert.equal(data.price_profiles,undefined);
 assert.match(response.headers.get('cache-control'),/max-age=900/);
});
test('legacy bootstrap larger than former cap is reduced to vehicle data during API rollout',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async url=>{
  calls.push(url);
  return calls.length===1?new Response('',{status:404}):Response.json({vehicles:[{make:'Ford',models:['F-150']}],parts:['x'.repeat(2_750_000)]});
 });
 const response=await onRequestGet(context),body=await response.text();
 assert.equal(response.status,200);assert.equal(calls.length,2);
 assert.ok(body.length<200);assert.match(body,/F-150/);
});
test('invalid or unavailable catalogs are not cached',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({vehicles:[]}));
 const response=await onRequestGet(context);
 assert.equal(response.status,502);assert.equal(response.headers.get('cache-control'),'no-store');
});
