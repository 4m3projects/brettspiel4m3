(function(root,factory){
 'use strict';
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ChessPrivateWire=api;
})(globalThis,root=>{
 'use strict';
 // The server exposes the message backlog to watch-key holders. New chess
 // rooms therefore encrypt player traffic independently of viewer snapshots.
 const prefix='CHP1:',fixedBytes=512;
 const utf8=new TextEncoder(), text=new TextDecoder('utf-8',{fatal:true});
 const b64=bytes=>root.btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
 const un64=s=>Uint8Array.from(root.atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const err=()=>Error('chess_private_wire');
 function room(gameId,key,seat){
  if(typeof gameId!=='string'||!/^[1-9][0-9]{9}$/.test(gameId)||typeof key!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(key)||![1,2].includes(seat))throw err();
  const raw=un64(key);
  if(raw.length!==32||b64(raw)!==key)throw err();
  return {raw,aad:utf8.encode('Game4M3:Chess:player:1:'+gameId+':'+seat)};
 }
 async function seal(gameId,key,seat,message){
  if(typeof message!=='string')throw err();
  const {raw,aad}=room(gameId,key,seat),bytes=utf8.encode(message);
  if(!bytes.length||bytes.length>fixedBytes-2)throw err();
  // Uniform size keeps short trainer events indistinguishable by length.
  const plain=new Uint8Array(fixedBytes);
  new DataView(plain.buffer).setUint16(0,bytes.length);plain.set(bytes,2);
  const nonce=root.crypto.getRandomValues(new Uint8Array(12));
  const k=await root.crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);
  const result=await root.crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:aad},k,plain);
  const wire=new Uint8Array(12+result.byteLength);wire.set(nonce);wire.set(new Uint8Array(result),12);
  return prefix+b64(wire);
 }
 async function open(gameId,key,seat,message){
  try{
   const {raw,aad}=room(gameId,key,seat);
   if(typeof message!=='string'||!/^CHP1:[A-Za-z0-9_-]{720}$/.test(message))throw err();
   const wire=un64(message.slice(prefix.length));
   if(wire.length!==fixedBytes+28||b64(wire)!==message.slice(prefix.length))throw err();
   const k=await root.crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
   const clear=await root.crypto.subtle.decrypt({name:'AES-GCM',iv:wire.slice(0,12),additionalData:aad},k,wire.slice(12));
   const length=new DataView(clear).getUint16(0);
   if(length<1||length>fixedBytes-2)throw err();
   return text.decode(new Uint8Array(clear,2,length));
  }catch{throw err();}
 }
 function inviteRules(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const keys=Object.keys(value);
  return !keys.length?{}:keys.length===1&&keys[0]==='privateWire'&&value.privateWire===1?{privateWire:1}:null;
 }
 return Object.freeze({seal,open,inviteRules});
});
