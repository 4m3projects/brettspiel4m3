(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ChessWatchState=api;
})(globalThis,()=>{
 'use strict';
 const results=['playing','check','white','black','stalemate','repetition','fifty','material'];
 function project(chess){
  const cells=chess.board().flat().map(p=>p?(p.color==='w'?p.type.toUpperCase():p.type):'.').join('');
  const turn=chess.turn();
  const result=chess.isCheckmate()?(turn==='w'?'black':'white'):
   chess.isStalemate()?'stalemate':chess.isThreefoldRepetition()?'repetition':chess.isDrawByFiftyMoves()?'fifty':
   chess.isInsufficientMaterial()?'material':chess.isCheck()?'check':'playing';
  return {v:1,cells,turn,result};
 }
 function valid(s){
  return !!s&&typeof s==='object'&&Object.keys(s).length===4&&s.v===1&&typeof s.cells==='string'&&
   /^[KQRBNPkqrbnp.]{64}$/.test(s.cells)&&s.cells.split('K').length===2&&s.cells.split('k').length===2&&
   ['w','b'].includes(s.turn)&&results.includes(s.result)&&
   (s.result!=='white'||s.turn==='b')&&(s.result!=='black'||s.turn==='w');
 }
 return Object.freeze({project,valid});
});
