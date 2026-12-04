const test=require('node:test');
const assert=require('node:assert/strict');
require('./vendor.js');
const R=require('./core.js');
const E=require('./engine.js');
const Chess=globalThis.BoardChess;
const s=(moves=[],overrides={})=>({version:1,mode:'remote',side:'w',match:'sample',level:3,players:[{name:'Ada',figure:'owl'},{name:'Bob',figure:''}],moves,pending:'',...overrides});
test('standard legal moves, mate, pins and illegal turns',()=>{
 assert.equal(R.replay([]).moves().length,20);
 assert.equal(R.replay(['e2e5']),null);
 const mate=['f2f3','e7e5','g2g4','d8h4'];
 assert.equal(R.replay(mate).isCheckmate(),true);
 assert.equal(R.replay([...mate,'a2a3']),null);
 assert.equal(R.validate(s(mate)).finished,true);
 const pin=new Chess('4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1');
 assert.throws(()=>pin.move({from:'e2',to:'f2'}));
});
test('castling, en passant and promotion',()=>{
 const castle=R.replay(['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1']);
 assert.equal(castle.get('f1').type,'r');
 assert.equal(castle.history().at(-1),'O-O');
 const ep=R.replay(['e2e4','a7a6','e4e5','d7d5','e5d6']);
 assert.equal(ep.get('d5'),undefined);
 const p=new Chess('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
 assert.equal(p.moves({square:'a7'}).length,4);
 p.move(R.toMove('a7a8n'));assert.equal(p.get('a8').type,'n');
});
test('draws and position replay',()=>{
 const repeated=R.replay(['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8']);
 assert.equal(repeated.isThreefoldRepetition(),true);
 assert.equal(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').isStalemate(),true);
 assert.equal(new Chess('4k3/8/8/8/8/8/8/4K3 w - - 0 1').isInsufficientMaterial(),true);
 assert.equal(new Chess('4k3/8/8/8/8/8/8/4K2R w - - 100 51').isDrawByFiftyMoves(),true);
});
test('remote move checksums bind code to match and prior moves; save retains pending',()=>{
 const code=R.pack('sample',[],'e2e4');
 assert.equal(R.unpack(code,'sample',[]),'e2e4');
 assert.equal(R.unpack(code,'elsewhere',[]),null);
 assert.equal(R.unpack(code,'sample',['a2a3']),null);
 assert.deepEqual(R.decode(R.encode(s())),s());
 assert.equal(R.validate(s(['e2e4'],{pending:code})).snapshot.pending,code);
 assert.equal(R.validate(s(['e2e4'],{pending:code,side:'b'})),null);
});
test('engine sees mate and makes a legal move even at timeout; no state corruption',()=>{
 const chess=R.replay(['f2f3','e7e5','g2g4']);
 const position=chess.fen(),h=chess.history();
 assert.equal(E.choose(chess,3).move,'d8h4');
 assert.equal(chess.fen(),position);assert.deepEqual(chess.history(),h);
 let ticks=0;const result=E.choose(chess,5,()=>ticks+=3000);
 assert.ok(chess.moves({verbose:true}).some(m=>m.lan===result.move));
 assert.equal(result.depth,0); assert.equal(chess.fen(),position);
});
test('live piece roster reflects a capture; full history keeps the original turn numbers',()=>{
 const chess=R.replay(['e2e4','d7d5','e4d5','g8f6']);
 assert.deepEqual(R.roster(chess,'w').at(-1),{type:'p',squares:['a2','b2','c2','d2','d5','f2','g2','h2']});
 assert.deepEqual(R.roster(chess,'b').at(-1),{type:'p',squares:['a7','b7','c7','e7','f7','g7','h7']});
 const log=R.moveLog(chess);
 assert.deepEqual(log.map(r=>[r.number,r.move.color,r.move.san,r.isLast]),[[1,'w','e4',false],[1,'b','d5',false],[2,'w','exd5',false],[2,'b','Nf6',true]]);
 assert.equal(log[2].move.captured,'p');
 chess.undo();
 assert.deepEqual(R.roster(chess,'b').find(g=>g.type==='n').squares,['b8','g8']);
 const custom=new Chess('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
 custom.move(R.toMove('a7a8q'));
 assert.deepEqual(R.roster(custom,'w'),[{type:'k',squares:['e1']},{type:'q',squares:['a8']}]);
});
test('same-device view follows turns; multi-device and CPU stay player-relative',()=>{
 const before=R.replay([]),after=R.replay(['e2e4']),mate=R.replay(['f2f3','e7e5','g2g4','d8h4']);
 assert.equal(R.blackAtBottom({mode:'local',side:'w'},before),false);
 assert.equal(R.blackAtBottom({mode:'local',side:'w'},after),true);
 assert.equal(R.blackAtBottom({mode:'local',side:'w'},after,false),false);
 assert.equal(R.blackAtBottom({mode:'local',side:'w'},mate),true);
 for(const mode of ['cpu','remote']){
  assert.equal(R.blackAtBottom({mode,side:'w'},after),false);
  assert.equal(R.blackAtBottom({mode,side:'b'},before),true);
  assert.equal(R.blackAtBottom({mode,side:'b'},before,false),false);
 }
});
