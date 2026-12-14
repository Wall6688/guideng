'use strict';
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const where=path.resolve(__dirname,'../docs/screens');

(async()=>{
 fs.mkdirSync(where,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
 try{
   const page=await browser.newPage({viewport:{width:1920,height:1080}});
   const errors=[];
   page.setDefaultTimeout(50000);
   page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
   await page.goto(pathToFileURL(path.resolve(__dirname,'../app/index.html')).href);
   await page.waitForSelector('nav .active');
   const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const state=()=>page.evaluate(()=>({
     panel,zone:g.z,x:g.h.x,y:g.h.y,t:g.t,held:[...held],camera:{...cam},
     hud:getComputedStyle(hud).visibility,goal:g.goal,visible:!!$('vista')
   }));
   const shot=async name=>{
     const image=await page.screenshot({type:'jpeg',quality:95,path:name?path.join(where,name+'.jpg'):undefined});
     return createHash('sha256').update(image).digest('hex')
   };
   const key=async code=>{await page.keyboard.press(code);await frames()};

   // An English name may contain V. Shortcuts only apply to active gameplay.
   await page.evaluate(()=>action('create:0'));
   await page.fill('#heroName','Li');
   await page.press('#heroName','v');
   assert.equal(await page.locator('#heroName').inputValue(),'Liv');
   await page.evaluate(()=>{
     const p=fresh(0);p.home=5;p.name='叶惊鸿';p.visited=[5];start(p)
   });
   await frames();await key('v');
   const init=await state();
   assert.equal(init.panel,'vista');assert.equal(init.hud,'hidden');
   assert.equal(await page.locator('#vista h2').textContent(),'落霞岛');
   const island=await shot('32-island');
   await page.mouse.move(960,522);await page.mouse.wheel(0,-200);await frames();
   const courtyard=await shot('33-courtyard');
   assert.notEqual(courtyard,island,'Zoom did not change the view');
   await page.mouse.down();await page.mouse.move(1336,705,{steps:3});await page.mouse.up();await frames();
   assert.notEqual(await shot(),courtyard,'Drag did not change the view');
   await page.keyboard.press('w');await page.keyboard.press('b');await page.mouse.click(520,203,{button:'right'});
   await frames();assert.deepEqual(await state(),init,'The view must leave the game and live camera paused');

   await key('Escape');
   assert.equal((await state()).panel,'');assert.equal((await state()).hud,'visible');
   await key('v');await key('v');assert.equal((await state()).panel,'');
   await page.evaluate(()=>g.enter(11,5));await frames();await key('v');
   assert.equal(await page.locator('#vista h2').textContent(),'桃花林');
   await shot('34-forest');
   await page.click('#vista .close');assert.equal((await state()).panel,'');
   await page.evaluate(()=>g.enter(1));await frames();await key('v');
   assert.equal((await state()).panel,'vista');
   await page.evaluate(()=>g.enter(5));await frames();
   assert.equal((await state()).panel,'');assert.equal((await state()).visible,false);

   await page.evaluate(()=>{cfg.quality=4;resolution()});await frames();await key('v');
   await page.setViewportSize({width:1050,height:728});await frames();
   assert.equal((await state()).panel,'vista');
   assert.equal(await page.evaluate(()=>cv.width),3840);
   await key('v');await key('Escape');assert.equal((await state()).panel,'pause');
   await key('v');assert.equal((await state()).panel,'pause');
   assert.deepEqual(errors,[]);
   console.log('Vista passed · naming, zoom, pan, no movement, pause, return, map switch, 4K and resize')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
