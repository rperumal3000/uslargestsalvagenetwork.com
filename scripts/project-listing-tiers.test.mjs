import test from 'node:test';import assert from 'node:assert/strict';import{project}from'./project-listing-tiers.mjs';
const yards=[{id:'a',name:'A',tier:'free'},{id:'b',name:'B',tier:'free'}];
test('issued PO promotes only matched yard',()=>{const r=project(yards,[{eventId:'e1',yardId:'a',purchaseOrderId:'p1',status:'issued'}]);assert.equal(r.yards[0].tier,'participating');assert.equal(r.yards[1].tier,'free');});
test('draft PO does not promote',()=>{const r=project(yards,[{eventId:'e1',yardId:'a',purchaseOrderId:'p1',status:'draft'}]);assert.equal(r.yards[0].tier,'free');});
test('duplicate event id is idempotent',()=>{const r=project(yards,[{eventId:'e1',yardId:'a',purchaseOrderId:'p1',status:'issued'},{eventId:'e1',yardId:'b',purchaseOrderId:'p2',status:'issued'}]);assert.equal(r.yards[0].tier,'participating');assert.equal(r.yards[1].tier,'free');});
test('preferred overrides participating',()=>{const r=project(yards,[{eventId:'e1',yardId:'a',purchaseOrderId:'p1',status:'issued'}],[{yardId:'a'}]);assert.equal(r.yards[0].tier,'preferred');});
test('unmatched yard rejects projection',()=>{const r=project(yards,[{eventId:'e1',yardId:'z',purchaseOrderId:'p1',status:'issued'}]);assert.equal(r.errors.length,1);});
