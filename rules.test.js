const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('./rules');
const c=(rule='capture',n=2)=>({id:'localtest',rule,level:5,players:Array.from({length:n},(_,seat)=>({seat,cpu:false,host:seat}))});
const r=d=>({t:'r',d}), m=i=>({t:'m',i});
test('track is a closed loop with forty unique cells and no goal overlap',()=>{
 assert.equal(new Set(R.TRACK.map(String)).size,40);
 for(let i=0;i<40;i++){const a=R.TRACK[i],b=R.TRACK[(i+1)%40];assert.equal(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]),1);}
 assert.equal(R.LANES.flat().filter(p=>R.TRACK.some(q=>String(p)===String(q))).length,0);
});
test('six is required, three initial attempts, current turn passes reproducibly',()=>{
 const cfg=c();let s=R.initial();
 for(const d of [1,2]){s=R.apply(cfg,s,r(d));assert.equal(s.turn,0);assert.equal(s.die,0);}
 s=R.apply(cfg,s,r(4));assert.equal(s.turn,1);assert.equal(s.step,3);
 s=R.apply(cfg,s,r(6));assert.equal(R.moves(s,cfg).length,4);
 s=R.apply(cfg,s,m(2));assert.equal(s.pieces[1][2],0);assert.equal(s.turn,1);
});
test('release takes priority, except when the own starting tile is blocked',()=>{
 const cfg=c(),s=R.initial();s.die=6;s.pieces[0][0]=2;
 assert.deepEqual(R.moves(s,cfg).map(x=>x.i),[1,2,3]);s.pieces[0][0]=0;
 assert.deepEqual(R.moves(s,cfg).map(x=>x.i),[0]);
});
test('one target has three distinct outcomes and no capture in either alternative',()=>{
 const s=R.initial();s.pieces[0][0]=11;s.pieces[1][0]=4;s.die=3;
 const hit=R.apply(c(),s,m(0));assert.equal(hit.pieces[0][0],14);assert.equal(hit.pieces[1][0],-1);
 const short=R.apply(c('short'),s,m(0));assert.equal(short.pieces[0][0],13);assert.equal(short.pieces[1][0],4);
 assert.equal(R.apply(c('block'),s,m(0)),null);
 s.pieces[0][1]=13;assert.equal(R.apply(c('short'),s,m(0)),null);
 s.pieces[0][0]=13;s.pieces[0][1]=-1;s.die=1;assert.equal(R.apply(c('short'),s,m(0)),null);
});
test('foreign starting fields stay protected in both non-capture modes',()=>{
 const s=R.initial();s.pieces[0][0]=8;s.die=2;
 assert.equal(R.moves(s,c('capture')).length,1);
 for(const rule of ['short','block'])assert.equal(R.moves(s,c(rule)).length,0);
 s.die=3;assert.equal(R.moves(s,c('block'))[0].to,11);
});
test('in every variant, only four own pieces in the goal win',()=>{
 for(const rule of R.MODES){
  const cfg=c(rule,4),s=R.initial();s.pieces[0]=[39,41,42,43];s.die=5;assert.equal(R.apply(cfg,s,m(0)),null);
  s.die=2;assert.equal(R.apply(cfg,s,m(0)),null);
  s.die=1;const n=R.apply(cfg,s,m(0));assert.equal(n.winner,0);assert.equal(R.apply(cfg,n,r(6)),null);
 }
});
test('move code includes die and selection; old, corrupt and other match codes fail',()=>{
 const cfg=c(),s=R.initial(),actions=[r(6),m(0)];const raw=R.code(cfg,s,actions);
 const n=R.read(cfg,s,raw);assert.deepEqual(n,R.apply(cfg,R.apply(cfg,s,r(6)),m(0)));
 assert.equal(R.read(cfg,n,raw),null);assert.equal(R.read(c('block'),s,raw),null);
 assert.equal(R.read(cfg,s,raw+'z'),null);assert.equal(R.read(cfg,s,R.code(cfg,s,[r(6)])),null);
});
test('code for a blocked throw advances the waiting player identically',()=>{
 const cfg=c('block'),s=R.initial();s.pieces[0][0]=9;s.pieces[0][1]=-1;
 const a=[r(1)];const n=R.read(cfg,s,R.code(cfg,s,a));assert.equal(n.turn,1);assert.equal(n.last.pass,true);
});
test('human on the correct device batches multiple computer seats',()=>{
 const cfg=c('capture',4);cfg.players[2]={seat:2,cpu:true,host:1};cfg.players[3]={seat:3,cpu:true,host:1};
 const s=R.initial();s.turn=1;s.tries=2;
 const a=[r(2),r(1),r(2),r(3),r(1),r(2),r(3)];
 const n=R.read(cfg,s,R.code(cfg,s,a));assert.equal(n.turn,0);assert.equal(n.step,a.length);
 assert.equal(R.read(cfg,s,R.code(cfg,s,a.slice(0,-1))),null);
});
test('four-player simulations finish under every rule without illegal overlap',()=>{
 let rand=23;const rng=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296;};
 for(let i=0;i<30;i++){
  const cfg=c(R.MODES[i%3],2+i%3);let s=R.initial();
  for(let t=0;t<5000&&s.winner===null;t++){
   const a=s.die?m(R.cpu(cfg,s,rng).i):r(1+Math.floor(rng()*6));
   s=R.apply(cfg,s,a);assert.ok(s);
   const spots=s.pieces.flatMap((ps,seat)=>ps.map(x=>R.at(seat,x)).filter(x=>x!==-1));
   assert.equal(new Set(spots).size,spots.length);
  }
  assert.notEqual(s.winner,null);
 }
});
