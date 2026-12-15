import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const pageHtml=await readFile(resolve(root,'HTML/add_cortes.html'),'utf8');
const addCutScript=await readFile(resolve(root,'JS/Frontend/add-cortes.js'),'utf8');
const html=pageHtml+'\n'+addCutScript;
const write=await readFile(resolve(root,'JS/Services/write.js'),'utf8');
const helperStart=html.indexOf('function hasSupplementaryEditorContent_(');
const helperEnd=html.indexOf('async function finishWithoutSupplementaryInfo_(',helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart,'No se encontró el helper de contenido suplementario.');
const helperBlock=html.slice(helperStart,helperEnd);
const context={};
vm.runInNewContext(helperBlock,context,{filename:'add-cortes-supplementary-helpers.js'});

test('Paso 3: considera vacíos los editores enriquecidos sin contenido visible',()=>{
 for(const value of ['', '   ', '<p><br></p>', '<div>&nbsp;</div>', '<p>&#160;</p>', '<p>\u200B</p>']){
  assert.equal(context.hasSupplementaryEditorContent_(value),false,String(value));
 }
});

test('Paso 3: detecta texto e imágenes suplementarias reales',()=>{
 assert.equal(context.hasSupplementaryEditorContent_('<p>Conexión en el cable rojo</p>'),true);
 assert.equal(context.hasSupplementaryEditorContent_('<p><img src="https://example.test/opening.png"></p>'),true);
 assert.equal(context.hasSupplementaryPayloadContent_({apertura:'',cableAlimen:'<p><br></p>',notaImportante:'<p>Requiere relay</p>'}),true);
 assert.equal(context.hasSupplementaryPayloadContent_({imgApertura:'data:image/png;base64,AA=='}),true);
});

test('Paso 3: finaliza sin POST cuando apertura, alimentación y nota están vacías',()=>{
 const start=html.indexOf('async function handleStage3Submit(e)');
 const end=html.indexOf('// --- UI & UTILITY HELPERS ---',start);
 assert.ok(start>=0&&end>start,'No se encontró handleStage3Submit.');
 const handler=html.slice(start,end);
 const emptyGuard=handler.indexOf("if(!hasOpening&&!hasFeed&&!hasSupplementaryEditorContent_(nota))");
 const finish=handler.indexOf('await finishWithoutSupplementaryInfo_()',emptyGuard);
 const readImages=handler.indexOf('fileToBase64(',emptyGuard);
 const post=handler.indexOf("routeAction('addSupplementaryInfo'",emptyGuard);
 assert.ok(emptyGuard>=0&&finish>emptyGuard,'Falta la salida temprana para el formulario vacío.');
 assert.ok(readImages>finish&&post>finish,'La salida vacía debe ocurrir antes de leer archivos y llamar WRITE.');
});

test('Paso 3: el backend conserva el rechazo de solicitudes suplementarias vacías',()=>{
 assert.match(write,/SUPPLEMENTARY_EMPTY_PAYLOAD/);
 assert.match(write,/if\(!aperture&&!note&&!pairs\.length\)throw createSupplementaryInfoError_/);
});

test('Paso 3: solo elimina snapshots suplementarios vacíos del mismo propietario y vehículo',()=>{
 const start=html.indexOf('async function finishWithoutSupplementaryInfo_()');
 const end=html.indexOf('async function handleStage3Submit(e)',start);
 assert.ok(start>=0&&end>start);
 const cleanup=html.slice(start,end);
 assert.match(cleanup,/pending\.operationType === 'addSupplementaryInfo'/);
 assert.match(cleanup,/pending\.ownerId === state\.userId/);
 assert.match(cleanup,/String\(pending\.vehicleId \|\| ''\) === String\(state\.selectedVehicleId \|\| ''\)/);
 assert.match(cleanup,/!hasSupplementaryPayloadContent_\(pending\.requestData\)/);
});

test('Alta nueva: se registran tiempos separados para Drive, materialización y linking',()=>{
 for(const stage of [
  'new_vehicle.folder_lookup',
  'new_vehicle.image_vehicle_upload',
  'new_vehicle.image_cut_upload',
  'new_vehicle.sheet_materialization',
  'new_vehicle.image_vehicle_link',
  'new_vehicle.image_cut_link'
 ]) assert.ok(write.includes(stage),'Falta métrica '+stage);
 assert.match(html,/imagePreparationMs/);
 assert.match(html,/checkOperationMs/);
 assert.match(html,/writeRequestMs/);
});
