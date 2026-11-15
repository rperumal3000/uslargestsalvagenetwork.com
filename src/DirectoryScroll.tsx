import {useLayoutEffect,useRef,type ReactNode} from 'react';

/** Keep ten complete entries visible even when descriptions wrap on a phone. */
export function DirectoryScroll({children,className,label,rowSelector='.yard-row'}:{children:ReactNode;className:string;label:string;rowSelector?:string}){
 const viewport=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const outer=viewport.current,inner=content.current;
  if(!outer||!inner)return;
  let frame=0;
  const measure=()=>{
   const tenth=inner.querySelectorAll<HTMLElement>(rowSelector)[9];
   const border=outer.offsetHeight-outer.clientHeight;
   const height=tenth?`${tenth.getBoundingClientRect().bottom-inner.getBoundingClientRect().top+border}px`:'none';
   if(outer.style.getPropertyValue('--directory-window-height')!==height)outer.style.setProperty('--directory-window-height',height);
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
  measure();
  const observer=new ResizeObserver(schedule);
  observer.observe(inner);observer.observe(outer);
  return()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[children,rowSelector]);
 return <div ref={viewport} className={className+' directory-scroll'} role="region" tabIndex={0} aria-label={label}><div ref={content}>{children}</div></div>;
}
