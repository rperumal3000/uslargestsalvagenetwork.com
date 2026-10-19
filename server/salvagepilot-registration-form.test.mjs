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

test('Signup asks for email only and sends no company, team or license fields',async t=>{
  let view;act(()=>{view=TestRenderer.create(React.createElement(SalvagePilotRegistrationForm));});
  const root=view.root;
  assert.equal(root.findAllByType('input').filter(node=>node.props.type==='email').length,1);
  assert.equal(root.findAllByType('input').filter(node=>node.props.type==='number').length,0);
  act(()=>root.findByProps({type:'email'}).props.onChange({target:{value:'owner@example.com'}}));
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'/api/salvagepilot-registration');
    assert.deepEqual(JSON.parse(options.body),{email:'owner@example.com',websiteTrap:'',turnstileToken:''});
    return Response.json({received:true},{status:202});
  });
  await act(async()=>{await root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.match(JSON.stringify(view.toJSON()),/Check your email/);
  assert.equal(root.findAllByType('form').length,1);
  assert.match(JSON.stringify(view.toJSON()),/Resend verification email/);
  assert.match(JSON.stringify(view.toJSON()),/mailto:support@uslargestsalvagenetwork.com/);
  await act(async()=>{await root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.match(JSON.stringify(view.toJSON()),/Check your email/);
  act(()=>view.unmount());
});

test('Failure preserves email and lets user retry',async t=>{
  let view;act(()=>{view=TestRenderer.create(React.createElement(SalvagePilotRegistrationForm));});
  act(()=>view.root.findByProps({type:'email'}).props.onChange({target:{value:'owner@example.com'}}));
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:'Email unavailable'},{status:502}));
  await act(async()=>{await view.root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.equal(view.root.findByProps({role:'alert'}).children.join(''),'Email unavailable');
  assert.equal(view.root.findByProps({type:'email'}).props.value,'owner@example.com');act(()=>view.unmount());
});
