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
 assert.equal(result.depth,0);assert.equal(result.score,null);assert.equal(result.mate,null);assert.equal(chess.fen(),position);
});

test('engine reports completed forced mate scores from White’s perspective',()=>{
 for(const [fen,side,expected] of [
  ['7k/8/5KQ1/8/8/8/8/8 w - - 0 1','w',29999],
  ['8/8/8/8/8/5kq1/8/7K b - - 0 1','b',-29999]
 ]){
  const chess=new Chess(fen);
  const result=E.choose(chess,3,()=>0);
  assert.equal(result.depth,1);
  assert.equal(result.score,expected);
  assert.equal(result.mate,side);
  assert.equal(chess.fen(),fen);assert.deepEqual(chess.history(),[]);
  chess.move(R.toMove(result.move));
  assert.equal(chess.isCheckmate(),true);
  assert.equal(E.choose(chess,3,()=>0),null);
 }
});
test('engine scores normal material for White regardless of whose turn it is',()=>{
 for(const [placement,owner] of [['4k3/8/8/8/8/8/1Q6/4K3',1],['4k3/1q6/8/8/8/8/8/4K3',-1]]){
  for(const turn of ['w','b']){
   const chess=new Chess(placement+' '+turn+' - - 0 1');
   const result=E.choose(chess,1,()=>0);
   assert.ok(Number.isInteger(result.score)&&Math.abs(result.score)<2000);
   assert.equal(Math.sign(result.score),owner);
   assert.equal(result.mate,null);
   assert.equal(chess.turn(),turn);
  }
 }
});
test('engine discards the score and move of the unfinished search pass',()=>{
 const chess=R.replay(['e2e4','e7e5','g1f3','b8c6']);
 const fen=chess.fen(),history=chess.history();
 let firstPassCalls=0;
 const completed=E.choose(chess,1,()=>{firstPassCalls++;return 0;});
 assert.equal(completed.depth,1);
 assert.ok(Number.isInteger(completed.score));
 let calls=0;
 const partial=E.choose(chess,5,()=>++calls<=firstPassCalls+4?0:1600);
 assert.equal(calls,firstPassCalls+5);
 assert.deepEqual(partial,completed);
 assert.equal(chess.fen(),fen);
 assert.deepEqual(chess.history(),history);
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

test('2D camera stops at the scaled board edges and releases page scroll at fit',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const elements=new Map(), listeners={};
 const el=id=>{
  if(!elements.has(id)){
   const events={}, classes=new Set();
   elements.set(id,{style:{},clientWidth:320,clientHeight:320,offsetWidth:306,offsetHeight:306,
    setAttribute(){},addEventListener(key,fn){events[key]=fn;},events,classes,
    classList:{toggle(key,on){if(on)classes.add(key);else classes.delete(key);}}});
  }
  return elements.get(id);
 };
 const view=el('chess-viewport'),board=el('chess-board');
 const ctx={document:{getElementById:el,addEventListener(){}},
  window:{addEventListener(key,fn){listeners[key]=fn;}},
  SchlagI18n:{t:s=>s}};
 vm.runInNewContext(fs.readFileSync(require.resolve('./camera.js'),'utf8'),ctx);
 const click=id=>el(id).onclick?el(id).onclick():el(id).events.click({detail:1});
 assert.ok(view.classes.has('chess-page-scroll'));
 assert.equal(el('rotate-left').disabled,true);
 const drag=(x,y)=>{
  view.events.pointerdown({button:0,pointerId:1,clientX:0,clientY:0});
  listeners.pointermove({pointerId:1,clientX:x,clientY:y});
  // Start the next gesture fresh without needing real timers.
  ctx.performance={now:()=>0};
  listeners.pointerup({pointerId:1});
 };
 drag(500,-500);assert.equal(board.style.transform,'translate(0px,0px) scale(1)');
 for(let i=0;i<11;i++)click('zoom-in');
 assert.ok(!view.classes.has('chess-page-scroll'));
 drag(500,-500);assert.equal(board.style.transform,'translate(146px,-146px) scale(2)');
 drag(-1000,1000);assert.equal(board.style.transform,'translate(-146px,146px) scale(2)');
 view.clientWidth=460;listeners.resize();
 assert.equal(board.style.transform,'translate(-76px,146px) scale(2)');
 click('zoom-level');
 assert.equal(board.style.transform,'translate(0px,0px) scale(1)');
 assert.ok(view.classes.has('chess-page-scroll'));
 click('view3');assert.equal(el('camera-up').disabled,false);
 assert.ok(!view.classes.has('chess-page-scroll'));
});

test('the host’s target hint choice survives invitation and saved-game validation',()=>{
 const existing=s();
 assert.equal(R.validate(existing).snapshot.showTargets,true);
 const created={...existing,showTargets:false};
 const invitation=R.decode(R.encode({...created,side:'b'}));
 assert.equal(R.validate(invitation).snapshot.showTargets,false);
 assert.equal(R.validate({...created,moves:['e2e4']}).snapshot.showTargets,false);
 assert.equal(R.validate({...created,showTargets:'false'}),null);
});

test('aid settings are strict, separate per side and backwards-compatible',()=>{
 const old=s();
 assert.deepEqual(R.validate(old).snapshot.aidLevels,[2,2]);
 assert.deepEqual(R.validate({...old,showTargets:false}).snapshot.aidLevels,[0,0]);
 const newer=R.validate({...old,aidLevels:[1,5],showTargets:true}).snapshot;
 assert.deepEqual(newer.aidLevels,[1,5]);
 assert.equal(newer.showTargets,false); // Old clients never disclose captures in a 0/1 match.
 assert.deepEqual(R.validate(R.decode(R.encode(newer))).snapshot.aidLevels,[1,5]);
 assert.equal(R.validate({...old,aidLevels:[3,2],showTargets:false}).snapshot.showTargets,true);
 for(const invalid of [null,[],[1],[1,2,3],['1',2],[NaN,0],[1,5.1],[-1,2],[6,0],Array(2)]){
  assert.equal(R.validate({...old,aidLevels:invalid}),null);
 }
});

test('quiet aids hide captures even when their landing square is empty (en passant)',()=>{
 const chess=R.replay(['e2e4','a7a5','e4e5','d7d5']);
 const moves=chess.moves({square:'e5',verbose:true});
 assert.deepEqual(R.hintedMoves(moves,0),[]);
 assert.deepEqual(R.hintedMoves(moves,1).map(m=>m.to),['e6']);
 assert.deepEqual(R.hintedMoves(moves,2).map(m=>m.to).sort(),['d6','e6']);
 assert.deepEqual(R.captureGroups(chess),[{square:'d5',type:'p',routes:[{from:'e5',to:'d6',piece:'p'}]}]);
});

test('capture lists group legal sources, omit pinned moves and deduplicate promotion choices',()=>{
 const both=new Chess('4k3/8/8/3p4/2P1P3/8/8/4K3 w - - 0 1');
 assert.deepEqual(R.captureGroups(both),[{square:'d5',type:'p',routes:[{from:'c4',to:'d5',piece:'p'},{from:'e4',to:'d5',piece:'p'}]}]);
 const pin=new Chess('4r1k1/8/8/8/5p2/4P3/8/4K3 w - - 0 1');
 assert.deepEqual(R.captureGroups(pin),[]);
 const promotion=new Chess('1rk5/P7/8/8/8/8/8/4K3 w - - 0 1');
 assert.equal(promotion.moves({square:'a7',verbose:true}).filter(m=>m.to==='b8').length,4);
 assert.deepEqual(R.captureGroups(promotion),[{square:'b8',type:'r',routes:[{from:'a7',to:'b8',piece:'p'}]}]);
 assert.deepEqual(R.materialValues,{p:1,n:3,b:3,r:5,q:9,k:null});
});

test('player material counts pieces actually on the board, never the king',()=>{
 const board=R.replay(['e2e4','d7d5','e4d5']);
 assert.equal(R.materialTotal(R.roster(board,'w')),39);
 assert.equal(R.materialTotal(R.roster(board,'b')),38);
});

test('position evaluation counts the fifty-move draw without overriding checkmate',()=>{
 const draw=new Chess('7k/8/8/8/8/8/Q7/4K3 w - - 99 80');
 assert.ok(draw.moves({verbose:true}).every(move=>{
  draw.move(move);const result=draw.isDrawByFiftyMoves()&&!draw.isCheckmate();draw.undo();return result;
 }));
 const neutral=E.choose(draw,2,()=>0);
 assert.equal(neutral.score,0);
 assert.equal(neutral.mate,null);
 const winning=new Chess('8/8/8/8/8/5kq1/8/7K b - - 99 80');
 const found=E.choose(winning,2,()=>0);
 assert.equal(found.move,'g3g2');
 assert.equal(found.mate,'b');
 winning.move(R.toMove(found.move));
 assert.equal(winning.isDrawByFiftyMoves(),true);
 assert.equal(winning.isCheckmate(),true);
});

test('relay seat and chess color are independent and setup is anonymous',()=>{
 const mode=R.relaySetup('b',[2,4]);
 assert.equal(mode,'C1-b-24');
 const setup=R.relayConfig(mode);
 const host=R.relayBoard('1234567890',1,setup),guest=R.relayBoard('1234567890',2,setup);
 assert.equal(host.side,'b');
 assert.equal(guest.side,'w');
 assert.equal(R.replay(guest.moves).turn(),'w');
 assert.equal(R.blackAtBottom(host,R.replay(host.moves)),true);
 assert.equal(R.blackAtBottom(guest,R.replay(guest.moves)),false);
 assert.deepEqual(host.players,[{name:'',figure:''},{name:'',figure:''}]);
 assert.equal(R.validate(guest).snapshot.mode,'server');
 assert.equal(R.relayBoard('1234567890',2,R.relayConfig('C1-b-29')),null);
 assert.equal(R.relayBoard('1234567890',7,setup),null);
 assert.equal(R.relayConfig('C1-b-24 Ada'),null);
 assert.equal(R.relaySetup('b',[1,6]),null);
});
test('trainer calls reveal no candidate, and use is attached to the played legal move only',()=>{
 const match='1234567890',moves=['e2e4'];
 const notice=R.coachNotice(match,moves,'h');
 assert.match(notice,/^CT1-h-[A-Z0-9]+$/);
 assert.equal(R.readCoachNotice(notice,match,moves),'h');
 assert.equal(R.readCoachNotice(notice,match,[]),null);
 assert.equal(R.readCoachNotice(notice+'-e7e5',match,moves),null);
 assert.equal(R.coachNotice(match,moves,'e'),null);
 const normal=R.coachMoveWire(match,moves,'a7a5',false);
 assert.deepEqual(R.readCoachMove(normal,match,moves,true),{move:'a7a5',used:false});
 const used=R.coachMoveWire(match,moves,'e7e5',true);
 assert.deepEqual(R.readCoachMove(used,match,moves,true),{move:'e7e5',used:true});
 assert.equal(R.readCoachMove(used,match,moves,false),null);
 assert.equal(R.readCoachMove(used,match,[],true),null);
});
test('online coach levels and the history survive a reload, while old setup still decodes',()=>{
 const config=R.relayConfig(R.relaySetup('b',[0,5],true));
 assert.deepEqual(config,{hostSide:'b',aidLevels:[0,5],coachAudit:true});
 assert.deepEqual(R.relayConfig('C1-b-25'),{hostSide:'b',aidLevels:[2,5]});
 const board=R.relayBoard('1234567890',1,config);
 assert.deepEqual(R.validate({...board,moves:['e2e4','e7e5'],coachEvents:[[1,'h'],[1,'u']]}).snapshot.coachEvents,[[1,'h'],[1,'u']]);
 assert.equal(R.validate({...board,moves:['e2e4','e7e5'],coachEvents:[[1,'u']]}),null);
 assert.equal(R.validate({...board,moves:['e2e4'],coachEvents:[[1,'h'],[1,'u']]}),null);
});
