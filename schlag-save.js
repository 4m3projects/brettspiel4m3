/* Format adapter: only the game owns and checks its game-specific state. */
(function(root){
'use strict';
const R=root.SchlagRules||(typeof require==='function'?require('./rules.js'):null);
const project='brettspiel4m3',game='schlag-mich-nicht';
const name='Schlag mich nicht';
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
function validate(data){
 if(!object(data)||data.version!==1||!object(data.config)||!object(data.state))return null;
 const {config:c,state:s,local,view,auto,pending,batch,journal}=data;
 if(typeof c.id!=='string'||!/^[a-z0-9]{1,48}$/.test(c.id)||!R.MODES.includes(c.rule)||!integer(c.level,1,5)||
  (c.board!==undefined&&!R.BOARDS.includes(c.board))||(c.pieces!==undefined&&!integer(c.pieces,1,8))||
  (c.dice!==undefined&&!integer(c.dice,1,4))||(c.sides!==undefined&&!integer(c.sides,2,21))||(c.quick!==undefined&&typeof c.quick!=='boolean'))return null;
 const classic=R.boardKind(c)==='classic', count=R.pieceCount(c), d=R.diceCount(c), sides=R.diceSides(c);
 if(!Array.isArray(c.players)||!integer(c.players.length,['star','polygon'].includes(c.board)?3:2,classic?4:8))return null;
 let host=0;
 if(!c.players.every((p,i)=>{
  if(!object(p)||Object.keys(p).join(',')!=='seat,name,color,cpu,host'||!integer(p.seat,0,classic?3:7)||(!classic&&p.seat!==i)||
     c.players.findIndex(x=>x?.seat===p.seat)!==i||typeof p.name!=='string'||p.name.length>26||typeof p.color!=='string'||
     !/^#[a-f0-9]{6}$/i.test(p.color)||typeof p.cpu!=='boolean'||(!i&&p.cpu))return false;
  if(!p.cpu)host=i;
  return p.host===host;
 }))return null;
 if(c.cpuLevels!==undefined&&!R.validCpuLevels(c.players,c.cpuLevels))return null;
 if(c.figures!==undefined&&(!Array.isArray(c.figures)||c.figures.length!==c.players.length||!c.figures.every(x=>typeof x==='string'&&/^[a-z0-9-]{0,64}$/.test(x))))return null;
 if(!integer(local,-1,c.players.length-1)||(local>=0&&(c.players[local].cpu||c.players.filter(p=>!p.cpu).length<2))||
    ![2,3].includes(view)||typeof auto!=='boolean'||(pending!==null&&(local<0||typeof pending!=='string'||!/^[sS][mM]1-[a-z0-9]{1,8}-[a-z0-9]{2,1000}-[a-z0-9]{1,8}$/i.test(pending))))return null;
 const upper=R.trackLength(c)+count-1, seatCount=R.seatSlots(c), seats=new Set(c.players.map(p=>p.seat));
 const dice=(a,min,length=d)=>Array.isArray(a)&&a.length===length&&a.every(x=>integer(x,min,sides));
 const hit=h=>h===null||(Array.isArray(h)&&h.length===2&&seats.has(h[0])&&integer(h[1],0,count-1));
 function last(a){
  if(!object(a)||!seats.has(a.seat))return false;
  if(a.t==='r')return d===1&&integer(a.d,1,sides)&&typeof a.pass==='boolean';
  if(a.t==='w')return d>1&&dice(a.ds,1)&&typeof a.pass==='boolean';
  return ((a.t==='m'&&d===1)||(a.t==='p'&&d>1&&integer(a.mask,1,(1<<d)-1)))&&integer(a.i,0,count-1)&&integer(a.to,0,upper)&&integer(a.d,1,d*sides)&&hit(a.hit);
 }
 function position(value){
  if(!object(value)||!integer(value.step,0,1e9)||!integer(value.turn,0,c.players.length-1)||
    !integer(value.die,0,d===1?sides:1)||!integer(value.tries,0,2)||
    !(value.winner===null||integer(value.winner,0,c.players.length-1))||
    !Array.isArray(value.pieces)||value.pieces.length!==seatCount||
    !value.pieces.every((row,i)=>Array.isArray(row)&&row.length===count&&row.every(x=>integer(x,-1,seats.has(i)?upper:-1))))return false;
  if(value.step===0)return value.last===null&&value.die===0&&value.turn===0&&value.tries===0&&value.winner===null&&value.pieces.every(row=>row.every(x=>x===-1));
  return last(value.last)&&(d===1||(dice(value.dice,0)&&dice(value.rolled,1)&&(!value.die||value.dice.some(Boolean))));
 }
 if(!position(s)||(!Array.isArray(journal)||journal.length>s.step))return null;
 let prev=0;
 for(const e of journal){
  if(!object(e)||!seats.has(e.seat)||!integer(e.step,prev+1,s.step)||(e.time!==undefined&&!integer(e.time,0,8.64e15)))return null;
  if(e.roll!==undefined){
   if(!dice(e.roll,1)||typeof e.pass!=='boolean')return null;
  }else if(!integer(e.i,0,count-1)||!integer(e.from,-1,upper)||!integer(e.to,0,upper)||!integer(e.d,1,d*sides)||!hit(e.hit)||typeof e.winner!=='boolean')return null;
  prev=e.step;
 }
 function action(a){
  if(!object(a))return null;
  if(a.t==='r'&&d===1&&integer(a.d,1,sides))return {t:'r',d:a.d};
  if(a.t==='w'&&d>1&&dice(a.ds,1))return {t:'w',ds:a.ds};
  if(a.t==='m'&&d===1&&integer(a.i,0,count-1))return {t:'m',i:a.i};
  if(a.t==='p'&&d>1&&integer(a.i,0,count-1)&&integer(a.mask,1,(1<<d)-1))return {t:'p',i:a.i,mask:a.mask};
  return null;
 }
 if(batch!==null){
  if(local<0||pending||!object(batch)||!position(batch.base)||batch.base.turn!==local||
    !Array.isArray(batch.actions)||!integer(batch.actions.length,1,160)||batch.base.step+batch.actions.length!==s.step)return null;
  let replay=batch.base;
  for(const entry of batch.actions){
   const a=action(entry);
   if(!a||!replay)return null;
   replay=R.apply(c,replay,a);
  }
  if(!replay||JSON.stringify(replay)!==JSON.stringify(s))return null;
 }
 return {finished:s.winner!==null&&!pending,revision:s.step,snapshot:{version:1,config:c,state:s,local,view,auto,pending,batch,journal}};
}
function describe(snapshot,t){
 return snapshot.config.players.map((p,i)=>{
  const label=p.cpu?'Computer {0}':'Spieler {0}';
  return p.name===label.replace('{0}',i+1)?t(label,i+1):p.name;
 }).join(' · ');
}
const openLink=id=>'schlag-mich-nicht.html#save='+id;
const api={project,game,name,validate,describe,openLink};
if(typeof module!=='undefined')module.exports=api;else root.SchlagSave=api;
})(globalThis);
