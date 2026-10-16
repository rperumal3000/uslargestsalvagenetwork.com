import React,{useEffect,useRef,useState} from 'react';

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


const parts=['Engine','Transmission','ABS Module','Transfer Case','Axle Assembly','Airbag','Steering Column','Driveshaft','Wheel','Headlight','Radiator','A/C Compressor','Door','Bumper','Other'];
const currentYear=new Date().getFullYear()+1;
type VehicleRow={make:string;model?:string;models?:string[]};
type LeadCatalog={vehicles?:VehicleRow[];make_models?:VehicleRow[]};
export function QuoteLeadForm(){
  const [step,setStep]=useState(1);
  const [vehicleMap,setVehicleMap]=useState<Record<string,string[]>>({});
  const [catalogError,setCatalogError]=useState('');
  useEffect(()=>{let mounted=true;fetch('/api/vehicle-catalog').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json() as Promise<LeadCatalog>}).then(data=>{if(!mounted)return;const map:Record<string,Set<string>>={};for(const row of data.vehicles||data.make_models||[]){const make=String(row.make||'').trim();if(!make)continue;map[make]??=new Set();for(const value of Array.isArray(row.models)?row.models:[row.model].filter(Boolean) as string[]){map[make].add((String(value).toLowerCase().startsWith(make.toLowerCase()+' ')?String(value).slice(make.length+1):String(value)).trim());}}setVehicleMap(Object.fromEntries(Object.entries(map).map(([make,models])=>[make,[...models].sort()])))}).catch(()=>{if(mounted)setCatalogError('Vehicle catalog unavailable. Please try again shortly.')});return()=>{mounted=false}},[]);
  const [busy,setBusy]=useState(false);
  const [turnstileToken,setTurnstileToken]=useState('');
  const [status,setStatus]=useState('');
  const [values,setValues]=useState<Record<string,string>>(()=>{const p=new URLSearchParams(window.location.search);return {partType:p.get('part')||'',make:p.get('make')||'',model:p.get('model')||'',year:p.get('year')||''};});
  const set=(key:string,value:string)=>{setStatus('');setValues(old=>({...old,[key]:value,...(key==='make'?{model:''}:{})}));};
  const field=(label:string,key:string,type='text',required=true,options?:string[])=> <label key={key}>{label}{options?<select required={required} value={values[key]||''} onChange={e=>set(key,e.target.value)}><option value="">Select {key==='partType'?'part':label.toLowerCase()}</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select>:<input required={required} type={type} value={values[key]||''} onChange={e=>set(key,e.target.value)} maxLength={key==='vin'?17:120}/>}</label>;
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    if(!/^\\d{5}$/.test(values.zip||'')){setStatus('Enter a valid 5-digit US delivery ZIP.');return;}
    if(values.vin && (values.vin.length<11||values.vin.length>17)){setStatus('VIN must be 11 to 17 characters.');return;}
    if(turnstileSiteKey&&!turnstileToken){setStatus('Complete security verification first.');return;}
    setStatus('');setBusy(true);
    try{
      const response=await fetch('/api/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,turnstileToken,website:values.website||'',landingPage:window.location.pathname,submittedAt:new Date().toISOString()})});
      if(!response.ok)throw new Error('Submission is currently unavailable. Please email sales3@bigskysalvage.com.');
      setStatus('Your quote request was received. We will contact you about your part request.');setValues({});setStep(1);
    }catch(err){setStatus(err instanceof Error?err.message:'Unable to send request. Please try again.');}
    finally{setBusy(false);}
  };
  return <section id="quote" className="lead-section"><div className="lead-intro"><div className="eyebrow dark">FREE USED PARTS QUOTE</div><h2>Find the right used auto part</h2><p>Tell us about your vehicle and the part you need. Our parts team will follow up with availability and a quote.</p></div><form className="lead-form bigsky-quote" onSubmit={submit}><div className="bigsky-form-heading"><div className="eyebrow dark">FAST PARTS REQUEST</div><h2>Get Your Free Quote</h2><p>Tell us what you drive and which part you need. We will check compatibility and availability before quoting.</p></div><div className="lead-step">Step {step} of 2</div><label className="lead-hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={values.website||''} onChange={e=>set('website',e.target.value)}/></label>{step===1?<><div className="lead-fields">{field('Part needed','partType','text',true,parts)}{field('Make','make','text',true,Object.keys(vehicleMap).sort())}{field('Model','model','text',true,vehicleMap[values.make]||[])}{field('Model year','year','text',true,Array.from({length:currentYear-1900+1},(_,i)=>String(currentYear-i)))}</div><button type="button" className="cta lead-submit" onClick={()=>{if(values.partType&&values.make?.trim()&&values.model?.trim()&&values.year)setStep(2);else setStatus('Select the part, make, model, and year to continue.')}}>Continue</button></>:<><p className="lead-summary">{values.year} {values.make} {values.model} — {values.partType}</p><div className="lead-fields">{field('First name','firstName')}{field('Last name','lastName')}{field('Phone','phone','tel')}{field('Email','email','email')}{field('Delivery ZIP','zip')}{field('VIN (optional)','vin','text',false)}<label className="lead-wide">Additional details<textarea value={values.notes||''} onChange={e=>set('notes',e.target.value)} maxLength={2000} rows={3}/></label></div>{turnstileSiteKey&&<QuoteTurnstile onToken={setTurnstileToken}/>}<div className="lead-actions"><button className="cta lead-submit" disabled={busy} type="submit">{busy?'Sending…':'Get Exact Price & Availability'}</button><button className="lead-back" type="button" onClick={()=>{setStep(1);setStatus('')}}>Back</button></div><small>By submitting, you agree that USLN may contact you about this request. No purchase is required.</small></>}<p className="lead-status" role="status" aria-live="polite">{status||catalogError}</p></form></section>;
}
