import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
const dir=resolve('node_modules/.cache/seo-form-test');fs.mkdirSync(dir,{recursive:true});
await build({entryPoints:['src/QuoteLeadForm.tsx'],outfile:dir+'/form.mjs',bundle:true,platform:'node',format:'esm',packages:'external',define:{'import.meta.env':'{}'}});
const {QuoteLeadForm}=await import(pathToFileURL(dir+'/form.mjs').href);

test('SEO form retains model context, attribution and receipt and never invents stock',async t=>{
 let submitted;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url==='/parts-vehicle-catalog.json')return Response.json({vehicles:[{make:'Acura',models:['MDX']}]});
  assert.equal(url,'/api/quote');submitted=JSON.parse(options.body);
  return Response.json({received:true,leadId:'seo-saved',emailStatus:'queued'});
 });
 globalThis.window={location:{search:'?utm_source=seo-test',pathname:'/used-auto-parts/acura/mdx/'}};
 globalThis.document={referrer:'https://example.test/'};
 let view;
 await act(async()=>{view=TestRenderer.create(React.createElement(QuoteLeadForm,{
  catalogUrl:'/parts-vehicle-catalog.json',parts:['Engine Assembly'],initialValues:{make:'Acura',model:'MDX'},allowEstimatedAvailability:false}));});
 const set=(name,value)=>act(()=>view.root.findByProps({name}).props.onChange({target:{value}}));
 assert.equal(view.root.findByProps({name:'make'}).props.value,'Acura');
 assert.equal(view.root.findByProps({name:'model'}).props.value,'MDX');
 set('partType','Engine Assembly');set('year','2020');
 act(()=>view.root.findAllByType('button').find(b=>b.children.includes('Continue')).props.onClick());
 assert.match(JSON.stringify(view.toJSON()),/Availability confirmation required/);
 assert.doesNotMatch(JSON.stringify(view.toJSON()),/matching units available|network locations/);
 for(const [key,value] of Object.entries({firstName:'SEO',lastName:'Test',phone:'4076106459',email:'test@example.test',zip:'32801'}))set(key,value);
 await act(async()=>{await view.root.findByType('form').props.onSubmit({preventDefault(){}});});
 assert.equal(submitted.make,'Acura');assert.equal(submitted.model,'MDX');
 assert.equal(submitted.attribution.utm_source,'seo-test');
 assert.equal(submitted.landingPage,'/used-auto-parts/acura/mdx/?utm_source=seo-test');
 assert.match(JSON.stringify(view.toJSON()),/Request received/);
 act(()=>view.unmount());delete globalThis.window;delete globalThis.document;
});
