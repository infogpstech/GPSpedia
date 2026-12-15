import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=await readFile(resolve(root,'JS/Services/write.js'),'utf8');
function extract(startMarker,endMarker){
 const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start+startMarker.length);
 assert.ok(start>=0&&end>start,'Cambió un marcador WRITE auditado.');
 assert.equal(source.indexOf(startMarker,start+startMarker.length),-1,'Marcador duplicado: '+startMarker);
 return source.slice(start,end);
}
const journalBlock=extract('const IMAGE_UPLOAD_EVENTS_SHEET_NAME_','const IMAGE_UPLOAD_MAX_BYTES');
const helperBlock=extract('function calculateImageUploadContentHash_(','const WRITE_VEHICLE_CONTRIBUTIONS_SHEET_NAME_');
const linkedBlock=extract('function markImageUploadLinkedWithShortLedgerLock_(','function markImageUploadLinked(');
const leaseBlock=extract('function acquireWriteImageUploadOperationLease_(','function uploadImageToDriveWithShortLedgerLocks_(');
const uploadBlock=extract('function uploadImageToDriveWithShortLedgerLocks_(','function uploadImageToDrive(');
const extensionBlock=extract('function getExtensionFromMimeType(','function checkFileIdValid(');
const headers=['eventId','token','operationKey','folderId','mimeType','sizeBytes','contentHash','fileId','fileUrl','state','referencesJson','fileName','createdAt','lastError'];

