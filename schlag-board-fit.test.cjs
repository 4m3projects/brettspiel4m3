/* Build and serve public/ to test the fit of the public and standalone games. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const origin=process.env.BOARD_TEST_URL||'http://127.0.0.1:8962';
(async()=>{
 const options=process.env.HAMSTER_CHROME?{executablePath:process.env.HAMSTER_CHROME,args:['--no-sandbox']}:{};
 const browser=await chromium.launch(options);
 try{
  for(const [w,h,mode,kind,offline] of [
   [1366,768,'local','classic',false],[1024,600,'local','ring',false],
   [900,500,'qr','classic',false],[1400,420,'local','classic',false],
   [320,480,'local','classic',false],[480,320,'local','star',false],
   [390,844,'local','classic',false],[1024,600,'local','classic',true]
  ]){
   const context=await browser.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600,reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[];
   await page.addInitScript(()=>{Crypto.prototype.getRandomValues=function(a){a.fill(5);return a;};});
   page.on('pageerror',e=>errors.push(e.message));
   const target=offline?pathToFileURL(path.resolve('public','Schlag-mich-nicht.html')).href:origin+'/schlag-mich-nicht.html';
   const label=[w,h,mode,kind,offline?'download':'web'].join(' ');
   await page.goto(target);
   await page.locator('#setup-mode').selectOption(mode);
   await page.locator('#board-kind').selectOption(kind);
   if(mode==='qr'){await page.locator('#start-local').click();await page.locator('#dialog .dialog-head button').click();}
   else await page.locator('.dock-start').click();
   await page.locator('#board > .piece').first().waitFor();
   const fit=()=>page.evaluate(()=>{
    const board=document.querySelector('#board'),b=board.getBoundingClientRect();
    const d=document.querySelector('#game-bottom').getBoundingClientRect(),t=document.querySelector('#top').getBoundingClientRect(),v=board.viewBox.baseVal,f=board.getBBox();
    return {visible:b.y>=t.bottom-1&&b.bottom<=d.y+1&&b.left>=0&&b.right<=innerWidth+1&&b.width>=150&&b.height>=105,
      shape:f.x>=v.x-1&&f.y>=v.y-1&&f.x+f.width<=v.x+v.width+1&&f.y+f.height<=v.y+v.height+1};
   });
   await page.evaluate(()=>scrollTo(0,0));
   await page.waitForTimeout(80);
   assert.deepEqual(await fit(),{visible:true,shape:true},label+' 2D fit');
   if(mode==='local'&&kind==='classic'){
    await page.locator('#roll').click();
    await page.locator('#board .piece.allowed').first().waitFor({timeout:4000});
    await page.evaluate(()=>scrollTo(0,0));
    await page.waitForTimeout(70);
    assert.deepEqual(await fit(),{visible:true,shape:true},label+' with move controls');
    await page.locator('#board .piece.allowed').first().click();
    await page.locator('#board .move-target').first().click();
   }
   await page.locator('#zoom-in').click();
   assert.match(await page.locator('#zoom-level').innerText(),/112/);
   if(kind==='classic'){
    await page.locator('#rotate-left').click();
    assert.equal(await page.locator('#rotate-left').isEnabled(),true);
   }
   await page.locator('#camera-home').click();
   assert.match(await page.locator('#zoom-level').innerText(),/100/);
   await page.locator('#view3').click();
   await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(80);
   assert.deepEqual(await fit(),{visible:true,shape:true},label+' 3D fit');
   if(w<600){
    await page.setViewportSize({width:h,height:w});
    await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(110);
    assert.deepEqual(await fit(),{visible:true,shape:true},label+' rotated mid-game');
   }
   assert.deepEqual(errors,[]);
   console.log(label,'fit, camera reset and 3D pass');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
