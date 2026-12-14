'use strict';
// Run node tests/font.cjs. Add --screens to capture the actual menu, HUD and panels.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../app'),font='fusion-pixel-12px-proportional-zh_hans.otf.woff2';
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const chrome=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const screens=process.argv.includes('--screens');
for (const license of ['OFL.txt','LICENSES/ark-pixel/OFL.txt','LICENSES/cubic-11/OFL.txt','LICENSES/galmuri/LICENSE.txt']){
  assert.ok(fs.readFileSync(path.join(root,'fonts',license),'utf8').toLowerCase().includes('open font license'));
}
assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'fonts',font))).digest('hex'),'4f0ccc75b874c97b79d0cbfa5babcd51d1fdc7da5be4ddc7f2895ccae3bc301d');
for(const file of fs.readdirSync(root).filter(f=>/\.(css|js|html)$/.test(f))){
  assert.doesNotMatch(fs.readFileSync(path.join(root,file),'utf8'),/SimSun|STZhongsong|Songti|FangSong|宋体/i,file);
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(chrome)?chrome:undefined)});
 try{
   const page=await b.newPage({viewport:{width:1536,height:864}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   let probingCSS=false;
   page.on('console',e=>{
     if(e.type()!=='error')return;
     // DevTools CSS.enable re-reads an opaque file: origin. Do not silence
     // resource or font errors from the actual game.
     if(probingCSS&&e.text().startsWith('Unsafe attempt to load URL file:'))return;
     console.error(e.text());
   });
   await page.goto(pathToFileURL(path.join(root,'index.html')).href);
   const fonts=await page.evaluate(async()=>{
     const chars='归灯录落霞岛桃花林鹿鸡兔栖灯镇纸衣巷引雷师役灵使斩夜人甲乙丙丁0123456789QER';
     const faces=await document.fonts.load('24px "Guideng Pixel"',chars);
     await document.fonts.ready;
     const c=document.createElement('canvas').getContext('2d');
     c.font='24px "Guideng Pixel", "Microsoft YaHei", sans-serif';
     const widths=Array.from('归灯录QER1',ch=>c.measureText(ch).width);
     return {faces:faces.map(f=>f.status),widths,body:getComputedStyle(document.body).fontFamily};
   });
   assert.deepEqual(fonts.faces,['loaded']);assert.match(fonts.body,/Microsoft YaHei/);
   await page.waitForSelector('nav .active',{timeout:25000});
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('DOM.enable');probingCSS=true;await cdp.send('CSS.enable');probingCSS=false;
   const {root:{nodeId}}=await cdp.send('DOM.getDocument');
   const menu=await cdp.send('DOM.querySelector',{nodeId,selector:'.menu-options button.active'});
   const {fonts:used}=await cdp.send('CSS.getPlatformFontsForNode',menu);
   console.log({fonts,used});
   assert.ok(used.some(f=>f.isCustomFont&&f.glyphCount>=4),'Menu is not using the bundled pixel font');
   // Probe all distinct Han characters used in the current client scripts.
   const texts=fs.readdirSync(root).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('');
   const han=[...new Set(texts.match(/[\u3400-\u9fff]/g))].join('');
   await page.evaluate(async chars=>{
     const el=document.createElement('span');
     el.id='font-probe';el.textContent=chars;el.style.cssText='position:absolute;left:-50000px;font:24px var(--pixel)';
     document.body.append(el);
     await document.fonts.ready;
     el.getBoundingClientRect();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   },han);
   const probe=await cdp.send('DOM.querySelector',{nodeId,selector:'#font-probe'});
   const coverage=await cdp.send('CSS.getPlatformFontsForNode',probe);
   console.log('Han coverage',han.length,coverage.fonts);
   assert.equal(coverage.fonts.filter(f=>f.isCustomFont).reduce((a,v)=>a+v.glyphCount,0),han.length);
   await page.evaluate(()=>document.getElementById('font-probe').remove());
   const check=async (name)=>{
     await page.evaluate(()=>document.fonts.ready);
     const issues=await page.evaluate(()=>{
       const els=[...document.querySelectorAll('.panel,.menu-options button,.btn,.level,.gauge em,.panel h2,.mapbox span,.skill kbd,.vinfo .song,.gear-id h3,.art-card,.branches button')];
       return els.flatMap(el=>{
         if(!el.getClientRects().length||!el.clientWidth)return [];
         // The corner diamonds of .panel intentionally overhang the frame.
         const inset=el.classList.contains('panel')?12:3;
         if(el.scrollWidth>el.clientWidth+inset||el.scrollHeight>el.clientHeight+inset)return [[el.className,el.textContent.slice(0,36),el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]];
         return []
       });
     });
     assert.deepEqual(issues,[],name+': '+JSON.stringify(issues));
     if(screens&&page.viewportSize().width===1280){
       await page.waitForTimeout(260);
       await page.screenshot({path:path.join(__dirname,'font-'+name+'.jpg'),quality:94});
     }
   };
   for(const width of [1280,1536,1920,2560,3840]){
      await page.setViewportSize({width,height:width*9/16});
      await page.evaluate(width=>{showTitle();cfg.quality=width>=3840?4:width>=2560?2:1;resolution()},width);
      await check('title');
      await page.evaluate(()=>showJobs());
      await page.locator('#heroName').fill('烟波十里故人归去来兮');
      await check('jobs');
      await page.evaluate(()=>{const p=fresh(0);p.name='烟波十里故人归去来兮';start(p)});
      await check('hud');
      await page.evaluate(()=>showBag(true));await check('bag');
      await page.evaluate(()=>{
        const p=g.p;
        const set=['逐影·辞尘剑','逐影·金乌战甲','逐影·长生冠','逐影·相思扣','借命·并蒂镯','借命·同心戒'];
        const gear=set.map((name,slot)=>({name,slot,set:slot<4?0:2,q:4,level:24,plus:4,affix:{cdr:7,skill:12}}));
        p.gear=gear;p.bag=Array.from({length:48},(_,i)=>({...gear[(i+1)%6],locked:i%3===0}));
        p.level=17;g.stats();showBag(true);
      });
      await check('bag-full');
      await page.evaluate(()=>showSettings());await check('settings');
      await page.evaluate(()=>showHelp());await check('help');
      await page.evaluate(()=>showArts());
      await check('arts');
      await page.evaluate(()=>rename());
      const input=page.locator('#heroName');
      await input.fill('烟波十里故人归去来兮');
      const name=await input.evaluate(el=>({font:getComputedStyle(el).fontFamily,select:getComputedStyle(el).userSelect,over:el.scrollWidth-el.clientWidth}));
      assert.match(name.font,/Microsoft YaHei/);assert.equal(name.select,'text');assert.ok(name.over<3,'Name field overflow: '+JSON.stringify(name));
      await check('rename');
      await page.evaluate(()=>showMap());await check('map');
      await page.evaluate(()=>{g.enter(5);showMap(11)});await check('map-grove');
      for(const job of [1,2]){
        await page.evaluate(job=>{const p=fresh(job);p.name='烟波十里故人归去来兮';start(p);showArts()},job);
        await check('arts'+job);
      }
      console.log(width+'px text layout OK');
   }
   assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
