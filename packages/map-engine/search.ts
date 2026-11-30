import type {Country,Pair} from '../../apps/web/types';
export type AtlasResult={c:Country;label:string;detail:string;pt:Pair;city:boolean};
const normalize=(value:string)=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en').replace(/[’'\-.,]/g,' ').replace(/\s+/g,' ').trim();
export function atlasIndex(countries:Country[]){
 const places:{item:AtlasResult;names:string[]}[]=[];
 for(const c of countries){
   const add=(label:string,detail:string,pt:Pair,city:boolean,aliases:string[]=[])=>
     places.push({item:{c,label,detail,pt,city},names:[...new Set([label,...aliases].filter(Boolean).map(normalize))]});
   add(c.name,c.subregion||c.region,c.center,false,[c.officialName,c.id,c.iso2,...Object.values(c.nativeNames||{})]);
   const cities=new Set<string>();
   for(const city of c.cities){const key=normalize(city.name);if(!key||cities.has(key))continue;cities.add(key);add(city.name,c.name,city.center,true)}
   for(const name of c.capital)if(!cities.has(normalize(name)))add(c.name,name+' · capital',c.center,false,[name]);
 }
 return places;
}
export function searchAtlas(index:ReturnType<typeof atlasIndex>,value:string,limit=9){
 const q=normalize(value);if(!q)return [];
 return index.flatMap(({item,names})=>{const best=Math.min(...names.map(name=>name===q?0:name.startsWith(q)?1:name.includes(q)?2:Infinity));return Number.isFinite(best)?[{item,score:best}]:[]}).sort((a,b)=>a.score-b.score||Number(a.item.city)-Number(b.item.city)||a.item.label.localeCompare(b.item.label)).slice(0,limit).map(r=>r.item);
}
