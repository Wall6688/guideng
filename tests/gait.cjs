'use strict';
// Real Chromium input, isolated local save, fixed frame count for speed measurements.
// Run node tests/gait.cjs. Optional PLAYWRIGHT_PATH and CHROMIUM_PATH.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
 try{
   const page=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
   await page.addInitScript(()=>{
     const raf=window.requestAnimationFrame.bind(window);
     window.requestAnimationFrame=cb=>cb.name==='frame'?0:raf(cb)
   });
   await page.goto(pathToFileURL(path.join(__dirname,'../app/index.html')).href);
   await page.waitForSelector('nav .active',{timeout:25000});
   const click=async act=>{
     const scope=await page.locator('#overlay').isVisible()?'#overlay ':'';
     await page.locator(scope+'[data-act="'+act+'"]:visible').first().click()
   };
   const key=k=>page.keyboard.press(k);
   // Tap, hold and release exercise the production DOM handlers. Observe the
   // animation arguments at the renderer boundary without replacing any pose.
   await page.evaluate(()=>{
     const draw=Actors.draw;
     Actors.draw=(c,id,x,y,h,o)=>{
       if(id.startsWith('h')&&(c.canvas===cv||c.canvas.id==='costume')){
         window.lastPose={moving:o.walk,running:o.running,distance:o.gaitDistance}
       }
       return draw(c,id,x,y,h,o)
     };
     const p=fresh(0);p.name='逐风';p.home=5;p.visited=[5];start(p);
   });
   const reset=()=>page.evaluate(()=>{g.enter(5);frame(last+15)});
   const step=(n=1)=>page.evaluate(n=>{
     const start=g.h.gaitDistance||0;
     for(let i=0;i<n;i++)frame(last+15);
     return {walk:g.h.walk,run:g.h.running,dash:g.h.dash,cd:g.h.cd[3],goal:g.goal?.action||g.goal?.kind||!!g.goal,
       speed:Math.round(((g.h.gaitDistance||0)-start)/(.015*n)),pose:lastPose,attack:g.auto}
   },n);
   const field=async (button,what)=>{
     const [x,y]=await page.evaluate(kind=>{
       let pt;
       if(kind==='npc')pt=g.points.find(o=>o.action==='guide');
       else if(kind==='loot')pt=g.drops.list[0];
       else if(kind==='enemy')pt=g.mobs[0];
       else pt={x:g.h.x+230,y:g.h.y+120};
       const box=cv.getBoundingClientRect(),dy=kind==='npc'||kind==='enemy'?43:0;
       return [box.left+(pt.x-cam.x)*box.width/W,box.top+(pt.y-dy-cam.y)*box.height/H]
     },what);
     await page.mouse.click(x,y,{button});
   };
   for(const button of ['left','right']){
     const run=button==='right',speed=run?345:162;
     await reset();await field(button);
     const state=await step(3);
     assert.equal(state.goal,true);assert.equal(state.speed,speed);
     assert.equal(state.pose.running,run);assert.ok(state.pose.moving&&state.pose.distance>0);
     assert.equal(state.cd,0);assert.equal(state.dash,0);
     await field(button,'npc');const approach=await step();
     assert.equal(approach.goal,'guide');assert.equal(approach.run,run);
     await reset();
     const gold=await page.evaluate(()=>{g.drops.put({x:g.h.x+105,y:g.h.y},'gold',4);frame(last+15);return g.p.gold});
     await field(button,'loot');const loot=await step();
     assert.equal(loot.goal,'gold');assert.equal(loot.run,run);
     assert.equal(await page.evaluate(()=>g.p.gold),gold);
     await page.evaluate(()=>{for(let i=0;i<80&&g.goal;i++)g.tick(1/60,{})});
     assert.equal(await page.evaluate(()=>g.p.gold),gold+4);
     await page.evaluate(()=>{g.enter(6);g.mobs.length=1;Object.assign(g.mobs[0],{x:g.h.x+291,y:g.h.y});frame(last+15)});
     await field(button,'enemy');const pursue=await step();
     assert.equal(pursue.attack,true);assert.equal(pursue.run,run);
     await key('d');assert.equal((await step()).attack,false)
   }
   await reset();await key('d');assert.equal((await step()).speed,162);
   assert.equal((await step()).walk,false);
   await page.keyboard.down('a');assert.equal((await step()).speed,162);
   await step(7);assert.equal((await step()).speed,345);await page.keyboard.up('a');
   await key('Escape');await click('settings');await click('keyRun:0');
   assert.equal(await page.evaluate(()=>readKV('cfg').keyRun),false);
   await click('rename');
   const name=page.locator('#heroName');
   await name.press('Control+a');await name.pressSequentially('wasd');
   assert.equal(await name.inputValue(),'wasd');
   await name.fill('落霞逐风');
   await name.press('Enter');
   assert.deepEqual(await page.evaluate(()=>[read(slot).name,panel,held.size]),['落霞逐风','settings',0]);
   await key('Escape');await key('Escape');
   assert.equal((await step()).walk,false);
   await page.keyboard.down('d');assert.equal((await step(10)).speed,162);
   await page.keyboard.down('ControlLeft');assert.equal((await step()).speed,345);
   await page.keyboard.up('d');await page.keyboard.down('s');assert.equal((await step()).speed,345);
   await page.keyboard.up('ControlLeft');assert.equal((await step()).speed,162);await page.keyboard.up('s');
   await page.keyboard.down('ControlRight');
   for(const k of ['w','a','s','d']){
     await page.keyboard.down(k);assert.equal((await step()).speed,345);
     await page.keyboard.up(k)
   }
   await page.keyboard.up('ControlRight');
   await key('Shift');const dash=await step();assert.ok(dash.cd>0&&dash.dash>0);
   await reset();
   const radar=page.locator('#radar'),box=await radar.boundingBox();
   await page.mouse.click(box.x+box.width*.65,box.y+box.height*.57,{button:'right'});
   assert.equal((await step()).speed,345);
   assert.ok(await page.evaluate(()=>Math.abs(g.goal.x/MW-.65)<.01&&Math.abs(g.goal.y/MH-.57)<.01));
   await radar.click();assert.equal(await page.evaluate(()=>panel),'map');await key('Escape');
   await reset();await key('b');await click('outfit');
   for(const [moving,running] of [[true,false],[true,true],[false,false]]){
     await click('stride');
     const pose=await page.evaluate(()=>{Fitting.draw(.5);return lastPose});
     assert.deepEqual([pose.moving,pose.running],[moving,running])
   }
   const count=await page.evaluate(()=>{
     const c=document.createElement('canvas');c.width=330;c.height=300;
     const pen=c.getContext('2d',{willReadFrequently:true});let count=0;
     function pose(job,d,angle,running){
       pen.clearRect(0,0,c.width,c.height);
       Actors.draw(pen,'h'+job,165,269,210,{walk:true,running,direction:angle,gaitDistance:d,t:0,shadow:false});
       const pixels=pen.getImageData(0,0,c.width,c.height).data;let hash=13,n=0;
       for(let i=3;i<pixels.length;i+=4)if(pixels[i]>96){n++;hash=Math.imul(hash^i^pixels[i-1],16777619)}
       if(n<3500||!pen.getTransform().isIdentity)throw Error('Invalid pose');
       count++;return hash
     }
     for(let j=0;j<3;j++)for(let dir=0;dir<8;dir++){
       const walk=new Set(),run=new Set(),a=dir*Math.PI/4;
       for(let d=0;d<120;d+=10){
         walk.add(pose(j,d,a,false));run.add(pose(j,d,a,true))
       }
       if(walk.size<4||run.size<4||![...walk].some(k=>!run.has(k)))throw Error('Missing movement cycle '+j+' '+dir)
     }
     return count
   });
   assert.deepEqual(errors,[]);
   console.log('PASS: mouse ground, NPC, enemy, loot, tap, hold, Ctrl, settings, rename, Shift, radar, outfit and',count,'pose samples')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
