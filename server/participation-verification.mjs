import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_SECONDS = 300;
const allowed = new Set(['purchase_order.supplier_participation']);
const equal = (a,b) => {
  const aa=Buffer.from(a,'utf8'),bb=Buffer.from(b,'utf8');
  return aa.length===bb.length && timingSafeEqual(aa,bb);
};

/**
 * Pure private webhook validation. This module does NOT accept public HTTP requests
 * or persist anything: production handler must atomically insert eventId UNIQUE
 * and resolve an approved supplier-to-yard mapping on a protected backend.
 */
export function validateParticipationEvent({body, signature, timestamp, secret, now=Date.now()}) {
  if(!secret || Buffer.byteLength(secret)<32) throw new Error('Integration secret is not configured securely');
  if(!Buffer.isBuffer(body) || body.length===0 || body.length>16384) throw new Error('Invalid payload size');
  if(!/^\d{10}$/.test(String(timestamp))) throw new Error('Invalid signed timestamp');
  const age=Math.abs(Math.floor(now/1000)-Number(timestamp));
  if(age>MAX_AGE_SECONDS) throw new Error('Expired signed request');
  if(typeof signature!=='string'||!/^sha256=[0-9a-f]{64}$/.test(signature)) throw new Error('Missing or invalid signature');
  const expected='sha256='+createHmac('sha256',secret).update(String(timestamp)+'.').update(body).digest('hex');
  if(!equal(signature,expected)) throw new Error('Signature verification failed');
  let event;
  try{event=JSON.parse(body.toString('utf8'))}catch{throw new Error('Invalid JSON')}
  if(!event || !allowed.has(event.eventType) ||
    !/^[0-9a-f-]{36}$/i.test(event.eventId??'') ||
    typeof event.yardId!=='string'||!event.yardId.trim() ||
    typeof event.purchaseOrderId!=='string'||!event.purchaseOrderId.trim() ||
    event.status!=='issued') throw new Error('Invalid event schema');
  // Never reflect other/private fields into public projection.
  return {eventId:event.eventId,yardId:event.yardId,purchaseOrderId:event.purchaseOrderId,status:'issued'};
}

export function signParticipationEvent({body,timestamp,secret}){
  return 'sha256='+createHmac('sha256',secret).update(String(timestamp)+'.').update(body).digest('hex');
}
