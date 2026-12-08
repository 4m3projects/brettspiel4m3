;(() => {
 'use strict';
 const games=globalThis.Game4M3WatchGames??=(Object.create(null));
 games.chess={title:['Schach · Zuschauen','Chess · Spectate'],home:'schach.html',render};
 const ns='http://www.w3.org/2000/svg', files='abcdefgh',art=new Map();
 function svg(type,attrs,parent){
  const n=document.createElementNS(ns,type);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
  parent.append(n);return n;
 }
 function render(s,{board,status,t}){
  if(!globalThis.ChessWatchState.valid(s))throw Error('snapshot_format');
  const contents=document.createDocumentFragment(),title=svg('title',{},contents),details=[];
  const names={k:t('König','king'),q:t('Dame','queen'),r:t('Turm','rook'),b:t('Läufer','bishop'),n:t('Springer','knight'),p:t('Bauer','pawn')};
  function color(c){return c==='w'?t('Weiß','White'):t('Schwarz','Black');}
  const text={
   playing:t('Am Zug: ','Turn: ')+color(s.turn),
   check:t('Schach. Am Zug: ','Check. Turn: ')+color(s.turn),
   white:t('Schachmatt. Weiß gewinnt.','Checkmate. White wins.'),
   black:t('Schachmatt. Schwarz gewinnt.','Checkmate. Black wins.'),
   stalemate:t('Remis durch Patt.','Draw by stalemate.'),
   repetition:t('Remis durch Stellungswiederholung.','Draw by repetition.'),
   fifty:t('Remis nach der 50-Züge-Regel.','Draw by the fifty-move rule.'),
   material:t('Remis: zu wenig Material.','Draw by insufficient material.')
  }[s.result];
  for(let i=0;i<64;i++){
   const x=i%8,y=Math.floor(i/8),square=files[x]+(8-y);
   const p=s.cells[i],type=p.toLowerCase(),side=p===type?'b':'w';
   svg('rect',{x,y,width:1,height:1,fill:(x+y)%2?'var(--watch-chess-dark)':'var(--watch-chess-light)','data-square':square},contents);
   if(p!=='.'){
    if(!art.has(p))art.set(p,globalThis.ChessPieceArt.art(type,side));
    svg('image',{x:x+.1,y:y+.1,width:.8,height:.8,href:art.get(p),'data-piece':p,'data-square':square},contents);
    details.push(square+' '+color(side)+' '+names[type]);
   }
   if(!x||y===7)svg('text',{x:x+.04,y:y+.17,'font-size':.15,'font-weight':700,fill:(x+y)%2?'#fff':'#212b36'},contents).textContent=(!x?8-y:'')+(y===7?files[x]:'');
  }
  title.textContent=text+' · '+details.join(', ');
  title.id='watch-chess-position';
  board.setAttribute('viewBox','0 0 8 8');board.setAttribute('aria-labelledby','watch-title watch-chess-position');
  board.replaceChildren(contents);
  status.textContent=text;
  board.removeAttribute('hidden');
 }
})();
