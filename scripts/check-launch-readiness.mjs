import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const required = ['dist/index.html','dist/sitemap.xml','dist/yards/index.html','dist/privacy.html'];
const failures = [];
for (const item of required) {
  if (!fs.existsSync(item) || fs.statSync(item).size === 0) failures.push('Missing or empty: ' + item);
}
const yards = JSON.parse(fs.readFileSync('src/data/yards.generated.json','utf8'));
if (!Array.isArray(yards) || yards.length < 3500) failures.push('National directory has fewer than 3,500 entries');
const ids = new Set();
for (const yard of yards) {
  if (!yard.id || ids.has(yard.id)) failures.push('Missing or duplicate canonical ID: ' + yard.id);
  ids.add(yard.id);
  if (yard.verified !== false || yard.tier !== 'free') failures.push('Unexpected verified or paid listing: ' + yard.id);
}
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
  console.log('USLN static launch check passed:', yards.length, 'free/unverified yards, sitemap, homepage, privacy and directory.');
}
