import fs from 'node:fs';
import path from 'node:path';

const site = 'https://www.uslargestsalvagenetwork.com';
const input = JSON.parse(fs.readFileSync('src/data/yards.generated.json','utf8'));
const dist = 'dist';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const slug = value => String(value).trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const quote = '<section id="quote"><h2>Get a free used parts quote</h2><form action="/" method="get"><label>Part needed <input name="part" required></label> <label>Year <input name="year" required></label> <label>Make <input name="make" required></label> <label>Model <input name="model" required></label> <button type="submit">Continue to quote form</button></form><p>Next, provide your contact details securely on our quote form.</p></section>';
const entries = [];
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
publish('/yards/','Salvage Yard Directory | USLN','Browse USLN salvage yards by state and city.','<ul>'+[...locations.keys()].sort().map(k=>'<li><a href="/yards/'+k+'/">'+esc(k.toUpperCase())+'</a></li>').join('')+'</ul>');
fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.map(url=>'<url><loc>'+esc(url)+'</loc></url>').join('')+'</urlset>');
console.log('Generated '+entries.length+' SEO pages from '+approved.length+' yards');
