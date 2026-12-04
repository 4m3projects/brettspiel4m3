/*
 * Original low-poly chess set for Brettspiel4M3. Meshes are generated from
 * compact profiles. Canvas projects the actual 3D surfaces through the same
 * camera transform as the HTML board; no network, WebGL or animation loop.
 */
(function () {
'use strict';
const viewport=document.getElementById('chess-viewport'), board=document.getElementById('chess-board');
if(!viewport||!board||typeof DOMMatrix!=='function')return;
const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:true});
if(!ctx)return;
canvas.className='chess-model-canvas';
canvas.setAttribute('aria-hidden','true');
viewport.append(canvas);

const TAU=Math.PI*2, SEGMENTS=16;
const RING=Array.from({length:SEGMENTS},(_,i)=>[Math.cos(i*TAU/SEGMENTS),Math.sin(i*TAU/SEGMENTS)]);
const BASE=[[.25,.012],[.33,.034],[.33,.089],[.29,.116],[.31,.138],[.30,.165],[.22,.195]];
const meshes=Object.create(null);
const make=()=>({vertices:[],faces:[]});
function vertex(mesh,...point){return mesh.vertices.push(point)-1;}
function face(mesh,vertices,accent=0){
 const [a,b,c]=vertices.map(i=>mesh.vertices[i]);
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
 const l=Math.hypot(nx,ny,nz)||1;
 mesh.faces.push({vertices,normal:[nx/l,ny/l,nz/l],accent});
}
function rings(mesh,profile,dx=0,dy=0,accent=0){
 const rs=profile.map(([r,z])=>RING.map(([x,y])=>vertex(mesh,dx+r*x,dy+r*y,z)));
 face(mesh,rs[0].slice().reverse(),accent);
 for(let j=1;j<rs.length;j++)for(let i=0;i<SEGMENTS;i++){
  const n=(i+1)%SEGMENTS;
  face(mesh,[rs[j-1][i],rs[j-1][n],rs[j][n],rs[j][i]],accent);
 }
 face(mesh,rs.at(-1),accent);
}
function ball(mesh,r,z,x=0,y=0,accent=0){
 const profile=Array.from({length:7},(_,i)=>{
  const a=-1.52+3.04*i/6;
  return [r*Math.cos(a),z+r*Math.sin(a)];
 });
 rings(mesh,profile,x,y,accent);
}
function prism(mesh,points,z0,z1,accent=0){
 const a=points.map(([x,y])=>vertex(mesh,x,y,z0)),b=points.map(([x,y])=>vertex(mesh,x,y,z1));
 face(mesh,a.slice().reverse(),accent);face(mesh,b,accent);
 for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face(mesh,[a[i],a[j],b[j],b[i]],accent);}
}
function box(mesh,x,y,w,d,z0,z1,accent=0){
 prism(mesh,[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]],z0,z1,accent);
}
function pawn(){
 const m=make();
 rings(m,[...BASE,[.15,.24],[.09,.39],[.11,.45],[.17,.48],[.16,.52],[.10,.54]]);
 ball(m,.158,.622);
 return m;
}
function rook(){
 const m=make();
 rings(m,[...BASE,[.25,.225],[.23,.26],[.21,.29],[.21,.55],[.27,.58],[.30,.62],[.30,.67]]);
 for(let i=0;i<6;i++){
  const a=i*TAU/6, b=a+.45, polar=(r,t)=>[r*Math.cos(t),r*Math.sin(t)];
  prism(m,[polar(.19,a),polar(.29,a),polar(.29,b),polar(.19,b)],.667,.79);
 }
 return m;
}
function bishop(){
 const m=make();
 rings(m,[...BASE,[.15,.25],[.10,.44],[.12,.52],[.22,.55],[.22,.599],[.13,.62],
  [.15,.65],[.178,.70],[.168,.78],[.12,.858],[.056,.914],[.016,.944]]);
 ball(m,.054,.94);
 // The mitre's diagonal groove is a small shaded inset on either visible side.
 for(const side of [-1,1]){
  const strip=[[.58,.714,.175],[.67,.757,.171],[.80,.798,.157],[1.00,.842,.132]];
  for(let i=1;i<strip.length;i++){
   const quad=[];
   for(const [a,z,r] of [strip[i-1],strip[i]])for(const dz of [0,.025]){
    const radius=r-.42*dz;
    quad.push(vertex(m,side*radius*Math.cos(a),side*radius*Math.sin(a),z+dz));
   }
   face(m,[quad[0],quad[2],quad[3],quad[1]],1);
   face(m,[quad[1],quad[3],quad[2],quad[0]],1);
  }
 }
 return m;
}
function queen(){
 const m=make();
 rings(m,[...BASE,[.22,.224],[.15,.273],[.107,.495],[.14,.582],[.23,.633],[.225,.691],
  [.155,.719],[.20,.779],[.283,.852],[.263,.886],[.207,.85]]);
 const bottom=RING.map(([x,y])=>vertex(m,x*.263,y*.263,.88));
 const top=RING.map(([x,y],i)=>vertex(m,x*(i%2?.24:.288),y*(i%2?.24:.288),i%2?.886:1.04));
 const inner=RING.map(([x,y])=>vertex(m,x*.15,y*.15,.863));
 for(let i=0;i<SEGMENTS;i++){
  const j=(i+1)%SEGMENTS;
  face(m,[bottom[i],bottom[j],top[j],top[i]]);
  face(m,[top[i],top[j],inner[j],inner[i]],2);
 }
 ball(m,.068,.95);
 return m;
}
function king(){
 const m=make();
 rings(m,[...BASE,[.234,.23],[.16,.28],[.113,.49],[.15,.62],[.242,.654],[.244,.706],
  [.155,.736],[.198,.797],[.246,.856],[.192,.917],[.146,.935]]);
 box(m,0,0,.106,.106,.925,1.175);
 box(m,0,0,.287,.099,1.037,1.113);
 box(m,0,0,.099,.287,1.037,1.113);
 return m;
}
function knight(){
 const m=make();
 rings(m,BASE);
 // Rounded extruded horse head; front (positive x) has a muzzle and brow,
 // the back has a mane and the two ears rise above the head.
 const outline=[[-.225,.17],[.225,.17],[.15,.31],[.045,.48],[.095,.60],[.255,.53],[.315,.577],
  [.30,.66],[.158,.792],[.103,.828],[.11,.97],[.016,.908],[-.045,.942],[-.083,.836],
  [-.193,.758],[-.248,.57],[-.275,.39]];
 const rs=[-.154,-.105,.105,.154].map((y,i)=>outline.map(([x,z])=>{
  const fillet=i===0||i===3;
  return vertex(m,x*(fillet?.87:1),y*(z>.75?.73:1),fillet?.53+(z-.53)*.92:z);
 }));
 face(m,rs[0]);face(m,rs[3].slice().reverse());
 for(let j=1;j<rs.length;j++)for(let i=0;i<outline.length;i++){
  const n=(i+1)%outline.length;
  face(m,[rs[j-1][i],rs[j][i],rs[j][n],rs[j-1][n]],i>=12?2:0);
 }
 for(const side of [-1,1])ball(m,.024,.747,.125,side*.116,1);
 return m;
}
const getMesh={p:pawn,r:rook,b:bishop,q:queen,k:king,n:knight};
const palette={w:[[242,222,184],[69,40,25],[197,158,109]],b:[[73,96,129],[10,16,29],[46,63,89]]};
const light=[-.50,-.40,.769];
let last=[],request=0,visible=false;
const forced=globalThis.matchMedia?.('(forced-colors: active)');

