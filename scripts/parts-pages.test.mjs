import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {content,generatePartsPages,makeUrl,modelUrl,partNavigation} from './parts-pages.mjs';

test('source catalog generates distinct static guides and a form for every make/model',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-parts-'));
 try{
  const urls=generatePartsPages(root);
  assert.equal(new Set(urls).size,urls.length);
  assert.equal(content.makes.length,34);
  assert.equal(content.part_names.length,230);
  assert.ok(content.makes.every(m=>m.models.length>0));
  for(const make of content.makes){
   for(const url of [makeUrl(make),...make.models.map(model=>modelUrl(make,model))]){
    const html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');
    assert.ok(html.includes('id="seo-lead-form"'));
    assert.ok(html.includes('href="https://www.uslargestsalvagenetwork.com'+url+'"'));
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
   }
  }
  assert.equal(partNavigation.length,230);
  for(const part of partNavigation){
   assert.ok(urls.includes(part.url),part.name+' has a generated canonical guide');
   assert.ok(fs.existsSync(path.join(root,part.url,'index.html')),part.url);
  }
  assert.equal(partNavigation.find(p=>p.name==='Engine Computer').url,'/parts/electrical/engine-ecm/');
  const carrier=fs.readFileSync(path.join(root,'parts/axle/carrier/index.html'),'utf8');
  assert.match(carrier,/Differential Carrier/);
  assert.match(carrier,/spider gears/);
  assert.ok(!urls.some(url=>url.startsWith('/shop/')));
  for(const alias of content.aliases){
   assert.ok(urls.includes(alias.to),alias.to);
   assert.ok(!urls.includes(alias.from),alias.from);
  }
  const catalog=JSON.parse(fs.readFileSync(path.join(root,'parts-vehicle-catalog.json'),'utf8'));
  assert.equal(catalog.vehicles.reduce((n,v)=>n+v.models.length,0),474);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
