const fs=require('node:fs');
const out=process.argv[2]||'public';
fs.mkdirSync(out+'/docs/help',{recursive:true});
for(const f of ['index.html','style.css','rules.js','board-shapes.js','shake.js','qr-code.js','qr-reader.js','game.js','docs/help/topics.json'])fs.copyFileSync(f,out+'/'+f);
const read=f=>fs.readFileSync(f,'utf8');
const inline=src=>src.replace(/<\/script/gi,'<\\/script');
const script=f=>'<script>'+inline(read(f))+'</script>';
const setupScripts=/<script src="rules\.js"><\/script><script src="board-shapes\.js"><\/script><script src="game\.js(?:\?[^"]*)?"><\/script>/;
const source=read('schlag-mich-nicht.html');
if(!setupScripts.test(source))throw Error('Startskripte im Spiel-Einstieg fehlen');
const withStyles=source.replace(/<link rel="stylesheet" href="style\.css(?:\?[^"]*)?">/,()=>'<style>'+read('style.css')+'</style>');
const live=withStyles.replace(setupScripts,()=>['rules.js','board-shapes.js','game.js'].map(script).join(''));
if(/<script src=|rel="stylesheet"/.test(live))throw Error('Externe Abhängigkeit beim Spielstart');
fs.writeFileSync(out+'/schlag-mich-nicht.html',live);
const offline=withStyles
  .replace('<html lang="de">','<html lang="de" data-offline>')
  .replace(setupScripts,()=>['rules.js','board-shapes.js','shake.js','qr-code.js','qr-reader.js','game.js'].map(script).join(''))
  .replace('</head>',()=>'<script type="application/json" id="embedded-help">'+read('docs/help/topics.json').replace(/</g,'\\u003c')+'</script></head>');
if(/<script src=|rel="stylesheet"/.test(offline))throw Error('Externe Abhängigkeit im Offline-Build');
fs.writeFileSync(out+'/Schlag-mich-nicht.html',offline);
