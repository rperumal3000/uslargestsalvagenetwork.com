import fs from 'node:fs';
import crypto from 'node:crypto';
const file=process.argv[2];
if(!file)throw Error('Provide source file');
const html=fs.readFileSync(file,'utf8');
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const states=new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));
const ca=new Set('AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' '));
const items=new Map(),rejected=[];
for(const row of html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)){
 const link=row[1].match(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
 if(!link)continue;
 const name=clean(link[2]),tail=clean(row[1].slice(row[1].indexOf(link[0])+link[0].length));
 const match=tail.match(/:?\s*(.+?),\s*([A-Z]{2})\b/i);
 if(!match){rejected.push({name,tail});continue;}
 const city=match[1].trim(),state=match[2].toUpperCase(),country=states.has(state)?'US':ca.has(state)?'CA':null;
 if(!country||!name||!city){rejected.push({name,tail});continue;}
 const normalized=v=>v.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const key=[normalized(name),normalized(city),state,country].join(':');
 if(items.has(key))continue;
 let website;
 try{website=new URL(link[1].replace(/&amp;/g,'&'),'https://www.car-part.com/').href;}catch{rejected.push({name,tail,reason:'Invalid URL'});continue;}
 if(!website.startsWith('https://')&&!website.startsWith('http://'))continue;
 items.set(key,{name,city,state,country,website,verified:false,sourceUrl:'https://www.car-part.com/dealersaz.shtml'});
}
const result=[...items.values()];
if(result.length<500)throw Error('Insufficient parsed records ('+result.length+'); source publication blocked');
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('data/carpart-national-yards.json',JSON.stringify(result,null,2)+'\n');
console.log('Parsed',result.length,'national yards and',rejected.length,'unparsed entries');
fs.mkdirSync('reports',{recursive:true});
fs.writeFileSync('reports/carpart-parse-report.json',JSON.stringify({accepted:result.length,rejected:rejected.length,samples:rejected.slice(0,30)},null,2)+'\n');
