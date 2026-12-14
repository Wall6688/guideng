'use strict';
// Capture a montage inside isolated Chromium with a fixed-step clock. The engine,
// HUD, character art, music and damage formulas are those of the shipped game.
const fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const {pathToFileURL}=require('node:url'),{once}=require('node:events');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const root=path.resolve(__dirname,'..'),dest=path.join(root,'steam'),stills=path.join(dest,'screenshots');
const ff=process.env.FFMPEG_PATH||cp.execFileSync('python',['-c','import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'],{encoding:'utf8'}).trim();
const longWalk=process.argv.includes('--grove');
const clips=longWalk?[['wander',690]]:[['blade',120],['town',85],['orchard',174],['jobs',78],['atlas',99],['beach',143],['storm',123],['arts',103],['ghost',123],['loot',193],['boss',201],['title',86]];
const total=clips.reduce((sum,v)=>sum+v[1],0),fps=30;
const frames={wander:{24:'16-island',126:'17-peach-grove',252:'18-path',570:'19-breeze'},orchard:{37:'20-meadow'},'blade':{32:'01-paper',64:'02-sword'},'town':{13:'03-town'},'atlas':{35:'10-world'},'beach':{21:'11-coast',64:'12-drops'},'arts':{71:'13-training'},'loot':{72:'14-outfit',133:'15-dressing'},'storm':{41:'04-bamboo',62:'05-lightning'},'ghost':{33:'06-snow',82:'07-lotus'},'boss':{77:'08-judge',133:'09-arena'}};
function install(duration){
 const actual=new OfflineAudioContext(2,Math.ceil(duration*48000),48000);
 let seed=29335;
 Math.random=()=> (seed=(seed*1664525+1013904223)>>>0)/4294967296;
 window.clockTime=0;
 window.AudioContext=function(){return new Proxy(actual,{get(o,k){
   if(k==='currentTime')return clockTime;
   if(k==='state')return 'running';
   const v=o[k];return typeof v==='function'?v.bind(o):v;
 }})};
 const times=[];
 window.setInterval=f=>{window.scoreTick=f;return 1};
 window.setTimeout=(fn,ms)=>{times.push([clockTime+ms/1000,fn]);return times.length};
 window.advanceSound=()=>{
   for(const rec of times){
     if(rec[0]<=clockTime&&rec[1]){
       const f=rec[1];rec[1]=null;
       // OfflineAudioContext cannot disconnect already scheduled notes until render.
       if(!f.toString().includes('disconnect'))f()
     }
   }
   window.scoreTick?.()
 };
 window.audioFile=async()=>{
   const out=await actual.startRendering(),a=out.getChannelData(0),b=out.getChannelData(1),v=new Int16Array(out.length*2);
   for(let i=0;i<out.length;i++){v[i*2]=32767*a[i];v[i*2+1]=32767*b[i]}
   const bytes=new Uint8Array(v.buffer),parts=[];
   for(let n=0;n<bytes.length;n+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(n,n+24576))));
   return parts.join('')
 };
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn)
}
function setup(clip){
 if(clip==='wander'||clip==='orchard'){
   const p=fresh(0);
   p.home=5;p.visited=[5];p.name='叶惊鸿';start(p);
   if(clip==='orchard')g.enter(11,5);
   camera(g);renderHUD();return
 }
 if(clip==='title'||clip==='jobs'){
   showTitle();ctx.drawImage(maps[5],0,0,W,H);
   if(clip==='jobs'){selectedJob=0;proposedName='叶惊鸿';showJobs()}
   sound.play(clip==='jobs'?'click':'win');return
 }
 const job={blade:0,town:0,atlas:0,beach:0,storm:1,arts:2,ghost:2,loot:2,boss:0}[clip],p=fresh(job);
 const z={blade:1,town:0,atlas:0,beach:0,arts:0,storm:2,ghost:3,loot:0,boss:4}[clip];
 p.level={blade:2,town:1,atlas:1,beach:1,arts:8,storm:5,ghost:8,loot:11,boss:11}[clip];
 p.unlocked=Math.max(z,clip==='loot'?4:1);p.cleared=p.unlocked-1;
 p.gold+=p.cleared*127;p.kills=p.cleared*25;p.seals[0]=p.cleared;
 for(let j=0;j<p.cleared;j++){
   for(let i=0;i<10;i++){
     const a=Loot.roll(job,j+1,0,i===9?'boss':i>6?'elite':'normal');
     if(Loot.power(a)>Loot.power(p.gear[a.slot])){
       if(p.gear[a.slot])p.bag.push(p.gear[a.slot]);
       p.gear[a.slot]=a
     }else p.bag.push(a)
   }
 }
 p.name=['叶惊鸿','江映雪','沈归舟'][job];
 if(['town','atlas','beach'].includes(clip)){p.home=5;p.visited=[5]}
 start(p);
 if(clip==='beach'){g.enter(6);g.h.x=3250;g.h.y=2160}
 if(clip==='arts'||clip==='ghost'){Arts.improve(p,1);if(clip==='ghost')Arts.improve(p,1,1)}
 if(clip==='atlas'||clip==='arts'){
   world(g,null,false);if(clip==='atlas')showMap(11);else showArts();return
 }
 if(z)g.enter(z);
 if(clip==='boss'){
   g.mobs=[];g.wave=3;g.spawn();g.h.x=OX+1290;g.h.y=OY+769;
   g.boss.x=OX+1660;g.boss.y=OY+725;g.boss.face=-1
 }
 if(clip==='storm'||clip==='ghost'){
   g.mobs=[];g.wave=1;g.spawn();g.h.x=OX+1260;g.h.y=OY+660;
   for(const [i,m] of g.mobs.entries()){m.x=g.h.x+275+Math.cos(i*2.4)*155;m.y=g.h.y+Math.sin(i*2.4)*195}
 }
 if(clip==='blade'){g.h.x=OX+991;g.h.y=OY+744}
 if(clip==='loot'){world(g,null,false);showBag(true)}
 else if(clip==='town')sound.play('start');
 camera(g);renderHUD()
}
function step([clip,j,n]){
 window.clockTime=n/30;
 if(!n){sound.scene('field');sound.unlock()}
 if(!j)setup(clip);
 advanceSound();
 if(clip==='wander'||clip==='orchard'){
   if(clip==='wander'&&j===33)g.interact(g.points.find(o=>o.to===11),true);
   const path=clip==='wander'?{159:[3830,1938],228:[4160,1995],300:[4440,2210],382:[5040,2335,true],455:[4885,1860],565:[4470,1680,true],621:[4250,1815]}:
      {30:[3900,2127],99:[4450,2185,true]};
   if(path[j]){
     if(g.z!==11)throw Error('Failed to reach grove at '+j);
     const [x,y,run=false]=path[j];command({type:'walk',x,y,run})
   }
   for(let i=0;i<2;i++){g.tick(1/60,{});camera(g,1/60)}
   world(g,null,false);renderHUD();return
 }
 if(clip==='title'){ctx.drawImage(maps[5],0,0,W,H);weather(clockTime,-1,true);return}
 if(clip==='jobs'){
   if(j===23||j===46){selectedJob++;showJobs();sound.play('click')}
   return
 }
 if(clip==='atlas'){if(j===49)showMap(9);return}
 if(clip==='arts'){if(j===43)action('learn:1:1');return}
 if(clip==='loot'){
   if(j===11){selected='gear:0';showBag()}
   if(j===29||j===52)action('forge');
   if(j===89){action('outfit');sound.play('click')}
   if([116,140,163].includes(j))action('turn:1');
   if(j===106)action('stride');
   if(j<89)previewGear(clockTime);else Fitting.draw(clockTime);
   return
 }
 const k=({blade:{14:1,55:2,99:3},beach:{19:5,32:1,46:2},storm:{4:5,15:1,48:2,102:3},ghost:{22:1,68:2},boss:{21:2,48:1,92:3,137:4,175:1}}[clip]||{})[j];
 const a=g.near()||g.h;
 if(k)g.use(k,a,k===3?-.68:null);
 let v=clip==='town'&&j>21&&j<60?.36:null;
 if(clip==='beach'&&j>=72&&!g.goal&&g.drops.list.length){const drop=g.drops.list.find(o=>o.kind==='item')||g.drops.list[0];command({type:'loot',uid:drop.id})}
 for(let i=0;i<2;i++){g.tick(1/60,{attack:!g.safe&&(clip!=='beach'||j<50),vec:v});camera(g,1/60)}
 world(g,null,cfg.shake);renderHUD();
 if(g.dead)throw Error('Unexpected death at '+clip+' '+j)
}
(async()=>{
 fs.mkdirSync(stills,{recursive:true});
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'guideng-capture-'));
 const base=path.join(tmp,'game.mp4'),pcm=path.join(tmp,'score.pcm');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
 let enc;
 try{
   const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.error(e));
   await p.addInitScript(install,total/fps);
   await p.goto(pathToFileURL(path.resolve(root,'app/index.html')).href);
   await p.waitForSelector('nav .active',{timeout:30000});
   await p.evaluate(fn=>{window.setup=eval('('+fn+')')},setup.toString());
   const cdp=await p.context().newCDPSession(p);
   enc=cp.spawn(ff,['-hide_banner','-loglevel','error','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-b:v','12M','-maxrate','19M','-bufsize','24M','-vf','fade=t=out:st='+(total/fps-.73)+':d=0.7',base],{windowsHide:true,stdio:['pipe','ignore','inherit']});
   const end=once(enc,'close');
   let n=0;
   for(const [clip,amount] of clips){
     for(let j=0;j<amount;j++){
       await p.evaluate(step,[clip,j,n++]);
       const still=frames[clip]?.[j];
       const shot=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:still?98:92,optimizeForSpeed:true})).data,'base64');
       if(still)fs.writeFileSync(path.join(stills,still+'.jpg'),shot);
       if(!enc.stdin.write(shot))await once(enc.stdin,'drain')
     }
     console.log(clip,n,total)
   }
   enc.stdin.end();
   if((await end)[0]!==0)throw Error('Video encode failed');
   const audio=Buffer.from(await p.evaluate(()=>audioFile()),'base64');
   fs.writeFileSync(pcm,audio);
   console.log('Stereo audio bytes',audio.length);
   cp.execFileSync(ff,['-y','-hide_banner','-loglevel','error','-i',base,'-f','s16le','-ar','48000','-ac','2','-i',pcm,'-c:v','copy','-c:a','aac','-b:a','224k','-af','afade=t=out:st='+(total/fps-1.3)+':d=1.3','-movflags','+faststart','-shortest',path.join(dest,longWalk?'Luoxia-Grove.mp4':'Guideng-Gameplay-v'+require('../app/package.json').version+'.mp4')],{windowsHide:true});
   fs.unlinkSync(pcm);fs.unlinkSync(base);fs.rmdirSync(tmp);
 }finally{if(enc?.stdin.writable)enc.stdin.end();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
