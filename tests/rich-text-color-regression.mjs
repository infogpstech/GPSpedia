import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFile(resolve(root,path),'utf8');
const [rich,ui,write,admin,feedback,inbox,addHtml,addJs,style,buttons,richCss,index]=await Promise.all([
 read('JS/Frontend/rich-text.js'),read('JS/Frontend/ui.js'),read('JS/Services/write.js'),read('JS/Services/admin.js'),
 read('JS/Services/feedback.js'),read('JS/Services/InboxConversations.js'),read('HTML/add_cortes.html'),
 read('JS/Frontend/add-cortes.js'),read('style.css'),read('button-system.css'),read('rich-text.css'),read('index.html')
]);

function extractFunction(source,name){
 const start=source.indexOf('function '+name+'(');
 const end=source.indexOf('\n}',start);
 assert.ok(start>=0&&end>start,'No se encontró la función '+name);
 return source.slice(start,end+2);
}
function run(blocks,names){
 const context=vm.createContext({});
 vm.runInContext(blocks.join('\n')+'\n'+names.map(name=>'globalThis.'+name+'='+name+';').join('\n'),context);
 return context;
}
const writeSanitizer=extractFunction(write,'sanitizeSupplementaryRichText_');
const adminSanitizer=extractFunction(admin,'sanitizeSupplementaryRichText_');
const writeVisible=extractFunction(write,'richTextVisibleText_');
const adminVisible=extractFunction(admin,'richTextVisibleText_');
const writeValidator=extractFunction(write,'validateAddCutText_');
const feedbackSanitizer=extractFunction(feedback,'sanitizePysRichText_');
const feedbackVisible=extractFunction(feedback,'richTextVisibleText_');
const pysValidator=extractFunction(feedback,'normalizePysField_');
const tutorialValidator=extractFunction(feedback,'normalizeTutorialField_');
const feedbackValidator=extractFunction(feedback,'normalizeFeedbackRichText_');
const inboxValidator=extractFunction(inbox,'inboxConversationRichText_');

