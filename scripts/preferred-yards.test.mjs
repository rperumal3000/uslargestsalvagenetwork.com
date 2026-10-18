import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {overlayPreferred,overlayClassified} from './preferred-yards.mjs';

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
  assert.equal(overlayPreferred([],preferred).length,preferred.length);
  assert.ok(!JSON.stringify(preferred).includes('@'));
});
test('participating workbook yards appear once in their corrected category',()=>{
  const participating=JSON.parse(fs.readFileSync(new URL('../data/participating-yards.json',import.meta.url),'utf8'));
  assert.ok(participating.length>0);
  const result=overlayClassified([yard],participating,'participating');
  assert.equal(result.filter(y=>y.tier==='participating').length,participating.length);
  assert.equal(new Set(result.map(y=>y.id)).size,result.length);
  assert.ok(!JSON.stringify(participating).includes('@'));
});
test('unlocated suppliers have explicit pending status instead of invented locations',()=>{
  const pending={...yard,city:'',state:'',locationPending:true,tier:'participating'};
  assert.equal(overlayClassified([],[pending],'participating')[0].city,'');
  assert.throws(()=>overlayClassified([],[{...pending,locationPending:false}],'participating'),/Invalid/);
  assert.throws(()=>overlayPreferred([],[{...pending,tier:'preferred'}]),/Invalid/);
  const published=JSON.parse(fs.readFileSync(new URL('../data/participating-yards.json',import.meta.url),'utf8'));
  assert.equal(published.length,309);
  assert.equal(published.filter(y=>y.locationPending).length,3);
});
