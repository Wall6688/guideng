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
 const page=await browser.newPage({viewport:{width:1536,height:864}});
 page.setDefaultTimeout(30000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',e=>{if(e.type()==='error')console.error(e.text())});

 await page.goto(pathToFileURL(path.resolve(__dirname,'../app/index.html')).href);
 await page.waitForSelector('nav .active');
 const info=await page.evaluate(()=>{
   const p=fresh(0);p.home=5;p.name='叶惊鸿';p.visited=[5];start(p);
   const scenes=[];
   for(const z of [0,1,2,3,4,5,6,7,8,9,10,11]){
     g.enter(z);camera(g);world(g,null,false);
     const scene=g.landscape,props=scene.props;
     scenes.push({z,props:props.length,trees:scene.trunks.length});
   }
   let seed=335,count=0,miss=[];
   const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(const z of [5,11]){
   g.enter(z);
   const field=g.landscape;
   for(let i=0;i<320;i++){
     const from={x:1015+r()*5770,y:995+r()*2485},to={x:1015+r()*5770,y:995+r()*2485};
     if(field.trunks.some(t=>dist(t,to)<t.r+8||dist(t,from)<t.r+8))continue;
     const pos={...from};
     const run=i%2===0;
     for(let t=0;t<4000&&dist(pos,to)>8;t++){
       const d=Scape.steer(field,pos,dir(pos,to),(run?345:162)/60,to);move(pos,d.angle,d.len,run);
     }
     if(dist(pos,to)>8)miss.push({z,from,to,pos});else count++
   }
   }
   return {scenes,count,miss}
 });
 console.log(info.scenes,'Reached',info.count,'misses',info.miss.length,info.miss.slice(0,2));
 await page.evaluate(()=>{
   const review=document.createElement('canvas');
   review.id='contact';review.width=1536;review.height=1152;
   review.style.cssText='position:fixed;z-index:9999;inset:0;width:1536px;height:1152px';
   document.body.append(review);
   const c=review.getContext('2d');c.imageSmoothingQuality='high';
   for(let z=0;z<12;z++){
     g.enter(z);g.h.x=2040;g.h.y=1910;g.effects=[];camera(g);world(g,null,false);
     c.drawImage(cv,512*(z%3),288*Math.floor(z/3),512,288)
   }
   window.requestAnimationFrame=()=>0
 });
 await page.setViewportSize({width:1536,height:1152});
 await page.locator('#contact').screenshot({path:path.join(where,'29-districts.jpg'),quality:92});
 await page.evaluate(()=>{
   $('contact').remove();g.enter(11,5);camera(g);g.t=1;world(g,null,false);renderHUD()
 });
 await page.setViewportSize({width:1536,height:864});await page.waitForTimeout(120);
 await page.screenshot({path:path.join(where,'30-spring.jpg'),quality:96});
 assert.equal(info.miss.length,0);
 assert.ok(info.count>520);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
