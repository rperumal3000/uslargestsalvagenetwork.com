import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const compiled=buildSync({entryPoints:[new URL('../shared/lead-form.ts',import.meta.url).pathname],
  bundle:true,platform:'node',format:'esm',write:false,target:'es2022'});
const {classifyTraffic,captureVisitAttribution}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));

test('organic search requires a search referrer or explicit organic medium',()=>{
  assert.equal(classifyTraffic('https://www.google.com/search?q=used+parts',{},'https://www.uslargestsalvagenetwork.com'),'Organic Search');
  assert.equal(classifyTraffic('',{},'https://www.uslargestsalvagenetwork.com'),'Direct / Unknown');
  assert.equal(classifyTraffic('https://example.com/parts',{},'https://www.uslargestsalvagenetwork.com'),'Referral');
  assert.equal(classifyTraffic('https://www.google.com/search',{'gclid':'123'},'https://www.uslargestsalvagenetwork.com'),'Paid');
});

test('first landing and referrer persist across internal navigation',()=>{
  const memory=new Map();
  globalThis.sessionStorage={getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,value)};
  try{
    const first=captureVisitAttribution('?q=abc','https://www.bing.com/search?q=parts',
      'https://www.uslargestsalvagenetwork.com/city/new-york',{} );
    const second=captureVisitAttribution('','https://www.uslargestsalvagenetwork.com/city/new-york',
      'https://www.uslargestsalvagenetwork.com/',{});
    assert.deepEqual(second,first);
    assert.equal(first.traffic_channel,'Organic Search');
    assert.equal(first.first_landing_page,'https://www.uslargestsalvagenetwork.com/city/new-york');
  }finally{delete globalThis.sessionStorage;}
});

test('Maps and profile attribution requires explicit evidence and preserves paid precedence',()=>{
  const origin='https://www.uslargestsalvagenetwork.com';
  assert.equal(classifyTraffic('',{utm_source:'google_business_profile',utm_medium:'organic'},origin),'Google Maps / Business Profile');
  assert.equal(classifyTraffic('https://www.google.com/maps/place/example',{},origin),'Google Maps / Business Profile');
  assert.equal(classifyTraffic('https://maps.google.com/',{},origin),'Google Maps / Business Profile');
  assert.equal(classifyTraffic('https://www.google.com/',{},origin),'Organic Search');
  assert.equal(classifyTraffic('',{utm_source:'google_maps',gclid:'123'},origin),'Paid');
  assert.equal(classifyTraffic('',{},origin),'Direct / Unknown');
});
