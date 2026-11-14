import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const script=path.join(path.dirname(fileURLToPath(import.meta.url)),'generate-seo.mjs');
test('empty yard database generates useful directory landing page',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-seo-'));
  try{
    fs.mkdirSync(path.join(root,'src','data'),{recursive:true});
    fs.writeFileSync(path.join(root,'src','data','yards.generated.json'),'[]');
    const result=spawnSync(process.execPath,[script],{cwd:root,env:{...process.env,USLN_BUILD_API_BASE:''},encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const listing=fs.readFileSync(path.join(root,'dist','yards','index.html'),'utf8');
    assert.match(listing,/Listings are being added/);
    assert.match(listing,/Browse other parts businesses/);
    assert.match(listing,/request a parts quote/);
    assert.match(fs.readFileSync(path.join(root,'dist','sitemap.xml'),'utf8'),/<sitemapindex/);
    assert.match(fs.readFileSync(path.join(root,'dist','static-pages-sitemap-1.xml'),'utf8'),/\/yards\//);
  }finally{fs.rmSync(root,{recursive:true,force:true})}
});
