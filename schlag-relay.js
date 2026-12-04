;(() => {
 'use strict';
 const {createClient}=globalThis.Game4M3Relay;
 const storageKey='4m3-schlag-relay-test-v1';
 const relay=createClient({storageKey});
 const idOk=value=>typeof value==='string'&&/^[1-9][0-9]{9}$/.test(value);
 const joinKeyOk=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
 const keys=['rule','board','pieces','dice','sides','quick','count'];
 const boards=['classic','ring','polygon','star'];
 const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 function settings(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)&&k!=='colors')||
   !keys.every(key=>Object.hasOwn(value,key))||!['capture','short','block'].includes(value.rule)||!boards.includes(value.board)||
   !int(value.count,['polygon','star'].includes(value.board)?3:2,value.board==='classic'?4:8)||
   !int(value.pieces,1,8)||!int(value.dice,1,4)||!int(value.sides,2,21)||typeof value.quick!=='boolean')return null;
  if(Object.hasOwn(value,'colors')&&(!Array.isArray(value.colors)||value.colors.length!==value.count||!value.colors.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/.test(c))))return null;
  return {...Object.fromEntries(keys.map(key=>[key,value[key]])),...(value.colors?{colors:[...value.colors]}:{})};
 }
 function encode(value){
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
 }
 function invite(session,opts){
  if(!idOk(session?.gameId)||!joinKeyOk(session?.joinKey)||!settings(opts))throw Error('invalid_invite');
  const url=new URL(location.href);url.search=new URLSearchParams(document.documentElement.lang==='en'?{lang:'en'}:{});
  url.hash='smrelay='+encode([1,session.gameId,session.joinKey,settings(opts)]);
  return url.href;
 }
 function parse(hash){
  try{
   const extracted=/^#smrelay=([a-zA-Z0-9_-]{1,2048})$/.exec(hash);
   if(!extracted)return null;
   const [version,gameId,joinKey,opts,names=[]]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(extracted[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
   if(version===1&&idOk(gameId)&&joinKeyOk(joinKey)&&settings(opts)&&Array.isArray(names)&&(names.length===0||names.length===opts.count)&&names.every(n=>typeof n==='string'&&n.length<=26))return {gameId,joinKey,opts:settings(opts),names};
  }catch{}
  return null;
 }
 globalThis.SchlagRelay=Object.freeze({relay,settings,invite,parse});
})();
