import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => fs.statSync(path.join("dist", f)).isFile() && f !== "sw.js")
  .sort();
const version = crypto.createHash("sha256");
files.forEach((f) => version.update(fs.readFileSync(path.join("dist", f))));
fs.writeFileSync(
  "dist/sw.js",
  `const prefix='tc-'+self.registration.scope+'-', name=prefix+'${version.digest("hex").slice(0, 12)}';
const files=${JSON.stringify(files.map((f) => "./" + f))};
self.addEventListener('install',event=>event.waitUntil(caches.open(name).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;event.respondWith(caches.open(name).then(async cache=>{if(event.request.mode==='navigate')return (await cache.match('./index.html'))||fetch(event.request);return (await cache.match(event.request))||fetch(event.request)}))});`,
);
