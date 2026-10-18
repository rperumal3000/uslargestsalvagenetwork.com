import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {applyPreferredFile} from './preferred-yards.mjs';

const florida=JSON.parse(fs.readFileSync('data/florida-free-yards.json','utf8'));
const shardDir='data/carpart-shards';
const shardPaths=fs.existsSync(shardDir)?fs.readdirSync(shardDir).filter(f=>/^carpart-\d{2}\.json$/.test(f)).sort():[];
let records=florida;
if(shardPaths.length){
  if(shardPaths.length!==15)throw Error('Expected all 15 national yard shards, found '+shardPaths.length);
  const national=shardPaths.flatMap(f=>JSON.parse(fs.readFileSync(path.join(shardDir,f),'utf8')));
  if(national.length<3500)throw Error('National yard data incomplete: '+national.length);
  const normalize=s=>String(s??'').trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const seen=new Set();
  records=[];
  for(const record of [...national,...florida]){
    const key=[normalize(record.name),normalize(record.city),String(record.state||'').toUpperCase(),String(record.country||'US').toUpperCase()].join(':');
    if(seen.has(key))continue;
    seen.add(key);
    records.push({...record,verified:false});
  }
  console.log('Building national directory: '+national.length+' source yards, '+florida.length+' Florida prospects, '+records.length+' combined unique locations');
}
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'usln-source-'));
const input=path.join(directory,'yards.json');
try{
  fs.writeFileSync(input,JSON.stringify(records));
  const result=spawnSync(process.execPath,['scripts/import-yards.mjs',input],{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exitCode=result.status||1;
  else applyPreferredFile();
}finally{fs.rmSync(directory,{recursive:true,force:true})}

