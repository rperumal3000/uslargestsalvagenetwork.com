/**
 * Create a canonical ID registration payload from directory yards approved by default.
 * Produces a local JSON artifact. Never sends tokens or updates production.
 */
import fs from 'node:fs';
import path from 'node:path';
const input=process.argv[2]||'src/data/yards.generated.json';
const output=process.argv[3]||'reports/usln-yard-seed.json';
const yards=JSON.parse(fs.readFileSync(input,'utf8'));
if(!Array.isArray(yards))throw Error('Expected yard array');
const ids=new Set();
const approved=yards.filter(y=>y.approvedForPublication!==false && y.declined!==true).map(y=>{
  if(!y.id||!y.name||!y.city||!y.state||!['US','CA'].includes(y.country))throw Error('Incomplete canonical yard');
  if(ids.has(y.id))throw Error('Duplicate canonical yard id '+y.id);
  ids.add(y.id);
  return {id:y.id,name:y.name,city:y.city,state:y.state,country:y.country,approvedForPublication:true,verified:y.verified===true};
});
if(approved.length===0)throw Error('No directory yard IDs to seed; do not use synthetic examples');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify({yards:approved},null,2)+'\n');
console.log('Prepared',approved.length,'default-approved canonical yard IDs at',output);
