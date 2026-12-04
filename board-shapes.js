/* Each geometry uses the same relative journey: track, then that seat's private lane. */
(function(root){
'use strict';
const R=typeof module==='object'&&module.exports?require('./rules'):root.SchlagRules;
const cache=new Map();
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
// Centered clusters, read in rows for stable figure numbers. Eight leaves the center free.
const homeGrid=[
 [],
 [[0,0]],
 [[-.5,0],[.5,0]],
 [[-1,0],[0,0],[1,0]],
 [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]],
 [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
 [[-1,-.5],[0,-.5],[1,-.5],[-1,.5],[0,.5],[1,.5]],
 [[-1,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[1,1]],
 [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]
];
function classic(c){
 const arm=R.armLength(c),pieces=R.pieceCount(c),max=arm*2+2,scale=10/max;
 const rotate=([x,y])=>[max-y,x], norm=([x,y])=>[x*scale,y*scale];
 const seats=points=>list(4,i=>points.map(p=>{for(let k=0;k<i;k++)p=rotate(p);return norm(p);}));
 const start=[...list(arm+1,i=>[i,arm]),...list(arm,i=>[arm,arm-1-i]),[arm+1,0]];
 const centre=pieces<=4?1.5:2;
 return {classic:true,track:seats(start).flat(),lanes:seats(list(pieces,i=>[i+1,arm+1])),
  homes:seats(homeGrid[pieces].map(([x,y])=>[centre+x,centre+y])),fieldRadius:.435*scale,homeRadius:.43*scale,
  tokenScale:scale,targetRadius:.49*scale};
}
function radial(c){
 const n=c.players.length,pieces=R.pieceCount(c),kind=R.boardKind(c),gap=R.startGap(c);
 const growth=Math.max(0,pieces-4),radius=4.03+.49*growth,rimRadius=radius+1.38;
 const scale=5.34/rimRadius;
 const startAngle=kind==='polygon'&&n===4?-Math.PI*.75:-Math.PI/2;
 const angle=i=>startAngle+i*Math.PI*2/n;
 const polar=(a,r,t=0)=>[5+(Math.cos(a)*r-Math.sin(a)*t)*scale,5+(Math.sin(a)*r+Math.cos(a)*t)*scale];
 const mix=(a,b,t)=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t];
 const corner=(i,r=radius)=>polar(angle(i),r);
 const inner=(i,r=radius)=>polar(angle(i+.5),r*.66);
 const track=list(n*gap,i=>{
  if(kind==='ring')return polar(angle(i/gap),radius);
  const a=Math.floor(i/gap),t=i/gap-a;
  if(kind==='star')return t<.5?mix(corner(a),inner(a),t*2):mix(inner(a),corner(a+1),(t-.5)*2);
  return mix(corner(a),corner(a+1),t);
 });
 const pitch=.47,grid=homeGrid[pieces],depth=Math.max(...grid.map(([,y])=>y));
 const lanes=list(n,i=>list(pieces,j=>polar(angle(i),radius-.63-(radius-1.08)*(j/Math.max(1,pieces-1))*.82)));
 const homes=list(n,i=>grid.map(([x,y])=>{
  const row=depth+y;
  if(kind==='polygon'&&n===4)return polar(angle(i),radius-.45-row*pitch,1.12+x*pitch);
  return polar(angle(i),radius+.34+row*pitch,x*pitch);
 }));
 const rim=kind==='ring'?list(64,i=>polar(i*Math.PI/32,rimRadius))
  :kind==='polygon'?list(n,i=>corner(i,rimRadius)):list(n*2,i=>i%2?inner((i-1)/2,rimRadius):corner(i/2,rimRadius));
 const minStep=Math.min(...track.map(([x,y],i)=>{const [a,b]=track[(i+1)%track.length];return Math.hypot(x-a,y-b);}));
 const fieldRadius=Math.min(.33,minStep*.43), homeRadius=.18*scale;
 return {classic:false,track,lanes,homes,rim,marks:list(n,i=>polar(angle(i),.76)),
  fieldRadius,homeRadius,targetRadius:Math.max(.23,fieldRadius),tokenScale:Math.max(.42,Math.min(.76,fieldRadius/.33))};
}
function geometry(c){
 const kind=R.boardKind(c),key=[kind,R.seatSlots(c),R.pieceCount(c)].join(':');
 if(!cache.has(key))cache.set(key,kind==='classic'?classic(c):radial(c));
 return cache.get(key);
}
const api={geometry};
if(typeof module==='object'&&module.exports)module.exports=api;else root.SchlagBoards=api;
})(globalThis);
