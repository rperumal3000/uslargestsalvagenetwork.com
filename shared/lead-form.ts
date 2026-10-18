/** Canonical, yard-independent customer lead rules for PilotCore sites. */
export type VehicleSelection={partType:string;make:string;model:string;year:string};
export type InventoryAvailability={units:number;locations:number;confirmedAt:string};
export type AvailabilityEstimate={units:number;locations:number};
/** BigSky's display ranges. These values are illustrative, never stock data. */
export function randomAvailabilityEstimate(random:()=>number=Math.random):AvailabilityEstimate {
  return {units:1+Math.floor(random()*12),locations:1+Math.floor(random()*5)};
}
export type AvailabilityLookup=(selection:VehicleSelection,signal:AbortSignal)=>Promise<InventoryAvailability|null>;
export const defaultParts=['Engine','Transmission','ABS Module','Transfer Case','Axle Assembly','Airbag','Steering Column','Driveshaft','Wheel','Headlight','Radiator','A/C Compressor','Door','Bumper','Other'];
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
