/* A deliberate outward pulse and one reverse pulse make one shake. Samples stay local. */
(function(root){
'use strict';
const vector=a=>a&&[a.x,a.y,a.z].every(Number.isFinite)?[a.x,a.y,a.z]:null;
const minGap=35,maxGap=650,cooldown=500;
function create(onMotion=()=>{}){
 let gravity=null,peak=null,nextGesture=0,lastTime=-Infinity,source=null;
 return {
  reset(){gravity=peak=source=null;lastTime=-Infinity;},
  sample(event,t){
   if(!Number.isFinite(t)||t<lastTime)return false;
   let a=vector(event.acceleration);
   const g=a?null:vector(event.accelerationIncludingGravity);
   if(!a&&!g)return false;
   const kind=g?'gravity':'linear';
   if(kind!==source||t-lastTime>maxGap){
    peak=gravity=null;source=kind;
   }
   const dt=t-lastTime;
   lastTime=t;
   if(g){
    if(!gravity){gravity=g;return false;}
    a=g.map((v,i)=>v-gravity[i]);
    // Use elapsed time so the gravity filter behaves similarly at different sensor rates.
    const blend=1-Math.exp(-Math.min(dt,100)/125);
    gravity=gravity.map((v,i)=>v+blend*a[i]);
   }
   const mag=Math.hypot(...a);
   if(mag>=(g?3.8:3))onMotion();
   if(t<nextGesture)return false;
   if(peak&&t-peak.t>maxGap)peak=null;
   const start=g?7.2:6,reverse=g?5.8:4.5;
   if(peak&&mag>=reverse){
    const alignment=a.reduce((sum,v,i)=>sum+v*peak.a[i],0)/(mag*peak.mag);
    if(alignment<=-.63){
     if(t-peak.t<minGap)return false;
     nextGesture=t+cooldown;peak=null;return true;
    }
    // A longer pulse may have a clearer direction, but must not extend the gesture window.
    if(alignment>.55&&mag>peak.mag){peak={t:peak.t,a,mag};}
   }else if(!peak&&mag>=start){
    peak={t,a,mag};
   }
   return false;
  }
 };
}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchlagShake=api;
})(globalThis);
