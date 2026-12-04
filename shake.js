/* Detect an outward impulse and a return on a shared axis. Samples stay local. */
(function(root){
'use strict';
const axes=['x','y','z'];
const vector=a=>a&&axes.some(k=>Number.isFinite(a[k]))?axes.map(k=>Number.isFinite(a[k])?a[k]:0):null;
const minGap=35,maxGap=780,cooldown=420;
function create(onMotion=()=>{}){
 let gravity=null,nextGesture=0,lastTime=-Infinity,lastLinear=-Infinity;
 const peaks=[Array(6).fill(null),Array(6).fill(null)];
 return {
  reset(){gravity=null;lastTime=lastLinear=-Infinity;for(const bank of peaks)bank.fill(null);},
  sample(event,t){
   if(!Number.isFinite(t)||t<lastTime)return false;
   let a=vector(event.acceleration);
   const g=vector(event.accelerationIncludingGravity),dt=t-lastTime;
   if(!a&&!g)return false;
   if(dt>maxGap){for(const bank of peaks)bank.fill(null);gravity=null;}
   lastTime=t;
   let fallback=null;
   if(g){
    if(gravity){
     fallback=g.map((v,i)=>v-gravity[i]);
     const blend=1-Math.exp(-Math.min(dt,100)/125);
     gravity=gravity.map((v,i)=>v+blend*fallback[i]);
    }else gravity=g;
   }
   if(a&&Math.hypot(...a)>=.8)lastLinear=t;
   // Some devices provide all-zero linear values but a live gravity-inclusive stream.
   const useFallback=!a||!!fallback&&t-lastLinear>180;
   if(useFallback)a=fallback;
   if(!a)return false;
   const mag=Math.hypot(...a);
   if(mag>=(useFallback?3.8:3))onMotion(mag,useFallback);
   if(t<nextGesture)return false;
   const bank=peaks[+useFallback],start=useFallback?5.8:4.7,reverse=useFallback?4.1:3.2;
   for(let axis=0;axis<3;axis++){
    const abs=Math.abs(a[axis]),side=axis*2+Number(a[axis]>0);
    if(mag<reverse||abs<reverse*.78||abs<mag*.48)continue;
    const opposite=bank[side^1];
    if(opposite!==null&&t-opposite>=minGap&&t-opposite<=maxGap){
     nextGesture=t+cooldown;for(const b of peaks)b.fill(null);return true;
    }
    // A very fast rebound isn't a return, and must not arm a second gesture.
    if(opposite!==null&&t-opposite<minGap)continue;
    if(mag>=start&&abs>=start*.78&&(bank[side]===null||t-bank[side]>maxGap))bank[side]=t;
   }
   return false;
  }
 };
}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchlagShake=api;
})(globalThis);