function iterator(items){
 let index=0;
 return {hasNext:()=>index<items.length,next:()=>items[index++]};
}
function makeBlob(bytes,mimeType='image/png',name=''){
 const normalized=Array.from(bytes,byte=>(Number(byte)+256)%256);
 return {
  getBytes:()=>normalized.map(byte=>byte>127?byte-256:byte),
  getContentType:()=>mimeType,
  setName(value){name=String(value);return this;},
  getName:()=>name
 };
}
class MockSheet{
 constructor(){this.rows=[headers.slice()];}
 getLastRow(){return this.rows.length;}
 getLastColumn(){return headers.length;}
 setFrozenRows(){}
 appendRow(row){this.rows.push(row.slice());}
 getRange(firstRow,firstColumn,numRows,numColumns){
  const sheet=this;
  const read=()=>sheet.rows.slice(firstRow-1,firstRow-1+numRows)
   .map(row=>row.slice(firstColumn-1,firstColumn-1+numColumns));
  return {
   getValues:()=>read(),
   getDisplayValues:()=>read().map(row=>row.map(value=>String(value==null?'':value))),
   setValues(values){
    values.forEach((row,rowOffset)=>row.forEach((value,colOffset)=>{
     const targetRow=firstRow-1+rowOffset,targetCol=firstColumn-1+colOffset;
     while(sheet.rows.length<=targetRow)sheet.rows.push([]);
     sheet.rows[targetRow][targetCol]=value;
    }));
   },
   createTextFinder(query){
    let matchCase=false,matchEntireCell=false;
    return {
     matchCase(value){matchCase=value===true;return this;},
     matchEntireCell(value){matchEntireCell=value===true;return this;},
     findAll(){
      const matches=[];
      read().forEach((row,offset)=>{
       const cell=String(row[0]==null?'':row[0]),expected=String(query);
       const left=matchCase?cell:cell.toLowerCase(),right=matchCase?expected:expected.toLowerCase();
       if(matchEntireCell?left===right:left.includes(right))matches.push({getRow:()=>firstRow+offset});
      });
      return matches;
     }
    };
   }
  };
 }
}
function createHarness(){
 const sheet=new MockSheet(),properties=new Map(),files=new Map(),folders=new Map();
 let uuid=0,fileSequence=0,createdFiles=0,flushes=0;
 const folder={
  getId:()=>'folder-1',
  getFilesByName(name){return iterator(Array.from(files.values()).filter(file=>file.getName()===name));},
  getFiles(){return iterator(Array.from(files.values()));},
  createFile(blob){
   const file=new MockFile('file-'+(++fileSequence),blob,this);
   files.set(file.getId(),file);createdFiles++;return file;
  }
 };
 class MockFile{
  constructor(id,blob,parent){
   this.id=id;this.bytes=Array.from(blob.getBytes(),byte=>(Number(byte)+256)%256);
   this.mime=blob.getContentType();this.name=blob.getName()||'image.png';this.parent=parent;
   this.description='';this.blobReads=0;this.trashed=false;
  }
  getId(){return this.id;} isTrashed(){return this.trashed;}
  getMimeType(){return this.mime;} getSize(){return this.bytes.length;}
  getBlob(){this.blobReads++;return makeBlob(this.bytes,this.mime,this.name);}
  getParents(){return iterator([this.parent]);}
  getDescription(){return this.description;} setDescription(value){this.description=String(value);}
  getName(){return this.name;} setName(value){this.name=String(value);}
 }
 folders.set('folder-1',folder);
 const context={
  IMAGE_UPLOAD_MAX_BYTES:10*1024*1024,
  Utilities:{
   DigestAlgorithm:{SHA_256:'SHA_256'},
   getUuid:()=> 'uuid-'+(++uuid),
   base64Decode:value=>Array.from(Buffer.from(String(value),'base64')),
   newBlob(value,mimeType){
    const bytes=typeof value==='string'?Array.from(Buffer.from(value,'utf8')):Array.from(value||[],byte=>(Number(byte)+256)%256);
    return makeBlob(bytes,mimeType||'application/octet-stream');
   },
   computeDigest(algorithm,value){
    assert.equal(algorithm,'SHA_256');
    const bytes=Array.from(value||[],byte=>(Number(byte)+256)%256);
    return Array.from(createHash('sha256').update(Buffer.from(bytes)).digest(),byte=>byte>127?byte-256:byte);
   }
  },
  SpreadsheetApp:{flush:()=>{flushes++;}},
  PropertiesService:{getScriptProperties:()=>({
   getProperty:key=>properties.has(key)?properties.get(key):null,
   setProperty:(key,value)=>properties.set(key,String(value)),
   deleteProperty:key=>properties.delete(key)
  })},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
  DriveApp:{
   getFileById:id{if(!files.has(String(id)))throw new Error('File not found');return files.get(String(id));},
   getFolderById:id{if(!folders.has(String(id)))throw new Error('Folder not found');return folders.get(String(id));}
  },
  SpreadsheetApp:{flush:()=>{flushes++;}},
  Logger:{log:()=>{}},Buffer
 };
 vm.runInNewContext(journalBlock+'\n'+helperBlock+'\n'+linkedBlock+'\n'+leaseBlock+'\n'+uploadBlock+'\n'+extensionBlock,context,{filename:'WRITE-image-recovery-audited-blocks.js'});
 const spreadsheet={getSheetByName:name=>name==='ImageUploadEvents'?sheet:null,insertSheet:()=>sheet};
 context.getSpreadsheet=()=>spreadsheet;
 context.getImageUploadReferences_=()=>['ref-1'];
 return {api:context,sheet,folder,files,properties,
  getCreatedFiles:()=>createdFiles,getFlushes:()=>flushes,
  addFile:(blob)=>folder.createFile(blob)};
}
function dataUri(bytes){return 'data:image/png;base64,'+Buffer.from(bytes).toString('base64');}
function expectedFor(h,operationKey,bytes){
 const blob=h.api.Utilities.newBlob(bytes,'image/png');
 const contentHash=h.api.calculateImageUploadContentHash_(blob.getBytes());
 const token=h.api.buildImageUploadToken(operationKey,blob,h.folder,'image/png');
 return {token,operationKey,folderId:'folder-1',mimeType:'image/png',sizeBytes:blob.getBytes().length,contentHash};
}
function seedReserved(h,expected,bytes,temporary=true,fileId=''){
 const blob=h.api.Utilities.newBlob(bytes,'image/png');
 const filename=temporary?'__GPSpediaUpload_'+expected.token+'.png':'front.png';
 blob.setName(filename);
 const file=temporary?h.folder.createFile(blob):h.folder.createFile(blob);
 file.setDescription(h.api.buildImageUploadDescription_({...expected,fileName:'front.png'},'reserved','[]'));
 h.api.appendImageUploadEventRequired_(h.sheet,expected,'reserved',fileId,[],'front.png','');
 return file;
}

test('WRITE Drive: verifyImageUploadFile_ lee un único Blob y valida MIME, tamaño, hash, carpeta y token',()=>{
 const h=createHarness(),bytes=[1,2,3,4],expected=expectedFor(h,'OP-VERIFY|V1|img',bytes);
 const file=seedReserved(h,expected,bytes);
 assert.equal(h.api.verifyImageUploadFile_(file,h.folder,expected),true);
 assert.equal(file.blobReads,1);
 const invalid={...expected,contentHash:'f'.repeat(64)};
 assert.throws(()=>h.api.verifyImageUploadFile_(file,h.folder,invalid),/hash del payload/);
 assert.equal(file.blobReads,2);
});

