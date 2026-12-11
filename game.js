'use strict';
const R=globalThis.SchlagRules,localPlayers=globalThis.FourM3LocalPlayers,$=id=>document.getElementById(id);
const {t,link:languageLink}=globalThis.SchlagI18n;
function playerName(p,index=config.players.indexOf(p)){
 const online=onlineProfile(index);
 if(online?.name)return online.name;
 const ordinal=index+1,key=p.cpu?'Computer {0}':'Spieler {0}';
 // Keep names in invitations and move checksums identical across languages.
 return p.name===key.replace('{0}',ordinal)?t(key,ordinal):p.name;
}
const OFFLINE=location.protocol==='file:'||document.documentElement.hasAttribute('data-offline');
const PROFILE_PAGE=document.documentElement.hasAttribute('data-profile-page');
const figures=OFFLINE?{}:globalThis.SchlagFigures||{};
const figureGroups={team:'4M3-Team',jobs:'Berufe',adults:'Erwachsene',children:'Kinder',animals:'Tiere',smileys:'Smileys',sports:'Sport',fantasy:'Fantasie',space:'Weltraum'};
const figureGenders={male:'Männlich',female:'Weiblich',neutral:'Neutral'};
const validFigure=id=>typeof id==='string'&&Object.hasOwn(figures,id);
const figureData=id=>validFigure(id)?figures[id]:null;
const figureLocale=()=>document.documentElement.lang==='en'?'en':'de';
const figureLabel=id=>figureData(id)?.[figureLocale()]||'';
const figureName=id=>figureData(id)?.name?.[figureLocale()]||figureLabel(id);
const figureSrc=id=>figureData(id)?'/spiele-assets/figuren/'+figureData(id).file:null;
const figureOf=p=>{const i=config?.players.indexOf(p);return OFFLINE?null:(onlineProfile(i)?.figure??config?.figures?.[i]);};
function showPortrait(img,id){
 const src=figureSrc(id);
 const changed=img.getAttribute('src')!==src;
 img.hidden=!src||(!changed&&img.complete&&!img.naturalWidth);
 if(src&&changed)img.src=src;
 else if(!src)img.removeAttribute('src');
}
const canonical='https://4m3projects.github.io/brettspiel4m3/schlag-mich-nicht.html';
const colors=['#d44550','#326dce','#00805b','#d58607','#773ab4','#00818b','#c05187','#69502d'];
const variants={capture:'Klassisch',short:'Ein Feld davor',block:'Zielfeld blockiert'};
const storeKey='4m3-schlag-v1', logKey='4m3-schlag-history-v1', themeKey='4m3-theme';
let config,state,local=-1,view=2,auto=false,pending=null,batch=null,timer,stream,frame,scanNonce=0,lastError='',qrPromise;
const saveDb=globalThis.FourM3Saves, saveAdapter=globalThis.SchlagSave;
let setupMessage='';
let archiveId=null,archiveNotice=false;
let journal=[],historyRefresh=null,lastShownTurnCode=null;
let boardDice=null,boardDicePickup=null;
let selected=null,diceMask=0,rollingFaces=null,animating=false,visual=null,generation=0,audio,sound=true,volume=.55;
const enc=v=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v)))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const dec=v=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(v.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
const profileKey=OFFLINE?'4m3-schlag-offline-profile-v1':'4m3-player-profile-v1';
const legacyProfileKey='4m3-schlag-profile-v1';
const profileName=value=>typeof value==='string'?value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,26).replace(/[\ud800-\udbff]$/,'').trim():'';
function cleanProfile(value){
 return {name:profileName(value?.name),figure:validFigure(value?.figure)?value.figure:''};
}
function readProfile(){
 try{
  const shared=localStorage.getItem(profileKey);
  if(shared!==null)return cleanProfile(JSON.parse(shared));
  const old=cleanProfile(JSON.parse(localStorage.getItem(legacyProfileKey)));
  if(old.name||old.figure)try{localStorage.setItem(profileKey,JSON.stringify(old));}catch{}
  return old;
 }catch{return cleanProfile();}
}
let myProfile=readProfile(),setupRefresh=[],setupProfileRows=[];
const setupNames=[],setupFigures=[],setupProfileChoices=[],setupCpuLevels=[];
function refreshLocalDefaults(){
 if(state)return;
 const numbered=localPlayers.read(),localHumans=+$('cpus').value===0;
 const options=localHumans?localPlayers.profileOptions(myProfile):[];
 // An explicit choice takes that identity out of the automatic rotation for
 // the other seats. Changing one seat need not relabel an already chosen one.
 const reserved=new Set(setupProfileChoices.slice(0,setupRefresh.length).filter(Boolean));
 const automatic=options.filter(p=>!reserved.has(p.id));
 setupProfileRows=setupRefresh.map((_,i)=>{
  const fallback=localPlayers.defaults(numbered,i,myProfile),choice=setupProfileChoices[i];
  return (choice===undefined?automatic.shift():options.find(p=>p.id===choice))||{id:'',...fallback};
 });
 setupRefresh.forEach((apply,i)=>{
  const used=new Set(setupProfileRows.filter((_,seat)=>i!==seat).map(p=>p.id).filter(Boolean));
  apply(setupProfileRows[i],options.filter(p=>!used.has(p.id)),options.length>0);
 });
}
function adoptProfile(next){myProfile=next;refreshLocalDefaults();}
function reloadLocalDefaults(){adoptProfile(readProfile());}
window.addEventListener('storage',e=>{if(e.key===null||[localPlayers.key,localPlayers.profilesKey,profileKey].includes(e.key))reloadLocalDefaults();});
window.addEventListener('focus',reloadLocalDefaults);
window.addEventListener('pageshow',reloadLocalDefaults);
const profileQrCode=profile=>'SMP1:'+enc([profile.name||profileName(figureName(profile.figure)),profile.figure]);
function parseProfileQr(raw){
 try{
  const match=/^SMP1:([a-zA-Z0-9_-]{1,256})$/.exec(raw);
  if(!match)return null;
  const fields=dec(match[1]);
  if(!Array.isArray(fields)||fields.length!==2)return null;
  const [name,figure]=fields;
  if(typeof name!=='string'||!name||profileName(name)!==name||typeof figure!=='string'||(figure&&!validFigure(figure)))return null;
  return {name,figure};
 }catch{return null;}
}
const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
const btn=(txt,fn,cls)=>{const a=el('button',txt,cls);a.type='button';a.onclick=fn;return a;};
const active=()=>config?.players[state.turn];
const relayEnabled=!OFFLINE&&!PROFILE_PAGE;
let relay=null, relayLoading, relayOptions=null, relayProfile=null, relayRoomKey=null, relayProfiles={}, relayProfileSent=false, relayRollPending=false, relayDice=null, relayLeaving=false, relayDepartures=[], relayJoined=0, relayEarly=false, relayTimer, relayBusy=false, relayReady=false, relayNotice='', relayPaused=false, relayBackoff=0;
const relayInvitePrefix='#schlag-online=';
const relayStoreKey='4m3-game4m3-schlag-v1'; // Game4M3Relay.sessionKey('schlag'), read before the relay is loaded
function relayKit(){
 if(!relayLoading){
  const load=src=>new Promise((resolve,reject)=>{
   const s=el('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('relay_load_failed'));};document.head.append(s);
  });
  relayLoading=load('shared/game4m3-relay.js?v=3').then(()=>load('shared/game4m3-profile.js?v=2')).then(()=>load('shared/game4m3-invite.js?v=2')).then(()=>load('schlag-relay.js?v=2')).then(()=>globalThis.SchlagRelay).catch(error=>{relayLoading=null;throw error;});
 }
 return relayLoading;
}
let spectLoad,spectSecret='',spectSent=0,spectLast=null,spectTask=null;
function spectatorModule(){
 return spectLoad??=new Promise((resolve,reject)=>{
  const tag=el('script');tag.src='game4m3-spectator.js?v=1';
  tag.onload=()=>resolve(globalThis.Game4M3Spectator);
  tag.onerror=()=>{tag.remove();spectLoad=null;reject(Error('spectator_load'));};
  document.head.append(tag);
 });
}
async function spectatorLink(){
 const room=relay,s=room?.getSession();
 if(!s?.watchKey||s.playerId!==1)return;
 const go=btn(t('Zuschauerlink erzeugen'),async()=>{
  go.disabled=true;
  try{
   const S=await spectatorModule();
   if(relay!==room||!go.isConnected)return;
   if(!spectSecret){spectSecret=S.newKey();room.saveGameState(relaySnapshot());}
   const url=new URL('zuschauen.html',location.href);url.searchParams.set('lang',document.documentElement.lang);
   const link=S.createInvite('schlag',url.href,s.gameId,s.watchKey,spectSecret);
   const input=el('input');input.readOnly=true;input.value=String(link);input.setAttribute('aria-label',t('Zuschauerlink'));
   const feedback=el('span'),box=el('div',null,'qr');
   modal(t('Zuschauerlink'),el('p',t('Teile diesen Link nur mit Personen, die zuschauen dürfen. Der Link bleibt bis zum Partieende gültig.')),input,btn(t('Link kopieren'),()=>copy(String(link),feedback)),box,feedback);
   qr(String(link),box);publishSpectator();relaySchedule(0);
  }catch{go.disabled=false;const err=el('p',t('Der Zuschauerlink ist gerade nicht verfügbar.'));err.setAttribute('role','status');go.after(err);}
 });
 modal(t('Zuschauen erlauben'),el('p',t('Wer den Link erhält, kann das Brett verfolgen, aber nicht mitspielen. Namen und Profilbilder werden nicht gezeigt. Der Link kann erst mit dem Ende der Partie ungültig werden.')),go,btn(t('Abbrechen'),closeModal));
}
async function relaySendWithSpectator(client){
 const x=await client.sendPending();
 if(relay===client&&Number.isSafeInteger(x?.messageId)&&client.getSession()?.playerId===1){
  spectSent=Math.max(spectSent,x.messageId);
  client.saveGameState(relaySnapshot());
 }
 return x;
}
function publishSpectator(){
 const client=relay,s=client?.getSession(),S=globalThis.Game4M3Spectator;
 if(!spectSecret||!S||spectTask||!relayReady||relayPaused||s?.pending||s?.playerId!==1||!state)return;
 const through=Math.max(s.receivedThrough,spectSent);
 const data={
  v:1,board:R.boardKind(config),pieces:R.pieceCount(config),
  colors:config.players.map(p=>p.color),positions:config.players.map(p=>[...state.pieces[p.seat]]),
  turn:state.turn,winner:state.winner,dice:relayDice?.values||[]
 };
 const signature=JSON.stringify([through,data]),scope=s.gameId;
 if(spectLast===signature)return;
 const host=S.host({game:'schlag',gameId:scope,token:s.token,secret:spectSecret});
 spectTask=host.publish(through,data).then(()=>{
  if(relay===client&&client.getSession()?.gameId===scope)spectLast=signature;
 }).catch(()=>{}).finally(()=>{spectTask=null;});
}
function onlineProfile(i){return relay?(i===local?relayProfile:relayProfiles[i]):null;}
function relaySnapshot(){return {config,state,view,batch,journal,spectSecret,spectSent,options:relayOptions,ownProfile:relayProfile,roomKey:relayRoomKey,profiles:relayProfiles,profileSent:relayProfileSent,lastDice:relayDice,boardDice,boardDicePickup,leaving:relayLeaving,departures:relayDepartures};}
function profilesPending(){return !relayProfileSent||config.players.some((_,i)=>i!==local&&!Object.hasOwn(relayProfiles,i));}
function relayConfig(o,id,names=[]){
 const seats=o.board==='classic'&&o.count===2?[0,2]:Array.from({length:o.count},(_,i)=>i);
 return {id:'online'+id,rule:o.rule,level:3,players:seats.map((seat,i)=>({seat,name:profileName(names[i])||'Spieler '+(i+1),color:o.colors?.[i]||colors[i],cpu:false,host:i})),
  ...(o.board==='classic'?{}:{board:o.board}),...(o.pieces===4?{}:{pieces:o.pieces}),...(o.dice===1?{}:{dice:o.dice}),
  ...(o.sides===6?{}:{sides:o.sides}),...(o.quick?{quick:true}:{})};
}
function relayRestore(s){
 const snap=s.gameState;
 if(!snap?.config||!snap.state||!snap.options||!snap.roomKey)throw Error('invalid_session');
 ({config,state,view,batch,journal,options:relayOptions}=snap);
 spectSecret=typeof snap.spectSecret==='string'?snap.spectSecret:'';
 spectSent=Number.isSafeInteger(snap.spectSent)&&snap.spectSent>=0?snap.spectSent:0;
 spectLast=null;
 if(spectSecret&&s.playerId===1)void spectatorModule().catch(()=>{});
 relayProfile=snap.ownProfile?cleanProfile(snap.ownProfile):null;
 relayRoomKey=snap.roomKey;relayProfileSent=snap.profileSent===true;
 relayLeaving=snap.leaving===true;relayDepartures=Array.isArray(snap.departures)?snap.departures.filter(i=>Number.isInteger(i)&&i>=0&&i<config.players.length):[];
 relayProfiles=Object.fromEntries(Object.entries(snap.profiles||{}).filter(([i])=>/^[0-7]$/.test(i)).map(([i,p])=>[i,cleanProfile(p)]));
 relayDice=snap.lastDice||null;
 boardDice=validBoardDice(snap.boardDice);boardDicePickup=snap.boardDicePickup||null;
 relayRollPending=/^(SMR1-|SMX1:)/.test(s.pending?.data||'');
 local=s.playerId-1;auto=false;archiveId=null;pending=relayRollPending?null:(s.pending?.data||null);
 selected=null;diceMask=0;lastError='';camera=viewCameras[view];
 relayJoined=s.joined;relayEarly=false;relayReady=s.ready&&s.joined===config.players.length;relayPaused=false;relayBackoff=0;relayNotice='';
}
function relayDialog(label,action,options,ownProfile,offerName=!!ownProfile&&!ownProfile.name){
 const a=el('a',t('Datenschutzhinweis zu Game4M3'),'game4m3-privacy-link');
 a.href=globalThis.Game4M3Invite.privacyUrl(document.documentElement.lang);
 a.target='_blank';a.rel='noopener noreferrer';
 const profileStatus=el('p',null,'profile-status');profileStatus.setAttribute('role','status');profileStatus.hidden=true;
 const connection=el('p',null,'profile-status');connection.setAttribute('role','status');connection.hidden=true;
 const dismiss=btn(t('Schließen'),closeModal);
 const proceed=btn(t(label),async()=>{
  if(proceed.disabled)return;
  if(offerName){
   const next=cleanProfile(ownProfile);Object.assign(ownProfile,next);
   if(next.name||next.figure){
    try{localStorage.setItem(profileKey,JSON.stringify(next));}
    catch{profileStatus.textContent=t('Das Profil konnte in diesem Browser nicht gespeichert werden.');profileStatus.hidden=false;return;}
    adoptProfile(next);
   }
  }
  const dialog=$('dialog'),blockClose=e=>e.preventDefault();
  const controls=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
  controls.forEach(e=>{e.disabled=true;});dialog.addEventListener('cancel',blockClose);
  connection.hidden=false;connection.textContent=t('Verbindung wird hergestellt …');
  try{await action();}
  catch(error){
   connection.textContent=t(error.code==='game_full'?'Diese Online-Partie ist voll oder hat schon begonnen.':error.message==='room_already_open'?'Hier ist bereits eine andere Online-Partie gespeichert. Setze sie fort oder öffne diese Einladung in einem neuen Tab.':error.code==='local_storage_unavailable'?'Der Browser kann diese Online-Partie nicht speichern.':'Online-Partie konnte nicht gestartet werden. Einladungen und Anlegen nach einem Netzfehler nicht einfach wiederholen.');
  }finally{
   dialog.removeEventListener('cancel',blockClose);
   controls.forEach(e=>{e.disabled=false;});
  }
 },'primary');
 const nodes=[];
 if(options){
  const summary=el('p',t('{0} Spieler · {1} · {2} Figuren pro Spieler · {3} Würfel (1 bis {4})',options.count,t(variants[options.rule]),options.pieces,options.dice,options.sides));
  summary.id='online-config-summary';
  const board=t(({classic:'Klassisch',ring:'Kreis',polygon:'Vieleck',star:'Stern'})[options.board]);
  nodes.push(el('strong',t('Einstellungen der Spielleitung')),summary,el('p',board+' · '+t(options.quick?'Mit jeder Augenzahl raus':'Höchste Augenzahl zum Rauskommen')));
 }
 if(ownProfile){
  const row=el('div',null,'actions'),show=()=>relayDialog(label,action,options,ownProfile,offerName);
  row.append(profilePreview(ownProfile));
  if(Object.keys(figures).length){
   const picker=btn(t('Eigene Spielfigur ändern'),()=>openFigurePicker(null,picker,id=>{ownProfile.figure=id;},show));
   picker.dataset.figure=ownProfile.figure;row.append(picker);
  }
  nodes.push(el('strong',t('Dein Spielerprofil')));
  if(offerName){
   const edit=el('div',null,'profile-editor'),field=el('label',t('Dein Spielername')),name=el('input');
   name.id='online-player-name';name.maxLength=26;name.autocomplete='nickname';name.value=ownProfile.name;
   name.oninput=()=>{ownProfile.name=name.value;profileStatus.hidden=true;};
   field.append(name);edit.append(field,el('small',t('Freiwillig. Name und Figur werden für diese Partie und in deinem Spielerprofil gespeichert.')));
   nodes.push(edit);
  }
  nodes.push(row,profileStatus);
 }
 modal(t('Game4M3 · Online-Partie'),...nodes,el('p',t('Game4M3 übermittelt Zugcodes. Dein Anzeigename und deine gewählte Spielfigur werden verschlüsselt an die Mitspielenden übertragen. Teile die Einladung nur mit ihnen. Die Verbindung beginnt erst mit deiner Bestätigung.')),el('p',t('Die Spielleitung kann einen getrennten Zuschauerlink teilen. Besucher sehen nur die Partie, nicht deinen Namen oder dein Profilbild.')),a,connection,el('div',null,'actions'));
 $('modal').lastElementChild.append(proceed,dismiss);
}
async function relayEnter(kind,hash=location.hash,scanTransition=null){
 if(!relayEnabled||state)return;
 let kit,inv,opts;
 try{
  kit=await relayKit();
  if(kind==='join'){
   inv=kit.parse(hash);if(!inv)throw Error('invalid_invite');
   opts=inv.opts;
  }else if(kind==='host'){
   const count=+$('count').value;
   opts=kit.settings({rule:document.querySelector('[name=rule]:checked').value,board:$('board-kind').value,
    pieces:+$('piece-count').value,dice:+$('dice-count').value,sides:+$('dice-sides').value,quick:$('quick-exit').checked,count,
    colors:[...$('names').querySelectorAll('input[type=color]')].map(e=>e.value.toLowerCase())});
   if(!opts)throw Error('invalid_invite');
  }
 }catch{
  if(scanTransition&&(!scanTransition.isConnected||!$('dialog').open))return;
  setupMessage='Die Online-Einladung oder Spieleinstellung ist ungültig.';
  if(kind==='join'){
   modal(t('Online-Einladung'),el('p',t('Diese Online-Einladung konnte nicht geöffnet werden. Prüfe, ob beide Geräte die aktuelle Spielseite verwenden.')),
    btn(t('QR-Einladung scannen'),()=>scanModal('invite')),btn(t('Schließen'),closeModal));
  }else{
   $('setup-error').textContent=t(setupMessage);$('setup-error').hidden=false;
  }
  return;
 }
 if(state||(scanTransition&&(!scanTransition.isConnected||!$('dialog').open)))return;
 const ownProfile=kind==='resume'?null:readProfile();
 relayDialog(kind==='host'?'Online-Partie starten':kind==='join'?'Online-Einladung annehmen':'Online-Partie fortsetzen',async()=>{
  let session=kit.relay.getSession();
  if(kind==='join'&&!session){
   const c=relayConfig(inv.opts,inv.gameId);
   session=await kit.relay.join(inv.gameId,inv.joinKey,{config:c,state:R.initial(c),options:inv.opts,view:2,batch:null,journal:[],ownProfile,roomKey:inv.roomKey});
   if(session.playerId>inv.opts.count)throw Error('invalid_invite');
  }else if(kind==='host'&&!session){
   session=await kit.relay.create(opts.count,{options:opts,ownProfile,roomKey:kit.newRoomKey()});
  }else if(kind==='join'&&inv.gameId!==session?.gameId)throw Error('room_already_open');
  if(session?.playerId===1&&session.gameState?.options&&!session.gameState.state){
   const {options,ownProfile,roomKey}=session.gameState,c=relayConfig(options,session.gameId);
   kit.relay.saveGameState({config:c,state:R.initial(c),options,view:2,batch:null,journal:[],ownProfile,roomKey});
   session=kit.relay.getSession();
  }
  if(!session?.gameState)throw Error('invalid_session');
  if(kit.has(location.hash))history.replaceState(null,'',location.pathname+location.search);
  relay=kit.relay;relayRestore(session);$('setup-error').hidden=true;window.scrollTo(0,0);render();
  if(kind==='host'&&session.playerId===1)relayShowInvite();
  else closeModal();
  relaySchedule(0);
 },opts,ownProfile);
}
function relaySchedule(ms=0){
 clearTimeout(relayTimer);
 if(relay&&!relayPaused)relayTimer=setTimeout(relayTick,ms);
}
async function relayTick(){
 if(!relay||relayPaused||relayBusy)return;
 if(document.hidden)return;
 if(animating){relaySchedule(350);return;}
 const client=relay,s=client.getSession();
 if(!s)return;
 let remoteFaces=null;
 relayBusy=true;
 try{
  if(s.pending){
   await relaySendWithSpectator(client);pending=null;relayRollPending=false;render();
  }
  if(relayLeaving){client.clear();relay=null;reset();return;}
  if(boardDicePickup){
   client.queue('SMX1:'+boardDicePickup,{...relaySnapshot(),boardDicePickup:null});
   boardDicePickup=null;relayRollPending=true;
   await relaySendWithSpectator(client);relayRollPending=false;
  }
  const r=await client.poll();relayJoined=r.joined;relayEarly=r.startEarly===true||!!s.watchKey;
  if(r.ready&&r.joined!==config.players.length){
   if(r.players!==r.joined||r.joined<2||r.joined>relayOptions.count||state.step!==0)throw Error('invalid_relay_turn');
   const board=r.joined===2&&['polygon','star'].includes(relayOptions.board)?'ring':relayOptions.board;
   const opts={...relayOptions,count:r.joined,board,...(relayOptions.colors?{colors:relayOptions.colors.slice(0,r.joined)}:{})};
   const next=relayConfig(opts,s.gameId,config.players.map(p=>p.name)), initial=R.initial(next);
   client.saveGameState({...relaySnapshot(),config:next,state:initial});
   config=next;state=initial;
  }
  relayReady=r.ready;
  if(s.playerId===1&&relayReady&&$('dialog').open&&$('online-invite-link'))closeModal();
  for(const m of r.messages){
   if(m.data==='SML1'&&m.from>=2&&m.from<=config.players.length){
    const departures=[...new Set([...relayDepartures,m.from-1])];
    client.accept(m.id,{...relaySnapshot(),departures});
    relayDepartures=departures;continue;
   }
   if(m.data.startsWith('SMP2:')&&m.from>=1&&m.from<=config.players.length){
    const value=await globalThis.SchlagRelay.openProfile(relayRoomKey,s.gameId,m.from,m.data);
    const profiles={...relayProfiles,[m.from-1]:cleanProfile(value)};
    client.accept(m.id,{...relaySnapshot(),profiles});
    relayProfiles=profiles;continue;
   }
   if(/^SMX1:[1-9]\d{0,8}$/.test(m.data)){
    const take=boardDice?.step===Number(m.data.slice(5))&&config.players[m.from-1]?.seat===boardDice.seat&&
     ((m.from===state.turn+1&&boardDice.step===state.step+1)||(state.last?.pass&&boardDice.step===state.step));
    client.accept(m.id,{...relaySnapshot(),boardDice:take?null:boardDice});
    if(take)boardDice=null;
    continue;
   }
   if(m.from!==state.turn+1)throw Error('invalid_relay_turn');
   const located=R.splitDiceSpot(m.data);
   const code=located?.code||m.data;
   if(code.startsWith('SMR1-')){
    const dice=R.readRollPreview(config,state,code);
    if(!dice)throw Error('invalid_relay_turn');
    const marker=located?{...dice,spot:located.spot}:null;
    client.accept(m.id,{...relaySnapshot(),lastDice:dice,boardDice:marker});
    boardDice=marker;relayDice=dice;remoteFaces=dice.values;continue;
   }
   const accepted=R.readTurn(config,state,code);
   if(!accepted)throw Error('invalid_relay_turn');
   const nextJournal=[...journal,...accepted.events];
   const event=accepted.events.findLast(e=>e.roll);
   const dice=event?{step:event.step,seat:event.seat,values:event.roll}:relayDice;
   if(event&&event.step!==relayDice?.step)remoteFaces=dice.values;
   const marker=located&&event?.pass&&event.step===accepted.state.step?{...dice,spot:located.spot}:null;
   client.accept(m.id,{...relaySnapshot(),state:accepted.state,journal:nextJournal,lastDice:dice,boardDice:marker});
   boardDice=marker;
   relayDice=dice;state=accepted.state;journal=nextJournal;diceMask=0;selected=null;
  }
  await client.ackReceived();
  if(relayReady&&!relayProfileSent){
   const sealed=await globalThis.SchlagRelay.sealProfile(relayRoomKey,s.gameId,s.playerId,relayProfile);
   client.queue(sealed,{...relaySnapshot(),profileSent:true});
   relayProfileSent=true;
   await relaySendWithSpectator(client);
  }
  publishSpectator();
  relayNotice='';relayBackoff=0;
 }catch(error){
  if(error.status===404&&relayLeaving){client.clear();relay=null;reset();return;}
  if(error.status===404||error.message==='invalid_relay_turn'){
   relayPaused=true;relayReady=false;
   relayNotice=error.status===404?'Diese Online-Partie ist nicht mehr verfügbar.':'Ein Online-Zug passt nicht zum Spielstand. Die Partie ist angehalten.';
  }else{
   relayNotice=relayLeaving?'Die Abmeldung ist gespeichert und wird erneut gesendet.':'Verbindung unterbrochen. Der Zug bleibt gespeichert und wird erneut versucht.';
   relayBackoff=globalThis.Game4M3Relay.backoff(relayBackoff,error);
  }
 }finally{
  relayBusy=false;
  if(relay===client){
   render();
   if(remoteFaces&&!relayPaused)animateRoll(remoteFaces,render);
   if(!relayPaused)relaySchedule(relayBackoff||(relayReady&&localTurn()&&!pending&&!relayLeaving&&!profilesPending()?globalThis.Game4M3Relay.idlePollMs:globalThis.Game4M3Relay.pollMs));
  }
 }
}
function relayStartEarly(){
 if(!relay||local!==0||relayReady||relayJoined<2||!relayEarly||state?.step!==0)return;
 const room=relay,count=relayJoined,flexible=!!room.getSession()?.watchKey;
 const title=flexible?'Jetzt starten':'Mit {0} Spielern starten';
 const start=btn(t(title,count),async()=>{
  if(relay!==room||relayBusy)return;
  relayBusy=true;start.disabled=true;closeModal();clearTimeout(relayTimer);
  try{await room.startWithJoined(count);}
  catch(e){relayNotice=e.code==='lobby_changed'?'Inzwischen ist jemand beigetreten. Prüfe die Spielerzahl und versuche es noch einmal.':'Die Partie konnte nicht früher gestartet werden.';render();}
  finally{relayBusy=false;relaySchedule(0);}
 },'primary');
 modal(t(title,count),el('p',t('Die übrigen Plätze werden geschlossen. Weitere Personen können danach nicht mehr beitreten.')),
  ...(flexible?[el('p',t('Es spielen alle mit, die zum Start bereits beigetreten sind.'))]:[]),
  ...(count===2&&['polygon','star'].includes(relayOptions.board)?[el('p',t('Zu zweit spielt ihr auf dem Kreisbrett.'))]:[]),start,btn(t('Weiter warten'),closeModal));
}
function relayShowInvite(){
 const s=relay?.getSession();
 if(relayReady){
  if(s?.playerId===1&&s.watchKey&&state?.winner===null)void spectatorLink();
  return;
 }
 if(!s?.joinKey)return;
 const feedback=el('span'),raw=globalThis.SchlagRelay.invite(s,relayOptions,relayRoomKey);
 const inviteQr=globalThis.BrettspielJoinQr.controls(t,(image,label)=>{image.classList.add('qr');void qr(raw,image,false,label);});
 const field=el('input');field.id='online-invite-link';field.value=raw;field.readOnly=true;field.setAttribute('aria-label',t('Online-Einladung'));
 modal(t('Online-Einladung'),...inviteQr,el('p',t('Gib diese Einladung nur den Mitspielern. Die Plätze werden in der Reihenfolge des Beitritts vergeben.')),field,btn(t('Link kopieren'),()=>copy(raw,feedback)),...(s.playerId===1&&s.watchKey?[btn(t('Zuschauen erlauben'),spectatorLink)]:[]),feedback);
}
function relayLeave(){
 const s=relay?.getSession();if(!s)return;
 modal(t('Partie beenden?'),el('p',t(s.playerId===1?'Wenn du die Online-Partie beendest, können die anderen nicht weiterspielen.':'Wenn du die Online-Partie verlässt, kann dein Platz nicht neu vergeben werden.')),
  btn(t('Partie beenden'),async()=>{
   if(relayBusy){relayNotice='Bitte warte, bis die aktuelle Anfrage abgeschlossen ist.';closeModal();render();return;}
   const client=relay;relayBusy=true;clearTimeout(relayTimer);
   try{
    if(s.playerId===1){
     if(state.winner!==null&&!relayDepartures.length){
      if(pending)throw Error('delivery_pending');
      await client.finish();
     }else await client.abort();
    }else{
     if(!relayReady&&!((await client.poll()).ready)){
      relayNotice='Die Runde ist noch nicht voll. Sag der Spielleitung Bescheid, wenn du jetzt gehst.';
      closeModal();render();relaySchedule(4000);
      modal(t('Wartelobby verlassen?'),el('p',t(relayNotice)),btn(t('Trotzdem verlassen'),()=>{client.clear();relay=null;reset();},'primary'),btn(t('Weiter warten'),closeModal));return;
     }
     if(s.pending)await client.sendPending();
     if(!relayLeaving){
      client.queue('SML1',{...relaySnapshot(),leaving:true});
      relayLeaving=true;
     }
     await client.sendPending();
     client.clear();
    }
    relay=null;relayPaused=false;reset();
   }catch(error){
    if(error.status===404){client.clear();relay=null;reset();return;}
    relayNotice=relayLeaving?'Die Abmeldung ist gespeichert und wird erneut gesendet.':error.message==='delivery_pending'||error.code==='delivery_pending'?'Der letzte Zug ist noch nicht bei allen angekommen. Bitte warte.':'Die Verbindung ist gestört. Die Online-Partie wurde nicht beendet.';
    closeModal();render();relaySchedule(3000);
   }finally{relayBusy=false;}
  },'primary'),btn(t('Weiterspielen'),closeModal));
}
function setupRelayEntry(){
 const guest=$('join-relay'),resume=$('resume-relay');
 if(!relayEnabled)return;
 const invitation=location.hash.startsWith(relayInvitePrefix);
 let existing=false;try{existing=!!sessionStorage.getItem(relayStoreKey);}catch{}
 guest.hidden=!invitation;resume.hidden=!existing||invitation;
 guest.onclick=()=>relayEnter('join');resume.onclick=()=>relayEnter('resume');
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&relay)relaySchedule(0);});

