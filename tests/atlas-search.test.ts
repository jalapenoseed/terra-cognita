import {it,expect} from 'vitest';
import fs from 'node:fs';
import {atlasIndex,searchAtlas} from '../packages/map-engine/search';
import {decodeLink,linkTo} from '../apps/web/navigation';
const countries=JSON.parse(fs.readFileSync('content/world.json','utf8')).countries;
const index=atlasIndex(countries);
it('finds accented city names, native names, and stable country IDs',()=>{
 for(const [query,id] of [['sao paulo','BRA'],['日本','JPN'],['NAM','NAM'],['Paris','FRA']]){
   expect(searchAtlas(index,query)[0].c.id).toBe(id)
 }
 expect(searchAtlas(index,'sao paulo')[0].city).toBe(true);
 expect(searchAtlas(index,'??!!')).toEqual([]);
});
it('preserves shareable country links and validates unknown screen names',()=>{
 expect(decodeLink(linkTo({screen:'country',id:'NAM'}))).toEqual({screen:'country',id:'NAM'});
 expect(decodeLink('#invalid/<')).toEqual({screen:'atlas',id:'JPN'});
});
