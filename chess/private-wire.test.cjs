const assert=require('node:assert/strict');
const test=require('node:test');
const C=require('./private-wire.js'),W=require('./watch-state.js');
require('./vendor.js');
const R=require('./core.js');
const key=()=>Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
const id='1781812759';

test('player relay encrypts all payload types with one wire size and a random nonce',async()=>{
 const secret=key(),examples=['C2-w-50','CA1-4','CT1-h-KM0','S1-e2e4-AA:T','CP2:Avatar.Gast','CL1', 'Umlaute🐾'];
 const sizes=new Set();
 for(const x of examples){
  const wire=await C.seal(id,secret,1,x);
  assert.match(wire,/^CHP1:/);assert.ok(!wire.includes(x));
  assert.equal(await C.open(id,secret,1,wire),x);
  assert.notEqual(wire,await C.seal(id,secret,1,x));
  sizes.add(wire.length);
 }
 assert.equal(sizes.size,1);
 assert.ok([...sizes][0]<2048);
});
test('new rooms require the player key, intended room and sender and reject plaintext',async()=>{
 const secret=key(),wire=await C.seal(id,secret,1,'CT1-h-KM0');
 for(const [room,keyValue,seat,message] of [
  [id,key(),1,wire],[id,secret,2,wire],['1781812760',secret,1,wire],[id,secret,1,'CT1-h-KM0'],
  [id,secret,1,wire.slice(0,40)+(wire[40]==='a'?'b':'a')+wire.slice(41)]
 ])await assert.rejects(C.open(room,keyValue,seat,message),/chess_private_wire/);
 assert.deepEqual(C.inviteRules({privateWire:1}),{privateWire:1});
 assert.deepEqual(C.inviteRules({}),{}); // Existing sessions continue using their original format.
 assert.equal(C.inviteRules({privateWire:2}),null);
 assert.equal(C.inviteRules({privateWire:1,profile:'Gast'}),null);
});
test('spectator projection contains only board, side and result',()=>{
 const chess=R.replay(['f2f3','e7e5','g2g4','d8h4']);
 const checked=W.project(chess);
 assert.deepEqual(Object.keys(checked).sort(),['cells','result','turn','v']);
 assert.equal(checked.result,'black');assert.equal(checked.turn,'w');assert.equal(checked.cells[39],'q');
 assert.equal(W.valid(checked),true);assert.equal(W.valid({...checked,players:['Isa','Jens']}),false);
 assert.equal(W.valid({...checked,cells:'bad'}),false);assert.equal(W.valid({...checked,turn:'b'}),false);
 const initial=W.project(R.replay([]));assert.equal(W.valid(initial),true);assert.equal(initial.result,'playing');
});