test('WRITE Drive: localiza archivo temporal o renombrado por token y rechaza múltiples archivos',()=>{
 const h=createHarness(),bytes=[5,6,7],expected=expectedFor(h,'OP-RECOVER|V1|img',bytes);
 const temporary=seedReserved(h,expected,bytes,true);
 assert.equal(h.api.findExistingImageUpload(h.folder,'__GPSpediaUpload_'+expected.token+'.png',expected,expected.token,false).getId(),temporary.getId());
 const renamed=seedReserved(h,expected,bytes,false);
 assert.throws(()=>h.api.findExistingImageUpload(h.folder,'__GPSpediaUpload_'+expected.token+'.png',expected,expected.token,false),/varios archivos/);
 assert.equal(h.getCreatedFiles(),2);
});

test('WRITE upload: repetir operationKey y contenido reutiliza fileId sin crear otro archivo ni eventos',()=>{
 const h=createHarness(),bytes=[8,9,10],uri=dataUri(bytes),opKey='OP-IDEMPOTENT|V1|img';
 const first=h.api.uploadImageToDriveWithShortLedgerLocks_(uri,'front',h.folder,opKey);
 const rowCount=h.sheet.rows.length,fileCount=h.getCreatedFiles();
 const second=h.api.uploadImageToDriveWithShortLedgerLocks_(uri,'front',h.folder,opKey);
 assert.equal(first,second);assert.equal(h.getCreatedFiles(),1);
 assert.equal(h.sheet.rows.length,rowCount);
 assert.equal(h.api.projectImageUploadEvents_(h.api.readImageUploadEventsByToken_(h.sheet,h.sheet.rows[1][1])).state,'pending');
 assert.equal(h.getFlushes()>0,true);
});

test('WRITE upload: operationKey reutilizada con contenido distinto falla antes de crear archivo o anexar eventos',()=>{
 const h=createHarness(),opKey='OP-CONFLICT|V1|img';
 h.api.uploadImageToDriveWithShortLedgerLocks_(dataUri([1,1,1]),'front',h.folder,opKey);
 const rowCount=h.sheet.rows.length;
 assert.throws(()=>h.api.uploadImageToDriveWithShortLedgerLocks_(dataUri([2,2,2]),'front',h.folder,opKey),/asociado a otro contenido/);
 assert.equal(h.getCreatedFiles(),1);assert.equal(h.sheet.rows.length,rowCount);
});

test('WRITE upload: recupera un evento reserved desde archivo temporal sin duplicar archivo',()=>{
 const h=createHarness(),bytes=[3,3,4],opKey='OP-RESERVED|V1|img';
 const expected=expectedFor(h,opKey,bytes),file=seedReserved(h,expected,bytes,true);
 const url=h.api.uploadImageToDriveWithShortLedgerLocks_(dataUri(bytes),'front',h.folder,opKey);
 assert.ok(url.includes('id='+file.getId()));assert.equal(h.getCreatedFiles(),1);
 const events=h.api.readImageUploadEventsByToken_(h.sheet,expected.token);
 assert.deepEqual(Array.from(events,entry=>entry.values[9]),['reserved','pending']);
 assert.equal(file.blobReads,1);
});

test('WRITE upload: archivo Drive ausente anexa file_missing y no crea un sustituto',()=>{
 const h=createHarness(),bytes=[4,4,5],opKey='OP-MISSING|V1|img';
 const expected=expectedFor(h,opKey,bytes);
 h.api.appendImageUploadEventRequired_(h.sheet,expected,'reserved','',[],'front.png','');
 h.api.appendImageUploadEventRequired_(h.sheet,expected,'pending','file-gone',[],'front.png','');
 assert.throws(()=>h.api.uploadImageToDriveWithShortLedgerLocks_(dataUri(bytes),'front',h.folder,opKey),/no está disponible/);
 const events=h.api.readImageUploadEventsByToken_(h.sheet,expected.token);
 assert.equal(events.at(-1).values[9],'file_missing');
 assert.equal(h.getCreatedFiles(),0);
});

test('WRITE journal: repetir markImageUploadLinked no anexa otra transición linked',()=>{
 const h=createHarness(),bytes=[7,7,8],expected=expectedFor(h,'OP-LINKED|V1|img',bytes);
 const file=seedReserved(h,expected,bytes,false);
 h.api.appendImageUploadEventRequired_(h.sheet,expected,'pending',file.getId(),[],'front.png','');
 const url='https://drive.google.com/uc?export=view&id='+file.getId();
 assert.equal(h.api.markImageUploadLinkedWithShortLedgerLock_(url,{}),true);
 const countAfterFirst=h.sheet.rows.length;
 assert.equal(h.api.markImageUploadLinkedWithShortLedgerLock_(url,{}),true);
 assert.equal(h.sheet.rows.length,countAfterFirst);
 const events=h.api.readImageUploadEventsByToken_(h.sheet,expected.token);
 assert.equal(events.filter(entry=>entry.values[9]==='linked').length,1);
 assert.equal(h.api.projectImageUploadEvents_(events).state,'linked');
});
