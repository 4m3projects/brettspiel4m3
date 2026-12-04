/* Detect a short back-and-forth shake, never a single bump. All samples stay local. */
(function(root){
'use strict';
const vector=a=>a&&[a.x,a.y,a.z].every(Number.isFinite)?[a.x,a.y,a.z]:null;
function create(){
 let gravity=null,peak=null,nextGesture=0;
 const threshold=10.5, minGap=40, maxGap=460;
 return {
  reset(){gravity=peak=null;},
  sample(event,t){
   let a=vector(event.acceleration);
   const g=a?null:vector(event.accelerationIncludingGravity);
   if(!a&&g){
    if(!gravity){gravity=g;return false;}
    a=g.map((v,i)=>v-gravity[i]);
    gravity=gravity.map((v,i)=>v+.16*a[i]);
   }
   if(!a||!Number.isFinite(t)||t<nextGesture)return false;
   if(peak&&t-peak.t>maxGap)peak=null;
   const mag=Math.hypot(...a);
   if(mag<threshold)return false;
   if(peak){
    const dot=a.reduce((sum,v,i)=>sum+v*peak.a[i],0)/(mag*peak.mag);
    if(dot<-.52){
     if(t-peak.t<minGap)return false;
     nextGesture=t+1150;peak=null;return true;
    }
    if(dot>.5)return false;
   }
   peak={t,a,mag};return false;
  }
 };
}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchlagShake=api;
})(globalThis);
