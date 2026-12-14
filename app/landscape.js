'use strict';
// Terrain uses world coordinates throughout. Scenery shares the Y-sorted pass
// with actors. Screen shake and UI scaling never move a collision footprint.
const Scape=(()=>{
 const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const crops={
   h:[[15,55,398,330],[430,39,394,345],[850,62,397,331],
      [0,421,422,410,.49],[424,453,412,335],[853,420,398,413],
      [42,871,343,339],[429,899,389,313],[847,855,401,368]],
   f:[[0,0,396,394,.49],[397,58,448,337,.34],[855,92,398,303],
      [0,494,409,264],[420,490,407,269],[841,491,413,268],
      [24,924,385,280],[441,829,379,410],[847,940,392,223]],
   t:[[0,0,416,402,.29],[419,0,410,404,.45],[832,0,422,401,.68],[0,415,415,391,.32],
      [334,497,488,305],[830,400,420,406],[28,834,296,417],[335,828,480,405],[817,813,431,432]],
   w:[[0,0,322,307,.37],[334,0,270,307],[623,21,326,257],[950,0,303,307],
      [0,314,311,302],[314,311,310,307],[629,305,309,311],[941,314,313,293],
      [9,622,295,312],[314,635,305,292],[630,620,300,309],[944,619,310,306],
      [0,935,305,318],[308,944,319,303],[629,937,313,311],[948,939,303,308]],
   c:[[10,0,371,341],[384,80,371,230],[756,27,365,298],[1141,0,287,346],
      [11,344,374,337],[393,344,355,324],[739,337,384,343],[1124,346,319,329],
      [19,688,332,387],[361,682,329,391],[699,688,427,371],[1130,679,305,398]]
 };
 const artIndex={t:20,w:22,c:23,h:24,f:25};
 const crop=k=>crops[k[0]][Number(k.slice(1))];
 const biomes=[
  ['c0','c1','c2','c3','c8','c9','w1'],['c4','c5','c6','c7','c6'],['w6','w6','w3','w1','w7','c7'],
  ['w8','w8','w9','w10','w11'],['c10','c9','c11','w13','w14','w15'],
  ['f1','f0','f2','f0','f8','f7','h5','f0','f2','f8'],['w3','w0','w2','w3','w1'],['w0','w1','w3','w5','w7'],
  ['w4','w5','w4','w6','w7'],['w9','w8','w10','w8','w11'],['w12','w13','w13','w14','w15'],
  ['f0','f1','f2','f0','f0','f2','f0','f1','t3','f2','f7','f8','f0','f2']
 ];
 const orchardPath=x=>2196+89*Math.sin((x-3420)*.0044)+53*Math.cos(x*.0028);
 const isTree=key=>['t0','t1','t2','t3','f0','f1','f2','h3'].includes(key);
 function layout(g){
    const z=g.z,r=random(100+z*713),props=[],trunks=[],grove=z===11,village=z===5;
    function add(art,x,y,ht,flip=r()>.5?1:-1){
      const [,,w,h,ax=.5]=crop(art),bloom=isTree(art),width=w/h*ht;
      props.push({art,x,y,ht,width,ax,flip,bloom,seed:r()*8,fade:1});
      if(/^h[0124]$/.test(art))trunks.push({x,y:y-ht*.245,r:ht*.29});
      if(bloom&&y>1040&&y<3439&&x>1060&&x<6740)
        trunks.push({x,y:y-ht*(art==='h3'?.24:.064),r:Math.max(17,ht*.079)})
    }
    function clear(x,y,margin){
      return !g.points.some(o=>Math.hypot(x-o.x,(y-o.y)*1.3)<margin)&&
        !props.some(o=>Math.hypot(x-o.x,(y-o.y)*1.28)<margin*.88)
    }
    if(grove){
      // Uneven margins and small openings around the animals. The two sides
      // of each path have different rhythms of old and younger trees.
      const laneTrees=[[3080,2090,2,280],[3280,1975,0,231],[3520,2005,1,290],
       [3690,1820,0,260],[3880,1975,0,286],[4060,1850,1,272],[4230,2000,2,256],
       [4465,1900,1,313],[3130,2505,0,320],[3380,2650,2,345],[3620,2518,2,234],
       [3800,2630,0,343],[4030,2560,1,265],[4270,2395,0,262],[4700,2490,1,287],
       [4990,2125,2,243],[5350,1960,2,281],[5620,2650,0,281],[4820,1700,2,287]];
      for(const [x,y,i,h] of laneTrees)add('f'+i,x,y,h);
      for(const [x,y,i,h] of [[3190,1920,1,232],[3400,1804,0,298],[3610,1750,2,207],[3960,1710,2,287],
        [4180,1860,0,218],[4320,1830,1,214],[3270,2610,0,171],[3850,2710,2,215],[3920,1950,2,150]]){
         add('f'+i,x,y,h)
      }
      for(const [x,y] of [[3140,1900],[4080,1745],[4580,2690],[5120,1940],[3420,2800],[2880,2170]]){
        add('h5',x-50,y-31,218);add('f7',x+20,y,196)
      }
      add('t5',4400,1540,335);add('t8',4160,1570,155);
      add('t8',2940,2780,158);add('t5',5900,3050,300);
      add('f6',3080,2110,150,1);add('f6',3260,2010,150,1);
      add('f6',3230,2465,143,-1);add('f6',3415,2560,143,-1);
      add('t6',3585,1978,111);add('f8',3160,2170,88);
    }else if(village){
      // Farm yards turn their doors towards the lane. Leave the approach
      // to each villager and the space under the arch open to foot traffic.
      const buildings=[
        ['h3',3850,2016,310,1],['h2',3240,1935,281,1],['h1',4205,1903,294,1],
        ['h0',3540,1880,247,1],['h7',3372,1988,96,-1],
        ['h4',3745,2510,254,-1],['h6',4030,2330,145,-1],['h7',3908,2444,93,1],
        ['h8',4490,2042,229,1],['h0',3060,2350,256,-1],['h4',2940,1645,225,1],
        ['h0',4510,2640,231,1],['h7',4660,2700,96,1],['h0',3500,2820,264,-1],
        ['h4',2480,2150,216,-1],['h6',2660,2260,135,1],['h0',2430,2390,245,1],
        ['h0',4680,1540,237,1],['h4',5010,1700,252,-1],['h1',5350,2630,244,1],
        ['h0',1970,1930,243,-1],['h4',5920,2570,261,1],['h0',2940,3010,213,1],
        ['h7',5190,2610,105,-1],['h6',4480,1530,111,1],['h0',2360,3100,245,-1],
        ['h4',5670,3150,235,1],['h0',6020,1860,261,-1],['h1',1610,2910,220,-1]
      ];
      for(const a of buildings)add(...a);
      // Stagger the orchard edges and windbreaks along the rear of each yard.
      for(const [x,y,n] of [[3650,1360,4],[3030,1640,3],[2510,1880,3],[2840,2320,3],
          [4080,2780,3],[5150,2110,4],[4740,2480,3],[2440,2760,3],[5300,1520,4]]){
         for(let j=0;j<n;j++)add(j%2?'f7':'h5',x+59*j,y-32*j,168+86*r());
      }
      for(const [x,y,i] of [[3580,1510,0],[3700,1530,2],[4340,1320,1],[4230,1490,0],[4800,1590,0],
         [2840,1920,2],[2890,2350,2],[2840,2075,0],[3290,2250,0],[2740,2750,1],[3690,2620,0],
         [4170,2400,1],[4520,2255,0],[2955,2840,0],[3970,2830,2],[4760,3100,0],[4850,2300,2],
         [4630,1740,0],[5000,2060,2],[4920,1390,0],[5670,2510,0],[2150,2270,0],[3400,1630,2]]){
         add('f'+i,x,y,151+r()*65);
      }
      for(const [key,x,y,ht] of buildings)if(/^h[0124]$/.test(key)){
        const side=r()>.5?1:-1;
        add('f8',x+side*ht*.48,y-ht*.10,45+r()*19);
        add('f8',x-side*ht*.37,y-ht*.05,29+r()*14)
      }
      // Diagonal rows of crops laid out in the same 2:1 projection as the roofs.
      function plot(x,y,ids,size=225){
         const step=.79*size;
         for(let i=0;i<ids.length;i++){
           const col=i%2,row=i>>1;
           add('f'+ids[i],x+(col-row)*step,y+(col+row)*step*.624,size,1)
         }
      }
      plot(3840,1250,'3435',236);plot(4620,1020,'53',221);
      plot(2650,2010,'54',192);plot(4320,2855,'4533',247);
      plot(5000,2200,'34',205);plot(3080,2740,'53',185);
      plot(1690,2440,'5345');plot(2050,1150,'34',208);
      plot(5560,1440,'435',208);plot(6500,2660,'35');plot(3900,3490,'35');
      plot(3200,3400,'4');plot(5620,2310,'5334',205);
      const fence=(x,y,d,n,len=216)=>{
        for(let i=0;i<n;i++)add('f6',x+i*len,y+i*d*len*.535,len*.732,-d)
      };
      fence(2960,1890,-1,2,181);fence(3500,2400,1,3,161);
      fence(4060,2550,-1,2,153);fence(4545,1828,-1,2,195);
      fence(4600,2200,1,2,170);fence(2800,2440,-1,2,163);
      fence(4140,1600,-1,2);fence(2580,3160,1,2);
      fence(5000,2640,1,2,148);fence(2270,2100,-1,2,159);
      fence(5570,2920,-1,2);fence(1990,2580,-1,2);
      const fringe=[
        [3080,1995,242],[3370,1665,239],[3630,1750,204],[3570,2330,218],
        [3200,2510,289],[3315,2460,175],[4260,2440,244],[4450,2316,267],
        [4660,2180,216],[4390,1855,236],[4545,1690,216],[4035,1580,269],
        [4730,1790,270],[2660,1625,266],[2340,1800,250],[2880,2210,212],
        [2500,2570,241],[3280,2870,231],[3860,2770,243],[4200,2590,216],
        [4060,2950,299],[5200,2280,223],[5260,1750,204],[5190,1560,264],
        [4440,1300,233],[4900,2590,251],[4030,1140,268],[3120,1310,232],
        [3565,1190,226],[2840,2630,205],[4940,2980,230],[5930,2060,282]
      ];
      for(const [i,[x,y,h]] of fringe.entries()){
         add(['f0','f2','f0','f1','f2'][i%5],x,y,h);
         if(i%3!==1)add('f8',x-42,y+22,43+r()*31)
      }
      for(const [x,y,n] of [[2910,1860,3],[3890,1625,2],[4370,1530,2],[5000,2450,2],
         [3430,2640,2],[2740,2250,2],[4530,2800,3],[3140,1220,3],[5250,1360,2],[5630,2700,2]]){
        for(let j=0;j<n;j++)add(j%2?'h5':'f7',x+j*87,y-j*41,165+r()*127)
      }
    }
    const band=grove?228:village?294:395;
    for(let line=0;line<Math.ceil(3220/band);line++){
      const ry=846+line*band;
      let x=490+350*r();
      while(x<7400){
        const y=ry+band*(r()-.5)*.79,dx=x-3900,dy=y-2190;
        const center=Math.abs(dx)<1150&&Math.abs(dy)<591;
        const list=biomes[z],art=list[Math.floor(r()*list.length)];
        const size=art==='f8'?52+r()*49:grove||village?167+r()*139:205+r()*137;
        const path=grove&&Math.abs(y-orchardPath(x))<120;
        const villageCenter=village&&Math.abs(x-3820)<940&&Math.abs(y-2160)<450;
        const border=y<1100||y>3450||x<1100||x>6740;
        if(!villageCenter&&!path&&(grove||village||!center)&&(border||r()<(grove?.88:.74))&&
          clear(x,y,grove?174:village?211:253)){
          add(art,x,y,size);
          if(grove&&r()>.71)add('f8',x+55,y+17,56+r()*60)
        }
        x+=(grove?175:village?215:365)+r()*(grove?226:village?302:371);
      }
    }
    if(!grove&&!village){
      // Outlying quarters for each district, including the three large encounter routes.
      const landmarks=['c2','c5','c7','w10','c10','c1','w2','w7','w7','w10','w14'];
      [[1780,1330],[6060,2740],[2850,3270]].forEach(([x,y])=>{
        if(clear(x,y,205))add(landmarks[z],x,y,292)
      })
    }
    if(grove){
      // Flowering understory along each side of the main trail.
      for(const p of props.slice())if(p.bloom&&r()<.58){
        add('f8',p.x+(r()<.5?-1:1)*(70+r()*77),p.y+8+r()*34,42+r()*40)
      }
      for(const [x,y,h,i] of [[3220,1660,428,0],[3730,1590,391,2],[4190,1765,351,1],
        [3660,2780,384,2],[4480,2760,330,1],[4870,1860,396,0],[5220,2730,412,1]]){
        if(clear(x,y,143))add('f'+i,x,y,h*.83)
      }
    }
    if(grove||village)for(const o of props.slice()){
      if(o.bloom&&o.art!=='h3'){
         if(r()<.76)add('f8',o.x-12+r()*34,o.y+6,18+r()*25);
      }else if(o.art==='f6')add('f8',o.x+o.flip*o.width*.29,o.y-o.ht*.48,29+r()*22)
    }
    props.sort((a,b)=>a.y-b.y);
    // Moss and small stones cannot occlude a character. Bake them into
    // the shared terrain texture instead of sorting and scaling every frame.
    const groundCover=props.filter(o=>o.art==='f8'&&o.ht<=82);
    return {z,props:props.filter(o=>o.art!=='f8'||o.ht>82),groundCover,trunks,dust:falling(z)}
 }
 // Steering around circular root footprints. Long click routes choose an
 // outside tangent before reaching a tree, keeping the trunk on one side.
 function steer(scene,h,angle,len,to){
    const dx=Math.cos(angle),dy=Math.sin(angle);
    let ahead=Infinity,turn=angle;
    for(const p of scene.trunks){
      const x=p.x-h.x,y=p.y-h.y;
      if(Math.abs(x)>112||Math.abs(y)>112)continue;
      const along=dx*x+dy*y,cross=dx*y-dy*x;
      if(along<=0||along>=ahead||Math.abs(cross)>=p.r+1)continue;
      const d=Math.hypot(x,y);
      if(to){
        if(dist(to,p)<p.r+1.5&&dist(h,to)<p.r*2+3){
          if(d<=p.r+1)return {angle,len:0};
          len=Math.min(len,d-p.r-1);continue
        }
        if(d>p.r+69||along>dist(h,to)+p.r)continue;
      }else if(d>p.r+len)continue;
      const sign=Math.abs(cross)<.02?1:Math.sign(cross);
      turn=Math.atan2(y,x)-sign*Math.asin(Math.min(1,(p.r+1.7)/Math.max(p.r,d)));
      ahead=along;
    }
    return {angle:turn,len}
 }
 function paintSprite(c,key,x,y,size,flip,lean=0){
    const [sx,sy,w,h,axis=.5]=crop(key),width=w/h*size;
    c.save();c.translate(x,y);c.scale(flip,1);if(lean)c.rotate(lean);
    c.scale(width/w,size/h);c.translate(-axis*w,-h);
    // The slim tree and the boulder overlap their nominal cells at the bottom.
    if(key==='t3'||key==='t4'){
      c.beginPath();
      if(key==='t3'){
        c.moveTo(0,0);c.lineTo(415,0);c.lineTo(415,180);c.lineTo(294,214);
        c.lineTo(285,391);c.lineTo(0,391);
      }else{
        c.moveTo(133,0);c.lineTo(488,0);c.lineTo(488,305);c.lineTo(0,305);c.lineTo(0,159);c.lineTo(109,92);
      }
      c.closePath();c.clip()
    }
    c.drawImage(maps[artIndex[key[0]]],sx,sy,w,h,0,0,w,h);
    c.restore()
 }
 const stamps=new Map();
 let stampBytes=0;
 function blit(c,o){
    const zoom=cv.width/W;
    const h=Math.max(16,Math.round(o.ht*zoom/(o.ht<82?4:9))*(o.ht<82?4:9)),key=o.art+':'+h+':'+o.flip;
    let el=stamps.get(key);
    const [,,sw,sh,ax=.5]=crop(o.art);
    if(!el){
       const w=Math.ceil(h*sw/sh);
       el=makeCanvas(w,h);
       paintSprite(el.getContext('2d'),o.art,o.flip===1?ax*w:(1-ax)*w,h,h,o.flip);
       while(stampBytes>64*1024*1024&&stamps.size){
         const k=stamps.keys().next().value,a=stamps.get(k);
         stampBytes-=a.width*a.height*4;stamps.delete(k)
       }
       stamps.set(key,el);stampBytes+=w*h*4
    }else{
       stamps.delete(key);stamps.set(key,el)
    }
    c.drawImage(el,Math.round(o.x*zoom-el.width*(o.flip===1?ax:1-ax))/zoom,
       Math.round(o.y*zoom-h)/zoom,el.width/zoom,h/zoom)
 }
 const canopy=makeCanvas(660,540),oc=canopy.getContext('2d');
 function scenery(c,g,o){
    const h=g.h,x=o.x,y=o.y,t=g.t;
    const mid=x+o.flip*(.5-o.ax)*o.width,dx=h.x-mid,dy=y-h.y;
    const covers=dy>=0&&dy<o.ht+15&&Math.abs(dx)<o.width*.49+12;
    const lean=o.bloom&&o.seed<1.7&&o.art!=='h3'?(.006*Math.sin(t*1.28+o.seed)+.01*wind(t+x*.0005)):0;
    if(o.ht<82)return blit(c,o);
    if(!covers&&o.fade>.99){
      // Sprites are rasterized once per scale and shared between trees. Keep
      // the closest boughs moving against the breeze, not the entire screen.
      if(!o.bloom||o.seed>=1.7||Math.abs(dx)>475||Math.abs(dy)>348)
          return blit(c,o);
      return paintSprite(c,o.art,x,y,o.ht,o.flip,lean)
    }
    o.fade+=((covers?.26:1)-o.fade)*.24;
    const left=Math.round(mid-330),top=Math.round(y-508);
    oc.clearRect(0,0,660,540);paintSprite(oc,o.art,x-left,y-top,o.ht,o.flip,lean);
    const cx=h.x-left,cy=h.y-top-72;
    const lens=oc.createRadialGradient(cx,cy,56,cx,cy,153);
    lens.addColorStop(0,'rgba(0,0,0,'+(1-o.fade)+')');lens.addColorStop(1,'transparent');
    oc.globalCompositeOperation='destination-out';oc.fillStyle=lens;oc.fillRect(0,0,660,540);
    oc.globalCompositeOperation='source-over';c.drawImage(canopy,left,top)
 }
 let castShadow;
 function initShadow(){
   castShadow=makeCanvas(196,96);
   const p=castShadow.getContext('2d');
   p.translate(98,48);p.scale(1,.49);
   const fill=p.createRadialGradient(0,0,0,0,0,98);
   fill.addColorStop(0,'#271013e6');fill.addColorStop(.59,'#29142067');fill.addColorStop(1,'#39132000');
   p.fillStyle=fill;p.fillRect(-98,-98,196,196)
 }
 // Project alpha silhouettes onto the terrain once, with a small contact
 // shadow at the foot of each trunk. All shadows stay behind the actors.
 function gardenShadows(c,scene){
    const silhouettes=new Map();
    for(const o of scene.props){
      const {art,ht,width:w,x,y,ax,flip}=o;
      const tree=o.bloom&&art!=='h3',bamboo=art==='h5'||art==='f7';
      let stamp=silhouettes.get(art);
      if(!stamp){
        const [,,sw,sh]=crop(art);
        stamp=makeCanvas(sw,sh);
        const mask=stamp.getContext('2d');
        paintSprite(mask,art,ax*sw,sh,sh,1);
        mask.globalCompositeOperation='source-in';
        mask.fillStyle='#18211c';mask.fillRect(0,0,sw,sh);
        silhouettes.set(art,stamp)
      }
      c.save();c.translate(x,y);
      if(tree||bamboo){
         const a=bamboo?.93:.4;
         c.globalAlpha=.40;c.drawImage(castShadow,-w*a/2,-ht*.085,w*a,ht*.114);
         c.translate(0,-ht*.016);
         c.transform(1,0,-.44,.28,0,0);
         c.globalAlpha=tree?.32:.24
      }else{
         const field=/^f[3456]$/.test(art);
         if(!field&&art!=='h8'){
           c.globalAlpha=.33;c.drawImage(castShadow,-w*.57,-ht*.32,w*1.14,ht*.38)
         }
         c.translate(ht*.019,field?2:ht*.021);
         c.transform(1,0,field?-.024:-.18,field?1:.97,0,0);
         c.globalAlpha=art==='f8'?.36:.47
      }
      c.scale(flip,1);c.drawImage(stamp,-w*ax,-ht,w,ht);
      c.restore()
    }
 }
 function shadows(c,scene){
   if(!castShadow)initShadow();
   if(scene.z===5||scene.z===11)return gardenShadows(c,scene);
   for(const o of scene.props){
      const w=o.width;
      if(/^f[3456]$/.test(o.art))continue;
      c.save();c.translate(o.x,o.y-o.ht*.03);c.rotate(-.12);
      c.globalAlpha=.74;c.drawImage(castShadow,-w*.43,-w*.08,w*.86,w*.16);
      c.globalAlpha=.72;c.drawImage(castShadow,-w*.55,-w*.20,w*1.2,w*.4);
      if(o.bloom){
        const dx=w*(.5-o.ax)*o.flip;
        c.globalAlpha=.47;c.drawImage(castShadow,dx+68-w*.62,10-w*.30,w*1.24,w*.6)
      }
      c.restore()
   }
 }
 const poses=[
   [28,4,296,344],[384,4,319,344],[739,4,312,344],[1086,4,362,344],
   [20,376,276,313],[377,376,296,313],[738,376,305,313],[1106,376,326,313],
   [30,741,270,294],[364,741,302,294],[698,742,374,264],[1132,745,284,286]
 ];
 function critter(c,a,t){
   const type=a.npc-17,cycle=(a.gaitDistance||0)/(type===0?36:18);
   const frame=a.walk?2+(Math.floor(cycle)%2):a.graze>.48?1:0;
   const [x,y,w,h]=poses[type*4+frame],size=a.ht*(type===2&&frame===2?.88:1);
   const bob=a.hop+(a.walk?Math.abs(Math.sin(cycle*Math.PI))*2:Math.sin(t*2+a.seed)*.7);
   glow(a.x,a.y-2,a.ht*(type===2?.8:.56),'#311811ab',.28);
   c.save();c.translate(a.x,a.y-bob);c.scale(a.face,1);
   c.drawImage(maps[21],x,y,w,h,-size*w/h*.5,-size,size*w/h,size);c.restore()
 }
 // Sample at the native terrain density. Only the current region is resident.
 // Subtle feathered transitions let the ground continue past the old 1-screen
 // plate without magnifying houses, paths or textures as the world grows.
 let floor=null,overview=null,zone=-1;
 const density=.64;
 function swatch(image,x,y,w,h,fadeX,fadeY){
   const src=makeCanvas(Math.ceil(w*image.width),Math.ceil(h*image.height)),c=src.getContext('2d');
   c.drawImage(image,-Math.round(x*image.width),-Math.round(y*image.height));
   c.globalCompositeOperation='destination-in';
   for(const [dx,dy,k] of [[src.width,0,fadeX],[0,src.height,fadeY]]){
     const m=c.createLinearGradient(0,0,dx,dy);m.addColorStop(0,'transparent');
     m.addColorStop(k,'black');m.addColorStop(1-k,'black');m.addColorStop(1,'transparent');
     c.fillStyle=m;c.fillRect(0,0,src.width,src.height)
   }
   return src
 }
 function build(scene){
    const z=scene.z,img=terrain(z),r=random(211+z*17);
    if(!floor)floor=makeCanvas(Math.ceil(MW*density),Math.ceil(MH*density));
    const c=floor.getContext('2d',{alpha:false});
    c.resetTransform();c.drawImage(img,0,0,floor.width,floor.height);
    c.scale(density,density);
    // Interior slopes and plazas use overlapping areas taken from the unobstructed
    // floor of each region. Keep the first and last strips for the shore or ridge.
    const wood=z===5||z===11;
    if(!wood){
    const [top,depth]=z===6?[.365,.27]:[.35,.311];
    const pieces=[.151,.245,.332].map(x=>swatch(img,x,top,.535,depth,.118,.146));
    for(let row=0;row<13;row++){
      const y=315+row*287;
      let x=-422-r()*792;
      while(x<MW){
        const seed=r(),w=1560+235*r(),h=516+70*r();
        c.save();c.translate(x,y+r()*43);
        if(seed<.48){c.translate(w,0);c.scale(-1,1)}
        c.drawImage(pieces[Math.floor(3*r())],0,0,w,h);
        c.restore();x+=w*(.59+r()*.083)
      }
    }
    }else{
      // The same olive soil runs from the vegetable plots into the orchard.
      // Mirror the base and interrupt repeated patches with smaller soft swatches.
      const soil=maps[26],w=1410,h=988;
      for(let i=0;i*w<MW;i++)for(let j=0;j*h<MH;j++){
        c.save();c.translate((i+i%2)*w,(j+j%2)*h);
        c.scale(i%2?-1:1,j%2?-1:1);c.drawImage(soil,0,0,w+1,h+1);c.restore()
      }
      const tuft=swatch(soil,.11,.19,.73,.55,.32,.33);
      for(let i=0;i<83;i++){
        c.drawImage(tuft,r()*MW-500,r()*MH-275,660+510*r(),370+295*r())
      }
    }
    // Rim of the district. Let a stream, wall or beach appear as the player
    // reaches the outskirts. Every overlaid landmark is placed individually.
    const sky=swatch(img,0,0,1,.55,.108,.23),low=swatch(img,0,.40,1,.60,.108,.25);
    for(let i=0;i<5;i++){
      const x=(i-1)*2060+2560;
      c.save();c.translate(x,0);if(i%2){c.translate(2630,0);c.scale(-1,1)}
      c.drawImage(sky,0,wood?235+r()*36:515+r()*66,2630,803);
      c.drawImage(low,0,wood?3355+r()*28:3050+r()*54,2630,940);c.restore()
    }
    if(!wood&&z!==6){
       const core=swatch(img,.045,.14,.91,.725,.147,.22);
       c.drawImage(core,OX+117,OY+205,2366,1061)
    }
    if(wood){
      Lanes.draw(c,scene,r);
      // Patches of fallen petals curve around the roots; they stay anchored
      // to the ground while the airborne layer crosses the paths.
      for(const o of scene.props)if(o.bloom){
        const x=o.x,y=o.y;
        for(let n=0;n<(z===11?212:107);n++){
          const a=r()*Math.PI*2,d=(.33+.66*r())*o.width*.64;
          const px=x+Math.cos(a)*d+18,py=y+Math.sin(a)*d*.48;
          c.fillStyle=['#fff1e6c9','#ffacc9c2','#d74469ab','#bf184a92'][n%4];
          c.beginPath();c.ellipse(px,py,1.5+3*r(),.9+1.3*r(),r()*2,0,Math.PI*2);c.fill()
        }
      }
    }
    for(let i=0;i<77;i++){
       const x=r()*MW,y=r()*MH,a=180+r()*510,m=c.createRadialGradient(x,y,0,x,y,a);
       const col=i%2?'#001d2b':wood?'#ffbc78':'#e4be7d';
       m.addColorStop(0,col+(wood?'22':'24'));m.addColorStop(1,col+'00');
       c.fillStyle=m;c.fillRect(x-a,y-a,2*a,2*a)
    }
    shadows(c,scene);
    for(const o of scene.groundCover)paintSprite(c,o.art,o.x,o.y,o.ht,o.flip);
    if(wood){
      // A few tufts grow around the base of trees, posts and mud walls.
      for(const o of scene.props){
        if(o.ht<100||/^f[3456]$/.test(o.art))continue;
        for(let n=0;n<32;n++){
          const a=r()*Math.PI*2,d=12+r()*24;
          const x=o.x+d*Math.cos(a),y=o.y-6+.39*d*Math.sin(a);
          c.fillStyle=['#273115ac','#6b7623bb','#c9bd6486','#a8aa4095'][n%4];
          c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*12-6,y-2-r()*6);c.lineTo(x+2.5,y);c.fill()
        }
      }
    }
    // Rebuild a single small overview for the real physical map, instead
    // of sampling millions of terrain pixels on every HUD refresh.
    overview=makeCanvas(520,293);
    const oc=overview.getContext('2d');oc.drawImage(floor,0,0,520,293);
    oc.scale(520/MW,293/MH);
    for(const o of scene.props)paintSprite(oc,o.art,o.x,o.y,o.ht,o.flip);
    zone=z
 }
 function ground(c,g,sx,sy,zoom){
    if(zone!==g.z)build(g.landscape);
    c.save();c.resetTransform();
    c.drawImage(floor,sx/zoom*density,sy/zoom*density,W*density,H*density,0,0,cv.width,cv.height);
    c.restore()
 }
 function radar(c,g,w,h){
    c.drawImage(zone===g.z?overview:terrain(g.z),0,0,w,h);
    if(g.goal){
       c.beginPath();c.moveTo(g.h.x*w/MW,g.h.y*h/MH);c.lineTo(g.goal.x*w/MW,g.goal.y*h/MH);
       c.strokeStyle='#fdf7ca';c.lineWidth=1.4;c.stroke();
       c.beginPath();c.arc(g.goal.x*w/MW,g.goal.y*h/MH,5,0,2*Math.PI);c.stroke()
    }
 }
 function wind(t){return .62*Math.sin(t*.73)+.31*Math.sin(t*1.53+.54)+.26*Math.sin(t*.38+1.8)}
 function falling(z){
    if(z!==11&&z!==5)return [];
    const r=random(z+4321);
    return Array.from({length:z===11?278:62},(_,i)=>({
      x:r()*1800,y:r()*1100,size:1.85+r()*3.65,speed:17+26*r(),p:r()*TAU,layer:i%3===0?1:0,tint:i%5
    }))
 }
 const petalColors=['#ffe7de','#ff94b4','#ffcad4','#f66d92','#ffd4d5'];
 const mod=(n,d)=>(n%d+d)%d;
 // Shafts of sunlight and the vignette can share one transparent surface.
 const sunset=makeCanvas(W,H);
 function light(){
    const c=sunset.getContext('2d');
    c.drawImage(shades[0],0,0);
    const warm=c.createRadialGradient(140,-50,20,140,-50,821);
    warm.addColorStop(0,'#ffd39448');warm.addColorStop(1,'#ffd39400');
    c.fillStyle=warm;c.fillRect(0,0,W,H);
    const grad=c.createLinearGradient(0,0,W*.3,H);
    grad.addColorStop(0,'#ff8f6b40');grad.addColorStop(.42,'#ffb87617');grad.addColorStop(1,'#ff5a5a00');
    c.fillStyle=grad;c.fillRect(0,0,W,H);
    c.transform(1,0,.46,1,0,0);
    for(const [x,w] of [[-210,116],[-25,245],[65,51],[268,127],[635,230],[1180,90]]){
       const beam=c.createLinearGradient(x,0,x+w,0);
       beam.addColorStop(0,'#ffdaa100');beam.addColorStop(.52,'#ffe0a61c');beam.addColorStop(1,'#ffe9bf00');
       c.fillStyle=beam;c.fillRect(x,0,w,H)
    }
    return sunset
 }
 let lit=null;
 function atmosphere(){return lit||=light()}
 function petals(c,g,layer){
    if(!g.landscape.dust.length)return;
    const t=g.t,drift=26*t-32*Math.cos(t*.73)-7*Math.cos(t*1.53+.54),breeze=wind(t);
    c.save();
    for(const d of g.landscape.dust){
      if(d.layer!==layer)continue;
      const phase=t*.98+d.p,swirl=31*Math.cos(phase)+9*Math.cos(phase*2.1);
      const parallax=layer?1.061:.984;
      const dx=mod(d.x+drift*(.68+d.size*.14)+swirl-cam.x*parallax,1800)-132;
      const dy=mod(d.y+d.speed*t+11*Math.sin(phase*1.6)-cam.y*parallax,1100)-100;
      if(dx<-12||dx>W+12||dy<-10||dy>H+10)continue;
      const s=d.size*(layer?1.3:.88),angle=phase*.68+Math.sin(d.p+t*1.5)*.77+breeze*.25;
      c.save();c.translate(dx+cam.x,dy+cam.y);c.rotate(angle);c.scale(s,s*(.14+.69*Math.abs(Math.sin(phase))));
      c.globalAlpha=layer?.92:.77;c.fillStyle=petalColors[d.tint];
      c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.6,-.8,.67,-.98,1,-.4);
      c.lineTo(.76,-.08);c.lineTo(1,.18);c.bezierCurveTo(.75,1,-.38,.87,-1,0);c.fill();
      c.restore()
    }
    c.restore()
 }
 function terrainLayer(scene){
   if(zone!==scene.z)build(scene);
   return floor
 }
 return {layout,steer,ground,terrainLayer,shadows,atmosphere,petals,scenery,critter,paintSprite,radar}
})();
