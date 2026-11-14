const SITE='https://www.uslargestsalvagenetwork.com';
const escapeXml=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
function locations(xml:string){return [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(m=>m[1].trim().replace(/&amp;/g,'&'));}
export function mergeSitemapIndexes(base:string,teams:string){
 if(!/<sitemapindex\b/.test(base))return base;
 const urls=new Set(locations(base));
 if(/<sitemapindex\b/.test(teams))for(const value of locations(teams)){
  try{const url=new URL(value);if(url.origin===SITE&&url.pathname.endsWith('/sitemap.xml')&&!url.search&&!url.hash)urls.add(url.toString());}catch{}
 }
 return '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...urls].sort().map(url=>'<sitemap><loc>'+escapeXml(url)+'</loc></sitemap>').join('')+'</sitemapindex>';
}
