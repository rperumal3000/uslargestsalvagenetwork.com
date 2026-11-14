import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generateAiDiscovery} from './ai-discovery.mjs';
test('AI guide follows public canonical page discovery and removes stale links on rebuild',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-ai-guide-'));
 try{
  const page=(route,robots='index,follow')=>{const file=path.join(root,route,'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,`<link rel="canonical" href="https://www.uslargestsalvagenetwork.com/${route}/"><meta name="robots" content="${robots}">`);};
  page('cities');page('engine');page('makes','noindex');
  const first=generateAiDiscovery(root);
  assert.equal(fs.readFileSync(path.join(root,'llms.txt'),'utf8'),first);
  assert.match(first,/\[City directory\]/);assert.match(first,/\[Used engines\]/);
  assert.doesNotMatch(first,/\[Make and model directory\]/);
  assert.match(first,/\/shop\/sitemap.xml/);assert.doesNotMatch(first,/<html|\/api\/|17,797|16,668/);
  fs.rmSync(path.join(root,'engine'),{recursive:true});
  assert.doesNotMatch(generateAiDiscovery(root),/\[Used engines\]/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
