const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const R=require('./rules.js'), S=require('./schlag-save.js'), db=require('./shared/saved-games.js');
function data(options={}){
 const config={id:'match1',rule:'capture',level:3,players:[
  {seat:0,name:'A',color:'#abcdef',cpu:false,host:0},
  {seat:2,name:'B',color:'#000000',cpu:false,host:1}
 ],...options};
 return {version:1,config,state:R.initial(config),local:0,view:3,auto:true,pending:null,batch:null,journal:[]};
}
function action(data,a){
 const {config,state}=data,n=R.apply(config,state,a);
 assert.ok(n);
 data.journal.push(R.historyEntry(config,state,n));data.state=n;return data;
}
test('local and multi-dice remote snapshots retain state, history and partial action batch',()=>{
 const local=data();local.local=-1;action(local,{t:'r',d:6});action(local,{t:'m',i:0});
 assert.deepEqual(S.validate(local).snapshot,local);
 const remote=data({dice:4,sides:21,quick:true});const base=remote.state,a={t:'w',ds:[1,4,10,21]};
 action(remote,a);remote.batch={base,actions:[a]};
 assert.deepEqual(S.validate(remote).snapshot,remote);
 remote.batch.actions[0]={t:'w',ds:[4,4,10,21]};assert.equal(S.validate(remote),null);
});
test('bad seat, dice, unsupported version and impossible piece position are rejected',()=>{
 for(const bad of [
  o=>{o.state.turn=42}, o=>{o.version=2}, o=>{o.config.sides=200},
  o=>{o.config.players[0].seat=-1}, o=>{o.state.pieces[0][0]=200}
 ]){const snapshot=data();bad(snapshot);assert.equal(S.validate(snapshot),null);}
});
test('imports make new IDs, keep stars, recalculate status and reject another project',()=>{
 const r={project:S.project,game:S.game,id:'match1-0',updated:1,pinned:true,finished:true,data:data()};
 const validators=new Map([[r.project+'/'+r.game,S.validate]]);
 const [a,b]=db.prepareImport(db.archive([r,r]),validators);
 assert.notEqual(a.id,r.id);assert.notEqual(a.id,b.id);assert.equal(a.pinned,true);
 assert.equal(a.finished,false);assert.equal(a.revision,0);
 assert.throws(()=>db.prepareImport(db.archive([r,{...r,project:'other-project'}]),validators));
});
test('individual CPU levels survive an archive; legacy parties retain the shared level',()=>{
 const snapshot=data();
 snapshot.config.players.push({seat:3,name:'CPU',color:'#ffffff',cpu:true,host:1});
 snapshot.state=R.initial(snapshot.config);
 assert.equal(S.validate(snapshot).snapshot.config.cpuLevels,undefined);
 snapshot.config.cpuLevels=[null,null,5];
 assert.deepEqual(S.validate(snapshot).snapshot.config.cpuLevels,[null,null,5]);
 snapshot.config.cpuLevels=[null,2,6];
 assert.equal(S.validate(snapshot),null);
});
