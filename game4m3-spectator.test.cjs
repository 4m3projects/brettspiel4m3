const assert=require('node:assert/strict');
const test=require('node:test');
const S=require('./game4m3-spectator.js');
const gameId='1728394056', watchKey='a'.repeat(64), token='b'.repeat(64), game='schlag';
const ok=o=>new Response(JSON.stringify(o),{status:200,headers:{'Content-Type':'application/json'}});
const checkProjection=o=>Object.keys(o).length===1&&Number.isInteger(o.step);
function fake(){
 const calls=[];
 let snapshot=null;
 let gameIdOut=gameId;
 return {calls,
  get snapshot(){return snapshot;},
  set snapshot(next){snapshot=next;},
  set gameIdOut(next){gameIdOut=next;},
  async fetchImpl(url,opts){
   assert.equal(url,'https://api.game4m3.net/');
   assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.cache,'no-store');
   const b=JSON.parse(opts.body);
   calls.push([b,opts.headers]);
   if(b.action==='snapshot'){
    assert.equal(opts.headers['X-Game4M3-Token'],token);
    assert.deepEqual(Object.keys(b).sort(),['action','data','gameId','through']);
    snapshot={through:b.through,data:b.data};
    return ok({through:b.through});
   }
   assert.deepEqual(b,{action:'watch',gameId,watchKey,after:0});
   assert.equal(opts.headers['X-Game4M3-Token'],undefined);
   return ok({gameId:gameIdOut,players:3,joined:3,ready:true,spectator:true,
    next:5,behind:false,snapshot,messages:[{id:2,from:1,data:'deliberately ignored'}]});
  }
 };
}
function fac(s,secret=S.newKey(),validate=checkProjection){
 return {writer:S.host({game,gameId,token,secret,fetchImpl:s.fetchImpl}),
  reader:S.viewer({game,gameId,watchKey,secret,fetchImpl:s.fetchImpl,validate}),secret};
}
test('invite stays in the fragment, never contains a player token, and is game-specific',()=>{
 const secret=S.newKey(),base='https://4m3projects.github.io/brettspiel4m3/schlag-mich-nicht.html?lang=de';
 const u=new URL(S.createInvite(game,base,gameId,watchKey,secret));
 assert.equal(u.search,'?lang=de');assert(!u.href.includes(token));
 assert.deepEqual(S.parseInvite(game,u.hash),{gameId,watchKey,secret});
 assert.equal(S.parseInvite('chess',u.hash),null);
 assert.equal(S.parseInvite(game,u.hash+'.x'),null);
 assert.equal(S.parseInvite(game,u.hash.slice(0,-1)),null);
 assert.throws(()=>S.createInvite(game,'http://example.test/',gameId,watchKey,secret),{code:'spectator_invalid_invite'});
});
test('capability probe is explicit and handles v1 and v2',async()=>{
 for(const [version,features,expected] of [
  [1,['relay'],{supported:false,earlyStart:false}],
  [2,['earlyStart','spectate','snapshot'],{supported:true,earlyStart:true}],
  [2,['spectate'],{supported:false,earlyStart:false}],
 ]){
  assert.deepEqual(await S.features({fetchImpl:async(u,r)=>{
   assert.equal(r.method,undefined);assert.equal(r.body,undefined);
   return ok({ok:true,api:'game4m3-relay',version,features});
  }}),expected);
 }
});
test('authenticated encrypted projection is independent of moves; no writes from viewer',async()=>{
 const s=fake(),{writer,reader,secret}=fac(s);
 assert.equal((await reader.read()).updated,false);
 await writer.publish(1,{step:5});
 const wire=s.snapshot.data;
 for(const value of [secret,'step',watchKey,token])assert(!wire.includes(value));
 const result=await reader.read();
 assert.deepEqual(result,{ready:true,players:3,joined:3,behind:false,updated:true,through:1,snapshot:{step:5}});
 assert.equal((await reader.read()).updated,false);
 assert.notEqual(wire,(await writer.publish(1,{step:5}),s.snapshot.data));
 assert.equal((await reader.read()).updated,true);
 assert.deepEqual(s.calls.map(([b])=>b.action),['watch','snapshot','watch','watch','snapshot','watch']);
});
test('snapshot tag binds room, game, cursor and encryption secret',async()=>{
 const s=fake(),{writer,reader,secret}=fac(s);
 await writer.publish(2,{step:6});
 const good=s.snapshot;
 s.snapshot={...good,through:3};
 await assert.rejects(reader.read(),{code:'spectator_invalid_payload'});
 s.snapshot=good;
 await assert.rejects(fac(s).reader.read(),{code:'spectator_invalid_payload'});
 const differentGame=S.viewer({game:'chess',gameId,watchKey,secret,fetchImpl:s.fetchImpl,validate:checkProjection});
 await assert.rejects(differentGame.read(),{code:'spectator_invalid_payload'});
 assert.equal((await reader.read()).snapshot.step,6);
 s.gameIdOut='1999999999';
 await assert.rejects(reader.read(),{code:'spectator_invalid_response'});
});
test('rejects invalid projected game data without consuming revision and ignores stale revisions',async()=>{
 const s=fake(),{writer,reader}=fac(s);
 await writer.publish(1,{step:'not a number'});
 await assert.rejects(reader.read(),{code:'spectator_invalid_projection'});
 await writer.publish(1,{step:1});
 assert((await reader.read()).updated);
 const old=s.snapshot;
 await writer.publish(2,{step:2});
 assert((await reader.read()).updated);
 s.snapshot=old;
 assert(!(await reader.read()).updated);
 await assert.rejects(writer.publish(1,{step:1}),{code:'spectator_stale_snapshot'});
});
test('malformed, oversized and concurrent host requests do not reach server',async()=>{
 let resolve,requests=0;
 const {writer}=fac({fetchImpl:async()=>{requests++;return new Promise(r=>{resolve=r;});}});
 await assert.rejects(writer.publish(1,{step:'x'.repeat(7000)}),{code:'spectator_snapshot_too_large'});
 await assert.rejects(writer.publish(1,null),{code:'spectator_invalid_payload'});
 assert.equal(requests,0);
 const running=writer.publish(1,{step:7});
 await assert.rejects(writer.publish(1,{step:7}),{code:'spectator_request_in_flight'});
 while(!resolve)await new Promise(r=>setImmediate(r));
 resolve(ok({through:1}));await running;
 assert.equal(requests,1);
});
test('expired link and 429 produce bounded errors without server-supplied secrets',async()=>{
 for(const [status,header,server,expected] of [
  [404,null,'game_or_access_unknown','game_or_access_unknown'],
  [429,'99',watchKey,'spectator_http_error']
 ]){
  const r=fac({fetchImpl:async()=>new Response(JSON.stringify({error:server}),{
   status,headers:header?{'Retry-After':header}:{}
  })}).reader;
  await assert.rejects(r.read(),e=>e.code===expected&&e.status===status&&e.retryAfter===(header?60:0)&&!String(e).includes(watchKey));
 }
});
test('caller cancellation does not expose a credential',async()=>{
 const r=fac({fetchImpl:async(u,opts)=>{
  if(opts.signal.aborted)throw new DOMException('Aborted','AbortError');
  return new Promise((ok,no)=>opts.signal.addEventListener('abort',()=>no(new DOMException('Aborted','AbortError')),{once:true}));
 }}).reader;
 const c=new AbortController(),pending=r.read({signal:c.signal});c.abort();
 await assert.rejects(pending,{code:'spectator_request_cancelled'});
});
