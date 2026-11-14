import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateCustomerPages,policies} from './customer-pages.mjs';

test('customer pages are static, canonical and linked without inventing purchase guarantees',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-policies-'));
 try{
  assert.deepEqual(generateCustomerPages(root),policies.map(p=>p.path));
  for(const p of policies){
   const output=p.path.endsWith('.html')?path.join(root,p.path):path.join(root,p.path,'index.html');
   const html=fs.readFileSync(output,'utf8');
   assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
   assert.ok(html.includes('href="https://www.uslargestsalvagenetwork.com'+p.path+'"'));
   const structured=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
   assert.equal(structured[1]['@type'],'BreadcrumbList');
   for(const link of policies)assert.ok(html.includes('href="'+link.path+'"'));
   assert.doesNotMatch(html,/Wyoming courts|FREE shipping|90-day warranty on every|support@partscentral/);
  }
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
