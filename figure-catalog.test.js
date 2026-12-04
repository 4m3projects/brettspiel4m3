const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const figures=JSON.parse(readFileSync(join(process.env.FOURM3_FIGURES_DIR||'../4m3projects.github.io/spiele-assets/figuren','katalog.json'),'utf8'));
const matches=(category,gender)=>Object.values(figures).filter(f=>f.category===category&&f.gender===gender);
test('existing pairs share a category but retain IDs and distinct filter values',()=>{
 for(const [a,b] of [['job-doctor','job-doctor-woman'],['job-electrician','job-electrician-woman'],['job-carpenter-man','job-carpenter']]){
  assert.equal(figures[a].category,'jobs');assert.equal(figures[b].category,'jobs');
  assert.equal(figures[a].gender,'male');assert.equal(figures[b].gender,'female');
  assert.equal(figures[a].file,a+'.svg');assert.equal(figures[b].file,b+'.svg');
 }
});
test('children share a category; grammatical gender does not label neutral characters',()=>{
 assert.ok(matches('children','female').length>0);assert.ok(matches('children','male').length>0);
 assert.equal(figures['girl-hearing-aid'].gender,'female');assert.equal(figures['boy-long-hair'].gender,'male');
 for(const id of ['fox','owl','grin','space-robot','fantasy-dragon'])assert.equal(figures[id].gender,'neutral');
 assert.ok(matches('sports','male').length>0);assert.ok(matches('sports','female').length>0);
 assert.equal(figures.jens.file,'jens.webp');assert.equal(figures.isa.file,'isa.webp');
});
