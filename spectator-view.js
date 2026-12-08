;(() => {
 'use strict';
 const $=id=>document.getElementById(id),S=globalThis.Game4M3Spectator;
 const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'de',t=(de,en)=>lang==='en'?en:de;
 const status=$('watch-status'),join=$('watch-join'),stop=$('watch-stop'),board=$('watch-board');
 const games=globalThis.Game4M3WatchGames,hash=location.hash;
 // Only built-in adapters handle fragments. Strip invitation secrets before any requests to Game4M3.
 const game=Object.keys(games).find(key=>hash.startsWith('#'+key+'-watch='))||'schlag',adapter=games[game];
 const invite=S?.parseInvite(game,hash);
 if(hash)history.replaceState(null,'',location.pathname+location.search);
 document.documentElement.lang=lang;
 $('watch-title').textContent=document.title=t(...adapter.title);
 $('watch-home').textContent=t('Zum Spiel','Open game');$('watch-home').href='./'+adapter.home+'?lang='+lang;
 $('watch-intro').textContent=t('Du schaust nur zu und belegst keinen Spielerplatz. Sobald du bestätigst, stellt dein Browser eine Verbindung zu Game4M3 her.','Watch without occupying a player seat. After you confirm, your browser will connect to Game4M3.');
 $('watch-privacy').textContent=t('Datenschutzhinweis zu Game4M3','Game4M3 privacy notice');
 if(lang==='en')$('watch-privacy').href='https://4m3projects.github.io/en/projects/games/game4m3-privacy/';
 join.textContent=t('Jetzt zuschauen','Watch now');stop.textContent=t('Zuschauen beenden','Stop watching');
 if(!invite){status.textContent=t('Öffne einen gültigen Zuschauerlink.','Open a valid spectator link.');return;}
 let watching=false,timer,abort,lag=0,viewer;
 function newViewer(){return S.viewer({game,...invite,validate(s){
  if(!watching||abort?.signal.aborted)return false;
  try{adapter.render(s,{board,status,t});return true;}catch{return false;}
 }});}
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
 join.onclick=()=>{viewer=newViewer();watching=true;join.hidden=true;stop.hidden=false;status.textContent=t('Verbinde …','Connecting…');schedule(0);};
 stop.onclick=()=>{watching=false;pause();stop.hidden=true;join.hidden=false;board.setAttribute('hidden','');status.textContent=t('Zuschauen beendet.','Stopped watching.');join.focus();};
 document.addEventListener('visibilitychange',()=>document.hidden?pause():schedule(0));
 window.addEventListener('pagehide',pause);
})();
