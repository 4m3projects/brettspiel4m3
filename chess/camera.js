(function(){
'use strict';
const $=id=>document.getElementById(id);
const view=$('chess-viewport'),board=$('chess-board');
let state={view:2,x:0,y:0,turn:0,tilt:32,zoom:1};
let timer,repeat,keyButton,held=false,ignoreButton=null,suppressGestureUntil=0;
const pointers=new Map();
let previous=null,dragged=false;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
// Only the part of the scaled board larger than the clipping box can be panned.
// Both boxes are centered before the transform, including on viewport resize.
const overflow=(boardSize,boxSize)=>Math.max(0,(boardSize*state.zoom-boxSize)/2);
function paint(){
 const flat=state.view===2;
 const maxX=flat?overflow(board.offsetWidth,view.clientWidth):0;
 const maxY=flat?overflow(board.offsetHeight,view.clientHeight):0;
 if(flat){state.x=clamp(state.x,-maxX,maxX);state.y=clamp(state.y,-maxY,maxY);}
 view.classList.toggle('chess-flat',flat);
 view.classList.toggle('chess-page-scroll',flat&&maxX===0&&maxY===0);
 for(const id of ['rotate-left','rotate-right'])$(id).disabled=flat&&maxX===0;
 for(const id of ['camera-up','camera-down'])$(id).disabled=flat&&maxY===0;
 const {view:mode,x,y,turn,tilt,zoom}=state;
 board.style.transform=mode===2?'translate('+x+'px,'+y+'px) scale('+zoom+')':
  'translate('+x+'px,'+y+'px) perspective(760px) rotateX('+tilt+'deg) rotateZ('+turn+'deg) scale('+zoom+')';
 view.classList.toggle('chess-perspective',mode===3);
 $('view2').setAttribute('aria-pressed',String(mode===2));$('view3').setAttribute('aria-pressed',String(mode===3));
 $('rotate-left').textContent=mode===2?'←':'↶';$('rotate-right').textContent=mode===2?'→':'↷';
 $('zoom-level').textContent=Math.round(zoom*100)+' %';
 $('zoom-out').disabled=zoom<=.7;$('zoom-in').disabled=zoom>=2;
 const t=globalThis.SchlagI18n.t;
 for(const [id,key] of [['rotate-left',mode===2?'Brett nach links schieben':'Brett nach links drehen'],['rotate-right',mode===2?'Brett nach rechts schieben':'Brett nach rechts drehen'],['camera-up',mode===2?'Brett nach oben schieben':'Brett nach oben neigen'],['camera-down',mode===2?'Brett nach unten schieben':'Brett nach unten neigen']]){
  $(id).setAttribute('aria-label',t(key));$(id).title=t(key);
 }
}
function home(mode=state.view){
 state={view:mode,x:0,y:0,turn:0,tilt:32,zoom:1};paint();
}
function move(dx,dy){
 if(state.view===2){state.x+=dx*16;state.y+=dy*16;}
 else{state.turn+=dx*12;state.tilt=clamp(state.tilt+dy*7,8,66);}
 paint();
}
function zoomBy(amount){state.zoom=clamp(state.zoom+amount,.7,2);paint();}
function stopHold(){
 clearTimeout(timer);clearInterval(repeat);
 if(held&&keyButton){const last=keyButton;ignoreButton=last;setTimeout(()=>{if(ignoreButton===last)ignoreButton=null;},300);}
 keyButton=null;held=false;
}
function repeatable(button,action){
 button.addEventListener('pointerdown',event=>{
  if(event.button!==0||button.disabled)return;
  stopHold();keyButton=button;button.setPointerCapture?.(event.pointerId);
  timer=setTimeout(()=>{held=true;action();repeat=setInterval(action,90);},340);
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,stopHold);
 button.addEventListener('click',e=>{if(ignoreButton===button&&e.detail){ignoreButton=null;return;}action();});
}
for(const [id,action] of [['rotate-left',()=>move(-1,0)],['rotate-right',()=>move(1,0)],['camera-up',()=>move(0,-1)],['camera-down',()=>move(0,1)],['zoom-out',()=>zoomBy(-.1)],['zoom-in',()=>zoomBy(.1)]])repeatable($(id),action);
$('camera-home').onclick=()=>home();$('zoom-level').onclick=()=>{state.zoom=1;paint();};
$('view2').onclick=()=>home(2);$('view3').onclick=()=>home(3);
window.addEventListener('blur',stopHold);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHold();});
document.addEventListener('schlag-languagechange',paint);
if(typeof ResizeObserver==='function')new ResizeObserver(paint).observe(view);
else window.addEventListener('resize',paint);
view.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomBy(e.deltaY<0?.08:-.08);},{passive:false});
view.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===1){previous={x:e.clientX,y:e.clientY};dragged=false;}
 if(pointers.size===2){const [a,b]=[...pointers.values()];previous={dist:Math.hypot(a.x-b.x,a.y-b.y)};dragged=true;}
});
window.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size>=2){
  const [a,b]=[...pointers.values()],dist=Math.hypot(a.x-b.x,a.y-b.y);
  if(previous?.dist>0)state.zoom=clamp(state.zoom*dist/previous.dist,.7,2);
  previous={dist};paint();return;
 }
 if(!previous||previous.dist!==undefined){previous={x:e.clientX,y:e.clientY};return;}
 const dx=e.clientX-previous.x,dy=e.clientY-previous.y;
 if(!dragged&&Math.hypot(dx,dy)<7)return;
 dragged=true;
 if(state.view===2){state.x+=dx;state.y+=dy;}
 else{state.turn+=dx*.55;state.tilt=clamp(state.tilt+dy*.38,8,66);}
 previous={x:e.clientX,y:e.clientY};paint();
});
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{
 if(!pointers.delete(e.pointerId))return;
 if(dragged)suppressGestureUntil=performance.now()+360;
 if(!pointers.size)previous=null;
});
view.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<suppressGestureUntil){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
// A single set of controls: put it beside the board on a wide screen and
// restore its original positions for the usual narrow-screen layout.
if(typeof window.matchMedia==='function'&&typeof MutationObserver==='function'){
 const desktop=window.matchMedia('(min-width:930px) and (min-height:480px)');
 const play=$('chess-play'),top=$('top'),bottom=$('game-bottom'),tray=$('chess-tray');
 const rail=document.createElement('div');
 rail.className='chess-desktop-rail';
 const controls=[play.querySelector('.game-head'),$('chess-players'),$('camera-tools'),$('chess-remote'),
  $('chess-online-status'),$('chess-game-status')];
 const original=new Map([...controls,tray].map(node=>{
  const position=document.createComment('chess play control');
  node.before(position);return [node,position];
 }));
 let desktopOn=false;
 const phoneLayout=BoardPhoneLayout.create(play,view,tray,()=>{resizeDesktopRail();paint();});
 function resizeDesktopRail(){
  const root=document.documentElement;
  root.style.setProperty('--chess-top-height',Math.ceil(top.getBoundingClientRect().height)+'px');
  root.style.setProperty('--game-bottom-height',Math.ceil(bottom.getBoundingClientRect().height)+'px');
 }
 function placeControls(){
  const phone=BoardPhoneLayout.media.matches&&!play.hidden;
  if(!phone)phoneLayout(false);
  const next=desktop.matches&&!play.hidden&&!phone;
  if(next===desktopOn){if(phone)phoneLayout(true);resizeDesktopRail();return;}
  const focus=document.activeElement;
  desktopOn=next;
  if(next){
   rail.append(...controls);play.prepend(rail);play.append(tray);
  }else{
   for(const [node,position] of original)position.after(node);
   rail.remove();
  }
  document.body.classList.toggle('chess-desktop-play',next);
  if(phone)phoneLayout(true);
  resizeDesktopRail();paint();
  if(focus?.isConnected&&document.activeElement!==focus)focus.focus({preventScroll:true});
 }
 desktop.addEventListener('change',placeControls);
 BoardPhoneLayout.media.addEventListener('change',placeControls);
 new MutationObserver(placeControls).observe(play,{attributes:true,attributeFilter:['hidden']});
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(resizeDesktopRail);
  observer.observe(top);observer.observe(bottom);
 }else window.addEventListener('resize',resizeDesktopRail);
 placeControls();
}
globalThis.ChessView={home,paint};
paint();
})();
