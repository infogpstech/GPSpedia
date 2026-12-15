import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=await readFile(resolve(root,'JS/Frontend/offline.js'),'utf8');
function cut(startMarker,endMarker){
 const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start+startMarker.length);
 assert.ok(start>=0&&end>start,'Cambió un marcador de persistencia offline auditado.');
 assert.equal(source.indexOf(startMarker,start+startMarker.length),-1,'Marcador duplicado: '+startMarker);
 return source.slice(start,end);
}
const generationCode=cut('const CATALOG_GENERATION_MANIFEST_KEY =','/** Guarda snapshot y cursor en una transacción;');
const cacheCode=cut('const CATALOG_FALLBACK_CACHE_NAME =','const CATALOG_SYNC_CURSOR_KEY =');
const transactionCode=cut('const CATALOG_SYNC_CURSOR_KEY =','/**\n * Indexa una colección catalogal');
const code=(generationCode+cacheCode+transactionCode).replace(/export\s+(?=(?:async\s+)?function)/g,'');

function clone(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));}
function createDatabase(){
 const stores=new Map([['catalog',new Map()]]);
 const db={
  objectStoreNames:{contains:name=>stores.has(name)},
  createObjectStore(name){const map=new Map();stores.set(name,map);return {indexNames:{contains:()=>false},createIndex:()=>{}};},
  transaction(names,mode){
   let aborted=false;
   const tx={error:null,abort(){aborted=true;},objectStore(name){
    const map=stores.get(name);assert.ok(map,'No existe el almacén '+name);
    return {
     transaction:tx,
     get(key){
      const request={transaction:tx};
      queueMicrotask(()=>{request.result=clone(map.get(key));request.onsuccess?.({target:request});});
      return request;
     },
     getAllKeys(){
      const request={transaction:tx};
      queueMicrotask(()=>{request.result=Array.from(map.keys());request.onsuccess?.({target:request});});
      return request;
     },
     put(value,key){map.set(key,clone(value));return {transaction:tx};},
     delete(key){map.delete(key);return {transaction:tx};}
    };
   }};
   setTimeout(()=>{if(aborted)tx.onabort?.({target:tx});else tx.oncomplete?.({target:tx});},0);
   return tx;
  }
 };
 return {db,stores};
}
class MemoryCache{
 constructor(){this.entries=new Map();this.putLog=[];this.failPath=null;}
 async match(key){const response=this.entries.get(String(key));return response?response.clone():undefined;}
 async put(key,response){
  const path=String(key);this.putLog.push(path);
  if(this.failPath&&path.includes(this.failPath))throw new Error('simulated CacheStorage write failure');
  this.entries.set(path,response.clone());
 }
}
function catalog(category='Sedan',image='old'){
 return {
  cortes:[{id:'c1',categoria:category}],tutoriales:[{ID:'t1',title:'Tutorial'}],
  relay:[{ID:'r1',title:'Relay'}],logos:[{id:'l1',title:'Logo'}],
  cortesPhysical:[{id:'c1',image}],categoryCounts:{[category]:1},sortedCategories:[category]
 };
}
function harness(){
 const {db,stores}=createDatabase(),cache=new MemoryCache();
 const context={
  CATALOG_SNAPSHOT_COLLECTIONS:['cortes','tutoriales','relay','logos'],
  CATALOG_GENERATION_COLLECTIONS:['cortes','tutoriales','relay','logos','cortesPhysical'],
  isCompleteCatalogSnapshot:value=>!!value&&['cortes','tutoriales','relay','logos'].every(key=>Array.isArray(value[key])),
  areCatalogCollectionsEqual:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
  stableCatalogValue:value=>JSON.stringify(value),
  initDB:async()=>db,
  cacheItemImages:()=>Promise.resolve(),
  caches:{open:async()=>cache},
  Response,location:{origin:'https://gps.test'},
  console:{warn:()=>{},error:()=>{}}
 };
 vm.runInNewContext(code,context,{filename:'offline-catalog-persistence-audited-blocks.js'});
 return {api:context,db,stores,cache};
}

test('CATALOG IDB: guarda y reconstruye snapshot completo junto con cursor',async()=>{
 const h=harness(),data=catalog();
 const saved=await h.api.saveCatalogWithCursor(data,41);
 assert.equal(saved.saved,true);assert.equal(saved.cursor,41);
 const state=await h.api.getCatalogSyncState();
 assert.equal(state.cursor,41);
 assert.equal(JSON.stringify(state.snapshot),JSON.stringify(data));
});

test('CATALOG IDB: reutiliza colecciones sin cambios y purga solo generaciones huérfanas',async()=>{
 const h=harness();
 await h.api.saveCatalogWithCursor(catalog(),10);
 const store=h.stores.get('catalog');
 const before=clone(store.get('catalog:v2:manifest'));
 const oldCutKey='catalog:v2:data:'+before.collections.cortes+':cortes';
 const oldTutorialKey='catalog:v2:data:'+before.collections.tutoriales+':tutoriales';
 const updated=catalog('SUV','new-image');
 await h.api.saveCatalogWithCursor(updated,11);
 const after=store.get('catalog:v2:manifest');
 assert.equal(after.collections.tutoriales,before.collections.tutoriales);
 assert.notEqual(after.collections.cortes,before.collections.cortes);
 assert.equal(store.has(oldTutorialKey),true);
 assert.equal(store.has(oldCutKey),false);
 assert.equal(store.get('syncCursor'),11);
 const state=await h.api.getCatalogSyncState();
 assert.equal(state.cursor,11);assert.equal(state.snapshot.cortes[0].categoria,'SUV');
 assert.equal(state.snapshot.cortesPhysical[0].image,'new-image');
});

