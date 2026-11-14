import fs from 'node:fs';
import path from 'node:path';
import {page,esc,site} from './storefront-template.mjs';
export const content=JSON.parse(fs.readFileSync(new URL('../data/parts-content.json',import.meta.url),'utf8'));
const examples=JSON.parse(fs.readFileSync(new URL('../data/catalog-examples.json',import.meta.url),'utf8'));
export const slug=value=>String(value).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const makeUrl=make=>'/used-auto-parts/'+make.slug+'/';
export const modelUrl=(make,model)=>makeUrl(make)+slug(model)+'/';
export const shopUrl=(...terms)=>'/shop?'+new URLSearchParams({q:terms.filter(Boolean).join(' ')});
const groupName=value=>value.split('-').map(v=>v[0].toUpperCase()+v.slice(1)).join(' ').replace('Suspension Steering','Suspension & Steering');
export function writePage(dist,config){
 const file=path.join(dist,config.path.slice(1),'index.html');
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,page(config));return config.path;
}
export function leadAssets(dist){
 const location=path.join(dist,'.vite','manifest.json');
 if(!fs.existsSync(location))return '';
 const manifest=JSON.parse(fs.readFileSync(location,'utf8')),entry=manifest['src/seo-lead.tsx'];
 if(!entry)throw Error('SEO lead form build entry is missing');
 const css=new Set(entry.css||[]);
 const visit=k=>{for(const cssFile of manifest[k]?.css||[])css.add(cssFile);for(const i of manifest[k]?.imports||[])visit(i)};
 for(const k of entry.imports||[])visit(k);
 return [...css].map(file=>'<link rel="stylesheet" href="/'+esc(file)+'">').join('')+'<script type="module" src="/'+esc(entry.file)+'"></script><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>';
}
export function quoteForm(dist,values={}){
 const choices=[...new Set([...content.part_names,'Other'])];
 return `<div id="seo-lead-form" data-context="${esc(JSON.stringify(values))}"><section id="quote"><h2>Request your part</h2><p>The quote form is loading. You can also <a href="/#quote">use the USLN contact form</a> or call <a href="tel:+14076106459">407-610-6459</a>.</p></section></div><script type="application/json" id="seo-part-choices">${JSON.stringify(choices).replaceAll('<','\\u003c')}</script>${leadAssets(dist)}<a class="atlas-mobile-quote" href="#quote">Request a part</a>`;
}
export const linkCards=rows=>'<div class="atlas-link-grid">'+rows.map(x=>`<a class="atlas-link-card" href="${esc(x.url)}"><strong>${esc(x.name)}</strong><span>${esc(x.note||'EXPLORE PARTS')} →</span></a>`).join('')+'</div>';
export function footerDiscovery(){const file=new URL('../data/top-cities.json',import.meta.url);const cities=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')).cities:[];const cityLinks=cities.length?'<details class="atlas-directory"><summary>Browse all 100 selected cities</summary><div>'+cities.map(c=>'<a href="/cities/'+slug(c.state)+'/'+c.slug+'/">'+esc(c.name+', '+c.state)+'</a>').join('')+'</div></details>':'';return `${cityLinks}<details class="atlas-directory"><summary>Browse every vehicle make</summary><div>${content.makes.map(m=>`<a href="${makeUrl(m)}">${esc(m.name)}</a>`).join('')}</div></details><details class="atlas-directory"><summary>Browse all part guides</summary><div><a href="/engine/">Used engines</a><a href="/transmission/">Used transmissions</a>${content.parts.map(p=>`<a href="${p.url}">${esc(p.name)}</a>`).join('')}</div></details>`;}
export function completeDirectory(id='complete-catalog'){
 const input=id+'-search';
 return `<section><h2>Every make, model and part</h2><p>Explore the complete USLN vehicle and parts directory. These are request and compatibility categories; they do not guarantee local stock.</p><div class="atlas-filter"><label for="${input}">Search makes, models or parts</label><input id="${input}" type="search" data-directory-search="${id}" placeholder="Try Acura, F-150 or alternator"><p id="${input}-status" role="status">Showing the complete directory</p></div><div id="${id}" class="atlas-directory-body">${content.makes.map(m=>`<details><summary>${esc(m.name)} · ${m.models.length} models</summary><ul><li data-search-item="${esc(m.name)}"><a href="${makeUrl(m)}">All ${esc(m.name)} parts</a></li>${m.models.map(model=>`<li data-search-item="${esc(m.name+' '+model)}"><a href="${modelUrl(m,model)}">${esc(m.name+' '+model)}</a></li>`).join('')}</ul></details>`).join('')}<details><summary>All ${content.part_names.length} listed parts</summary><ul>${content.part_names.map(name=>`<li data-search-item="${esc(name)}"><a href="${esc(shopUrl(name))}">${esc(name)}</a></li>`).join('')}</ul></details></div></section>`;
}
function fitment(make='',model='') {return `<section><p class="atlas-section-label">A BETTER MATCH STARTS HERE</p><h2>Small details make a big difference.</h2><div class="atlas-step-grid"><div class="atlas-step"><b>01 / IDENTIFY</b><h3>Start with your vehicle</h3><p>Include the model year${make?' of your '+esc(make+' '+model).trim():', make and model'}, the VIN and the part name. Add an original part number or interchange number when available.</p></div><div class="atlas-step"><b>02 / VERIFY</b><h3>Check the configuration</h3><p>Engine size, transmission type, drive layout, production date and connectors can distinguish parts that look alike. Ask for the details of the specific unit.</p></div><div class="atlas-step"><b>03 / REVIEW</b><h3>Know the purchase terms</h3><p>Review the complete price, shipping arrangements, supplied accessories, condition and written warranty or return terms before payment.</p></div></div></section>`;}
function productExamples(make,model=''){
 const rows=(examples.makes[make.slug]||[]).filter(p=>!model||slug(p.model)===slug(model));
 if(!rows.length)return '';
 return `<section><div class="atlas-section-heading"><h2>From the master catalog</h2><a href="${esc(shopUrl(make.name,model))}">Search all matches →</a></div><p>Open a product page for current pricing and available purchase options.</p><div class="atlas-products">${rows.map((p,i)=>`<a class="atlas-product-link" href="${esc(p.url)}"><span>0${i+1}</span><strong>${esc(p.title)}</strong><em>→</em></a>`).join('')}</div></section>`;
}
export function generatePartsPages(dist='dist'){
 const urls=[],known=new Set(),extra=footerDiscovery();
 const publish=config=>{if(known.has(config.path))throw Error('Duplicate parts guide '+config.path);known.add(config.path);urls.push(writePage(dist,{...config,footerExtra:extra}));};
 fs.writeFileSync(path.join(dist,'parts-vehicle-catalog.json'),JSON.stringify({vehicles:content.makes.map(m=>({make:m.name,models:m.models}))}));
 const groups=Object.keys(content.groups).sort();
 const groupCards=groups.map(group=>({name:groupName(group),url:'/parts/'+group+'/',note:content.groups[group].length+' PART GUIDES'}));
 const makeCards=content.makes.map(m=>({name:m.name,url:makeUrl(m),note:m.models.length+' MODELS'}));
 const mainDescription='Explore used OEM engines, transmissions and replacement parts by vehicle make, model and part type in the USLN master catalog.';
 publish({path:'/auto-parts/',title:'Used auto parts, thoughtfully sourced',heading:'The right part.<br><em>The next mile.</em>',description:mainDescription,intro:mainDescription,breadcrumb:[{name:'Auto parts',url:'/auto-parts/'}],body:`<section><p class="atlas-section-label">START WITH THE BIG PICTURE</p><h2>What are you looking for?</h2>${linkCards([{name:'Used engines',url:'/engine/',note:'POWER FOR YOUR NEXT MILE'},{name:'Used transmissions',url:'/transmission/',note:'FIND YOUR CONFIGURATION'},{name:'Search the master shop',url:'/shop',note:'CURRENT PRODUCT PAGES'}])}</section><section><h2>Browse by part system</h2>${linkCards(groupCards)}</section><section><h2>Start with your make</h2>${linkCards(makeCards)}</section>${fitment()}${quoteForm(dist)}`,schema:{'@type':'CollectionPage'}});
 publish({path:'/parts/',title:'Used auto parts guide directory',description:'Browse every USLN part guide, from air and fuel components to wheels, with links to vehicle-specific catalog searches.',breadcrumb:[{name:'Auto parts',url:'/auto-parts/'},{name:'Part guides',url:'/parts/'}],body:`<section><h2>Explore by system</h2>${linkCards(groupCards)}</section>${completeDirectory('parts-directory')}${quoteForm(dist)}`,schema:{'@type':'CollectionPage'}});
 publish({path:'/makes/',title:'Used auto parts by make and model',description:'Explore all 34 vehicle makes and their source-listed models, then request a used OEM part from USLN.',breadcrumb:[{name:'Auto parts',url:'/auto-parts/'},{name:'Makes & models',url:'/makes/'}],body:`<section><h2>Find your vehicle</h2>${linkCards(makeCards)}</section>${completeDirectory('vehicle-directory')}${quoteForm(dist)}`,schema:{'@type':'CollectionPage'}});
 for(const type of ['engine','transmission']){
  const engine=type==='engine',name=engine?'engines':'transmissions';
  const specifics=engine?['Engine code and displacement','VIN compatibility and production date','Fuel type, aspiration and emissions configuration','Included accessories, mileage and supplied condition']:['Transmission identification or assembly code','Automatic, manual, CVT or other transmission type','Engine pairing and front-, rear- or all-wheel drive','Connectors, control modules and programming requirements'];
  publish({path:'/'+type+'/',title:'Used '+name+' for your vehicle',heading:'A new chapter.<br><em>Used '+name+'.</em>',description:'Find used '+name+' by make and model. Review identification, compatibility and written purchase terms with USLN before ordering.',breadcrumb:[{name:'Auto parts',url:'/auto-parts/'},{name:'Used '+name,url:'/'+type+'/'}],body:`<section><h2>Match the specification, not just the model.</h2><p>${engine?'An engine request needs more than a vehicle badge. Identify the exact configuration and ask what is included with the supplied assembly.':'Transmission interchange can depend on codes, drivetrain configuration and electronic controls. Identify the correct assembly before comparing available units.'}</p><ul>${specifics.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul><a class="atlas-button" href="${esc(shopUrl(type))}">Browse ${name} in the shop →</a></section><section><h2>Choose your vehicle make</h2>${linkCards(makeCards)}</section>${fitment()}${quoteForm(dist,{partType:engine?'Engine Assembly':'Transmission'})}`});
 }
 for(const group of groups){
  const rows=content.groups[group].map(key=>content.parts.find(p=>p.slug===key)).filter(Boolean);
  publish({path:'/parts/'+group+'/',title:'Used '+groupName(group)+' parts',description:'Explore used '+groupName(group).toLowerCase()+' components, identification guidance and vehicle-specific USLN parts requests.',breadcrumb:[{name:'Part guides',url:'/parts/'},{name:groupName(group),url:'/parts/'+group+'/'}],body:`<section><h2>Find the component you need</h2>${linkCards(rows.map(p=>({name:p.name,url:p.url,note:'IDENTIFICATION & FITMENT'})))}</section>${fitment()}${quoteForm(dist)}`,schema:{'@type':'CollectionPage'}});
 }
 for(const p of content.parts){
  const related=content.parts.filter(x=>x.group===p.group&&x.slug!==p.slug).slice(0,6);
  publish({path:p.url,title:'Used '+p.name+' parts',description:'Find a used '+p.name.toLowerCase()+'. Read component information, compare the relevant vehicle details and request a USLN quote.',breadcrumb:[{name:'Part guides',url:'/parts/'},{name:groupName(p.group),url:'/parts/'+p.group+'/'},{name:p.name,url:p.url}],body:`<section><p class="atlas-section-label">KNOW THE COMPONENT</p><h2>About the ${esc(p.name.toLowerCase())}</h2><p>${esc(p.description)}</p><p>Confirm whether you need the individual component or a larger assembly. Include the part number, position and vehicle configuration in your request.</p><a class="atlas-button" href="${esc(shopUrl(p.name))}">Search this part in the shop →</a></section>${fitment()}<section><h2>Related part guides</h2>${linkCards(related.map(p=>({name:p.name,url:p.url})))}</section>${quoteForm(dist,{partType:content.part_names.find(n=>slug(n)===p.slug)||'Other',notes:'Part requested: '+p.name})}`});
 }
 for(const make of content.makes){
  const name=make.name;
  publish({path:makeUrl(make),title:'Used '+name+' auto parts',heading:esc(name)+' parts.<br><em>Made for your next mile.</em>',description:'Find used '+name+' parts by model, compare identification details and submit a vehicle-specific USLN parts request.',breadcrumb:[{name:'Makes & models',url:'/makes/'},{name,url:makeUrl(make)}],body:`<section><h2>Choose your ${esc(name)} model</h2><p>Start with a model, then add its year and exact configuration. A model listing is a place to request a part, not a statement of stock.</p>${linkCards(make.models.map(model=>({name:model,url:modelUrl(make,model),note:'VIEW PARTS & REQUEST A QUOTE'})))}</section>${productExamples(make)}${fitment(name)}${quoteForm(dist,{make:name})}`,schema:{'@type':'CollectionPage'}});
  for(const model of make.models){
   publish({path:modelUrl(make,model),title:'Used '+name+' '+model+' parts',heading:esc(name)+' '+esc(model)+'.<br><em>Find your next part.</em>',description:'Request used '+name+' '+model+' engines, transmissions, body, electrical and other OEM parts. Share your model year, VIN and part details with USLN.',breadcrumb:[{name:'Makes & models',url:'/makes/'},{name,url:makeUrl(make)},{name:model,url:modelUrl(make,model)}],body:`<section><h2>Your ${esc(model)}, down to the details.</h2><p>Search for the component your ${esc(name+' '+model)} needs, then confirm the model year, engine, drivetrain and identifying numbers. Different generations and configurations can use different assemblies.</p>${linkCards([{name:'Engine parts',url:shopUrl(name,model,'engine')},{name:'Transmission parts',url:shopUrl(name,model,'transmission')},{name:'All matching parts',url:shopUrl(name,model)}])}</section>${productExamples(make,model)}${fitment(name,model)}${quoteForm(dist,{make:name,model})}<section><h2>Explore more ${esc(name)} models</h2><div class="atlas-row-links">${make.models.filter(m=>m!==model).slice(0,12).map(m=>`<a href="${modelUrl(make,m)}">${esc(m)}</a>`).join('')}</div></section>`});
  }
 }
 // Category aliases reuse their guide, rather than publishing duplicate content.
 const redirects=path.join(dist,'_redirects');
 fs.appendFileSync(redirects,'\n'+content.aliases.map(a=>a.from+' '+a.to+' 301').join('\n')+'\n');
 return urls;
}
