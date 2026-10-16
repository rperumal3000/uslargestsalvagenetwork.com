import test from 'node:test';
import assert from 'node:assert/strict';
import {signParticipationEvent,validateParticipationEvent} from './participation-verification.mjs';
const secret='long-secret-for-testing-only-do-not-deploy';
const timestamp='1792137600';
const body=Buffer.from(JSON.stringify({eventType:'purchase_order.supplier_participation',eventId:'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',yardId:'yard-1',purchaseOrderId:'po-1',status:'issued',privateCost:999}));
const now=Number(timestamp)*1000;
const signature=signParticipationEvent({body,timestamp,secret});
test('valid signed event strips private fields',()=>{
 const e=validateParticipationEvent({body,signature,timestamp,secret,now});
 assert.deepEqual(Object.keys(e).sort(),['eventId','purchaseOrderId','status','yardId'].sort());
});
test('reject tampered payload',()=>assert.throws(()=>validateParticipationEvent({body:Buffer.from(body.toString().replace('yard-1','yard-2')),signature,timestamp,secret,now}),/Signature/));
test('reject stale signed event',()=>assert.throws(()=>validateParticipationEvent({body,signature,timestamp,secret,now:now+301000}),/Expired/));
test('reject malformed signature',()=>assert.throws(()=>validateParticipationEvent({body,signature:'sha256=0',timestamp,secret,now}),/signature/));
test('reject unconfigured secret',()=>assert.throws(()=>validateParticipationEvent({body,signature,timestamp,secret:'',now}),/secret/));
