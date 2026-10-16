// Project trusted purchase-order participation events into public yard classifications.
// This is an offline projection only; production webhook verification and dispatch live in PilotCore.
import fs from 'node:fs';
import crypto from 'node:crypto';

const norm = s => String(s??'').trim().toLowerCase();
export function project(yards, events, preferred = []) {
  const byId = new Map(yards.map(y=>[y.id,{...y,tier:'free'}]));
  const eligible = new Set(preferred.map(v=>String(v.yardId)));
  const seen = new Set();
  const errors = [];
  for (const event of events) {
    if (!event || !event.eventId || !event.yardId || !event.purchaseOrderId) { errors.push('Missing event identity'); continue; }
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);
    if (!['issued','emailed','ordered'].includes(norm(event.status))) continue;
    const yard = byId.get(String(event.yardId));
    if (!yard) { errors.push('Unknown yard for event '+event.eventId); continue; }
    if (yard.tier==='free') yard.tier='participating';
  }
  for (const yardId of eligible) {
    const yard=byId.get(yardId);
    if (yard) yard.tier='preferred';
    else errors.push('Unknown preferred yard '+yardId);
  }
  return {yards:[...byId.values()],errors,processedEventIds:[...seen]};
}
if (process.argv[1] && import.meta.url === new URL('file://'+process.argv[1]).href) {
 const [yardsPath,eventsPath,preferredPath,outPath]=process.argv.slice(2);
 if(!yardsPath||!eventsPath||!preferredPath||!outPath) { console.error('Usage: node scripts/project-listing-tiers.mjs approved-yards.json verified-po-events.json preferred-contracts.json output.json'); process.exit(2); }
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const {yards,errors}=project(read(yardsPath),read(eventsPath),read(preferredPath));
 if(errors.length){console.error(JSON.stringify(errors));process.exit(1);}
 fs.writeFileSync(outPath,JSON.stringify(yards,null,2)+'\n');
 console.log('Projected '+yards.length+' yard listings');
}
