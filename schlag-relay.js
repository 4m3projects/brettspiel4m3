;(() => {
 'use strict';
 const {createClient,sessionKey}=globalThis.Game4M3Relay;
 const relay=createClient({storageKey:sessionKey('schlag')});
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
 const invites=globalThis.Game4M3Invite.create({prefix:'schlag-online',rules:settings});
 const {newRoomKey,sealProfile,openProfile}=globalThis.Game4M3Profiles.create('Game4M3:Schlag:profile:2','SMP2');
 function invite(session,opts,roomKey){
  const url=new URL(location.href);url.search=new URLSearchParams(document.documentElement.lang==='en'?{lang:'en'}:{});url.hash='';
  return invites.link(session,roomKey,opts,url.href);
 }
 function parse(hash){
  const found=invites.parse(hash);
  return found&&{gameId:found.gameId,joinKey:found.joinKey,roomKey:found.roomKey,opts:found.rules};
 }
 globalThis.SchlagRelay=Object.freeze({relay,settings,invite,parse,has:invites.has,newRoomKey,sealProfile,openProfile});
})();
