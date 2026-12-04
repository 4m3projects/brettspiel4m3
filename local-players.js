/* Same-browser defaults for numbered seats in local human games. No account or sync. */
(function(root){
'use strict';
const key='4m3-local-players-v1',max=8;
const name=value=>typeof value==='string'?value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,26).replace(/[\ud800-\udbff]$/,'').trim():'';
const figure=value=>typeof value==='string'&&/^[a-z0-9-]{1,60}$/.test(value)?value:'';
const clean=value=>({name:name(value?.name),figure:figure(value?.figure)});
function parse(raw){try{return JSON.parse(raw);}catch{return null;}}
function roster(data){return data?.version===1&&Array.isArray(data.players)?Array.from(data.players.slice(0,max),clean):[];}
const decode=raw=>roster(parse(raw));
function read(storage){
 try{return decode((storage||root.localStorage).getItem(key));}catch{return [];}
}
function defaults(players,index,profile){
 const p=clean(players[index]);
 return index===0&&!p.name&&!p.figure?clean(profile):p;
}
function remember(entries,keepFigures=false,storage){
 try{
  if(!Array.isArray(entries)||entries.length<2||entries.length>max)return false;
  const store=storage||root.localStorage,data=parse(store.getItem(key));
  // Older builds must not overwrite a newer editor's storage format.
  if(data?.version!==undefined&&data.version!==1)return false;
  const players=roster(data);
  entries.forEach((value,i)=>{
   const p=clean(value);
   // Omitted means unavailable in the picker; an explicit empty ID clears it.
   if(keepFigures||value?.figure===undefined)p.figure=players[i]?.figure||'';
   players[i]=p;
  });
  store.setItem(key,JSON.stringify({version:1,players}));return true;
 }catch{return false;}
}
const settingsLink=lang=>'https://4m3projects.github.io'+(lang==='en'?'/en/projects/games/':'/infos/projekte/spiele/')+'#lokale-spieler';
const api={key,clean,decode,read,defaults,remember,settingsLink};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.FourM3LocalPlayers=api;
})(globalThis);
