'use strict';
// Run node tests/directions.cjs [--preview]. Uses a private temporary browser.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const local='D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const {chromium}=require(process.env.PLAYWRIGHT_PATH||(fs.existsSync(local)?local:'playwright'));
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const tools=path.join(__dirname,'../tools');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync(exe)?exe:undefined)});
  try{
    const errors=[],page=await b.newPage({viewport:{width:1664,height:810}});
    page.on('pageerror',err=>{console.error(err);errors.push(err.message)});
    await page.goto(pathToFileURL(path.join(tools,'actors-dir-review.html')).href+'?still=.035');
    await page.waitForFunction(()=>ready,null,{timeout:15000});
    if(process.argv.includes('--preview')){
      for(const m of ['walk','stand','attack','rest','costumes']){
        await page.evaluate(m=>{mode=m;paint(m==='rest'?3.65:m==='attack'?.24:.034)},m);
        await page.locator('canvas').screenshot({path:path.join(tools,'actors-dir-'+m+'.png')})
      }
    }
    const result=await page.evaluate(()=>{
      let poses=0;
      const tmp=document.createElement('canvas'),w=tmp.width=440,h=tmp.height=382,g=tmp.getContext('2d',{willReadFrequently:true});
      const check=(cond,msg)=>{if(!cond)throw Error(msg)};
      const used=new Set();
      const oldDraw=g.drawImage.bind(g);
      // Record which source frame actually reached the canvas.
      g.drawImage=(im,...args)=>{used.add(im);oldDraw(im,...args)};
      function capture(job,d,t,opt={}){
        const angle=d*Math.PI/4;
        g.clearRect(0,0,w,h);
        Actors.draw(g,'h'+job,w/2,338,293,{t,direction:angle,angle,shadow:false,...opt});
        check(g.getTransform().isIdentity&&g.globalAlpha===1&&g.globalCompositeOperation==='source-over','Context leaked');
        const image=g.getImageData(0,0,w,h).data;
        let sum=0,hash=17,foot=0;
        for(let i=3;i<image.length;i+=4)if(image[i]>85){
          hash=Math.imul(hash^i^image[i-1],16777619);sum++;foot=Math.floor(i/4/w);
        }
        check(sum>5700&&sum<110000,'Empty pose: '+[job,d,t,sum]);
        check(foot>277&&foot<371,'Foot out of bounds: '+[job,d,t,foot]);
        poses++;return {image,hash}
      }
      let maskedPixels=0;
      for(let job=0;job<3;job++){
        const fronts=new Set();
        for(let d=0;d<8;d++){
          const {hash,image}=capture(job,d,0);fronts.add(hash);
          const tinted=capture(job,d,0,{gear:gears[4]});
          let total=0,head=0,mask=0;
          for(let j=0;j<image.length;j+=4){
            if(image[j+3]<95)continue;
            total++;
            if(Math.abs(image[j]-tinted.image[j])>8||Math.abs(image[j+1]-tinted.image[j+1])>8){
              mask++;if(j<4*w*99)head++
            }
          }
          check(mask>total*.07&&head===0,'Armor coverage: '+[job,d,mask,total,head]);maskedPixels+=mask;
          const runs=new Set();
          for(let step=0;step<4;step++){
            const t=(step+.5)*Math.PI/36;
            const pose=capture(job,d,t,{walk:true});
            runs.add(pose.hash);
            check(pose.hash!==capture(job,d,t,{walk:true,gear:gears[6]}).hash,'Uncolored moving armor')
          }
          check(runs.size>=3,'Missing stride: '+job+' '+d);
          capture(job,d,.75,{attack:.34,gear:gears[5]});capture(job,d,.75,{hurt:.9})
        }
        check(fronts.size===8,'Missing facing for '+job);
        const exported=gears.map(gear=>Actors.figure('h'+job,gear));
        check(new Set(exported).size===gears.length,'Lost armor preview');
        check(Actors.portrait('h'+job).length>1100,'Portrait failed');
        for(let n=0;n<260;n++)capture(job,0,n/12,{idle:n/12,seed:2.5});
      }
      check(used.size>100,'Too few independent poses');
      return {poses,independentFrames:used.size,maskedPixels};
    });
    assert.deepEqual(errors,[]);console.log(result)
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
