/** Notify participating search engines about published canonical URLs; receipt is not indexing. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const endpoint='https://api.indexnow.org/indexnow';
const production='https://www.uslargestsalvagenetwork.com';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const headers={accept:'application/xml,text/plain','user-agent':'USLN-IndexNow/1.0'};
const decode=value=>value.replace(/&(?:amp|lt|gt|quot|apos);/g,s=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[s]));

export function configuration(root){
 const config=JSON.parse(fs.readFileSync(path.join(root,'shared/indexnow.json'),'utf8'));
 if(config.origin!==production||!/^\/[a-f0-9]{32}\.txt$/.test(config.keyFile))throw Error('Invalid production ownership configuration');
 const key=fs.readFileSync(path.join(root,'public',config.keyFile.slice(1)),'utf8').trim();
 if(config.keyFile!=='/'+key+'.txt')throw Error('Ownership file does not match its configured name');
 return {...config,key,privateRoutes:new Set(JSON.parse(fs.readFileSync(path.join(root,'shared/private-routes.json'),'utf8')))};
}

export function canonical(value,config,{feed=false}={}){
 const url=new URL(value),decoded=decodeURIComponent(url.pathname),first=decoded.split('/').filter(Boolean)[0]||'';
 if(url.origin!==config.origin||url.username||url.password||url.search||url.hash||
    config.privateRoutes.has(first)||['api','assets','shops'].includes(first)||/^\/shop\/checkout(?:\/|$)/.test(decoded)||
    (feed?!decoded.endsWith('.xml'):/\.(?:xml|json|txt|css|js|png|webp|svg)$/i.test(decoded)))
  throw Error('Discovery contains a foreign, private or noncanonical URL');
 return url.href;
}

async function request(fetchImpl,url,options={}){
 const posting=options.method==='POST';
 for(let attempt=0;attempt<(posting?1:2);attempt++){
  try{return await fetchImpl(url,{headers,redirect:'error',signal:AbortSignal.timeout(30000),...options});}
  catch{
   if(posting)throw Error('IndexNow notification transport failed; receipt is unknown and no retry was made');
   if(attempt===1)throw Error('Public discovery read failed after two attempts');
   await sleep(1000);
  }
 }
}

export async function verifyOwnership(config,fetchImpl,{attempts=1,wait=sleep}={}){
 for(let attempt=1;attempt<=attempts;attempt++){
  const response=await request(fetchImpl,config.origin+config.keyFile);
  if(![200,404,502,503].includes(response.status))throw Error('Ownership verification returned HTTP '+response.status);
  const text=await response.text();
  if(response.status===200&&text.trim()===config.key)return;
  if(/verify you are human|checking your browser|just a moment/i.test(text))throw Error('Ownership verification encountered an access challenge');
  if(attempt<attempts){console.log('Waiting for the production ownership file ('+attempt+'/'+attempts+')');await wait(20000);}
 }
 throw Error('Production ownership file is not deployed; no URLs submitted');
}

export async function collect(config,fetchImpl){
 const pending=[{url:config.origin+'/sitemap.xml',depth:0}],seen=new Set(),urls=new Set(),feeds=[];
 while(pending.length){
  const {url,depth}=pending.shift();
  if(seen.has(url))continue;
  if(depth>3||seen.size>=30)throw Error('Sitemap traversal limit exceeded');
  seen.add(url);
  const response=await request(fetchImpl,canonical(url,config,{feed:true}));
  if(!response.ok)throw Error('Sitemap returned HTTP '+response.status);
  const xml=await response.text();
  if(xml.length>20*1024*1024||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unsupported sitemap document');
  const index=/<(?:\w+:)?sitemapindex\b/.test(xml),pages=/<(?:\w+:)?urlset\b/.test(xml);
  if(!index&&!pages)throw Error('Discovery did not return a sitemap XML document');
  const locations=[...xml.matchAll(/<(?:\w+:)?loc\b[^>]*>([\s\S]*?)<\/(?:\w+:)?loc>/g)].map(match=>decode(match[1].trim()));
  if(!locations.length)throw Error('Discovery returned an empty sitemap');
  feeds.push({url,locations:locations.length,type:index?'index':'pages'});
  for(const value of locations){
   const location=canonical(value,config,{feed:index});
   if(index)pending.push({url:location,depth:depth+1});else urls.add(location);
   if(urls.size>50000)throw Error('Canonical URL submission limit exceeded');
  }
 }
 return {urls:[...urls].sort(),feeds};
}

export async function run({root,fetchImpl=fetch,submit=false,waitForDeployment=false,urls=null,wait=sleep}){
 const report={started_at:new Date().toISOString(),origin:production,status:'preview',stage:'configuration',ownership_verified:false,url_count:0,received_urls:0,batches:[],feeds:[]};
 try{
  const config=configuration(root);
  if(submit){report.stage='ownership';await verifyOwnership(config,fetchImpl,{attempts:waitForDeployment?30:1,wait});report.ownership_verified=true;}
  let selected;
  report.stage='discovery';
  if(urls){
   if(!Array.isArray(urls)||!urls.length||urls.length>50000)throw Error('Supply between 1 and 50000 canonical URLs');
   selected=[...new Set(urls.map(url=>canonical(url,config)))].sort();
  }else{const discovery=await collect(config,fetchImpl);selected=discovery.urls;report.feeds=discovery.feeds;}
  report.url_count=selected.length;
  if(submit){
   const send=async(batch,phase)=>{
    const response=await request(fetchImpl,endpoint,{method:'POST',headers:{'content-type':'application/json; charset=utf-8','user-agent':headers['user-agent']},body:JSON.stringify({host:new URL(config.origin).host,key:config.key,keyLocation:config.origin+config.keyFile,urlList:batch})});
    const receipt={number:report.batches.length+1,phase,urls:batch.length,http_status:response.status};
    if(![200,202].includes(response.status)){
     const text=await response.text();
     try{
      const error=JSON.parse(text),message=error.message||error.Message||error.description||error.error;
      if(typeof message==='string')receipt.response_note=message.replaceAll(config.key,'[ownership key]').slice(0,300);
     }catch{receipt.response_note='Non-JSON error response';}
     report.batches.push(receipt);
     throw Error('IndexNow returned HTTP '+response.status+(receipt.response_note?': '+receipt.response_note:'')+'; no automatic resubmission attempted');
    }
    await response.body?.cancel();report.batches.push(receipt);
    report.received_urls+=batch.length;
    return response.status;
   };
   // Confirm one requested URL is received before attempting larger payloads.
   report.stage='validation';const validation=await send(selected.slice(0,1),'validation');
   if(validation===202){report.status='received_key_validation_pending';report.stage='verification_pending';}
   else{
    report.stage='batches';for(let offset=1;offset<selected.length;offset+=10000)await send(selected.slice(offset,offset+10000),'batch');
    report.status=report.batches.some(batch=>batch.http_status===202)?'received_key_validation_pending':'received';
   }
  }
  if(report.stage!=='verification_pending')report.stage='complete';
 }catch(error){report.status='failed';report.error=String(error.message||error);}
 report.completed_at=new Date().toISOString();
 report.remaining_urls=Math.max(0,report.url_count-report.received_urls);
 report.note='Receipt confirms notification only. Crawling, indexing and ranking are not guaranteed. Google Search Console submission is separate.';
 return report;
}

if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 let urls=null;
 try{if(process.env.INDEXNOW_URLS?.trim())urls=JSON.parse(process.env.INDEXNOW_URLS);}catch{throw Error('INDEXNOW_URLS must be a JSON array of canonical public URLs');}
 const report=await run({root:process.cwd(),submit:process.env.INDEXNOW_SUBMIT==='true',waitForDeployment:process.env.INDEXNOW_WAIT_FOR_DEPLOYMENT==='true',urls});
 fs.writeFileSync('indexnow-report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(report.status==='failed')process.exitCode=1;
}
