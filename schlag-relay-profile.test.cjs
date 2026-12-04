const test=require('node:test');
const assert=require('node:assert/strict');

globalThis.Game4M3Relay={createClient:()=>({})};
globalThis.location={href:'https://games.invalid/schlag-mich-nicht.html'};
globalThis.document={documentElement:{lang:'de'}};
require('./schlag-relay.js');
const {invite,parse,newRoomKey,sealProfile,openProfile}=globalThis.SchlagRelay;
const gameId='1234567890',joinKey='a'.repeat(64);
const opts={rule:'capture',board:'classic',pieces:4,dice:1,sides:6,quick:false,count:2};

test('room privacy key stays in the invitation fragment, with no profile in the link',()=>{
 const roomKey=newRoomKey();
 const url=new URL(invite({gameId,joinKey},opts,roomKey));
 assert.equal(url.search,'');
 assert.deepEqual(parse(url.hash),{gameId,joinKey,opts,names:[],roomKey});
 const legacy=new URL(invite({gameId,joinKey},opts));
 assert.deepEqual(parse(legacy.hash),{gameId,joinKey,opts,names:[]});
 assert.notEqual(roomKey,newRoomKey());
});
test('display data is authenticated for the matching room and seat',async()=>{
 const roomKey=newRoomKey(), profile={name:'Namenlos 🐹',figure:'andy'};
 const ciphertext=await sealProfile(roomKey,gameId,2,profile);
 assert.match(ciphertext,/^SMP2:/);
 assert.ok(!ciphertext.includes(profile.name)&&!ciphertext.includes(profile.figure));
 assert.notEqual(ciphertext,await sealProfile(roomKey,gameId,2,profile));
 assert.deepEqual(await openProfile(roomKey,gameId,2,ciphertext),profile);
 assert.equal(await openProfile(roomKey,gameId,1,ciphertext),null);
 assert.equal(await openProfile(roomKey,'2234567890',2,ciphertext),null);
 assert.equal(await openProfile(newRoomKey(),gameId,2,ciphertext),null);
});
