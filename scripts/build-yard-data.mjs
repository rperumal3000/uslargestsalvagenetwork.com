import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const national='data/all-free-yards.json';
const source=fs.existsSync(national)?national:'data/florida-free-yards.json';
const result=spawnSync(process.execPath,['scripts/import-yards.mjs',source],{stdio:'inherit'});
if(result.error)throw result.error;
process.exit(result.status??1);
