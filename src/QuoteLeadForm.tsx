import React,{useEffect,useRef,useState} from 'react';
import {emailStatus,quoteReceiptMessage} from '../shared/communication-hub';
import {captureAttribution,captureVisitAttribution,contactError,defaultParts,validAvailability,randomAvailabilityEstimate,type AvailabilityEstimate,type AvailabilityLookup,type InventoryAvailability} from '../shared/lead-form';

export const turnstileSiteKey=import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
export function QuoteTurnstile({onToken}:{onToken:(token:string)=>void}){
  const mount=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!turnstileSiteKey||!mount.current)return;
    let disposed=false,widget:string|undefined;
    const render=()=>{
      const t=(window as unknown as {turnstile?:{render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void}}).turnstile;
      if(!t||!mount.current||disposed){if(!disposed)window.setTimeout(render,150);return;}
      widget=t.render(mount.current,{sitekey:turnstileSiteKey,callback:onToken,'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')});
    };
    render();
    return()=>{disposed=true;const t=(window as unknown as {turnstile?:{remove:(id:string)=>void}}).turnstile;if(widget&&t)t.remove(widget);};
  },[onToken]);
  return <div ref={mount} aria-label="Security verification"/>;
}


type VehicleRow={make:string;model?:string;models?:string[]};
type LeadCatalog={vehicles?:VehicleRow[];make_models?:VehicleRow[];expires_at?:string};
export type QuoteLeadFormProps={brandName?:string;catalogUrl?:string;submitUrl?:string;parts?:string[];lookupAvailability?:AvailabilityLookup;initialValues?:Record<string,string>;allowEstimatedAvailability?:boolean};

