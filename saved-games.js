/* Shared on this origin. Never store preferences, credentials or media here. */
(function(root){
'use strict';
const maxBytes=8*1024*1024;
const format='4m3-game-saves';
const bytes=value=>new Blob([JSON.stringify(value)]).size;
const namespace=/^[a-z0-9][a-z0-9-]{0,47}$/;
const recordId=/^[a-z0-9-]{1,96}$/;
let opening;
function open(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const req=indexedDB.open('4m3-game-saves',1);
  req.onupgradeneeded=()=>{
   const store=req.result.createObjectStore('games',{keyPath:['project','game','id']});
   store.createIndex('project','project');
   store.createIndex('game',['project','game']);
  };
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   db.onversionchange=()=>{db.close();opening=null;};
   resolve(db);
  };
 }).catch(error=>{opening=null;throw error;});
 return opening;
}
async function run(mode,work){
 const db=await open();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games',mode);
  const request=work(tx.objectStore('games'));
  tx.oncomplete=()=>resolve(request?.result);
  tx.onabort=()=>reject(tx.error||new Error('Transaction aborted'));
 });
}
const key=r=>[r.project,r.game,r.id];
const ordered=rows=>rows.sort((a,b)=>b.updated-a.updated||b.id.localeCompare(a.id));
function write(record,{trim=false}={}){
 return run('readwrite',store=>{
  const req=store.get(key(record));
  req.onsuccess=()=>{
   if(Number.isInteger(record.revision)&&req.result?.revision>record.revision)return;
   store.put({...record,pinned:req.result?.pinned??record.pinned??false});
   if(!trim||!record.finished)return;
   const query=store.index('game').getAll([record.project,record.game]);
   query.onsuccess=()=>{
    for(const entry of ordered(query.result.filter(r=>r.finished&&!r.pinned)).slice(20)){
     if(entry.id!==record.id)store.delete(key(entry));
    }
   };
  };
 });
}
function pin(record,value){
 return run('readwrite',store=>{
  const req=store.get(key(record));
  req.onsuccess=()=>{if(req.result)store.put({...req.result,pinned:value});};
 });
}
const read=(project,game,id)=>run('readonly',store=>store.get([project,game,id]));
const list=project=>run('readonly',store=>project?store.index('project').getAll(project):store.getAll()).then(ordered);
const remove=record=>run('readwrite',store=>store.delete(key(record)));
const archive=records=>({format,version:1,records});
function prepareImport(file,adapters){
 if(file?.format!==format||file.version!==1||!Array.isArray(file.records)||!file.records.length||file.records.length>2000)throw new Error('Unsupported backup');
 return file.records.map(r=>{
  if(!r||typeof r.project!=='string'||typeof r.game!=='string'||!namespace.test(r.project)||!namespace.test(r.game)||typeof r.id!=='string'||!recordId.test(r.id)||
     !Number.isSafeInteger(r.updated)||r.updated<0||r.updated>8.64e15||typeof r.pinned!=='boolean')throw new Error('Invalid entry');
  const validate=adapters.get(r.project+'/'+r.game);
  const data=validate?.(r.data);
  if(!data)throw new Error('Unsupported save');
  return {project:r.project,game:r.game,id:randomId(),updated:r.updated,pinned:r.pinned,finished:data.finished,revision:data.revision,data:data.snapshot};
 });
}
function randomId(){return Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');}
const importRows=rows=>run('readwrite',store=>{for(const r of rows)store.add(r);});
const api={maxBytes,bytes,read,list,write,pin,remove,archive,prepareImport,importRows,randomId};
if(typeof module!=='undefined')module.exports=api;else root.FourM3Saves=api;
})(globalThis);
