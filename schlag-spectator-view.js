;(() => {
 'use strict';
 const R=globalThis.SchlagRules;
 const games=globalThis.Game4M3WatchGames??=(Object.create(null));
 games.schlag={title:['Schlag mich nicht · Zuschauen','Don’t Knock Me Out! · Spectate'],home:'schlag-mich-nicht.html',render};
 function render(s,{board,status,t}){
 function svg(which,attrs,parent=board){
  const element=document.createElementNS('http://www.w3.org/2000/svg',which);
  for(const [k,v] of Object.entries(attrs))element.setAttribute(k,String(v));
  parent.append(element);return element;
 }
  if(!s||s.v!==1||!['classic','ring','polygon','star'].includes(s.board)||!Number.isInteger(s.pieces)||s.pieces<1||s.pieces>8||!Array.isArray(s.colors)||s.colors.length<2||s.colors.length>(s.board==='classic'?4:8)||!s.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c))||(['polygon','star'].includes(s.board)&&s.colors.length<3))throw Error('snapshot_format');
  const ps=s.colors.map((color,i)=>({color,seat:s.board==='classic'&&s.colors.length===2?2*i:i}));
  const config={board:s.board,pieces:s.pieces,players:ps};
  const shape=globalThis.SchlagBoards.geometry(config),length=R.trackLength(config),gap=R.startGap(config);
  if(!Array.isArray(s.positions)||s.positions.length!==ps.length||!s.positions.every(p=>Array.isArray(p)&&p.length===s.pieces&&p.every(x=>Number.isInteger(x)&&x>=-1&&x<length+s.pieces))||
   !Number.isInteger(s.turn)||s.turn<0||s.turn>=ps.length||!(s.winner===null||Number.isInteger(s.winner)&&s.winner>=0&&s.winner<ps.length))throw Error('snapshot_format');
  board.replaceChildren();
  if(shape.classic)svg('rect',{x:-.48,y:-.48,width:10.96,height:10.96,rx:.2,fill:'#23374c'});
  else svg('polygon',{points:shape.rim.map(p=>p.join(',')).join(' '),fill:'#23374c'});
  function cell([x,y],r,ink,outline='#8098ad'){
   if(shape.classic)svg('rect',{x:x-r,y:y-r,width:r*2,height:r*2,rx:r*.18,fill:ink,stroke:outline,'stroke-width':.025});
   else svg('circle',{cx:x,cy:y,r,fill:ink,stroke:outline,'stroke-width':.022});
  }
  shape.track.forEach((p,i)=>{const a=ps.find(q=>q.seat*gap===i)?.color;cell(p,shape.fieldRadius,a?a+'77':'#405b75',a);});
  ps.forEach(({color,seat},i)=>{
   for(const p of [...shape.homes[seat],...shape.lanes[seat]])cell(p,shape.homeRadius,color+'55',color);
   s.positions[i].forEach((value,j)=>{
    const [x,y]=value<0?shape.homes[seat][j]:value>=length?shape.lanes[seat][value-length]:shape.track[R.at(seat,value,config)];
    const r=shape.tokenScale*.31;
    svg('circle',{cx:x,cy:y,r,fill:color,stroke:'#111b24','stroke-width':.045});
    svg('text',{x,y:y+r*.36,'text-anchor':'middle','font-size':r*1.1,'font-weight':800,fill:'#101820',stroke:'#fff','stroke-width':.017,'paint-order':'stroke'}).textContent=j+1;
   });
  });
  const dice=Array.isArray(s.dice)&&s.dice.length<=4&&s.dice.every(n=>Number.isInteger(n)&&n>=1&&n<=21)?s.dice.join(' · '):'';
  status.textContent=s.winner===null?t('Am Zug: Spieler ','Turn: Player ')+(s.turn+1)+(dice?' · '+t('Wurf: ','Roll: ')+dice:''):t('Gewonnen: Spieler ','Winner: Player ')+(s.winner+1);
  board.removeAttribute('hidden');
 }
})();
