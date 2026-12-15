import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=await readFile(resolve(root,'JS/Frontend/ui.js'),'utf8');
const start=source.indexOf('async function performSilentSync(');
const end=source.indexOf('function updateFullState(',start);
assert.ok(start>=0&&end>start,'Cambió el bloque auditado de performSilentSync().');
assert.equal(source.indexOf('async function performSilentSync(',start+1),-1,'Declaración duplicada de performSilentSync().');
const code=source.slice(start,end);

const snapshot=(category='Sedan')=>({
 cortes:[{id:'c1',categoria:category}],
 tutoriales:[{ID:'t1'}],relay:[{ID:'r1'}],logos:[{id:'l1'}],
 cortesPhysical:[{id:'c1',image:'old'}]
});
const delta=()=>[{
 collection:'cortes',operation:'upsert',recordId:'c1',
 snapshot:{id:'c1',categoria:'SUV'}
}];
function deferred(){
 let resolve,reject;
 const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});
 return {promise,resolve,reject};
}
function harness(overrides={}){
 const state={catalogData:snapshot()};
 let revision=5;
 const calls={updates:0,modal:0,removals:0,insertions:0,fullState:0};
 const ctx={
  offline:{
   isCompleteCatalogSnapshot:value=>!!value&&['cortes','tutoriales','relay','logos'].every(key=>Array.isArray(value[key]))
  },
  getState:()=>state,
  getCatalogDataRevision:()=>revision,
  updateCardInPlace:overrides.updateCardInPlace||(async()=>{calls.updates++;}),
  updateOpenModalIfActive:()=>{calls.modal++;},
  removeVehicleSilently:()=>{calls.removals++;},
  insertNewVehicleFluently:async()=>{calls.insertions++;},
  updateFullState:(value,options)=>{calls.fullState++;state.catalogData=value;revision++;return true;},
  console:{log:()=>{},error:()=>{}}
 };
 vm.runInNewContext(code,ctx,{filename:'performSilentSync-audited-block.js'});
 return {api:ctx,state,calls,getRevision:()=>revision,setRevision:value=>{revision=value;}};
}

test('CATALOG UI sync: el delta válido actualiza la interfaz y confirma el snapshot',async()=>{
 const h=harness();
 assert.equal(await h.api.performSilentSync(snapshot('SUV'),delta(),5),true);
 assert.equal(h.calls.updates,1);assert.equal(h.calls.modal,1);assert.equal(h.calls.fullState,1);
 assert.equal(h.state.catalogData.cortes[0].categoria,'SUV');assert.equal(h.getRevision(),6);
});

test('CATALOG UI sync: una generación modificada durante el await DOM cancela la confirmación',async()=>{
 const gate=deferred(),started=deferred();
 const h=harness({updateCardInPlace:async()=>{started.resolve();await gate.promise;}});
 const pending=h.api.performSilentSync(snapshot('SUV'),delta(),5);
 await started.promise;h.setRevision(6);gate.resolve();
 assert.equal(await pending,false);
 assert.equal(h.calls.fullState,0);assert.equal(h.getRevision(),6);
});

test('CATALOG UI sync: dos deltas concurrentes de la misma generación solo confirman el primero',async()=>{
 const gates=[deferred(),deferred()],started=[deferred(),deferred()];
 let call=0;
 const h=harness({updateCardInPlace:async()=>{
  const index=call++;started[index].resolve();await gates[index].promise;
 }});
 const first=h.api.performSilentSync(snapshot('SUV'),delta(),5);
 const second=h.api.performSilentSync(snapshot('Truck'),delta(),5);
 await Promise.all(started.map(item=>item.promise));
 gates[0].resolve();
 assert.equal(await first,true);
 gates[1].resolve();
 assert.equal(await second,false);
 assert.equal(h.calls.fullState,1);assert.equal(h.getRevision(),6);
 assert.equal(h.state.catalogData.cortes[0].categoria,'SUV');
});

test('CATALOG UI sync: rechaza una instantánea incompleta antes de tocar el DOM',async()=>{
 const h=harness(),invalid={cortes:[{id:'c1'}]};
 await assert.rejects(h.api.performSilentSync(invalid,delta(),5),/instantánea incompleta/);
 assert.equal(h.calls.updates,0);assert.equal(h.calls.fullState,0);
});