function paint(){
 request=0;
 const solid=viewport.classList.contains('chess-perspective')&&!forced?.matches;
 if(!solid||!board.offsetWidth){visible=false;last=[];viewport.classList.remove('chess-model-active');return;}
 const pieces=board.querySelectorAll('button.chess-square[data-piece][data-color]');
 if(!pieces.length){visible=false;last=[];viewport.classList.remove('chess-model-active');return;}
 const width=viewport.clientWidth,height=viewport.clientHeight,dpr=Math.min(globalThis.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 }
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 // CSS's scale() only scales x and y. Match its board plane, but also scale
 // model height so the pieces zoom uniformly with the grid.
 const transform=board.style.transform.replace(/scale\(\s*([\d.]+)\s*\)/,(_,n)=>'scale3d('+n+','+n+','+n+')');
 const M=new DOMMatrix(transform),originX=board.offsetWidth/2,originY=board.offsetHeight/2;
 const screenX=board.offsetLeft+originX,screenY=board.offsetTop+originY;
 const project=(x,y,z)=>{
  x-=originX;y-=originY;
  const w=M.m14*x+M.m24*y+M.m34*z+M.m44;
  return [screenX+(M.m11*x+M.m21*y+M.m31*z+M.m41)/w,
   screenY+(M.m12*x+M.m22*y+M.m32*z+M.m42)/w,
   (M.m13*x+M.m23*y+M.m33*z+M.m43)/w];
 };
 const scene=[],captures=[];
 for(const cell of pieces){
  const type=cell.dataset.piece,side=cell.dataset.color;
  if(!Object.hasOwn(getMesh,type)||!Object.hasOwn(palette,side))continue;
  const k=Math.min(cell.offsetWidth,cell.offsetHeight);
  let x=cell.offsetWidth/2,y=cell.offsetHeight/2;
  for(let el=cell;el&&el!==board;){
   x+=el.offsetLeft;y+=el.offsetTop;
   el=el.offsetParent;
   if(el){x+=el.clientLeft;y+=el.clientTop;}
  }
  const direction=(side==='w'?1:-1)*(board.hasAttribute('data-black-at-bottom')?-1:1);
  const model=meshes[type]??=(getMesh[type]());
  const points=model.vertices.map(([a,b,c])=>project(x+a*k*direction,y+b*k*direction,c*k));
  if(cell.classList.contains('capture')||cell.classList.contains('capture-victim')){
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(const [u,v] of points){left=Math.min(left,u);top=Math.min(top,v);right=Math.max(right,u);bottom=Math.max(bottom,v);}
   if(right>0&&left<width&&bottom>0&&top<height){
    const r=Math.max(5,Math.min(7,k*.14));
    const bx=Math.max(r+2,Math.min(width-r-2,right+r*.20));
    const by=Math.max(r+2,Math.min(height-r-2,top+Math.min(9,(bottom-top)*.22)+r*.10));
    captures.push([bx,by,r]);
   }
  }
  const footprint=RING.map(([a,b])=>project(x+(.35*a+.035)*k,y+(.37*b+.08)*k,0));
  path(footprint);ctx.fillStyle='rgba(12,21,34,.24)';ctx.fill();
  for(const f of model.faces){
   const points2=f.vertices.map(i=>points[i]);
   let area=0,z=0;
   for(let j=0;j<points2.length;j++){
    const [a,b,c]=points2[j],[d,e]=points2[(j+1)%points2.length];
    area+=a*e-d*b;z+=c;
   }
   if(area<.012)continue;
   const [a,b,c]=f.normal;
   const dp=(a*light[0]+b*light[1])*direction+c*light[2];
   const lit=.69+.35*dp+.14*Math.max(0,dp)**6;
   const rgb=palette[side][f.accent].map(v=>Math.max(0,Math.min(255,Math.round(v*lit))));
   scene.push({cell,p:points2,z:z/points2.length,fill:'rgb('+rgb.join(',')+')'});
  }
 }
 scene.sort((a,b)=>a.z-b.z);
 ctx.lineWidth=.52;ctx.lineJoin='round';
 for(const f of scene){path(f.p);ctx.fillStyle=ctx.strokeStyle=f.fill;ctx.fill();ctx.stroke();}
 // Screen-facing badges stay legible above the models at steep camera angles.
 // The canvas and badges stay pointer-transparent; the square remains the target.
 if(captures.length){
  const style=getComputedStyle(viewport);
  ctx.fillStyle=style.getPropertyValue('--chess-capture-fill').trim();
  ctx.strokeStyle=style.getPropertyValue('--chess-capture-ink').trim();
  ctx.lineWidth=1.25;ctx.lineCap='round';
  for(const [x,y,r] of captures){
   ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.stroke();
   const d=r*.41;
   ctx.beginPath();ctx.moveTo(x-d,y-d);ctx.lineTo(x+d,y+d);ctx.moveTo(x-d,y+d);ctx.lineTo(x+d,y-d);ctx.stroke();
  }
 }
 last=scene;visible=scene.length>0;
 viewport.classList.toggle('chess-model-active',visible);
}
function path(p){
 ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);
 for(let j=1;j<p.length;j++)ctx.lineTo(p[j][0],p[j][1]);
 ctx.closePath();
}
function repaint(){if(!request)request=requestAnimationFrame(paint);}
new MutationObserver(repaint).observe(board,{attributes:true,attributeFilter:['style'],childList:true});
let perspective=viewport.classList.contains('chess-perspective');
new MutationObserver(()=>{
 const next=viewport.classList.contains('chess-perspective');
 if(next!==perspective){perspective=next;repaint();}
}).observe(viewport,{attributes:true,attributeFilter:['class']});
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(repaint);observer.observe(viewport);observer.observe(board);}
else window.addEventListener('resize',repaint);
forced?.addEventListener?.('change',repaint);

function inside(p,x,y){
 let hit=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
// The DOM remains the accessible input target. A tap on an overhanging
// model selects its own square; legal destination squares win ties even
// when move hints are hidden.
// Camera's capture handler runs first and cancels taps following drags.
viewport.addEventListener('click',event=>{
 if(!visible||event.detail===0)return;
 const target=event.target.closest('button.chess-square');
 if(target&&(target.hasAttribute('data-legal-destination')||target.classList.contains('target')))return;
 const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
 for(let i=last.length-1;i>=0;i--){
  const f=last[i];
  if(!inside(f.p,x,y))continue;
  if(f.cell!==target&&f.cell.isConnected){event.preventDefault();event.stopImmediatePropagation();f.cell.click();}
  return;
 }
},{capture:true});
repaint();
})();