const localTurn=()=>local<0||(!active().cpu&&local===state.turn);
const canRelayPlay=()=>!relay||(relayReady&&!relayPaused&&!relayBusy&&!relayBackoff&&!relayRollPending&&!boardDicePickup&&!relayLeaving&&!relayDepartures.length);
const randomId=()=>Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('');
function save(){
 if(relay){
  if(pending&&!relay.getSession().pending)relay.queue(pending,relaySnapshot());
  else relay.saveGameState(relaySnapshot());
  return;
 }
 const snapshot={config,state,local,view,auto,pending,batch};
 try{sessionStorage.setItem(storeKey,JSON.stringify({...snapshot,boardDice,archiveId,archiveWritten:true}));}catch{}
 try{sessionStorage.setItem(logKey,JSON.stringify({id:config.id,local,events:journal}));}catch{}
 if(!saveDb)return;
 const data=structuredClone({version:1,...snapshot,journal});
 const id=archiveId||config.id+'-'+(local<0?'local':local);
 saveDb.write({project:saveAdapter.project,game:saveAdapter.game,id,updated:Date.now(),finished:state.winner!==null&&!pending,revision:state.step,data},{trim:true}).then(()=>{
  archiveNotice=false;$('archive-warning').hidden=true;
 },()=>{
  archiveNotice=true;$('archive-warning').textContent=t('Der Browser konnte diese Partie nicht dauerhaft speichern.');$('archive-warning').hidden=false;
 });
}
async function resumeSaved(id){
 try{
  const entry=await saveDb.read(saveAdapter.project,saveAdapter.game,id);
  const saved=saveAdapter.validate(entry?.data);
  if(!saved)throw Error('Missing save');
  applySaved(entry,saved);
 }catch{
  setupMessage='Dieser Spielstand ist nicht mehr verfügbar.';
  $('setup-error').textContent=t(setupMessage);$('setup-error').hidden=false;
 }
}
function applySaved(entry,saved){
 ({config,state,local,view,auto,pending,batch,journal}=saved.snapshot);
 archiveId=entry.id;camera=viewCameras[view];save();
}
function showSavedGames(){
 let online=false;try{online=relayEnabled&&!!sessionStorage.getItem(relayStoreKey);}catch{}
 saveDb.resumeDialog({adapter:saveAdapter,t,open:modal,stillOpen:()=>$('dialog').open,
  online:online?[{label:t('Online-Partie fortsetzen'),action:()=>relayEnter('resume')}]:[],
  resume:(entry,saved)=>{
   if(state||relay)return false;
   applySaved(entry,saved);closeModal();render();window.scrollTo(0,0);return true;
  }});
}
function restoreJournal(){
 journal=[];
 try{
  const log=JSON.parse(sessionStorage.getItem(logKey));
  if(log?.id!==config.id||log.local!==local||!Array.isArray(log.events))return;
  journal=log.events.filter(e=>e&&Number.isInteger(e.step)&&e.step>0&&e.step<=state.step);
 }catch{}
}
function invitePayload(value){
 const input=String(value).trim();
 const portable=/^SMI:([A-Za-z0-9_-]{1,2500})$/.exec(input);
 if(portable)return portable[1];
 try{
  const url=new URL(input);
  if(url.origin!==new URL(canonical).origin||url.pathname!==new URL(canonical).pathname)return null;
  return /^#sm1=([A-Za-z0-9_-]{1,2500})$/.exec(url.hash)?.[1]||null;
 }catch{return null;}
}
function parseInvite(value){
 try{
  const raw=invitePayload(value);if(!raw)return null;
  const [v,settings,seat,check]=dec(raw);
  if(v!==1||check!==R.checksum([settings,seat])||!Array.isArray(settings)||![4,5,6,7,8,9,10].includes(settings.length)||!Array.isArray(settings[3]))return null;
  let previousHost=0;
  const c={id:settings[0],rule:R.MODES[settings[1]],level:settings[2],
   players:settings[3].map(([pos,name,color,cpu],i)=>{if(!cpu)previousHost=i;return {seat:pos,name,color:'#'+color,cpu:cpu===1,host:previousHost};})};
  if(!OFFLINE){
   const ids=settings[3].map(p=>validFigure(p[4])?p[4]:'');
   if(ids.some(Boolean))c.figures=ids;
  }
  if(settings.length>=5){
   if(![1,2,3,4].includes(settings[4]))return null;
   if(settings[4]>1)c.dice=settings[4];
  }
  if(settings.length>=6){
   if(!Number.isInteger(settings[5])||settings[5]<2||settings[5]>21)return null;
   if(settings[5]!==6)c.sides=settings[5];
  }
  if(settings.length>=7){
   if(![0,1].includes(settings[6])||(settings.length===7&&settings[6]!==1))return null;
   if(settings[6]===1)c.quick=true;
  }
  if(settings.length>=8){
   if(!Number.isInteger(settings[7])||!R.BOARDS[settings[7]])return null;
   if(settings[7])c.board=R.BOARDS[settings[7]];
  }
  if(settings.length>=9){
   if(!Number.isInteger(settings[8])||settings[8]<1||settings[8]>8)return null;
   if(settings[8]!==4)c.pieces=settings[8];
  }
  if(settings.length===10){
   if(!R.validCpuLevels(c.players,settings[9]))return null;
   c.cpuLevels=settings[9];
  }
  const classic=R.boardKind(c)==='classic';
  const minPlayers=['polygon','star'].includes(c.board)?3:2;
  if(!Array.isArray(c.players)||c.players.length<minPlayers||c.players.length>(classic?4:8)||
  typeof c.id!=='string'||!/^[a-z0-9]+$/.test(c.id)||!R.MODES.includes(c.rule)||!Number.isInteger(c.level)||c.level<1||c.level>5||
  !Number.isInteger(seat)||!c.players[seat]||c.players[seat].cpu||c.players.filter(p=>!p.cpu).length<2||c.players[0].cpu)return null;
  let previous=0;
  if(!c.players.every((p,i)=>{
   if(!p||!Number.isInteger(p.seat)||p.seat<0||p.seat>(classic?3:7)||(!classic&&p.seat!==i)||c.players.findIndex(x=>x.seat===p.seat)!==i||
    typeof p.name!=='string'||p.name.length>26||!/^#[0-9a-f]{6}$/i.test(p.color)||typeof p.cpu!=='boolean')return false;
   if(p.cpu)return p.host===previous;
   previous=i;return p.host===i;
  }))return null;
  return {config:c,local:seat};
 }catch{return null;}
}
function inviteLink(seat){
 const settings=[config.id,R.MODES.indexOf(config.rule),config.level,config.players.map(p=>{
  const data=[p.seat,p.name,p.color.slice(1),p.cpu?1:0], id=figureOf(p);
  if(validFigure(id))data.push(id);
  return data;
 })];
 if(config.cpuLevels)settings.push(R.diceCount(config),R.diceSides(config),config.quick?1:0,R.BOARDS.indexOf(R.boardKind(config)),R.pieceCount(config),config.cpuLevels);
 else if(config.board||config.pieces)settings.push(R.diceCount(config),R.diceSides(config),config.quick?1:0,R.BOARDS.indexOf(R.boardKind(config)),R.pieceCount(config));
 else if(config.quick)settings.push(R.diceCount(config),R.diceSides(config),1);
 else if(R.diceSides(config)!==6)settings.push(R.diceCount(config),R.diceSides(config));
 else if(R.diceCount(config)>1)settings.push(config.dice);
 const payload=enc([1,settings,seat,R.checksum([settings,seat])]);
 return OFFLINE?'SMI:'+payload:languageLink(canonical,false)+'#sm1='+payload;
}
async function boot(){
 setupRelayEntry();
 if(relayEnabled&&location.hash.startsWith(relayInvitePrefix)){render();await relayEnter('join');return;}
 const requested=/^#save=([a-z0-9-]{1,96})$/.exec(location.hash);
 if(requested){
  const before=location.hash;
  await resumeSaved(requested[1]);
  if(location.hash===before)history.replaceState(null,'',location.pathname+location.search);
  if(state){render();return;}
 }
 let prev;try{prev=JSON.parse(sessionStorage.getItem(storeKey));}catch{}
 const own=location.hash?parseInvite(canonical+location.hash):null;
 if(prev?.state&&(!own||(prev.config?.id===own.config.id&&prev.local===own.local))){
  ({config,state,local,view,auto,pending,batch}=prev);archiveId=prev.archiveId||null;boardDice=validBoardDice(prev.boardDice);camera=viewCameras[view];restoreJournal();
  if(!prev.archiveWritten||OFFLINE&&!prev.archiveId)save();
 }else if(own){
  generation++;animating=false;visual=rollingFaces=selected=null;diceMask=0;
  pending=batch=archiveId=null;lastError='';config=own.config;local=own.local;state=R.initial(config);journal=[];save();
 }
 else if(location.hash){setupMessage='Diese Einladung ist ungültig. Lass dir den persönlichen Link noch einmal schicken.';$('setup-error').textContent=t(setupMessage);$('setup-error').hidden=false;}
 render();
}
const symbols={male:'<circle cx="10" cy="14" r="5"/><path d="m14 10 6-6m-5 0h5v5"/>',female:'<circle cx="12" cy="9" r="5"/><path d="M12 14v7m-3-3h6"/>',neutral:'<circle cx="12" cy="12" r="6"/><path d="M9 12h6"/>'};
const figureTypeIcon=id=>'<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+symbols[id]+'</svg>';
function openFigurePicker(index,launcher,onPick,onBack){
 const header=el('div',null,'figure-gallery-head'),filters=el('div',null,'figure-filters'),grid=el('div',null,'figure-grid');
 const current=launcher.dataset.figure||'',entries=Object.entries(figures);
 const categories=new Map([['all','Alle Kategorien'],...Object.entries(figureGroups).filter(([id])=>entries.some(([,f])=>f.category===id))]);
 const genders=new Map([['all','Alle Figuren'],...Object.entries(figureGenders)]);
 const set=id=>{if(onBack){onPick(id);onBack();}else{onPick(id);closeModal();launcher.focus({preventScroll:true});}};
 const plain=btn(t('Nur Farbe'),()=>set(''),'figure-clear figure-clear-head');
 plain.setAttribute('aria-pressed',String(!current));
 function field(label,options,data,initial,change,withIcons=false){
  const wrap=el('div',null,'figure-filter-group'), title=el('span',t(label),'figure-filter-label');
  const group=el('div',null,'figure-filter-options'), buttons=new Map();
  title.id='filter-'+data;group.setAttribute('role','group');group.setAttribute('aria-labelledby',title.id);
  let value=initial;
  for(const [id,title] of options){
   const b=btn(t(title),()=>{field.value=withIcons&&value===id?'all':id;change();});
   if(withIcons&&id!=='all')b.insertAdjacentHTML('afterbegin',figureTypeIcon(id));
   b.dataset[data]=id;buttons.set(id,b);group.append(b);
  }
  const field={group,get value(){return value;},set value(id){value=id;for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===value));},focus(){(buttons.get(value)||buttons.values().next().value)?.focus({preventScroll:true});}};
  field.value=initial;wrap.append(title,group);filters.append(wrap);return field;
 }
 const currentCategory=figureData(current)?.category||'team';
 const category=field('Kategorie',categories,'figureCategory',categories.has(currentCategory)?currentCategory:'all',draw);
 const gender=field('Figurentyp',[['all','Alle'],...Object.entries(figureGenders)],'figureGender','all',()=>{if(category.value!=='all'&&!matches().some(([,f])=>f.category===category.value))category.value='all';draw();},true);
 const result=el('small',null,'figure-result');
 result.setAttribute('role','status');
 const description=el('small',t('Neutral: Figuren ohne zugeordnetes Geschlecht, etwa Tiere oder Smileys.'),'figure-neutral-note');
 description.id='figure-neutral-note';gender.group.setAttribute('aria-describedby',description.id);
 const matches=()=>entries.filter(([,f])=>gender.value==='all'||f.gender===gender.value);
 function draw(){
  const rows=matches().filter(([,f])=>category.value==='all'||f.category===category.value);
  const title=[t(categories.get(category.value)),gender.value==='all'?'':t(genders.get(gender.value)),t(rows.length===1?'1 Figur':'{0} Figuren',rows.length)].filter(Boolean);
  result.textContent=title.join(' · ');
  description.hidden=gender.value!=='neutral';
  grid.replaceChildren();
  if(!rows.length){
   grid.append(el('p',t('Keine Figuren für diese Auswahl.'),'figure-empty'),btn(t('In allen Kategorien suchen'),()=>{category.value='all';draw();category.focus({preventScroll:true});},'figure-empty'));
  }
  for(const [id,f] of rows){
   const b=btn('',()=>set(id),'figure-tile'),img=el('img'),label=el('span',figureLabel(id));
   img.alt='';img.width=56;img.height=56;img.loading='lazy';img.decoding='async';img.src=figureSrc(id);
   b.dataset.figureChoice=id;b.setAttribute('aria-pressed',String(current===id));
   b.setAttribute('aria-label',figureLabel(id)+' · '+t(figureGenders[f.gender]));
   b.append(img,label);grid.append(b);
  }
  $('modal').scrollTop=0;
 }
 header.append(filters,result,description);
 if(onBack)header.append(btn(t('Zurück zum Profil'),onBack,'figure-clear'));
 grid.setAttribute('role','group');grid.setAttribute('aria-label',t('Spielfiguren'));
 modal(index===null?t('Lieblingsfigur wählen'):t('Figur für Platz {0}',index+1),header,grid);
 const close=$('dialog').querySelector('.dialog-head form');
 close.before(plain);
 draw();category.focus({preventScroll:true});
}
const setupMode=$('setup-mode');
if(OFFLINE)setupMode.querySelector('[data-online-option]')?.remove();
let localCpuPreference=0;
function setupRows(preserve=true){
 const before=preserve?[...$('names').querySelectorAll('input')].map(n=>n.value):[];
 const count=+$('count').value, prev=Math.min(+$('cpus').value,count-1);
 $('cpus').replaceChildren(...Array.from({length:count},(_,i)=>new Option(String(i),String(i))));
 const onlineMode=setupMode.value==='online';
 $('cpus').value=String(!onlineMode&&preserve?prev:0);
 $('setup-cpu-field').hidden=onlineMode;
 $('names').replaceChildren();$('names').dataset.count=String(count);setupRefresh=[];
 for(let i=0;i<count;i++){
  const human=i<count-(+$('cpus').value);
  const label=el('label',t(human?'Spieler {0}':'Computer {0}',i+1));
  const row=el('span',null,'name-row'), name=el('input'),color=el('input');
  name.className='local-profile-name';name.maxLength=26;name.placeholder=label.textContent;name.value=setupNames[i]??'';
  name.oninput=()=>{setupNames[i]=name.value;};
  let applyFigure=()=>{};
  color.type='color';color.value=before[i*2+1]||colors[$('board-kind').value==='classic'&&count===2&&i===1?2:i];color.setAttribute('aria-label',t('Farbe für Platz {0}',i+1));
  row.append(name,color);label.append(row);
  const card=el('div',null,'name-card');card.append(label);
  if(!human){
   const strength=$('cpu-level-template').content.firstElementChild.cloneNode(true);
   const select=strength.querySelector('select');
   strength.firstChild.textContent=t('Spielstärke')+' ';
   for(const option of select.options)option.textContent=t(option.textContent);
   select.value=String(setupCpuLevels[i]??3);
   select.onchange=()=>{setupCpuLevels[i]=Number(select.value);};
   card.append(strength);
  }
  if(Object.keys(figures).length){
   const preview=el('img',null,'figure-thumb'),caption=el('span'),launcher=btn('',()=>openFigurePicker(i,launcher,chooseFigure),'figure-picker');
   preview.alt='';preview.width=44;preview.height=44;preview.decoding='async';preview.onerror=()=>{preview.hidden=true;};
   launcher.setAttribute('aria-haspopup','dialog');
   applyFigure=id=>{
    if(!validFigure(id))id='';
    launcher.dataset.figure=id;
    caption.textContent=figureLabel(id)||t('Spielfigur wählen');
    launcher.setAttribute('aria-label',t('Spielfigur für Platz {0}',i+1)+(id?': '+figureLabel(id):''));
    name.placeholder=figureName(id)||label.textContent;
    showPortrait(preview,id);
   };
   function chooseFigure(id){setupFigures[i]=id;applyFigure(id);}
   launcher.append(preview,caption);
   applyFigure(setupFigures[i]??'');
   const actions=el('div',null,'figure-seat-actions');actions.append(launcher);
   if(human){
    const scan=btn(t('Profil scannen'),()=>scanModal('profile',true,raw=>{
     const profile=parseProfileQr(raw);if(!profile||state||!card.isConnected)return false;
     showScannedProfile(profile,i,()=>{setupNames[i]=name.value=profile.name;chooseFigure(profile.figure);});
     return true;
    }),'profile-scan');
    scan.setAttribute('aria-label',t('Profil für Platz {0} scannen',i+1));scan.setAttribute('aria-haspopup','dialog');
    actions.append(scan);
   }
   card.append(actions);
  }
  let profileRows=[],appliedProfile='';
  const profileButton=btn(t('Spielprofil wählen'),()=>{
   const title=t('Gespeichertes Profil für Platz {0}',i+1);
   const options=[{id:'',name:t('Platzvorgabe')},...profileRows.map(profile=>({
    id:profile.id,name:profile.id===localPlayers.selfId?t('Mein Profil')+(profile.name?' · '+profile.name:''):profile.name
   }))];
   const list=localPlayers.profileChoiceList(options,appliedProfile,id=>{
    if(id&&!profileRows.some(profile=>profile.id===id)){closeModal();return;}
    if(id!==appliedProfile){
     setupProfileRows.forEach((profile,seat)=>{
      if(seat!==i&&setupProfileChoices[seat]===undefined)setupProfileChoices[seat]=profile.id;
     });
     setupProfileChoices[i]=id;
     setupNames[i]=setupFigures[i]=undefined;
     refreshLocalDefaults();
    }
    closeModal();
   });
   // A button tap, rather than focus on the input, opens the choices without a keyboard.
   profileButton.focus({preventScroll:true});
   const dialog=$('dialog');
   dialog.addEventListener('close',()=>{
    if(profileButton.isConnected&&!profileButton.hidden&&!state)profileButton.focus({preventScroll:true});
   },{once:true});
   modal(title,list);
   (list.querySelector('[aria-current=true]')||list.querySelector('button'))?.focus({preventScroll:true});
  },'local-profile-button');
  profileButton.hidden=true;
  profileButton.setAttribute('aria-haspopup','dialog');
  profileButton.setAttribute('aria-label',t('Gespeichertes Profil für Platz {0}',i+1));
  if(human&&!onlineMode)label.after(profileButton);
  name.hidden=onlineMode;
  $('names').append(card);
  setupRefresh.push((defaults,options,hasProfiles)=>{
   if(setupNames[i]===undefined)name.value=human?defaults.name:'';
   if(setupFigures[i]===undefined)applyFigure(human?defaults.figure:'');
   profileRows=options;appliedProfile=defaults.id;
   profileButton.hidden=onlineMode||!human||!hasProfiles;
  });
 }
 // Rebuilding controls during language/layout changes should not swap out the
 // players shown in the current game. Setup itself is populated on return.
 refreshLocalDefaults();
 $('start-local').textContent=t(({qr:'QR-Partie starten',online:'Online-Partie starten'})[setupMode.value]||'Am selben Gerät spielen');
}
function start(remote=false){
 const count=+$('count').value,cpuCount=+$('cpus').value, humans=count-cpuCount;
 if(remote&&humans<2)return;
 const fields=[...$('names').querySelectorAll('input')];
 const catalogPickers=[...$('names').querySelectorAll('.figure-picker')];
 const numbered=localPlayers.read(),namedLocal=!remote&&!cpuCount;
 const pickName=i=>namedLocal?fields[i*2].value:
  setupNames[i]??(i<humans?localPlayers.defaults(numbered,i,myProfile).name:'');
 const pickFigure=i=>{
  const id=namedLocal?catalogPickers[i]?.dataset.figure:
   setupFigures[i]??(i<humans?localPlayers.defaults(numbered,i,myProfile).figure:'');
  return id&&validFigure(id)?id:'';
 };
 const ids=Array.from({length:count},(_,i)=>pickFigure(i));
 const levels=Array.from({length:count},(_,i)=>i<humans?null:setupCpuLevels[i]??3);
 const kind=$('board-kind').value;
 const seats=kind==='classic'&&count===2?[0,2]:Array.from({length:count},(_,i)=>i);
 config={id:randomId(),rule:document.querySelector('[name=rule]:checked').value,level:levels[humans]??3,
  players:seats.map((seat,i)=>({seat,name:profileName(pickName(i))||profileName(figureName(ids[i]))||((i<humans?'Spieler ':'Computer ')+(i+1)),color:fields[i*2+1].value,cpu:i>=humans,host:i>=humans?humans-1:i}))};
 if(levels.some(level=>level!==null&&level!==config.level))config.cpuLevels=levels;
 if(ids.some(Boolean))config.figures=ids;
 if(kind!=='classic')config.board=kind;
 if(+$('piece-count').value!==4)config.pieces=+$('piece-count').value;
 if(+$('dice-count').value>1)config.dice=+$('dice-count').value;
 if(+$('dice-sides').value!==6)config.sides=+$('dice-sides').value;
 if($('quick-exit').checked)config.quick=true;
 const initial=R.initial(config);
 // Named identities are only for this match; never duplicate them into the
 // numbered fallback, otherwise a later invitation would inherit them.
 if(namedLocal&&setupProfileRows.some(p=>!p.id))localPlayers.remember(seats.map((_,i)=>
  setupProfileRows[i]?.id?localPlayers.clean(numbered[i]):{
   name:fields[i*2].value,
   figure:setupFigures[i]!==undefined||ids[i]?ids[i]??'':undefined
  }),OFFLINE);
 setupNames.length=setupFigures.length=setupProfileChoices.length=0;
 diceMask=0;selected=null;boardDice=null;archiveId=null;state=initial;journal=[];local=remote?0:-1;pending=batch=null;lastError='';save();window.scrollTo(0,0);render();
 if(remote)showInvites();
}
function reset(){
 clearTimeout(timer);generation++;animating=false;visual=selected=rollingFaces=null;diceMask=0;
 config=state=pending=batch=archiveId=null;spectSecret='';spectSent=0;spectLast=null;boardDice=boardDicePickup=null;journal=[];archiveNotice=false;$('archive-warning').hidden=true;local=-1;lastError='';
 try{sessionStorage.removeItem(storeKey);sessionStorage.removeItem(logKey);}catch{}
 if(location.hash){try{history.replaceState(null,'',location.pathname+location.search);}catch{location.hash='';}}
 closeModal();reloadLocalDefaults();render();window.scrollTo(0,0);
}
function randDie(){
 const sides=R.diceSides(config),limit=Math.floor(256/sides)*sides,n=new Uint8Array(1);
 do{crypto.getRandomValues(n);}while(n[0]>=limit);return n[0]%sides+1;
}
function initAudio(){
 if(!sound)return;
 try{const A=window.AudioContext||window.webkitAudioContext;if(A){audio??=new A();if(audio.state==='suspended')audio.resume().catch(()=>{});}}catch{}
}
function tapSound(f=270,delay=0,length=.075){
 if(!sound||volume===0||!audio||audio.state!=='running')return;
 const t=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
 osc.type='triangle';osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*.62,t+length);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*.16),t+.008);
 gain.gain.exponentialRampToValueAtTime(.0001,t+length);
 osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+length+.01);
}
function playRoll(){[.00,.046,.10,.17].forEach((t,i)=>tapSound([365,240,318,206][i],t,.045));}
function drop(a,spot){
 initAudio();act(a,false,spot);
}
function validBoardDice(value){
 return value&&R.diceSpot(value.spot)&&Number.isSafeInteger(value.step)&&Array.isArray(value.values)&&
  value.values.length===R.diceCount(config)&&value.values.every(n=>Number.isInteger(n)&&n>=1&&n<=R.diceSides(config))?value:null;
}
function pickUpBoardDice(){
 if(!boardDice)return;
 if(relay&&config.players[local]?.seat===boardDice.seat&&(state.die||state.last?.pass)&&boardDice.step===state.step){
  boardDicePickup=boardDice.step;relaySchedule(0);
 }
 boardDice=null;
 $('board').querySelector('[data-board-dice]')?.remove();
 $('board').removeAttribute('data-dice-pickup');
 $('board').toggleAttribute('data-roll-ready',canBoardRoll());
 // Do not queue a game action or replace the tapped pawn.
 try{save();}catch{}
}
const multi=()=>R.diceCount(config)>1;
function currentOptions(){
 if(!multi())return R.preferredRelease(state,config,R.moves(state,config));
 const sum=state.die&&diceMask?R.selection(state,diceMask):0;
 return sum?R.preferredRelease(state,config,R.moves(state,config,sum,(diceMask&(diceMask-1))===0)):[];
}
function canChooseMove(){
 return !!state&&!animating&&!pending&&state.winner===null&&canRelayPlay()&&localTurn()&&!active().cpu;
}
const canBoardRoll=()=>canChooseMove()&&!state.die&&!document.hidden&&!$('dialog').open;
function selectPiece(i,source='controls'){
 if(!canChooseMove()||!currentOptions().some(m=>m.i===i))return;
 pickUpBoardDice();selected=i;render();
 if(source==='controls')$('confirm-move')?.focus({preventScroll:true});
 if(source==='keyboard-board')$('board').querySelector('[data-preview]')?.focus({preventScroll:true});
}
function confirmSelection(move){
 if(!canChooseMove()||selected!==move.i||!currentOptions().some(m=>m.i===move.i&&m.to===move.to))return false;
 drop(multi()?{t:'p',i:move.i,mask:diceMask}:{t:'m',i:move.i});
 return true;
}
function animateMove(previous,a,seat,to,complete){
 const from=previous.pieces[seat][a.i],steps=from<0?[0]:Array.from({length:to-from},(_,i)=>from+i+1);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){tapSound(290);complete();return;}
 const id=++generation;animating=true;visual=structuredClone(previous.pieces);render();
 let i=0;
 function step(){
  if(id!==generation)return;
  visual[seat][a.i]=steps[i++];tapSound(i===steps.length?310:225,0,.065);board([]);
  if(i<steps.length)setTimeout(step,125);
  else setTimeout(()=>{if(id===generation){animating=false;visual=null;complete();}},110);
 }
 setTimeout(step,105);
}
function animateRoll(faces,complete){
 playRoll();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){complete();return;}
 const id=++generation;animating=true;
 let step=0;
 function spin(){
  if(id!==generation)return;
  if(step>=6){rollingFaces=null;animating=false;complete();return;}
  rollingFaces=faces.map((v,i)=>step===5?v:1+(v+i*3+step*5)%R.diceSides(config));step++;
  render();setTimeout(spin,step===6?110:52);
 }
 spin();
}
let shakeEnabled=false,shakeListening=false,shakeDetector=null,shakeModule,shakeRequest=0,shakeBusy=false,shakeMessage='';
let shakeNoDataTimer,shakeRollTimer=null,shakeNoData=false,shakeLastMotion=-Infinity;
const supportsMotion=()=>isSecureContext&&'DeviceMotionEvent' in window;
function loadShake(){
 if(globalThis.SchlagShake)return Promise.resolve(globalThis.SchlagShake);
 if(!shakeModule)shakeModule=new Promise((resolve,reject)=>{
  const script=el('script');script.src='shake.js?v=4';
  script.onload=()=>globalThis.SchlagShake?resolve(globalThis.SchlagShake):reject(Error());
  script.onerror=()=>{script.remove();reject(Error());};
  document.head.append(script);
 }).catch(error=>{shakeModule=null;throw error;});
 return shakeModule;
}
function shakeReady(){
 return shakeEnabled&&!!shakeDetector&&!document.hidden&&!$('dialog').open&&canChooseMove()&&!state.die;
}
function eventHasAxes(e){
 return [e.acceleration,e.accelerationIncludingGravity].some(x=>x&&[x.x,x.y,x.z].some(Number.isFinite));
}
function cancelShakeRoll(){
 const wasPending=shakeRollTimer!==null;
 clearTimeout(shakeRollTimer);shakeRollTimer=null;shakeLastMotion=-Infinity;
 if(wasPending)updateShakePanelNote();
}
function waitForShakeToStop(){
 const first=shakeRollTimer===null;
 clearTimeout(shakeRollTimer);
 shakeRollTimer=setTimeout(()=>{
  cancelShakeRoll();
  if(shakeReady()&&!fingers.size)drop(rollAction());
 },220);
 if(first)updateShakePanelNote();
}
function shakeMotion(magnitude,gravity){
 if(shakeRollTimer===null)return;
 const now=performance.now();
 // Ignore single weak bumps while settling; sustained motion or a strong impulse postpones rolling.
 if(magnitude>=(gravity?6:5)||now-shakeLastMotion<=175)waitForShakeToStop();
 shakeLastMotion=now;
}
function motionRoll(e){
 if(!shakeReady())return;
 if(eventHasAxes(e)){
  clearTimeout(shakeNoDataTimer);
  if(shakeNoData){shakeNoData=false;updateShakeHint();}
 }
 if(fingers.size){cancelShakeRoll();shakeDetector.reset();return;}
 if(shakeDetector.sample(e,e.timeStamp))waitForShakeToStop();
}
function updateShakeHint(){
 const note=$('shake-hint');
 note.hidden=!shakeReady();
 note.textContent=shakeNoData?t('Keine Bewegung erkannt. Du kannst mit dem Knopf würfeln.'):t('Zum Würfeln einmal hin und her schütteln oder den Knopf antippen.');
}
function syncMotion(){
 const ready=shakeReady();updateShakeHint();
 if(shakeListening===ready)return;
 shakeListening=ready;
 cancelShakeRoll();
 clearTimeout(shakeNoDataTimer);
 shakeDetector?.reset();
 if(ready){
  window.addEventListener('devicemotion',motionRoll,{passive:true});
  shakeNoDataTimer=setTimeout(()=>{if(shakeReady()){shakeNoData=true;updateShakeHint();}},3500);
 }else{
  window.removeEventListener('devicemotion',motionRoll);
  shakeNoData=false;
 }
}
function shakePanelMessage(){
 return t(shakeMessage)||(!supportsMotion()?t('Dieser Browser stellt keine Bewegungssensoren bereit.'):shakeBusy?t('Bewegungszugriff wird geprüft …'):'');
}
function updateShakePanelNote(){
 const note=$('shake-panel-note');
 const message=shakeRollTimer!==null?t('Erkannt. Jetzt kurz ruhig halten.'):shakePanelMessage();
 if(note.textContent!==message)note.textContent=message;
 note.hidden=!(shakeRollTimer!==null||shakeMessage||shakeBusy);
}
function renderShakeControls(){
 const available=supportsMotion(),checked=shakeEnabled||shakeBusy;
 const settingsToggle=$('shake-settings-toggle'),settingsNote=$('shake-settings-note');
 if(settingsToggle){settingsToggle.checked=checked;settingsToggle.disabled=!available||shakeBusy;}
 const button=$('shake-toggle');
 button.setAttribute('aria-busy',String(shakeBusy));
 button.setAttribute('aria-pressed',String(shakeEnabled));
 $('shake-state').textContent=t(shakeEnabled?'An':'Aus');
 const message=shakePanelMessage();
 updateShakePanelNote();
 if(settingsNote)settingsNote.textContent=message||(shakeEnabled?t('An. Gilt nur in diesem Tab bis zum Neuladen.'):t('Aus. Bewegungssensoren werden nur an deinem Würfelzug genutzt.'));
}
async function setShake(enabled){
 if(shakeBusy)return;
 const request=++shakeRequest;
 shakeMessage='';
 if(!enabled){
  shakeEnabled=false;syncMotion();renderShakeControls();return;
 }
 if(!supportsMotion()){shakeMessage='Dieser Browser stellt keine Bewegungssensoren bereit.';renderShakeControls();return;}
 shakeBusy=true;renderShakeControls();
 try{
  initAudio();
  const D=window.DeviceMotionEvent;
  if(typeof D.requestPermission==='function'){
   const permission=await D.requestPermission();
   if(permission!=='granted'){shakeMessage='Bewegungszugriff nicht erlaubt. Du kannst weiter mit dem Knopf würfeln.';return;}
  }
  const motion=await loadShake();
  if(request!==shakeRequest)return;
  shakeDetector??=motion.create(shakeMotion);shakeEnabled=true;
  syncMotion();
 }catch{
  shakeMessage='Schütteln ist gerade nicht verfügbar. Du kannst weiter mit dem Knopf würfeln.';
 }finally{shakeBusy=false;renderShakeControls();}
}
function rollAction(){return multi()?{t:'w',ds:Array.from({length:config.dice},randDie)}:{t:'r',d:randDie()};}
function face(value){
 const d=el('span',null,'die-face');d.setAttribute('aria-hidden','true');
 if(R.diceSides(config)!==6){d.classList.add('numeric');d.textContent=value||'–';return d;}
 const dots={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}[value]||[];
 for(let i=0;i<9;i++)d.append(el('span',null,dots.includes(i)?'pip active':'pip'));
 return d;
}
function renderDice(playable){
 const isMulti=multi(),d=state.die||state.last?.d;
 const shown=relay&&!state.die?relayDice:null;
 const values=rollingFaces||shown?.values||(isMulti?(state.rolled||Array(config.dice).fill(0)):[d||0]);
 const box=$('dice-visual');box.classList.toggle('rolling',!!rollingFaces);
 const focusIdx=box.contains(document.activeElement)?+(document.activeElement.dataset.die??-1):-1;
 box.replaceChildren(...values.map((v,i)=>{
  const spent=!shown&&isMulti&&state.rolled&&!state.dice?.[i]&&!rollingFaces;
  const interactive=isMulti&&playable&&state.die&&!!state.dice?.[i];
  const canRoll=playable&&!state.die;
  const text=v?t('Würfel {0}: {1}',i+1,v)+(spent?t(', verwendet'):''):t('Noch nicht gewürfelt');
  const w=canRoll?btn('',()=>drop(rollAction()),'die-wrap die-roll')
   :interactive?btn('',()=>{diceMask^=1<<i;selected=null;render();},'die-wrap')
   :el('span',null,'die-wrap');
  if(canRoll)w.dataset.throwDie=i;
  if(interactive){w.dataset.die=i;w.setAttribute('aria-pressed',String(!!(diceMask&(1<<i))));}
  w.setAttribute('aria-label',canRoll?t('Würfeln: Würfel {0}',i+1):text);
  w.title=canRoll?t('Tippen zum Würfeln'):text;w.classList.toggle('spent',!!spent);w.append(face(v));return w;
 }));
 if(focusIdx>=0)box.querySelector('[data-die="'+focusIdx+'"]')?.focus({preventScroll:true});
 const roller=shown&&config.players.find(p=>p.seat===shown.seat);
 $('roll-result').textContent=rollingFaces?t('Würfel rollen …'):roller?t('{0} würfelt: {1}',playerName(roller),values.join(' · ')):values.some(Boolean)?t('Gewürfelt: {0}',values.join(' · ')):t('Noch nicht gewürfelt');
}
function act(a,fromCpu=false,spot=null){
 if(!state||animating||pending||!canRelayPlay()||(fromCpu?!active().cpu:!localTurn()||active().cpu))return;
 if(local>=0&&fromCpu&&active().host!==local)return;
 const previous=state,next=R.apply(config,state,a);if(!next)return;
 const journalLength=journal.length,previousBatch=relay?structuredClone(batch):null,previousDice=relayDice,previousBoardDice=boardDice;
 const rolling=a.t==='r'||a.t==='w';
 const dice=rolling?{step:next.step,seat:next.last.seat,values:a.ds||[a.d]}:null;
 if(relay&&dice)relayDice=dice;
 boardDice=dice&&R.diceSpot(spot)?{...dice,spot}:null;
 const position=relay&&boardDice?'@'+boardDice.spot.join(','):'';
 selected=null;diceMask=0;
 if(local>=0){if(!batch)batch={base:state,actions:[]};batch.actions.push(a);}
 state=next;lastError='';journal.push({...R.historyEntry(config,previous,next),time:Date.now()});
 if(batch&&!state.die&&(state.winner!==null||!active().cpu)){
  pending=R.code(config,batch.base,batch.actions)+position;batch=null;
 }
 try{
  const preview=relay&&rolling&&state.die?R.rollPreview(config,previous,a):null;
  if(preview){relay.queue(preview+position,relaySnapshot());relayRollPending=true;}
  else save();
 }catch{
  state=previous;batch=previousBatch;pending=null;relayDice=previousDice;boardDice=previousBoardDice;journal.length=journalLength;
  relayPaused=true;relayNotice='Der Browser kann diese Online-Partie nicht speichern.';render();return;
 }
 const done=()=>{render();if(relay&&(pending||relayRollPending||!localTurn()||state.winner!==null))relaySchedule(0);};
 if(a.t==='r'||a.t==='w')animateRoll(a.ds||[a.d],done);
 else animateMove(previous,a,next.last.seat,next.last.to,done);
}
function accept(raw){
 if(!state||local<0||localTurn()||pending||state.winner!==null)return false;
 const accepted=R.readTurn(config,state,String(raw));if(!accepted){lastError='Der Code passt nicht zur Partie oder zum aktuellen Zug.';render();return false;}
 boardDice=null;state=accepted.state;journal.push(...accepted.events);diceMask=0;selected=null;lastError='';$('inc').value='';save();render();return true;
}
function markSent(){
 if(!pending||animating)return;
 pending=null;save();render();
 if(auto&&!$('receive').hidden)scanModal('move',autoCamera);else closeModal();
}
// Keep one set of controls: wide online matches use rails; narrow windows use the fixed tray.
const desktopOnlineMedia=matchMedia('(min-width: 930px) and (min-height: 480px)');
const desktopRail=el('aside',null,'online-desktop-rail');
let desktopOnlineLayout=false;
function setOnlineDesktopLayout(on){
 if(on===desktopOnlineLayout)return;
 const game=$('game'),tray=$('dice-tray'),mediaFocus=document.activeElement;
 const heading=game.querySelector('.game-head'),summary=$('summary'),camera=$('camera-tools'),details=game.querySelector('.card.play');
 desktopOnlineLayout=on;
 document.documentElement.toggleAttribute('data-schlag-online-wide',on);
 if(on){
  desktopRail.append(heading,summary,camera,details);game.prepend(desktopRail);game.append(tray);
 }else{
  game.prepend(heading,summary);game.append(camera,details);desktopRail.remove();$('game-bottom').prepend(tray);
 }
 if(mediaFocus?.isConnected&&document.activeElement!==mediaFocus)mediaFocus.focus?.({preventScroll:true});
 reserveBottom();
}
const phoneLayout=BoardPhoneLayout.create($('game'),$('board-wrap'),$('dice-tray'),()=>reserveBottom());
const shortDesktop=matchMedia('(orientation:landscape) and (min-width:600px) and (max-height:680px)');
shortDesktop.addEventListener('change',()=>{if(state)render();});
BoardPhoneLayout.media.addEventListener('change',()=>{if(state)render();});
desktopOnlineMedia.addEventListener('change',()=>{if(state)render();});
function render(){
 cancelPieceHold();clearTimeout(timer);
 if(!pending)lastShownTurnCode=null;
 const playing=!!state;
 const phone=playing&&(BoardPhoneLayout.media.matches||(shortDesktop.matches&&!(relay&&desktopOnlineMedia.matches)));
 if(!phone)phoneLayout(false);
 setOnlineDesktopLayout(playing&&!!relay&&desktopOnlineMedia.matches&&!phone);
 if(phone)phoneLayout(true);
 $('setup').hidden=playing;$('game').hidden=!playing;$('part-actions').hidden=!playing;$('dice-tray').hidden=!playing;
 if(!playing){setupRelayEntry();resetCameras();fingers.clear();iGesture=null;resetBoardRollPress();lastBoardRoll=-Infinity;boardSurface.removeAttribute('data-roll-dragging');syncMotion();return;}
 const p=active(),finished=state.winner!==null,length=R.trackLength(config);
 const turnLabel=finished?t('Gewonnen'):state.turn===local?t('Du bist dran'):t('Am Zug');
 $('roll-turn').style.setProperty('--player',p.color);
 showPortrait($('roll-portrait'),figureOf(p));
 $('roll-turn-label').textContent=turnLabel;
 $('roll-turn-name').textContent=$('roll-turn-name').title=playerName(p);
 $('active-info').setAttribute('aria-label',t('Spielerinfo: {0}',playerName(p)));
 $('summary').replaceChildren(...config.players.map((a,i)=>{
  const s=btn('',()=>showPlayerInfo(i),'score-player'+(i===state.turn?' active':'')),chip=dot(a.color),id=figureOf(a),src=figureSrc(id);
  s.setAttribute('aria-haspopup','dialog');s.setAttribute('aria-label',t('Spielerinfo: {0}',playerName(a,i)));
  if(src){
   const img=el('img');img.alt='';img.src=src;img.decoding='async';
   chip.classList.add('dot-portrait');chip.append(img);s.title=figureLabel(id);
   img.onerror=()=>{img.remove();chip.classList.remove('dot-portrait');};
  }
  s.append(chip,document.createTextNode((i===local?t('Du ·')+' ':'')+playerName(a,i)+': '+state.pieces[a.seat].filter(x=>x>=length).length+'/'+R.pieceCount(config)));
  return s;
 }));
 const early=$('relay-start-early');
 early.hidden=!(relay&&local===0&&!relayReady&&relayEarly&&relayJoined>=2&&state.step===0);
 early.textContent=t(relay?.getSession()?.watchKey?'Jetzt starten':'Mit {0} Spielern starten',relayJoined);early.disabled=relayBusy;
 const watchAvailable=relayReady&&state.winner===null&&local===0&&!!relay?.getSession()?.watchKey;
 $('invites').hidden=!(watchAvailable||(local===0&&state.step===0&&(!relay||!relayReady)));
 $('invites').textContent=t(watchAvailable?'Zuschauen erlauben':'Einladungen');$('again').hidden=!!relay||!finished||!!pending||local>0;
 $('view2').setAttribute('aria-pressed',String(view===2));$('view3').setAttribute('aria-pressed',String(view===3));
 const options=currentOptions(), playable=!animating&&!pending&&canRelayPlay()&&localTurn()&&!p.cpu&&!finished;
 // A single legal piece is a preview, never an action. Dice selection still determines distance.
 if(playable&&options.length===1)selected=options[0].i;
 const preview=playable?options.find(m=>m.i===selected):null;
 renderDice(playable);
 const departure=relayDepartures.at(-1);
 const relayHint=relay&&(relayNotice||(departure!==undefined?t('{0} hat die Partie verlassen.',playerName(config.players[departure],departure)):!relayReady?t('{0} von {1} Spielern verbunden',relayJoined,relayOptions.count):relayRollPending?t('Wurf wird übermittelt …'):pending?t('Online-Zug wird übermittelt …'):!localTurn()&&!finished?t('Warte auf den Online-Zug.'):''));
 const actionHint=relayHint?t(relayHint):animating?(rollingFaces?t('Würfel rollen …'):t('Figur zieht …')):finished||pending?'':!localTurn()?t('Warte auf den Zugcode.'):p.cpu?t('Computer spielt …'):preview?t(state.pieces[p.seat][preview.i]<0?'Figur {0} raussetzen?':'Figur {0}: Bitte Zug bestätigen.',preview.i+1):state.die?(multi()?(!diceMask?t('Wähle einen oder mehrere Würfel.'):options.length?t('Figur wählen'):t('Andere Würfel wählen.')):t('Figur wählen')):'';
 const status=$('status');status.hidden=!actionHint;
 if(status.textContent!==actionHint)status.textContent=actionHint;
 $('reopen-turn-code').hidden=!!relay||!pending||animating;
 const last=state.last&&config.players.find(a=>a.seat===state.last.seat);
 $('detail').textContent=state.last?.pass?t('{0} würfelt {1}: kein Zug möglich.',playerName(last),state.last.ds?.join(' · ')||state.last.d):state.last?.hit?t('{0} schlägt eine Figur.',playerName(last)):state.last?.remainder?t('Die übrigen Würfel passen zu keinem Zug.'):state.tries?t('Versuch {0} von 3.',state.tries+1):t(variants[config.rule])+(config.quick?' · '+t('Mit jeder Augenzahl raus'):'');
 $('roll').disabled=!playable||!!state.die;
 $('roll').hidden=!!preview;
 const confirm=$('confirm-move');
 confirm.hidden=!preview;confirm.onclick=preview?()=>confirmSelection(preview):null;
 const controls=$('moves');
 controls.replaceChildren();
 controls.hidden=!playable||options.length<2;
 if(playable&&options.length>1){
  const choices=el('div',null,'piece-buttons');
  choices.style.setProperty('--piece-columns',Math.min(4,options.length));
  choices.setAttribute('role','group');choices.setAttribute('aria-label',t('Figur wählen'));
  choices.append(...options.map(m=>{
   const b=btn(String(m.i+1),()=>selectPiece(m.i));
   b.setAttribute('aria-label',t('Figur {0}',m.i+1));
   b.title=t('Figur {0}',m.i+1);
   b.setAttribute('aria-pressed',String(m===preview));
   return b;
  }));
  controls.append(choices);
 }

 board(playable?options:[],preview);
 $('exchange').hidden=!!relay||local<0;$('autoqr').checked=auto;$('send').hidden=!pending||animating;
 $('out').textContent=pending||'';$('receive').hidden=local<0||animating||!!pending||localTurn()||finished||(p.cpu&&p.host===local);
 $('message').textContent=t(lastError);
 historyRefresh?.();syncMotion();
 if(p.cpu&&!animating&&!pending&&!finished&&(local<0||p.host===local))timer=setTimeout(()=>{
  const m=state.die?R.cpu(config,state):null;
  if(!state.die)act(rollAction(),true);
  else if(m)act(multi()?{t:'p',i:m.i,mask:m.mask}:{t:'m',i:m.i},true);
 },state.die?420:500);
 maybeShowTurnCode();
}
function dot(color){const d=el('i',null,'dot');d.setAttribute('aria-hidden','true');d.style.setProperty('--player',color);return d;}
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs,target){const a=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);if(target)target.append(a);return a;}
const defaultCamera=()=>({yaw:Math.PI/4,tilt:.60,zoom:1,x:0,y:0});
const viewCameras={2:defaultCamera(),3:defaultCamera()};
let camera=viewCameras[2],lastBoardOptions=[],lastBoardPreview,iGesture,ignoreClickUntil=0;
function resetCameras(){viewCameras[2]=defaultCamera();viewCameras[3]=defaultCamera();camera=viewCameras[view];}
function resetCamera(){camera=viewCameras[view]=defaultCamera();refreshCamera();}
const cameraLabel={
 2:{'rotate-left':['←','Brett nach links schieben'],'camera-up':['↑','Brett nach oben schieben'],'camera-down':['↓','Brett nach unten schieben'],'rotate-right':['→','Brett nach rechts schieben']},
 3:{'rotate-left':['↶','Brett nach links drehen'],'camera-up':['↑','Ansicht höher'],'camera-down':['↓','Ansicht tiefer'],'rotate-right':['↷','Brett nach rechts drehen']}
};
let cameraLabelView;
function showCameraControls(){
 const key=view+':'+globalThis.SchlagI18n.lang;
 if(cameraLabelView===key)return;
 cameraLabelView=key;
 for(const [id,[icon,label]] of Object.entries(cameraLabel[view])){
  const button=$(id);button.textContent=icon;button.title=t(label);button.setAttribute('aria-label',t(label));
 }
}
const fingers=new Map(),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function boardGeometry(){return globalThis.SchlagBoards.geometry(config);}
const flatExtent=new WeakMap();
function boardExtent(shape){
 if(!flatExtent.has(shape)){
  const extent=[Infinity,-Infinity,Infinity,-Infinity];
  function include(points,radius){
   for(const [x,y] of points){
    extent[0]=Math.min(extent[0],x-radius);extent[1]=Math.max(extent[1],x+radius);
    extent[2]=Math.min(extent[2],y-radius);extent[3]=Math.max(extent[3],y+radius);
   }
  }
  if(shape.classic)include([[5,5]],5.49);
  else{
   include(shape.rim,0);
   const pieceRadius=17*shape.tokenScale/50;
   include(shape.track,Math.max(pieceRadius,shape.fieldRadius,shape.targetRadius));
   include(shape.homes.flat(),Math.max(pieceRadius,shape.homeRadius));
   include(shape.lanes.flat(),Math.max(pieceRadius,shape.homeRadius,shape.targetRadius));
   include(shape.marks,.20);
  }
  const bounds=extent.map(x=>(x-5)*50);
  // A few outer home stones stick out past the rim on large radial
  // boards. Give every layout a full fit at 100%, including those stones.
  const scale=Math.min(1,274/Math.max(...bounds.map(Math.abs)));
  flatExtent.set(shape,{bounds,scale});
 }
 return flatExtent.get(shape);
}
function fitAxis(min,max,zoom,current){
 const start=-275-min*zoom,end=275-max*zoom;
 // One symmetric logical viewport per axis. At fit, recenter only as far
 // as necessary for an asymmetric shape, without letting that axis drift.
 return start<=end?{pos:clamp(0,start,end),moves:false}:{pos:clamp(current,end,start),moves:true};
}
let flatCanPan=false;
const boardDicePips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
let boardSpotAt=()=>null;
function drawBoardDice(b,project,scale,three){
 if(!boardDice)return;
 const [x,y]=project(...boardDice.spot.map(n=>n/100));
 const values=rollingFaces||boardDice.values;
 const size=30*clamp(scale,.7,1.35);
 const placement=svg('g',{transform:'translate('+x+' '+y+')','data-board-dice':'', 'pointer-events':'none','aria-hidden':'true'},b);
 values.forEach((v,i)=>{
  const left=(i%2-(Math.min(values.length,2)-1)/2)*(size+3)-size/2;
  const top=(Math.floor(i/2)-(values.length>2?.5:0))*(size+3)-size/2;
  const d=svg('g',{transform:'translate('+left+' '+top+')','data-board-die':v},placement);
  svg('rect',{x:0,y:three?4:2,width:size,height:size,rx:size*.16,fill:'#536780',stroke:'#182c40'},d);
  svg('rect',{x:0,y:0,width:size,height:size,rx:size*.16,fill:'#fff9eb',stroke:'#182c40','stroke-width':1.4,'data-die-hit':''},d);
  if(R.diceSides(config)===6){
   for(const p of boardDicePips[v]||[])svg('circle',{cx:size*(.25+.25*(p%3)),cy:size*(.25+.25*Math.floor(p/3)),r:size*.069,fill:'#152638'},d);
  }else{
   svg('text',{x:size/2,y:size*.69,'text-anchor':'middle','font-size':size*.52,'font-weight':900,fill:'#152638'},d).textContent=v;
  }
 });
}
function board(options,preview){
 const b=$('board'),three=view===3,shape=boardGeometry(),length=R.trackLength(config),gap=R.startGap(config);
 lastBoardOptions=options;lastBoardPreview=preview;
 camera=viewCameras[view];showCameraControls();
 const axes=limitPan(shape);
 flatCanPan=!!(axes?.x.moves||axes?.y.moves);
 $('zoom-level').textContent=Math.round(camera.zoom*100)+' %';
 const shell=$('board-wrap');
 shell.classList.add('camera-active');
 shell.classList.toggle('camera-flat',!three);
 shell.classList.toggle('camera-page-scroll',!three&&!flatCanPan);
 for(const id of ['rotate-left','rotate-right'])$(id).disabled=!!axes&&!axes.x.moves;
 for(const id of ['camera-up','camera-down'])$(id).disabled=!!axes&&!axes.y.moves;
 b.toggleAttribute('data-roll-ready',canBoardRoll()&&!boardDice);
 b.toggleAttribute('data-dice-pickup',!!boardDice);
 b.replaceChildren();b.classList.toggle('view3',three);b.classList.toggle('round-board',!shape.classic);b.setAttribute('viewBox',three?'0 0 550 415':'0 0 550 550');
 const c=Math.cos(camera.yaw),sin=Math.sin(camera.yaw),k=34*camera.zoom;
 const scale2D=three?1:boardExtent(shape).scale;
 const project=(x,y,h=0)=>three
  ?[275+camera.x+((x-5)*c-(y-5)*sin)*k,210+camera.y+((x-5)*sin+(y-5)*c)*k*camera.tilt-h*camera.zoom]
  :[275+camera.x+(x-5)*50*camera.zoom*scale2D,275+camera.y+(y-5)*50*camera.zoom*scale2D-h*camera.zoom];
 boardSpotAt=p=>{
  const q=pointInBoard(p),dx=q.x-camera.x,dy=q.y-camera.y;
  const u=three?dx/k:dx/(50*camera.zoom*scale2D);
  const v=three?dy/(k*camera.tilt):dy/(50*camera.zoom*scale2D);
  return [5+(three?u*c+v*sin:u),5+(three?-u*sin+v*c:v)].map(n=>Math.round(n*100));
 };
 const tile=(x,y,r,attrs={},target=b)=>svg('polygon',{points:[[-r,-r],[r,-r],[r,r],[-r,r]].map(([dx,dy])=>project(x+dx,y+dy).join(',')).join(' '),...attrs},target);
 const ellipse=(x,y,r,attrs={},target=b)=>{
  const points=Array.from({length:18},(_,i)=>{const a=i*Math.PI/9;return project(x+r*Math.cos(a),y+r*Math.sin(a)).join(',');});
  return svg('polygon',{points:points.join(' '),...attrs},target);
 };
 const cell=shape.classic?tile:ellipse;
 if(three&&shape.classic){
  const corners=[project(-.49,-.49),project(10.49,-.49),project(10.49,10.49),project(-.49,10.49)];
  const thickness=13*camera.zoom;
  const sides=corners.map((p,i)=>[p,corners[(i+1)%4],i]).sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1]);
  for(const [p,q,i] of sides)svg('polygon',{points:[p,q,[q[0],q[1]+thickness],[p[0],p[1]+thickness]].map(x=>x.join(',')).join(' '),fill:i%2?'#536c8b':'#344e70'},b);
 }
 if(shape.classic)tile(5,5,5.49,{'data-roll-surface':'',fill:'var(--centre)',stroke:'var(--line)','stroke-width':2});
 else{
  const path=shape.rim.map(([x,y])=>project(x,y));
  if(three)svg('polygon',{points:path.map(([x,y])=>[x,y+13*camera.zoom].join(',')).join(' '),fill:'#415774'},b);
  svg('polygon',{points:path.map(p=>p.join(',')).join(' '),'data-roll-surface':'',fill:'var(--centre)',stroke:'var(--line)','stroke-width':2},b);
 }
 const withColors=config.players;
 if(withColors.some(p=>figureSrc(figureOf(p)))){
  const defs=svg('defs',{},b);
  const clip=svg('clipPath',{id:'pawn-portrait-clip',clipPathUnits:'objectBoundingBox'},defs);
  svg('circle',{cx:.5,cy:.5,r:.48},clip);
 }

 shape.track.forEach(([x,y],i)=>{
  const col=withColors.find(p=>p.seat*gap===i)?.color;
  cell(x,y,shape.fieldRadius,{class:'field','data-roll-surface':'',...(col?{style:'fill:'+col+'60;stroke:'+col}: {})});
  if(i%gap===0&&(shape.classic||col)){
   const t=svg('text',{x:project(x,y)[0],y:project(x,y)[1]+3,'font-size':shape.classic?15:Math.min(11,60/withColors.length),'font-weight':900,'text-anchor':'middle',fill:'var(--fg)','pointer-events':'none'},b);
   t.textContent=shape.classic?'↗':(i/gap+1);
  }
 });
 for(const p of withColors){
  for(const [x,y] of [...shape.homes[p.seat],...shape.lanes[p.seat]])cell(x,y,shape.homeRadius,{style:'fill:'+p.color+'35;stroke:'+p.color,class:'field','data-roll-surface':''});
  if(!shape.classic){
   const [x,y]=project(...shape.marks[p.seat]);
   const t=svg('text',{x,y:y+3,fill:'var(--fg)','font-size':11,'font-weight':800,'text-anchor':'middle','pointer-events':'none'},b);
   t.textContent=p.seat+1;
  }
 }
 let aim;
 if(preview){
  const seat=active().seat;aim=preview.to>=length?shape.lanes[seat][preview.to-length]:shape.track[R.at(seat,preview.to,config)];
  cell(...aim,shape.targetRadius,{fill:'#f8cc4b55','pointer-events':'none'});
 }
 const tokens=[];
 for(const p of withColors)(visual||state.pieces)[p.seat].forEach((v,i)=>{
  const [x,y]=v<0?shape.homes[p.seat][i]:v>=length?shape.lanes[p.seat][v-length]:shape.track[R.at(p.seat,v,config)];
  tokens.push({p,i,x,y,allowed:p.seat===active().seat&&options.some(m=>m.i===i)});
 });
 tokens.sort((a,b)=>project(a.x,a.y)[1]-project(b.x,b.y)[1]);
 for(const {p,i,x,y,allowed} of tokens){
  const marked=allowed&&preview?.i===i;
  const captured=preview?.hit?.[0]===p.seat&&preview?.hit?.[1]===i;
  const [sx,sy]=project(x,y),g=svg('g',{class:'piece'+(allowed?' allowed':'')+(marked?' piece-selected':'')+(captured?' capture-target':''),...(allowed?{tabindex:0,role:'button','data-piece':i,'aria-pressed':String(marked),'aria-label':t('Figur {0} ziehen',i+1)}:captured?{'data-capture-target':'true'}:{'pointer-events':'none'})},b);
  const z=camera.zoom*shape.tokenScale*scale2D;
  if(three)svg('ellipse',{cx:sx,cy:sy,rx:14*z,ry:7*z,fill:'#0004'},g);
  const cy=sy-(three?8*z:0),radius=(three?12:17)*z;
  svg('circle',{cx:sx,cy,r:radius,fill:p.color,class:'token'},g);
  const src=figureSrc(figureOf(p));
  if(src){
   const r=radius*.81;
   const portrait=svg('image',{x:sx-r,y:cy-r,width:r*2,height:r*2,href:src,class:'pawn-portrait','clip-path':'url(#pawn-portrait-clip)'},g);
   const badge=svg('circle',{cx:sx+radius*.53,cy:cy+radius*.53,r:radius*.43,fill:'#142337',class:'pawn-badge'},g);
   const number=svg('text',{x:sx+radius*.53,y:cy+radius*.76,'text-anchor':'middle',style:'font-size:'+radius*.67+'px'},g);
   number.textContent=i+1;
   portrait.addEventListener('error',()=>{
    portrait.remove();badge.remove();
    number.setAttribute('x',sx);
    number.setAttribute('y',cy+radius*.39);
    number.style.fontSize=radius*1.15+'px';
   },{once:true});
  }else{
   const number=svg('text',{x:sx,y:sy+(three?-3*z:7*z),'text-anchor':'middle',...(three||!shape.classic?{style:'font-size:'+((three?14:20)*z)+'px'}:{})},g);
   number.textContent=i+1;
  }
  if(allowed){
   g.onclick=e=>selectPiece(i,e.detail===0?'keyboard-board':'board');
   g.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();selectPiece(i,'keyboard-board');}};
  }else if(captured)g.onclick=()=>confirmSelection(preview);
 }
 if(aim){
  const dest=cell(...aim,shape.targetRadius,{class:'move-target',tabindex:0,role:'button','data-preview':'true','aria-label':t('Zielfeld bestätigen: Figur {0}',preview.i+1)});
  dest.onclick=()=>confirmSelection(preview);
  dest.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();confirmSelection(preview);}};
 }
 drawBoardDice(b,project,camera.zoom*scale2D,three);
}
function refreshCamera(){if(state)board(lastBoardOptions,lastBoardPreview);}
function limitPan(shape){
 if(view===3){
  camera.x=clamp(camera.x,-225,225);camera.y=clamp(camera.y,-185,185);return null;
 }
 const {bounds:[left,right,top,bottom],scale}=boardExtent(shape||boardGeometry()),zoom=camera.zoom*scale;
 const x=fitAxis(left,right,zoom,camera.x),y=fitAxis(top,bottom,zoom,camera.y);
 camera.x=x.pos;camera.y=y.pos;
 return {x,y};
}
function panCamera(x,y){
 const oldX=camera.x,oldY=camera.y;
 camera.x+=x;camera.y+=y;limitPan();
 return oldX!==camera.x||oldY!==camera.y;
}
function zoomCamera(value,anchor,previous=anchor){
 const next=clamp(value,.7,2.25),ratio=next/camera.zoom;
 if(anchor){
  camera.x=anchor.x-(previous.x-camera.x)*ratio;
  camera.y=anchor.y-(previous.y-camera.y)*ratio;
 }
 camera.zoom=next;refreshCamera();
}
function pointInBoard(p){
 const svgEl=$('board'),ctm=svgEl.getScreenCTM();
 if(!ctm)return {x:0,y:0};
 const q=new DOMPoint(p.x,p.y).matrixTransform(ctm.inverse());return {x:q.x-275,y:q.y-(view===3?210:275)};
}
function restartGesture(){
 const pts=[...fingers.values()];
 if(!pts.length){iGesture=null;return;}
 const [a,b]=pts;
 iGesture=b?{kind:'pinch',length:Math.hypot(a.x-b.x,a.y-b.y),centre:pointInBoard({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),moved:true}
   :{kind:'drag',x:a.x,y:a.y,moved:false};
}
const boardSurface=$('board');
let rollPress=null,lastBoardRoll=-Infinity;
const freeRollSurface=node=>!!node?.closest?.('[data-roll-surface]')&&boardSurface.contains(node)&&!node.closest('.piece,[data-preview]');
function resetBoardRollPress(){rollPress=null;}
function boardRollDown(e){
 if(!e.isPrimary||e.button!==0||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||fingers.size||(!boardDice&&(!canBoardRoll()||!freeRollSurface(e.target)))){resetBoardRollPress();return;}
 rollPress={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),state,view,die:!!e.target.closest?.('[data-die-hit]')};
}
function boardRollUp(e){
 const press=rollPress;
 if(press?.id!==e.pointerId)return;
 rollPress=null;
 const now=performance.now(),at=document.elementFromPoint(e.clientX,e.clientY);
 if(iGesture?.moved||fingers.size!==1||now-press.time>380||press.state!==state||press.view!==view||
    Math.hypot(e.clientX-press.x,e.clientY-press.y)>=6)return;
 const canRoll=canBoardRoll()&&freeRollSurface(at);
 if(boardDice){
  if(press.die){ignoreClickUntil=now+350;pickUpBoardDice();}
  else if(!at?.closest?.('.piece.allowed,[data-preview],[data-capture-target]'))pickUpBoardDice();
  return;
 }
 if(!canRoll)return;
 if(now-lastBoardRoll<260)return;
 lastBoardRoll=now;ignoreClickUntil=now+350;
 drop(rollAction(),boardSpotAt({x:e.clientX,y:e.clientY}));
}
document.addEventListener('click',e=>{
 if(boardDice&&!boardSurface.contains(e.target)&&!e.target.closest?.('#camera-tools'))pickUpBoardDice();
});