test('las dos barras aplican el color una sola vez y conservan la selección original',()=>{
 assert.equal((rich.match(/bindRichTextColorPicker_\(colorPicker, targetId\)/g)||[]).length,2);
 assert.doesNotMatch(rich,/colorPicker\.addEventListener\("input"/);
 assert.match(rich,/\["pointerdown", "mousedown", "focus"\]/);
 assert.match(rich,/picker\.addEventListener\("change"/);
 assert.match(rich,/const safeColor = normalizeRichTextColor_\(color\);/);
 assert.match(rich,/export function getRichTextTextLength\(/);
 assert.match(rich,/export function createRichTextEditor\(/);
});

test('el Inbox reutiliza el editor común y las validaciones cuentan texto visible',()=>{
 assert.match(ui,/createRichTextEditor, getRichTextTextLength/);
 assert.doesNotMatch(ui,/function syncInboxRichEditor_\(/);
 assert.match(ui,/getRichTextTextLength\(newDetalles\) > 700/);
 assert.match(ui,/getRichTextTextLength\(normalizedDetails\) > 2000/);
 assert.match(ui,/getRichTextTextLength\(detalles\) > 700/);
});

test('WRITE y ADMIN conservan colores, fuentes y espacios no separables',()=>{
 for(const sanitizer of [writeSanitizer,adminSanitizer]){
  const ctx=run([sanitizer],['sanitizeSupplementaryRichText_']);
  const safe=ctx.sanitizeSupplementaryRichText_('<p><span style="color:#ff0000;font-family:\'Trebuchet MS\', sans-serif">Texto</span>&nbsp;<script>alert(1)</script></p>');
  assert.match(safe,/color:#ff0000/i);
  assert.match(safe,/font-family:/i);
  assert.match(safe,/&nbsp;/i);
  assert.doesNotMatch(safe,/onclick|javascript:|alert\(1\)/i);
 }
});

test('FEEDBACK conserva color y fuentes; PyS mide el texto y no las etiquetas HTML',()=>{
 const ctx=run([feedbackSanitizer,feedbackVisible,pysValidator,tutorialValidator,feedbackValidator],
  ['sanitizePysRichText_','richTextVisibleText_','normalizePysField_','normalizeTutorialField_','normalizeFeedbackRichText_']);
 const safe=ctx.sanitizePysRichText_('<p><span style="color:rgb(10, 20, 30);font-family:Verdana, Geneva, sans-serif">Color</span>&nbsp;</p>');
 assert.match(safe,/color:rgb\(10, 20, 30\)/i);
 assert.match(safe,/font-family:/i);
 assert.match(safe,/&nbsp;/i);
 assert.match(ctx.normalizePysField_('<span style="color:#ff0000">12345</span>','campo',5,true,true),/color:#ff0000/i);
 assert.throws(()=>ctx.normalizePysField_('<span style="color:#ff0000">123456</span>','campo',5,true,true),/caracteres visibles/);
 assert.match(ctx.normalizeTutorialField_('<span style="color:#ff0000">ABC</span>','detalles',3,false,true),/color:#ff0000/i);
 assert.match(ctx.normalizeFeedbackRichText_('<span style="color:#ff0000">ABC</span>','mensaje',3),/color:#ff0000/i);
});

test('WRITE mide la ubicación del corte por caracteres visibles',()=>{
 const ctx=run([writeSanitizer,writeVisible,writeValidator],
  ['sanitizeSupplementaryRichText_','richTextVisibleText_','validateAddCutText_']);
 const value=ctx.validateAddCutText_('<span style="color:#ff0000">ABCDE</span>','ubicacion',true,5,true,true);
 assert.match(value,/color:#ff0000/i);
 assert.throws(()=>ctx.validateAddCutText_('<span style="color:#ff0000">ABCDEF</span>','ubicacion',true,5,true,true),/caracteres visibles/);
 assert.match(write,/ubicacionCorte1: validateAddCutText_\(cut\.ubicacionCorte1, "ubicacionCorte1", !noRecommended, 10000, true, true\)/);
});

test('ADMIN trata las ubicaciones como campos enriquecidos',()=>{
 assert.match(admin,/new Set\(\["ubicacionCorte1", "ubicacionCorte2", "ubicacionCorte3"/);
 assert.match(admin,/richTextVisibleText_\(normalized\)\.length/);
});

test('Inbox sanitiza mensajes y cuenta solo texto visible, permitiendo imágenes seguras',()=>{
 const ctx=run([feedbackSanitizer,feedbackVisible,inboxValidator],
  ['sanitizePysRichText_','richTextVisibleText_','inboxConversationRichText_']);
 const value=ctx.inboxConversationRichText_('<span style="color:#123456">ABCDE</span>',5,'mensaje');
 assert.match(value,/color:#123456/i);
 assert.throws(()=>ctx.inboxConversationRichText_('<span style="color:#123456">ABCDEF</span>',5,'mensaje'),/caracteres visibles/);
 assert.match(ctx.inboxConversationRichText_('<img src="https://example.test/image.png">',5,'mensaje'),/<img/);
 assert.equal((inbox.match(/inboxConversationRichText_\(payload\.body,5000/g)||[]).length,2);
});

test('todos los estilos de editores se cargan desde una sola hoja compartida',()=>{
 assert.doesNotMatch(style,/\.rich-editor-toolbar|\.rich-text-visual-editor|\.inbox-rich-text-toolbar|\.inbox-rich-editor|\[data-gp-marker/);
 assert.doesNotMatch(buttons,/\.rich-editor-toolbar/);
 assert.match(richCss,/\.rich-editor-toolbar/);
 assert.match(richCss,/\.rich-text-visual-editor/);
 assert.match(richCss,/\.inbox-rich-text-toolbar/);
 assert.match(index,/href="rich-text\.css"/);
 assert.match(addHtml,/href="\.\.\/rich-text\.css"/);
});

test('add_cortes usa JS externo y no conserva scripts ni manejadores inline',()=>{
 assert.equal((addHtml.match(/<style/gi)||[]).length,1);
 assert.doesNotMatch(addHtml,/<script\b(?![^>]*\bsrc=)/i);
 assert.doesNotMatch(addHtml,/\son(?:click|error|change|input|submit|load|keyup|keydown|focus|blur)\s*=/i);
 assert.match(addHtml,/<script type="module" src="\.\.\/JS\/Frontend\/add-cortes\.js"><\/script>/);
 assert.doesNotMatch(addJs,/\son(?:click|error|change|input|submit|load|keyup|keydown|focus|blur)\s*=/i);
 assert.doesNotMatch(addJs,/onclick=|onerror=/i);
 assert.match(addJs,/bindAddCutDomActions_/);
});

test('los módulos frontend y servicios modificados pasan la comprobación sintáctica de Node',async()=>{
 const temp=await mkdtemp(resolve(tmpdir(),'gpspedia-rich-text-'));
 const files=['JS/Frontend/rich-text.js','JS/Frontend/ui.js','JS/Frontend/main.js','JS/Frontend/add-cortes.js',
  'JS/Services/write.js','JS/Services/admin.js','JS/Services/feedback.js','JS/Services/InboxConversations.js'];
 try{
  for(const file of files){
   const code=await read(file);
   const tempFile=resolve(temp,basename(file).replace(/\.js$/i,'.mjs'));
   await writeFile(tempFile,code,'utf8');
   execFileSync(process.execPath,['--check',tempFile],{stdio:'pipe'});
  }
 }finally{
  await rm(temp,{recursive:true,force:true});
 }
});
