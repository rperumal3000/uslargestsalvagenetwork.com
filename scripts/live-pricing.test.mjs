import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const source=readFileSync(new URL('../functions/api/salvagepilot-pricing.ts',import.meta.url),'utf8');
const {code}=transformSync(source,{loader:'ts',format:'esm',target:'es2022'});
const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const offer={trial_days:60,promotional_monthly_price_per_user:'30.00',regular_monthly_price_per_user:'50.00'};
test('proxy uses backend pricing without exposing other fields',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({...offer,secret:'private'}));
 const r=await onRequestGet();assert.equal(r.status,200);assert.deepEqual(await r.json(),{currency:'USD',...offer,billing_basis:'unique_user_id'});
});
test('backend and network failures have no cached fallback price',async t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
 const r=await onRequestGet();assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');
});
test('malformed or negative offers are rejected',async t=>{
 for(const bad of [{...offer,trial_days:-1},{...offer,promotional_monthly_price_per_user:'NaN'},{...offer,promotional_monthly_price_per_user:'-1'},{...offer,regular_monthly_price_per_user:'10'}]){
  t.mock.method(globalThis,'fetch',async()=>Response.json(bad));
  assert.equal((await onRequestGet()).status,502);t.mock.restoreAll();
 }
});
