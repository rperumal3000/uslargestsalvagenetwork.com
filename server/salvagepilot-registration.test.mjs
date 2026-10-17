import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

async function load(path){
  const result=await build({entryPoints:[path],bundle:true,platform:'node',format:'esm',write:false});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const {onRequestPost}=await load('functions/api/salvagepilot-registration.ts');
const {validateRegistration,registrationSummary}=await load('shared/salvagepilot-registration.ts');
const configured={USLN_PRIVATE_API_URL:'https://private.example',USLN_LISTING_INTAKE_KEY:'test-key-'.repeat(5)};
const payload=()=>({requestId:'a'.repeat(32),businessName:'Big Sky Salvage LLC',city:'Orlando',state:'FL',country:'US',contactName:'Business Owner',email:'owner@example.com',phone:'4076101998',relationship:'owner',businessWebsite:'https://example.com',yardAddress:'',consent:true,
  teams:[{name:'Sales 1',email:'sales1@example.com',users:2},{name:'Sales 2',email:'sales2@example.com',users:4},{name:'Sales 3',email:'sales3@example.com',users:1}]});
function request(value=payload(),headers={}){
  return new Request('https://usln.example/api/salvagepilot-registration',{method:'POST',headers:{'Content-Type':'application/json',origin:'https://usln.example',...headers},body:JSON.stringify(value)});
}

test('Big Sky: retain one company and three independently priced team requests',async t=>{
  let forwarded;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://private.example/api/v1/internal/usln/salvagepilot-registration');
    assert.equal(options.headers['X-USLN-Intake-Key'],configured.USLN_LISTING_INTAKE_KEY);
    forwarded=JSON.parse(options.body);
    return Response.json({received:true,id:'private-review-id',teamCount:3,registrationType:'salvagepilot_team_registration'});
  });
  const response=await onRequestPost({request:request({...payload(),turnstileToken:'private-security-token',websiteTrap:''}),env:configured});
  assert.equal(response.status,202);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const receipt=await response.json();
  assert.equal(receipt.registrationId,'private-review-id');
  assert.equal(receipt.subscriptionCount,3);assert.equal(receipt.totalUsers,7);assert.equal(receipt.estimatedMonthly,210);
  assert.deepEqual(receipt.teams.map(team=>team.estimatedMonthly),[60,120,30]);
  assert.equal(receipt.subscriptionsActive,false);assert.equal(receipt.paymentCollected,false);
  assert.equal(forwarded.businessName,'Big Sky Salvage LLC');
  assert.deepEqual(forwarded.teams,payload().teams);
  assert.equal(forwarded.requestId,payload().requestId);
  assert.ok(!('turnstileToken' in forwarded));assert.ok(!('websiteTrap' in forwarded));

});

test('Owner email may manage several teams; blank team email uses that contact',()=>{
  const input=payload();input.teams=input.teams.map(team=>({...team,email:''}));
  const record=validateRegistration(input);
  assert.deepEqual(record.teams.map(team=>team.email),Array(3).fill(input.email));
  assert.equal(registrationSummary(record).subscriptionCount,3);
});

test('Reject duplicate team names, invalid seats and client pricing/tenant overrides',()=>{
  for(const change of [
    value=>{value.teams[1].name=' sales   1 ';}, value=>{value.teams[0].users=0;},
    value=>{value.teams[0].users=1.5;}, value=>{value.teams[0].users=501;},
    value=>{value.teams[0].users='3';},value=>{value.teams=[];},
    value=>{value.teams=Array(101).fill(value.teams[0]);},value=>{value.teams[0].email='invalid';},
    value=>{value.consent=false;},value=>{value.pricePerActiveUser=0;},value=>{value.tenant_id='other-business';},
    value=>{value.businessWebsite='javascript:alert(1)';},value=>{value.teams[0].name='Sales\nOne';},
  ]){const value=payload();change(value);assert.throws(()=>validateRegistration(value));}
});

test('One company can register many teams without packing them into directory notes',async t=>{
  const value=payload();value.teams=Array.from({length:25},(_,index)=>({name:`Sales ${index+1}`,email:`sales${index+1}@example.com`,users:index+1}));
  let saved;
  t.mock.method(globalThis,'fetch',async(url,options)=>{saved=JSON.parse(options.body);return Response.json({received:true,id:'many-teams',teamCount:25,registrationType:'salvagepilot_team_registration'});});
  const response=await onRequestPost({request:request(value),env:configured});
  assert.equal(response.status,202);assert.equal((await response.json()).subscriptionCount,25);
  assert.equal(saved.teams.length,25);assert.deepEqual(saved.teams,value.teams);assert.ok(!('notes' in saved));
});

test('No successful enrollment without configured durable persistence',async t=>{
  const calls=t.mock.method(globalThis,'fetch',()=>{throw Error('Must not send');});
  for(const env of [{},{USLN_PRIVATE_API_URL:'https://private.example'}, {...configured,USLN_PRIVATE_API_URL:'http://private.example'}, {...configured,USLN_PRIVATE_API_URL:'https://user:pass@private.example'}, {...configured,USLN_PRIVATE_API_URL:'not a URL'}]){
    assert.equal((await onRequestPost({request:request(),env})).status,503);
  }
  assert.equal(calls.mock.callCount(),0);
});

test('Queue errors and malformed acknowledgments do not produce success',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response('unavailable',{status:503}));
  assert.equal((await onRequestPost({request:request(),env:configured})).status,502);
  fetch.mock.mockImplementation(async()=>Response.json({received:true}));
  assert.equal((await onRequestPost({request:request(),env:configured})).status,502);
  fetch.mock.mockImplementation(async()=>{throw Error('timeout');});
  assert.equal((await onRequestPost({request:request(),env:configured})).status,502);
});

test('Security verification must succeed before the queue is called',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    return Response.json({success:false});
  });
  const env={...configured,TURNSTILE_SECRET_KEY:'test-only-secret'};
  assert.equal((await onRequestPost({request:request(),env})).status,403);
  assert.equal((await onRequestPost({request:request({...payload(),turnstileToken:'test-token'}),env})).status,403);
  assert.equal(fetch.mock.callCount(),1);
  fetch.mock.mockImplementation(async url=>String(url).includes('siteverify')?Response.json({success:true}):Response.json({received:true,id:'review-id',teamCount:3,registrationType:'salvagepilot_team_registration'}));
  assert.equal((await onRequestPost({request:request({...payload(),turnstileToken:'test-token'}),env})).status,202);
});

test('Reject cross-origin, wrong content type, oversized and malformed requests',async()=>{
  assert.equal((await onRequestPost({request:request(payload(),{origin:'https://other.example'}),env:configured})).status,403);
  assert.equal((await onRequestPost({request:request(payload(),{origin:'bad origin'}),env:configured})).status,403);
  assert.equal((await onRequestPost({request:request(payload(),{'Content-Type':'text/plain'}),env:configured})).status,415);
  assert.equal((await onRequestPost({request:request({...payload(),businessName:'大'.repeat(40000)}),env:configured})).status,413);
  assert.equal((await onRequestPost({request:request(null),env:configured})).status,422);
});
