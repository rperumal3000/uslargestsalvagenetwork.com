import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';

const source=readFileSync(new URL('../public/pilotcore-visitor.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
function browser({localStorage=storage(),sessionStorage=storage(),fetchImpl}={}){
 const handlers={},docHandlers={},calls=[];
 let now=Date.now();
 const location=new URL('https://www.uslargestsalvagenetwork.com/?utm_source=google&utm_medium=cpc&gclid=ad1');
 const context={URL,URLSearchParams,Intl,crypto:{randomUUID},localStorage,sessionStorage,location,
  Date:class extends Date {constructor(...args){super(...(args.length?args:[now]));} static now(){return now;}},
  document:{referrer:'https://www.google.com/search?q=engine',visibilityState:'visible',addEventListener:(name,fn)=>docHandlers[name]=fn},
  addEventListener:(name,fn)=>handlers[name]=fn,setInterval:()=>1,
  history:{pushState:(_s,_t,path)=>{const next=new URL(path,location);location.href=next.href;},replaceState:(_s,_t,path)=>{location.href=new URL(path,location).href;}},
  fetch:async(url,options)=>{calls.push({url,options,batch:JSON.parse(options.body)});return fetchImpl?fetchImpl(url,options):{ok:true};}};
 vm.runInNewContext(source,context);
 return {api:context.PilotCoreVisitor,context,calls,handlers,docHandlers,advance:ms=>now+=ms,
  events:()=>calls.flatMap(c=>c.batch.events),pending:()=>JSON.parse(sessionStorage.getItem('pilotcore_pending_activity')||'[]')};
}
function element(tag='BUTTON',attrs={},extra={}){
 const item={tagName:tag,nodeType:1,dataset:{},id:'',textContent:'Request Quote',parentElement:null,
  getAttribute:key=>attrs[key]||null,...extra};
 item.closest=selector=>selector==='form'?item.form||null:selector.startsWith('article')||selector.startsWith('section')?null:item;
 return item;
}
test('initial visit captures landing page and channel without a full referrer query',async()=>{
 const b=browser();await tick();const batch=b.calls[0].batch;
 assert.equal(batch.landing_page,'/');assert.equal(batch.traffic_channel,'Paid');
 assert.equal(batch.referrer,'https://www.google.com');assert.equal(batch.attribution.gclid,'ad1');
 assert.equal(batch.events[0].kind,'page_view');assert.ok(batch.visitor_id);assert.ok(batch.session_id);
});
test('delegated clicks identify nested controls and strip telephone destinations',async()=>{
 const b=browser();await tick();
 const button=element('A',{href:'tel:+13215550123'},{id:'call-yard',textContent:'Call yard'});
 const child={nodeType:1,closest:()=>button};
 b.docHandlers.click({target:child});await b.api.flush();
 const click=b.events().find(e=>e.kind==='click');
 assert.equal(click.element_key,'call-yard');assert.equal(click.element_label,'Call yard');
 assert.equal(click.target_url,'tel:');assert.ok(!JSON.stringify(click).includes('13215550123'));
});
test('contact and password changes record presence without typed values',async()=>{
 const b=browser();await tick();
 for(const [name,value] of [['email','private@example.test'],['password','secret-password'],['phone','3215550123']]){
  const field=element('INPUT',{name,type:name},{value,type:name,textContent:''});
  b.docHandlers.change({target:field});
 }
 await b.api.flush();const changes=b.events().filter(e=>e.kind==='change');
 assert.equal(changes.length,3);assert.ok(changes.every(e=>e.has_value===true));
 for(const value of ['private@example.test','secret-password','3215550123'])assert.ok(!JSON.stringify(changes).includes(value));
});
test('public choices and redacted directory searches support behaviour analysis',async()=>{
 const b=browser();await tick();
 b.docHandlers.change({target:element('SELECT',{name:'make'},{value:'Ford',textContent:''})});
 b.docHandlers.change({target:element('INPUT',{name:'q'},{value:'engine private@example.test',dataset:{activitySearch:'true'},textContent:''})});
 await b.api.flush();const changes=b.events().filter(e=>e.kind==='change');
 assert.equal(changes[0].choice,'Ford');assert.ok(changes[1].search_term.includes('engine'));
 assert.ok(!changes[1].search_term.includes('private@example.test'));
});
test('form start is recorded once and submit, invalid and conversion remain distinct',async()=>{
 const b=browser();await tick();const form=element('FORM',{}, {id:'quote',dataset:{activityForm:'parts_quote'}});
 const field=element('INPUT',{name:'email'},{form,textContent:''});
 b.docHandlers.focusin({target:field});b.docHandlers.focusin({target:field});
 b.docHandlers.submit({target:form});b.docHandlers.invalid({target:field});
 b.api.record('conversion',{form_id:'parts_quote',outcome:'lead_received'});await b.api.flush();
 assert.equal(b.events().filter(e=>e.kind==='form_start').length,1);
 for(const kind of ['form_submit','form_invalid','conversion'])assert.ok(b.events().some(e=>e.kind===kind));
});
test('SPA route and section navigation preserve session and ordered events',async()=>{
 const b=browser();await tick();
 b.context.history.pushState({},'', '/salvagepilot');await tick();
 b.context.history.pushState({},'', '/salvagepilot#signup');await tick();
 const events=b.events();assert.deepEqual(events.map(e=>e.kind),['page_view','page_view','section_view']);
 assert.equal(events[1].page_path,'/salvagepilot');assert.equal(events[2].section,'signup');
 assert.deepEqual(events.map(e=>e.sequence),[1,2,3]);
 assert.equal(new Set(b.calls.map(c=>c.batch.session_id)).size,1);
});
test('failed batches survive reload and retry with the same event IDs',async()=>{
 const localStorage=storage(),sessionStorage=storage();
 const first=browser({localStorage,sessionStorage,fetchImpl:async()=>({ok:false})});await tick();
 const failed=first.events()[0].event_id;assert.equal(first.pending().length,1);
 const next=browser({localStorage,sessionStorage});await tick();
 assert.ok(next.events().some(e=>e.event_id===failed));assert.equal(next.pending().length,0);
 assert.equal(next.calls[0].batch.visitor_id,first.calls[0].batch.visitor_id);
});
test('page exit flushes new clicks while an earlier request is in flight',async()=>{
 const resolvers=[];const b=browser({fetchImpl:()=>new Promise(resolve=>resolvers.push(resolve))});
 b.docHandlers.click({target:element()});b.handlers.pagehide();
 assert.equal(b.calls.length,2);assert.ok(b.calls.every(c=>c.options.keepalive));
 const events=b.events();assert.equal(new Set(events.map(e=>e.event_id)).size,3);
 assert.ok(events.some(e=>e.kind==='exit'));assert.ok(events.some(e=>e.kind==='click'));
 resolvers.forEach(resolve=>resolve({ok:true}));await tick();assert.equal(b.pending().length,0);
});
test('idle return creates a new session for the same anonymous visitor',async()=>{
 const b=browser();await tick();const first=b.calls[0].batch;
 b.advance(31*60000);b.docHandlers.click({target:element()});await b.api.flush();
 const last=b.calls.at(-1).batch;assert.equal(last.visitor_id,first.visitor_id);
 assert.notEqual(last.session_id,first.session_id);
 assert.deepEqual(last.events.map(e=>e.kind),['page_view','click']);
});

test('rate-limited batches remain queued and forced exit respects backoff',async()=>{
 let limited=true;
 const b=browser({fetchImpl:async()=>limited?{ok:false,status:429,headers:{get:()=> '30'}}:{ok:true,status:200}});
 await tick();const originalId=b.events()[0].event_id;
 b.docHandlers.click({target:element()});b.handlers.pagehide();await tick();await b.api.flush();
 assert.equal(b.calls.length,1);assert.equal(b.pending().length,3);
 limited=false;b.advance(31000);await b.api.flush();
 assert.equal(b.calls.length,2);assert.equal(b.calls[1].batch.events[0].event_id,originalId);
 assert.equal(b.pending().length,0);
});
test('retry delay and pending events survive page reload',async()=>{
 const localStorage=storage(),sessionStorage=storage();
 const first=browser({localStorage,sessionStorage,fetchImpl:async()=>({ok:false,status:429,headers:{get:()=> '30'}})});
 await tick();const eventId=first.events()[0].event_id;
 const second=browser({localStorage,sessionStorage});await tick();
 assert.equal(second.calls.length,0);assert.ok(second.pending().some(item=>item.event.event_id===eventId));
 second.advance(31000);await second.api.flush();
 assert.equal(second.calls.length,1);assert.equal(second.pending().length,0);
});
test('an earlier success cannot clear backoff established by a concurrent rejection',async()=>{
 const pending=[];let index=0;
 const b=browser({fetchImpl:()=>++index<=2?new Promise(resolve=>pending.push(resolve)):Promise.resolve({ok:true,status:200})});
 b.docHandlers.click({target:element()});b.handlers.pagehide();
 pending[0]({ok:false,status:429,headers:{get:()=> '60'}});await tick();
 pending[1]({ok:true,status:200});await tick();
 b.docHandlers.click({target:element()});await b.api.flush();
 assert.equal(b.calls.length,2);
 b.advance(61000);await b.api.flush();assert.equal(b.calls.length,3);assert.equal(b.pending().length,0);
});
