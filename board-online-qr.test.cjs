/* Run the Pages build, then node board-online-qr.test.cjs (requires Playwright).
 * Optionally set BOARD_TEST_URL to a deployed HTTPS root to test that build.
 * No relay traffic leaves the test; set BOARD_DECODE_QR=1 to also decode rendered QR
 * screenshots via optional Python packages Pillow and zxing-cpp. */
'use strict';
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {execFileSync}=require('node:child_process');
const {join:joinPath}=require('node:path');
const origin=process.env.BOARD_TEST_URL||'https://board-qr.test';
const endpoint='https://api.game4m3.net/';
const gameId='1200000042',joinKey='a'.repeat(64),watchKey='c'.repeat(64),token=n=>String(n).repeat(64);
async function run(browser,chess){
 const mode=chess?'#chess-mode':'#setup-mode',start=chess?'#chess-start':'#start-local';
 const dialog=chess?'#chess-dialog':'#dialog';
 const link=chess?'#chess-online-invite-link':'#online-invite-link';
 const path=chess?'schach.html':'schlag-mich-nicht.html';
 const prefix=chess?'#chess-online=':'#schlag-online=';
 const base=origin+'/'+path,calls=[],seats=[],messages=[],errors=[];
 const request=async route=>{
  const req=route.request(),data=req.postDataJSON();
  calls.push(data);
  const info=()=>({gameId,ready:seats.length>=2,joined:seats.length,players:2,expiresAt:2000000000});
  let result;
  if(data.action==='create'||data.action==='join'){
   if(data.action==='create')assert.equal(data.players,2);
   else assert.deepEqual(data,{action:'join',gameId,joinKey});
   const playerId=seats.length+1;
   seats.push({playerId,seq:1,ack:0});
   result={...info(),playerId,token:token(playerId),...(playerId===1?{joinKey,watchKey}:{})};
  }else{
   const player=seats.find(s=>token(s.playerId)===req.headers()['x-game4m3-token']);
   assert.ok(player);
   if(data.action==='poll'){
    result={...info(),playerId:player.playerId,pending:0,nextClientSeq:player.seq,messages:messages.filter(m=>m.from!==player.playerId&&m.id>player.ack)};
   }else if(data.action==='send'){
    assert.equal(data.clientSeq,player.seq++);
    messages.push({id:messages.length+1,from:player.playerId,data:data.data});
    result={messageId:messages.length,duplicate:false};
   }else if(data.action==='ack'){
    player.ack=data.through;
    result={through:player.ack};
   }else if(data.action==='snapshot')result={through:data.through};
   else throw Error('unexpected action '+data.action);
  }
  await route.fulfill({status:200,json:result,headers:{'access-control-allow-origin':'*'}});
 };
 const hostContext=await browser.newContext({viewport:{width:1366,height:768}});
 const guestContext=await browser.newContext(devices['Pixel 7']);
 try{
  for(const c of [hostContext,guestContext]){
   await c.route(endpoint,request);
   if(!process.env.BOARD_TEST_URL)await c.route(origin+'/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(!/^\/[a-zA-Z0-9._/-]+$/.test(path)||path.includes('..'))return route.abort();
    try{await route.fulfill({path:joinPath(__dirname,'public',path)});}
    catch{await route.fulfill({status:404});}
   });
  }
  const host=await hostContext.newPage(),guest=await guestContext.newPage();
  for(const p of [host,guest])p.on('pageerror',err=>errors.push(err.message));
  await host.goto(base+'?lang=de',{waitUntil:'domcontentloaded'});
  await host.locator(mode).selectOption('online');
  if(!chess)await host.locator('#count').selectOption('2');
  await host.locator(start).click();
  if(chess)await host.locator(dialog).getByRole('button',{name:'Weiß',exact:true}).click();
  assert.equal(calls.length,0);
  await host.locator(dialog).getByRole('button',{name:'Online-Partie starten',exact:true}).click();
  const ui=host.locator(dialog),toggle=ui.locator('button[aria-controls="online-join-qr"]');
  await toggle.waitFor();
  assert.equal(await toggle.innerText(),'Einladung als QR-Code zeigen');
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  const playerQr=ui.getByRole('img',{name:'QR-Code zum Mitspielen'}),playerUrl=await ui.locator(link).inputValue();
  assert.ok(new URL(playerUrl).hash.startsWith(prefix));
  assert.equal(await playerQr.count(),0);
  await toggle.click();
  await playerQr.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  let decoded=playerUrl;
  for(const [width,height] of [[1366,768],[320,480],[480,320]]){
   await host.setViewportSize({width,height});
   await toggle.scrollIntoViewIfNeeded();
   const area=await playerQr.boundingBox();
   assert.ok(area.width>=140&&area.x>=0&&area.x+area.width<=width&&area.y>=0&&area.y+area.height<=height,`entire QR fits ${width}×${height}: ${JSON.stringify(area)}`);
   if(process.env.BOARD_DECODE_QR==='1'){
    const png=await playerQr.screenshot();
    decoded=execFileSync('python3',['-c','from PIL import Image; from io import BytesIO; import sys, zxingcpp; r=zxingcpp.read_barcode(Image.open(BytesIO(sys.stdin.buffer.read()))); print(r.text if r else "")'],{input:png,encoding:'utf8'}).trim();
    assert.equal(decoded,playerUrl,'independent decoder reads the exact player invitation');
   }
  }
  await toggle.click();assert.equal(await playerQr.isVisible(),false);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await ui.getByRole('button',{name:'Zuschauen erlauben',exact:true}).click();
  await ui.getByRole('button',{name:'Zuschauerlink erzeugen',exact:true}).click();
  await ui.getByRole('img',{name:'QR-Code',exact:true}).waitFor();
  const watchUrl=await ui.locator('input[readonly],textarea[readonly]').inputValue();
  assert.equal(new URL(watchUrl).pathname.split('/').pop(),'zuschauen.html');
  assert.notEqual(new URL(watchUrl).hash,new URL(playerUrl).hash);
  assert.equal(await toggle.count(),0);
  assert.equal(calls.filter(c=>c.action==='join').length,0);
  await guest.goto(decoded,{waitUntil:'domcontentloaded'});
  const join=guest.locator(dialog).getByRole('button',{name:chess?'Online-Partie beitreten':'Online-Einladung annehmen',exact:true});
  await join.waitFor();
  assert.equal(calls.filter(c=>c.action==='join').length,0);
  await join.click();
  await guest.waitForFunction(()=>Object.keys(sessionStorage).some(k=>k.startsWith('4m3-game4m3-')));
  assert.equal(calls.filter(c=>c.action==='join').length,1);
  assert.deepEqual(errors,[]);
  console.log(path+': player QR decoded on desktop and small mobile in two orientations; separate watcher, explicit join in a second browser.');
 } finally {
  await hostContext.close();await guestContext.close();
 }
}
(async()=>{
 const options=process.env.BOARD_CHROME?{executablePath:process.env.BOARD_CHROME,args:['--no-sandbox']}:{};
 const browser=await chromium.launch(options);
 try{await run(browser,true);await run(browser,false);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
