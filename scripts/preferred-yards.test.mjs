import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {overlayPreferred} from './preferred-yards.mjs';

const yard={id:'a'.repeat(20),name:'Example Auto Parts',city:'Orlando',state:'FL',country:'US',tier:'free',verified:false};
test('preferred overlay reuses canonical identity and leaves unrelated free yards intact',()=>{
  const other={...yard,id:'b'.repeat(20),name:'Other Yard'};
  const result=overlayPreferred([yard,other],[{...yard,tier:'preferred'}]);
  assert.equal(result.length,2);
  assert.equal(result.find(y=>y.id===yard.id).tier,'preferred');
  assert.equal(result.find(y=>y.id===other.id).tier,'free');
  assert.deepEqual(overlayPreferred(result,[{...yard,tier:'preferred'}]),result);
});
test('private contacts and duplicate IDs cannot enter the public preferred file',()=>{
  assert.throws(()=>overlayPreferred([],[{...yard,tier:'preferred',contacts:[]}]),/Invalid/);
  assert.throws(()=>overlayPreferred([],[{...yard,tier:'preferred'},{...yard,tier:'preferred'}]),/duplicate/);
});
test('reviewed public file contains only valid business listings',()=>{
  const preferred=JSON.parse(fs.readFileSync(new URL('../data/preferred-yards.json',import.meta.url),'utf8'));
  assert.ok(preferred.length>0);
  assert.equal(overlayPreferred([],preferred).length,preferred.length);
  assert.ok(!JSON.stringify(preferred).includes('@'));
});
