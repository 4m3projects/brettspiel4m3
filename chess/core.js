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
function validate(data){
 if(!data||data.version!==1||!['local','cpu','remote'].includes(data.mode)||!['w','b'].includes(data.side)||typeof data.match!=='string'||!ids.test(data.match)||!Array.isArray(data.players)||data.players.length!==2||data.players.some(x=>typeof x?.name!=='string'||typeof x.figure!=='string')||!Number.isInteger(data.level)||data.level<1||data.level>5)return null;
 // Invitations and saves made before this option have hints enabled.
 if(data.showTargets!==undefined&&typeof data.showTargets!=='boolean')return null;
 const game=replay(data.moves);
 if(!game)return null;
 const pending=data.pending||'';
 if(pending&&(data.mode!=='remote'||!data.moves.length||pending!==pack(data.match,data.moves.slice(0,-1),data.moves.at(-1))||game.turn()===data.side))return null;
 return {finished:game.isGameOver()&&!pending,revision:data.moves.length,snapshot:{version:1,mode:data.mode,side:data.side,match:data.match,players:data.players.map(x=>({name:string(x.name),figure:figure(x.figure)})),level:data.level,showTargets:data.showTargets??true,moves:data.moves.slice(),pending}};
}
const pieceOrder=['k','q','r','b','n','p'];
function roster(chess,side){
 const remaining=chess.board().flat().filter(p=>p?.color===side);
 return pieceOrder.map(type=>({type,squares:remaining.filter(p=>p.type===type).map(p=>p.square).sort()})).filter(g=>g.squares.length);
}
function moveLog(chess){
 return chess.history({verbose:true}).map((move,index,rows)=>({move,number:Math.floor(index/2)+1,isLast:index===rows.length-1}));
}
function blackAtBottom(game,chess,override){
 if(typeof override==='boolean')return override;
 if(game.mode!=='local')return game.side==='b';
 // There is no next turn after the result, so keep the last mover at the bottom.
 return (chess.isGameOver()?chess.turn()==='w':chess.turn()==='b');
}
const api={roster,moveLog,blackAtBottom,project:'brettspiel4m3',game:'schach',name:'Schach',validate,replay,toMove,fields,string,figure,encode,decode,pack,unpack,
 describe:(s,t)=>s.players.map((p,i)=>p.name||t(i?'Schwarz':'Weiß')).join(' · '),openLink:id=>'schach.html#save='+id};
root.Schach=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
