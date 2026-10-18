/** Editorial starter catalog. No asserted revenue/sales ranking or affiliation. */
export type BusinessCategory = 'reseller' | 'network' | 'directory' | 'supplier';
import additionalResellers from '../../data/additional-resellers.json';
export interface BusinessListing { id?:string; name:string; url?:string; description:string; category:BusinessCategory; city?:string; state?:string; phone?:string; }
const starterBusinesses:BusinessListing[] = [
  {name:'LKQ Online',url:'https://www.ebay.com/str/LKQonline',description:'Online storefront for recycled automotive parts',category:'reseller'},
  {name:'CarParts.com',url:'https://www.carparts.com',description:'Online replacement auto parts retailer; product availability varies',category:'reseller'},
  {name:'RockAuto',url:'https://www.rockauto.com',description:'Online auto parts catalog and retailer',category:'reseller'},
  {name:'Parts Geek',url:'https://www.partsgeek.com',description:'Online automotive parts retailer',category:'reseller'},
  {name:'eBay Motors',url:'https://www.ebay.com/b/Auto-Parts-and-Accessories/6028/bn_569479',description:'Marketplace featuring new and used auto parts from independent sellers',category:'reseller'},
  {name:'Buy Auto Parts',url:'https://www.buyautoparts.com',description:'Online replacement parts retailer',category:'reseller'},
  {name:'1A Auto',url:'https://www.1aauto.com',description:'Online automotive replacement parts retailer',category:'reseller'},
  {name:'Auto Parts Warehouse',url:'https://www.autopartswarehouse.com',description:'Automotive replacement parts shopping website',category:'reseller'},
  {name:'LKQ Corporation',url:'https://www.lkqcorp.com',description:'Automotive parts distribution and vehicle recycling business',category:'network'},
  {name:'Copart',url:'https://www.copart.com',description:'Online vehicle auction and remarketing platform',category:'network'},
  {name:'IAA',url:'https://www.iaai.com',description:'Vehicle auction and remarketing marketplace',category:'network'},
  {name:'Pick-n-Pull',url:'https://www.picknpull.com',description:'Self-service auto recycling yard network',category:'network'},
  {name:'Pull-A-Part',url:'https://www.pullapart.com',description:'Self-service used auto parts and recycling locations',category:'network'},
  {name:'Car-Part.com',url:'https://www.car-part.com',description:'Major recycled auto parts inventory search and yard network platform',category:'network'},
  {name:'PartsHotlines',url:'https://www.partshotlines.com',description:'Used auto parts locator and participating yard inventory search',category:'directory'},
  {name:'Row52',url:'https://www.row52.com',description:'Search tools for self-service auto recycling inventory and yards',category:'directory'},
  {name:'HollanderParts',url:'https://www.hollanderparts.com',description:'Recycled parts locating network',category:'directory'},
  {name:'Junkyard Atlas',url:'https://junkyardatlas.com/',description:'Independent online resource for finding salvage yards and junkyards; website availability may vary',category:'directory'},
  {name:'Junkyards Near Me',url:'https://www.junkyardsnearme.com',description:'Online salvage yard discovery resource',category:'directory'},
  {name:'Magna International',url:'https://www.magna.com',description:'Original-equipment automotive components and systems manufacturer; featured in a historical supplier ranking',category:'supplier'},
  {name:'ZF',url:'https://www.zf.com',description:'Original-equipment driveline, chassis and vehicle technologies supplier',category:'supplier'},
  {name:'Continental',url:'https://www.continental.com',description:'Original-equipment automotive systems and tire supplier',category:'supplier'},
  {name:'DENSO',url:'https://www.denso.com',description:'Original-equipment automotive technology and components supplier',category:'supplier'},
  {name:'Bosch',url:'https://www.bosch.com',description:'Automotive systems and component manufacturer serving vehicle makers',category:'supplier'}
];
export const businesses:BusinessListing[]=[...starterBusinesses,...additionalResellers as BusinessListing[]];

