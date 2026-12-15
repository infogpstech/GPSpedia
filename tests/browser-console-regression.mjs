import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const apiSource=await readFile(resolve(root,'JS/Frontend/api-config.js'),'utf8');
const htmlSource=await readFile(resolve(root,'index.html'),'utf8');
const mainSource=await readFile(resolve(root,'JS/Frontend/main.js'),'utf8');

function extract(source,startMarker,endMarker){
 const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start+startMarker.length);
 assert.ok(start>=0&&end>start,'No se encontró el bloque esperado: '+startMarker);
 return source.slice(start,end).replace(/^export\s+/,'');
}
function makeRouteError(message,details={}){
 const error=new Error(message);Object.assign(error,details);return error;
}

test('CATALOG feed usa GET simple sin encabezados que provoquen preflight CORS',async()=>{
 const block=extract(apiSource,'export async function getCatalogChanges','// La configuración pública restante');
 const requests=[];
 const context={
  fetch:async(url,options)=>{requests.push({url,options});return {status:200,ok:true,text:async()=>JSON.stringify({status:'success',cursor:0,changes:[]})};},
  getConfiguredServiceEndpoint_:async()=> 'https://script.google.com/macros/s/DEPLOYMENT/exec',
  runCatalogRequestWithRetry:async(request)=>request(new AbortController().signal),
  recordBrowserServiceTraffic:()=>{},
  createRouteActionError_:makeRouteError,
  AbortController,Date,Number,String,Boolean,JSON,encodeURIComponent,TypeError,Error
 };
 vm.runInNewContext(block+';globalThis.invoke=getCatalogChanges;',context);
 const result=await context.invoke(0,1,{},{});
 assert.equal(result.status,'success');assert.equal(requests.length,1);
 assert.equal(requests[0].options.method,'GET');
 assert.equal(requests[0].options.cache,'no-store');
 assert.equal(requests[0].options.redirect,'follow');
 assert.equal(requests[0].options.headers,undefined);
 assert.equal(new URL(requests[0].url).searchParams.get('catalogFeed'),'1');
});

test('comprobación de salud usa fetch GET de forma predeterminada y no carga JSONP',async()=>{
 const block=extract(apiSource,'export async function checkAllServicesHealth','export async function checkServiceHealth');
 const requests=[];let jsonpCalls=0;
 const context={
  API_ENDPOINTS:{CATALOG:'https://script.google.com/macros/s/DEPLOYMENT/exec'},
  SERVICE_HEALTH_CONTRACTS:{CATALOG:'GPSpedia-Catalog'},
  SERVICE_HEALTH_TIMEOUT_MS:1000,SERVICE_HEALTH_SLOW_THRESHOLD_MS:500,
  SERVICE_HEALTH_STALE_AFTER_MS:300000,serviceHealthLastKnown:new Map(),
  resolveApiEndpoint_:()=> 'https://script.google.com/macros/s/DEPLOYMENT/exec',
  requestAppsScriptJsonp_:async()=>{jsonpCalls++;throw new Error('No debe usar JSONP');},
  fetch:async(url,options)=>{requests.push({url,options});return {
   status:200,ok:true,text:async()=>JSON.stringify({service:'GPSpedia-Catalog',version:'2.4.1',status:'available'})
  };},
  AbortController,Date,Map,Set,Object,Number,String,Boolean,Math,Promise,JSON,Error,
  setTimeout,clearTimeout
 };
 vm.runInNewContext(block+';globalThis.invoke=checkAllServicesHealth;',context);
 const result=await context.invoke({serviceKeys:['CATALOG']});
 assert.equal(result.CATALOG.status,'online');
 assert.equal(requests.length,1);assert.equal(jsonpCalls,0);
 assert.equal(requests[0].options.method,'GET');
 assert.equal(requests[0].options.cache,'no-store');
 assert.equal(requests[0].options.headers,undefined);
 assert.match(requests[0].url,/debug=true/);
});

test('formulario de nueva contraseña identifica el usuario sin mostrar otro campo',()=>{
 const match=htmlSource.match(/<form id="password-recovery-reset-form"[\s\S]*?<\/form>/);
 assert.ok(match,'No existe el formulario de restablecimiento');
 assert.match(match[0],/id="password-recovery-username"/);
 assert.match(match[0],/name="username"/);
 assert.match(match[0],/autocomplete="username"/);
 assert.match(match[0],/aria-hidden="true"/);
 assert.match(match[0],/tabindex="-1"/);
 assert.match(match[0],/password-recovery-new-password[\s\S]*?autocomplete="new-password"/);
});

test('flujo de recuperación enlaza el identificador verificado con el campo username',()=>{
 assert.match(mainSource,/const passwordRecoveryUsername = document\.getElementById\('password-recovery-username'\)/);
 assert.match(mainSource,/if \(passwordRecoveryUsername\) passwordRecoveryUsername\.value = identifier;/);
 assert.ok(!/document\.write\s*\(/.test(apiSource));
});
