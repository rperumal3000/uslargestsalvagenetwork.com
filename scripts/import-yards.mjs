import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const input=process.argv[2];
if (!input) { console.error('Usage: node scripts/import-yards.mjs <verified-yards.json>'); process.exit(2); }
const data=JSON.parse(fs.readFileSync(input,'utf8'));
if (!Array.isArray(data)) throw Error('Expected JSON array of yard records');
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const slug=s=>clean(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const seen=new Map(); const duplicates=[];const errors=[];let declined=0;
for(const [index,entry] of data.entries()){
 if(!entry || typeof entry!=='object' || Array.isArray(entry)){errors.push({row:index+1,reason:'Invalid record'});continue;}
 const name=clean(entry.name),city=clean(entry.city),state=clean(entry.state).toUpperCase(),country=clean(entry.country||'US').toUpperCase();
 if(!name||!city||!state||!['US','CA'].includes(country)){errors.push({row:index+1,reason:'Missing name/city/state or invalid country'});continue;}
 if(entry.approvedForPublication===false || entry.declined===true){declined++;continue;}
 const website=clean(entry.website);
 if(website && !/^https?:\/\//i.test(website)){errors.push({row:index+1,reason:'Invalid website URL'});continue;}
 const key=[slug(name),slug(city),state,country].join(':');
 if(seen.has(key)){duplicates.push({row:index+1,key,previous:seen.get(key).sourceUrl||''});continue;}
 const id=crypto.createHash('sha256').update(key).digest('hex').slice(0,20);
 const yard={id,name,city,state,country,website:website||undefined,phone:clean(entry.phone)||undefined,tier:'free',verified:entry.verified===true,sourceUrl:clean(entry.sourceUrl)||undefined};
 seen.set(key,yard);
}
const yards=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name));
if(yards.length===0 && process.env.USLN_ALLOW_EMPTY_IMPORT!=='1') errors.push({reason:'Zero publishable yards; set USLN_ALLOW_EMPTY_IMPORT=1 for an intentional empty directory release'});
const output=path.join('src','data','yards.generated.json');
if(!errors.length){
 fs.mkdirSync(path.dirname(output),{recursive:true});
 const temporary=output+'.tmp-'+process.pid;
 fs.writeFileSync(temporary,JSON.stringify(yards,null,2)+'\n');
 fs.renameSync(temporary,output);
}
fs.mkdirSync('reports',{recursive:true});
fs.writeFileSync('reports/directory-import-report.json',JSON.stringify({source:input,inputCount:data.length,accepted:yards.length,declined,duplicates,errors},null,2)+'\n');
console.log(JSON.stringify({accepted:yards.length,declined,duplicates:duplicates.length,errors:errors.length,output}));
if(errors.length){console.error('Import rejected; existing dataset preserved');process.exitCode=1;}