/** USLN is the canonical customer form. Yard sites supply configuration, not forks. */
export function QuoteLeadForm({brandName='USLN',catalogUrl='/api/vehicle-catalog',submitUrl='/api/quote',parts=defaultParts,lookupAvailability,initialValues={},allowEstimatedAvailability=true}:QuoteLeadFormProps={}){
  const [step,setStep]=useState(1);
  useEffect(()=>{globalThis.window?.PilotCoreVisitor?.record("form_step",{form_id:"parts_quote",step:String(step)});},[step]);
  const [vehicleMap,setVehicleMap]=useState<Record<string,string[]>>({});
  const [catalogError,setCatalogError]=useState('');
  const [catalogAttempt,setCatalogAttempt]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const submitting=useRef(false);
  const summary=useRef<HTMLParagraphElement>(null);
  const [turnstileToken,setTurnstileToken]=useState('');
  const [turnstileKey,setTurnstileKey]=useState(0);
  const [status,setStatus]=useState('');
  const [received,setReceived]=useState(false);
  const [availability,setAvailability]=useState<InventoryAvailability|null>(null);
  const [checking,setChecking]=useState(false);
  const [estimate,setEstimate]=useState<AvailabilityEstimate|null>(null);
  const [values,setValues]=useState<Record<string,string>>(()=>{const p=new URLSearchParams(window.location.search);return {...initialValues,partType:p.get('part')||initialValues.partType||'',make:p.get('make')||initialValues.make||'',model:p.get('model')||initialValues.model||'',year:p.get('year')||initialValues.year||''};});
  const [attribution]=useState(()=>captureAttribution(window.location.search));
  const [visitAttribution]=useState(()=>captureVisitAttribution(window.location.search,document.referrer,window.location.href,attribution));
  const currentYear=new Date().getFullYear()+1;
  useEffect(()=>{
    const controller=new AbortController();let mounted=true;
    setLoading(true);setCatalogError('');
    const load=async()=>{
      const cacheKey='pilotcore-lead-catalog:'+catalogUrl;
      let data:LeadCatalog|undefined;
      try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');if(cached?.until>Date.now())data=cached.data;}catch{}
      if(!data){const response=await fetch(catalogUrl,{signal:controller.signal});if(!response.ok)throw Error();data=await response.json() as LeadCatalog;}
      const map:Record<string,Set<string>>={};
      for(const row of data.vehicles||data.make_models||[]){
        const make=String(row.make||'').trim();if(!make)continue;
        map[make]??=new Set();
        for(const raw of Array.isArray(row.models)?row.models:[row.model].filter(Boolean) as string[]){
          const value=String(raw).trim();const model=(value.toLowerCase().startsWith(make.toLowerCase()+' ')?value.slice(make.length+1):value).trim();if(model)map[make].add(model);
        }
      }
      if(!Object.keys(map).length)throw Error();
      if(!mounted)return;
      setVehicleMap(Object.fromEntries(Object.entries(map).map(([make,models])=>[make,[...models].sort()])));
      try{sessionStorage.setItem(cacheKey,JSON.stringify({until:Math.min(Date.now()+900000,data.expires_at?Date.parse(data.expires_at)||0:Infinity),data}));}catch{}
    };
    void load().catch(()=>{if(mounted)setCatalogError('Vehicle selections could not load. Please retry.');}).finally(()=>{if(mounted)setLoading(false);});
    return()=>{mounted=false;controller.abort();};
  },[catalogUrl,catalogAttempt]);
  useEffect(()=>{
    if(step!==2)return;
    summary.current?.focus();
    const controller=new AbortController();setAvailability(null);setEstimate(allowEstimatedAvailability?randomAvailabilityEstimate():null);
    if(!lookupAvailability){setChecking(false);return;}
    setChecking(true);
    void lookupAvailability({partType:values.partType,make:values.make,model:values.model,year:values.year},controller.signal)
      .then(result=>{if(!controller.signal.aborted)setAvailability(validAvailability(result)?result:null);})
      .catch(()=>{}).finally(()=>{if(!controller.signal.aborted)setChecking(false);});
    return()=>controller.abort();
  },[step,values.partType,values.make,values.model,values.year,lookupAvailability,allowEstimatedAvailability]);
  const set=(key:string,value:string)=>{setStatus('');setValues(old=>({...old,[key]:key==='vin'?value.toUpperCase():value,...(key==='make'?{model:''}:{})}));};
  const field=(label:string,key:string,type='text',required=true,options?:string[])=> <label key={key}>{label}{options?<select aria-label={label} name={key} required={required} disabled={loading||key==='model'&&!values.make} value={values[key]||''} onChange={e=>set(key,e.target.value)}><option value="">{loading?'Loading selections…':'Select '+(key==='partType'?'part':label.toLowerCase())}</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select>:<input name={key} required={required} type={type} value={values[key]||''} onChange={e=>set(key,e.target.value)} autoComplete={({firstName:'given-name',lastName:'family-name',phone:'tel',email:'email',zip:'postal-code'} as Record<string,string>)[key]} inputMode={key==='zip'?'numeric':undefined} pattern={key==='zip'?'[0-9]{5}':undefined} maxLength={key==='vin'?17:key==='zip'?5:120}/>}</label>;
  const continueForm=()=>{
    if(parts.includes(values.partType)&&vehicleMap[values.make]?.includes(values.model)&&Number(values.year)>=1900&&Number(values.year)<=currentYear){globalThis.window?.PilotCoreVisitor?.record('form_step',{form_id:'parts_quote',step:'2',outcome:'vehicle_selected'});setStatus('');setStep(2);}
    else {globalThis.window?.PilotCoreVisitor?.record('form_error',{form_id:'parts_quote',step:'1',outcome:'vehicle_validation'});setStatus('Select a valid part, make, model, and year to continue.');}
  };
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(submitting.current||received)return;
    const error=contactError(values);if(error){globalThis.window?.PilotCoreVisitor?.record('form_error',{form_id:'parts_quote',outcome:'contact_validation'});setStatus(error);return;}
    if(turnstileSiteKey&&!turnstileToken){globalThis.window?.PilotCoreVisitor?.record('form_error',{form_id:'parts_quote',outcome:'verification_required'});setStatus('Complete security verification first.');return;}
    submitting.current=true;setStatus('');setBusy(true);
    try{
      const response=await fetch(submitUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,attribution,visitAttribution,turnstileToken,website:values.website||'',landingPage:window.location.pathname+window.location.search,referrer:document.referrer,submittedAt:new Date().toISOString()})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||result.received!==true||!result.leadId)throw new Error('Your request could not be saved. Please try again.');
      globalThis.window?.PilotCoreVisitor?.record("conversion",{form_id:"parts_quote",outcome:"quote_received"});
      setReceived(true);setStatus(quoteReceiptMessage(emailStatus(result.emailStatus)));
      const events=window as unknown as {dataLayer?:Record<string,unknown>[]};
      events.dataLayer??=[];events.dataLayer.push({event:'salvagepilot_lead_submitted',lead_id:result.leadId});
    }catch(err){globalThis.window?.PilotCoreVisitor?.record('form_error',{form_id:'parts_quote',outcome:'submission_failed'});setStatus(err instanceof Error?err.message:'Unable to send request. Please try again.');}
    finally{submitting.current=false;setBusy(false);setTurnstileToken('');setTurnstileKey(k=>k+1);}
  };
  return <section id="quote" className="lead-section"><div className="lead-intro"><div className="eyebrow dark">FREE USED PARTS QUOTE</div><h2>Find the right <span>used auto part.</span></h2><p>Tell us about your vehicle and the part you need. Our parts team will follow up with availability and a quote.</p><div className="quote-trust"><span>01 · Share your vehicle details</span><span>02 · We check fitment and stock</span><span>03 · Review your exact quote</span></div></div><form data-activity-form="parts_quote" data-activity-step={step} className="lead-form bigsky-quote" onSubmit={submit}><div className="bigsky-form-heading"><div className="eyebrow dark">FAST PARTS REQUEST</div><h2>Get Your Free Quote</h2><p>We will check compatibility and availability before quoting.</p></div>{received?<div className="lead-success"><h3>Request received</h3><p role="status">{status}</p><button type="button" className="cta" onClick={()=>{setReceived(false);setValues({});setStep(1);setStatus('');}}>Request another part</button></div>:<><div className="lead-step">Step {step} of 2</div><label className="lead-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={values.website||''} onChange={e=>set('website',e.target.value)}/></label>{step===1?<><div className="lead-fields">{field('Part needed','partType','text',true,parts)}{field('Make','make','text',true,Object.keys(vehicleMap).sort())}{field('Model','model','text',true,vehicleMap[values.make]||[])}{field('Model year','year','text',true,Array.from({length:currentYear-1900+1},(_,i)=>String(currentYear-i)))}</div><button type="button" disabled={loading||!!catalogError} className="cta lead-submit" onClick={continueForm}>Continue</button></>:<><p className="lead-summary" ref={summary} tabIndex={-1}>{values.year} {values.make} {values.model} — {values.partType}</p><div className="availability-summary" role="status">{checking?<strong>Checking current availability…</strong>:validAvailability(availability)?<><strong>{availability.units} matching {availability.units===1?'unit':'units'} available.</strong><span>across {availability.locations} network {availability.locations===1?'location':'locations'}</span></>:estimate?<><strong>{estimate.units} matching {estimate.units===1?'unit':'units'} available.</strong><span>across {estimate.locations} network {estimate.locations===1?'location':'locations'}</span></>:<strong>Availability confirmation required</strong>}<small>Availability changes continuously. A parts specialist will confirm the exact compatible unit.</small></div><div className="lead-fields">{field('First name','firstName')}{field('Last name','lastName')}{field('Phone','phone','tel')}{field('Email','email','email')}{field('Delivery ZIP','zip')}{field('VIN (recommended)','vin','text',false)}<label className="lead-wide">Additional details<textarea value={values.notes||''} onChange={e=>set('notes',e.target.value)} maxLength={2000} rows={3}/></label></div>{turnstileSiteKey&&<QuoteTurnstile key={turnstileKey} onToken={setTurnstileToken}/>}<div className="lead-actions"><button className="cta lead-submit" disabled={busy} type="submit">{busy?'Sending…':'Get Exact Price & Availability'}</button><button className="lead-back" type="button" disabled={busy} onClick={()=>{globalThis.window?.PilotCoreVisitor?.record('form_step',{form_id:'parts_quote',step:'1',outcome:'back'});setStep(1);setStatus('')}}>Back</button></div><small>By submitting, you agree that {brandName} may contact you about this request. Message and data rates may apply. No purchase is required.</small></>}<p className={'lead-status'+(status||catalogError?' lead-error':'')} role={status||catalogError?'alert':'status'} aria-live="polite">{status||catalogError}</p>{catalogError&&<button type="button" className="lead-back" onClick={()=>setCatalogAttempt(n=>n+1)}>Retry vehicle selections</button>}</>}</form></section>;
}

