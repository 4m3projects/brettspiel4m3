const assert=require('node:assert/strict');
const test=require('node:test');
const L=require('./shared/local-players.js');
function memory(value){
 return {raw:value,getItem(k){assert.equal(k,L.key);return this.raw;},setItem(k,v){assert.equal(k,L.key);this.raw=v;}};
}
test('shared roster keeps indexed blanks, validates fields and limits the number of seats',()=>{
 const source=memory(JSON.stringify({version:1,players:[null,{name:'  Ben  ',figure:'andy'},,{name:' '+ 'A'.repeat(30)+' ',figure:'https://example.com/o.webp'},...Array(20).fill({})]}));
 const roster=L.read(source);
 assert.deepEqual(roster.slice(0,4),[{name:'',figure:''},{name:'Ben',figure:'andy'},{name:'',figure:''},{name:'A'.repeat(26),figure:''}]);
 assert.equal(roster.length,8);
 assert.deepEqual(L.decode('null'),[]);
 assert.deepEqual(L.decode('not json'),[]);
 assert.deepEqual(L.decode(JSON.stringify({version:2,players:[{name:'Ada'}]})),[]);
});
test('only a wholly empty first seat falls back to personal profile',()=>{
 const p={name:'Profil',figure:'jens'};
 assert.deepEqual(L.defaults([],0,p),p);
 assert.deepEqual(L.defaults([],1,p),{name:'',figure:''});
 assert.deepEqual(L.defaults([{name:'Ada',figure:''}],0,p),{name:'Ada',figure:''});
 assert.deepEqual(L.defaults([{name:'',figure:'andy'}],0,p),{name:'',figure:'andy'});
});
test('saving a short roster retains remaining seats; offline cannot erase unavailable art',()=>{
 const storage=memory(JSON.stringify({version:1,players:[{name:'A',figure:'jens'},{name:'B',figure:'andy'},null,{name:'D',figure:'isa'}]}));
 assert.equal(L.remember([{name:' Neu ',figure:''},{name:'B2',figure:'kai'}],false,storage),true);
 assert.deepEqual(L.read(storage),[{name:'Neu',figure:''},{name:'B2',figure:'kai'},{name:'',figure:''},{name:'D',figure:'isa'}]);
 assert.equal(L.remember([{name:'Offline A'},{name:'Offline B'}],true,storage),true);
 assert.equal(L.read(storage)[1].figure,'kai');
 assert.equal(L.read(storage)[3].name,'D');
 assert.equal(L.remember([{name:'Nur eine Person'}],false,storage),false);
 assert.equal(L.remember([{name:'X'},{name:'Y'}],false,{getItem(){throw Error();},setItem(){throw Error();}}),false);
});
test('a valid different schema version is never overwritten by a local game',()=>{
 const snapshot=JSON.stringify({version:2,players:[{name:'Ada'}],custom:'preserve'});
 const unknown=memory(snapshot);
 assert.equal(L.remember([{name:'Ben'},{name:'Cara'}],false,unknown),false);
 assert.equal(unknown.raw,snapshot);
 const broken=memory('not JSON');
 assert.equal(L.remember([{name:'Ben'},{name:'Cara'}],false,broken),true);
 assert.equal(L.read(broken)[0].name,'Ben');
});

test('an unavailable implicit figure survives a name update, but an explicit clear removes it',()=>{
 const snapshot=[{name:'Ada',figure:'future-team-member'},{name:'Ben',figure:'fox'},...Array(5).fill(null),{name:'Hana',figure:'isa'}];
 const storage=memory(JSON.stringify({version:1,players:snapshot}));
 assert.equal(L.remember([{name:'Ada neu'},{name:'Ben',figure:'fox'}],false,storage),true);
 assert.deepEqual(L.read(storage)[0],{name:'Ada neu',figure:'future-team-member'});
 assert.equal(L.remember([{name:'Ada neu',figure:''},{name:'Ben',figure:'fox'}],false,storage),true);
 assert.deepEqual(L.read(storage)[0],{name:'Ada neu',figure:''});
 assert.deepEqual(L.read(storage)[1],snapshot[1]);
 assert.deepEqual(L.read(storage)[7],snapshot[7]);
});

test('reusable profiles validate IDs, normalize names, preserve unknown figure IDs and never write',()=>{
 const data={version:1,profiles:[
  {id:'isa',name:' Isa ',figure:'future-portrait'},
  {id:'isa',name:'Duplicate',figure:'jens'},
  {id:'bad id',name:'Invalid'},
  {id:'__self__',name:'Not the personal profile'},
  {id:'blank',name:'\t'},
  {id:'andy',name:'Andy',figure:'/anything.webp'}
 ]};
 const storage={getItem(key){assert.equal(key,L.profilesKey);return JSON.stringify(data);},setItem(){throw Error('must not write');}};
 assert.deepEqual(L.profiles(storage),[{id:'isa',name:'Isa',figure:'future-portrait'},{id:'andy',name:'Andy',figure:''}]);
 assert.deepEqual(L.profiles({getItem(){throw Error();}}),[]);
 assert.deepEqual(L.profileOptions(null,{getItem(){return '{"version":2,"profiles":[]}';}}),[]);
});
test('reusable lineup follows central priority before falling back to numbered seats',()=>{
 const own={name:'Jens',figure:'jens'};
 const profiles=[{id:'isa',name:'Isa',figure:'isa'},{id:'andy',name:'Andy',figure:'andy'}];
 const storage=order=>({getItem(){return JSON.stringify({version:1,profiles,order});}});
 const roster=[{name:'Previous first',figure:''},{name:'Previous second',figure:''},null,{name:'Hana',figure:'fox'}];
 assert.deepEqual(L.lineup(roster,2,own,storage()).map(x=>x.id),['__self__','isa']);
 assert.deepEqual(L.lineup(roster,2,null,storage()).map(x=>x.id),['isa','andy']);
 const prioritized=L.lineup(roster,4,own,storage(['isa','unknown','isa','__self__']));
 assert.deepEqual(prioritized.map(x=>x.id),['isa','__self__','andy','']);
 assert.equal(prioritized[3].name,'Hana');
 assert.deepEqual(L.lineup(roster,2,null,storage(['__self__','andy'])).map(x=>x.id),['andy','isa']);
 assert.deepEqual(L.lineup(roster,2,null,{getItem:()=>null}).map(x=>x.name),['Previous first','Previous second']);
});
