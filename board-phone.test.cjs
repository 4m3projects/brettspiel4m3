/* Build first with npm run build, then serve public/ on the URL below. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin=process.env.BOARD_TEST_URL||'http://127.0.0.1:8962';
(async()=>{
 const options=process.env.HAMSTER_CHROME?{executablePath:process.env.HAMSTER_CHROME,args:['--no-sandbox']}:{};
 const browser=await chromium.launch(options);
 try{
 for(const [w,h,offline] of [[320,480,false],[480,320,false],[390,844,false],[844,390,false],[480,320,true]]){
  for(const name of ['chess','schlag']){
   const context=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   if(name==='schlag')await context.addInitScript(()=>{Crypto.prototype.getRandomValues=function(n){n.fill(5);return n;};});
   const target=name==='chess'?(offline?'Schach':'schach'):(offline?'Schlag-mich-nicht':'schlag-mich-nicht');
   await page.goto(origin+'/'+target+'.html');
   await page.locator('.dock-start').tap();
   const board=page.locator(name==='chess'?'#chess-board':'#board');
   await board.waitFor();await page.locator('.compact-board-rail').waitFor();
   const inspect=()=>board.evaluate(b=>{
    const f=b.getBoundingClientRect(),dock=document.querySelector('#game-bottom').getBoundingClientRect();
    return {visible:f.bottom<=dock.top,hit:[.13,.53,.88].every(p=>b.contains(document.elementFromPoint(f.left+f.width*.53,f.top+f.height*p))),scroll:window.scrollY};
   });
   const first=await inspect();assert.deepEqual(first,{visible:true,hit:true,scroll:0},target+' '+w);
   if(name==='chess'){
    const e2=page.locator('[data-square=e2]'),e4=page.locator('[data-square=e4]');
    await e2.tap();await e4.tap();
    if(await page.locator('#chess-confirm').isVisible())await page.locator('#chess-confirm').tap();
    assert.ok(await e4.locator('[data-piece],img,svg,.chess-piece').count()||await e4.getAttribute('data-piece'),'pawn reaches E4');
   }else{
    await page.locator('#roll').tap();
    await page.locator('#board .piece.allowed').first().waitFor({timeout:3000});
    await page.locator('#board .piece.allowed').first().tap();
    await page.locator('#board .move-target').first().tap();
   }
   assert.ok(await page.evaluate(()=>scrollY)<=3,'first turn needs no manual page scroll');
   await page.setViewportSize({width:h,height:w});
   await page.waitForTimeout(100);
   const second=await inspect();assert.ok(second.visible&&second.hit,'board remains reachable after rotation');
   assert.deepEqual(errors,[]);
   console.log(target,w,h,'first turn and rotation pass');await context.close();
  }
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
