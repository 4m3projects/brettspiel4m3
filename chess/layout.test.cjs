const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=process.argv[2]||'public';
const read=f=>fs.readFileSync(path.join(out,f),'utf8');
const schlag=read('schlag-mich-nicht.html');
const chess=read('schach.html');
const pick=(s,re)=>{const a=s.match(re);assert.ok(a);return a[0];};
function shape(s){
 return s.replace(/id="(?:chess-)?(history|end|settings|download|full|share|dock-scan|resume-saves)"/g,'id="$1"');
}
for(const block of [/<header class="bar" id="top">[^]*?<\/header>/,/<footer class="dock game-dock">[^]*?<\/footer>/]){
 assert.equal(shape(pick(schlag,block)),shape(pick(chess,block)));
}
const dockStart=/<button[^>]+class="dock-start"[^>]+data-dock-start[^>]+hidden>Start<\/button>/;
for(const file of ['schach.html','schlag-mich-nicht.html','Schach.html','Schlag-mich-nicht.html']){
 const html=read(file);
 assert.match(html,dockStart);
 assert.match(html,/<button[^>]+data-dock-source/);
 assert.match(html,/shortcut\.addEventListener\("click"/);
}
const camera=/<div id="camera-tools"[^]*?<div class="camera-zoom"[^]*?<\/div>\s*<\/div>/;
assert.equal(pick(chess,camera),pick(schlag,camera));
const setupShortcuts=/<button[^>]+id="(?:chess-)?resume-saves"[^>]*>[^<]+<\/button>/;
assert.equal(shape(pick(chess,setupShortcuts)),shape(pick(schlag,setupShortcuts)));

function assertCoach(s){
 const turnRow=pick(s,/<div class="turn-line">[^]*?<details id="chess-capture-aids"/);
 assert.match(turnRow,/<button[^>]*id="chess-coach-start"/);
 assert.match(turnRow,/<button[^>]*id="chess-coach-move" hidden/);
}
assertCoach(chess);
const order=(s,ids)=>ids.map(id=>s.indexOf('id="'+id+'"')).every((n,i,a)=>n>=0&&(i===0||n>a[i-1]));
assert.ok(order(chess,['chess-mode','chess-start','chess-resume-saves','view2','view3','chess-board','camera-tools','game-bottom','chess-tray','chess-settings','chess-download','chess-full','chess-dock-scan','chess-share']));
for(const file of ['Schach.html','Schlag-mich-nicht.html']){
 const offline=read(file);
 assert.ok(offline.includes('data-offline'));
 assert.ok(offline.includes('QR Model 2 encoder'));
 assert.ok(offline.includes('jsQR'));
 assert.match(offline,setupShortcuts);
 assert.ok(offline.includes('4m3-offline-game-saves'));
 if(file==='Schach.html'){
  assertCoach(offline);
  assert.ok(offline.includes('chess-model-canvas'));
  assert.ok(offline.includes('chess-piece-picker'));
 }
 assert.doesNotMatch(offline,/<script src=|rel="stylesheet"/);
}
console.log('Shared top/footer/camera markup, ordered actions, and bundled QR source in both offline games.');
for(const [online,offline,id] of [['schach.html','Schach.html','chess-mode'],['schlag-mich-nicht.html','Schlag-mich-nicht.html','setup-mode']]){
 const choices=file=>fs.readFileSync(path.join(out,file),'utf8').match(new RegExp('<select id="'+id+'">([^]*?)</select>'))[1];
 assert.match(choices(online),/value="qr"/);
 assert.match(choices(online),/value="online"/);
 assert.match(choices(offline),/value="qr"/);
 assert.doesNotMatch(choices(offline),/value="online"/);
}
