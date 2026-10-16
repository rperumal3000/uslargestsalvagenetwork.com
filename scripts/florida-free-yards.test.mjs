import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=JSON.parse(fs.readFileSync(path.join(root,'data','florida-free-yards.json'),'utf8'));
test('Florida source contains exactly 110 real prospect rows with attribution and no invented verified status',()=>{
 assert.equal(source.length,110);
 assert.equal(source.filter(x=>x.sourceUrl.includes('localautosalvage.com')).length,91);
 assert.equal(source.filter(x=>x.sourceUrl.includes('partrequest.com')).length,19);
 assert.ok(source.every(x=>x.name&&x.city&&x.state==='FL'&&x.country==='US'&&x.verified===false&&x.sourceUrl));
});
test('the versioned Florida seed can be imported into published directory',()=>{
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'usln-florida-'));
 try{
  fs.mkdirSync(path.join(cwd,'src','data'),{recursive:true});
  const result=spawnSync(process.execPath,[path.join(root,'scripts','import-yards.mjs'),path.join(root,'data','florida-free-yards.json')],{cwd,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const yards=JSON.parse(fs.readFileSync(path.join(cwd,'src','data','yards.generated.json'),'utf8'));
  assert.equal(yards.length,110);
  assert.ok(yards.every(y=>y.tier==='free'&&y.verified===false&&y.id));
 }finally{fs.rmSync(cwd,{recursive:true,force:true})}
});
