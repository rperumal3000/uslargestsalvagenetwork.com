import React,{useEffect,useState} from 'react';
import{createRoot}from'react-dom/client';
import{Search,MapPin,Warehouse,ShieldCheck,Star,ExternalLink,ArrowRight}from'lucide-react';
import{yards,type ListingTier,type Yard}from './data/yards';
import './styles.css';
function App(){
const[query,setQuery]=useState('');
const [liveYards,setLiveYards]=useState<Yard[]>(yards);
useEffect(()=>{
  const base=import.meta.env.VITE_USLN_PUBLIC_API_BASE as string | undefined;
  if(!base) return;
  const controller=new AbortController();
  const refresh=async()=>{
    try{
      const response=await fetch(base.replace(/\\/$/,'')+'/api/v1/public/usln/listing-tiers',{signal:controller.signal});
      if(!response.ok)return;
      const payload=await response.json() as {yards?:{id:string;tier:ListingTier}[]};
      if(!Array.isArray(payload.yards))return;
      const tiers=new Map(payload.yards.filter(y=>y&&['free','participating','preferred'].includes(y.tier)).map(y=>[y.id,y.tier]));
      setLiveYards(yards.map(y=>({...y,tier:tiers.get(y.id)??y.tier})));
    }catch{/* Retain published baseline while endpoint is unavailable. */}
  };
  void refresh();
  const timer=window.setInterval(()=>void refresh(),60000);
  return()=>{controller.abort();window.clearInterval(timer)};
},[]);
const[tier,setTier]=useState<'all'|ListingTier>('all');
const[page,setPage]=useState(window.location.pathname.startsWith('/salvagepilot')?'salvagepilot':'directory');
const filtered=liveYards.filter(y=>(tier==='all'||y.tier===tier)&&[y.name,y.city,y.state].some(v=>v.toLowerCase().includes(query.toLowerCase())));
const change=(next:string)=>{window.history.pushState({},'',next);setPage(next.startsWith('/salvagepilot')?'salvagepilot':'directory');window.scrollTo(0,0)};
return <><header className="site-header"><div className="wrap nav"><a href="/" onClick={e=>{e.preventDefault();change('/')}} className="brand"><Warehouse size={28}/> <span>USLN<small>US Largest Salvage Network</small></span></a><nav><a href="/#yards" onClick={e=>{e.preventDefault();change('/');setTimeout(()=>document.getElementById('yards')?.scrollIntoView(),0)}}>Find Yards</a><a href="/salvagepilot" onClick={e=>{e.preventDefault();change('/salvagepilot')}}>SalvagePilot</a></nav></div></header>{page==='directory'?<><section className="hero"><div className="wrap"><div className="eyebrow">THE NATIONAL SALVAGE YARD DIRECTORY</div><h1>Find salvage yards across America.</h1><p>Search auto recyclers, used-parts suppliers and salvage yards. Every verified yard belongs here — no software subscription required.</p><div className="search"><Search/><input aria-label="Search salvage yards" placeholder="Search yard name, city or state" value={query} onChange={e=>setQuery(e.target.value)}/><a href="#yards" className="cta">Find yards <ArrowRight size={16}/></a></div></div></section><main className="wrap"><section className="stats"><div><strong>Nationwide directory</strong><span>Independent and participating yards</span></div><div><strong>Free to search</strong><span>Discover yards without a subscription</span></div><div><strong>List your business</strong><span>Claim and maintain your details</span></div></section><section id="yards"><div className="section-head"><div><div className="eyebrow dark">EXPLORE THE NETWORK</div><h2>Salvage yard directory</h2></div></div><div className="filters" aria-label="Listing category filters">{(['all','preferred','participating','free'] as const).map(t=><button key={t} type="button" aria-pressed={tier===t} className={tier===t?'selected':''} onClick={()=>setTier(t)}>{t==='all'?'All yards':t.charAt(0).toUpperCase()+t.slice(1)}</button>)}</div>{filtered.length?<div className="yard-grid">{filtered.map(y=><article className="yard" key={y.id}><div className="yard-icon"><Warehouse/></div><span className={'tier '+y.tier}>{y.tier}</span><h3>{y.name}</h3><p><MapPin size={15}/>{y.city}, {y.state}</p>{y.website&&<a href={y.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={14}/></a>}</article>)}</div>:<div className="empty"><Warehouse size={38}/><h3>No verified yard listings loaded yet</h3><p>Our directory import and verification process is being prepared. We won't show invented businesses.</p></div>}</section><section className="three"><article><Star/><h3>Preferred yards</h3><p>Featured placement for our owned yards and paid directory partners.</p></article><article><ShieldCheck/><h3>Participating yards</h3><p>Yards that receive qualifying purchase orders through SalvagePilot.</p></article><article><Warehouse/><h3>Free listings</h3><p>Validated salvage yards included in the national directory.</p></article></section><section className="promotion"><div><div className="eyebrow">FOR SALVAGE BUSINESSES</div><h2>Run your business with SalvagePilot.</h2><p>Fully loaded operations software. 60 days free, then $30 per active user per month, billed separately by sales team.</p></div><a href="/salvagepilot" onClick={e=>{e.preventDefault();change('/salvagepilot')}} className="cta light">Explore SalvagePilot <ArrowRight size={16}/></a></section></main></>:<main className="wrap product"><div className="eyebrow dark">SALVAGEPILOT · POWERED BY PILOTCORE</div><h1>One platform to run your salvage business.</h1><p>Manage leads, quotes, orders, purchases, inventory, communications, and team-level financial reporting with a full-featured SaaS system.</p><div className="pricing"><span>Fully loaded plan</span><h2>$30 <small>/ active user / month</small></h2><strong>First 60 days free</strong><p>Each sales team has its own subscription. Multiple Business Owners can view performance across teams within the same yard tenant.</p><div className="notice">Self-service signup and checkout are being implemented. No payments are accepted on this page yet.</div></div></main>}<footer><div className="wrap foot"><strong>US Largest Salvage Network</strong><span>Salvage yard directory and SalvagePilot SaaS</span><span>© {new Date().getFullYear()} USLN</span></div></footer></>}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
