const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('./shake');
const a=(x,y=0,z=0)=>({acceleration:{x,y,z}});
const g=(x,y=0,z=9.8)=>({acceleration:null,accelerationIncludingGravity:{x,y,z}});
test('isolated, same-direction, small and too-slow motions do not roll',()=>{
 const s=create();
 assert.equal(s.sample(a(14),0),false);
 assert.equal(s.sample(a(14),110),false);
 assert.equal(s.sample(a(-3),220),false);
 assert.equal(s.sample(a(-16),600),false);
});
test('opposite pulses trigger once, with a cooldown that survives a pause',()=>{
 const s=create();
 assert.equal(s.sample(a(14),100),false);
 assert.equal(s.sample(a(-20),110),false);
 assert.equal(s.sample(a(-20),250),true);
 s.reset();
 assert.equal(s.sample(a(-20),430),false);
 assert.equal(s.sample(a(20),530),false);
 assert.equal(s.sample(a(20),1450),false);
 assert.equal(s.sample(a(-20),1550),true);
});
test('gravity fallback rejects steady tilt and nulls, detects a deliberate shake',()=>{
 const s=create();
 for(let i=0;i<30;i++){
  const angle=i/60;
  assert.equal(s.sample(g(Math.sin(angle)*9.8,0,Math.cos(angle)*9.8),i*20),false);
 }
 assert.equal(s.sample({acceleration:{x:null,y:null,z:null}},625),false);
 assert.equal(s.sample(g(18),710),false);
 assert.equal(s.sample(g(-17),830),true);
});
