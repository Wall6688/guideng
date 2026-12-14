const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const {pathToFileURL}=require('node:url');
const {join}=require('node:path');
(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
    try {
        const page=await browser.newPage({viewport:{width:1600,height:930}});
        const errors=[];
        page.on('pageerror',e=>{errors.push(e);console.error(e)});
        page.on('console',msg=>console.log(msg.text()));
        await page.goto(pathToFileURL(join(__dirname,'actors-review.html')).toString()+'?pose=.231');
        await page.waitForFunction(()=>settled && [...document.images].every(el=>el.naturalWidth),null,{timeout:6000});
        await page.screenshot({path:join(__dirname,'actors-preview.png')});
        console.log(await page.evaluate(()=>{
            const c=document.createElement('canvas');
            c.width=280; c.height=180;
            const g=c.getContext('2d',{willReadFrequently:true});
            let tested=0;
            for(const id of ids){
                for(const src of [Actors.figure(id),Actors.portrait(id)]){
                    if(!src.startsWith('data:image/png;base64,')||src.length<1024)
                        throw Error('Missing portrait for '+id);
                }
                const captures=[];
                for(const t of [0,.046,.128,.228,.305,.51,.8,1.3]){
                    g.clearRect(0,0,c.width,c.height);
                    const walking=t>0&&t<.5;
                    Actors.draw(g,id,140,147,100,{
                        walk:walking,t,attack:t>.5&&t<1?t:0,hurt:t>1?.9:0,
                        face:t>1?-1:1,shadow:false
                    });
                    const pixels=g.getImageData(0,0,c.width,c.height).data;
                    let count=0;
                    for(let i=3;i<pixels.length;i+=4) if(pixels[i]>108)count++;
                    if(count<360||count>11000)throw Error(id+' has abnormal opaque area '+count+' at '+t);
                    if(!g.getTransform().isIdentity||g.globalAlpha!==1||g.globalCompositeOperation!=='source-over')
                        throw Error('Dirty canvas after '+id);
                    captures.push(count);
                    tested++;
                }
                if(id[0]==='h'&&new Set(captures).size<5)throw Error('Missing run frames for '+id);
            }
            return {actors:ids.length,poses:tested,portraitExports:ids.length*2};
        }));
        if(errors.length)process.exitCode=1;
    } finally { await browser.close() }
})()
