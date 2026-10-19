import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const output=resolve('node_modules/.cache/usln-app-middleware.mjs');
await build({entryPoints:['functions/_middleware.ts'],outfile:output,bundle:true,platform:'node',format:'esm'});
const {onRequest}=await import(pathToFileURL(output).href);
test('Directory and marketing pages remain on the directory app',async()=>{
 for(const path of ['/','/salvagepilot','/privacy.html','/directory-assets/main.js','/api/salvagepilot-registration']){
  const response=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com'+path),next:async()=>new Response('directory')});
  assert.equal(await response.text(),'directory');
 }
});
test('Signup and business administration routes serve the shared app without a domain redirect',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(String(url),'https://app.salvagepilot.com/');assert.equal(options.redirect,'manual');return new Response('<html>SalvagePilot</html>');});
 for(const path of ['/subscription','/subscription-verify/private-token','/business-licenses','/organization','/business-users','/workspace']){
  const response=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com'+path),next:()=>{throw Error('Unexpected directory fallback');}});
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 }
});
test('API proxy forwards bearer authorization only to fixed backend, never the intake key or cookies',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(String(url),'https://api.salvagepilot.com/api/v1/auth/me');assert.equal(options.headers.get('authorization'),'Bearer test-session');assert.equal(options.headers.get('cookie'),null);assert.equal(options.headers.get('x-usln-intake-key'),null);return new Response('{}',{headers:{'set-cookie':'upstream=ignored'}});});
 const response=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/api/v1/auth/me',{headers:{authorization:'Bearer test-session',cookie:'directory=private','x-usln-intake-key':'never-forward'}}),next:()=>{throw Error('unexpected');}});
 assert.equal(response.headers.get('set-cookie'),null);
});
test('Unexpected upstream redirects fail closed without following to another host',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:302,headers:{location:'https://unexpected.example'}}));
 const response=await onRequest({request:new Request('https://www.uslargestsalvagenetwork.com/subscription'),next:()=>{throw Error('unexpected');}});
 assert.equal(response.status,502);
});
