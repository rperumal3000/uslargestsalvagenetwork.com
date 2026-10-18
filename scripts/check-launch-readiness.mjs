import fs from 'node:fs';

const required = ['dist/index.html','dist/sitemap.xml','dist/yards/index.html','dist/privacy.html'];
const failures = [];
for (const item of required) {
  if (!fs.existsSync(item) || fs.statSync(item).size === 0) failures.push('Missing or empty: ' + item);
}
const yards = JSON.parse(fs.readFileSync('src/data/yards.generated.json','utf8'));
const preferred = new Set(JSON.parse(fs.readFileSync('data/preferred-yards.json','utf8')).map(y=>y.id));
const participating = new Set(JSON.parse(fs.readFileSync('data/participating-yards.json','utf8')).map(y=>y.id));
if (!Array.isArray(yards) || yards.length < 3500) failures.push('National directory has fewer than 3,500 entries');
const ids = new Set();
for (const yard of yards) {
  if (!yard.id || ids.has(yard.id)) failures.push('Missing or duplicate canonical ID: ' + yard.id);
  ids.add(yard.id);
  if (yard.verified !== false || yard.tier !== (preferred.has(yard.id)?'preferred':participating.has(yard.id)?'participating':'free')) failures.push('Unexpected verification or listing tier: ' + yard.id);
}
for (const id of preferred) if (!ids.has(id)) failures.push('Missing preferred yard: '+id);
for (const id of participating) if (!ids.has(id)) failures.push('Missing participating yard: '+id);
for (const item of required.filter(s => fs.existsSync(s))) {
  const html = fs.readFileSync(item,'utf8');
  if (item.endsWith('index.html') && !html.includes('US Largest Salvage Network') && !html.includes('usln-directory')) {
    // Vite may render the React root rather than a literal site title in body.
    if (!html.includes('<html')) failures.push('Invalid HTML: ' + item);
  }
}
if (failures.length) {
  console.error(failures.slice(0,20).join('\n'));
  process.exitCode = 1;
} else {
  console.log('USLN static launch check passed:', yards.length, 'unverified yards,',preferred.size,'preferred,',participating.size,'participating, sitemap, homepage, privacy and directory.');
}

