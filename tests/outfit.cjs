'use strict';
const path=require('node:path'),fs=require('node:fs');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const assert=require('node:assert/strict');
const where=path.resolve(__dirname,'../docs/screens');
const errors=[];
(async()=>{
 fs.mkdirSync(where,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
 try{
 const page=await browser.newPage({viewport:{width:1536,height:864}});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
 const click=async a=>{
   const parent=await page.locator('#overlay').isVisible()?'#overlay ':'';
   await page.locator(parent+'[data-act="'+a+'"]:visible').first().click()
 };
 const key=k=>page.keyboard.press(k);
 const shot=async label=>{
   await page.mouse.move(8,8);await page.waitForTimeout(300);
   await page.waitForFunction(()=>$('toast').textContent==='');
   await page.screenshot({path:path.join(where,label+'.jpg'),quality:92});console.log('shot',label)
 };

 // Local file origins are opaque in Chromium. Serve the exact same assets from an isolated test origin.
 const app=path.resolve(__dirname,'../app');
 await page.route('**/*',route=>{
   const u=new URL(route.request().url()),asset=path.resolve(app,'.'+decodeURIComponent(u.pathname));
   if(u.origin!=='https://guideng.test'||!asset.startsWith(app+path.sep)||!fs.existsSync(asset))return route.abort();
   return route.fulfill({path:asset})
 });
 await page.goto('https://guideng.test/index.html');
 await page.waitForSelector('nav .active');
 for(let j=0;j<3;j++){
    await page.evaluate(j=>{
      slot=j;const p=fresh(j);p.name=['顾疏影','孟知秋','沈归舟'][j];
      p.home=5;p.visited=[5];p.level=17;
      // Obtain matching full sets through the same item generator as combat.
      for(let n=0;n<6;n++){
        let a;do a=Loot.roll(j,4,0,'boss');while(a.slot!==n||a.set!==3||a.q!==4);
        a.plus=4;
        if(n===1)p.bag.push(a);else p.gear[n]=a
      }
      start(p)
    },j);
    await key('b');await click('outfit');await shot('20-outfit-'+j);
    const sample=()=>page.evaluate(()=>{
      Fitting.draw(4);
      const el=$('costume'),buf=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
      let hash=0;
      for(let i=0;i<buf.length;i+=52) hash=(Math.imul(hash,31)+buf[i]+buf[i+1]+buf[i+2]+buf[i+3])|0;
      return hash
    });
    const after=await sample();assert.ok(after);
    await click('compare');const before=await sample();assert.notEqual(before,after);
    assert.equal(await page.evaluate(()=>read(slot).gear[1]),null);
    await click('compare');assert.equal(await sample(),after);
    await click('putOn');assert.equal(await sample(),after);
    const poses=new Set();
    for(let d=0;d<8;d++){await key('ArrowRight');poses.add(await sample())}
    assert.equal(poses.size,8);
    await click('stride');assert.notEqual(await sample(),after);
    await click('backBag');await shot('21-gear-'+j);
    await key('b');await page.mouse.move(0,0);await shot('22-world-'+j);
    await key('k');
    for(let i=0;i<4;i++){
      for(const suffix of ['',':'+(i%2+1),'',''])await click('learn:'+i+suffix)
    }
    assert.deepEqual(await page.evaluate(()=>read(slot).arts),[5,5,5,5]);
    await click('respec');await click('accept');
    assert.equal(await page.evaluate(()=>Arts.available(read(slot))),16);
    await key('k');
    await key('Escape');await click('settings');await click('quality:4');
    await page.reload();await page.waitForSelector('nav .active');await click('resume');
    assert.deepEqual(await page.evaluate(()=>[cv.width,cv.height,g.p.job,g.p.gear[1].plus,g.p.bag.length]),[3840,2160,j,4,0]);
    await key('Escape');await click('settings');await click('quality:1');
    await key('Escape');await click('home');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: 3 classes, equipment preview/compare, 8 directions, equip + save, training, persisted 4K');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
