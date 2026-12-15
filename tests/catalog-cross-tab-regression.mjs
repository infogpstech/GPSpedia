import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=await readFile(resolve(root,'JS/Frontend/auth.js'),'utf8');
function cut(a,b){
  const start=source.indexOf(a),end=source.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,'Cambió un marcador de sincronización auditado.');
  assert.equal(source.indexOf(a,start+a.length),-1,'Marcador duplicado: '+a);
  return source.slice(start,end);
}
const code=[
 cut('async function applyCatalogBroadcastDelta_(','async function handleCatalogSyncMessage_('),
 cut('async function handleCatalogSyncMessage_(','function ensureCatalogSyncChannel_('),
 cut('function ensureCatalogSyncChannel_(','function ensureCatalogPollListeners_()')
].join('\n');
const snapshot=()=>({cortes:[{id:'c1',categoria:'Sedan'}],tutoriales:[{ID:'t1'}],relay:[{ID:'r1'}],logos:[{id:'l1'}],cortesPhysical:[{id:'c1',image:'old'}]});
const message=(extra={})=>({
 type:'catalog-updated',source:'tab-B',userId:'user-1',catalogChanged:true,deltaVersion:1,
 previousCursor:10,cursor:11,revisions:[11],
 catalogChanges:[{revision:11,collection:'cortes',operation:'upsert',recordId:'c1',snapshot:{id:'c1',categoria:'SUV'}}],
 physicalChanges:[{revision:11,operation:'upsert',recordId:'c1',snapshot:{id:'c1',image:'new'}}],
 ...extra
});
function channelClass(channels){return class {
 constructor(name){this.name=name;this.sent=[];this.listeners={};channels.push(this);}
 addEventListener(type,fn){this.listeners[type]=fn;}
 postMessage(value){this.sent.push(value);}
};}
function harness(useChannel=true){
 const state={currentUser:{ID:'user-1'},catalogData:snapshot(),generation:5};
 const channels=[],storage=new Map(),listeners={},counts={sync:0,invalidations:0,marks:0,pys:0,pysCursor:null};
 let active=true,fallback=null;
 const offline={
  isCompleteCatalogSnapshot:v=>!!v&&['cortes','tutoriales','relay','logos'].every(k=>Array.isArray(v[k])),
  applyCatalogChangesToSnapshot(prev,changes){
   const next=JSON.parse(JSON.stringify(prev));
   for(const c of changes){const k=c.collection,idk=k==='cortes'||k==='logos'?'id':'ID',i=next[k].findIndex(x=>String(x[idk])===String(c.recordId));
    if(c.operation==='delete'){if(i>=0)next[k].splice(i,1);}
    else if(i>=0)next[k][i]=c.snapshot;else next[k].push(c.snapshot);
   }
   return {resetRequired:false,snapshot:next};
  },
  getCatalogSyncState:async()=>fallback,
  compareCatalogSnapshots:(a,b)=>({hasChanges:JSON.stringify(a)!==JSON.stringify(b)})
 };
 const ctx={
  catalogMemoryCursor_:10,catalogMemoryGeneration_:5,catalogTabId_:'tab-A',
  catalogSyncChannel_:null,catalogSyncChannelAttached_:false,CATALOG_SYNC_SIGNAL_KEY:'gpsepedia_catalog_sync_signal',offline,
  getState:()=>state,isCurrentSession:()=>active,getCatalogDataRevision:()=>state.generation,
  normalizeCatalogData:v=>v,
  performSilentSync:async v=>{counts.sync++;state.catalogData=v;state.generation++;return true;},
  invalidateChangedCatalogImageThumbnails_:async()=>{counts.invalidations++;},
  markCatalogSync_:()=>{counts.marks++;},
  loadPysData:()=>{counts.pys++;return Promise.resolve({});},
  setPysDataCursor:v=>{counts.pysCursor=v;return true;},
  console:{warn:()=>{}},
  window:{addEventListener:(k,fn)=>{listeners[k]=fn;}},
  localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null}
 };
 if(useChannel)ctx.BroadcastChannel=channelClass(channels);
 vm.runInNewContext(code,ctx,{filename:'catalog-cross-tab-audited-blocks.js'});
 return {api:ctx,state,channels,storage,listeners,counts,setActive:v=>active=v,setFallback:v=>fallback=v};
}

