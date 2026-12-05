/* Rules shared by 2D, 3D and offline play. */
(function(root){
'use strict';
const TRACK=[[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
const LANES=[[[1,5],[2,5],[3,5],[4,5]],[[5,1],[5,2],[5,3],[5,4]],[[9,5],[8,5],[7,5],[6,5]],[[5,9],[5,8],[5,7],[5,6]]];
const MODES=['capture','short','block'];
const BOARDS=['classic','ring','polygon','star'];
const boardKind=c=>c?.board||'classic';
const pieceCount=c=>c?.pieces||4;
const armLength=c=>Math.max(4,pieceCount(c));
const startGap=c=>boardKind(c)==='classic'?2*armLength(c)+2:10+2*Math.ceil(Math.max(0,pieceCount(c)-4)/2);
const seatSlots=c=>boardKind(c)==='classic'?4:c.players.length;
const trackLength=c=>seatSlots(c)*startGap(c);
const initial=c=>({pieces:Array.from({length:seatSlots(c)},()=>Array(pieceCount(c)).fill(-1)),turn:0,die:0,tries:0,winner:null,step:0,last:null});
const at=(seat,p,c)=>{const n=trackLength(c);return p<0||p>=n?-1:(seat*startGap(c)+p)%n;};
function moves(s,c,d=s.die,releaseWithDie=true){
 if(!d||s.winner!==null)return [];
 const seat=c.players[s.turn].seat, own=s.pieces[seat], length=trackLength(c);
 const enemy=p=>{const x=at(seat,p,c);if(x<0)return null;
  for(const a of c.players)if(a.seat!==seat){const j=s.pieces[a.seat].findIndex(k=>at(a.seat,k,c)===x);if(j>=0)return [a.seat,j];}
  return null;};
 const options=[];
 own.forEach((p,i)=>{
  if(p<0&&(c.quick?!releaseWithDie:d!==diceSides(c)))return;
  let to=p<0?0:p+d;
  if(to>=length+pieceCount(c)||own.includes(to))return;
  if(to>=length&&own.some(v=>v>=length&&v>p&&v<to))return;
  let hit=enemy(to);
  if(c.rule!=='capture'){
   if(hit&&c.rule==='short'&&p>=0&&d>1){to--;if(own.includes(to))return;hit=enemy(to);}
   if(hit||(to<length&&at(seat,to,c)%startGap(c)===0&&to!==0))return;
  }
  options.push({i,to,hit});
 });
 return !c.quick&&options.some(m=>own[m.i]<0)?options.filter(m=>own[m.i]<0):options;
}
// Reserve pieces are interchangeable. Keep one choice without rejecting old
// move codes, which could name any legal reserve piece.
function preferredRelease(s,c,options){
 if(!options.length)return options;
 const own=s.pieces[c.players[s.turn].seat];
 const first=own.findIndex(p=>p<0);
 return first<0?options:options.filter(m=>own[m.i]>=0||m.i===first);
}
function diceCount(c){return c.dice||1;}
function diceSides(c){return c.sides||6;}
function selection(s,mask){
 if(!Number.isInteger(mask)||mask<1||mask>=1<<s.dice.length)return 0;
 let sum=0;
 for(let i=0;i<s.dice.length;i++)if(mask&(1<<i)){if(!s.dice[i])return 0;sum+=s.dice[i];}
 return sum;
}
function multiMoves(s,c){
 if(!Array.isArray(s.dice))return [];
 const all=[];
 for(let mask=1;mask<(1<<s.dice.length);mask++){
  const sum=selection(s,mask);
  if(sum)for(const m of moves(s,c,sum,(mask&(mask-1))===0))all.push({...m,mask,sum});
 }
 return all;
}
function multiApply(c,s,a){
 if(s.winner!==null)return null;
 const n=structuredClone(s),seat=c.players[s.turn].seat;
 const advance=()=>{n.turn=(n.turn+1)%c.players.length;n.die=0;};
 const hasMove=()=>multiMoves(n,c).length>0;
 if(a.t==='w'){
  if(s.die||!Array.isArray(a.ds)||a.ds.length!==diceCount(c)||!a.ds.every(d=>Number.isInteger(d)&&d>=1&&d<=diceSides(c)))return null;
  n.dice=a.ds.slice();n.rolled=a.ds.slice();n.die=1;n.last={...a,seat,pass:false};
  if(!hasMove()){n.last.pass=true;advance();}
 }else if(a.t==='p'){
  if(!s.die)return null;
  const sum=selection(n,a.mask);
  if(!sum)return null;
  const m=moves(s,c,sum,(a.mask&(a.mask-1))===0).find(x=>x.i===a.i);
  if(!m)return null;
  n.pieces[seat][m.i]=m.to;if(m.hit)n.pieces[m.hit[0]][m.hit[1]]=-1;
  n.dice=n.dice.map((d,i)=>a.mask&(1<<i)?0:d);
  n.last={...a,seat,to:m.to,hit:m.hit,d:sum};
  if(n.pieces[seat].every(p=>p>=trackLength(c))){n.winner=s.turn;n.die=0;}
  else if(!hasMove()){
   n.last.remainder=n.dice.some(Boolean);advance();
  }
 }else return null;
 n.step++;return n;
}
function apply(c,s,a){
 if(diceCount(c)>1)return multiApply(c,s,a);
 if(s.winner!==null)return null;
 const n=structuredClone(s), seat=c.players[s.turn].seat;
 const advance=()=>{n.turn=(n.turn+1)%c.players.length;n.tries=0;};
 if(a.t==='r'){
  if(s.die||!Number.isInteger(a.d)||a.d<1||a.d>diceSides(c))return null;
  n.die=a.d;n.last={...a,seat,pass:false};
  if(!moves(n,c).length){n.die=0;n.last.pass=true;
   if(a.d===diceSides(c))n.tries=0;
   else if(s.pieces[seat].every(p=>p===-1)&&s.tries<2)n.tries++;
   else advance();
  }
 }else if(a.t==='m'){
  const m=moves(s,c).find(x=>x.i===a.i);
  if(!m)return null;
  n.pieces[seat][m.i]=m.to;if(m.hit)n.pieces[m.hit[0]][m.hit[1]]=-1;
  n.last={...a,seat,to:m.to,hit:m.hit,d:s.die};
  n.die=0;n.tries=0;
  if(n.pieces[seat].every(p=>p>=trackLength(c)))n.winner=s.turn;
  else if(s.die!==diceSides(c))advance();
 }else return null;
 n.step++;return n;
}
const validCpuLevels=(players,levels)=>Array.isArray(levels)&&levels.length===players.length&&
 players.every((p,i)=>p.cpu?Number.isInteger(levels[i])&&levels[i]>=1&&levels[i]<=5:levels[i]===null);
function cpu(c,s,rng=Math.random){
 const ms=preferredRelease(s,c,diceCount(c)>1?multiMoves(s,c):moves(s,c));if(!ms.length)return null;
 const rank=m=>(m.hit?36:0)+(m.to>=trackLength(c)?45:0)+(s.pieces[c.players[s.turn].seat][m.i]<0?28:0)+m.to*.55+(m.mask?m.mask.toString(2).replace(/0/g,'').length*.15:0);
 const level=c.cpuLevels?.[s.turn]??(c.level||3);
 if(level===1||rng()>([0,0,.4,.7,.9,1][level]))return ms[Math.floor(rng()*ms.length)];
 return [...ms].sort((a,b)=>rank(b)-rank(a))[0];
}
function checksum(v){let h=2166136261;for(const c of JSON.stringify(v))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h.toString(36);}
function proof(c,s){
 const v=[c.id,c.rule,c.players,c.level,s.step,s.turn,s.die,s.tries,s.pieces,s.winner];
 if(diceCount(c)>1)v.push(c.dice,s.dice||[],s.rolled||[]);
 if(diceSides(c)!==6)v.push(diceSides(c));
 if(c.quick)v.push('quick');
 if(boardKind(c)!=='classic')v.push(boardKind(c));
 if(pieceCount(c)!==4)v.push('pieces',pieceCount(c));
 if(c.cpuLevels)v.push('cpu-levels',c.cpuLevels);
 return checksum(v);
}
function encodeAction(a){
 if(a.t==='w')return (a.ds.some(d=>d>6)?'z':'w')+a.ds.length+a.ds.map(d=>d.toString(36)).join('');
 if(a.t==='r'&&a.d>6)return 's'+a.d.toString(36);
 if(a.t==='p')return 'p'+a.i+a.mask.toString(16);
 return a.t+(a.t==='r'?a.d:a.i);
}
function decodeActions(text){
 const a=[];
 for(let i=0;i<text.length;){
  const t=text[i++];
  if(t==='r'&&/[1-6]/.test(text[i]||''))a.push({t,d:+text[i++]});
  else if(t==='s'&&/[7-9a-l]/.test(text[i]||''))a.push({t:'r',d:parseInt(text[i++],36)});
  else if(t==='m'&&/[0-7]/.test(text[i]||''))a.push({t,i:+text[i++]});
  else if((t==='w'||t==='z')&&/[2-4]/.test(text[i]||'')){
   const n=+text[i++],values=text.slice(i,i+n);
   if(values.length!==n||!(t==='w'?/^[1-6]+$/:/^[1-9a-l]+$/).test(values))return null;
   a.push({t:'w',ds:[...values].map(d=>parseInt(d,36))});i+=n;
  }else if(t==='p'&&/[0-7]/.test(text[i]||'')&&/[1-9a-f]/.test(text[i+1]||''))a.push({t,i:+text[i++],mask:parseInt(text[i++],16)});
  else return null;
  if(a.length>160)return null;
 }
 return a;
}
// A relay preview displays the dice without changing the receiver's turn or pieces.
// Coordinates are in hundredths of a board unit, not screen pixels.
const diceSpot=value=>Array.isArray(value)&&value.length===2&&value.every(n=>Number.isInteger(n)&&n>=-300&&n<=1300);
function splitDiceSpot(value){
 const m=/^(.*)@(-?\d{1,4}),(-?\d{1,4})$/.exec(value);
 const spot=m?[Number(m[2]),Number(m[3])]:null;
 return diceSpot(spot)?{code:m[1],spot}:null;
}
function rollPreview(c,s,a){
 if(!a||!['r','w'].includes(a.t)||!apply(c,s,a)?.die)return null;
 return 'SMR1-'+proof(c,s)+'-'+encodeAction(a);
}
function readRollPreview(c,s,value){
 const m=/^SMR1-([a-z0-9]+)-([a-z0-9]{2,6})$/.exec(value);
 if(!m||m[1]!==proof(c,s))return null;
 const a=decodeActions(m[2]);
 if(a?.length!==1||rollPreview(c,s,a[0])!==value)return null;
 return {step:s.step+1,seat:c.players[s.turn].seat,values:a[0].ds||[a[0].d]};
}
const code=(c,s,actions)=>'SM1-'+proof(c,s)+'-'+actions.map(encodeAction).join('')+'-'+checksum([proof(c,s),actions]);
function historyEntry(c,before,after){
 const last=after.last,seat=c.players[before.turn].seat;
 if(last.t==='r'||last.t==='w')return {step:after.step,seat,roll:last.ds||[last.d],pass:!!last.pass};
 return {step:after.step,seat,i:last.i,from:before.pieces[seat][last.i],to:last.to,d:last.d,
  hit:last.hit||null,winner:after.winner!==null};
}
function readTurn(c,s,raw,log=true){
 const match=/^SM1-([a-z0-9]+)-([a-z0-9]{2,1000})-([a-z0-9]+)$/i.exec(raw.trim());
 if(!match||match[1].toLowerCase()!==proof(c,s))return null;
 const a=decodeActions(match[2].toLowerCase());
 if(!a||checksum([proof(c,s),a])!==match[3].toLowerCase())return null;
 if(c.players[s.turn].cpu)return null;
 const actor=s.turn,events=[];
 for(let i=0;i<a.length;i++){
  const p=c.players[s.turn];
  if(s.turn!==actor&&(!p.cpu||p.host!==actor))return null;
  const before=s;s=apply(c,s,a[i]);if(!s)return null;
  if(log)events.push(historyEntry(c,before,s));
  if(s.turn!==actor&&!c.players[s.turn].cpu&&i!==a.length-1)return null;
 }
 if(s.die||(s.winner===null&&c.players[s.turn].cpu))return null;
 return {state:s,events};
}
function read(c,s,raw){return readTurn(c,s,raw,false)?.state??null;}
const R={TRACK,LANES,MODES,BOARDS,boardKind,pieceCount,armLength,startGap,seatSlots,initial,at,trackLength,moves,preferredRelease,diceCount,diceSides,selection,multiMoves,apply,cpu,validCpuLevels,checksum,code,read,readTurn,historyEntry,rollPreview,readRollPreview,diceSpot,splitDiceSpot};
if(typeof module!=='undefined')module.exports=R;else root.SchlagRules=R;
})(globalThis);

