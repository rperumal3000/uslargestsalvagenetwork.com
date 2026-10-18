import fs from 'node:fs';

const fields = new Set(['id','name','city','state','country','website','phone','sourceUrl','verified','tier','locationPending']);
export function overlayPreferred(yards, preferred) {
  return overlayClassified(yards, preferred, 'preferred');
}

export function overlayClassified(yards, preferred, tier) {
  if (!['preferred','participating'].includes(tier)) throw Error('Invalid listing tier');
  const byId = new Map(yards.map(yard => [yard.id, {...yard}]));
  const seen = new Set();
  for (const yard of preferred) {
    if (!yard || Object.keys(yard).some(key => !fields.has(key)) ||
        !/^[a-f0-9]{20}$/.test(yard.id) || seen.has(yard.id) ||
        !yard.name || (yard.locationPending === true
          ? (tier !== 'participating' || yard.city !== '' || yard.state !== '')
          : (!yard.city || !/^[A-Z]{2}$/.test(yard.state))) ||
        !['US','CA'].includes(yard.country) || yard.tier !== tier || yard.verified !== false) {
      throw Error('Invalid or duplicate preferred business listing');
    }
    if (yard.website && !/^https?:\/\//i.test(yard.website)) throw Error('Invalid preferred website');
    seen.add(yard.id);
    byId.set(yard.id, {...byId.get(yard.id), ...yard, tier});
  }
  return [...byId.values()].sort((a,b) => a.name.localeCompare(b.name));
}

export function applyPreferredFile(directoryPath='src/data/yards.generated.json', sourcePath='data/preferred-yards.json', participatingPath='data/participating-yards.json') {
  const preferred = JSON.parse(fs.readFileSync(sourcePath,'utf8'));
  const participating = JSON.parse(fs.readFileSync(participatingPath,'utf8'));
  const result = overlayPreferred(overlayClassified(JSON.parse(fs.readFileSync(directoryPath,'utf8')),participating,'participating'),preferred);
  fs.writeFileSync(directoryPath,JSON.stringify(result,null,2)+'\n');
  console.log(`Applied ${participating.length} participating and ${preferred.length} preferred yards; ${result.length} total directory locations`);
}
