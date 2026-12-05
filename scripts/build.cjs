const fs=require('node:fs');
const path=require('node:path');
const out=process.argv[2]||'public';
fs.mkdirSync(out+'/docs/help',{recursive:true});
fs.mkdirSync(out+'/shared',{recursive:true});
fs.copyFileSync('shared/game4m3-relay.js',out+'/shared/game4m3-relay.js');
fs.copyFileSync('shared/game4m3-profile.js',out+'/shared/game4m3-profile.js');
fs.copyFileSync('schlag-relay.js',out+'/schlag-relay.js');
for(const f of ['i18n.js','style.css','rules.js','board-shapes.js','shake.js','qr-code.js','qr-reader.js','game.js','local-players.js','saved-games.js','schlag-save.js','save-settings.js','docs/help/topics.json','docs/help/topics-en.json'])fs.copyFileSync(f,out+'/'+f);
const catalogDir=process.env.FOURM3_FIGURES_DIR||'../4m3projects.github.io/spiele-assets/figuren';
const figures=JSON.parse(fs.readFileSync(path.join(catalogDir,'katalog.json'),'utf8'));
fs.mkdirSync(out+'/assets/figures',{recursive:true});
for(const [id,f] of Object.entries(figures)){
 if(!/^[a-z0-9-]+$/.test(id)||!['team','smileys','animals','adults','children','jobs','sports','fantasy','space'].includes(f.category)||!['male','female','neutral'].includes(f.gender)||typeof f.de!=='string'||typeof f.en!=='string'||!f.de||!f.en||
  (f.name&&(!f.name.de||!f.name.en||f.name.de.length>26||f.name.en.length>26))||
  (!f.name&&(f.de.length>26||f.en.length>26))||!/^[-a-z0-9]+\.(webp|svg)$/.test(f.file))throw Error('Ungültiger Figurenkatalog: '+id);
 const src=path.join(catalogDir,f.file);
 if(fs.statSync(src).size>24576)throw Error('Figurenbild ist zu groß: '+f.file);
 // Compatibility for cached pre-migration pages. New pages load from the central URL.
 fs.copyFileSync(src,out+'/assets/figures/'+f.file);
}
const catalogSource='globalThis.SchlagFigures=Object.freeze('+JSON.stringify(figures)+');';
fs.writeFileSync(out+'/figure-catalog.js',catalogSource); // Compatibility for old direct script URLs.
const read=f=>fs.readFileSync(f,'utf8');
const inline=src=>src.replace(/<\/script/gi,'<\\/script');
const script=f=>'<script>'+inline(read(f))+'</script>';
const setupScripts=/<script src="i18n\.js"><\/script><script src="rules\.js"><\/script><script src="board-shapes\.js"><\/script><script src="figure-catalog\.js"><\/script><script src="saved-games\.js"><\/script><script src="schlag-save\.js"><\/script><script src="local-players\.js"><\/script><script src="game\.js(?:\?[^"]*)?"><\/script>/;
const source=read('schlag-mich-nicht.html');
if(!setupScripts.test(source))throw Error('Startskripte im Spiel-Einstieg fehlen');
const withStyles=source.replace(/<link rel="stylesheet" href="style\.css(?:\?[^"]*)?">/,()=>'<style>'+read('style.css')+'</style>');
const live=withStyles.replace(setupScripts,()=>['i18n.js','rules.js','board-shapes.js','figure-catalog.js','saved-games.js','schlag-save.js','local-players.js','game.js'].map(f=>f==='figure-catalog.js'?'<script>'+inline(catalogSource)+'</script>':script(f)).join(''));
if(/<script src=|rel="stylesheet"/.test(live))throw Error('Externe Abhängigkeit beim Spielstart');
fs.writeFileSync(out+'/schlag-mich-nicht.html',live);
const profile=live.replace('<html lang="de">','<html lang="de" data-profile-page>')
 .replace('<title>Schlag mich nicht | Brettspiel4M3</title>','<title>Mein Spielerprofil</title>')
 .replace('<section id="shared-profile-page" hidden>','<section id="shared-profile-page">');