test('CATALOG sync: aplica delta válido y avanza cursor solo después de confirmar',async()=>{
 const h=harness();
 assert.equal(await h.api.applyCatalogBroadcastDelta_(message(),h.state.currentUser),true);
 assert.equal(h.api.catalogMemoryCursor_,11);assert.equal(h.api.catalogMemoryGeneration_,6);
 assert.equal(h.state.catalogData.cortes[0].categoria,'SUV');
 assert.equal(h.state.catalogData.cortesPhysical[0].image,'new');
 assert.equal(h.counts.sync,1);assert.equal(h.counts.invalidations,1);assert.equal(h.counts.marks,1);
});
test('CATALOG sync: rechaza cursor/revisiones discontinuos y delta físico inconsistente',async()=>{
 const h=harness();
 assert.equal(await h.api.applyCatalogBroadcastDelta_(message({previousCursor:9}),h.state.currentUser),false);
 assert.equal(await h.api.applyCatalogBroadcastDelta_(message({cursor:12,revisions:[12]}),h.state.currentUser),false);
 assert.equal(await h.api.applyCatalogBroadcastDelta_(message({physicalChanges:[]}),h.state.currentUser),false);
 assert.equal(h.counts.sync,0);assert.equal(h.api.catalogMemoryCursor_,10);
});
test('CATALOG sync: aísla fuente/usuario/sesión y recurre al snapshot ante delta inválido',async()=>{
 const h=harness();
 await h.api.handleCatalogSyncMessage_(message({source:'tab-A'}));
 await h.api.handleCatalogSyncMessage_(message({userId:'user-2'}));
 h.setActive(false);await h.api.handleCatalogSyncMessage_(message());
 assert.equal(h.counts.sync,0);h.setActive(true);
 const incoming=snapshot();incoming.cortes[0].categoria='Pickup';
 h.setFallback({cursor:12,snapshot:incoming});
 await h.api.handleCatalogSyncMessage_(message({cursor:12,revisions:[12]}));
 assert.equal(h.counts.sync,1);assert.equal(h.api.catalogMemoryCursor_,12);
 assert.equal(h.state.catalogData.cortes[0].categoria,'Pickup');
});
test('CATALOG sync: mensaje sin cambios avanza cursor y refresca PyS sin reconstruir catálogo',async()=>{
 const h=harness();
 await h.api.handleCatalogSyncMessage_({type:'catalog-updated',source:'tab-B',userId:'user-1',catalogChanged:false,previousCursor:10,cursor:11,refreshPys:true});
 await Promise.resolve();await Promise.resolve();
 assert.equal(h.api.catalogMemoryCursor_,11);assert.equal(h.counts.sync,0);
 assert.equal(h.counts.pys,1);assert.equal(h.counts.pysCursor,11);
});
test('CATALOG sync: BroadcastChannel envía delta y omite payload demasiado grande',()=>{
 const h=harness();
 h.api.broadcastCatalogSync_(h.state.currentUser,false,true,11,10,
  [{revision:11,collection:'cortes',operation:'upsert',recordId:'c1',snapshot:{id:'c1'}}],
  [{revision:11,operation:'upsert',recordId:'c1',snapshot:{id:'c1'}}],[11]);
 assert.equal(h.channels.length,1);assert.equal(h.channels[0].name,'gpsepedia-catalog-sync');
 assert.equal(h.channels[0].sent[0].deltaVersion,1);
 h.api.broadcastCatalogSync_(h.state.currentUser,false,true,11,10,[{huge:'x'.repeat(750001)}],[],[11]);
 assert.equal(h.channels[0].sent[1].deltaVersion,undefined);
 assert.equal(h.channels[0].sent[1].catalogChanges,undefined);
});
test('CATALOG sync: fallback storage instala listener y distribuye cursor',async()=>{
 const h=harness(false);
 h.api.broadcastCatalogSync_(h.state.currentUser,false,false,11,10);
 assert.equal(typeof h.listeners.storage,'function');
 assert.ok(h.storage.get('gpsepedia_catalog_sync_signal'));
 h.listeners.storage({key:'gpsepedia_catalog_sync_signal',newValue:JSON.stringify({
  type:'catalog-updated',source:'tab-B',userId:'user-1',catalogChanged:false,previousCursor:10,cursor:11
 })});
 await Promise.resolve();
 assert.equal(h.api.catalogMemoryCursor_,11);
});
