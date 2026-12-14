'use strict';
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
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
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.setDefaultTimeout(30000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
 const click=async a=>{
   const parent=await page.locator('#overlay').isVisible()?'#overlay ':'';
   await page.locator(parent+'[data-act="'+a+'"]:visible').first().click()
 };
 const key=k=>page.keyboard.press(k);
 const waitForRoad=async zone=>{
   try {
     await page.waitForFunction(z=>g.z===z&&!panel,zone,{polling:120,timeout:75000});
   } catch(e) {
     console.error('Road to '+zone,await page.evaluate(()=>({
       from:g.z,time:g.t,x:g.h.x,y:g.h.y,goal:g.goal?.to,dead:g.dead,panel
     })));
     throw e;
   }
 };
 const shot=async label=>{
   await page.mouse.move(8,8);await page.waitForTimeout(300);
   await page.waitForFunction(()=>$('toast').textContent==='');
   await page.screenshot({path:path.join(where,label+'.jpg'),quality:92});console.log('shot',label)
 };
 const travel=async z=>{
   if(!await page.evaluate(()=>panel==='map'))await key('m');
   await click('region:'+z);
   await click('travel:'+z);
   if(await page.evaluate(()=>panel==='confirm'))await click('accept');
   assert.equal(await page.evaluate(()=>g.z),z);
 };
 const settle=async()=>{
   assert.ok(await page.evaluate(()=>g.cleared&&!panel&&g.drops.list.length>0));
   await click('settle');
   assert.equal(await page.evaluate(()=>panel),'confirm');
   await click('accept')
 };
 const clickGear=async()=>{
   // Click a real, unobstructed label. At pointerup the character still has
   // to cross the field. Check inventory and save only after reaching the item.
   const before=await page.evaluate(()=>{
     const b=cv.getBoundingClientRect();
     for(const o of [...g.drops.list].reverse()){
       if(o.kind!=='item'||!o.label||dist(o,g.h)<150||g.drops.hit(o.label)!==o)continue;
       const x=b.x+(o.label.x-cam.x)*b.width/W,y=b.y+(o.label.y-cam.y)*b.height/H;
       if(document.elementFromPoint(x,y)!==cv)continue;
       return {x,y,id:o.id,bag:g.p.bag.length}
     }
   });
   assert.ok(before,'No reachable item label');
   await page.mouse.click(before.x,before.y);
   assert.deepEqual(await page.evaluate(()=>[g.goal?.id,g.p.bag.length]),[before.id,before.bag]);
   await page.waitForFunction(id=>!g.drops.list.some(o=>o.id===id),before.id);
   assert.ok(await page.evaluate(n=>g.p.bag.length>n&&read(slot).bag.length===g.p.bag.length,before.bag));
 };
 await page.goto(pathToFileURL(path.resolve(__dirname,'../app/index.html')).href);
 await page.waitForSelector('nav .active');
 await shot('01-title');await click('new');await click('create:0');
 await page.fill('#heroName','<script>');await click('begin');
 assert.equal(await page.evaluate(()=>!g),true);
 await click('random');assert.ok(await page.evaluate(()=>Land.validName($('heroName').value)));
 await page.fill('#heroName','林照夜');await shot('02-jobs');await click('begin');await shot('03-intro');await click('close');
 assert.deepEqual(await page.evaluate(()=>[g.z,g.p.name,read(slot).name,g.p.visited]),[5,'林照夜','林照夜',[5]]);
 assert.equal(await page.evaluate(()=>g.map.name),'落霞岛');
 await shot('04-village');await click('shop');await shot('05-shop');await click('med');await key('Escape');
 await key('b');await shot('06-bag');await click('forge');await key('Escape');await key('m');
 await click('region:1');assert.equal(await page.locator('[data-act="travel:1"]').count(),0);
 await click('region:11');await shot('07-map');await click('walk:11');
 await waitForRoad(11);
 assert.ok(await page.evaluate(()=>g.map.name==='桃花林'&&g.p.home===5&&g.p.visited.includes(11)&&[17,18,19].every(n=>g.animals.some(o=>o.npc===n))));
 await shot('07-grove');
 await key('m');await click('region:6');await click('walk:6');
 await waitForRoad(6);
 assert.ok(await page.evaluate(()=>g.p.visited.includes(6)&&Land.allowed(g.p,1)));
 await shot('07-wild6');await travel(1);
 await page.waitForTimeout(700);await shot('08-start');await page.keyboard.down('Space');await page.waitForTimeout(830);await key('q');await shot('09-fight');await key('e');await page.keyboard.up('Space');
 await key('Escape');await click('settings');await shot('10-settings');
 for(const [q,w,h] of [[2,2560,1440],[4,3840,2160],[1,1920,1080]]){
   await click('quality:'+q);
   assert.deepEqual(await page.evaluate(()=>[cv.width,cv.height]),[w,h]);
 }
 await click('rename');await page.fill('#heroName','顾疏影');await click('confirmName');
 await key('Escape');await click('home');await click('resume');
 assert.equal(await page.evaluate(()=>g.p.name),'顾疏影');
 assert.ok(await page.evaluate(()=>g.z===5&&g.p.visited.includes(11)));
 assert.equal(await page.evaluate(()=>g.p.gear[0].plus),1);
 await key('j');await shot('11-book');await key('Escape');
 // Discover the other regional gateways directly in this UI smoke test.
 // The continuous journey test walks to new gateways through the map.
 for(const z of [7,8,9,10,0]){
   await page.evaluate(z=>g.enter(z),z);
   assert.ok(await page.evaluate(z=>g.p.visited.includes(z),z));
   await shot(z?'07-wild'+z:'04-town');
 }
 // Force a fast win to exercise the UI state transitions and actual save/load using the real kill/reward code.
 for(let z=1;z<=4;z++){
   await travel(z);
   await page.evaluate(()=>{
     for(let i=0;i<3;i++){
       for(const m of [...g.mobs])g.hit(m,1e4);
       g.tick(.02,{});g.next=.01;g.tick(.02,{})
     }
     g.boss.active=true;g.boss.x=g.h.x+290;g.boss.y=g.h.y-38;g.special(g.boss);
     document.querySelectorAll('.banner').forEach(n=>n.remove());
   });
   await shot('12-boss'+z);
   await page.evaluate(()=>g.hit(g.boss,1e4));
   await page.waitForSelector('[data-act="settle"]');
   if(z===1){
     await page.evaluate(()=>document.querySelectorAll('.banner').forEach(n=>n.remove()));
     await key('l');await page.waitForFunction(()=>g.showLabels===false&&!g.drops.list.some(o=>o.label));
     await key('l');await page.waitForFunction(()=>g.showLabels&&g.drops.list.some(o=>o.label));
     await shot('12-loot');await clickGear();
     await key('Enter');await key('Escape');
     assert.ok(await page.evaluate(()=>g.cleared&&!panel&&g.drops.list.length>0));
   }
   await settle();
   await page.waitForSelector('[data-act^="seal:"]');
   await shot('13-win'+z);
   if(z===1){await page.reload();await click('resume')}
   await page.locator('[data-act^="seal:"]').first().click();
 }
 await shot('14-choice');await click('end:0');await shot('15-end');await click('town');await key('b');await click('quick');await shot('16-gear');await key('Escape');
 await key('k');await click('learn:0');await click('learn:0:1');await shot('16-arts');
 assert.deepEqual(await page.evaluate(()=>[g.p.arts[0],read(slot).school[0]]),[3,1]);
 await key('Escape');await key('m');await click('night');await shot('17-night');
 await page.evaluate(()=>{for(let i=0;i<2;i++){
  for(let j=0;j<3;j++)for(const m of [...g.mobs])g.hit(m,1e4);
  g.tick(.02,{});if(i===0){g.next=.01;g.tick(.02,{})}
 }});
 await settle();
 await page.waitForSelector('[data-act="boon:0"]');await shot('18-boon');await click('boon:0');
 assert.equal(await page.evaluate(()=>g.floor),2);
 await page.evaluate(()=>{g.h.immune=0;g.hurt(1e6)});await shot('19-dead');await click('town');await key('m');await click('cycle');await click('accept');
 assert.equal(await page.evaluate(()=>g.p.cycle),1);await page.reload();await click('resume');
 const recap=await page.evaluate(()=>({name:g.p.name,ends:g.p.ends,cycle:g.p.cycle,z:g.z,cleared:g.p.cleared,book:g.p.book,best:g.p.best,school:g.p.school[0]}));
 console.log(recap);assert.deepEqual(recap,{name:'顾疏影',ends:[0],cycle:1,z:0,cleared:0,book:[1,2,3,4],best:1,school:1});
 // Follow the three scenic destinations with the actual landscape and steering
 // enabled. Advance the simulation at 60 Hz for long empty stretches, then
 // present the scene and step over every reward before starting the next leg.
 await travel(11);
 const trip=await page.evaluate(()=>({coins:g.p.gold,gear:g.p.bag.length}));
 for(let i=0;i<3;i++){
   await key('m');await click('sights');
   if(!i)await shot('23-grove-map');
   await page.locator('.place[data-act="scenic:'+i+'"]').click();
   const arrival=await page.evaluate(index=>{
     const target=g.points.find(v=>v.scenic===index);
     for(let t=0;t<60*35&&!panel&&!target.seen;t++){
       g.tick(1/60,{});
       if(t%12===0)camera(g,.2)
     }
     camera(g);world(g,null,false);renderHUD();
     return {name:target.title,seen:target.seen,distance:dist(target,g.h),
       items:g.drops.list.map(o=>o.kind).sort(),zone:g.z}
   },i);
   assert.ok(arrival.zone===11&&arrival.seen&&arrival.distance<137,JSON.stringify(arrival));
   assert.deepEqual(arrival.items,i===2?['gold','item']:['gold']);
   await shot('24-grove-'+i);
   await page.evaluate(()=>{
     for(const o of [...g.drops.list]){
       if(!g.drops.list.includes(o))continue;
       if(!command({type:'loot',uid:o.id,run:false})||!g.drops.list.includes(o))throw Error('No approach to scenic drop');
       for(let n=0;n<60*8&&g.goal===o;n++)g.tick(1/60,{});
       if(g.drops.list.includes(o))throw Error('Scenic drop unreachable');
     }
   });
 }
 assert.ok(await page.evaluate(({coins,gear})=>g.p.gold>coins&&g.p.bag.length===gear+1&&
   g.points.filter(o=>o.scenic!=null).every(o=>read(slot).shrines.includes(o.stamp)),trip));
 const hike=await page.evaluate(()=>{
   const results=[];
   for(const corner of [{x:1005,y:990},{x:6795,y:3489}]){
     command({type:'walk',...corner,run:true});
     for(let i=0;i<60*35&&!panel&&g.goal;i++)g.tick(1/60,{});
     camera(g);world(g,null,false);renderHUD();
     results.push({z:g.z,distance:dist(g.h,corner),camera:[Math.round(cam.x),Math.round(cam.y)]});
   }
   return results
 });
 console.log('Grove diagonal',hike);
 assert.ok(hike.every(v=>v.z===11&&v.distance<9));
 await shot('25-grove-edge');
 // Isolated camera probe after the actual traversal. Directly position the
 // camera to render all 48 extreme views, independent of enemy aggro.
 const views=await page.evaluate(()=>{
   let count=0;
   for(let z=0;z<12;z++){
     g.enter(z);
     for(const x of [1005,6795])for(const y of [990,3489]){
       Object.assign(g.h,{x,y});camera(g);
       if(Math.abs(cam.x+W/2-x)>1||Math.abs(cam.y+H*.55-y)>1)throw Error('Camera clamp '+z);
       world(g,null,false);renderHUD();count++;
     }
   }
   return count
 });
 assert.equal(views,48);console.log('Rendered edge views',views);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
