const fs=require('node:fs');
const out=process.argv[2]||'public';
fs.mkdirSync(out+'/docs/help',{recursive:true});
for(const f of ['index.html','schlag-mich-nicht.html','style.css','rules.js','qr-code.js','qr-reader.js','game.js','docs/help/topics.json'])fs.copyFileSync(f,out+'/'+f);
const read=f=>fs.readFileSync(f,'utf8');
const inline=src=>src.replace(/<\/script/gi,'<\\/script');
const game=read('schlag-mich-nicht.html')
  .replace('<html lang="de">','<html lang="de" data-offline>')
  .replace(/<link rel="stylesheet" href="style\.css(?:\?[^"]*)?">/,()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+inline(read(src.split('?')[0]))+'</script>')
  .replace('</head>',()=>'<script type="application/json" id="embedded-help">'+read('docs/help/topics.json').replace(/</g,'\\u003c')+'</script></head>')
  .replace('<script>'+inline(read('game.js'))+'</script>',()=>'<script>'+inline(read('qr-reader.js'))+'</script><script>'+inline(read('game.js'))+'</script>');
if(/<script src=|rel="stylesheet"/.test(game))throw Error('Externe Abhängigkeit im Offline-Build');
fs.writeFileSync(out+'/Schlag-mich-nicht.html',game);
