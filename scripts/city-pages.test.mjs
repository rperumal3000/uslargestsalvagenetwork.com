import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {population,generateCityPages,cityUrl,stateUrl} from './city-pages.mjs';
import {content,makeUrl,modelUrl} from './parts-pages.mjs';
import {esc} from './storefront-template.mjs';

test('official top 100 produces unique city pages with every source make/model/part and a quote form',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-cities-'));
 try{
  assert.equal(population.cities.length,100);
  assert.equal(population.vintage,2025);
  assert.match(population.source_url,/^https:\/\/www2\.census\.gov\//);
  for(let i=0;i<100;i++){
   assert.equal(population.cities[i].rank,i+1);
   if(i)assert.ok(population.cities[i-1].population>=population.cities[i].population);
  }
  const urls=generateCityPages(root);
  const states=new Set(population.cities.map(c=>c.state));
  assert.equal(urls.length,101+states.size);
  assert.equal(new Set(urls).size,urls.length);
  for(const city of population.cities){
   const url=cityUrl(city),html=fs.readFileSync(path.join(root,url,'index.html'),'utf8');
   assert.ok(html.includes('href="https://www.uslargestsalvagenetwork.com'+url+'"'));
   assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
   assert.ok(html.includes('id="seo-lead-form"'));
   assert.ok(html.includes('id="city-catalog"'));
   assert.ok(html.includes(esc(city.name+', '+city.state)));
   assert.ok(html.includes(city.population.toLocaleString('en-US')));
   assert.ok(html.includes('not a used-parts search-demand ranking'));
   assert.ok(html.includes('href="'+stateUrl(city.state)+'"'));
   for(const make of content.makes){
    assert.ok(html.includes('href="'+makeUrl(make)+'"'));
    for(const model of make.models)assert.ok(html.includes('href="'+modelUrl(make,model)+'"'));
   }
   for(const part of content.part_names)assert.ok(html.includes('data-search-item="'+esc(part)+'"'));
   assert.doesNotMatch(html,/"@type":"LocalBusiness"|guaranteed local stock|nearest USLN warehouse/);
  }
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
