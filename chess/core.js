(function(root){
'use strict';
const fields=/^[a-h][1-8][a-h][1-8][qrbn]?$/, ids=/^[a-z0-9][a-z0-9-]{0,80}$/;
const string=x=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,26).replace(/[\ud800-\udbff]$/,''):'';
const figure=x=>typeof x==='string'&&/^[a-z0-9-]{1,60}$/.test(x)?x:'';
const toMove=s=>({from:s.slice(0,2),to:s.slice(2,4),...(s[4]?{promotion:s[4]}:{})});
function replay(moves){
 if(!Array.isArray(moves)||moves.length>1200||moves.some(x=>typeof x!=='string'||!fields.test(x)))return null;
 const chess=new root.BoardChess();
 try{for(const move of moves){if(chess.isGameOver())return null;chess.move(toMove(move));}}catch{return null;}
 return chess;
}
const encode=x=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
function decode(x){if(typeof x!=='string'||x.length>18000||!/^[a-zA-Z0-9_-]+$/.test(x))throw Error('Invalid code');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),y=>y.charCodeAt(0))));}
const hash=x=>{let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return (h>>>0).toString(36).toUpperCase()};
const pack=(match,moves,move)=>'S1-'+move+'-'+hash(match+'|'+moves.concat(move).join('.'));
function unpack(value,match,moves){const code=String(value).trim();const m=/^S1-([a-h][1-8][a-h][1-8][qrbn]?)-[A-Z0-9]+$/.exec(code);return m&&pack(match,moves,m[1])===code?m[1]:null;}
function validAidLevels(levels){
 return Array.isArray(levels)&&levels.length===2&&[levels[0],levels[1]].every(n=>Number.isInteger(n)&&n>=0&&n<=5);
}
function defaultAidLevels(data){
 if(validAidLevels(data?.aidLevels))return [...data.aidLevels];
 const legacy=data?.showTargets===false?0:2;
 return [legacy,legacy];
}
const materialValues=Object.freeze({p:1,n:3,b:3,r:5,q:9,k:null});
function victimSquare(move){return move.flags.includes('e')?move.to[0]+move.from[1]:move.to;}
function captureGroups(chess){
 const groups=new Map();
 for(const move of chess.moves({verbose:true})){
  if(!move.captured)continue;
  const square=victimSquare(move);
  if(!groups.has(square))groups.set(square,{square,type:move.captured,routes:new Map()});
  const group=groups.get(square),route=move.from+move.to;
  // Promotions of the same pawn to the same target are chosen only after confirmation.
  if(!group.routes.has(route))group.routes.set(route,{from:move.from,to:move.to,piece:move.piece});
 }
 return [...groups.values()].sort((a,b)=>a.square.localeCompare(b.square))
  .map(g=>({...g,routes:[...g.routes.values()].sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to))}));
}
function hintedMoves(moves,aid){return aid>=2?moves:aid===1?moves.filter(m=>!m.captured):[];}
const coachProof=(match,moves)=>hash(match+'|coach|'+moves.join('.'));
const coachNotice=(match,moves,type)=>type==='h'?'CT1-'+type+'-'+coachProof(match,moves):null;
function readCoachNotice(message,match,moves){
 const m=/^CT1-(h)-([A-Z0-9]+)$/.exec(message);
 return m&&coachNotice(match,moves,m[1])===message?m[1]:null;
}
const coachMoveWire=(match,moves,move,used)=>pack(match,moves,move)+(used?':T':'');
function readCoachMove(message,match,moves,enabled){
 const used=!!enabled&&message.endsWith(':T');
 const move=unpack(used?message.slice(0,-2):message,match,moves);
 return move?{move,used}:null;
}
function validateCoachEvents(events,plies){
 if(!Array.isArray(events)||events.length>2*(plies+1))return null;
 const result=[];let prior=-1,seen=new Set();
 for(const event of events){
  if(!Array.isArray(event)||event.length!==2)return null;
  const [ply,kind]=event;
  if(!Number.isInteger(ply)||ply<prior||ply<0||ply>plies||!['h','u'].includes(kind))return null;
  if(ply!==prior){prior=ply;seen=new Set();}
  if(seen.has(kind)||seen.has('u')||(kind==='u'&&(!seen.has('h')||ply===plies)))return null;
  seen.add(kind);result.push([ply,kind]);
 }
 return result;
}
function validate(data){
 if(!data||data.version!==1||!['local','cpu','remote','server'].includes(data.mode)||!['w','b'].includes(data.side)||typeof data.match!=='string'||!ids.test(data.match)||!Array.isArray(data.players)||data.players.length!==2||data.players.some(x=>typeof x?.name!=='string'||typeof x.figure!=='string')||!Number.isInteger(data.level)||data.level<1||data.level>5)return null;
 // Old v1 invitations/saves may have only the global showTargets toggle.
 if(data.showTargets!==undefined&&typeof data.showTargets!=='boolean')return null;
 if(data.aidLevels!==undefined&&!validAidLevels(data.aidLevels))return null;
 const aidLevels=defaultAidLevels(data);
 if(data.mode==='cpu')aidLevels[data.side==='w'?1:0]=0;
 const game=replay(data.moves);
 if(!game)return null;
 const audit=data.mode==='server'&&data.coachAudit===true;
 const coachEvents=audit?validateCoachEvents(data.coachEvents??[],data.moves.length):[];
 if(!coachEvents)return null;
 const pending=data.pending||'';
 if(pending&&(data.mode!=='remote'||!data.moves.length||pending!==pack(data.match,data.moves.slice(0,-1),data.moves.at(-1))||game.turn()===data.side))return null;
 return {finished:game.isGameOver()&&!pending,revision:data.moves.length,snapshot:{version:1,mode:data.mode,side:data.side,match:data.match,players:data.players.map(x=>({name:string(x.name),figure:figure(x.figure)})),level:data.level,aidLevels,showTargets:aidLevels.every(n=>n>=2),moves:data.moves.slice(),pending,...(audit?{coachAudit:true,coachEvents}:{})}};
}
// Anonymous setup message; transport seat 1 is the host, not necessarily White.
function relaySetup(hostSide,levels,audit=false){
 if(!['w','b'].includes(hostSide)||!validAidLevels(levels))return null;
 return (audit?'C2-':'C1-')+hostSide+'-'+levels.join('');
}
function relayConfig(message){
 const match=/^(C1|C2)-([wb])-([0-5])([0-5])$/.exec(message);
 return match?{hostSide:match[2],aidLevels:[Number(match[3]),Number(match[4])],...(match[1]==='C2'?{coachAudit:true}:{})}:null;
}
function relayBoard(gameId,seat,config){
 if(typeof gameId!=='string'||!/^[1-9][0-9]{9}$/.test(gameId)||![1,2].includes(seat)||!relaySetup(config?.hostSide,config?.aidLevels))return null;
 const hostIsWhite=config.hostSide==='w';
 return {version:1,mode:'server',side:(seat===1)===hostIsWhite?'w':'b',match:gameId,
  level:1,aidLevels:[...config.aidLevels],...(config.coachAudit?{coachAudit:true,coachEvents:[]}:{}),players:[{name:'',figure:''},{name:'',figure:''}],moves:[],pending:''};
}
const pieceOrder=['k','q','r','b','n','p'];
function roster(chess,side){
 const remaining=chess.board().flat().filter(p=>p?.color===side);
 return pieceOrder.map(type=>({type,squares:remaining.filter(p=>p.type===type).map(p=>p.square).sort()})).filter(g=>g.squares.length);
}
function materialTotal(groups){
 return groups.reduce((sum,{type,squares})=>sum+(materialValues[type]??0)*squares.length,0);
}
function moveLog(chess){
 return chess.history({verbose:true}).map((move,index,rows)=>({move,ply:index,number:Math.floor(index/2)+1,isLast:index===rows.length-1}));
}
function blackAtBottom(game,chess,override){
 if(typeof override==='boolean')return override;
 if(game.mode!=='local')return game.side==='b';
 // There is no next turn after the result, so keep the last mover at the bottom.
 return (chess.isGameOver()?chess.turn()==='w':chess.turn()==='b');
}
const api={coachNotice,readCoachNotice,coachMoveWire,readCoachMove,relaySetup,relayConfig,relayBoard,roster,materialTotal,moveLog,blackAtBottom,validAidLevels,defaultAidLevels,materialValues,victimSquare,captureGroups,hintedMoves,project:'brettspiel4m3',game:'schach',name:'Schach',validate,replay,toMove,fields,string,figure,encode,decode,pack,unpack,
 describe:(s,t)=>s.players.map((p,i)=>p.name||t(i?'Schwarz':'Weiß')).join(' · '),openLink:id=>'schach.html#save='+id};
root.Schach=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
