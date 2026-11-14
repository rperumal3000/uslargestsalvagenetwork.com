import fs from 'node:fs';
import path from 'node:path';
import {generateCustomerPages} from './customer-pages.mjs';
import {generatePartsPages} from './parts-pages.mjs';
import {generateCityPages} from './city-pages.mjs';
import {generateStaticSitemaps} from './static-sitemaps.mjs';

const site = 'https://www.uslargestsalvagenetwork.com';
const input = JSON.parse(fs.readFileSync('src/data/yards.generated.json','utf8'));
if (process.env.USLN_BUILD_API_BASE) {
  const base = process.env.USLN_BUILD_API_BASE.replace(/\/$/, '');
  const parsed = new URL(base);
  if (parsed.protocol !== 'https:') throw Error('USLN_BUILD_API_BASE must use HTTPS');
  const response = await fetch(base + '/api/v1/public/usln/listing-tiers', { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error('Public tier projection unavailable during SEO build: ' + response.status);
  const projected = await response.json();
  if (!Array.isArray(projected.yards)) throw Error('Invalid tier projection');
  const tiers = new Map(projected.yards.filter(y => y && typeof y.id === 'string' && ['free','participating','preferred'].includes(y.tier)).map(y => [y.id,y.tier]));
  const declined = new Set(projected.yards.filter(y => y && y.approved === false).map(y => y.id));
  for (let i = input.length - 1; i >= 0; i--) {
    if (declined.has(input[i].id)) input.splice(i, 1);
    else if (tiers.has(input[i].id)) input[i].tier = tiers.get(input[i].id);
  }
  console.log('Applied live USLN tier projection for', tiers.size, 'canonical yard IDs');
}
const dist = 'dist';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const slug = value => String(value).trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const quote = '<section id="quote"><h2>Get a free used parts quote</h2><form action="/" method="get"><label>Part needed <input name="part" required></label> <label>Year <input name="year" required></label> <label>Make <input name="make" required></label> <label>Model <input name="model" required></label> <button type="submit">Continue to quote form</button></form><p>Next, provide your contact details securely on our quote form.</p></section>';
const entries = [site+'/'];
const known = new Set();
function publish(url, title, description, body) {
  if (known.has(url)) throw Error('Duplicate public SEO path: '+url);
  known.add(url);
  const dir = path.join(dist, url.slice(1));
  fs.mkdirSync(dir,{recursive:true});
  const canonical = site + url;
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+esc(canonical)+'"></head><body><header><a href="/">US Largest Salvage Network</a> | <a href="/yards/">Browse yards</a></header><main><h1>'+esc(title)+'</h1>'+body+quote+'</main><footer>USLN national salvage yard directory</footer></body></html>';
  fs.writeFileSync(path.join(dir,'index.html'),html);
  entries.push(canonical);
}
const approved = input.filter(y=>y.id&&y.name&&y.city&&y.state&&['US','CA'].includes(y.country)&&['free','participating','preferred'].includes(y.tier));
const locations = new Map();
for(const y of approved) {
 const s=slug(y.state),c=slug(y.city);
 const stateKey = y.country.toLowerCase()+'/'+s;
 const cityKey = stateKey+'/'+c;
 if(!locations.has(stateKey)) locations.set(stateKey,new Map());
 const cities=locations.get(stateKey);
 if(!cities.has(cityKey)) cities.set(cityKey,[]);
 cities.get(cityKey).push(y);
}
function yardLink(y) { return '/yards/'+y.country.toLowerCase()+'/'+slug(y.state)+'/'+slug(y.city)+'/'+slug(y.name)+'-'+y.id+'/';}
function listing(y) { return '<li><a href="'+esc(yardLink(y))+'">'+esc(y.name)+'</a> — '+esc(y.city)+', '+esc(y.state)+' ('+esc(y.tier)+')</li>';}
for(const [stateKey,cities] of locations) {
 const [country,region]=stateKey.split('/');
 const first=[...cities.values()][0][0];
 const stateUrl='/yards/'+country+'/'+region+'/';
 publish(stateUrl,first.state+' Salvage Yards | USLN','Find salvage yards and auto recyclers in '+first.state+'.','<ul>'+[...cities.entries()].sort().map(([cityKey,ys])=>'<li><a href="/yards/'+cityKey+'/">'+esc(ys[0].city)+'</a> ('+ys.length+')</li>').join('')+'</ul>');
 for(const [cityKey,ys] of cities) {
 const cityUrl='/yards/'+cityKey+'/';
 publish(cityUrl,ys[0].city+', '+ys[0].state+' Salvage Yards | USLN','Explore salvage yards in '+ys[0].city+', '+ys[0].state+'.','<ul>'+ys.map(listing).join('')+'</ul>');
 for(const y of ys) {
   const website=y.website && /^https?:\/\//i.test(y.website)?'<p><a rel="nofollow noopener noreferrer" href="'+esc(y.website)+'">Visit yard website</a></p>':'';
   publish(yardLink(y),y.name+' | '+y.city+', '+y.state+' | USLN','Salvage yard directory entry for '+y.name+' in '+y.city+', '+y.state+'.','<p>'+esc(y.city)+', '+esc(y.state)+', '+esc(y.country)+'</p><p>Listing: '+esc(y.tier)+'</p>'+website);
 }
 }
}

// Category landing pages use distinct explanatory content, not fabricated local listings.
const categories = [
  {url:'/used-auto-parts/',title:'Used Auto Parts Search & Quote | USLN',description:'Find used OEM parts and request quotes with year, make, model and optional VIN.',body:'<p>Browse a national network of auto recyclers and used parts suppliers. Fitment depends on your vehicle configuration, production date and interchange. Include a VIN when requesting a quote.</p><p><a href="/yards/">Browse salvage yards by location</a></p>'},
  {url:'/salvage-yards/',title:'Auto Salvage Yards & Recyclers Directory | USLN',description:'Discover listed automotive salvage yards and recyclers by state and city.',body:'<p>Search independent dismantlers, auto recycling businesses and participating yards. Availability varies by supplier and vehicle.</p><p><a href="/yards/">Browse state and city salvage yard listings</a></p>'},
  {url:'/used-parts-resellers/',title:'Used Auto Parts Resellers & Marketplaces | USLN',description:'Explore online sellers and marketplaces for used and replacement automotive parts.',body:'<p>Compare sources for recycled, OEM and replacement automotive parts. Listings are editorial and do not imply affiliation or a sales-volume ranking.</p><p><a href="/#reseller">Browse our reseller directory</a></p>'},
  {url:'/salvage-networks-auctions/',title:'Corporate Salvage Networks & Vehicle Auctions | USLN',description:'Explore major salvage chains, automotive recyclers, car auctions and parts networks.',body:'<p>Explore vehicle auction systems, national recycling networks and self-service yards. Check each operator for buyer eligibility, fees and part availability.</p><p><a href="/#network">Browse national networks and auctions</a></p>'},
  {url:'/salvage-parts-directories/',title:'Salvage Yard Directories & Used Parts Locators | USLN',description:'Compare salvage directories, recycled parts search platforms and auto parts locators.',body:'<p>Find multiple ways to locate recycled parts by vehicle, part type or yard location. Directory results and inventory are subject to third-party confirmation.</p><p><a href="/#directory">Explore used parts directories</a></p>'}
];
for (const category of categories) publish(category.url,category.title,category.description,category.body);

publish('/yards/','Salvage Yard Directory | USLN','Browse USLN salvage yards by state and city.',locations.size?'<ul>'+[...locations.keys()].sort().map(k=>'<li><a href="/yards/'+k+'/">'+esc(k.toUpperCase())+'</a></li>').join('')+'</ul>':'<p>Listings are being added. <a href="/#businesses">Browse other parts businesses</a> or <a href="/#quote">request a parts quote</a>.</p>');
for(const url of generateCustomerPages(dist))entries.push(site+url);
for(const url of generatePartsPages(dist))entries.push(site+url);
for(const url of generateCityPages(dist))entries.push(site+url);
const sitemap=generateStaticSitemaps(dist);
console.log('Registered '+sitemap.public_static_pages+' public HTML pages; live product and team feeds join the master sitemap index.');
console.log('Generated '+entries.length+' SEO pages from '+approved.length+' yards');
