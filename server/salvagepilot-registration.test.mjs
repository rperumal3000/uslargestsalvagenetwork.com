import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const output=resolve('node_modules/.cache/usln-signup-test/api.mjs');
await mkdir(resolve('node_modules/.cache/usln-signup-test'),{recursive:true});
await build({entryPoints:['functions/api/salvagepilot-registration.ts'],outfile:output,bundle:true,platform:'node',format:'esm'});
const {onRequestPost,onRequestGet}=await import(pathToFileURL(output).href);
const env={TURNSTILE_SECRET_KEY:'secret',USLN_PRIVATE_API_URL:'https://private.example.com',USLN_LISTING_INTAKE_KEY:'x'.repeat(40)};
const request=(body,headers={})=>new Request('https://usln.example.com/api/salvagepilot-registration',{method:'POST',headers:{'content-type':'application/json',origin:'https://usln.example.com','CF-Connecting-IP':'192.0.2.1',...headers},body:JSON.stringify(body)});
const payload={email:'Owner@Example.com',turnstileToken:'challenge'};

test('Verifies challenge and forwards only normalized email and HMAC source',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls++;
    if(calls===1)return Response.json({success:true,hostname:'usln.example.com'});
    assert.equal(url,'https://private.example.com/api/v1/internal/usln/subscription-email-signup');
    assert.deepEqual(JSON.parse(options.body),{email:'owner@example.com'});
    assert.match(options.headers['X-USLN-Source-Hash'],/^[a-f0-9]{64}$/);
    assert.equal(options.headers['X-USLN-Intake-Key'],env.USLN_LISTING_INTAKE_KEY);
    return Response.json({received:true},{status:202});
  });
  const result=await onRequestPost({request:request(payload),env});
  assert.equal(result.status,202);assert.deepEqual(await result.json(),{received:true});assert.equal(calls,2);
});
for(const [name,body,headers,status]of[
  ['invalid email',{email:'invalid'}, {},422],['company fields',{...payload,company_name:'Other'}, {},422],
  ['cross-origin',payload,{origin:'https://other.example.com'},403],['missing origin',payload,{origin:''},403],
  ['missing challenge',{email:'owner@example.com'}, {},403],['oversized',{email:'x'.repeat(9000)}, {},413],
])test(name,async()=>assert.equal((await onRequestPost({request:request(body,headers),env})).status,status));

test('Honeypot quietly accepts without backend delivery',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw Error('must not fetch');});
  assert.equal((await onRequestPost({request:request({...payload,websiteTrap:'spam'}),env})).status,202);
});

test('Challenge hostname, backend failures and rate limits fail closed',async t=>{
  for(const [challenge,status,expected]of[[{success:true,hostname:'attacker.example'},202,403],[{success:true,hostname:'usln.example.com'},503,502],[{success:true,hostname:'usln.example.com'},429,429]]){
    let calls=0;t.mock.method(globalThis,'fetch',async()=>++calls===1?Response.json(challenge):Response.json({received:false},{status}));
    assert.equal((await onRequestPost({request:request(payload),env})).status,expected);
    t.mock.restoreAll();
  }
});

test('Missing security configuration cannot enable public signup',async()=>{
  assert.equal((await onRequestPost({request:request(payload),env:{...env,TURNSTILE_SECRET_KEY:''}})).status,503);
});

test('Readiness checks authenticated relay without sending signup or challenge requests',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls++;
    assert.equal(url,'https://private.example.com/api/v1/internal/usln/subscription-signup-readiness');
    assert.equal(options.headers['X-USLN-Intake-Key'],env.USLN_LISTING_INTAKE_KEY);
    assert.equal(options.body,undefined);
    return Response.json({usln_backend_ready:true,trial_days:60,sender_ready:true,private_extra:'must not expose'});
  });
  const result=await onRequestGet({env:{...env,VITE_TURNSTILE_SITE_KEY:'public-site-key'}});
  assert.equal(result.status,200);
  const body=await result.json();assert.equal(body.configured,true);assert.equal(body.backendReady,true);
  assert.equal(JSON.stringify(body).includes('private_extra'),false);assert.equal(JSON.stringify(body).includes(env.USLN_LISTING_INTAKE_KEY),false);
  assert.equal(calls,1);
});

test('Readiness identifies missing configuration and rejects failed relay receipts',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({usln_backend_ready:true,trial_days:60,sender_ready:true}));
  const missing=await onRequestGet({env});
  assert.equal(missing.status,503);assert.equal((await missing.json()).turnstileSiteKeyConfigured,false);
  t.mock.restoreAll();
  t.mock.method(globalThis,'fetch',async()=>new Response('',{status:401}));
  const denied=await onRequestGet({env:{...env,VITE_TURNSTILE_SITE_KEY:'site'}});
  assert.equal(denied.status,503);assert.equal((await denied.json()).backendReady,false);
  const incomplete=await onRequestGet({env:{}});
  assert.equal(incomplete.status,503);assert.equal((await incomplete.json()).relayConfigured,false);
});

