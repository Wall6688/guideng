/** Steam key art for 归灯录. Run node tools/capsules.cjs.
 *  Needs Playwright Chromium and Python with Pillow for the EXE's icon.
 *  Optional env vars: PLAYWRIGHT_PATH, CHROME_PATH, PYTHON_PATH.
 *  Size references:
 *  https://partner.steamgames.com/doc/store/assets/standard
 *  https://partner.steamgames.com/doc/store/assets/libraryassets
 *  https://partner.steamgames.com/doc/store/assets
 */
'use strict';
const {join}=require('node:path');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const target=join(__dirname,'../steam/art');
const asset=file=>readFileSync(join(__dirname,'../app/art/',file));
const uri=(bytes,type='png')=>'data:image/'+type+';base64,'+bytes.toString('base64');
const icon=execFileSync(process.env.PYTHON_PATH||'python',[
  '-B','-c','import sys, build; sys.stdout.buffer.write(build.lantern(256))'
],{cwd:__dirname,windowsHide:true});
const table=[
  // name, output width and height, cover scale, x/y position in overscan,
  // title image width, centre x/y (all placements in relative units)
  ['store-header',920,430,1,0,.26,.415,.243,.458],
  ['store-small',462,174,1.28,0,.10,.589,.323,.503],
  ['store-main',1232,706,1,.2,.32,.405,.242,.453],
  ['store-vertical',748,896,1,.675,0,.79,.5,.801],
  ['library-capsule',600,900,1,.667,0,.85,.5,.825],
  ['library-header',920,430,1.088,.191,.20,.44,.26,.479],
  ['library-hero',3840,1240,1.14,.975,0],
  ['library-logo',1280,640],
  ['shortcut-icon',256,256],
  ['app-icon',184,184]
];
async function render({coverURL,logoURL,iconURL,table}) {
  const load=url=>{const image=new Image();image.src=url;return image.decode().then(()=>image)};
  const [cover,logo,icon]=await Promise.all([coverURL,logoURL,iconURL].map(load));
  const m='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">'+
    '<mask id="brush" mask-type="luminance" maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="640">'+
    '<image href="'+logoURL+'" width="1280" height="640"/></mask>'+
    '<rect width="1280" height="640" fill="#fffdf2" mask="url(#brush)"/></svg>';
  const brush=await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(m));
  const results=[];
  for(const [name,w,h,zoom,ax,ay,width,cx,cy] of table){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const g=canvas.getContext('2d',{alpha:name==='library-logo'||name==='shortcut-icon'});
    g.imageSmoothingQuality='high';
    const jpeg=name==='app-icon';
    if(name==='library-logo'){
      g.drawImage(brush,0,0);
      const p=g.getImageData(0,0,w,h).data;
      let clear=0,paint=0;
      for(let n=3;n<p.length;n+=4){
        if(p[n]===0)clear++;
        if(p[n]>225)paint++;
      }
      if(clear<w*h*.55||paint<w*h*.14)throw Error('Check luminance mask '+JSON.stringify({clear,paint}));
    }else if(jpeg||name==='shortcut-icon'){
      if(jpeg){
        g.fillStyle='#0b1d22';
        g.fillRect(0,0,w,h);
      }
      g.drawImage(icon,0,0,w,h);
    }else{
      const scale=Math.max(w/cover.width,h/cover.height)*zoom;
      const dw=scale*cover.width,dh=scale*cover.height;
      g.drawImage(cover,(w-dw)*ax,(h-dh)*ay,dw,dh);
      if(width){
        const gradient=(x,y,stops)=>{
          const grad=g.createLinearGradient(0,0,x,y);
          for(const [at,color] of stops)grad.addColorStop(at,color);
          g.fillStyle=grad;
          g.fillRect(0,0,w,h);
        };
        if(w<h){
          gradient(0,h,[[0,'#030b1200'],[.53,'#030b1200'],[.69,'#030b1280'],[.83,'#030b12ab'],[1,'#030b1278']]);
        }else if(name==='store-small'){
          gradient(w,0,[[0,'#03101847'],[.48,'#03101896'],[.58,'#031018a6'],[.732,'#03101800']]);
        }else{
          gradient(w,0,[[0,'#0310183b'],[.384,'#03101862'],[.552,'#03101800']]);
          gradient(0,h,[[0,'#030b1200'],[.84,'#030b1200'],[1,'#030b1240']]);
        }
        const tw=w*width,th=tw*logo.height/logo.width;
        g.globalCompositeOperation='screen';
        g.drawImage(logo,w*cx-tw/2,h*cy-th/2,tw,th);
      }
    }
    const data=canvas.toDataURL(jpeg?'image/jpeg':'image/png',.975);
    results.push({name,ext:jpeg?'jpg':'png',data});
  }
  return results;
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage({viewport:{width:1358,height:1030}});
    const outputs=await page.evaluate(render,{coverURL:uri(asset('cover.png')),logoURL:uri(asset('logo.png')),iconURL:uri(icon),table});
    mkdirSync(target,{recursive:true});
    const imgs={};
    for(const [i,{name,ext,data}] of outputs.entries()){
      const [key,w,h]=table[i],file=key+'-'+w+'x'+h+'.'+ext;
      if(key!==name)throw Error('Output mismatch');
      const bytes=key==='shortcut-icon'?icon:Buffer.from(data.split(',')[1],'base64');
      const src=uri(bytes,ext==='jpg'?'jpeg':'png');
      const ok=await page.evaluate(async({src,w,h})=>{
        const check=new Image();check.src=src;await check.decode();
        return check.naturalWidth===w&&check.naturalHeight===h;
      },{src,w,h});
      if(!ok)throw Error('Unexpected dimensions for '+file);
      writeFileSync(join(target,file),bytes);
      console.log(file,bytes.length);
      imgs[name]=src;
    }
    const css='*{margin:0}body{background:#11191c;display:flex;flex-wrap:wrap;gap:14px;padding:16px;align-items:flex-start}img{display:block}aside{display:grid;gap:14px}.mock{position:relative}.mock img+img{position:absolute;left:14px;bottom:18px}.row{display:flex;align-items:center;gap:12px}.logo{background:repeating-conic-gradient(#253338 0 25%,#35454a 0 50%) 0 0/24px 24px}';
    const out=(key,width,cls='')=>'<img src="'+imgs[key]+'" width="'+width+'" class="'+cls+'">';
    await page.setContent('<style>'+css+'</style>'+
      '<aside>'+out('store-vertical',348)+out('library-capsule',348)+'</aside>'+
      '<aside>'+out('store-main',463)+out('store-header',463)+out('library-header',463)+out('store-small',462)+
      '<div class="row">'+out('store-small',184)+out('store-small',120)+'</div></aside>'+
      '<aside>'+out('library-hero',485)+out('library-logo',485,'logo')+
      '<div class="row">'+out('shortcut-icon',256)+out('app-icon',184)+'</div>'+
      '<div class="row">'+out('app-icon',48)+out('app-icon',32)+out('app-icon',16)+'</div>'+
      '<div class="mock">'+out('library-hero',485)+out('library-logo',169)+'</div></aside>');
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await page.screenshot({path:join(__dirname,'capsules-preview.jpg'),quality:96,fullPage:true});
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
