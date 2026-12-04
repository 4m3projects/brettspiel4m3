(function(root){
'use strict';
const value={p:100,n:320,b:335,r:500,q:900,k:0};
const limits=[[1,80],[2,180],[3,380],[5,850],[7,1600]];
const MATE=30000,MATE_THRESHOLD=29500;
function square(index){return 'abcdefgh'[index&7]+(8-(index>>4));}
function compact(m){return square(m.from)+square(m.to)+(m.promotion||'');}
function evaluate(chess){
 let score=0,other=0;
 const board=chess.board();
 for(const row of board)for(const p of row)if(p&&p.type!=='k'&&p.type!=='p')other+=value[p.type];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const p=board[y][x];if(!p)continue;
  const advance=p.color==='w'?6-y:y-1, centre=7-Math.abs(x-3.5)-Math.abs(y-3.5);
  const bonus=p.type==='p'?advance*9+centre*4:p.type==='n'?centre*12:p.type==='b'?centre*7:p.type==='r'?advance*2:p.type==='k'?(other>2200?-centre*13+(!advance?4:0):centre*10):centre*2;
  score+=(p.color==='w'?1:-1)*(value[p.type]+bonus);
 }
 return score*(chess.turn()==='w'?1:-1);
}
function priority(m){return (m.captured?1000+value[m.captured]*10-value[m.piece]:0)+(m.promotion?value[m.promotion]:0);}
function choose(chess,level,now=()=>performance.now()){
 const [cap,ms]=limits[level-1]||limits[2],stop=now()+ms;
 const deadline=Symbol('deadline');
 const side=chess.turn();
 const legal=chess._moves();
 if(!legal.length)return null;
 let best=legal[0],maxDepth=0,completedScore=null;
 function search(depth,ply,alpha,beta,q=2){
  if(now()>=stop)throw deadline;
  const checked=chess.isCheck();
  let moves=chess._moves();
  if(!moves.length)return checked?-MATE+ply:0;
  // A mating move still wins when it reaches the draw counter.
  if(chess.isDrawByFiftyMoves())return 0;
  if(depth===0){
   if(q<0)return evaluate(chess);
   if(!checked){
    const base=evaluate(chess);
    if(base>=beta)return base;
    alpha=Math.max(alpha,base);
    moves=moves.filter(m=>m.captured||m.promotion);
   }
  }
  moves.sort((a,b)=>priority(b)-priority(a));
  for(const move of moves){
   chess._makeMove(move);let score;
   try{score=-search(Math.max(0,depth-1),ply+1,-beta,-alpha,depth>0?q:q-1);}
   finally{chess._undoMove();}
   if(score>=beta)return score;
   if(score>alpha)alpha=score;
  }
  return alpha;
 }
 for(let d=1;d<=cap;d++){
  try{
   let top=-32000,pick=best;
   const ordered=legal.slice().sort((a,b)=>a===best?-1:b===best?1:priority(b)-priority(a));
   for(const move of ordered){
    chess._makeMove(move);let score;try{score=-search(d-1,1,-32000,-top,d===1?0:1);}finally{chess._undoMove();}
    if(score>top){top=score;pick=move;}
   }
   // A timed-out pass cannot replace either the last move or its evaluation.
   best=pick;maxDepth=d;completedScore=top;
   if(top>MATE_THRESHOLD)break;
  }catch(e){if(e!==deadline)throw e;break;}
 }
 // The search is relative to the moving side. The UI always reads a
 // white-relative score in this engine's own units, not a win probability.
 const score=completedScore===null?null:completedScore===0?0:side==='b'?-completedScore:completedScore;
 const mate=score>MATE_THRESHOLD?'w':score<-MATE_THRESHOLD?'b':null;
 return {move:compact(best),depth:maxDepth,score,mate};
}
root.SchachEngine={choose,limits};
if(typeof module!=='undefined')module.exports=root.SchachEngine;
})(globalThis);