let heldPiece=null,heldTimer;
function cancelPieceHold(){clearTimeout(heldTimer);heldPiece=null;}
function pieceHoldStart(e){
 if(!e.isPrimary||e.button!==0||e.ctrlKey||e.shiftKey||$('dialog').open||document.hidden){cancelPieceHold();return;}
 const piece=e.target.closest?.('[data-piece]');
 const move=lastBoardPreview;
 if(!piece||!move||piece.dataset.piece!==String(move.i)||!canChooseMove())return;
 const hold={x:e.clientX,y:e.clientY,id:e.pointerId,state,view,mask:diceMask};
 cancelPieceHold();heldPiece=hold;
 heldTimer=setTimeout(()=>{
  if(heldPiece!==hold)return;
  cancelPieceHold();
  if(hold.state!==state||hold.view!==view||hold.mask!==diceMask||$('dialog').open||document.hidden)return;
  if(confirmSelection(move))ignoreClickUntil=performance.now()+450;
 },520);
}
boardSurface.addEventListener('pointerdown',pieceHoldStart);
boardSurface.addEventListener('pointermove',e=>{
 if(heldPiece?.id===e.pointerId&&Math.hypot(e.clientX-heldPiece.x,e.clientY-heldPiece.y)>=6)cancelPieceHold();
});
for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave']){
 window.addEventListener(event,e=>{if(heldPiece?.id===e.pointerId&&(event!=='pointerleave'||e.target===boardSurface))cancelPieceHold();},true);
}
boardSurface.addEventListener('contextmenu',e=>{if(heldPiece||e.target.closest?.('[data-piece]'))e.preventDefault();});
window.addEventListener('blur',cancelPieceHold);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPieceHold();});
boardSurface.addEventListener('pointerdown',e=>{
 if(e.isPrimary&&!fingers.size)ignoreClickUntil=0;
 boardRollDown(e);
 if(e.pointerType==='mouse'&&e.button!==0)return;
 if(shakeDetector){cancelShakeRoll();shakeDetector.reset();}
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size>1){
  resetBoardRollPress();boardSurface.setAttribute('data-roll-dragging','');
  cancelPieceHold();ignoreClickUntil=performance.now()+350;
  for(const id of fingers.keys())try{boardSurface.setPointerCapture(id);}catch{}
 }
 restartGesture();
});
boardSurface.addEventListener('pointermove',e=>{
 if(!fingers.has(e.pointerId)||!iGesture)return;
 const previous=fingers.get(e.pointerId),current={x:e.clientX,y:e.clientY};
 fingers.set(e.pointerId,current);
 const g=iGesture;
 if(g.kind==='pinch'){
  const [a,b]=fingers.values();
  if(!a||!b)return;
  const length=Math.hypot(a.x-b.x,a.y-b.y),centre=pointInBoard({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  if(g.length>2){
   if(view===2)zoomCamera(camera.zoom*(length/g.length),centre,g.centre);
   else{panCamera(centre.x-g.centre.x,centre.y-g.centre.y);zoomCamera(camera.zoom*(length/g.length),centre);}
  }
  g.length=length;g.centre=centre;ignoreClickUntil=performance.now()+350;return;
 }
 if(!g.moved){
  if(Math.hypot(current.x-g.x,current.y-g.y)<6)return;
  g.moved=true;resetBoardRollPress();boardSurface.setAttribute('data-roll-dragging','');
  if(view!==2||flatCanPan)try{boardSurface.setPointerCapture(e.pointerId);}catch{}
 }
 if(view===2&&!flatCanPan){ignoreClickUntil=performance.now()+350;return;}
 if(view===2||e.shiftKey){
  const old=pointInBoard(previous),next=pointInBoard(current);
  if(!panCamera(next.x-old.x,next.y-old.y)){ignoreClickUntil=performance.now()+350;return;}
 }else{
  camera.yaw=(camera.yaw+(current.x-previous.x)*.012)%(2*Math.PI);
  camera.tilt=clamp(camera.tilt+(current.y-previous.y)*.005,.22,.93);
 }
 ignoreClickUntil=performance.now()+350;refreshCamera();
});
for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave']){
 boardSurface.addEventListener(event,e=>{
  if(!fingers.has(e.pointerId)||(event==='pointerleave'&&boardSurface.hasPointerCapture(e.pointerId)))return;
  if(event==='pointerup')boardRollUp(e);
  else if(rollPress?.id===e.pointerId)resetBoardRollPress();
  if(iGesture?.moved)ignoreClickUntil=performance.now()+350;
  fingers.delete(e.pointerId);if(!fingers.size)boardSurface.removeAttribute('data-roll-dragging');restartGesture();
 });
}
// The pointer can end or be cancelled off the board, e.g. after a browser gesture.
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
 if(fingers.delete(e.pointerId)){resetBoardRollPress();if(!fingers.size)boardSurface.removeAttribute('data-roll-dragging');if(iGesture?.moved)ignoreClickUntil=performance.now()+350;restartGesture();}
});
window.addEventListener('blur',()=>{resetBoardRollPress();boardSurface.removeAttribute('data-roll-dragging');fingers.clear();iGesture=null;cancelShakeRoll();shakeDetector?.reset();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetBoardRollPress();boardSurface.removeAttribute('data-roll-dragging');fingers.clear();iGesture=null;}});
boardSurface.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<ignoreClickUntil){e.stopImmediatePropagation();e.preventDefault();}},true);
function repeatingButton(id,go){
 const b=$(id);let delay,interval,repeated=false;
 const stop=()=>{clearTimeout(delay);clearInterval(interval);};
 b.addEventListener('pointerdown',e=>{
  if(e.button!==0||b.disabled)return;stop();repeated=false;
  try{b.setPointerCapture(e.pointerId);}catch{}
  delay=setTimeout(()=>{repeated=true;go();interval=setInterval(go,95);},370);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(name,stop);
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 b.addEventListener('click',e=>{if(!repeated||e.detail===0)go();repeated=false;});
}
repeatingButton('zoom-in',()=>zoomCamera(camera.zoom*1.12));
repeatingButton('zoom-out',()=>zoomCamera(camera.zoom/1.12));
function cameraDirection(x,y){
 if(view===2){if(!panCamera(x*23,y*23))return;}
 else{
  camera.yaw+=x*Math.PI/12;
  camera.tilt=clamp(camera.tilt-y*.08,.22,.93);
 }
 refreshCamera();
}
repeatingButton('rotate-left',()=>cameraDirection(-1,0));
repeatingButton('rotate-right',()=>cameraDirection(1,0));
repeatingButton('camera-up',()=>cameraDirection(0,-1));
repeatingButton('camera-down',()=>cameraDirection(0,1));
$('camera-home').onclick=resetCamera;
$('zoom-level').onclick=()=>zoomCamera(1);
function modal(title,...nodes){
 historyRefresh=null;cancelPieceHold();stopScan();$('dialog').querySelector('.figure-clear-head')?.remove();$('modal-title').textContent=title;$('modal').replaceChildren(...nodes);if(!$('dialog').open)$('dialog').showModal();syncMotion();
}
const rollText=e=>t('Gewürfelt: {0}',e.roll.join(' · '))+(e.pass?' · '+t('Kein Zug möglich.'):'');
function moveText(e){
 const length=R.trackLength(config);
 const place=p=>p<0?t('Im Haus'):p===0?t('Startfeld'):p>=length?t('Zielplatz {0}',p-length+1):t('Feld {0}',R.at(e.seat,p,config)+1);
 let msg=t('Figur {0}: {1} → {2}',e.i+1,place(e.from),place(e.to));
 if(e.hit){
  const other=config.players.find(p=>p.seat===e.hit[0]);
  if(other)msg+=' · '+t('Schlägt {0}, Figur {1}',playerName(other),e.hit[1]+1);
 }
 if(e.winner)msg+=' · '+t('Gewonnen');
 return msg;
}
function historyEntryView(e,whole){
 const p=config.players.find(p=>p.seat===e.seat);
 const item=el('li',null,'history-entry');item.dataset.step=e.step;
 const heading=el('div',null,'history-entry-head');
 const name=el('strong',whole&&p?playerName(p):t('Aktion {0}',e.step));
 if(whole&&p)name.prepend(dot(p.color));
 const when=e.time?new Date(e.time):null;
 const meta=el('small',(whole?t('Aktion {0}',e.step):'')+(when&&whole?' · ':'')+(when?when.toLocaleTimeString(figureLocale(),{hour:'2-digit',minute:'2-digit',second:'2-digit'}):''));
 heading.append(name,meta);item.append(heading,el('div',e.roll?rollText(e):moveText(e)));
 return item;
}
function showHistory(index=null){
 if(!state)return;
 const p=index===null?null:config.players[index],panel=el('div',null,'history-panel'),list=el('ol',null,'history-list');
 const caveat=el('p',null,'history-note'),empty=el('p',null,'history-note'),stats=el('dl',null,'player-stats');
 let limit=40,stamp='';
 const more=btn(t('Ältere Einträge anzeigen'),()=>{limit+=40;update(true);});
 if(p){
  const portrait=el('img',null,'history-portrait'),id=figureOf(p),who=el('div',null,'history-player');
  portrait.width=104;portrait.height=104;portrait.alt=figureLabel(id)||'';
  portrait.onerror=()=>{portrait.hidden=true;};
  showPortrait(portrait,id);
  const title=el('strong',playerName(p,index));title.prepend(dot(p.color));
  who.append(portrait,title,el('small',figureLabel(id)||t('Nur Farbe')));panel.append(who,stats,el('h3',t('Würfelverlauf')));
 }else panel.append(el('p',t('Die neuesten Aktionen stehen oben. Uhrzeiten gibt es für Aktionen, die dieses Gerät ausgeführt hat.'),'history-note'));
 panel.append(caveat,empty,list,more);
 function update(force=false){
  if(!state)return;
  const key=state.step+':'+journal.length;
  if(!force&&key===stamp)return;
  stamp=key;
  const scroll=$('modal').scrollTop,partial=journal.length<state.step;
  caveat.hidden=!partial;caveat.textContent=t('Frühere Aktionen dieser Partie wurden noch nicht aufgezeichnet.');
  const events=p?journal.filter(e=>e.seat===p.seat&&e.roll):journal;
  if(p){
   const positions=state.pieces[p.seat],length=R.trackLength(config);
   stats.replaceChildren(...[
    ['Im Haus',positions.filter(x=>x<0).length],
    ['Auf dem Brett',positions.filter(x=>x>=0&&x<length).length],
    ['Im Ziel',positions.filter(x=>x>=length).length],
    [partial?'Erfasste Würfe':'Würfe',events.length]
   ].map(([label,count])=>{
    const row=el('div');row.append(el('dt',t(label)),el('dd',String(count)));return row;
   }));
  }
  empty.hidden=!!events.length;empty.textContent=t(p?'Noch keine Würfe erfasst.':'Noch keine Aktionen erfasst.');
  list.replaceChildren(...events.slice(-limit).reverse().map(e=>historyEntryView(e,!p)));
  const focused=document.activeElement===more;
  more.hidden=events.length<=limit;
  if(focused&&more.hidden&&list.lastElementChild){list.lastElementChild.tabIndex=-1;list.lastElementChild.focus({preventScroll:true});}
  $('modal').scrollTop=scroll;
 }
 modal(t(p?'Spielerinfo':'Partieverlauf'),panel);
 $('modal').scrollTop=0;update();historyRefresh=update;
}
const showPlayerInfo=index=>showHistory(index);
function closeModal(){historyRefresh=null;stopScan();if($('dialog').open)$('dialog').close();}
function stopScan(){scanNonce++;cancelAnimationFrame(frame);if(stream){for(const track of stream.getTracks())track.stop();stream=null;}}
$('dialog').addEventListener('close',()=>{
 if($('dialog').open)return;
 const wasTurnCode=!!$('modal').querySelector('.turn-code-panel');
 historyRefresh=null;stopScan();syncMotion();maybeShowTurnCode();
 if(wasTurnCode&&!$('dialog').open&&!$('reopen-turn-code').hidden)$('reopen-turn-code').focus({preventScroll:true});
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopScan();syncMotion();});
let qrWriterPromise;
function qrWriter(){
 if(globalThis.VierQr)return Promise.resolve(globalThis.VierQr);
 if(!qrWriterPromise)qrWriterPromise=new Promise((resolve,reject)=>{
  const script=el('script');script.src='shared/qr-code.js';
  script.onload=()=>globalThis.VierQr?resolve(globalThis.VierQr):reject(Error());
  script.onerror=()=>{script.remove();reject(Error());};
  document.head.append(script);
 }).catch(error=>{qrWriterPromise=null;throw error;});
 return qrWriterPromise;
}
async function qr(raw,target,isProfile=false,label=t('QR-Code')){
 target.dataset.loading='true';
 target.replaceChildren(el('p',t('QR-Code wird vorbereitet …')));
 let writer;
 try{writer=await qrWriter();}catch{
  target.replaceChildren(el('p',t(isProfile?'Der Profil-QR-Code konnte nicht geladen werden. Versuche es noch einmal.':'QR-Code konnte nicht geladen werden. Kopiere stattdessen den Link oder Zugcode.')));
  delete target.dataset.loading;
  return;
 }
 try{
 const matrix=writer.matrix(raw),n=matrix.length,space=n+8;
 target.replaceChildren();
 target.style.width=String(space*Math.max(1,Math.floor(Math.min(288,innerWidth-74)/space)))+'px';
 const box=svg('svg',{viewBox:'0 0 '+space+' '+space,role:'img','aria-label':label,'shape-rendering':'crispEdges'},target);
 svg('rect',{width:space,height:space,fill:'#fff'},box);
 const commands=[];matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v)commands.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');}));
 svg('path',{d:commands.join(''),fill:'#000'},box);
 return matrix;
 }catch{target.replaceChildren(el('p',t('Dieser Code ist zu lang für QR. Kopiere stattdessen den Link oder Zugcode.')));}
 finally{delete target.dataset.loading;}
}
async function copy(raw,target){
 try{await navigator.clipboard.writeText(raw);target.textContent=t('Kopiert');}
 catch{const a=el('textarea');a.value=raw;a.readOnly=true;target.replaceWith(a);a.select();}
}
function showInvites(){
 const rows=config.players.map((p,i)=>{if(i===local||p.cpu)return null;
  const wrap=el('div',null,'invite'),box=el('div',null,'qr'), actions=el('div',null,'actions'), feedback=el('span'),link=inviteLink(i);
  box.hidden=true;
  const a=el('a',t('Link öffnen'),'action');a.href=link;
  actions.append(btn(t(OFFLINE?'Code kopieren':'Link kopieren'),()=>copy(link,feedback)),btn(t('QR anzeigen'),()=>{box.hidden=!box.hidden;if(!box.hidden&&!box.dataset.loading&&!box.querySelector('svg'))qr(link,box);}),...(!OFFLINE?[a]:[]),feedback);
  wrap.append(el('strong',playerName(p,i)+' · '+t('Platz {0}',i+1)),actions,box);
  if(OFFLINE){
   const code=el('textarea');code.readOnly=true;code.rows=2;code.value=link;code.setAttribute('aria-label',t('Einladungscode'));wrap.append(code);
   box.hidden=false;qr(link,box);
  }
  return wrap;
 }).filter(Boolean);
 modal(t('Persönliche Einladungen'),el('p',t(OFFLINE?'Öffne dieses Spiel auf dem anderen Gerät und wähle „QR-Einladung scannen“. Der Code enthält die Partie, keinen Internet-Link.':'Jede Person bekommt ihren eigenen Link oder QR-Code. Alle starten mit denselben Regeln.')),...rows);
}
function maybeShowTurnCode(){
 if(!relay&&pending&&!animating&&pending!==lastShownTurnCode&&!$('dialog').open)showCode(auto);
}
function showCode(preferQr=auto){
 if(!pending||animating)return;
 const raw=pending;
 lastShownTurnCode=raw;
 const panel=el('div',null,'turn-code-panel'),code=el('output',raw,'turn-code-value'),box=el('div',null,'qr'),info=el('p'),result=el('span',null,'turn-code-feedback');
 const actions=el('div',null,'actions'),finish=btn('',()=>{if(pending===raw)markSent();},'primary');
 const toggle=btn('',()=>setQr(box.hidden));
 result.setAttribute('role','status');
 function setQr(show){
  box.hidden=!show;code.hidden=show;
  toggle.textContent=t(show?'Textcode anzeigen':'QR anzeigen');
  finish.textContent=t(show?'✓ Alle haben gescannt':'✓ Weitergegeben');
  info.textContent=t(show?'Zeig diesen QR-Code allen Mitspielern.':'Schick deinen Zugcode an alle Mitspieler.');
  if(show&&!box.dataset.loading&&!box.querySelector('svg'))qr('SMZ:'+raw,box);
 }
 actions.append(btn(t('Code kopieren'),()=>copy(raw,result)),toggle,finish);
 panel.append(info,code,box,actions,result);
 setQr(preferQr);
 modal(t('Dein Zugcode ist bereit.'),panel);
 $('modal').scrollTop=0;
 $('dialog').querySelector('.dialog-head button')?.focus({preventScroll:true});
}
function acceptQr(txt,kind){
 if(kind==='invite'){
  if(relayEnabled){
   try{
    const url=new URL(txt.trim()),here=new URL(location.href),live=new URL(canonical);
    if([here,live].some(u=>u.origin===url.origin&&u.pathname===url.pathname)&&/^#schlag-online=[A-Za-z0-9_-]{1,1800}$/.test(url.hash)){
     const transition=el('p',t('Online-Einladung wird gelesen …'));
     transition.setAttribute('role','status');
     modal(t('Online-Einladung'),transition);
     relayEnter('join',url.hash,transition);return true;
    }
   }catch{}
  }
  const inv=parseInvite(txt);if(!inv)return false;
  ({config,local}=inv);archiveId=null;state=R.initial(config);journal=[];pending=batch=null;lastError='';
  try{const here=new URL(location.href);here.hash='sm1='+invitePayload(txt);history.replaceState(null,'',here.href);}catch{}
  save();closeModal();render();return true;
 }
 if(!txt.startsWith('SMZ:')||!accept(txt.slice(4)))return false;
 if(auto&&!$('receive').hidden)return 'continue';
 closeModal();return true;
}
function reader(){
 if(globalThis.jsQR)return Promise.resolve(globalThis.jsQR);
 if(!qrPromise)qrPromise=new Promise((res,rej)=>{
  const s=el('script');s.src='shared/qr-reader.js';s.onload=()=>res(globalThis.jsQR);s.onerror=()=>{qrPromise=null;rej(new Error('QR-Scanner nicht geladen'));};document.head.append(s);
 });
 return qrPromise;
}
let autoCamera=false;
function scanModal(kind,startCamera=true,handle=raw=>acceptQr(raw,kind)){
 const video=el('video',null,'preview'),info=el('p'),imageInput=el('input');
 video.hidden=true;video.playsInline=true;video.muted=true;
 imageInput.type='file';imageInput.accept='image/*';imageInput.setAttribute('aria-label',t('Bild mit QR-Code auswählen'));
 info.setAttribute('role','status');
 const canvas=el('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const detector=async()=>{if('BarcodeDetector' in globalThis){try{return new BarcodeDetector({formats:['qr_code']});}catch{}}
  await reader();return null;};
 async function from(img,det){
  if(det){try{const results=await det.detect(img);if(results.length)return results[0].rawValue;return null;}catch{await reader();}}
  const w=img.videoWidth||img.naturalWidth,h=img.videoHeight||img.naturalHeight;if(!w||!h)return null;
  const f=Math.min(1,1000/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*f));canvas.height=Math.max(1,Math.round(h*f));ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const d=ctx.getImageData(0,0,canvas.width,canvas.height);
  return globalThis.jsQR(d.data,d.width,d.height)?.data;
 }
 async function camera(){
  stopScan();const nonce=scanNonce;info.textContent=t('Kamera wird geöffnet …');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error();
   const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(nonce!==scanNonce){cam.getTracks().forEach(t=>t.stop());return;}
   if(kind!=='profile')autoCamera=true;
   stream=cam;video.srcObject=cam;video.hidden=false;await video.play();const det=await detector();
   info.textContent=t('Halte den QR-Code vor die Kamera.');
   let last=0;
   async function tick(t){
    if(nonce!==scanNonce)return;
    if(t-last>160&&video.readyState>=2){
     last=t;try{const raw=await from(video,det);if(nonce!==scanNonce)return;
      if(raw){const result=handle(raw);if(result===true)return;if(result==='continue')info.textContent=t('Zug übernommen. Warte auf den nächsten QR-Code.');else info.textContent=t('Dieser QR-Code passt hier nicht.');}
     }catch{if(nonce!==scanNonce)return;info.textContent=t('Der Code konnte nicht gelesen werden.');}
    }
    frame=requestAnimationFrame(tick);
   }
   if(nonce===scanNonce)frame=requestAnimationFrame(tick);
  }catch{if(nonce===scanNonce){stopScan();video.hidden=true;info.textContent=t(kind==='profile'?'Kamera nicht verfügbar. Wähle stattdessen ein Bild mit dem Profil-QR-Code.':'Kamera nicht verfügbar. Du kannst ein Bild mit QR-Code auswählen oder den Link bzw. Zugcode nutzen.');}}
 }
 imageInput.onchange=async()=>{
  const f=imageInput.files[0];if(!f)return;
  if(kind!=='profile')autoCamera=false;
  stopScan();video.hidden=true;const nonce=scanNonce,src=URL.createObjectURL(f);
  try{const img=new Image();img.src=src;await img.decode();const raw=await from(img,await detector());if(nonce===scanNonce&&(!raw||!handle(raw)))info.textContent=t('Kein passender QR-Code im Bild gefunden.');}
  catch{if(nonce===scanNonce)info.textContent=t('Das Bild konnte nicht gelesen werden.');}
  finally{URL.revokeObjectURL(src);imageInput.value='';}
 };
 const controls=[video,btn(t('Kamera verwenden'),camera),imageInput];
 if(kind==='invite'){
  const form=el('form',null,'actions'),input=el('textarea'),submit=el('button',t('Übernehmen'),'primary');
  input.rows=2;input.autocomplete='off';input.setAttribute('aria-label',t('Einladungscode oder Link'));
  form.append(input,submit);form.onsubmit=e=>{e.preventDefault();if(!handle(input.value.trim()))info.textContent=t('Diese Einladung ist ungültig.');};
  controls.push(form);
 }
 modal(t(({invite:'QR-Einladung scannen',move:'Zugcode scannen',profile:'Profil-QR-Code scannen'})[kind]),el('p',t('Die Kamera und das Bild bleiben auf deinem Gerät.')),...controls,info);
 if(startCamera&&navigator.mediaDevices?.getUserMedia)camera();
}
const helpPromises=new Map();
function showHelp(){
 const body=el('div');body.append(el('p',t('Hilfe wird geladen …')));modal(t('Hilfe'),body);
 const lang=globalThis.SchlagI18n.lang, suffix=lang==='en'?'-en':'';
 const embedded=$('embedded-help'+suffix);
 if(!helpPromises.has(lang))helpPromises.set(lang,embedded?Promise.resolve().then(()=>JSON.parse(embedded.textContent)):fetch('docs/help/topics'+suffix+'.json').then(r=>{if(!r.ok)throw Error();return r.json();}));
 helpPromises.get(lang).then(h=>body.replaceChildren(el('h3',h.title),...h.topics.flatMap(topic=>[el('h4',topic.title),el('p',topic.text)]))).catch(()=>{
  helpPromises.delete(lang);body.replaceChildren(el('p',t('Die Hilfe konnte nicht geladen werden. Würfle zum Start und bringe alle eigenen Figuren ins Ziel.')));
 });
}
function theme(value){
 if(value==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=value;
 try{localStorage.setItem(themeKey,value);}catch{}
}
function profilePreview(profile){
 const result=el('div',null,'profile-preview'),portrait=el('img',null,'figure-thumb'),details=el('div');
 portrait.alt='';portrait.width=44;portrait.height=44;portrait.onerror=()=>{portrait.hidden=true;};
 showPortrait(portrait,profile.figure);
 details.append(el('strong',profile.name||figureName(profile.figure)),el('small',figureLabel(profile.figure)||t('Nur Farbe')));
 result.append(portrait,details);return result;
}
function showScannedProfile(profile,index,apply){
 const use=btn(t('Profil übernehmen'),()=>{apply();closeModal();},'primary');
 modal(t('Profil für Platz {0}',index+1),profilePreview(profile),
  el('p',t('Name und Figur werden für diesen Platz übernommen. Die Farbe bleibt gleich.')),use);
 $('modal').scrollTop=0;use.focus({preventScroll:true});
}
function showProfileQr(profile){
 const box=el('div',null,'qr');
 modal(t('Mein Profil-QR-Code'),profilePreview(profile),
  el('p',t('Der Spielleiter scannt diesen Code beim gewünschten Platz. Im Code stehen nur dein Spielname und deine Figur.')),
  box,btn(t('Zurück zum Profil'),()=>showProfileEditor()));
 $('modal').scrollTop=0;
 $('dialog').querySelector('.dialog-head button')?.focus({preventScroll:true});
 qr(profileQrCode(profile),box,true);
}
function showProfileEditor(draft={...myProfile}){
 const form=el('form',null,'profile-editor'),field=el('label',t('Dein Spielername')),name=el('input'),status=el('p',null,'profile-status'),actions=el('div',null,'actions');
 status.setAttribute('role','status');name.maxLength=26;name.value=draft.name;name.placeholder=figureName(draft.figure)||t('Spieler {0}',1);
 field.append(name);form.append(field);
 if(Object.keys(figures).length){
  const figure=btn('',()=>openFigurePicker(null,figure,id=>{draft.figure=id;},()=>showProfileEditor(draft)),'figure-picker');
  const portrait=el('img',null,'figure-thumb');
  portrait.alt='';portrait.width=44;portrait.height=44;portrait.onerror=()=>{portrait.hidden=true;};
  showPortrait(portrait,draft.figure);
  figure.dataset.figure=draft.figure;
  figure.append(portrait,el('span',figureLabel(draft.figure)||t('Lieblingsfigur wählen')));
  figure.setAttribute('aria-label',t('Lieblingsfigur wählen')+(draft.figure?': '+figureLabel(draft.figure):''));
  form.append(figure);
 }
 const saveProfile=btn(t('Profil speichern'),null,'primary');saveProfile.type='submit';
 const shareProfile=btn(t('Profil-QR anzeigen'),()=>showProfileQr(myProfile));
 const update=()=>{
  const edited=cleanProfile(draft);
  shareProfile.disabled=!(myProfile.name||myProfile.figure)||edited.name!==myProfile.name||edited.figure!==myProfile.figure;
 };
 name.oninput=()=>{draft.name=name.value;status.textContent='';update();};
 actions.append(saveProfile,...(!OFFLINE?[shareProfile]:[]),btn(t(PROFILE_PAGE?'Schließen':'Zurück zu Einstellungen'),()=>{
  if(PROFILE_PAGE){closeModal();$('open-profile-page').focus();return;}
  showSettings();$('modal').querySelector('.profile-settings')?.focus({preventScroll:true});
 }));
 form.append(actions,status);
 form.onsubmit=e=>{
  e.preventDefault();
  const next=cleanProfile(draft);
  try{
   localStorage.setItem(profileKey,JSON.stringify(next));
  }catch{status.textContent=t('Das Profil konnte in diesem Browser nicht gespeichert werden.');return;}
  adoptProfile(next);draft.name=name.value=next.name;
  status.textContent=t('Profil gespeichert.');update();
 };
 modal(t('Mein Spielerprofil'),el('p',t(OFFLINE?'Dein Profil bleibt in diesem Browser. Es füllt den ersten Platz vor, lässt sich dort aber für jede Partie ändern.':'Ein Profil für 4M3-Spiele in diesem Browser. Dein Name ist ein Vorschlag für Platz 1; deine Lieblingsfigur erscheint in Spielen, die Figurenbilder unterstützen.')),form);
 $('modal').scrollTop=0;name.focus({preventScroll:true});update();
}
function showSettings(){
 const s=el('select');s.setAttribute('aria-label',t('Darstellung'));
 s.append(new Option(t('System'),'system'),new Option(t('Hell'),'light'),new Option(t('Dunkel'),'dark'));s.value=document.documentElement.dataset.theme||'system';s.onchange=()=>theme(s.value);
 const soundLabel=el('label',t('Spielton')+' '),on=el('input');on.type='checkbox';on.checked=sound;soundLabel.append(on);
 const volLabel=el('label',t('Lautstärke')+' '),slider=el('input');slider.type='range';slider.min='0';slider.max='100';slider.value=String(Math.round(volume*100));volLabel.append(slider);
 const remember=()=>{try{localStorage.setItem('4m3-schlag-sound',JSON.stringify({sound,volume}));}catch{}};
 on.onchange=()=>{sound=on.checked;remember();if(sound){initAudio();}};
 slider.oninput=()=>{volume=+slider.value/100;remember();};
 const shakeLabel=el('label',t('Zum Würfeln schütteln')+' '),toggle=el('input');toggle.type='checkbox';toggle.id='shake-settings-toggle';
 const hint=el('small');hint.id='shake-settings-note';hint.setAttribute('role','status');toggle.setAttribute('aria-describedby',hint.id);
 shakeLabel.append(toggle);toggle.onchange=()=>setShake(toggle.checked);
 const profile=btn(t('Mein Spielerprofil'),()=>showProfileEditor(),'profile-settings');
 profile.setAttribute('aria-haspopup','dialog');
 const storage=el('a',t('Speicherverwaltung der Brettspiele'),'action');
 const presets=el('a',t('Vorgaben für lokale Spieler'),'action');
 if(!OFFLINE){storage.href=languageLink('./?settings=storage');presets.href=localPlayers.settingsLink(globalThis.SchlagI18n.lang);presets.target='_blank';presets.rel='noopener';}
 modal(t('Einstellungen'),profile,...(OFFLINE?[]:[presets,storage]),el('hr'),el('p',t('Darstellung')),s,el('hr'),soundLabel,el('br'),volLabel,el('hr'),shakeLabel,hint);
 renderShakeControls();
}
$('settings').onclick=showSettings;
function showGameShare(returning=false){
 const url=languageLink(canonical),target=el('span'),actions=el('div',null,'actions');
 target.setAttribute('role','status');
 const showQr=btn(t('QR-Code anzeigen'),()=>showGameQr(url));
 actions.append(btn(t('Link kopieren'),()=>copy(url,target)),showQr);
 if(navigator.share)actions.append(btn(t('Teilen …'),()=>navigator.share({title:t('Schlag mich nicht'),url}).catch(()=>{})));
 modal(t('Spiel teilen'),el('p',t('Dieser Link führt zum Spiel. Für eine gemeinsame Partie verwende die persönlichen Einladungen.')),actions,target);
 $('modal').scrollTop=0;
 if(returning)showQr.focus({preventScroll:true});
}
async function showGameQr(url){
 const box=el('div',null,'qr'),actions=el('div',null,'actions'),back=btn(t('Zurück zu Teilen'),()=>showGameShare(true));
 actions.append(back);
 modal(t('Spiel-Link als QR-Code'),el('p',t('Scanne diesen Code mit der Handy-Kamera, um das Spiel zu öffnen. Er enthält keinen Spielstand.')),box,actions);
 $('modal').scrollTop=0;
 $('dialog').querySelector('.dialog-head button')?.focus({preventScroll:true});
 const matrix=await qr(url,box);
 if(!matrix||!box.isConnected||!$('dialog').open)return;
 const scale=8,side=(matrix.length+8)*scale,canvas=el('canvas'),context=canvas.getContext('2d');
 if(!context)return;
 canvas.width=canvas.height=side;
 context.fillStyle='#fff';context.fillRect(0,0,side,side);
 context.fillStyle='#000';
 matrix.forEach((row,y)=>row.forEach((filled,x)=>{if(filled)context.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));
 const name='schlag-mich-nicht-qr.png',save=el('a',t('QR-Bild speichern'),'action');
 save.href=canvas.toDataURL('image/png');save.download=name;
 actions.insertBefore(save,back);
 if(!navigator.share||!navigator.canShare)return;
 canvas.toBlob(png=>{
  if(!png||!box.isConnected||!$('dialog').open)return;
  const file=new File([png],name,{type:'image/png'}),data={files:[file]};
  if(navigator.canShare(data))actions.insertBefore(btn(t('QR-Bild teilen …'),()=>navigator.share(data).catch(()=>{})),back);
 },'image/png');
}
$('share').onclick=()=>showGameShare();
$('download').onclick=()=>{
 const link=el('a',t('Jetzt herunterladen'),'action primary');link.href='Schlag-mich-nicht.html';link.download='Schlag-mich-nicht.html';
 modal(t('Schlag mich nicht offline'),el('p',t('Du lädst nur dieses Spiel als HTML-Datei herunter. Öffne sie im Browser. Spielen am selben Gerät und gegen den Computer geht ohne Internet. Für mehrere Geräte öffnen alle die Datei und scannen den Einladungscode im Spiel. Wenn die Kamera gesperrt ist, nutze ein QR-Bild oder den Textcode.')),link);
};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{modal(t('Vollbild'),el('p',t('Dieser Browser unterstützt hier kein Vollbild.')));}};
$('exit-full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
function renderFullscreenLabel(){
 const full=!!document.fullscreenElement,label=t(full?'Vollbild beenden':'Vollbild');
 $('full').setAttribute('aria-label',label);
 $('full').title=label;
 $('exit-full').hidden=!full;
}
document.addEventListener('fullscreenchange',renderFullscreenLabel);
$('history').onclick=()=>showHistory();$('active-info').onclick=()=>showPlayerInfo(state.turn);
$('help').onclick=showHelp;$('end').onclick=()=>relay?relayLeave():modal(t('Partie beenden?'),el('p',t(archiveNotice?'Der Spielstand in diesem Tab wird verworfen.':'Du kannst diese Partie später über „Spielstand fortsetzen“ wieder öffnen.')),btn(t('Partie beenden'),reset,'primary'),btn(t('Weiterspielen'),closeModal));
$('again').onclick=()=>{
 if(!state||state.winner===null||pending)return;
 if(local===0){archiveId=null;config={...config,id:randomId()};state=R.initial(config);journal=[];save();render();showInvites();}
 else if(local<0){archiveId=null;config={...config,id:randomId()};state=R.initial(config);journal=[];save();render();}
};
function setView(next){for(const id of fingers.keys())try{boardSurface.releasePointerCapture(id);}catch{} fingers.clear();iGesture=null;resetBoardRollPress();boardSurface.removeAttribute('data-roll-dragging');view=next;camera=viewCameras[view];save();render();}
$('view2').onclick=()=>setView(2);$('view3').onclick=()=>setView(3);
$('roll').onclick=()=>drop(rollAction());
$('shake-toggle').onclick=()=>setShake(!shakeEnabled);
$('roll-portrait').onerror=()=>{$('roll-portrait').hidden=true;};
const gameBottom=$('game-bottom');
const reserveBottom=()=>{
 const root=document.documentElement;
 const trayHeight=Math.ceil(gameBottom.getBoundingClientRect().height);
 const topHeight=Math.ceil($('top').getBoundingClientRect().height);
 const boardTop=state?Math.ceil($('board-wrap').getBoundingClientRect().top+window.scrollY):0;
 root.style.setProperty('--game-bottom-height',trayHeight+'px');
 root.style.setProperty('--schlag-top-height',topHeight+'px');
 root.style.setProperty('--schlag-board-top',boardTop+'px');
 root.style.setProperty('--schlag-dice-height',Math.ceil($('dice-tray').getBoundingClientRect().height)+'px');
};
const bottomObserver=new ResizeObserver(reserveBottom);
for(const el of [gameBottom,$('top'),$('dice-tray'),$('summary'),$('game').querySelector('.game-head')])bottomObserver.observe(el);
reserveBottom();
renderShakeControls();
function exitNote(){
 $('exit-note').textContent=$('quick-exit').checked?t('Jeder einzelne Würfel kann eine Figur aufs Startfeld setzen.'):t('Standard: Zum Raussetzen brauchst du eine {0}.',$('dice-sides').value);
}
$('dice-sides').onchange=exitNote;
$('quick-exit').onchange=exitNote;
$('dice-count').onchange=()=>{$('dice-setup-note').hidden=$('dice-count').value==='1';};$('invites').onclick=()=>relay?relayShowInvite():showInvites();
$('board-kind').onchange=()=>{
 const kind=$('board-kind').value,max=kind==='classic'?4:8,min=['polygon','star'].includes(kind)?3:2;
 const count=Math.max(min,Math.min(+$('count').value,max));
 $('count').replaceChildren(...Array.from({length:max-min+1},(_,i)=>new Option(String(i+min),String(i+min))));
 $('count').value=String(count);
 boardNote();setupRows();
};
function boardNote(){
 const kind=$('board-kind').value;
 const notes={classic:'',ring:'Auf dem Kreis können bis zu acht Personen mitspielen. Alle Startfelder haben denselben Abstand.',polygon:'Bei drei Spielern spielst du auf einem Dreieck, bei vier auf einem Quadrat und so weiter. Jede Ecke hat einen Startplatz.',star:'Jeder Spieler bekommt eine eigene Sternspitze. Der Laufweg folgt den Kanten des Sterns.'};
 $('board-note').textContent=t(notes[kind]);$('board-note').hidden=kind==='classic';
}
$('count').onchange=()=>setupRows();$('cpus').onchange=()=>setupRows();
setupMode.onchange=()=>{
 if(setupMode.value==='online')localCpuPreference=+$('cpus').value;
 else if($('setup-cpu-field').hidden)$('cpus').value=String(Math.min(localCpuPreference,+$('count').value-1));
 setupRows();
};
$('relay-start-early').onclick=relayStartEarly;
$('setup-form').onsubmit=e=>{
 e.preventDefault();
 if(setupMode.value==='online')return relayEnabled&&relayEnter('host');
 if(setupMode.value==='qr'&&+$('count').value-(+$('cpus').value)<2){
  modal(t('QR-Partie starten'),el('p',t('Für QR-Partien brauchst du mindestens zwei menschliche Spieler.')));
  return;
 }
 start(setupMode.value==='qr');
};
$('resume-saves').onclick=showSavedGames;
$('dock-scan').onclick=()=>{
 if(!state&&!relay)return scanModal('invite');
 if(state&&!relay&&!$('receive').hidden)return scanModal('move');
 modal(t('QR scannen'),el('p',t('Hier kannst du vor der Partie eine Einladung und während einer QR-Partie den erwarteten Zugcode scannen.')));
};
$('scan').onclick=()=>scanModal('move');
$('receive').onsubmit=e=>{e.preventDefault();accept($('inc').value);};
$('reopen-turn-code').onclick=()=>showCode();$('showqr').onclick=()=>showCode(true);$('sent').onclick=markSent;$('copy').onclick=()=>copy(pending,$('message'));
$('autoqr').onchange=()=>{auto=$('autoqr').checked;save();if(auto&&pending)showCode(true);};
try{theme(localStorage.getItem(themeKey)||'system');const a=JSON.parse(localStorage.getItem('4m3-schlag-sound'));if(a){sound=!!a.sound;volume=Math.min(1,Math.max(0,+a.volume||0));}}catch{}
if(OFFLINE){
 $('download').hidden=true;$('dockhome').href=canonical;
 for(const a of document.querySelectorAll('[data-app-link]')){a.dataset.appLink=a.id==='dockhome'?canonical:new URL('./',canonical).href;a.href=languageLink(a.dataset.appLink,false);}
}
function diceSideOptions(value){
 $('dice-sides').replaceChildren(...Array.from({length:20},(_,i)=>new Option(t('1 bis {0}',i+2)+(i===4?' '+t('· Standard'):''),String(i+2))));
 $('dice-sides').value=value;
}
diceSideOptions('6');
setupRows(false);renderFullscreenLabel();
document.addEventListener('schlag-languagechange',()=>{
 diceSideOptions($('dice-sides').value);exitNote();boardNote();setupRows();
 if(!$('setup-error').hidden)$('setup-error').textContent=t(setupMessage);
 renderFullscreenLabel();renderShakeControls();render();
});
window.addEventListener('hashchange',()=>{if(location.hash&&!PROFILE_PAGE&&!relay)boot();});
if(PROFILE_PAGE){
 $('open-profile-page').onclick=()=>showProfileEditor();
 $('open-profile-page').focus();
 showProfileEditor();
}else boot().finally(()=>{
 $('start-local').disabled=false;
 $('dock-scan').disabled=false;
 $('resume-saves').disabled=false;
 $('boot-note').hidden=true;
});
