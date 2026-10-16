import fs from 'node:fs';
import crypto from 'node:crypto';
const source=process.argv[2];
if(!source)throw Error('Usage: node scripts/merge-national-yards.mjs <national-candidates.json>');
const florida=JSON.parse(fs.readFileSync('data/florida-free-yards.json','utf8'));
const national=JSON.parse(fs.readFileSync(source,'utf8'));
if(!Array.isArray(national)||national.length<100)throw Error('National input must be a reviewed array of at least 100 yard records');
const clean=x=>String(x??'').trim().replace(/\s+/g,' ');
const slug=x=>clean(x).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const byKey=new Map(),duplicates=[],errors=[];
for(const [index,row] of [...florida,...national].entries()){
 const name=clean(row.name),city=clean(row.city),state=clean(row.state).toUpperCase(),country=clean(row.country||'US').toUpperCase();
 if(!name||!city||!state||!['US','CA'].includes(country)){errors.push({row:index+1,reason:'Invalid yard name/location'});continue;}
 const key=[slug(name),slug(city),state,country].join(':');
 if(byKey.has(key)){duplicates.push({name,city,state});continue;}
 const website=clean(row.website);
 if(website&&!/^https?:\/\//i.test(website)){errors.push({row:index+1,reason:'Invalid yard URL'});continue;}
 byKey.set(key,{name,city,state,country,...(website?{website}:{}),verified:false,sourceUrl:clean(row.sourceUrl),tier:'free',
 id:crypto.createHash('sha256').update(key).digest('hex').slice(0,20)});
}
fs.mkdirSync('reports',{recursive:true});
fs.writeFileSync('reports/national-merge-report.json',JSON.stringify({florida:florida.length,national:national.length,unique:byKey.size,duplicates,errors},null,2));
if(errors.length)throw Error(errors.length+' invalid input entries; no output replaced');
fs.writeFileSync('reports/national-merged-source.json',JSON.stringify([...byKey.values()],null,2)+'\n');
console.log('Prepared',byKey.size,'unique free yards; duplicate entries:',duplicates.length);
