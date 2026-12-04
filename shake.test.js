const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('./shake');
const a=(x,y=0,z=0)=>({acceleration:{x,y,z}});
const g=(x,y=0,z=9.8)=>({acceleration:null,accelerationIncludingGravity:{x,y,z}});
test('one gentle outward pulse and a weaker return roll once on any axis',()=>{
 for(const a1 of [a(6.5),a(0,-6.5),a(0,0,6.5),a(4,4,4)]){
  for(const gap of [40,110,550]){
   const s=create();
   const back={acceleration:Object.fromEntries(Object.entries(a1.acceleration).map(([k,v])=>[k,-.75*v]))};
   assert.equal(s.sample(a1,100),false);
   assert.equal(s.sample(back,100+gap),true);
   assert.equal(s.sample(a1,200+gap),false);
   assert.equal(s.sample(back,300+gap),false);
  }
 }
});
test('isolated, same-direction, small, sideways or too-slow motions do not roll',()=>{
 const s=create();
 assert.equal(s.sample(a(7),0),false);
 assert.equal(s.sample(a(8),110),false);
 assert.equal(s.sample(a(-3),220),false);
 assert.equal(s.sample(a(0,14),400),false);
 assert.equal(s.sample(a(-8),900),false);
});
test('a brief impact rebound is ignored; cooldown survives pausing but not indefinitely',()=>{
 const s=create();
 assert.equal(s.sample(a(14),100),false);
 assert.equal(s.sample(a(-20),110),false);
 assert.equal(s.sample(a(-8),170),true);
 s.reset();
 assert.equal(s.sample(a(-20),430),false);
 assert.equal(s.sample(a(20),530),false);
 assert.equal(s.sample(a(8),690),false);
 assert.equal(s.sample(a(-6),760),true);
});
test('late, invalid and mixed-source samples never combine into a shake',()=>{
 const s=create();
 assert.equal(s.sample(a(9),100),false);
 assert.equal(s.sample(a(-9),90),false);
 assert.equal(s.sample(a(-9),NaN),false);
 assert.equal(s.sample(g(0),200),false);
 assert.equal(s.sample(g(-10),220),false);
 assert.equal(s.sample(a(9),300),false);
 assert.equal(s.sample(a(-8),1000),false);
});
test('gravity fallback rejects steady tilt and detects a single round trip at different sensor rates',()=>{
 for(const dt of [16,33,66]){
  const s=create();
  for(let i=0;i<30;i++){
   const angle=i/60;
   assert.equal(s.sample(g(Math.sin(angle)*9.8,0,Math.cos(angle)*9.8),i*dt),false);
  }
  for(let i=30;i<40;i++)assert.equal(s.sample(g(0),i*dt),false);
  assert.equal(s.sample(g(9),dt*40),false);
  assert.equal(s.sample(g(-7),dt*44),true);
 }
});
test('motion that should delay a pending roll is reported even during cooldown',()=>{
 let moving=0;
 const s=create(()=>moving++);
 assert.equal(s.sample(a(7),100),false);
 assert.equal(s.sample(a(-5),200),true);
 assert.equal(moving,2);
 assert.equal(s.sample(a(3.2),300),false);
 assert.equal(moving,3);
 assert.equal(s.sample(a(1),450),false);
 assert.equal(moving,3);
});
test('a gentler and slanted counter-motion counts when it clearly reverses one axis',()=>{
 const s=create();
 assert.equal(s.sample(a(4.9,1),100),false);
 assert.equal(s.sample(a(-3.3,4),220),true);
});
test('devices with only one available axis can still report a gesture',()=>{
 const s=create();
 const partial=z=>({acceleration:{x:null,y:null,z}});
 assert.equal(s.sample(partial(5),100),false);
 assert.equal(s.sample(partial(-3.6),200),true);
});
test('all-zero linear values do not hide an available gravity-inclusive gesture',()=>{
 const s=create();
 const badLinear=x=>({...g(x),acceleration:{x:0,y:0,z:0}});
 assert.equal(s.sample(badLinear(0),100),false);
 assert.equal(s.sample(badLinear(8),180),false);
 assert.equal(s.sample(badLinear(-5.4),260),true);
});
