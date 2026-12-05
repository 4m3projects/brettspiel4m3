(function(){
'use strict';
const $=id=>document.getElementById(id),R=globalThis.Schach,D=globalThis.FourM3Saves,I=globalThis.SchlagI18n,localPlayers=globalThis.FourM3LocalPlayers;
const offline=document.documentElement.hasAttribute('data-offline')||location.protocol==='file:';
const canonical='https://4m3projects.github.io/brettspiel4m3/schach.html';
const t=(de,...args)=>I.t(de,...args);
const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
const btn=(text,run)=>{const a=el('button',text);a.type='button';a.onclick=run;return a;};
const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const put=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const profile=()=>{try{return JSON.parse((offline?read('4m3-schlag-offline-profile-v1'):null)??read('4m3-player-profile-v1')??read('4m3-schlag-profile-v1'))||{};}catch{return {};}};
const color=c=>t(c==='w'?'Weiß':'Schwarz');
const opposite=c=>c==='w'?'b':'w';
const pieces={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const pieceNames={k:'König',q:'Dame',r:'Turm',b:'Läufer',n:'Springer',p:'Bauer'};
const letters={k:'K',q:'Q',r:'R',b:'B',n:'N',p:'P'};
const figures=offline?{}:globalThis.SchlagFigures||{};
const figureUrl=id=>Object.hasOwn(figures,id)?'/spiele-assets/figuren/'+figures[id].file:'';
const figureLabel=id=>Object.hasOwn(figures,id)?figures[id][I.lang]:'';
const themeKey='4m3-theme',soundKey='4m3-chess-sound-v1';
const resumeKey=offline?'4m3-chess-offline-v1':'4m3-chess-resume-v1';
let revision=0,archiveFailed=false;
let sound=read(soundKey)!=='off',audio=null;
const setupFigure=['',''],setupNames=[],chosenFigures=[],selectedProfiles=[],appliedProfiles=[];
let cpuFigure='';
const sideIds=['w','b'];
const profileMenus=[[],[]];
let chess=null,game=null,archive=null,selected='',captureChoice=null,viewOverride=null,squareFocus='e2',thinking=false,worker=null,workerTimer=null,stopScanner=null,dialogTrigger=null;
let historyUpdate=null;
let coachRequest=null,coachMove=null,coachFailed=false,coachPreview=false,coachAnalysis=null,positionFailed=false;
const dialog=$('chess-dialog'),dialogBody=$('chess-dialog-body');
const startHash=location.hash;
const relayEnabled=!offline;
const relayStrings={
 'Deine Trainerstufe':'Your coach level',
 'Online wählt jeder beim Start oder Beitritt seine eigene Trainerstufe. Ohne gespeicherte Auswahl ist Stufe 0 eingestellt.':'Online, each player chooses their own coach level when starting or joining. If there is no saved choice, the default is level 0.',
 'Trainer {0}':'Coach {0}',
 'Trainer 0 · Aus':'Coach 0 · Off',
 'Trainerstufe wird übertragen …':'Sharing coach level …',
 'Trainerstufe der anderen Person ausstehend':'Waiting for the other player’s coach level',
 'Die Trainerstufe und der Einsatz des Trainers sind für beide sichtbar. Nicht gespielte Vorschläge und Stellungsbewertungen bleiben privat.':'Both players can see each other’s coach level and when the coach was used. Unplayed suggestions and position evaluations stay private.',
 'Trainer gefragt':'Asked the coach',
 'Trainervorschlag gespielt':'Played the coach’s suggestion',
 'Traineranfrage konnte nicht gespeichert werden.':'Could not save your coach request.',
 'QR- und Zugcodes ohne Server':'QR and move codes without a server',
 'Online: Nur die Einladung scannen oder teilen. Danach kommen die Züge automatisch an.':'Online: Scan or share the invitation once. Moves then arrive automatically.',
 'Dein Spielerprofil':'Your player profile',
 'Dein Spielername':'Your player name',
 'Eigene Spielfigur ändern':'Change your own piece',
 'Freiwillig. Name und Figur werden für diese Partie und in deinem Spielerprofil gespeichert.':'Optional. Your name and avatar are saved for this match and in your player profile.',
 'Das Profil konnte in diesem Browser nicht gespeichert werden.':'This browser could not save your profile.',
 'Game4M3 übermittelt Zugcodes. Dein Anzeigename und deine gewählte Profilfigur werden verschlüsselt an die andere Person übertragen. Teile die Einladung nur mit ihr. Die Verbindung beginnt erst mit deiner Bestätigung.':'Game4M3 relays move codes. Your display name and chosen avatar are shared with the other player in encrypted form. Share the invitation only with them. The connection starts only after you confirm.',
 'Game4M3 übermittelt Zugcodes und technische Spielregeln. Die Verbindung beginnt erst mit deiner Bestätigung.':'Game4M3 relays move codes and technical setup data. The connection starts only after you confirm.',
 '{0} hat die Partie verlassen.':'{0} left the match.',
 'Partie verlassen':'Leave match',
 'Die andere Person wird informiert, dass du die Partie verlässt.':'The other player will be told that you left the match.',
 'Die Abmeldung ist gespeichert und wird erneut gesendet.':'Your departure notice is saved and will be sent again.',
 'Online über Game4M3':'Online via Game4M3',
 'Online-Partie starten':'Start online match',
 'Online-Partie beitreten':'Join online match',
 'Online-Partie fortsetzen':'Resume online match',
 'Game4M3 übermittelt Zugcodes und technische Spielregeln. Der Webserver verarbeitet technische Zugriffsdaten. Anzeigenamen stehen nur in der Einladung und auf den Geräten der Mitspielenden. Erst mit deiner Bestätigung wird eine Verbindung hergestellt.':'Game4M3 exchanges move codes and technical game settings. The web server processes technical access data. Display names only appear in the invitation and on the players’ devices. You connect only after you confirm.',
 'Datenschutzhinweis zu Game4M3':'Game4M3 privacy notice',
 'Gespeicherte Online-Partie ({0}) fortsetzen':'Resume saved online match ({0})',
 'Es läuft bereits eine gespeicherte Online-Partie. Setze sie fort, bevor du diese Rolle erneut verwendest.':'An online match is already saved. Resume it before using this role again.',
 'Einladung ungültig oder abgelaufen.':'Invitation is invalid or has expired.',
 'Verbindung wird hergestellt …':'Connecting …',
 'Online-Partie konnte nicht gestartet werden. Wurde eine Anfrage möglicherweise angenommen, starte sie nicht blind erneut.':'Could not start the online match. If an earlier request may have succeeded, do not repeat it blindly.',
 'Einladungslink für die andere Person':'Invitation link for the other player',
 '✓ Einladungslink kopieren':'✓ Copy invitation link',
 'Einladungslink kopiert.':'Invitation link copied.',
 'Warte auf den Beitritt der anderen Person.':'Waiting for the other player to join.',
 'Warte auf die Spielregeln der Spielleitung.':'Waiting for setup from the host.',
 'Zug wird übertragen …':'Sending move …',
 'Verbindung unterbrochen. Versuche es in Kürze erneut.':'Connection interrupted. Trying again shortly.',
 'Zug konnte nicht gespeichert werden. Die Partie bleibt unverändert.':'Could not save your move. The match has not changed.',
 'Die empfangenen Spieldaten passen nicht zur Partie. Die Übertragung wurde angehalten.':'Received game data does not match this game. The connection was paused.',
 'Die Online-Partie ist nicht mehr verfügbar.':'The online match is no longer available.',
 'Online-Partie abbrechen? Die andere Person kann dann nicht weiterspielen.':'Abort the online match? The other player will no longer be able to continue.',
 'Online-Partie verlassen? Du kannst sie bis zum Ablauf auf diesem Gerät fortsetzen.':'Leave the online match? You can resume it on this device until it expires.',
 'Online-Partie abbrechen':'Abort online match',
 'Verbindung trennen':'Disconnect',
 'Abbruch fehlgeschlagen. Die Partie bleibt gespeichert.':'Could not abort. The match remains saved.',
 'Die Tisch-, QR- und Messenger-Modi bleiben ohne Game4M3 nutzbar.':'Local, QR and messenger play remain available without Game4M3.'
};
const ort=(de,...args)=>(I.lang==='en'?(relayStrings[de]||de):de).replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
const relayPrivacy=()=>I.lang==='en'?'/en/projects/games/game4m3-privacy/':'/infos/projekte/spiele/datenschutz-game4m3/';
const relayStorage=seat=>'4m3-chess-game4m3-v1-'+seat;
const relaySaved=seat=>{
 try{const saved=JSON.parse(sessionStorage.getItem(relayStorage(seat)));return saved?.playerId===seat?saved:null;}catch{return null;}
};
let relay=null, relayScript=null, relayTimer=null;
let relayProfileCodec;
const cleanOnlineProfile=p=>({name:R.string(p?.name),figure:R.figure(p?.figure)});
function loadRelay(){
 if(globalThis.Game4M3Relay&&relayProfileCodec)return Promise.resolve(globalThis.Game4M3Relay);
 const load=(src,check)=>new Promise((resolve,reject)=>{
  const script=el('script');script.src=src;
  script.onload=()=>check()?resolve():reject(Error('missing relay module'));
  script.onerror=()=>{script.remove();reject(Error('missing relay module'));};document.head.append(script);
 });
 return relayScript??=(Promise.all([
  globalThis.Game4M3Relay||load('shared/game4m3-relay.js',()=>globalThis.Game4M3Relay),
  globalThis.Game4M3Profiles||load('shared/game4m3-profile.js?v=1',()=>globalThis.Game4M3Profiles)
 ]).then(()=>{relayProfileCodec=globalThis.Game4M3Profiles.create('Game4M3:Chess:profile:2','CP2');return globalThis.Game4M3Relay;})
 .catch(e=>{relayScript=null;throw e;}));
}
function relayInvitation(hash){
 try{
  if(!hash.startsWith('#chess-online='))return null;
  const parts=hash.slice(14).split('.'),[gameId,joinKey,encoded,key]=parts;
  if(!/^[1-9][0-9]{9}$/.test(gameId)||!/^[a-f0-9]{64}$/.test(joinKey))return null;
  if(parts.length===4&&['v2','v3'].includes(encoded)&&/^[a-zA-Z0-9_-]{43}$/.test(key))return {gameId,joinKey,roomKey:key,names:[],coachAudit:encoded==='v3'};
  if(parts.length<2||parts.length>3||encoded?.length>500)return null;
  const names=encoded?R.decode(encoded):['',''];
  return Array.isArray(names)&&names.length===2&&names.every(n=>typeof n==='string'&&n===R.string(n))?{gameId,joinKey,names}:null;
 }catch{return null;}
}
function relayLink(session){
 const url=new URL(location.href);
 url.search='';url.searchParams.set('lang',I.lang);
 const state=session.gameState,names=state?.inviteNames||state?.board?.players.map(p=>R.string(p.name));
 const suffix=state?.roomKey?(state.board?.coachAudit?'.v3.':'.v2.')+state.roomKey:names?.some(Boolean)?'.'+R.encode(names):'';
 url.hash='chess-online='+session.gameId+'.'+session.joinKey+suffix;return url.href;
}
const preferredCoach=()=>{
 const v=read('4m3-chess-online-coach-v1');
 return /^[0-5]$/.test(v??'')?Number(v):0;
};
function relayDisclosure(kind,run,ownProfile=null,sharesProfile=false,offerName=!!ownProfile&&!ownProfile.name,coach=null){
 const details=[];
 if(ownProfile){
  const show=()=>relayDisclosure(kind,run,ownProfile,sharesProfile,offerName,coach),box=el('div',null,'profile-editor');
  box.append(el('strong',ort('Dein Spielerprofil')));
  if(offerName){
   const label=el('label',ort('Dein Spielername')),name=el('input');name.id='chess-online-player-name';name.autocomplete='nickname';name.maxLength=26;name.value=ownProfile.name;
   name.oninput=()=>{ownProfile.name=name.value;};label.append(name);box.append(label,el('small',ort('Freiwillig. Name und Figur werden für diese Partie und in deinem Spielerprofil gespeichert.')));
  }else box.append(el('span',ownProfile.name));
  const figure=btn(ort('Eigene Spielfigur ändern'),()=>figurePicker(null,ownProfile.figure,id=>{ownProfile.figure=id;show();},show));
  const avatar=figureUrl(ownProfile.figure);
  if(avatar){const pic=el('img',null,'figure-thumb');pic.alt='';pic.src=avatar;pic.width=44;pic.height=44;box.append(pic,el('span',figureLabel(ownProfile.figure)));}
  if(Object.keys(figures).length)box.append(figure);
  details.push(box);
 }
 let coachSelect;
 if(coach){
  const group=el('div',null,'profile-editor'),label=el('label',ort('Deine Trainerstufe'));coachSelect=el('select');coachSelect.id='chess-online-coach';
  coachSelect.replaceChildren(...aidNames.map((name,n)=>new Option(n+' · '+t(name),String(n))));
  coachSelect.value=String(coach.level);
  const hint=el('small',t(aidHelp[coach.level]));
  hint.id='chess-online-coach-help';coachSelect.setAttribute('aria-describedby',hint.id);
  coachSelect.onchange=()=>{coach.level=Number(coachSelect.value);hint.textContent=t(aidHelp[coach.level]);};
  label.append(coachSelect);
  group.append(label,hint,el('small',ort('Die Trainerstufe und der Einsatz des Trainers sind für beide sichtbar. Nicht gespielte Vorschläge und Stellungsbewertungen bleiben privat.')));
  details.push(group);
 }
 const p=el('p',ort(sharesProfile?'Game4M3 übermittelt Zugcodes. Dein Anzeigename und deine gewählte Profilfigur werden verschlüsselt an die andere Person übertragen. Teile die Einladung nur mit ihr. Die Verbindung beginnt erst mit deiner Bestätigung.':'Game4M3 übermittelt Zugcodes und technische Spielregeln. Die Verbindung beginnt erst mit deiner Bestätigung.'));
 const privacy=el('a',ort('Datenschutzhinweis zu Game4M3'),'game4m3-privacy-link');privacy.href=relayPrivacy();privacy.target='_blank';privacy.rel='noopener noreferrer';
 const status=el('p');status.setAttribute('role','status');
 const button=btn(ort(kind),async()=>{
  if(button.disabled)return;
  if(offerName){
   const next=cleanOnlineProfile(ownProfile);Object.assign(ownProfile,next);
   if(next.name||next.figure){
    try{localStorage.setItem('4m3-player-profile-v1',JSON.stringify(next));}
    catch{status.textContent=ort('Das Profil konnte in diesem Browser nicht gespeichert werden.');return;}
   }
  }
  button.disabled=true;cancel.disabled=true;status.textContent=ort('Verbindung wird hergestellt …');
  const deny=e=>e.preventDefault();
  dialog.addEventListener('cancel',deny);const cross=dialog.querySelector('.dialog-head button');cross.disabled=true;
  try{
   if(coach){coachSelect.disabled=true;put('4m3-chess-online-coach-v1',String(coach.level));}
   await run(coach?.level);
  }
  catch(e){status.textContent=ort(e?.chessKey||'Online-Partie konnte nicht gestartet werden. Wurde eine Anfrage möglicherweise angenommen, starte sie nicht blind erneut.');button.disabled=false;}
  finally{dialog.removeEventListener('cancel',deny);cross.disabled=false;cancel.disabled=false;if(coachSelect)coachSelect.disabled=false;}
 });
 button.className='primary';
 const cancel=btn(t('Abbrechen'),()=>dialog.close());
 const actions=el('div',null,'actions');actions.append(button,cancel);
 open(ort(kind),...details,p,privacy,status,actions);
}
function relayJoin(invite){
 const ownProfile=cleanOnlineProfile(profile());
 relayDisclosure('Online-Partie beitreten',coachLevel=>launchRelay(2,{...invite,ownProfile,coachLevel}),ownProfile,!!invite.roomKey,!!ownProfile&&!ownProfile.name,invite.coachAudit?{level:preferredCoach()}:null);
}
function relayStartDialog(){
 const actions=el('div',null,'actions');
 for(const side of ['w','b'])actions.append(btn(color(side),()=>{
  const ownProfile=cleanOnlineProfile(profile());
  relayDisclosure('Online-Partie starten',coachLevel=>launchRelay(1,{side,coachLevel,ownProfile}),ownProfile,true,!!ownProfile&&!ownProfile.name,{level:preferredCoach()});
 }));
 for(const seat of [1,2]){
  const saved=relaySaved(seat);
  if(saved)actions.append(btn(ort('Gespeicherte Online-Partie ({0}) fortsetzen',saved.gameState?.board?color(saved.gameState.board.side):seat),()=>relayDisclosure('Online-Partie fortsetzen',()=>launchRelay(seat),null,!!saved.gameState?.roomKey)));
 }
 open(ort('Online über Game4M3'),el('p',t('Wähle deine Farbe. Du bekommst eine Einladung für die andere Person.')),actions);
}
function relayFailure(chessKey){const error=Error(chessKey);error.chessKey=chessKey;return error;}
async function launchRelay(seat,fresh=null){
 if(!relayEnabled||relay)return;
 const api=await loadRelay();
 const client=api.createClient({storageKey:relayStorage(seat)});
 const previous=client.getSession();
 if(previous&&fresh){
  if(seat===2&&fresh.gameId===previous.gameId)fresh=null;
  else throw relayFailure('Es läuft bereits eine gespeicherte Online-Partie. Setze sie fort, bevor du diese Rolle erneut verwendest.');
 }
 if(fresh&&seat===1){
  const setup={hostSide:fresh.side,aidLevels:fresh.side==='w'?[fresh.coachLevel,0]:[0,fresh.coachLevel],coachAudit:true};
  await client.create(2,{board:null,configured:false,setup,ownProfile:fresh.ownProfile,roomKey:relayProfileCodec.newRoomKey()});
 }else if(fresh){
  await client.join(fresh.gameId,fresh.joinKey,{board:null,configured:false,names:fresh.names,ownProfile:fresh.ownProfile,roomKey:fresh.roomKey||null,...(fresh.coachAudit?{ownCoach:fresh.coachLevel}:{})});
 }else if(!previous)throw Error('unavailable room');
 const initial=client.getSession(),draft=initial?.gameState;
 if(seat===1&&!draft?.board&&draft?.setup){
  const board=R.relayBoard(initial.gameId,seat,draft.setup);
  if(!board)throw Error('invalid room');
  board.players[board.side==='w'?0:1]=cleanOnlineProfile(draft.ownProfile);
  client.saveGameState({...draft,board});
 }
 const session=client.getSession();if(!session||session.playerId!==seat)throw Error('invalid seat');
 relay={client,seat,busy:false,ready:false,closed:false,failures:0,message:'',pendingStop:false,ackPending:session.receivedThrough>0,retryMs:0};
 dialog.close();
 try{if(location.hash.startsWith('#chess-online='))history.replaceState(null,'',location.pathname+location.search);}catch{}
 if(session.gameState?.board){
  if(!begin(session.gameState.board)){relay=null;throw Error('invalid saved board');}
 }else{
  $('chess-setup-status').textContent=ort('Warte auf die Spielregeln der Spielleitung.');
  $('chess-setup-status').hidden=false;
  relayRender();
 }
 if(fresh&&seat===1)sharing(ort('Einladungslink für die andere Person'),relayLink(session),true,true);
 syncRelay();
}
function relayStatus(){
 if(!relay)return '';
 if(relay.message)return ort(relay.message);
 if(relay.closed)return '';
 const session=relay.client.getSession();
 if(session?.gameState?.leaving)return ort('Die Abmeldung ist gespeichert und wird erneut gesendet.');
 if(session?.gameState?.departed&&game)return ort('{0} hat die Partie verlassen.',player(opposite(game.side)));
 if(session?.pending)return ort('Zug wird übertragen …');
 if(!relay.ready)return ort('Warte auf den Beitritt der anderen Person.');
 if(!session?.gameState?.configured)return ort('Warte auf die Spielregeln der Spielleitung.');
 if(game?.coachAudit&&!session.gameState.coachReady)return ort(relay.seat===1?'Trainerstufe der anderen Person ausstehend':'Trainerstufe wird übertragen …');
 return '';
}
function relayRender(){
 if(game?.mode==='server'){
  $('chess-online-status').hidden=!relayStatus();
  $('chess-online-status').textContent=relayStatus();
  render();
 }else if(relay){
  $('chess-setup-status').hidden=!relayStatus();
  const leave=$('chess-online-leave');leave.hidden=false;leave.textContent=ort('Verbindung trennen');leave.onclick=relayStop;
  $('chess-setup-status').textContent=relayStatus();
  $('chess-setup-form').querySelectorAll('button').forEach(button=>button.disabled=true);
 }
}
function relayLater(ms=3000){
 clearTimeout(relayTimer);
 if(relay&&!relay.closed&&!relay.pendingStop&&!document.hidden)relayTimer=setTimeout(syncRelay,ms);
}
function showRelaySyncError(r,error){
 if([401,404,410].includes(error?.status)){
  r.client.clear();r.closed=true;r.message=game?.mode==='server'&&chess.isGameOver()?'':'Die Online-Partie ist nicht mehr verfügbar.';
 }else if(error?.chessKey){
  r.closed=true;r.message=error.chessKey;
 }else{
  r.failures++;r.retryMs=Math.max(0,Number(error?.retryAfter)||0)*1000;
  r.message='Verbindung unterbrochen. Versuche es in Kürze erneut.';
 }
}
async function receiveRelay(r,entry){
 const s=r.client.getSession(),state=s.gameState;
 if(entry.id<=s.receivedThrough)return; // A lost ACK can cause a repeat.
 if(!state?.configured&&r.seat===2&&!state?.board&&entry.from===1){
  const config=R.relayConfig(entry.data),board=R.relayBoard(s.gameId,2,config);
  board?.players.forEach((p,i)=>{p.name=R.string(s.gameState?.names?.[i]);});
  if(board&&!!board.coachAudit===Number.isInteger(state.ownCoach)){if(state.ownProfile)board.players[board.side==='w'?0:1]=cleanOnlineProfile(state.ownProfile);r.client.accept(entry.id,{...state,board,configured:true});begin(board);return;}
 }
 if(entry.from===2&&r.seat===1&&entry.data==='CL1'){
  r.client.accept(entry.id,{...state,departed:true});return;
 }
 if(entry.from===3-r.seat&&state?.roomKey&&game&&entry.data.startsWith('CP2:')){
  const decoded=await relayProfileCodec.openProfile(state.roomKey,s.gameId,entry.from,entry.data);
  const players=game.players.slice();players[game.side==='w'?1:0]=cleanOnlineProfile(decoded);
  r.client.accept(entry.id,{...state,board:{...game,players}});game.players=players;return;
 }
 if(game?.coachAudit&&state?.configured&&r.seat===1&&entry.from===2&&!state.coachReady&&/^CA1-[0-5]$/.test(entry.data)){
  const aidLevels=game.aidLevels.slice();aidLevels[game.side==='w'?1:0]=Number(entry.data.at(-1));
  r.client.accept(entry.id,{...state,coachReady:true,board:{...game,aidLevels}});game.aidLevels=aidLevels;return;
 }
 if(!state?.board||!state.configured||entry.from!==3-r.seat||(game?.coachAudit&&!state.coachReady)||
    !game||chess.turn()===game.side||chess.isGameOver()){
  throw relayFailure('Die empfangenen Spieldaten passen nicht zur Partie. Die Übertragung wurde angehalten.');
 }
 const ply=game.moves.length,opponent=opposite(game.side);
 const fail=()=>relayFailure('Die empfangenen Spieldaten passen nicht zur Partie. Die Übertragung wurde angehalten.');
 const coach=game.coachAudit?R.readCoachNotice(entry.data,game.match,game.moves):null;
 if(coach){
  if(sideAid(opponent)!==5)throw fail();
  const events=addCoachEvent(ply,coach);
  r.client.accept(entry.id,{...state,board:{...game,coachEvents:events}});game.coachEvents=events;return;
 }
 const wire=R.readCoachMove(entry.data,game.match,game.moves,game.coachAudit);
 if(!wire||!R.replay([...game.moves,wire.move])||(wire.used&&(sideAid(opponent)!==5||!hasCoachEvent(ply,'h'))))throw fail();
 const {move,used}=wire,updated=used?{coachEvents:addCoachEvent(ply,'u')}:{};
 r.client.accept(entry.id,{...state,board:{...game,...updated,moves:[...game.moves,move]}});
 Object.assign(game,updated);
 if(!apply(move,true))throw relayFailure('Die empfangenen Spieldaten passen nicht zur Partie. Die Übertragung wurde angehalten.');
}
async function syncRelay(){
 const r=relay;if(!r||r.closed||r.busy||r.pendingStop||document.hidden)return;
 r.busy=true;
 try{
  const previous=r.client.getSession();
  if(previous?.gameState?.leaving){
   if(previous.pending)await r.client.sendPending();
   r.client.clear();relay=null;resetChess(false);return;
  }
  const fresh=await r.client.poll();if(relay!==r)return;
  r.ready=fresh.ready===true;
  if(r.seat===1&&r.ready&&dialog.open&&$('chess-online-invite-link'))dialog.close();
  let s=r.client.getSession();
  if(r.ready&&r.seat===1&&!s.gameState?.configured&&s.gameState?.board){
   const b=s.gameState.board;
   r.client.queue(R.relaySetup(b.side,b.aidLevels,b.coachAudit),{...s.gameState,board:b,configured:true});
  }
  if(r.ready&&r.client.getSession().pending)await r.client.sendPending();
  if(relay!==r)return;
  for(const entry of fresh.messages){await receiveRelay(r,entry);r.ackPending=true;}
  await r.client.ackReceived();r.ackPending=false;
  if(relay!==r)return;
  s=r.client.getSession();
  if(r.ready&&r.seat===2&&game?.coachAudit&&s.gameState?.configured&&!s.gameState.coachReady&&!s.pending){
   const aidLevels=game.aidLevels.slice();aidLevels[game.side==='w'?0:1]=s.gameState.ownCoach;
   r.client.queue('CA1-'+s.gameState.ownCoach,{...s.gameState,coachReady:true,board:{...game,aidLevels}});
   game.aidLevels=aidLevels;
   await r.client.sendPending();s=r.client.getSession();
  }
  if(r.ready&&s.gameState?.configured&&s.gameState.roomKey&&!s.gameState.profileSent){
   const data=await relayProfileCodec.sealProfile(s.gameState.roomKey,s.gameId,r.seat,s.gameState.ownProfile);
   if(!r.client.getSession().pending){
    r.client.queue(data,{...s.gameState,profileSent:true});
    await r.client.sendPending();s=r.client.getSession();
   }
  }
  if(game?.mode==='server'&&chess.isGameOver()&&!s.pending){
   if(r.seat===1&&fresh.pending===0&&!s.gameState?.departed){
    // If this cycle sent the last move, the earlier poll's pending count is stale.
    const current=await r.client.poll();
    if(current.pending===0){await r.client.finish();r.client.clear();r.closed=true;}
   }else if(r.seat===2&&chess.turn()===game.side){r.client.clear();r.closed=true;}
  }
  r.failures=0;r.retryMs=0;r.message='';
 }catch(error){if(relay===r)showRelaySyncError(r,error);}
 finally{
  r.busy=false;
  if(relay===r){relayRender();relayLater(r.failures?Math.max(r.retryMs,Math.min(30000,3000*2**r.failures)):3000);}
 }
}
const hasCoachEvent=(ply,kind)=>game?.coachEvents?.some(event=>event[0]===ply&&event[1]===kind);
const addCoachEvent=(ply,kind)=>hasCoachEvent(ply,kind)?game.coachEvents:[...game.coachEvents,[ply,kind]];
function recordCoachRequest(){
 const kind='h';
 if(!game?.coachAudit)return true;
 const ply=game.moves.length;
 if(hasCoachEvent(ply,kind))return true;
 const state=relay.client.getSession().gameState, coachEvents=addCoachEvent(ply,kind);
 try{relay.client.queue(R.coachNotice(game.match,game.moves,kind),{...state,board:{...game,coachEvents}});}
 catch{notice(ort('Traineranfrage konnte nicht gespeichert werden.'));return false;}
 game.coachEvents=coachEvents;
 clearTimeout(relayTimer);syncRelay();
 return true;
}
function queueRelayMove(move){
 if(!relay||!game||!canPlay()||!R.fields.test(move)||!R.replay([...game.moves,move]))return false;
 const s=relay.client.getSession(),state=s?.gameState;
 const ply=game.moves.length,used=!!(game.coachAudit&&hasCoachEvent(ply,'h')&&move===coachMove);
 const updated=used?{coachEvents:addCoachEvent(ply,'u')}:{};
 try{
  relay.client.queue(R.coachMoveWire(game.match,game.moves,move,used),{...state,board:{...game,...updated,moves:[...game.moves,move]}});
 }catch{notice(ort('Zug konnte nicht gespeichert werden. Die Partie bleibt unverändert.'));return false;}
 Object.assign(game,updated);
 const applied=apply(move,true);
 relayRender();clearTimeout(relayTimer);syncRelay();
 return applied;
}
function relayStop(){
 const r=relay;if(!r)return;
 const status=el('p');status.setAttribute('role','status');
 const abort=r.seat===1&&!r.closed;
 const action=btn(ort(abort?'Online-Partie abbrechen':'Partie verlassen'),async()=>{
  if(r.busy){status.textContent=ort('Verbindung wird hergestellt …');return;}
  r.pendingStop=true;clearTimeout(relayTimer);action.disabled=true;
  try{
   if(abort)await r.client.abort();
   else if(!r.closed){
    let s=r.client.getSession();
    if(s.pending){await r.client.sendPending();s=r.client.getSession();}
    if(!s.gameState?.leaving)r.client.queue('CL1',{...s.gameState,leaving:true});
    await r.client.sendPending();
   }
   r.client.clear();
  }catch(e){
   if(e?.status!==404){
    r.pendingStop=false;action.disabled=false;
    status.textContent=ort(r.client.getSession()?.gameState?.leaving?'Die Abmeldung ist gespeichert und wird erneut gesendet.':'Abbruch fehlgeschlagen. Die Partie bleibt gespeichert.');
    relayLater();return;
   }
   r.client.clear();
  }
  relay=null;resetChess(false);
 });
 open(t('Partie beenden'),el('p',ort(abort?'Online-Partie abbrechen? Die andere Person kann dann nicht weiterspielen.':'Die andere Person wird informiert, dass du die Partie verlässt.')),action,status);
}
function initRelay(){
 const launch=$('chess-online-start');launch.hidden=true;
 if(!relayEnabled)return false;
 launch.textContent=ort('Online über Game4M3');launch.onclick=relayStartDialog;
 if(location.hash.startsWith('#chess-online=')){
  const invite=relayInvitation(location.hash);
  history.replaceState(null,'',location.pathname+location.search);
  if(invite)relayJoin(invite);
  else{$('chess-setup-status').hidden=false;$('chess-setup-status').textContent=ort('Einladung ungültig oder abgelaufen.');}
  return true;
 }
 return false;
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)clearTimeout(relayTimer);
 else if(relay)syncRelay();
});

function open(title,...body){
 dialog.querySelector('.figure-clear-head')?.remove();
 const already=dialog.open;
 if(!already)dialogTrigger=document.activeElement;
 $('chess-dialog-title').textContent=title;dialogBody.replaceChildren(...body);
 if(!already)dialog.showModal();
 dialogBody.scrollTop=0;dialog.querySelector('button').focus({preventScroll:true});
}
dialog.addEventListener('close',()=>{if(dialog.open)return;stopScanner?.();stopScanner=null;if(dialogTrigger?.isConnected)dialogTrigger.focus({preventScroll:true});});
const mode=$('chess-mode'),styles=$('chess-style');
const strength=$('chess-strength-template').content.firstElementChild.cloneNode(true),level=strength.querySelector('select');
const setupAids=['w','b'].map(c=>$('chess-aid-'+c));
const aidNames=['Aus','Freie Zielfelder','Auch Schlagziele','Alle Schlagzüge','Figurenwerte','Zugvorschlag'];
const aidHelp=[
 'Keine Zughinweise. Die normalen Schachregeln gelten weiterhin.',
 'Zeigt die freien Felder, auf die die ausgewählte Figur legal ziehen darf. Schlagen bleibt möglich, wird aber noch nicht markiert.',
 'Markiert nun auch Schlagzüge der ausgewählten Figur, einschließlich en passant.',
 'Listet zusätzlich alle legalen Schlagzüge der Person am Zug. Wähle eine eigene Figur neben dem Schlagziel und bestätige erst dann den Zug.',
 'Zeigt zusätzlich die ungefähren Materialwerte: Bauer 1, Springer und Läufer 3, Turm 5, Dame 9. Der König hat keinen Tauschwert. Im Spielerprofil siehst du die Werte und Summen beider Seiten. Das sind keine Spielpunkte.',
 'Auf Wunsch sucht der Computer einen legalen Vorschlag. Einmal tippen zeigt ihn auf dem Brett, erneut tippen führt ihn aus. Im Spielerprofil kannst du die Stellung bewerten lassen. Die Suche läuft auf diesem Gerät und findet nicht immer den besten Zug.'
];
function aidOptions(values){
 setupAids.forEach((select,i)=>{
  select.replaceChildren(...aidNames.map((name,n)=>new Option(n+' · '+t(name),String(n))));
  select.value=String(values[i]);
 });
}
function showAidHelp(c){
 const list=el('ol',null,'chess-aid-help');
 list.start=0;
 for(const [i,name] of aidNames.entries()){
  const li=el('li');li.append(el('strong',t(name)),el('p',t(aidHelp[i])));list.append(li);
 }
 const blocks=[el('p',t('Jede Stufe enthält die Hilfen der niedrigeren Stufen. Die Auswahl für Weiß und Schwarz bleibt bis zum Ende der Partie fest.')),list];
 if(!offline){
  const source=el('a',t('Quelle zu den Materialwerten: US Chess'));
  source.href='https://new.uschess.org/sites/default/files/media/documents/2018-stlcc-curriculum-lesson3-2.pdf#page=2';
  source.target='_blank';source.rel='noopener';blocks.push(source);
 }
 open(t('Lernstufen für {0}',color(c)),...blocks);
}
for(const c of ['w','b'])$('chess-aid-help-'+c).onclick=()=>showAidHelp(c);
let initialAids=[2,2];
try{const p=JSON.parse(read('4m3-chess-config-v1'));if(p&&['local','cpu'].includes(p.mode))mode.value=p.mode;if(p?.level)level.value=p.level;if(p?.style==='letters')styles.value='letters';if(p?.cpu==='b')$('chess-cpu-side').value='b';initialAids=R.defaultAidLevels(p);}catch{}
aidOptions(initialAids);
if(offline)$('chess-download').hidden=true;
const names=()=>sideIds.map(c=>$('chess-name-'+c));
function pinProfile(i){
 if(mode.value==='local'&&selectedProfiles[i]===undefined&&appliedProfiles[i])selectedProfiles[i]=appliedProfiles[i];
}
names().forEach((input,i)=>input.addEventListener('input',()=>{
 pinProfile(i);setupNames[i]=input.value;
}));
for(const [i,c] of sideIds.entries()){
 const picker=$('chess-local-profile-'+c);
 picker.onclick=()=>{
  picker.focus({preventScroll:true});
  const list=localPlayers.profileChoiceList(profileMenus[i],appliedProfiles[i],value=>{
   if(value&&appliedProfiles.some((id,j)=>i!==j&&id===value)){dialog.close();refreshSetup();return;}
   if(value!==appliedProfiles[i]){
    sideIds.forEach((_,j)=>{if(j!==i&&selectedProfiles[j]===undefined)selectedProfiles[j]=appliedProfiles[j];});
    selectedProfiles[i]=value;
    setupNames[i]=value?undefined:'';
    chosenFigures[i]=value?undefined:'';
    refreshSetup();
   }
   dialog.close();
  });
  open(t('Spielprofil für {0}',color(c)),list);
  (list.querySelector('[aria-current=true]')||list.querySelector('button'))?.focus({preventScroll:true});
 };
}
function refreshLocalDefaults(){
 if(!game)refreshSetup();
}
window.addEventListener('storage',e=>{
 if(e.key===null||[localPlayers.key,localPlayers.profilesKey,'4m3-player-profile-v1','4m3-schlag-profile-v1','4m3-schlag-offline-profile-v1'].includes(e.key))refreshLocalDefaults();
});
window.addEventListener('focus',refreshLocalDefaults);
window.addEventListener('pageshow',refreshLocalDefaults);
function refreshSetup(){
 $('chess-cpu').hidden=mode.value!=='cpu';
 if(relayEnabled)$('chess-online-start').textContent=ort('Online über Game4M3');
 $('chess-start').textContent=t(mode.value==='cpu'?'Gegen den Computer spielen':'Am selben Gerät spielen');
 const human=mode.value==='cpu'&&$('chess-cpu-side').value==='b'?1:0;
 const nameInputs=names(),p=profile(),roster=localPlayers.read(),isLocal=mode.value==='local';
 const options=isLocal?localPlayers.profileOptions(p):[];
 const hasProfileOptions=options.length>0;
 const hasNamedProfiles=options.some(x=>x.id!==localPlayers.selfId);
 const available=new Map(options.map(x=>[x.id,x]));
 const planned=[null,null],used=new Set();
 const assign=(i,person)=>{if(person&&!used.has(person.id)){planned[i]=person;used.add(person.id);}};
 // Explicit choices win; retain each untouched seat's ranked default where possible.
 sideIds.forEach((_,i)=>assign(i,available.get(selectedProfiles[i])));
 if(hasNamedProfiles){
  sideIds.forEach((_,i)=>{if(!planned[i]&&selectedProfiles[i]!=='')assign(i,options[i]);});
  sideIds.forEach((_,i)=>{if(!planned[i]&&selectedProfiles[i]!=='')assign(i,options.find(x=>!used.has(x.id)));});
 }
 sideIds.forEach((c,i)=>{
  const pick=$('chess-figure-'+c),person=planned[i],profileButton=$('chess-local-profile-'+c);
  const isComputer=!isLocal&&i!==human;
  appliedProfiles[i]=person?.id||'';
  profileButton.hidden=!hasProfileOptions;
  profileButton.textContent=t('Spielprofil wählen');
  profileButton.setAttribute('aria-label',t('Spielprofil für {0}',color(c)));
  const rows=options.filter(x=>x.id===person?.id||!used.has(x.id));
  profileMenus[i]=[{id:'',name:t('Name frei eingeben')},...rows.map(x=>({
   id:x.id,name:x.id===localPlayers.selfId?t('Mein Profil')+(x.name?' · '+x.name:''):x.name
  }))];
  let fallback=localPlayers.defaults(roster,i,p);
  if(selectedProfiles[i]===''||planned.some(x=>x&&x.name===fallback.name&&x.figure===fallback.figure))fallback={};
  const defaults=isLocal?(person||fallback):localPlayers.clean(i===human?p:{});
  nameInputs[i].value=isComputer?t('Computer'):setupNames[i]??defaults.name??'';
  const slot=$('chess-ability-'+c);
  slot.querySelector('.chess-aid-setup').hidden=isComputer;
  setupAids[i].disabled=isComputer;
  if(isComputer){
   strength.firstChild.textContent=t('Spielstärke');
   ['1 · Einstieg','2 · Leicht','3 · Mittel','4 · Stark','5 · Taktisch'].forEach((label,i)=>{level.options[i].textContent=t(label);});
   slot.append(strength);
  }
  else if(strength.parentNode===slot)strength.remove();
  setupFigure[i]=offline?'':isComputer?cpuFigure:(chosenFigures[i]??defaults.figure??'');
  nameInputs[i].disabled=isComputer;nameInputs[i].placeholder=t(isComputer?'Computer':c==='w'?'Weiß':'Schwarz');
  pick.hidden=offline||!Object.keys(figures).length;
  pick.setAttribute('aria-haspopup','dialog');
  pick.textContent=figureLabel(setupFigure[i])||t('Profilfigur auswählen');
  pick.onclick=()=>figurePicker(i,setupFigure[i],isComputer?id=>{cpuFigure=id;refreshSetup();dialog.close();}:null);
 });

}
function figurePicker(i,current=setupFigure[i],onPick=null,onBack=null){
 const grid=el('div',null,'figure-grid');
 const filters=el('div',null,'figure-filters'),result=el('small',null,'figure-result');
 let category=figures[current]?.category||'team',type='all';
 const groups={all:'Alle Kategorien',team:'4M3-Team',jobs:'Berufe',adults:'Erwachsene',children:'Kinder',animals:'Tiere',smileys:'Smileys',sports:'Sport',fantasy:'Fantasie',space:'Weltraum'};
 const types={all:'Alle',male:'Männlich',female:'Weiblich',neutral:'Neutral'};
 const symbols={male:'<circle cx="10" cy="14" r="5"/><path d="m14 10 6-6m-5 0h5v5"/>',female:'<circle cx="12" cy="9" r="5"/><path d="M12 14v7m-3-3h6"/>',neutral:'<circle cx="12" cy="12" r="6"/><path d="M9 12h6"/>'};
 const selected=()=>Object.entries(figures).filter(([,f])=>(category==='all'||category===f.category)&&(type==='all'||type===f.gender));
 function render(){
  const rows=selected();
  result.textContent=t(rows.length===1?'1 Figur':'{0} Figuren',rows.length);
  for(const node of filters.querySelectorAll('button[data-filter]'))node.setAttribute('aria-pressed',String(node.dataset.filter===(node.dataset.type==='true'?type:category)));
  grid.replaceChildren(...rows.map(([id,f])=>{
   const b=btn(f[I.lang],()=>choose(id)),img=el('img');b.className='figure-tile';
   img.alt='';img.src=figureUrl(id);img.loading='lazy';b.prepend(img);
   b.setAttribute('aria-pressed',String(current===id));return b;
  }));
 }
 const choose=id=>{if(onPick){onPick(id);return;}pinProfile(i);chosenFigures[i]=id;refreshSetup();dialog.close();};
 const clear=btn(t('Nur Farbe'),()=>choose(''));clear.className='figure-clear figure-clear-head';
 clear.setAttribute('aria-pressed',String(!current));
 for(const [entries,isType,label] of [[groups,false,'Kategorie'],[types,true,'Figurentyp']]){
  const wrap=el('div',null,'figure-filter-group'),line=el('div',null,'figure-filter-options');
  line.setAttribute('role','group');line.setAttribute('aria-label',t(label));
  wrap.append(el('span',t(label),'figure-filter-label'),line);
  for(const [key,name] of Object.entries(entries)){
   const control=btn(t(name),()=>{if(isType)type=type===key?'all':key;else category=key;render();});
   control.dataset.filter=key;control.dataset.type=String(isType);
   if(isType&&symbols[key])control.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+symbols[key]+'</svg>');
   line.append(control);
  }
  filters.append(wrap);
 }
 result.setAttribute('role','status');render();
 if(onBack)filters.append(btn(t('Zurück zum Profil'),onBack));
 open(i===null?ort('Eigene Spielfigur ändern'):t(i===0?'Figur für Weiß':'Figur für Schwarz'),filters,result,grid);
 dialog.querySelector('.dialog-head form').before(clear);
 dialog.addEventListener('close',()=>clear.remove(),{once:true});
}
const id=()=>D?.randomId()||Math.random().toString(36).slice(2);
function begin(snapshot,restore=null,restoredRevision=0,restoredView=null){
 cancelComputer();stopCoach();
 const v=R.validate(snapshot);
 if(!v||(v.snapshot.mode==='server'&&!relay))return false;
 chess=R.replay(v.snapshot.moves);game=v.snapshot;archive=restore||id();revision=restoredRevision;selected='';captureChoice=null;archiveFailed=false;viewOverride=restoredView;squareFocus=R.blackAtBottom(game,chess,viewOverride)?'e7':'e2';
 $('chess-online-leave').hidden=true;
 $('chess-setup').hidden=true;$('chess-play').hidden=false;$('part-actions').hidden=false;$('chess-tray').hidden=false;
 globalThis.ChessView.home(2);
 $('chess-game-status').textContent='';
 render();persist();queueComputer();
 return true;
}
function buildConfig(remoteSide){
 const side=remoteSide||(mode.value==='cpu'?$('chess-cpu-side').value:'w'),gameMode=remoteSide?'remote':mode.value;
 return {version:1,mode:gameMode,side,match:id(),level:Number(level.value),aidLevels:setupAids.map(s=>Number(s.value)),players:names().map((n,i)=>{
  const c=i?'b':'w',cpu=gameMode==='cpu'&&c!==side;
  if(remoteSide){
   // The ranked local roster is never added to a remote invitation implicitly.
   const own=side===c?localPlayers.clean(profile()):{name:'',figure:''};
   return {name:R.string(setupNames[i]??own.name),figure:offline?'':(chosenFigures[i]??own.figure)};
  }
  return {name:cpu?'':R.string(n.value),figure:setupFigure[i]};
 }),moves:[],pending:''};
}
function player(c){return game.players[c==='w'?0:1].name||t(game.mode==='cpu'&&c!==game.side?'Computer':c==='w'?'Weiß':'Schwarz');}
function rememberView(){
 if(game&&game.mode!=='server')put(resumeKey,JSON.stringify({archive,game,revision,viewOverride}));
}
function persist(){
 if(!game||game.mode==='server')return;
 const data=JSON.parse(JSON.stringify(game));
 revision++;rememberView();
 if(!D)return;
 const current=archive;
 D.write({id:current,project:R.project,game:R.game,updated:Date.now(),finished:chess.isGameOver()&&!game.pending,revision,data},{trim:true}).then(
  ()=>{if(archive===current)archiveFailed=false;},
  ()=>{if(archive===current)archiveFailed=true;}
 );
}
function inviteLink(){
 const payload=R.encode({...game,side:opposite(game.side),moves:[],pending:''});
 if(offline)return 'SMC:'+payload;
 const link=new URL(canonical);link.searchParams.set('lang',I.lang);link.hash='chess='+payload;return link.href;
}
function notice(msg){$('chess-game-status').textContent=msg;}
function configSave(){put('4m3-chess-config-v1',JSON.stringify({mode:mode.value,level:level.value,style:styles.value,cpu:$('chess-cpu-side').value,aidLevels:setupAids.map(s=>Number(s.value))}));}
for(const input of [mode,styles,level,$('chess-cpu-side'),...setupAids])input.onchange=()=>{configSave();refreshSetup();};
function beginSetup(remoteSide){
 const next=buildConfig(remoteSide);
 if(!begin(next))return false;
 if(next.mode==='local'&&appliedProfiles.some(id=>!id)){
  const old=localPlayers.read();
  localPlayers.remember(next.players.map((player,i)=>appliedProfiles[i]?old[i]||{}:player),offline);
 }
 setupNames.length=chosenFigures.length=selectedProfiles.length=0;
 cpuFigure='';
 return true;
}
$('chess-setup-form').onsubmit=e=>{e.preventDefault();history.replaceState(null,'',location.pathname+location.search);beginSetup();};
function codeStartDialog(){
 const actions=el('div',null,'actions');
 for(const colorChoice of ['w','b'])actions.append(btn(color(colorChoice),()=>{
  dialog.close();history.replaceState(null,'',location.pathname+location.search);
  if(beginSetup(colorChoice))showInvite();
 }));
 open(t('Auf mehreren Geräten'),el('p',t('Wähle deine Farbe. Du bekommst eine Einladung für die andere Person.')),actions);
}
$('chess-multiplayer').onclick=()=>{
 if(!relayEnabled)return codeStartDialog();
 open(t('Auf mehreren Geräten'),el('p',ort('Online: Nur die Einladung scannen oder teilen. Danach kommen die Züge automatisch an.')),
  btn(ort('Online über Game4M3'),relayStartDialog),btn(ort('QR- und Zugcodes ohne Server'),codeStartDialog));
};
function canPlay(){
 if(!game||thinking||chess.isGameOver()||game.pending)return false;
 if(game.mode==='server'){
  const session=relay?.client.getSession();
  if(!relay?.ready||relay.closed||relay.pendingStop||relay.busy||!session?.gameState?.configured||(game.coachAudit&&!session.gameState.coachReady)||session.pending||session.gameState.departed||session.gameState.leaving)return false;
 }
 return game.mode==='local'||chess.turn()===game.side;
}
function sideAid(c){return game?.aidLevels[c==='w'?0:1]??0;}
function activeAid(){return canPlay()?sideAid(chess.turn()):0;}
function displayedCoach(c){
 if(game?.coachAudit&&c!==game.side&&relay?.seat===1&&!relay.client.getSession()?.gameState?.coachReady)
  return ort('Trainerstufe der anderen Person ausstehend');
 return sideAid(c)===0?ort('Trainer 0 · Aus'):ort('Trainer {0}',sideAid(c));
}
function profileAid(c){
 if(!game)return 0;
 // While playing, apply the current player's settings, not the profile being opened.
 if(!chess.isGameOver())return activeAid();
 return sideAid(game.mode==='local'?c:game.side);
}
function apply(move,remote=false,cpu=false){
 if(!game||chess.isGameOver()||(!remote&&!cpu&&!canPlay()))return false;
 if(game.mode==='server'&&!remote)return queueRelayMove(move);
 const prefix=game.moves.slice();
 try{chess.move(R.toMove(move));}catch{return false;}
 stopCoach();captureChoice=null;
 game.moves.push(move);if(game.mode==='remote'&&!remote)game.pending=R.pack(game.match,prefix,move);
 selected='';squareFocus=move.slice(2,4);notice('');playSound();
 if(game.mode==='local')viewOverride=null;
 persist();render();queueComputer();
 if(game.pending&&!remote)showPending();
 return true;
}
function playChoices(matching){
 if(!matching.length)return false;
 if(matching.length===1)return apply(matching[0].lan);
 const options=el('div',null,'actions');
 for(const item of matching)options.append(btn(t(pieceNames[item.promotion]),()=>{dialog.close();apply(item.lan);}));
 open(t('Bauernumwandlung'),el('p',t('Wähle die neue Figur.')),options);
 return true;
}
function playSquare(s){
 if(!canPlay())return;
 const matching=selected?chess.moves({square:selected,verbose:true}).filter(x=>x.to===s):[];
 if(!playChoices(matching))selectPiece(s,true);
}
function selectPiece(s,focus=false){
 if(!canPlay())return;
 selected=chess.get(s)?.color===chess.turn()&&selected!==s?s:'';
 coachPreview=false;captureChoice=null;squareFocus=s;renderBoard(focus);refreshPicker();refreshCaptureAids();refreshConfirm();refreshCoach();
}
function pieceGlyph(p){
 if(styles.value!=='letters')return pieces[p];
 return (I.lang==='de'?{...letters,q:'D',b:'L',n:'S',r:'T',p:'B'}:letters)[p];
}
// Fixed vector artwork: mobile dark mode and fallback glyph fonts must not determine a side's paint.
const silhouettes={
 p:'M14 13a4 4 0 1 1 4 4c.5 3 2 6 4 8l2 1v3H8v-3l2-1c2-2 3.5-5 4-8a4 4 0 0 1 0-4z',
 r:'M8 5h4v4h2V5h4v4h2V5h4v8l-3 3v7l3 3v3H8v-3l3-3v-7l-3-3z',
 n:'M8 29v-4h3c0-6 3-9 5-12l-6 3-4-2 4-6 5-2 2-3 1 4c6 0 8 5 8 11v7h-3l2 1v3z',
 b:'M16 3c3 2 7 6 7 10 0 3-2 5-5 6l3 5 4 2v3H7v-3l4-2 3-5c-3-1-5-3-5-6 0-4 4-8 7-10z',
 q:'M5 8l6 5 1-8 4 7 4-7 1 8 6-5-4 14H9z M9 22h14v2l2 2v3H7v-3l2-2z',
 k:'M15 2h2v3h3v2h-3v3c4-3 9-1 9 3 0 3-3 6-5 8v3l4 2v3H7v-3l4-2v-3c-2-2-5-5-5-8 0-4 5-6 9-3V7h-3V5h3z'
};
const pieceImages=new Map();
function boardPiece(type,side){
 if(styles.value==='letters')return el('span',pieceGlyph(type),'chess-piece'+(side==='w'?' white':''));
 const key=side+type;
 if(!pieceImages.has(key)){
  const fill=side==='w'?'#fffcf0':'#182437', stroke=side==='w'?'#182437':'#f1f5fb';
  const details=type==='b'?'M15 13l4-5':type==='n'?'M13 10h.3':(['k','q','r'].includes(type)?'M11 23h10':'');
  pieceImages.set(key,'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="'+silhouettes[type]+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.45" stroke-linejoin="round"/><path d="'+details+'" fill="none" stroke="'+stroke+'" stroke-width="1.5" stroke-linecap="round"/></svg>'));
 }
 const image=el('img',null,'chess-piece chess-piece-art');
 image.alt='';image.draggable=false;image.src=pieceImages.get(key);return image;
}
function pieceIcon(type,c){
 const icon=el('span',pieceGlyph(type),'chess-mini-piece'+(c==='w'?' is-white':''));
 icon.setAttribute('aria-hidden','true');return icon;
}
function refreshSelectedValue(){
 const label=$('chess-selected-value');
 const aid=activeAid(),piece=aid>=4&&selected?chess.get(selected):null;
 const estimate=aid===5&&coachAnalysis?.position;
 const detail=piece?t('{0} {1} · {2}',t(pieceNames[piece.type]),selected,R.materialValues[piece.type]===null?t('Kein Tauschwert'):t('Wert {0}',R.materialValues[piece.type])):
  estimate?formatPosition(estimate):'';
 label.hidden=!detail;
 if(label.textContent!==detail)label.textContent=detail;
}
function refreshPicker(){
 refreshSelectedValue();
 const row=$('chess-piece-picker'),active=chess.turn();
 row.hidden=!canPlay();
 if(row.hidden)return;
 const groups=R.roster(chess,active);
 const material=activeAid()>=4;
 const key=I.lang+':'+styles.value+':'+active+':'+material+':'+groups.map(g=>g.type+g.squares.join('')).join(',');
 if(row.dataset.roster!==key){
  const focused=row.contains(document.activeElement);
  const items=groups.flatMap(g=>g.squares.map(square=>{
   const b=btn('',()=>selectPiece(square));
   b.dataset.pickSquare=square;
   b.setAttribute('aria-label',t(pieceNames[g.type])+' · '+square+(material?' · '+materialLabel(g.type):''));
   b.append(pieceIcon(g.type,active),el('span',square));
   if(material)b.append(materialChip(g.type));
   return b;
  }));
  row.replaceChildren(...items);row.dataset.roster=key;
  if(row.dataset.side!==active)row.scrollLeft=0;
  row.dataset.side=active;
  if(focused)row.firstElementChild?.focus({preventScroll:true});
 }
 for(const b of row.children){
  const chosen=b.dataset.pickSquare===selected;
  b.setAttribute('aria-pressed',String(chosen));
  if(chosen){
   const parent=row.getBoundingClientRect(),child=b.getBoundingClientRect();
   if(child.left<parent.left)row.scrollLeft+=child.left-parent.left;
   if(child.right>parent.right)row.scrollLeft+=child.right-parent.right;
  }
 }
}
function materialLabel(type){
 const value=R.materialValues[type];
 return value===null?t('Kein Tauschwert'):t('Materialrichtwert: {0}',value);
}
function materialChip(type){
 const chip=el('small',String(R.materialValues[type]??'–'),'chess-material');
 chip.title=materialLabel(type);chip.setAttribute('aria-hidden','true');return chip;
}
function refreshCaptureAids(){
 const box=$('chess-capture-aids'),list=$('chess-capture-list'),aid=activeAid();
 if(aid<3){box.hidden=true;list.replaceChildren();delete list.dataset.position;return;}
 const position=[chess.fen(),I.lang,styles.value,aid].join('|');
 if(list.dataset.position!==position){
  const groups=R.captureGroups(chess),myColor=chess.turn();
  const total=groups.reduce((n,g)=>n+g.routes.length,0);
  list.dataset.position=position;box.hidden=total===0;
  $('chess-capture-summary').textContent=t('Schlagzüge ({0})',total);
  list.replaceChildren(...groups.map(({square,type,routes})=>{
   const row=el('li'),target=el('span',null,'chess-capture-target');
   target.append(pieceIcon(type,opposite(myColor)),el('span',square));
   target.title=t('Schlagziel: {0} auf {1}',t(pieceNames[type]),square)+(aid>=4?' · '+materialLabel(type):'');
   const label=el('span',target.title,'chess-sr');target.append(label);
   if(aid>=4)target.append(materialChip(type));
   row.append(target);
   const actions=el('div',null,'chess-capture-routes');
   for(const route of routes){
    const special=route.to!==square;
    const b=btn('',()=>{
     if(activeAid()<3)return;
     coachPreview=false;selected=route.from;squareFocus=route.to;captureChoice=route;
     renderBoard();refreshPicker();refreshCaptureAids();refreshConfirm();refreshCoach();
    });
    b.dataset.capture=route.from+route.to;
    b.setAttribute('aria-label',t('{0} von {1} nach {2} auswählen',t(pieceNames[route.piece]),route.from,route.to)+(special?' · '+t('En passant'):''));
    b.append(pieceIcon(route.piece,myColor),el('span',special?route.from+' → '+route.to:route.from));
    if(aid>=4)b.append(materialChip(route.piece));
    actions.append(b);
   }
   row.append(actions);return row;
  }));
 }
 for(const b of list.querySelectorAll('button[data-capture]'))b.setAttribute('aria-pressed',String(!!captureChoice&&b.dataset.capture===captureChoice.from+captureChoice.to));
}
function refreshConfirm(){
 const button=$('chess-confirm'),aid=activeAid();
 if(aid===5&&coachPreview){button.hidden=true;button.onclick=null;return;}
 const candidates=aid&&selected?R.hintedMoves(chess.moves({square:selected,verbose:true}),aid):[];
 const to=captureChoice?.from===selected?captureChoice.to:squareFocus;
 const explicit=candidates.filter(m=>m.to===to);
 const sameSquare=candidates.every(m=>m.to===candidates[0]?.to);
 const matches=explicit.length?explicit:sameSquare?candidates:[];
 button.hidden=!matches.length;
 button.onclick=matches.length?()=>playChoices(matches):null;
}
function renderBoard(focus=false){
 const board=$('chess-board'),flipped=R.blackAtBottom(game,chess,viewOverride),all=flipped?'hgfedcba':'abcdefgh',rank=flipped?'12345678':'87654321';
 const aid=activeAid(),moves=selected?chess.moves({square:selected,verbose:true}):[];
 const viewer=game.mode==='local'?chess.turn():game.side;
 const sideAid=game.aidLevels[viewer==='w'?0:1],last=sideAid?game.moves.at(-1)||'':'';
 const legal=new Map(moves.map(m=>[m.to,m]));
 const visible=new Map(R.hintedMoves(moves,aid).map(m=>[m.to,m]));
 const enPassantVictims=aid>=2?new Set(moves.filter(m=>m.flags.includes('e')).map(R.victimSquare)):new Set();
 const output=[];
 board.toggleAttribute('data-black-at-bottom',flipped);
 for(let y=0;y<8;y++){
  const row=el('div',null,'chess-rank');row.setAttribute('role','row');
  for(let x=0;x<8;x++){
   const s=all[x]+rank[y],p=chess.get(s),b=btn('',()=>playSquare(s));
   const destination=visible.get(s),victim=enPassantVictims.has(s);
   const chosen=aid>=3&&captureChoice?.to===s;
   const proposal=aid===5&&coachPreview&&coachMove?(coachMove.slice(0,2)===s?'coach-from':coachMove.slice(2,4)===s?'coach-to':''):'';

   b.className='chess-square'+((x+y)%2?' dark':'')+(last&&(last.slice(0,2)===s||last.slice(2,4)===s)?' last':'')+
    (destination?' target'+(destination.captured?' capture':''):'')+(victim?' capture-victim':'')+(chosen?' chess-target-selected':'')+(proposal?' '+proposal:'');
   b.dataset.square=s;b.toggleAttribute('data-legal-destination',legal.has(s));b.setAttribute('role','gridcell');b.setAttribute('aria-selected',String(s===selected));
   b.setAttribute('aria-label',s+(p?' · '+color(p.color)+' · '+t(pieceNames[p.type]):'')+(destination?' · '+t(destination.captured?'Schlagziel':'Mögliches Zielfeld'):victim?' · '+t('En passant schlagbar'):'')+(proposal?' · '+t(proposal==='coach-from'?'Vorschlag: Startfeld':'Vorschlag: Zielfeld'):''));
   b.tabIndex=s===squareFocus?0:-1;
   if(p){b.dataset.piece=p.type;b.dataset.color=p.color;const glyph=boardPiece(p.type,p.color);glyph.setAttribute('aria-hidden','true');b.append(glyph);}
   if(y===7||x===0){const coord=el('small',(x===0?rank[y]:'')+(y===7?all[x]:''),'chess-coord');coord.setAttribute('aria-hidden','true');b.append(coord);}
   b.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;
    const nx=x+d[0],ny=y+d[1];if(nx<0||nx>7||ny<0||ny>7)return;
    e.preventDefault();b.tabIndex=-1;squareFocus=all[nx]+rank[ny];
    const next=board.querySelector('[data-square="'+squareFocus+'"]');next.tabIndex=0;next.focus();refreshConfirm();
   };
   row.append(b);
  }output.push(row);
 }board.replaceChildren(...output);
 if(focus)board.querySelector('[data-square="'+squareFocus+'"]')?.focus({preventScroll:true});
}
function result(){
 if(chess.isCheckmate())return t('Schachmatt. {0} gewinnt.',player(opposite(chess.turn())));
 if(chess.isStalemate())return t('Remis durch Patt.');
 if(chess.isThreefoldRepetition())return t('Remis durch Stellungswiederholung.');
 if(chess.isDrawByFiftyMoves())return t('Remis nach der 50-Züge-Regel.');
 if(chess.isInsufficientMaterial())return t('Remis: zu wenig Material.');
 return '';
}
function render(){
 if(!game)return;
 const active=chess.turn();
 const swatch=c=>c==='w'?'#d5e0f1':'#25374e';
 const players=['w','b'].map((c,i)=>{
  const p=btn('',()=>showPlayer(c)),src=figureUrl(game.players[i].figure);
  p.className='score-player'+(c===active&&!chess.isGameOver()?' active':'');
  if(src){const img=el('img',null,'figure-thumb');img.src=src;img.alt='';p.append(img);}
  else{const dot=el('i',null,'dot');dot.style.setProperty('--player',swatch(c));dot.setAttribute('aria-hidden','true');p.append(dot);}
  const caption=el('span',player(c)+(game.players[i].name?' · '+color(c):''),'chess-player-caption');
  if(game.mode==='server')caption.append(el('small',displayedCoach(c)));
  p.append(caption);
  return p;
 });
 $('chess-players').replaceChildren(...players);
 $('chess-active').style.setProperty('--player',swatch(active));
 $('chess-turn-name').textContent=player(active);
 $('chess-turn-label').textContent=t(chess.isGameOver()?'Partie beendet':'Am Zug');
 const portrait=$('chess-active-portrait'),src=figureUrl(game.players[active==='w'?0:1].figure);
 if(src){if(portrait.getAttribute('src')!==src)portrait.src=src;}else portrait.removeAttribute('src');
 portrait.hidden=!src;
 $('chess-turn').classList.toggle('chess-status-quiet',!thinking&&!chess.isGameOver()&&!chess.isCheck());
 $('chess-turn').textContent=result()||(thinking?t('Der Computer denkt …'):t('{0} ist am Zug.',player(active))+(chess.isCheck()?' '+t('Schach!'):''));
 $('chess-reopen').hidden=!game.pending;
 $('chess-undo').hidden=['remote','server'].includes(game.mode);$('chess-undo').disabled=!game.moves.length;
 const onlineInvite=game.mode==='server'&&!!relay?.client.getSession()?.joinKey&&!relay.ready&&!relay.closed;
 $('chess-invite').hidden=!(onlineInvite||(game.mode==='remote'&&game.moves.length===0));
 $('chess-rematch').hidden=!chess.isGameOver()||['remote','server'].includes(game.mode);
 $('chess-remote').hidden=game.mode!=='remote';
 $('chess-receive').hidden=game.mode!=='remote'||!!game.pending||chess.turn()===game.side||chess.isGameOver();
 $('chess-send').hidden=!game.pending;
 if(game.pending){
  const copy=btn(t('Code kopieren'),()=>copyText(game.pending,$('chess-game-status')));
  const qr=btn(t('QR anzeigen'),()=>sharing(t('Dein Zugcode'),game.pending));
  $('chess-send').replaceChildren(el('strong',t('Dein Zugcode')),el('p',game.pending),copy,qr,btn(t('✓ Gesendet'),finishSharing));
 }
 renderBoard($('chess-board').contains(document.activeElement));
 refreshPicker();refreshCaptureAids();refreshConfirm();refreshCoach();historyUpdate?.();
}
function newEngineWorker(){
 const js=$('chess-vendor').textContent+'\n'+$('chess-engine').textContent+'\nonmessage=e=>{const c=new globalThis.BoardChess(e.data.fen);postMessage(globalThis.SchachEngine.choose(c,e.data.level));};';
 const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
 try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
}
function clearCoachRequest(){
 if(coachRequest){clearTimeout(coachRequest.timer);coachRequest.worker?.terminate();}
 coachRequest=null;
}
function stopCoach(){
 clearCoachRequest();
 coachMove=null;coachFailed=false;coachPreview=false;coachAnalysis=null;positionFailed=false;
}
function refreshCoach(){
 const panel=$('chess-coach'),status=$('chess-coach-status'),button=$('chess-coach-start'),moveButton=$('chess-coach-move');
 panel.hidden=activeAid()!==5;
 button.hidden=!!coachMove;moveButton.hidden=!coachMove;
 button.disabled=!!coachRequest;
 button.textContent=t(coachRequest?.suggest?'Zug wird gesucht …':coachFailed?'Erneut versuchen':'Zug vorschlagen');
 refreshPositionReport();refreshSelectedValue();
 if(panel.hidden){status.textContent='';return;}
 const from=coachMove?.slice(0,2),to=coachMove?.slice(2,4),promotion=coachMove?.[4];
 const detail=coachMove?t('Vorschlag: {0} → {1}',from,to)+(promotion?' · '+t('Umwandlung: {0}',t(pieceNames[promotion])):''):'';
 moveButton.textContent=coachPreview?t('{0} → {1} bestätigen',from,to):detail;
 moveButton.setAttribute('aria-label',detail+(coachPreview?' · '+t('Zug bestätigen'):' · '+t('Auf dem Brett zeigen')));
 moveButton.dataset.preview=String(coachPreview);
 status.textContent=coachRequest?.suggest?t('Zug wird gesucht …'):coachFailed?t('Gerade ist kein Zugvorschlag verfügbar.'):
  coachPreview?t('Vorschau aktiv. Tippe erneut, um den Zug zu bestätigen.'):detail;
}
$('chess-coach-move').onclick=()=>{
 if(activeAid()!==5||!coachMove)return;
 if(coachPreview){apply(coachMove);return;}
 const from=coachMove.slice(0,2),to=coachMove.slice(2,4);
 if(!chess.moves({square:from,verbose:true}).some(m=>m.lan===coachMove))return;
 coachPreview=true;selected=from;squareFocus=to;captureChoice=null;
 renderBoard();refreshPicker();refreshCaptureAids();refreshConfirm();refreshCoach();
};
function formatPosition(info){
 if(info.mate)return t('Mattfolge für {0} gefunden.',color(info.mate));
 if(Math.abs(info.score)<=40)return t('Etwa ausgeglichen');
 const units=new Intl.NumberFormat(I.lang,{maximumFractionDigits:1}).format(Math.abs(info.score)/100);
 return t('Vorteil für {0} · +{1}',color(info.score>0?'w':'b'),units);
}
function refreshPositionReport(){
 const box=$('chess-position-report');
 if(!box)return;
 const available=activeAid()===5&&box.dataset.fen===chess?.fen();
 box.hidden=!available;
 if(!available)return;
 const button=$('chess-position-start'),status=$('chess-position-status');
 const ready=!!coachAnalysis?.position;
 const hadFocus=document.activeElement===button;
 button.hidden=ready;
 button.setAttribute('aria-disabled',String(!!coachRequest));
 status.textContent=ready?formatPosition(coachAnalysis.position):coachRequest?t('Stellung wird bewertet …'):
  positionFailed?t('Gerade ist keine Stellungsbewertung verfügbar.'):'';
 if(ready&&hadFocus)status.focus({preventScroll:true});
}
function analysePosition(suggest){
 if(activeAid()!==5||coachRequest||!recordCoachRequest())return;
 if(suggest&&coachAnalysis?.move){coachMove=coachAnalysis.move;refreshCoach();$('chess-coach-move').focus({preventScroll:true});return;}
 const button=$('chess-coach-start');
 const request={game,fen:chess.fen(),turn:chess.turn(),worker:null,timer:null,suggest,restoreFocus:suggest&&document.activeElement===button};
 coachFailed=false;positionFailed=false;
 coachRequest=request;refreshCoach();
 const receive=data=>{
  if(coachRequest!==request)return;
  const valid=game===request.game&&sideAid(request.turn)===5&&chess.turn()===request.turn&&chess.fen()===request.fen;
  clearCoachRequest();
  if(!valid){refreshCoach();return;}
  const value=data?.move;
  const move=typeof value==='string'&&R.fields.test(value)&&chess.moves({square:value.slice(0,2),verbose:true}).some(m=>m.lan===value)?value:null;
  const mate=['w','b'].includes(data?.mate)?data.mate:null;
  const score=Number.isInteger(data?.score)&&Math.abs(data.score)<29500?data.score:null;
  const position=mate||score!==null?{score,mate}:null;
  if(move||position)coachAnalysis={move,position};
  if(suggest){coachMove=move;coachFailed=!move;}
  positionFailed=!position;
  const active=document.activeElement;
  refreshCoach();
  if(request.restoreFocus&&(active===button||active===document.body))
   (coachMove?$('chess-coach-move'):button).focus({preventScroll:true});
 };
 try{
  request.worker=newEngineWorker();
  request.worker.onmessage=e=>receive(e.data);
  request.worker.onerror=()=>receive(null);
  request.timer=setTimeout(()=>receive(null),2500);
  request.worker.postMessage({fen:request.fen,level:5});
 }catch{receive(null);}
}
$('chess-coach-start').onclick=()=>analysePosition(true);
function cancelComputer(){clearTimeout(workerTimer);if(worker)worker.terminate();worker=null;thinking=false;}
function queueComputer(){
 if(!game||game.mode!=='cpu'||chess.turn()===game.side||chess.isGameOver()||thinking)return;
 const fallback=chess.moves({verbose:true})[0]?.lan;if(!fallback)return;
 thinking=true;render();
 const go=move=>{if(!thinking)return;cancelComputer();if(!apply(move,false,true))apply(fallback,false,true);};
 try{
  worker=newEngineWorker();
  worker.onmessage=e=>go(e.data?.move||fallback);worker.onerror=()=>go(fallback);
  worker.postMessage({fen:chess.fen(),level:game.level});workerTimer=setTimeout(()=>go(fallback),2400);
 }catch{workerTimer=setTimeout(()=>go(fallback),90);}
}
$('chess-undo').onclick=()=>{
 if(!game||['remote','server'].includes(game.mode)||!game.moves.length)return;
 cancelComputer();stopCoach();captureChoice=null;
 do{game.moves.pop();chess.undo();}while(game.mode==='cpu'&&game.moves.length&&chess.turn()!==game.side);
 selected='';if(game.mode==='local')viewOverride=null;
 persist();render();queueComputer();
};
function historyList(rows,showPlayers,only=null){
 const audit=game?.coachEvents||[];
 if(!rows.length&&!audit.some(([ply])=>!only||only===(ply%2?'b':'w')))return el('p',t('Noch keine Züge.'));
 const list=el('ol',null,'chess-move-log');
 const requested=new Set(audit.filter(([,kind])=>kind==='h').map(([ply])=>ply));
 const used=new Set(audit.filter(([,kind])=>kind==='u').map(([ply])=>ply));
 const addNotices=ply=>{
  const c=ply%2?'b':'w';
  if(only&&only!==c)return;
  if(requested.has(ply)){
   const line=el('li',null,'chess-coach-log');
   line.append(el('span',Math.floor(ply/2)+1+(c==='w'?'.':'…')+' '+(showPlayers?player(c):'')),el('strong',ort('Trainer gefragt')));
   list.append(line);
  }
 };
 for(const {move:m,ply,number,isLast} of rows){
  addNotices(ply);
  const line=el('li',null,isLast?'latest':''),origin=el('span',null,'chess-log-who'),move=el('span',null,'chess-log-move');
  const count=el('strong',number+(m.color==='w'?'.':'…'));
  count.setAttribute('aria-label',t('Zug {0} · {1}',number,color(m.color)));
  origin.append(count);
  if(showPlayers)origin.append(el('span',player(m.color)+(game.players[m.color==='w'?0:1].name?' · '+color(m.color):'')));
  const notes=[t(pieceNames[m.piece])+' '+m.from+' → '+m.to];
  if(m.captured)notes.push(t('Geschlagen: {0}',t(pieceNames[m.captured])));
  if(m.promotion)notes.push(t('Umwandlung: {0}',t(pieceNames[m.promotion])));
  if(m.san.startsWith('O-O'))notes.push(t('Rochade'));
  if(used.has(ply))notes.push(ort('Trainervorschlag gespielt'));
  move.append(el('strong',m.san),el('small',notes.join(' · ')));
  if(isLast)line.setAttribute('aria-current','true');
  line.append(origin,move);list.append(line);
 }
 addNotices(game.moves.length);
 return list;
}
$('chess-history').onclick=()=>{
 const summary=el('p'),body=el('div');let shown='';
 historyUpdate=()=>{
  if(!dialog.open||!body.isConnected){historyUpdate=null;return;}
  const key=JSON.stringify([game.moves.length,game.coachEvents?.length,game.players]);
  if(key===shown)return;shown=key;
  summary.textContent=result()||t('{0} ist am Zug.',player(chess.turn()));
  body.replaceChildren(historyList(R.moveLog(chess),true));
 };
 const pgn=btn(t('PGN speichern'),()=>{
  if(!game.coachEvents?.length){downloadText('Schach.pgn',chess.pgn(),'application/x-chess-pgn');return;}
  const recorded=new globalThis.BoardChess(),notes=new Map();
  for(const [ply,event] of game.coachEvents)notes.set(ply,event);
  for(const [ply,move] of game.moves.entries()){
   recorded.move(R.toMove(move));
   if(notes.has(ply))recorded.setComment(ort(notes.get(ply)==='u'?'Trainervorschlag gespielt':'Trainer gefragt'));
  }
  if(notes.has(game.moves.length))recorded.setComment([recorded.getComment(),ort('Trainer gefragt')+' ('+color(chess.turn())+')'].filter(Boolean).join(' · '));
  downloadText('Schach.pgn',recorded.pgn(),'application/x-chess-pgn');
 });
 open(t('Zugverlauf'),summary,body,pgn);historyUpdate();
};
function downloadText(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type})),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$('chess-flip').onclick=()=>{viewOverride=!R.blackAtBottom(game,chess,viewOverride);rememberView();renderBoard();};
$('chess-rematch').onclick=()=>begin({...game,match:id(),moves:[],pending:''});
function resetChess(clearLocal=true){
 cancelComputer();stopCoach();if(clearLocal)put(resumeKey,'');history.replaceState(null,'',location.pathname+location.search);
 if(dialog.open)dialog.close();game=chess=null;
 $('chess-online-status').hidden=true;$('chess-setup-status').hidden=true;$('chess-online-leave').hidden=true;
 $('chess-setup-form').querySelectorAll('button').forEach(button=>button.disabled=false);
 $('chess-play').hidden=true;$('chess-setup').hidden=false;$('part-actions').hidden=true;$('chess-tray').hidden=true;
 refreshSetup();$('chess-start').focus();
}
$('chess-end').onclick=()=>{
 if(game?.mode==='server')return relayStop();
 const end=btn(t('Zurück zur Auswahl'),resetChess);
 open(t('Partie beenden'),el('p',t(archiveFailed?'Der Spielstand in diesem Tab wird verworfen.':'Du kannst diese Partie später über „Spielstand fortsetzen“ wieder öffnen.')),end);
};
function copyText(value,status){navigator.clipboard?.writeText(value).then(()=>{status.textContent=t('Kopiert.');},()=>{status.textContent=t('Bitte kopiere den Text manuell.');})??(status.textContent=t('Bitte kopiere den Text manuell.'));}
function qrSvg(value){
 const bits=globalThis.VierQr.matrix(value),n=bits.length,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','-4 -4 '+(n+8)+' '+(n+8));svg.classList.add('chess-qr');
 svg.setAttribute('role','img');svg.setAttribute('aria-label',t('QR-Code'));svg.setAttribute('shape-rendering','crispEdges');
 const paths=bits.flatMap((row,y)=>Array.from(row,(v,x)=>v?'M'+x+' '+y+'h1v1h-1z':'')).join('');
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths);svg.append(p);return svg;
}
function sharing(title,value,showInitially=false,closeOnJoin=false){
 const box=el('textarea',null,'chess-code-text'),state=el('p'),qr=el('div');
 if(closeOnJoin)box.id='chess-online-invite-link';
 box.readOnly=true;box.value=value;box.setAttribute('aria-label',title);state.setAttribute('role','status');
 const show=btn(t('QR anzeigen'),()=>{
  try{qr.replaceChildren(qrSvg(value));show.hidden=true;}catch{state.textContent=t('Dieser Text ist zu lang für einen QR-Code.');}
 });
 open(title,box,btn(t('Code kopieren'),()=>copyText(value,state)),show,qr,state);
 if(navigator.share){dialogBody.append(btn(t('Teilen'),()=>navigator.share({text:value}).catch(()=>{})));}
 if(showInitially)show.click();
}
function showInvite(){
 sharing(t('Einladung teilen'),inviteLink(),offline);
 if(offline){
  dialogBody.prepend(el('p',t('Öffne dieses Spiel auf dem anderen Gerät und wähle „QR-Einladung scannen“. Der Code enthält die Partie, keinen Internet-Link.')));
 }
}
function finishSharing(){game.pending='';if(dialog.open)dialog.close();persist();render();}
function showPending(){
 if(!game?.pending)return;
 sharing(t('Dein Zugcode ist bereit'),game.pending);
 dialogBody.append(btn(t('✓ Gesendet'),finishSharing));
}
function materialCard(c,groups){
 const own=R.materialTotal(groups),other=R.materialTotal(R.roster(chess,opposite(c)));
 const card=el('section',null,'chess-player-stats');card.id='chess-material-report';
 card.append(el('h3',t('Material auf dem Brett')),
  el('p',t('{0}: {1} · {2}: {3}',color(c),own,color(opposite(c)),other)),
  el('p',own===other?t('Gleich viel Material'):t('{0} hat {1} mehr Material.',color(own>other?c:opposite(c)),Math.abs(own-other))),
  el('small',t('Richtwerte, keine Spielpunkte. Der König zählt nicht mit.')));
 return card;
}
function positionCard(){
 const card=el('section',null,'chess-player-stats');card.id='chess-position-report';card.dataset.fen=chess.fen();
 const check=btn(t('Stellung bewerten'),()=>analysePosition(false));check.id='chess-position-start';
 const status=el('p');status.id='chess-position-status';status.setAttribute('role','status');status.tabIndex=-1;
 card.append(el('h3',t('Stellungsbewertung')),check,status,
  el('small',t('Der Trainer rechnet Züge voraus. Grobe Schätzung in Bauerneinheiten, keine Gewinnwahrscheinlichkeit.')));
 return card;
}
function showPlayer(c){
 const record=game.players[c==='w'?0:1],src=figureUrl(record.figure),info=el('div',null,'chess-player-info');
 const moves=R.moveLog(chess).filter(row=>row.move.color===c);
 const groups=R.roster(chess,c),count=groups.reduce((n,g)=>n+g.squares.length,0);
 const taken=moves.filter(row=>row.move.captured).length,aid=profileAid(c);
 if(src){const img=el('img',null,'player-info-portrait');img.src=src;img.alt='';img.width=72;img.height=72;info.append(img);}
 const summary=el('div'),tags=[color(c),t(moves.length===1?'1 Zug':'{0} Züge',moves.length),t('{0} geschlagen',taken)];
 if(game.mode==='server')tags.push(displayedCoach(c));
 summary.append(el('strong',tags.join(' · ')));
 if(chess.turn()===c&&!chess.isGameOver())summary.append(el('p',t('Am Zug')));
 info.append(summary);
 const roster=el('dl',null,'chess-player-roster');
 for(const {type,squares} of groups){
  const name=el('dt');name.append(pieceIcon(type,c),el('span',t(pieceNames[type])+' × '+squares.length));
  const detail=el('dd',squares.join(' · '));
  if(aid>=4){
   const value=R.materialValues[type];
   const text=value===null?t('Kein Tauschwert'):squares.length===1?materialLabel(type):t('Je {0} · zusammen {1}',value,value*squares.length);
   detail.append(el('br'),el('small',text,'chess-roster-value'));
  }
  roster.append(name,detail);
 }
 const stats=[];
 if(aid>=4)stats.push(materialCard(c,groups));
 if(aid===5&&!chess.isGameOver())stats.push(positionCard());
 open(player(c),info,...stats,el('h3',t('Figuren auf dem Brett ({0})',count)),roster,el('h3',t('Eigener Zugverlauf')),historyList(moves,false,c));
 refreshPositionReport();
}
$('chess-active-info').onclick=()=>showPlayer(chess.turn());
$('chess-reopen').onclick=showPending;
$('chess-invite').onclick=()=>{
 if(game.mode==='server'){const s=relay?.client.getSession();if(s?.joinKey)sharing(ort('Einladungslink für die andere Person'),relayLink(s),true,true);}
 else showInvite();
};
function accept(raw){
 const value=raw.trim(),m=R.unpack(value,game.match,game.moves);
 if(!m||game.pending||game.mode!=='remote'||chess.turn()===game.side||!apply(m,true)){notice(t('Der Zugcode passt nicht zur aktuellen Partie.'));return false;}
 $('chess-incoming').value='';return true;
}
$('chess-receive').onsubmit=e=>{e.preventDefault();accept($('chess-incoming').value);};
function invitation(raw){
 try{
  const value=String(raw).trim();
  let payload=/^SMC:([A-Za-z0-9_-]{1,10000})$/.exec(value)?.[1];
  if(!payload){
   const url=new URL(value);
   if(url.origin!==new URL(canonical).origin||url.pathname!==new URL(canonical).pathname||!url.hash.startsWith('#chess='))return null;
   payload=url.hash.slice(7);
  }
  const s=R.decode(payload);
  if(s.mode!=='remote'||s.moves?.length!==0||s.pending||!R.validate(s))return null;
  return s;
 }catch{return null;}
}
function join(raw){
 if(relayEnabled){
  let incoming;
  try{
   const url=new URL(raw.trim()), here=new URL(location.href), live=new URL(canonical);
   if([here,live].some(u=>u.origin===url.origin&&u.pathname===url.pathname))incoming=relayInvitation(url.hash);
  }catch{}
  if(incoming){stopScanner?.();stopScanner=null;relayJoin(incoming);return 'disclosed';}
 }
 const snapshot=invitation(raw);
 if(!snapshot)return false;
 try{const here=new URL(location.href);here.hash='chess='+R.encode(snapshot);history.replaceState(null,'',here.href);}catch{}
 if(dialog.open)dialog.close();return begin(snapshot);
}
$('chess-dock-scan').onclick=()=>{
 if(!game&&!relay)return scan(join,true);
 if(game?.mode==='remote'&&!$('chess-receive').hidden)return scan(accept);
 open(t('QR scannen'),el('p',t('Hier kannst du vor der Partie eine Einladung und während einer QR-Partie den erwarteten Zugcode scannen.')));
};
$('chess-resume-saves').onclick=()=>D.resumeDialog({adapter:R,t,open,stillOpen:()=>dialog.open,
 online:relayEnabled?[1,2].flatMap(seat=>{
  const saved=relaySaved(seat);
  return saved?[{label:ort('Gespeicherte Online-Partie ({0}) fortsetzen',saved.gameState?.board?color(saved.gameState.board.side):seat),
   action:()=>relayDisclosure('Online-Partie fortsetzen',()=>launchRelay(seat),null,!!saved.gameState?.roomKey)}]:[];
 }):[],
 resume:(entry,checked)=>{
  if(game||relay||!begin(checked.snapshot,entry.id,checked.revision))return false;
  dialog.close();window.scrollTo(0,0);return true;
 }});
