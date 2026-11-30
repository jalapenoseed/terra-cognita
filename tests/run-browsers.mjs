import {spawnSync} from 'node:child_process';
const suites=['browser'];
if((process.env.BROWSER||'chromium')==='chromium')suites.push('journeys','lingua-browser','field-trips-browser');
for(const test of suites){const child=spawnSync(process.execPath,['tests/'+test+'.mjs'],{stdio:'inherit'});if(child.status!==0)process.exit(child.status||1)}
