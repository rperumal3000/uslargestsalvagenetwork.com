import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const script=path.join(path.dirname(fileURLToPath(import.meta.url)),'import-yards.mjs');
function run(input,initial=[]){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'usln-import-'));
  try {
    fs.mkdirSync(path.join(dir,'src','data'),{recursive:true});
    const output=path.join(dir,'src','data','yards.generated.json');
    fs.writeFileSync(output,JSON.stringify(initial));
    const file=path.join(dir,'yards.json');
    fs.writeFileSync(file,JSON.stringify(input));
    const child=spawnSync(process.execPath,[script,file],{cwd:dir,encoding:'utf8'});
    return {status:child.status,yards:JSON.parse(fs.readFileSync(output,'utf8')),report:JSON.parse(fs.readFileSync(path.join(dir,'reports','directory-import-report.json'),'utf8'))};
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

test('ordinary directory yards are included by default',()=>{
  const result=run([{name:'Test Parts Yard',city:'Orlando',state:'FL',country:'US',verified:false}]);
  assert.equal(result.status,0);
  assert.equal(result.yards.length,1);
  assert.equal(result.yards[0].verified,false);
});

test('explicitly declined businesses are excluded',()=>{
  const result=run([
    {name:'Allowed Test Yard',city:'Orlando',state:'FL',country:'US'},
    {name:'Declined Test Yard',city:'Miami',state:'FL',country:'US',declined:true},
    {name:'Excluded Test Yard',city:'Tampa',state:'FL',country:'US',approvedForPublication:false}
  ]);
  assert.equal(result.status,0);
  assert.equal(result.yards.length,1);
  assert.equal(result.report.declined,2);
});

test('invalid input never replaces the previous published directory',()=>{
  const existing=[{id:'existing',name:'Existing Example'}];
  const result=run([{name:'',city:'Orlando',state:'FL',country:'US'}],existing);
  assert.equal(result.status,1);
  assert.deepEqual(result.yards,existing);
  assert.ok(result.report.errors.some(error=>error.row===1 && /Missing name/.test(error.reason)));
  assert.ok(result.report.errors.some(error=>/Zero publishable yards/.test(error.reason)));
});

test('empty import cannot erase existing published yards',()=>{
  const existing=[{id:'existing-yard',name:'Previously Approved Yard'}];
  const result=run([],existing);
  assert.equal(result.status,1);
  assert.deepEqual(result.yards,existing);
  assert.match(result.report.errors[0].reason,/Zero publishable yards/);
});

test('all explicitly declined import rows cannot erase current directory',()=>{
  const existing=[{id:'existing-yard',name:'Previously Approved Yard'}];
  const result=run([{name:'Declined Yard',city:'Orlando',state:'FL',country:'US',declined:true}],existing);
  assert.equal(result.status,1);
  assert.deepEqual(result.yards,existing);
  assert.equal(result.report.declined,1);
});

