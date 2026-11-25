import React,{useState} from 'react';
import {QuoteTurnstile,turnstileSiteKey} from './QuoteLeadForm';

const initial={businessName:'',city:'',state:'',country:'US',contactName:'',email:'',phone:'',relationship:'owner',businessWebsite:'',yardAddress:'',notes:'',websiteTrap:''};
export function ListingRequestForm(){
  const [values,setValues]=useState(initial);
  const [token,setToken]=useState('');
  const [busy,setBusy]=useState(false);
  const [consent,setConsent]=useState(false);
  const [status,setStatus]=useState('');
  const [failed,setFailed]=useState(false);
  const set=(name:keyof typeof initial,value:string)=>setValues(previous=>({...previous,[name]:value}));
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(turnstileSiteKey&&!token){setFailed(true);setStatus('Complete security verification.');return;}
    setBusy(true);setStatus('');setFailed(false);
    try{
      const response=await fetch('/api/listing-request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,consent,turnstileToken:token})});
      if(!response.ok)throw Error('Unable to submit your listing for review. Please try again later.');
      globalThis.window?.PilotCoreVisitor?.record("conversion",{form_id:"yard_listing",outcome:"listing_received"});
      setStatus('Your business details have been submitted for manual review. Submission does not guarantee publication.');
      setValues(initial);setConsent(false);
    }catch(error){globalThis.window?.PilotCoreVisitor?.record('form_error',{form_id:'yard_listing',outcome:'submission_failed'});setFailed(true);setStatus(error instanceof Error?error.message:'Unable to submit request');}
    finally{setBusy(false);}
  }
  const input=(label:string,name:keyof typeof initial,type='text',required=true)=><label key={name}>{label}<input type={type} required={required} value={values[name]} maxLength={180} onChange={event=>set(name,event.target.value)}/></label>;
  return <section id="list-your-yard" className="lead-section">
    <div className="lead-intro"><div className="eyebrow dark">BUSINESS DIRECTORY</div><h2>Request a salvage yard listing</h2><p>Authorized yard owners and representatives may request a free listing. Our team reviews identity and publication rights before any business appears in the directory.</p></div>
    <form data-activity-form="yard_listing" className="lead-form" onSubmit={submit}>
      <label className="lead-hp" aria-hidden="true">Website<input tabIndex={-1} value={values.websiteTrap} autoComplete="off" onChange={event=>set('websiteTrap',event.target.value)}/></label>
      <div className="lead-fields">
        {input('Business name','businessName')}
        {input('City','city')}
        {input('State / province','state')}
        <label>Country<select value={values.country} onChange={event=>set('country',event.target.value)}><option value="US">United States</option><option value="CA">Canada</option></select></label>
        {input('Contact name','contactName')}
        {input('Contact email','email','email')}
        {input('Contact phone','phone','tel')}
        <label>Relationship<select value={values.relationship} onChange={event=>set('relationship',event.target.value)}><option value="owner">Owner</option><option value="authorized-representative">Authorized representative</option></select></label>
        {input('Business website (optional)','businessWebsite','url',false)}
        {input('Yard address (optional)','yardAddress','text',false)}
        <label className="lead-wide">Additional information<textarea maxLength={2000} value={values.notes} onChange={event=>set('notes',event.target.value)}/></label>
      </div>
      <label><input type="checkbox" required checked={consent} onChange={event=>setConsent(event.target.checked)}/> I am authorized to request this listing and agree to be contacted for verification.</label>
      {turnstileSiteKey&&<QuoteTurnstile onToken={setToken}/>}
      <button className="cta lead-submit" type="submit" disabled={busy}>{busy?'Sending…':'Request listing review'}</button>
      <p className={'lead-status'+(failed?' lead-error':'')} role={failed?'alert':'status'} aria-live="polite">{status}</p>
    </form>
  </section>;
}


