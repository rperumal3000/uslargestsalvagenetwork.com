import React from 'react';
import {createRoot} from 'react-dom/client';
import {QuoteLeadForm} from './QuoteLeadForm';
import './seo-form.css';

const mount=document.getElementById('seo-lead-form');
if(mount){
 let values:Record<string,string>={};
 try{values=JSON.parse(mount.dataset.context||'{}')}catch{}
 const parts=JSON.parse(document.getElementById('seo-part-choices')?.textContent||'[]') as string[];
 createRoot(mount).render(<QuoteLeadForm initialValues={values} parts={parts}
   catalogUrl="/parts-vehicle-catalog.json" allowEstimatedAvailability={false}/>);
}
for(const input of document.querySelectorAll<HTMLInputElement>('[data-directory-search]')){
 input.addEventListener('input',()=>{
  const scope=document.getElementById(input.dataset.directorySearch||'');
  if(!scope)return;
  const query=input.value.trim().toLocaleLowerCase();let count=0;
  for(const item of scope.querySelectorAll<HTMLElement>('[data-search-item]')){
   const match=(item.dataset.searchItem||item.textContent||'').toLocaleLowerCase().includes(query);
   item.hidden=!match;if(match)count++;
  }
  for(const group of scope.querySelectorAll<HTMLDetailsElement>('details')){
   const visible=!!group.querySelector('[data-search-item]:not([hidden])');
   group.hidden=!visible;if(query&&visible)group.open=true;
  }
  const status=document.getElementById(input.id+'-status');
  if(status)status.textContent=query?`${count} matching entries`:'Showing the complete directory';
 });
}
