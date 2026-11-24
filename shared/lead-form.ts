/** Canonical, yard-independent customer lead rules for PilotCore sites. */
import soldParts from '../data/sold-parts.json';
export type VehicleSelection={partType:string;make:string;model:string;year:string};
export type InventoryAvailability={units:number;locations:number;confirmedAt:string};
export type AvailabilityEstimate={units:number;locations:number};
/** BigSky's display ranges. These values are illustrative, never stock data. */
export function randomAvailabilityEstimate(random:()=>number=Math.random):AvailabilityEstimate {
  return {units:1+Math.floor(random()*12),locations:1+Math.floor(random()*5)};
}
export type AvailabilityLookup=(selection:VehicleSelection,signal:AbortSignal)=>Promise<InventoryAvailability|null>;
export const defaultParts:string[]=soldParts;
export const attributionKeys=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','gbraid','wbraid','fbclid','msclkid','google_ads_account_id','google_ads_campaign_id','google_ads_ad_group_id','google_ads_ad_id','keyword','matchtype','device','network'] as const;
export function validAvailability(value:InventoryAvailability|null,now=Date.now()):value is InventoryAvailability {
  if(!value)return false;
  const age=now-Date.parse(value.confirmedAt);
  return Number.isInteger(value.units)&&value.units>=0&&Number.isInteger(value.locations)&&value.locations>=0&&value.locations<=value.units&&age>=0&&age<=15*60*1000;
}
export function contactError(values:Record<string,string>):string {
  if(!/^\d{5}$/.test(values.zip||''))return 'Enter a valid 5-digit US delivery ZIP.';
  if(!/^\+?[\d\s().-]{7,25}$/.test(values.phone||'')||(values.phone||'').replace(/\D/g,'').length<10)return 'Enter a valid phone number with area code.';
  if(values.vin&&!/^[A-HJ-NPR-Z0-9]{11,17}$/i.test(values.vin))return 'VIN must contain 11 to 17 letters and numbers, excluding I, O and Q.';
  return '';
}
export function captureAttribution(search:string):Record<string,string>{
  const params=new URLSearchParams(search),result:Record<string,string>={};
  for(const key of attributionKeys){
    let value=params.get(key)?.slice(0,180)||'';
    try {
      if(value){if(!localStorage.getItem('sp_first_'+key))localStorage.setItem('sp_first_'+key,value);sessionStorage.setItem('sp_last_'+key,value);}
      else value=sessionStorage.getItem('sp_last_'+key)||localStorage.getItem('sp_first_'+key)||'';
    }catch{/* Storage can be disabled; current URL attribution still works. */}
    if(value)result[key]=value.slice(0,180);
  }
  return result;
}

/** First entry page and external referrer survive navigation between USLN pages.
 * Browser privacy controls may suppress referrers; never infer organic search from
 * an empty referrer. This is lead-level attribution, not a ranking measurement.
 */
export type VisitAttribution={first_landing_page:string;first_referrer:string;traffic_channel:string};
export function classifyTraffic(referrer:string,attribution:Record<string,string>,siteOrigin:string):string{
  const medium=(attribution.utm_medium||'').toLowerCase();
  if(['cpc','ppc','paid','paid_search','display','paid_social','retargeting'].includes(medium)
    ||['gclid','gbraid','wbraid','msclkid'].some(key=>Boolean(attribution[key])))return 'Paid';
  const source=(attribution.utm_source||'').toLowerCase();
  if(['google_maps','google_business_profile','google_business','gbp'].includes(source) || (source==='google' && ['maps','gbp','google_business_profile'].includes(medium)))return 'Google Maps / Business Profile';
  try{
    const incoming=new URL(referrer);
    if(incoming.hostname==='maps.google.com' || incoming.hostname==='maps.app.goo.gl' || ((incoming.hostname==='google.com'||incoming.hostname==='www.google.com') && /^\/maps(?:\/|$)/.test(incoming.pathname)))return 'Google Maps / Business Profile';
  }catch{}
  if(medium==='organic')return 'Organic Search';
  if(attribution.utm_source||medium)return 'Campaign / Other';
  try{
    if(!referrer)return 'Direct / Unknown';
    const incoming=new URL(referrer),current=new URL(siteOrigin);
    if(incoming.hostname.replace(/^www\./,'')===current.hostname.replace(/^www\./,''))return 'Direct / Unknown';
    if(/(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.com|duckduckgo\.com|baidu\.com|yandex\.[a-z.]+)$/.test(incoming.hostname))return 'Organic Search';
    return 'Referral';
  }catch{return 'Direct / Unknown';}
}
export function captureVisitAttribution(search:string,referrer:string,href:string,attribution:Record<string,string>):VisitAttribution{
  const firstLanding=(href||'').slice(0,500),externalReferrer=(referrer||'').slice(0,500);
  let siteOrigin='https://www.uslargestsalvagenetwork.com';
  try{siteOrigin=new URL(href).origin;}catch{/* Test environments and restricted browsers may omit the full URL. */}
  const key='usln_first_visit_attribution_v1';
  try{
    const saved=sessionStorage.getItem(key);
    if(saved){
      const parsed=JSON.parse(saved) as VisitAttribution;
      if(parsed&&typeof parsed.first_landing_page==='string'&&typeof parsed.first_referrer==='string'
        &&typeof parsed.traffic_channel==='string')return parsed;
    }
  }catch{/* Storage disabled; capture this page without breaking lead submission. */}
  const result={first_landing_page:firstLanding,first_referrer:externalReferrer,
    traffic_channel:classifyTraffic(externalReferrer,attribution,siteOrigin)};
  try{sessionStorage.setItem(key,JSON.stringify(result));}catch{}
  return result;
}