test('CATALOG IDB: saveCatalogCursor cambia cursor/manifiesto sin reescribir generaciones',async()=>{
 const h=harness();
 await h.api.saveCatalogWithCursor(catalog(),20);
 const store=h.stores.get('catalog'),before=clone(store.get('catalog:v2:manifest'));
 const keysBefore=Array.from(store.keys()).sort();
 const result=await h.api.saveCatalogCursor(21);
 const after=store.get('catalog:v2:manifest');
 assert.equal(result.saved,true);assert.equal(result.cursor,21);
 assert.equal(after.generation,before.generation);
 assert.deepEqual(after.collections,before.collections);
 assert.deepEqual(Array.from(store.keys()).sort(),keysBefore);
 assert.equal(store.get('syncCursor'),21);
});

test('CATALOG IDB: rechaza snapshot incompleto y cursor inválido antes de escribir',async()=>{
 const h=harness();
 await assert.rejects(h.api.saveCatalogWithCursor({cortes:[]},1),/instantánea completa/);
 await assert.rejects(h.api.saveCatalogWithCursor(catalog(),-1),/cursor.*no es válido/);
 assert.equal(h.stores.get('catalog').size,0);
});

test('CATALOG CacheStorage: round-trip incremental, manifiesto al final y recuperación ante fallo previo',async()=>{
 const h=harness(),first=catalog();
 assert.equal(await h.api.saveCatalogFallbackCache(first,30),true);
 const firstState=await h.api.getCatalogFallbackCache();
 assert.equal(firstState.cursor,30);assert.equal(JSON.stringify(firstState.snapshot),JSON.stringify(first));
 const manifestPath='https://gps.test/__gpsepedia_local__/catalog-v2-manifest.json';
 assert.equal(h.cache.putLog.at(-1),manifestPath);
 const firstManifest=firstState.manifest;
 const second=catalog('SUV','updated');
 assert.equal(await h.api.saveCatalogFallbackCache(second,31),true);
 const secondState=await h.api.getCatalogFallbackCache();
 assert.equal(secondState.cursor,31);assert.equal(secondState.snapshot.cortes[0].categoria,'SUV');
 assert.equal(secondState.manifest.collections.tutoriales,firstManifest.collections.tutoriales);
 h.cache.failPath='/cortes.json';
 const failed=catalog('Truck','failed-write');
 assert.equal(await h.api.saveCatalogFallbackCache(failed,32),false);
 const recovered=await h.api.getCatalogFallbackCache();
 assert.equal(recovered.cursor,31);assert.equal(recovered.snapshot.cortes[0].categoria,'SUV');
});

test('CATALOG CacheStorage: serializa escrituras concurrentes y conserva la última generación',async()=>{
 const h=harness(),first=catalog('Sedan'),second=catalog('Pickup');
 const results=await Promise.all([
  h.api.saveCatalogFallbackCache(first,50),
  h.api.saveCatalogFallbackCache(second,51)
 ]);
 assert.deepEqual(results,[true,true]);
 const state=await h.api.getCatalogFallbackCache();
 assert.equal(state.cursor,51);assert.equal(state.snapshot.cortes[0].categoria,'Pickup');
});


test('CATALOG IDB: recupera snapshot legacy si el manifiesto apunta a una generación incompleta',async()=>{
 const h=harness(),store=h.stores.get('catalog');
 store.set('current',catalog('Legacy'));store.set('syncCursor',12);
 store.set('catalog:v2:manifest',{
  version:2,generation:'generation-broken',
  collections:{cortes:'missing',tutoriales:'missing',relay:'missing',logos:'missing'},
  cortesPhysical:null,extrasGeneration:'missing-extras',cursor:90
 });
 const state=await h.api.getCatalogSyncState();
 assert.equal(state.cursor,12);
 assert.equal(state.snapshot.cortes[0].categoria,'Legacy');
});

test('CATALOG CacheStorage: recupera snapshot legacy cuando el manifiesto v2 no es válido',async()=>{
 const h=harness(),legacy=catalog('Legacy');
 await h.cache.put('https://gps.test/__gpsepedia_local__/catalog-v2-manifest.json',
  new Response(JSON.stringify({version:1,invalid:true})));
 await h.cache.put('https://gps.test/__gpsepedia_local__/catalog-snapshot.json',
  new Response(JSON.stringify({snapshot:legacy,cursor:77,savedAt:123})));
 const state=await h.api.getCatalogFallbackCache();
 assert.equal(state.cursor,77);assert.equal(state.savedAt,123);
 assert.equal(state.manifest,null);assert.equal(state.snapshot.cortes[0].categoria,'Legacy');
});
