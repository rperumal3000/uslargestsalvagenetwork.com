import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const script=path.join(path.dirname(fileURLToPath(import.meta.url)),'parse-carpart-directory.mjs');
test('Car-Part dealer parsing and duplicate guards',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-carpart-'));
 try{
  const lines=[];
  for(let i=0;i<510;i++)lines.push('<li><a href="https://dealer'+i+'.example/"><b>Yard '+i+'</b></a>: Orlando, FL</li>');
  lines.push('<li><a href="https://dealer0.example/">Yard 0</a>: Orlando, FL</li>');
  fs.writeFileSync(path.join(root,'dealers.html'),lines.join('\n'));
  const proc=spawnSync(process.execPath,[script,path.join(root,'dealers.html')],{cwd:root,encoding:'utf8'});
  assert.equal(proc.status,0,proc.stderr);
  const yards=JSON.parse(fs.readFileSync(path.join(root,'data','carpart-national-yards.json'),'utf8'));
  assert.equal(yards.length,510);
  assert.equal(yards[0].name,'Yard 0');
  assert.equal(yards[0].city,'Orlando');
  assert.equal(yards[0].state,'FL');
  assert.equal(yards[0].verified,false);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
