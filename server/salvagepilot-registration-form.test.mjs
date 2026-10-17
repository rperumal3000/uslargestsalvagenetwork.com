import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
import {build} from 'esbuild';

const output=resolve('node_modules/.cache/usln-form-test/form.mjs');
await mkdir(resolve('node_modules/.cache/usln-form-test'),{recursive:true});
await build({entryPoints:['src/SalvagePilotRegistrationForm.tsx'],outfile:output,bundle:true,platform:'node',format:'esm',packages:'external',define:{'import.meta.env':'{}'}});
const {SalvagePilotRegistrationForm}=await import(pathToFileURL(output).href);
function fill(root){
  for(const [field,value]of Object.entries({businessName:'Big Sky Salvage LLC',contactName:'Business Owner',city:'Orlando',state:'FL',email:'owner@example.com',phone:'4076101998'})){
    const input=root.findAllByType('input').find(node=>node.props.id?.endsWith('-'+field));
    act(()=>input.props.onChange({target:{value}}));
  }
  act(()=>root.findByProps({type:'checkbox'}).props.onChange({target:{checked:true}}));
  for (let index=1;index<3;index++) act(()=>root.findAllByType('button').find(node=>node.children.includes('+ Add sales team')).props.onClick());
}

test('Big Sky can submit three teams; receipt keeps their subscriptions separate',async t=>{
  let view;
  act(()=>{view=TestRenderer.create(React.createElement(SalvagePilotRegistrationForm));});
  const root=view.root;fill(root);
  const names=root.findAllByType('input').filter(node=>node.props.id?.endsWith('-name'));
  assert.equal(names.length,3);
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'/api/salvagepilot-registration');
    const value=JSON.parse(options.body);
    assert.equal(value.businessName,'Big Sky Salvage LLC');assert.equal(value.teams.length,3);
    assert.deepEqual(value.teams.map(team=>team.name),['Sales 1','Sales 2','Sales 3']);
    assert.ok(value.teams.every(team=>team.email==='owner@example.com'&&team.users===1));
    return Response.json({received:true,registrationId:'review-123',subscriptionCount:3,subscriptionsActive:false,paymentCollected:false,totalUsers:3,estimatedMonthly:90,trialMonths:2,teams:value.teams.map(team=>({...team,estimatedMonthly:30}))},{status:202});
  });
  await act(async()=>{await root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.equal(root.findAllByType('li').length,3);
  assert.match(JSON.stringify(view.toJSON()),/No subscription is active/);
  act(()=>view.unmount());
});

test('Failed save retains company and all teams for correction or retry',async t=>{
  let view;act(()=>{view=TestRenderer.create(React.createElement(SalvagePilotRegistrationForm));});
  const root=view.root;fill(root);
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:'Queue unavailable'},{status:502}));
  await act(async()=>{await root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.equal(root.findByProps({role:'alert'}).children.join(''),'Queue unavailable');
  assert.equal(root.findAllByType('input').find(node=>node.props.id?.endsWith('-businessName')).props.value,'Big Sky Salvage LLC');
  assert.equal(root.findAllByType('input').filter(node=>node.props.id?.endsWith('-name')).length,3);
  act(()=>view.unmount());
});
