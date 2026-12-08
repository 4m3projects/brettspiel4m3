;(() => {
 'use strict';
 const $=id=>document.getElementById(id),R=globalThis.SchlagRules, S=globalThis.Game4M3Spectator;
 const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'de',t=(de,en)=>lang==='en'?en:de;
 const status=$('watch-status'),join=$('watch-join'),stop=$('watch-stop'),board=$('watch-board');
 document.documentElement.lang=lang;
 $('watch-title').textContent=document.title=t('Schlag mich nicht · Zuschauen','Don’t Knock Me Out! · Spectate');
 $('watch-home').textContent=t('Zum Spiel','Open game');$('watch-home').href='./schlag-mich-nicht.html?lang='+lang;
 $('watch-intro').textContent=t('Du schaust nur zu und belegst keinen Spielerplatz. Sobald du bestätigst, stellt dein Browser eine Verbindung zu Game4M3 her.','Watch without occupying a player seat. After you confirm, your browser will connect to Game4M3.');
 $('watch-privacy').textContent=t('Datenschutzhinweis zu Game4M3','Game4M3 privacy notice');
 if(lang==='en')$('watch-privacy').href='https://4m3projects.github.io/en/projects/games/game4m3-privacy/';
 join.textContent=t('Jetzt zuschauen','Watch now');stop.textContent=t('Zuschauen beenden','Stop watching');
 function svg(which,attrs,parent=board){
  const element=document.createElementNS('http://www.w3.org/2000/svg',which);
  for(const [k,v] of Object.entries(attrs))element.setAttribute(k,String(v));
  parent.append(element);return element;
 }
 function show(s){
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
 const invite=S?.parseInvite('schlag',location.hash);
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 if(!invite){status.textContent=t('Öffne einen gültigen Zuschauerlink.','Open a valid spectator link.');return;}
 const viewer=S.viewer({game:'schlag',...invite,validate(s){try{show(s);return true;}catch{return false;}}});
 let watching=false,timer,abort,lag=0;
 function pause(){clearTimeout(timer);abort?.abort();}
 function schedule(delay){clearTimeout(timer);if(watching&&!document.hidden)timer=setTimeout(tick,delay);}
 async function tick(){
  if(!watching||document.hidden||abort)return;
  const c=abort=new AbortController();
  try{
   const r=await viewer.read({signal:c.signal});
   if(!watching||c.signal.aborted)return;
   lag=0;
   if(board.hasAttribute('hidden'))status.textContent=r.ready?t('Warte auf den ersten Spielstand.','Waiting for the first board position.'):t('Warte auf den Start der Partie.','Waiting for the match to start.');
  }catch(e){
   if(!watching||c.signal.aborted)return;
   if(e.status===404){watching=false;stop.hidden=true;status.textContent=t('Die Partie ist nicht mehr verfügbar.','This match is no longer available.');}
   else{lag=Math.min(30000,Math.max(5000,lag*2,(e.retryAfter||0)*1000));if(board.hasAttribute('hidden'))status.textContent=t('Verbindung unterbrochen. Versuche es erneut …','Connection interrupted. Retrying…');}
  }finally{abort=null;schedule(lag||4500);}
 }
 join.hidden=false;
 join.onclick=()=>{watching=true;join.hidden=true;stop.hidden=false;status.textContent=t('Verbinde …','Connecting…');schedule(0);};
 stop.onclick=()=>{watching=false;pause();stop.hidden=true;join.hidden=false;board.setAttribute('hidden','');status.textContent=t('Zuschauen beendet.','Stopped watching.');join.focus();};
 document.addEventListener('visibilitychange',()=>document.hidden?pause():schedule(0));
 window.addEventListener('pagehide',pause);
})();