$('chess-scan').onclick=()=>scan(accept);
let qrReader;
function reader(){
 if(globalThis.jsQR)return Promise.resolve(globalThis.jsQR);
 return qrReader??=new Promise((resolve,reject)=>{
  const s=el('script');s.src='qr-reader.js';s.onload=()=>resolve(globalThis.jsQR);s.onerror=()=>{qrReader=null;reject(Error());};document.head.append(s);
 });
}
function scan(handler,invite=false){
 const video=el('video',null,'chess-camera'),status=el('p'),input=el('input');video.muted=true;video.playsInline=true;video.hidden=true;
 input.type='file';input.accept='image/*';input.setAttribute('aria-label',t('QR-Bild auswählen'));
 let active=true,stream=null,raf=0;const canvas=el('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const stop=()=>{active=false;cancelAnimationFrame(raf);stream?.getTracks().forEach(x=>x.stop());};
 const consume=raw=>{const result=raw&&handler(raw);if(result){stop();if(result!=='disclosed'&&dialog.open)dialog.close();return true;}if(raw)status.textContent=t('Dieser QR-Code passt hier nicht.');return false;};
 function decode(source,w,h,scanQr){if(!w||!h)return false;const factor=Math.min(1,640/Math.max(w,h));canvas.width=Math.max(1,w*factor);canvas.height=Math.max(1,h*factor);ctx.drawImage(source,0,0,canvas.width,canvas.height);const data=ctx.getImageData(0,0,canvas.width,canvas.height);return consume(scanQr(data.data,data.width,data.height)?.data);}
 const cam=btn(t('Kamera starten'),async()=>{
  cam.disabled=true;
  try{
   const scanQr=await reader();
   if(!active)return;
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!active){stream.getTracks().forEach(x=>x.stop());return;}
   video.hidden=false;video.srcObject=stream;await video.play();
   let prev=0;const frame=ms=>{if(!active)return;if(ms-prev>=120){prev=ms;if(decode(video,video.videoWidth,video.videoHeight,scanQr))return;}raf=requestAnimationFrame(frame);};
   raf=requestAnimationFrame(frame);
  }catch{if(active){stream?.getTracks().forEach(x=>x.stop());cam.disabled=false;status.textContent=t('Kamera nicht verfügbar. Verwende ein QR-Bild.');}}
 });
 input.onchange=async()=>{
  const file=input.files[0];if(!file||file.size>12*1024*1024)return;
  try{const bitmap=await createImageBitmap(file),fn=await reader();if(active&&!decode(bitmap,bitmap.width,bitmap.height,fn))status.textContent=t('Kein passender QR-Code im Bild.');bitmap.close();}
  catch{if(active)status.textContent=t('Das QR-Bild konnte nicht gelesen werden.');}
 };
 const actions=[cam,video,input];
 if(invite){
  const form=el('form'),link=el('textarea',null,'chess-code-text');
  link.setAttribute('aria-label',t('Einladungslink'));
  form.append(link,el('button',t('Einladung öffnen')));
  form.onsubmit=e=>{e.preventDefault();if(!consume(link.value.trim()))status.textContent=t('Diese Einladung ist ungültig.');};
  actions.push(form);
 }
 open(t(invite?'QR-Einladung scannen':'QR scannen'),...actions,status);stopScanner=stop;
}
function playSound(){
 if(!sound)return;
 try{const C=window.AudioContext||window.webkitAudioContext;audio??=new C();audio.resume().catch(()=>{});const osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.setValueAtTime(380,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(160,audio.currentTime+.06);gain.gain.setValueAtTime(.085,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.085);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.09);}catch{}
}
$('chess-settings').onclick=()=>{
 const theme=el('select');theme.setAttribute('aria-label',t('Darstellung'));
 for(const [v,n] of [['system','System'],['light','Hell'],['dark','Dunkel']])theme.add(new Option(t(n),v));
 theme.value=read(themeKey)||'system';theme.onchange=()=>{put(themeKey,theme.value);applyTheme();};
 const toggle=btn(t(sound?'Ton ausschalten':'Ton einschalten'),()=>{sound=!sound;put(soundKey,sound?'on':'off');toggle.textContent=t(sound?'Ton ausschalten':'Ton einschalten');});
 const options=el('select');options.setAttribute('aria-label',t('Figurenstil'));options.add(new Option(t('Klassisch'),'classic'));options.add(new Option(t('Buchstaben'),'letters'));options.value=styles.value;
 options.onchange=()=>{styles.value=options.value;configSave();if(game){renderBoard();refreshPicker();refreshCaptureAids();}};
 const profile=el('a',t('Mein Spielerprofil'),'action');profile.href=I.link('spielerprofil.html');profile.target='_blank';profile.rel='noopener';
 const saves=el('a',t('Speicherverwaltung'),'action');saves.href=I.link('./?settings=storage');
 const presets=el('a',t('Vorgaben für lokale Spieler'),'action');presets.href=localPlayers.settingsLink(I.lang);presets.target='_blank';presets.rel='noopener';
 open(t('Einstellungen'),theme,options,toggle,...(offline?[]:[profile,presets,saves]));
};
function applyTheme(){const theme=read(themeKey);if(['dark','light'].includes(theme))document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;}
$('chess-full').onclick=async()=>{try{if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();return;}}catch{} document.body.classList.add('chess-focus');$('exit-full').hidden=false;};
$('exit-full').onclick=()=>{document.body.classList.remove('chess-focus');$('exit-full').hidden=true;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
document.addEventListener('fullscreenchange',()=>{$('exit-full').hidden=!document.fullscreenElement;$('chess-full').hidden=!!document.fullscreenElement;});
$('chess-share').onclick=()=>sharing(t('Schach teilen'),canonical);
$('chess-download').onclick=()=>{
 const a=el('a',t('Jetzt herunterladen'),'primary action');a.href='Schach.html';a.download='Schach.html';
 open(t('Herunterladen'),el('p',t('Die HTML-Datei läuft auch ohne Netz: allein gegen den Computer, am selben Gerät oder auf mehreren Geräten mit QR- und Textcodes. Profilbilder lädt nur die Online-Version.')),a);
};
$('help').onclick=()=>open(t('Schach'),el('p',t('Wähle eine Figur auf dem Brett oder in der unteren Leiste. Tippe dann auf ihr Zielfeld. Vor dem Start legt der Spielleiter die Lernstufe für Weiß und Schwarz getrennt fest. Über die Fragezeichen erfährst du, was die Stufen anzeigen. Beim Spielen am selben Gerät wechselt die Ansicht mit dem Zug. Über „Brett drehen“ kannst du die Ansicht auch manuell wenden.')),
 el('p',t('Die Lernhilfe ist für Menschen. Wenn du gegen den Computer spielst, stellst du bei seinem Namen seine Spielstärke ein.')),
 el('p',t('Tippe auf der Startseite auf „Spielstand fortsetzen“, um eine gespeicherte Partie dieses Spiels zu öffnen.')),
 el('p',t('Mit 2D oder 3D wechselst du nur die Ansicht. Die räumlichen Schachfiguren funktionieren auch in der heruntergeladenen Datei.')),
 el('p',t('Ist das ganze 2D-Brett sichtbar, scrollst du durch Wischen auf dem Brett die Seite. Zoome mit zwei Fingern oder mit + und −. Vergrößert lässt sich das Brett bis zu seinen Kanten verschieben.')),
 el('p',t('Weiß beginnt. Bei der Bauernumwandlung wählst du die neue Figur. Rochade, en passant und Remis werden erkannt. Tippe auf einen Spielernamen, um seine Figuren und Züge zu sehen.')),
 el('p',t('Auf zwei Geräten: Einladung in der jeweiligen App scannen, danach Zugcodes per Text oder QR austauschen. Das geht auch ohne Internet, wenn beide die HTML-Datei geöffnet haben. Wenn die Kamera nicht verfügbar ist, nutze ein QR-Bild oder den Textcode. Höhere Computerstufen suchen länger und tiefer, solange das Zeitlimit reicht.')));
if(relayEnabled){
 const previousHelp=$('help').onclick;
 $('help').onclick=()=>{previousHelp();dialogBody.append(el('p',ort('Die Tisch-, QR- und Messenger-Modi bleiben ohne Game4M3 nutzbar.')),el('p',ort('Online wählt jeder beim Start oder Beitritt seine eigene Trainerstufe. Ohne gespeicherte Auswahl ist Stufe 0 eingestellt.')),el('p',ort('Die Trainerstufe und der Einsatz des Trainers sind für beide sichtbar. Nicht gespielte Vorschläge und Stellungsbewertungen bleiben privat.')));};
}
document.addEventListener('schlag-languagechange',()=>{if(dialog.open)dialog.close();aidOptions(setupAids.map(s=>Number(s.value)));refreshSetup();render();});
const reserveBottom=()=>document.documentElement.style.setProperty('--game-bottom-height',Math.ceil($('game-bottom').getBoundingClientRect().height)+'px');
if(typeof ResizeObserver==='function')new ResizeObserver(reserveBottom).observe($('game-bottom'));
addEventListener('resize',reserveBottom);reserveBottom();
applyTheme();refreshSetup();
(async()=>{
 try{
 if(initRelay())return;
 const saved=/^#save=([a-z0-9-]{1,96})$/.exec(startHash);
 const gameInvite=startHash.startsWith('#chess=')?invitation(canonical+startHash):null;
 if(saved&&D){try{const row=await D.read(R.project,R.game,saved[1]);if(row&&begin(row.data,row.id,row.revision||0))return;}catch{} $('chess-setup-status').hidden=false;$('chess-setup-status').textContent=t('Dieser Spielstand wurde nicht gefunden.');return;}
 try{
  const last=JSON.parse(read(resumeKey));
  if((!startHash.startsWith('#chess=')||gameInvite)&&last?.game&&(!gameInvite||last.game.match===gameInvite.match&&last.game.side===gameInvite.side)&&begin(last.game,last.archive,last.revision||0,last.viewOverride))return;
 }catch{}
 if(gameInvite)begin(gameInvite);else if(startHash.startsWith('#chess=')){$('chess-setup-status').hidden=false;$('chess-setup-status').textContent=t('Diese Einladung ist ungültig.');}
 }finally{
  $('chess-dock-scan').disabled=false;
  $('chess-resume-saves').disabled=false;
 }
})();
})();
