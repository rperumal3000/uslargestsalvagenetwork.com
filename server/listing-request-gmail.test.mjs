import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const output=resolve('node_modules/.cache/usln-listing-test/handler.mjs');
await mkdir(resolve('node_modules/.cache/usln-listing-test'),{recursive:true});
await build({entryPoints:['functions/api/listing-request.ts'],outfile:output,bundle:true,platform:'node',format:'esm'});
const {onRequestPost}=await import(pathToFileURL(output).href);
const payload={businessName:'Example Yard',city:'Orlando',state:'FL',country:'US',contactName:'Alex',email:'alex@example.com',phone:'4075550100',relationship:'owner',consent:true};
const request=()=>new Request('https://www.uslargestsalvagenetwork.com/api/listing-request',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://www.uslargestsalvagenetwork.com'},body:JSON.stringify(payload)});

test('Listing request delegates email to backend and never uses an alternate mail provider',async t=>{
  const called=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    called.push(url);
    assert.equal(options.headers['X-USLN-Intake-Key'],'k'.repeat(40));
    assert.equal(JSON.parse(options.body).businessName,'Example Yard');
    return Response.json({received:true});
  });
  const response=await onRequestPost({request:request(),env:{USLN_PRIVATE_API_URL:'https://api.salvagepilot.com',USLN_LISTING_INTAKE_KEY:'k'.repeat(40),RESEND_API_KEY:'obsolete',USLN_LEAD_FROM:'obsolete@example.com'}});
  assert.equal(response.status,200);
  assert.deepEqual(called,['https://api.salvagepilot.com/api/v1/internal/usln/listing-intake']);
});

test('Obsolete provider credentials cannot enable intake without its durable Gmail backend',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('Must not send');});
  const response=await onRequestPost({request:request(),env:{RESEND_API_KEY:'obsolete',USLN_LEAD_FROM:'obsolete@example.com'}});
  assert.equal(response.status,503);
});

test('Listing intake requires a persistence receipt',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({received:false}));
  const response=await onRequestPost({request:request(),env:{USLN_PRIVATE_API_URL:'https://api.salvagepilot.com',USLN_LISTING_INTAKE_KEY:'k'.repeat(40)}});
  assert.equal(response.status,502);
});
