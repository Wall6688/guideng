'use strict';
// Continuous progression via UI buttons and keyboard events. Advance simulation
// in fixed steps, drawing representative frames. No damage or reward overrides.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
 try{
  for(const job of [0,1,2]){
    const p=await b.newPage({viewport:{width:1280,height:720}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      let seed=41175;Math.random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../app/index.html')).href);
    await p.waitForSelector('nav .active');
    const report=await p.evaluate(job=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg+' panel '+panel)};
      const click=k=>{
        const parent=panel?overlay:g?hud:menu;
        const btn=parent.querySelector('[data-act="'+k+'"]');
        check(btn&&!btn.disabled,'Unavailable '+k);btn.click()
      };
      const send=(code,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
      const tap=k=>{send(k);send(k,'keyup')};
      const mapTo=(target,mode='travel')=>{
        tap('KeyM');click('region:'+target);click(mode+':'+target);
        if(mode==='walk'){
          check(g.goal?.to===target,'Road did not start');
          for(let i=0;i<60*25&&!panel&&g.z!==target;i++)g.tick(1/60,{});
        }
        if(panel==='confirm')click('accept');
        check(!panel&&g.z===target,'Failed to reach '+target);
      };
      const collect=()=>{
        const takeable=o=>o.kind==='gold'||(o.kind==='item'?g.p.bag.length<48:g.p.pots<20);
        const loot=g.drops.list,coins=g.run.coins+loot.filter(o=>o.kind==='gold').reduce((sum,o)=>sum+o.value,0);
        check(loot.some(o=>o.kind==='item'),'No gear on ground after boss');
        while(loot.some(takeable)){
          const o=loot.filter(takeable).sort((a,b)=>dist(g.h,a)-dist(g.h,b))[0];
          const ok=g.session.send({type:'loot',area:g.session.area,uid:o.id});
          check(ok&&g.goal===o&&loot.includes(o),'No movement before pickup');
          for(let j=0;j<60*45&&g.goal===o;j++)g.tick(1/60,{});
          check(!loot.includes(o)||!takeable(o),'Failed to collect '+o.kind);
        }
        check(g.run.coins===coins&&g.run.loot.length,'Loot totals');
        tap('Enter');
        if(loot.length)click('accept');
      };
      click('new');click('create:'+job);click('job:'+job);click('diff:0');
      const hero=['望川','疏影','玉衡'][job],input=document.getElementById('heroName');
      input.value=hero;input.dispatchEvent(new Event('input',{bubbles:true}));
      click('begin');click('close');
      check(g.p.name===hero&&g.z===5&&g.map.name==='落霞岛','New hero');
      mapTo(11,'walk');
      check(g.map.name==='桃花林'&&[17,18,19].every(k=>g.animals.some(o=>o.npc===k)),'Peach grove');
      let history=[];
      for(let z=1;z<=4;z++){
        if(panel==='map')tap('KeyM');
        tap('KeyB');click('quick');
        if(g.p.bag.length>=30 && g.p.bag.some(a=>a.q<2&&!a.locked&&!a.plus)){
          click('bulk');click('accept')
        }
        click('item:gear:0');
        const forge=overlay.querySelector('[data-act="forge"]');if(forge&&!forge.disabled)forge.click();
        tap('KeyB');
        const via=[null,11,0,8,9][z];
        if(g.z!==via)mapTo(via);
        check(!Land.allowed(g.p,z),'Undiscovered dungeon accessible');
        mapTo(Land.parent[z],'walk');
        check(Land.allowed(g.p,z),'Road did not unlock dungeon');
        if(z===1){mapTo(7,'walk');mapTo(0,'walk');check(g.p.home===0,'Town not discovered')}
        mapTo(z);send('Space');
        let looted=false,swaps=0;
        for(let j=0;j<900&&!panel&&!g.cleared;j++){
          const h=g.h,m=g.near();
          if(!g.cleared&&g.next>0&&swaps<g.wave){
            swaps=g.wave;tap('KeyB');click('quick');tap('KeyB');send('Space');
            if(!looted&&g.points.length){tap('KeyF');looted=true}
          }
          if(h.hp<g.s.hp*.62&&!h.cd[4])tap('KeyR');
          if(m&&!g.goal){
            const danger=g.alerts.some(w=>w.left<.32&&dist(h,w)<w.r&&dist(h,w)>=w.inner);
            if(danger&&!h.cd[3]){
              const aim=at(h,dir(m,h),130);
              cursor.x=aim.x-cam.x;cursor.y=aim.y-cam.y;tap('ShiftLeft')
            }
            else if(dist(h,m)<575&&!h.cd[2])tap('KeyE');
            else if(dist(h,m)<(job?560:242)&&!h.cd[1])tap('KeyQ')
          }
          for(let k=0;k<12&&!panel;k++)g.tick(1/60,{attack:held.has('Space'),vec:vec()});
          camera(g,.2);
          if(!(j%20)){world(g,null,false);renderHUD()}
        }
        send('Space','keyup');
        check(!panel&&g.cleared&&g.run.kills===25,'Chapter '+z+' did not clear');
        collect();
        check(panel==='clear','Missing settlement');
        const offers=g.p.pending.offers;
        history.push({z,kills:g.run.kills,seconds:Math.round(g.run.time),page:g.run.chest,loot:g.run.loot.length,coins:g.run.coins});
        click('seal:'+[0,5,3,1,2,4].find(i=>offers.includes(i)))
      }
      check(g.p.kills===100&&g.p.bosses===4&&panel==='ending','Missing ending');
      check(completeLetters(g.p),'Missing pages');
      click('end:'+job);click('town');check(read(job).ends.includes(job),'Ending not saved');
      return {hero,class:jobs[job].name,history,kills:g.p.kills,level:g.p.level,ending:endings[job][2]}
    },job);
    await p.reload();await p.locator('[data-act="resume"]').click();
    if(!await p.evaluate(([i,name])=>g.p.name===name&&g.p.ends.includes(i)&&g.p.kills===100&&!g.z&&[0,5,6,7,8,9,10,11].every(z=>g.p.visited.includes(z)),[job,report.hero]))throw Error('load regression');
    if(errors.length)throw Error(errors.join('\n'));
    console.log(JSON.stringify(report));await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
