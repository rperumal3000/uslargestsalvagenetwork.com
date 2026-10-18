import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
import {build} from 'esbuild';
import fs from 'node:fs';
const dir=resolve('node_modules/.cache/quote-form-test');
await mkdir(dir,{recursive:true});
await build({entryPoints:['src/QuoteLeadForm.tsx','shared/lead-form.ts','functions/api/quote.ts'],outdir:dir,bundle:true,platform:'node',format:'esm',packages:'external',define:{'import.meta.env':'{}'}});
const {QuoteLeadForm}=await import(pathToFileURL(dir+'/src/QuoteLeadForm.js').href);
const {contactError,validAvailability,randomAvailabilityEstimate}=await import(pathToFileURL(dir+'/shared/lead-form.js').href);
const {onRequestPost}=await import(pathToFileURL(dir+'/functions/api/quote.js').href);

test('ZIP, phone and VIN validation and real inventory freshness',()=>{
  assert.equal(contactError({zip:'34771',phone:'321-465-7213'}),'');
  assert.match(contactError({zip:'abcde'}),/ZIP/);
  assert.match(contactError({zip:'34771',phone:'321-465-7213',vin:'IIIIIIIIIIIIIIIII'}),/VIN/);
  assert.equal(validAvailability({units:0,locations:0,confirmedAt:new Date().toISOString()}),true);
  assert.equal(validAvailability({units:3,locations:4,confirmedAt:new Date().toISOString()}),false);
  assert.equal(validAvailability({units:3,locations:2,confirmedAt:new Date(Date.now()-3600000).toISOString()}),false);
});

test('canonical form completes two steps, saves valid ZIP, attribution and confirms receipt',async t=>{
  let fail=true;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(url==='/api/vehicle-catalog')return Response.json({vehicles:[{make:'Ford',models:['Ford F-150']}]});
    assert.equal(url,'/api/quote');const data=JSON.parse(options.body);
    assert.equal(data.zip,'34771');assert.equal(data.attribution.utm_source,'test');assert.equal(data.partType,'Power Steering Pump');
    assert.equal(data.model,'F-150');if(fail)return Response.json({error:'Unavailable'},{status:502});return Response.json({received:true,leadId:'lead-test'});
  });
  globalThis.window={location:{search:'?utm_source=test',pathname:'/'}};
  globalThis.document={referrer:''};
  let view;await act(async()=>{view=TestRenderer.create(React.createElement(QuoteLeadForm));});
  const set=(name,value)=>act(()=>view.root.findByProps({name}).props.onChange({target:{value}}));
  set('partType','Power Steering Pump');set('make','Ford');set('model','F-150');set('year','2020');
  act(()=>view.root.findAllByType('button').find(n=>n.children.includes('Continue')).props.onClick());
  assert.match(JSON.stringify(view.toJSON()),/matching.*available/);
  assert.doesNotMatch(JSON.stringify(view.toJSON()),/Illustrative estimate|units estimated/);

  for(const [key,value] of Object.entries({firstName:'Test',lastName:'Customer',phone:'321-465-7213',email:'test@example.com',zip:'34771'}))set(key,value);
  await act(async()=>{await view.root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.equal(view.root.findByProps({role:'alert'}).props.className,'lead-status lead-error');
  assert.match(view.root.findByProps({role:'alert'}).children.join(''),/Your request could not be saved/);
  fail=false;
  await act(async()=>{await view.root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.match(JSON.stringify(view.toJSON()),/Request received/);
  assert.deepEqual(window.dataLayer,[{event:'salvagepilot_lead_submitted',lead_id:'lead-test'}]);
  act(()=>view.unmount());delete globalThis.window;delete globalThis.document;
});

test('quote proxy forwards attribution allowlist and rejects invalid contact data',async t=>{
  const payload={partType:'Engine',make:'Ford',model:'F-150',year:'2020',firstName:'Test',lastName:'Customer',phone:'321-465-7213',email:'test@example.com',zip:'34771',attribution:{utm_source:'search',injected:'private'}};
  const request=body=>new Request('https://www.uslargestsalvagenetwork.com/api/quote',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://www.uslargestsalvagenetwork.com'},body:JSON.stringify(body)});
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const data=JSON.parse(options.body);assert.equal(data.utm_source,'search');assert.equal(data.business_data.utm_source,'search');assert.equal(data.injected,undefined);
    return Response.json({success:true,lead_id:'saved'});
  });
  const env={USLN_LISTING_INTAKE_KEY:'x'.repeat(32)};
  assert.equal((await onRequestPost({request:request({...payload,zip:'xxxxx'}),env})).status,400);
  const response=await onRequestPost({request:request(payload),env});
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{received:true,leadId:'saved',emailStatus:'unknown'});
});

 test('BigSky display ranges stay 1–12 units and 1–5 locations',()=>{
  assert.deepEqual(randomAvailabilityEstimate(()=>0),{units:1,locations:1});
  assert.deepEqual(randomAvailabilityEstimate(()=>0.9999),{units:12,locations:5});
 });
test('four workbook catalogs produce unique customer-safe part choices',()=>{
  const parts=JSON.parse(fs.readFileSync('data/sold-parts.json','utf8'));
  const provenance=JSON.parse(fs.readFileSync('data/sold-parts-provenance.json','utf8'));
  assert.equal(provenance.workbooks.length,4);
  assert.equal(provenance.unmatched_cells.length,0);
  assert.equal(parts.length,67);assert.equal(new Set(parts).size,parts.length);
  for(const part of ['Engine','Transmission','Speedometer / Instrument Cluster','Body Control Module (BCM)','Clock Spring','Distributor','Fuel Injector','Power Steering Pump'])assert.ok(parts.includes(part),part);
  assert.equal(parts.at(-1),'Other');
  assert.ok(parts.every(part=>!/@|\d{10}|\bVIN\b/i.test(part)));
});
