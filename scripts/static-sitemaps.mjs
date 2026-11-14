import {organization,website,pageIdentity} from './site-identity.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {site,esc} from './storefront-template.mjs';
const privateRoutes=new Set(JSON.parse(fs.readFileSync(new URL('../shared/private-routes.json',import.meta.url),'utf8')));
const publicRoutes=JSON.parse(fs.readFileSync(new URL('../data/public-routes.json',import.meta.url),'utf8'));
const decode=value=>value.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const attribute=(tag,name)=>tag.match(new RegExp('\\b'+name+'\\s*=\\s*["\']([^"\']*)["\']','i'))?.[1];
function eligible(url){
 const parsed=new URL(url,site),first=parsed.pathname.split('/').filter(Boolean)[0]||'';
 return parsed.origin===site&&!parsed.search&&!parsed.hash&&!privateRoutes.has(first)&&!['api','account','buy','cart','checkout','tasks'].includes(first);
}
export function discoverPublicPages(dist){
 const urls=new Set();
 const walk=dir=>{for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory()){
   if(!entry.name.startsWith('.')&&!['assets','directory-assets'].includes(entry.name))walk(file);
  }else if(entry.isFile()&&entry.name.endsWith('.html')&&entry.name!=='404.html'){
   const html=fs.readFileSync(file,'utf8');
   const meta=html.match(/<meta\b[^>]*>/gi)||[];
   if(meta.some(tag=>/^(robots|googlebot|bingbot)$/i.test(attribute(tag,'name')||'')&&/\b(noindex|none)\b/i.test(attribute(tag,'content')||'')))continue;
   const canonical=(html.match(/<link\b[^>]*>/gi)||[]).find(tag=>/\bcanonical\b/i.test(attribute(tag,'rel')||''));
   const relative=path.relative(dist,file).split(path.sep).join('/');
   const fallback='/'+(relative==='index.html'?'':relative.replace(/\/index\.html$/,'/'));
   const url=new URL(canonical?decode(attribute(canonical,'href')||fallback):fallback,site);
   if(eligible(url))urls.add(url.toString());
  }
 }};walk(dist);return [...urls].sort();
}
export function generatePublicShells(dist){
 const index=path.join(dist,'index.html');if(!fs.existsSync(index))return;
 const original=fs.readFileSync(index,'utf8');
 for(const route of publicRoutes){
  if(!eligible(route.path))throw Error('Private route in public route registry');
  const url=site+route.path;
  let html=original.replace(/<title[^>]*>[\s\S]*?<\/title>/i,'<title>'+esc(route.title)+'</title>')
   .replace(/<meta\b(?=[^>]*\bname=["']description["'])[^>]*>/i,'<meta name="description" content="'+esc(route.description)+'">')
   .replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i,'<link rel="canonical" href="'+url+'">')
   .replace(/<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi,'');
  for(const [name,value] of Object.entries({'og:title':route.title,'og:description':route.description,'og:url':url})){
   const expression=new RegExp('<meta\\b(?=[^>]*\\bproperty=["\']'+name+'["\'])[^>]*>','i');
   html=html.replace(expression,'<meta property="'+name+'" content="'+esc(value)+'">');
  }
  html=html.replace(/<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>/i,()=>'<div id="root"><main class="wrap"><h1>'+esc(route.title)+'</h1><p>'+esc(route.description)+'</p><a href="/">Explore USLN</a></main></div>');
  html=html.replace('</head>','<script type="application/ld+json">'+JSON.stringify([{'@context':'https://schema.org','@type':'WebPage',name:route.title,url,description:route.description,...pageIdentity(url)},organization,website])+'</script></head>');
  const file=path.join(dist,route.path.slice(1)+'.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);
 }
}
export function generateStaticSitemaps(dist='dist',{limit=45000}={}){
 if(!Number.isInteger(limit)||limit<1||limit>50000)throw Error('Sitemap chunk size must be between 1 and 50,000');
 generatePublicShells(dist);
 const urls=discoverPublicPages(dist),files=[];
 for(const name of fs.readdirSync(dist))if(/^static-pages-sitemap-\d+\.xml$/.test(name))fs.unlinkSync(path.join(dist,name));
 for(let offset=0;offset<urls.length;offset+=limit){
  const name='static-pages-sitemap-'+(files.length+1)+'.xml';
  fs.writeFileSync(path.join(dist,name),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.slice(offset,offset+limit).map(url=>'<url><loc>'+esc(url)+'</loc></url>').join('')+'</urlset>');
  files.push(site+'/'+name);
 }
 const children=[...files,site+'/shop/sitemap.xml'];
 fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+children.map(url=>'<sitemap><loc>'+esc(url)+'</loc></sitemap>').join('')+'</sitemapindex>');
 const report={public_static_pages:urls.length,static_sitemaps:files,master_product_sitemap:site+'/shop/sitemap.xml',team_sitemap_discovery:site+'/vendor-shops-sitemap.xml'};
 fs.writeFileSync(path.join(dist,'sitemap-report.json'),JSON.stringify(report,null,2)+'\n');
 return report;
}
