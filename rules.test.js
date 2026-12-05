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
test('two dice can combine to bring out a piece; a multi-dice six is not a bonus roll',()=>{
 const cfg={...c(),dice:2},base=R.initial();
 const rolled=R.apply(cfg,base,{t:'w',ds:[2,4]});
 assert.deepEqual(R.multiMoves(rolled,cfg).map(m=>m.mask),[3,3,3,3]);
 const next=R.apply(cfg,rolled,{t:'p',i:0,mask:3});
 assert.equal(next.pieces[0][0],0);assert.equal(next.die,0);assert.equal(next.turn,1);
 assert.deepEqual(next.rolled,[2,4]);
});
test('multi-dice players may split a roll among different pieces without reusing a die',()=>{
 const cfg={...c(),dice:2},base=R.initial();base.pieces[0]=[0,11,-1,-1];
 const rolled=R.apply(cfg,base,{t:'w',ds:[2,4]});
 const a=R.apply(cfg,rolled,{t:'p',i:0,mask:1});assert.equal(a.turn,0);assert.deepEqual(a.dice,[0,4]);
 assert.equal(R.apply(cfg,a,{t:'p',i:1,mask:1}),null);
 const b=R.apply(cfg,a,{t:'p',i:1,mask:2});assert.equal(b.turn,1);assert.deepEqual(b.pieces[0],[2,15,-1,-1]);
});
test('unused dice are passed when they cannot produce a legal move',()=>{
 const cfg={...c('block'),dice:4},base=R.initial();
 assert.equal(R.apply(cfg,base,{t:'w',ds:[1,1,1,1]}).turn,1);
 base.pieces[0]=[40,41,42,-1];
 const rolled=R.apply(cfg,base,{t:'w',ds:[1,1,1,6]});assert.equal(rolled.die,1);
 const n=R.apply(cfg,rolled,{t:'p',i:3,mask:8});assert.equal(n.die,1);
 assert.equal(R.apply(cfg,n,{t:'p',i:3,mask:7}).turn,1);
});
test('multi-dice code replay respects remaining dice and checks the full batch',()=>{
 const cfg={...c('capture',3),dice:2};cfg.players[2]={seat:2,cpu:true,host:1};
 const base=R.initial();base.turn=1;
 const actions=[{t:'w',ds:[2,4]},{t:'p',i:0,mask:3},{t:'w',ds:[1,5]},{t:'p',i:0,mask:3}];
 const end=R.read(cfg,base,R.code(cfg,base,actions));
 assert.deepEqual(end,actions.reduce((s,a)=>R.apply(cfg,s,a),base));assert.equal(end.turn,0);
 assert.equal(R.read(cfg,base,R.code(cfg,base,actions.slice(0,3))),null);
 assert.equal(R.read({...cfg,dice:3},base,R.code(cfg,base,actions)),null);
});
test('alternative dice release on their highest face, including W2, W4 and W21',()=>{
 for(const sides of [2,4,8,21]){
  const cfg={...c(),sides},s=R.initial();
  assert.equal(R.apply(cfg,s,r(sides+1)),null);
  assert.equal(R.apply(cfg,s,r(sides-1)).die,0);
  const a=[r(sides),m(0)];const n=R.read(cfg,s,R.code(cfg,s,a));
  assert.equal(n.pieces[0][0],0);assert.equal(n.turn,0);
  assert.equal(R.read({...cfg,sides:6},s,R.code(cfg,s,a)),null);
 }
});
test('high-faced multi-dice values survive compact codes and cannot be reused',()=>{
 const cfg={...c(),sides:21,dice:4},s=R.initial();
 const a=[{t:'w',ds:[14,7,10,12]},{t:'p',i:0,mask:3},{t:'p',i:0,mask:4},{t:'p',i:0,mask:8}];
 const n=R.read(cfg,s,R.code(cfg,s,a));
 assert.deepEqual(n.rolled,[14,7,10,12]);assert.equal(n.turn,1);assert.equal(n.pieces[0][0],22);
 const bad=[...a.slice(0,2),{t:'p',i:0,mask:1}];
 assert.equal(R.read(cfg,s,R.code(cfg,s,bad)),null);
});
test('quick exit uses any value without making release mandatory',()=>{
 const cfg={...c(),sides:8,quick:true},base=R.initial();
 let s=R.apply(cfg,base,r(1));
 assert.equal(s.die,1);
 s=R.apply(cfg,s,m(0));assert.equal(s.pieces[0][0],0);assert.equal(s.turn,1);
 const running=R.initial();running.pieces[0][0]=4;
 const next=R.apply(cfg,running,r(3));
 assert.deepEqual(R.moves(next,cfg).map(m=>[m.i,m.to]),[[0,7],[1,0],[2,0],[3,0]]);
 assert.equal(R.read({...cfg,quick:false},base,R.code(cfg,base,[r(1),m(0)])),null);
});
test('with multiple dice quick exit spends just one die and leaves the rest',()=>{
 const cfg={...c(),dice:2,sides:8,quick:true},base=R.initial();
 const roll={t:'w',ds:[1,3]},move={t:'p',i:0,mask:1};
 const s=R.apply(cfg,base,roll);assert.equal(R.apply(cfg,s,{t:'p',i:0,mask:3}),null);
 const n=R.apply(cfg,s,move);
 assert.deepEqual(n.dice,[0,3]);assert.equal(n.turn,0);
 const end=R.read(cfg,base,R.code(cfg,base,[roll,move,{t:'p',i:0,mask:2}]));
 assert.equal(end.turn,1);assert.equal(end.pieces[0][0],3);
});
test('round board scales with the seats and keeps starts equidistant',()=>{
 for(let n=2;n<=8;n++){
  const cfg={...c('capture',n),board:'ring'};
  assert.equal(R.initial(cfg).pieces.length,n);
  assert.equal(R.trackLength(cfg),n*10);
  for(let i=0;i<n;i++){
   assert.equal(R.at(i,0,cfg),i*10);
   assert.equal(R.at(i,10,cfg),((i+1)%n)*10);
   assert.equal(R.at(i,n*10,cfg),-1);
  }
 }
});
test('round-board captures wrap around the shared track and last goal wins',()=>{
 const cfg={...c('capture',8),board:'ring'},s=R.initial(cfg);
 s.turn=7;s.pieces[7][0]=9;s.pieces[0][0]=1;s.die=2;
 const hit=R.apply(cfg,s,m(0));assert.equal(hit.pieces[0][0],-1);assert.equal(hit.turn,0);
 const last=R.initial(cfg);last.turn=7;last.die=1;last.pieces[7]=[79,81,82,83];
 assert.equal(R.apply(cfg,last,m(0)).winner,7);
});
test('round board and classic board reject one another’s turn codes',()=>{
 const cfg={...c(),board:'ring'},s=R.initial(cfg),a=[r(6),m(0)];
 assert.equal(R.read(c(),R.initial(c()),R.code(cfg,s,a)),null);
 assert.equal(R.read(cfg,s,R.code(cfg,s,a)).pieces[0][0],0);
});
test('eight round-board seats finish a mixed multi-dice game',()=>{
 let rand=23;const rng=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296;};
 const cfg={...c('short',8),dice:2,sides:8,quick:true,board:'ring'};let s=R.initial(cfg);
 for(let t=0;t<5000&&s.winner===null;t++){
  const x=s.die?R.cpu(cfg,s,rng):null;
  const a=s.die?{t:'p',i:x.i,mask:x.mask}:{t:'w',ds:[1+Math.floor(rng()*8),1+Math.floor(rng()*8)]};
  s=R.apply(cfg,s,a);assert.ok(s);
 }
 assert.notEqual(s.winner,null);
});
test('the classic four-piece geometry matches the original path and lanes exactly',()=>{
 const shape=require('./board-shapes').geometry(c());
 assert.deepEqual(shape.track,R.TRACK);assert.deepEqual(shape.lanes,R.LANES);
});
test('all shapes have sufficient private homes and goals with 1 to 8 pieces',()=>{
 const shapes=require('./board-shapes');
 for(const kind of R.BOARDS)for(const players of (kind==='classic'?[2,4]:[3,4,5,8]))for(let pieces=1;pieces<=8;pieces++){
  const cfg={...c('capture',players),board:kind,pieces},shape=shapes.geometry(cfg);
  assert.equal(shape.track.length,R.trackLength(cfg));
  assert.equal(new Set(shape.track.map(String)).size,shape.track.length);
  assert.equal(shape.homes.length,R.seatSlots(cfg));assert.ok(shape.homes.every(x=>x.length===pieces));
  assert.ok(shape.lanes.every(x=>x.length===pieces));
  assert.equal(R.initial(cfg).pieces[0].length,pieces);
  for(const [x,y] of [...shape.track,...shape.homes.flat(),...shape.lanes.flat()])assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&x>=-.6&&x<=10.6&&y>=-.6&&y<=10.6);
 }
});
test('the eighth classic piece has a legal move code and eight figures are required to win',()=>{
 const cfg={...c('capture',4),pieces:8},s=R.initial(cfg),a=[r(6),m(7)];
 assert.equal(R.read(cfg,s,R.code(cfg,s,a)).pieces[0][7],0);
 const last=R.initial(cfg),n=R.trackLength(cfg);last.die=1;last.pieces[0]=[n-1,...Array.from({length:7},(_,i)=>n+1+i)];
 assert.equal(R.apply(cfg,last,m(0)).winner,0);
 assert.equal(R.read(c('capture',4),R.initial(c('capture',4)),R.code(cfg,s,a)),null);
});
test('release choices recommend the lowest piece still home, including a returned piece',()=>{
 const cfg=c(),s=R.initial(cfg);s.die=6;
 const offered=()=>R.preferredRelease(s,cfg,R.moves(s,cfg)).map(x=>x.i);
 assert.deepEqual(offered(),[0]);
 s.pieces[0]=[2,9,-1,-1];assert.deepEqual(offered(),[2]);
 s.pieces[0]=[-1,9,13,-1];assert.deepEqual(offered(),[0]);
 s.pieces[0]=[-1,0,13,-1];assert.deepEqual(offered(),[1,2]);
 assert.equal(R.apply(cfg,{...s,pieces:[[-1,9,13,-1],s.pieces[1],s.pieces[2],s.pieces[3]]},m(3)).pieces[0][3],0,'older choices remain legal');
});
test('release preference preserves track choices and dice masks',()=>{
 const cfg={...c(),quick:true,dice:2},s=R.initial(cfg);
 s.pieces[0][0]=4;s.die=1;s.dice=[2,4];
 const options=R.preferredRelease(s,cfg,R.multiMoves(s,cfg));
 assert.deepEqual(options.filter(x=>x.i===1).map(x=>x.mask),[1,2]);
 assert.deepEqual(options.filter(x=>x.i===0).map(x=>x.mask),[1,2,3]);
 assert.ok(options.every(x=>x.i<=1));
 assert.equal(R.cpu(cfg,s,()=>.5).i,1);
});
test('a valid old-format move code yields the same state and a complete roll/action log',()=>{
 const cfg=c(),s=R.initial(cfg),actions=[r(6),m(0),r(2),m(0)];
 const raw=R.code(cfg,s,actions),decoded=R.readTurn(cfg,s,raw);
 assert.deepEqual(decoded.state,R.read(cfg,s,raw));
 assert.deepEqual(decoded.events.map(e=>e.step),[1,2,3,4]);
 assert.deepEqual(decoded.events[0],{step:1,seat:0,roll:[6],pass:false});
 assert.deepEqual(decoded.events[1],{step:2,seat:0,i:0,from:-1,to:0,d:6,hit:null,winner:false});
 assert.equal(decoded.events[3].to,2);
 assert.equal(R.readTurn(cfg,decoded.state,raw),null);
 assert.equal(R.readTurn(cfg,s,raw+'z'),null);
});
test('home positions have reflection symmetry on both axes at every size and leave the middle open for eight figures',()=>{
 const shapes=require('./board-shapes');
 const round=x=>Math.abs(x)<1e-8?0:Math.round(x*1e8);
 for(const board of R.BOARDS)for(const players of (board==='classic'?[2,3,4]:[3,4,5,6,7,8]))for(let pieces=1;pieces<=8;pieces++){
  const cfg={...c('capture',players),board,pieces},shape=shapes.geometry(cfg);
  for(const [seat,home] of shape.homes.entries()){
   const [sx,sy]=shape.track[seat*R.startGap(cfg)];
   const angle=Math.atan2(sy-5,sx-5),cx=home.reduce((s,[x])=>s+x,0)/pieces,cy=home.reduce((s,[,y])=>s+y,0)/pieces;
   const projected=home.map(([x,y])=>shape.classic?[x-cx,y-cy]:[
    (x-cx)*Math.cos(angle)+(y-cy)*Math.sin(angle),-(x-cx)*Math.sin(angle)+(y-cy)*Math.cos(angle)
   ]);
   const coordinates=new Set(projected.map(([x,y])=>[round(x),round(y)].join(',')));
   assert.equal(coordinates.size,pieces);
   for(const [x,y] of projected){
    assert.ok(coordinates.has([round(-x),round(y)].join(',')),[board,players,pieces,seat,'x']);
    assert.ok(coordinates.has([round(x),round(-y)].join(',')),[board,players,pieces,seat,'y']);
   }
   if(pieces===8)assert.ok(!coordinates.has('0,0'));
  }
 }
});
test('relay dice preview is tied to the current turn state and never advances it',()=>{
 const cfg={...c(),quick:true},s=R.initial(cfg),a={t:'r',d:4};
 const wire=R.rollPreview(cfg,s,a);
 assert.match(wire,/^SMR1-/);
 assert.deepEqual(R.readRollPreview(cfg,s,wire),{step:1,seat:0,values:[4]});
 assert.equal(s.step,0);
 assert.equal(s.die,0);
 assert.equal(R.readRollPreview(cfg,R.apply(cfg,s,a),wire),null);
 assert.equal(R.rollPreview(c(),R.initial(c()),{t:'r',d:4}),null);
 const m={...cfg,dice:4,sides:8},ms=R.initial(m),values=[1,8,2,7];
 assert.deepEqual(R.readRollPreview(m,ms,R.rollPreview(m,ms,{t:'w',ds:values})),{step:1,seat:0,values});
});
test('board dice placement is separate from the roll and bounded in board coordinates',()=>{
 const cfg={...c(),quick:true},s=R.initial(cfg),a={t:'r',d:4};
 const base=R.rollPreview(cfg,s,a);
 assert.deepEqual(R.splitDiceSpot(base+'@20,-49'),{code:base,spot:[20,-49]});
 assert.equal(R.readRollPreview(cfg,s,R.splitDiceSpot(base+'@20,-49').code).values[0],4);
 for(const suffix of ['', '@0.1,50','@1301,500','@500,-301','@abc,50','@1,2,3'])assert.equal(R.splitDiceSpot(base+suffix),null);
 assert.equal(s.step,0);
});
test('CPU selection uses the active seat strength rather than the shared fallback',()=>{
 const c={id:'level-test',rule:'capture',level:3,players:[
  {seat:0,name:'A',cpu:false,host:0},{seat:1,name:'B',cpu:true,host:0},{seat:2,name:'C',cpu:true,host:0}
 ],cpuLevels:[null,1,5]};
 const a=R.initial(c); a.turn=1;a.die=2;a.pieces[1]=[0,14,-1,-1];
 const b=R.initial(c); b.turn=2;b.die=2;b.pieces[2]=[0,14,-1,-1];
 assert.equal(R.cpu(c,a,()=>0).i,0);
 assert.equal(R.cpu(c,b,()=>0).i,1);
});