fs.writeFileSync(out+'/spielerprofil.html',profile);
const catalog=read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/<script src="(i18n|rules|saved-games|schlag-save|save-settings)\.js"><\/script>/g,(_,name)=>(name==='save-settings'?script('chess/vendor.js')+script('chess/core.js'):'')+script(name+'.js'));
fs.writeFileSync(out+'/index.html',catalog);
const offline=withStyles
  .replace('<html lang="de">','<html lang="de" data-offline>')
  .replace(setupScripts,()=>['i18n.js','rules.js','board-shapes.js','shake.js','qr-code.js','qr-reader.js','saved-games.js','schlag-save.js','local-players.js','game.js'].map(script).join(''))
  .replace('</head>',()=>['','-en'].map(suffix=>'<script type="application/json" id="embedded-help'+suffix+'">'+read('docs/help/topics'+suffix+'.json').replace(/</g,'\\u003c')+'</script>').join('')+'</head>');
if(/<script src=|rel="stylesheet"/.test(offline))throw Error('Externe Abhängigkeit im Offline-Build');
fs.writeFileSync(out+'/Schlag-mich-nicht.html',offline);

function remapIds(html,map){
 return html.replace(/id="([^"]+)"/g,(full,id)=>map[id]?'id="'+map[id]+'"':full);
}
const grab=(pattern,label)=>{
 const match=source.match(pattern);
 if(!match)throw Error('Gemeinsamer Brettspiel-Baustein fehlt: '+label);
 return match[0];
};
const boardHeader=remapIds(grab(/<header class="bar" id="top">[^]*?<\/header>/,'Kopf'),{end:'chess-end',history:'chess-history'});
const boardDock=remapIds(grab(/<footer class="dock game-dock">[^]*?<\/footer>/,'Symbolleiste'),{settings:'chess-settings',download:'chess-download',full:'chess-full',share:'chess-share'});
const boardCamera=grab(/<div id="camera-tools"[^]*?(?=<div class="card play">)/,'Brettsteuerung');
const boardSaveActions=remapIds(grab(/<button[^>]+id="join"[^>]*>[^<]+<\/button><button[^>]+id="resume-saves"[^>]*>[^<]+<\/button>/,'QR und Spielstand'),{join:'chess-join','resume-saves':'chess-resume-saves'});
const chessPage=read('chess/page.html')
 .replace('<!--BOARD-SAVE-ACTIONS-->',()=>boardSaveActions)
 .replace('<!--BOARD-HEADER-->',()=>boardHeader)
 .replace('<!--BOARD-DOCK-->',()=>boardDock)
 .replace('<!--BOARD-CAMERA-->',()=>boardCamera);
function chessBundle(offline){
 const source=offline?chessPage.replace('<html lang="de">','<html lang="de" data-offline>'):chessPage;
 const assets=script('saved-games.js')+script('qr-code.js')+(offline?script('qr-reader.js'):'<script>'+inline(catalogSource)+'</script>');
 const vendor='<script id="chess-vendor">'+inline(read('chess/vendor.js'))+'</script>';
 // Engine source is retained as inert text for its private worker. It never searches on the main thread.
 const engine='<script type="text/plain" id="chess-engine">'+inline(read('chess/engine.js'))+'</script>';
 const html=source.replace('<!--STYLES-->',()=>'<style>'+read('style.css')+read('chess/style.css')+read('chess/pieces3d.css')+'</style>')
 .replace('<!--SCRIPTS-->',()=>script('i18n.js')+vendor+script('chess/core.js')+script('local-players.js')+assets+engine+script('chess/camera.js')+script('chess/pieces3d.js')+script('chess/ui.js'));
 if(/<script src=|rel="stylesheet"/.test(html))throw Error('Externe Abhängigkeit beim Schachstart');
 return html;
}
fs.writeFileSync(out+'/schach.html',chessBundle(false));
fs.writeFileSync(out+'/Schach.html',chessBundle(true));
