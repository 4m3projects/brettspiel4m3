(function(){
'use strict';
const db=globalThis.FourM3Saves,{t,link}=globalThis.SchlagI18n;
const game=globalThis.SchlagSave;
const adapters=new Map([game,globalThis.Schach].filter(Boolean).map(a=>[a.project+'/'+a.game,a]));
const validators=new Map([...adapters].map(([key,adapter])=>[key,adapter.validate]));
// Load the other project's adapter and only its rule engines when storage is opened.
let vierAdapter;
function registerVier(){
 if(vierAdapter)return vierAdapter;
 vierAdapter=(async()=>{
  for(const file of ['rules.js?v=9','cube-rules.js?v=4','fourme-rules.js?v=4','fourme-save.js?v=1']){
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('../vier4m3/'+file,location.href);
    const timeout=setTimeout(()=>{script.remove();reject(new Error('Vier4m3 adapter timeout'));},4000);
    script.onload=()=>{clearTimeout(timeout);resolve();};
    script.onerror=()=>{clearTimeout(timeout);script.remove();reject(new Error('Vier4m3 adapter unavailable'));};
    document.head.append(script);
   });
  }
  const adapter=globalThis.VierFourMeSave;
  if(adapter?.project!=='vier4m3'||adapter.game!=='vier4m3'||typeof adapter.validate!=='function')return;
  const key=adapter.project+'/'+adapter.game;
  adapters.set(key,adapter);validators.set(key,adapter.validate);
 })().catch(()=>{ /* The two built-in game adapters remain usable. */ });
 return vierAdapter;
}

const $=id=>document.getElementById(id);
const dialog=$('catalog-settings-dialog'),details=$('save-settings'),list=$('save-list'),status=$('save-status');
const file=$('save-import'),output=$('save-size'),exportAll=$('save-export');
const el=(tag,text,className)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(className)a.className=className;return a;};
const btn=(text,handler)=>{const b=el('button',text);b.type='button';b.onclick=handler;return b;};
const gameLabel=record=>t(adapters.get(record.project+'/'+record.game)?.name||record.game);
let rendered=0,busy=false;
function download(records){
 const blob=new Blob([JSON.stringify(db.archive(records))],{type:'application/json'});
 if(blob.size>db.maxBytes||records.length>2000){
  status.textContent=t('Diese Auswahl ist zu groß. Sichere die Partien einzeln.');return;
 }
 const url=URL.createObjectURL(blob);
 const a=el('a');a.href=url;a.download='4m3-spielstaende-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
function reportError(){status.textContent=t('Der Browser konnte nicht auf die Spielstände zugreifen.');}
async function modify(operation,message,focusId){
 if(busy)return;
 busy=true;file.disabled=true;
 try{await operation();await refresh(focusId);status.textContent=message;}
 catch{reportError();}
 finally{busy=false;file.disabled=false;}
}
async function refresh(focusId){
 const request=++rendered;
 try{
  await registerVier();
  // Only projects/games explicitly connected to this manager may be changed.
  const entries=(await db.list()).filter(r=>adapters.has(r.project+'/'+r.game));
  if(request!==rendered||!details.open||!dialog.open)return;
  const locale=document.documentElement.lang;
  const date=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'});
  const number=new Intl.NumberFormat(locale,{maximumFractionDigits:1});
  list.replaceChildren();exportAll.disabled=!entries.length;
  output.textContent=t('{0} Spielstände · ca. {1} KB',entries.length,number.format(db.bytes(db.archive(entries))/1024));
  exportAll.onclick=()=>download(entries);
  if(!entries.length)list.append(el('p',t('Hier sind noch keine Partien gespeichert.')));
  for(const entry of entries){
   const adapter=adapters.get(entry.project+'/'+entry.game),valid=adapter.validate(entry.data);
   const item=el('li',null,'save-entry');item.dataset.saveId=entry.id;
   const top=el('div',null,'save-entry-heading');
   top.append(el('strong',gameLabel(entry)),el('small',t(entry.finished?'Abgeschlossen':'Laufend')+' · '+date.format(entry.updated)));
   if(entry.pinned)top.append(el('small',t('Wichtig')));
   const description=valid&&adapter.describe?.(valid.snapshot,t);
   const actions=el('div',null,'actions');
   if(valid){
    const open=el('a',t(entry.finished?'Ansehen':'Fortsetzen'),'action');
    open.href=link(adapter.openLink(entry.id));
    actions.append(open);
   }
   const favorite=btn(t(entry.pinned?'Nicht mehr wichtig':'Als wichtig markieren'),()=>{
    modify(()=>db.pin(entry,!entry.pinned),t(entry.pinned?'Markierung entfernt.':'Partie als wichtig markiert.'),entry.id);
   });
   favorite.dataset.pin='';favorite.setAttribute('aria-pressed',String(entry.pinned));
   const remove=btn(t('Löschen'),()=>{
    const confirmation=el('p',t('Diese Partie nur aus diesem Browser löschen? Eine heruntergeladene Datei bleibt erhalten.'));
    const confirm=btn(t('Endgültig löschen'),()=>modify(()=>db.remove(entry),t('Partie gelöscht.'),'summary'));
    const cancel=btn(t('Abbrechen'),()=>{confirmation.remove();confirm.remove();cancel.remove();remove.hidden=false;remove.focus();});
    remove.hidden=true;actions.append(confirmation,confirm,cancel);cancel.focus();
   });
   actions.append(btn(t('Datei herunterladen'),()=>download([entry])),favorite,remove);
   item.append(top);
   if(description)item.append(el('p',description));
   item.append(actions);list.append(item);
  }
  if(focusId==='summary')details.querySelector('summary').focus();
  else if(focusId)[...list.children].find(r=>r.dataset.saveId===focusId)?.querySelector('[data-pin]')?.focus();
 }catch{reportError();}
}
$('catalog-settings').onclick=()=>dialog.showModal();
details.addEventListener('toggle',()=>{if(details.open)refresh();else rendered++;});
document.addEventListener('schlag-languagechange',()=>{status.textContent='';if(dialog.open&&details.open)refresh();});
$('save-choose-file').onclick=()=>{if(!busy)file.click();};
file.onchange=async()=>{
 const selected=file.files[0];file.value='';
 if(!selected||busy)return;
 busy=true;file.disabled=true;
 try{
  await registerVier();
  if(selected.size>db.maxBytes)throw new Error('Too large');
  const records=db.prepareImport(JSON.parse(await selected.text()),validators);
  await db.importRows(records);
  await refresh();
  status.textContent=t('{0} Spielstände importiert. Vorhandene Partien bleiben erhalten.',records.length);
 }catch(error){
  if(error instanceof SyntaxError||error.message==='Too large'||['Unsupported backup','Invalid entry','Unsupported save'].includes(error.message))status.textContent=t('Die Datei ist keine gültige oder unterstützte 4M3-Sicherung (maximal 8 MB).');
  else reportError();
 }finally{busy=false;file.disabled=false;}
};
try{
 const theme=localStorage.getItem('4m3-theme');
 if(theme==='light'||theme==='dark')document.documentElement.dataset.theme=theme;
}catch{}
addEventListener('pageshow',()=>{if(dialog.open&&details.open)refresh();});
if(new URLSearchParams(location.search).get('settings')==='storage'){
 dialog.showModal();details.open=true;
}
})();
