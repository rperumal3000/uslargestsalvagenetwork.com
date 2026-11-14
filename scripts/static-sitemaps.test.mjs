import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {discoverPublicPages,generateStaticSitemaps} from './static-sitemaps.mjs';
const write=(root,name,html)=>{const file=path.join(root,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);};
const html=url=>'<html><head><title>USLN</title><link rel="canonical" href="https://www.uslargestsalvagenetwork.com'+url+'"></head><body>Public page</body></html>';

test('new public HTML is discovered automatically while private, noindex and alias URLs are excluded',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'usln-sitemap-'));
 try{
  write(root,'index.html',html('/').replace('Public page','<div id="root"><main><h1>Homepage only</h1></main></div>'));
  write(root,'fresh-guide/index.html',html('/fresh-guide/'));
  write(root,'alias.html',html('/fresh-guide/'));
  write(root,'unlisted-new-page.html','<html><h1>A new public guide</h1></html>');
  write(root,'hidden.html',html('/hidden.html').replace('</head>','<meta content="noindex,follow" name="robots"></head>'));
  write(root,'login.html',html('/login'));
  write(root,'account/private.html',html('/account/private.html'));
  write(root,'external.html',html('/external').replace('www.uslargestsalvagenetwork.com','other.example'));
  write(root,'404.html','<html>Not found</html>');
  const urls=discoverPublicPages(root);
  assert.deepEqual(urls,['https://www.uslargestsalvagenetwork.com/','https://www.uslargestsalvagenetwork.com/fresh-guide/','https://www.uslargestsalvagenetwork.com/unlisted-new-page.html']);
  const report=generateStaticSitemaps(root,{limit:2});
  assert.equal(report.public_static_pages,4); // existing SalvagePilot marketing route also registered
  assert.equal(report.static_sitemaps.length,2);
  assert.match(fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'),/<sitemapindex/);
  assert.match(fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'),/\/shop\/sitemap.xml/);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'),/vendor-shops-sitemap/);
  const marketing=fs.readFileSync(path.join(root,'salvagepilot.html'),'utf8');
  assert.match(marketing,/<h1>SalvagePilot/);assert.doesNotMatch(marketing,/<h1>Homepage only/);
  assert.match(marketing,/canonical" href="https:\/\/www.uslargestsalvagenetwork.com\/salvagepilot"/);
  fs.unlinkSync(path.join(root,'unlisted-new-page.html'));
  generateStaticSitemaps(root,{limit:50000});
  assert.equal(fs.existsSync(path.join(root,'static-pages-sitemap-2.xml')),false);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
