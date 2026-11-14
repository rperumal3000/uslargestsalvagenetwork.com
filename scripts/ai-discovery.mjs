import fs from 'node:fs';
import path from 'node:path';
import {discoverPublicPages} from './static-sitemaps.mjs';
import {site} from './storefront-template.mjs';

// Optional discovery document. Robots, canonical pages and sitemaps remain authoritative.
export function generateAiDiscovery(dist){
 const pages=new Set(discoverPublicPages(dist));
 const groups=[
  ['Catalog and vehicle guides',[
   ['/auto-parts/','Auto parts','Part categories and buying guidance.'],
   ['/engine/','Used engines','Engine fitment and purchase considerations.'],
   ['/transmission/','Used transmissions','Transmission fitment and purchase considerations.'],
   ['/parts/','Part directory','Browse part guides.'],
   ['/makes/','Make and model directory','Browse vehicle guides and submit a parts request.']]],
  ['Locations and suppliers',[
   ['/cities/','City directory','City service-area guides with vehicle and part links; a city page does not establish a physical USLN location.'],
   ['/yards/','Salvage yard directory','Supplier directory; verify each listing and current stock directly.']]],
  ['Customer information',[
   ['/about/','About USLN','Publisher and business information.'],
   ['/used-auto-parts-buying-guide/','Buying guide','Fitment, delivery and order questions.'],
   ['/shipping-and-delivery/','Shipping and delivery','Freight receiving and delivery guidance.'],
   ['/warranty-and-returns/','Warranty and returns','Coverage depends on the written terms for the specific order.'],
   ['/terms-and-conditions/','Terms and conditions','Website and purchase terms.'],
   ['/privacy.html','Privacy policy','Information handling and privacy contacts.']]]
 ];
 const lines=['# US Largest Salvage Network (USLN)','',
  '> USLN provides a used automotive parts catalog, vehicle and part guides, supplier directories and customer parts requests.','',
  'Use the linked canonical page for the latest public details. A listed price is not proof of stock or fitment. Generic part images illustrate a category and do not identify the exact unit. Confirm specifications, availability, delivery and written purchase terms for the particular order.','',
  '## Live catalog','',
  `- [USLN parts shop](${site}/shop): Search the master catalog and review product details.`,
  `- [Product sitemap](${site}/shop/sitemap.xml): Current canonical product URLs, updated from the live catalog.`,
  `- [Master sitemap](${site}/sitemap.xml): Discovers public static pages and current product and team sitemap feeds.`,
  `- [Crawler rules](${site}/robots.txt): Public crawling rules; private application APIs remain excluded.`];
 for(const [heading,links] of groups){
  const available=links.filter(([route])=>pages.has(site+route));
  if(available.length)lines.push('',`## ${heading}`,'',...available.map(([route,label,description])=>`- [${label}](${site+route}): ${description}`));
 }
 lines.push('','## Interpretation','',
  'Vehicle, city and category guides describe browsing and service areas. They are not real-time inventory, an endorsement of a supplier, or a guarantee of delivery or warranty coverage. Product pages and written order documents govern the specific offer.',
  'This optional discovery file supplements public pages and sitemaps. It does not grant access to private data or override crawler rules.','');
 const result=lines.join('\n');fs.writeFileSync(path.join(dist,'llms.txt'),result);return result;
}
