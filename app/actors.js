'use strict';

// Frame sheets for 归灯录. Ground contact is always at the supplied world
// coordinate, irrespective of the weapon, tassels or ribbons in a pose.
window.Actors = (() => {
  const base = new URL('art/', document.currentScript.src);
  const sprites = Object.create(null);
  const sheet = Object.create(null);
  const portraitCache = Object.create(null);
  function canvas(w,h) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c;
  }

  // Read the source sheets in parallel. Keep the loaded images off the DOM.
  const loadSheet = name => new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=new URL('actors-'+name+'.js',base);
    tag.onerror=()=>reject(new Error('无法读取角色图集 '+name));
    sheet[name]=url=>{
      const img=new Image();
      img.onload=()=>{tag.remove();resolve(img)};
      img.onerror=()=>reject(new Error('无法解码角色图集 '+name));
      img.src=url;
    };
    document.head.append(tag);
  });
  window.__guidengSprite = (name,url)=>sheet[name](url);

  const palette={
    h0:'#ff5224',h1:'#65eaff',h2:'#e890ff',npc:'#ff9e27',pet:'#23ecde',
    m0:'#ee4027',m1:'#2aefc4',m2:'#ff2910',m3:'#ffac16',
    m4:'#ffc478',m5:'#ff1919',m6:'#ff4f27',m7:'#acf0ff',
    b0:'#ff4938',b1:'#45ffc2',b2:'#ff6330',b3:'#ee47ff'
  };
  const halo = Object.create(null);
  function disc(color) {
    if(halo[color]) return halo[color];
    const c=canvas(128,128),g=c.getContext('2d');
    const fill=g.createRadialGradient(64,64,0,64,64,64);
    fill.addColorStop(0,color);
    fill.addColorStop(.23,color+'a0');
    fill.addColorStop(1,color+'00');
    g.fillStyle=fill;
    g.fillRect(0,0,128,128);
    return halo[color]=c;
  }
  function frame(id,img,l,t,r,b,ax=.5,scale=1,ay=1,outline) {
    const w=r-l, h=b-t, image=canvas(w,h);
    const src=image.getContext('2d', {willReadFrequently: id[0]==='h'});
    if(outline) {
      // Some poses share slanted gutters in the original sprite atlas.
      src.beginPath();
      for(const [x,y] of outline)src.lineTo(x-l,y-t);
      src.closePath();
      src.clip();
    }
    src.drawImage(img,l,t,w,h,0,0,w,h);
    sprites[id]={image,w,h,ax,ay,scale};
  }
  function hitFlash(f) {
    if (!f.white) {
      const g=(f.white=canvas(f.w,f.h)).getContext('2d');
      g.drawImage(f.image,0,0);
      g.globalCompositeOperation='source-in';
      g.fillStyle='#fff8e9';
      g.fillRect(0,0,f.w,f.h);
    }
    return f.white;
  }
  function init(hero,fiend,big,wrath,run,strike) {
    frame('m0a',strike,6,36,446,398,.469,.86);
    frame('m1a',strike,452,21,876,407,.515,.824);
    frame('m2a',strike,888,59,1376,367,.481,.74,1,
          [[888,59],[1331,59],[1331,198],[1376,204],[1376,313],[1328,367],[888,367]]);
    frame('m3a',strike,1328,4,1774,415,.491,.968,1,
          [[1331,4],[1774,4],[1774,415],[1328,415],[1328,367],[1376,313],[1376,204],[1331,198]]);
    frame('m4a',strike,1,479,438,874,.41,.91,1,
          [[1,479],[438,479],[438,579],[393,639],[393,874],[1,874]]);
    frame('m5a',strike,399,434,874,874,.491,.923,1,
          [[445,434],[874,434],[874,874],[399,874],[399,644],[445,581]]);
    frame('m6a',strike,864,430,1339,875,.478,.987,1,
          [[889,430],[1339,430],[1339,659],[1321,669],[1321,875],[864,875],[864,769],[889,693]]);
    frame('m7a',strike,1325,485,1774,875,.422,.89,1,
          [[1343,485],[1774,485],[1774,875],[1325,875],[1325,670],[1343,659]]);
    frame('h0r0',run,12,13,418,312,.532,.834);
    frame('h0r1',run,449,14,718,317,.628,.856);
    frame('h0r2',run,789,16,1149,316,.582,.841);
    frame('h0r3',run,1191,7,1452,323,.646,.881);
    frame('h1r0',run,26,337,424,641,.546,.859);
    frame('h1r1',run,462,335,706,658,.664,.916);
    frame('h1r2',run,802,339,1154,656,.551,.876);
    frame('h1r3',run,1199,336,1450,659,.643,.916);
    frame('h2r0',run,15,665,440,991,.536,.845);
    frame('h2r1',run,453,668,710,1008,.675,.882);
    frame('h2r2',run,792,670,1164,996,.552,.845);
    frame('h2r3',run,1198,673,1454,1014,.627,.882);
    frame('b0a',wrath,10,69,495,466,.46,.89);
    frame('b1a',wrath,502,16,954,469,.55,.98);
    frame('b2a',wrath,1001,90,1536,457,.44,.836);
    frame('b3a',wrath,9,557,507,947,.48,.91,1,
          [[9,557],[507,557],[507,650],[449,746],[462,845],[507,900],[507,947],[9,947]]);
    frame('peta',wrath,457,564,1033,866,.54,.74,1,
          [[536,564],[1033,564],[1033,866],[457,866],[457,721],[536,650]]);
    frame('m0',fiend,17,5,377,440);
    frame('m1',fiend,465,0,816,435,.5,.87);
    frame('m2',fiend,869,70,1331,415,.5,.87);
    frame('m3',fiend,1351,5,1771,438);
    frame('m4',fiend,13,448,390,887);
    frame('m5',fiend,422,439,867,884,.5,.93);
    frame('m6',fiend,867,439,1318,887);
    frame('m7',fiend,1346,467,1772,881,.5,.93);
    frame('b0',big,5,0,498,509);
    frame('b1',big,510,0,993,515);
    frame('b2',big,1034,0,1508,513);
    frame('b3',big,9,509,501,1023);
    frame('pet',big,511,590,1012,943,.5,.87);
    frame('npc',big,1098,517,1497,1024);
    frame('h0',hero,30,0,294,390,.64);
    frame('h0w',hero,395,26,724,378,.59,.93);
    frame('h0a',hero,769,55,1254,383,.49,.86);
    frame('h1',hero,21,390,287,800,.62);
    frame('h1w',hero,366,412,691,795,.62,.95);
    frame('h1a',hero,771,431,1210,795,.54,.9);
    frame('h2',hero,20,801,300,1253,.57);
    frame('h2w',hero,359,822,706,1246,.61,.95);
    frame('h2a',hero,761,836,1224,1242,.54,.91);
  }
  // Atlas rows contain four independent (left, centre of gravity, right)
  // triples. Each has its own ground anchor, so a flying cloak / extended
  // blade doesn't visually displace the standing foot as the hero turns.
  const layouts={
    n:[
      [9,346,64,183,295,411,549,680,797,909,1027,1133,1273,1406],
      [366,713,73,178,281,399,549,635,793,910,1001,1147,1272,1374],
      [730,1079,68,178,279,388,547,666,794,912,1014,1127,1274,1399]
    ],
    ne:[
      [4,357,32,210,334,386,573,685,769,928,1025,1116,1305,1413],
      [361,714,42,204,315,382,558,664,769,924,1014,1112,1281,1392],
      [721,1082,34,211,297,374,556,662,767,923,1015,1106,1285,1394]
    ],
    e:[
      [0,356,30,186,265,346,526,638,669,888,1020,1068,1237,1430],
      [359,713,42,185,267,354,520,638,658,867,1021,1063,1232,1421],
      [720,1085,43,183,270,342,511,653,655,861,993,1064,1231,1420]
    ],
    se:[
      [2,359,30,212,291,370,552,662,731,916,1012,1097,1276,1388],
      [363,714,40,203,300,368,550,663,748,902,997,1108,1275,1390],
      [725,1085,44,193,300,358,547,661,746,894,982,1091,1263,1394]
    ],
    s:[
      [2,356,33,181,292,395,546,691,749,909,1048,1116,1271,1414],
      [363,719,56,182,304,392,545,684,762,909,1045,1125,1270,1416],
      [721,1083,48,181,299,386,541,681,768,905,1040,1125,1268,1420]
    ],
    idle:[
      [1,353,54,213,303,406,576,701,763,938,1025,1125,1294,1383],
      [354,722,45,201,298,405,551,681,764,910,1023,1132,1281,1402],
      [724,1086,56,191,297,412,548,655,770,909,1011,1124,1268,1395]
    ]
  };
  function installDirection(tag,img){
    layouts[tag].forEach(([top,bottom,...row],job)=>{
      for(let i=0;i<4;i++){
        const [l,centre,r]=row.slice(i*3,i*3+3);
        let scale=1;
        if(tag==='e') scale=[1,.958,.96,1][i];
        else if(i>0&&tag!=='idle') scale=tag==='s'||tag==='n'?.957:i===2?.938:.92;
        const key='h'+job+tag+i;
        frame(key,img,l,top,r,bottom,(centre-l)/(r-l),scale);
        // Alpha test at load time suppresses subvisible matte pixels from the
        // transparent atlas. Feather coverage over the edge of the silhouette.
        const f=sprites[key],c=f.image.getContext('2d'),pixels=c.getImageData(0,0,f.w,f.h);
        const a=pixels.data;
        for(let j=3;j<a.length;j+=4) {
          if(a[j]<42)a[j]=0;
          else if(a[j]<95)a[j]*=(a[j]-42)/53;
        }
        c.putImageData(pixels,0,0);
      }
    })
  }
  const originalSheets=['hero','fiend','big','wrath','run','strike'];
  const ready=Promise.all([...originalSheets,...Object.keys(layouts).map(k=>'dir-'+k)].map(loadSheet)).then(imgs=>{
    init(...imgs);
    Object.keys(layouts).forEach((k,i)=>installDirection(k,imgs[i+originalSheets.length]));
    delete window.__guidengSprite;
    for(const name in sheet)delete sheet[name];
  });

  // Portrait crops use a head centre and a square side in frame coordinates.
  const crops={
    h0:[.656,.157,.355], h1:[.582,.173,.365], h2:[.592,.16,.362],
    m0:[.722,.275,.52], m1:[.642,.37,.71], m2:[.83,.49,.69],
    m3:[.654,.388,.67], m4:[.69,.258,.54], m5:[.68,.219,.465],
    m6:[.659,.245,.57], m7:[.717,.193,.478],
    b0:[.553,.213,.453], b1:[.657,.258,.59], b2:[.624,.199,.45],
    b3:[.583,.176,.383], pet:[.826,.478,.616], npc:[.5,.156,.326]
  };
  // Four cloth tones follow the armor set. Trim follows rarity. Only recolor
  // the cape, sleeve panels and embroidery matching the source cloth dyes;
  // skin, hair, sword, lantern and the face are left at their source colors.
  const fabric=[
    [63,54,38, 163,131,87, 252,225,173],    // homespun
    [13,54,43, 37,158,108, 172,248,192],   // leaf
    [26,33,71, 69,86,183, 186,219,255],   // 逐影
    [10,51,60, 18,157,164, 167,253,255],  // 诵名
    [79,13,47, 199,43,107, 255,197,208],  // 借命
    [78,31,18, 202,100,29, 255,231,156]   // 渡厄
  ];
  const thread=[
    [46,47,47, 138,151,149, 247,244,220],
    [37,55,36, 135,175,109, 255,253,174],
    [16,44,76, 90,178,243, 235,255,255],
    [57,25,88, 203,119,243, 255,251,255],
    [93,35,1, 250,162,39, 255,248,174]
  ];
  function ramp(tones) {
    const table=new Uint8ClampedArray(256*3);
    const colors=[5,4,8,...tones,255,255,255];
    const knots=[0,59,135,218,255];
    for(let i=1;i<knots.length;i++){
      const lo=knots[i-1],hi=knots[i];
      for(let t=lo;t<=hi;t++){
        const weight=(t-lo)/(hi-lo);
        for(let c=0;c<3;c++)table[t*3+c]=colors[i*3+c]*weight+colors[i*3+c-3]*(1-weight);
      }
    }
    return table;
  }
  const clothRamp=fabric.map(ramp),trimRamp=thread.map(ramp);
  const armorStyle=armor=>armor?1+Math.min(4,armor.q|0)+5*(armor.set>=0?2+(armor.set%4):(armor.q?1:0)):0;
  function dressed(key,style) {
    const f=sprites[key];
    if(!style||key[0]!=='h')return f.image;
    if(f.costume?.style===style)return f.costume.image;
    const {w,h}=f,job=+key[1],q=(style-1)%5;
    const cloth=clothRamp[Math.floor((style-1)/5)],metal=trimRamp[q];
    const src=f.image.getContext('2d').getImageData(0,0,w,h);
    const data=src.data;
    for(let i=w*Math.floor(h*.238)*4;i<data.length;i+=4) {
      if(data[i+3]<48)continue;
      const red=data[i],green=data[i+1],blue=data[i+2];
      const dye=job===0?Math.min(red*.705-green,red*.78-blue)
                 :job===1?Math.min(blue-red-5,blue-green-2)
                 :Math.min(red-green-5,blue-green-8,blue-red+3);
      const stitch=Math.min(green-blue-(red-green)*.69,red-green-8);
      if(dye<=0&&stitch<=0)continue;
      const lut=dye>0?cloth:metal;
      const shoulder=Math.min(1,Math.max(0,(i/(w*h*4)-.238)*24));
      const power=shoulder*Math.min(1,dye>0?dye/13:stitch/11);
      const v=dye<=0?red*.43+green*.45+blue*.12:job===0?red*.6+green*.3+blue*.1:
        job===1?blue*.38+red*.38+green*.24:red*.42+green*.12+blue*.46;
      const j=Math.min(255,Math.round(v*(.92+.042*q)))*3;
      for(let c=0;c<3;c++)data[i+c]+=(lut[j+c]-data[i+c])*power;
    }
    const image=canvas(w,h);
    image.getContext('2d').putImageData(src,0,0);
    // Hold at most one recolored variant per pose even after many swaps.
    f.costume={style,image};
    return image;
  }
  function figure(id,gear) {
    if(!sprites[id])return '';
    const style=armorStyle(gear?.[1]);
    const key=id+'-figure';
    if(portraitCache[key]?.style!==style)portraitCache[key]={style,url:dressed(id,style).toDataURL()};
    return portraitCache[key].url;
  }
  function portrait(id,gear) {
    if(!sprites[id])return '';
    const style=armorStyle(gear?.[1]);
    if(portraitCache[id]?.style===style)return portraitCache[id].url;
    const {w,h}=sprites[id],image=dressed(id,style);
    const [cx,cy,span]=crops[id] || [.5,.34,.66];
    const c=canvas(192,192),g=c.getContext('2d'),k=c.width/(h*span);
    g.imageSmoothingQuality='high';
    g.drawImage(image,96-cx*w*k,96-cy*h*k,w*k,h*k);
    const url=c.toDataURL();
    portraitCache[id]={style,url};
    return url;
  }
  // Emissive sockets in normalized frame space. Passes are additive so
  // cloth remains visible even on a light background.
  const sockets={
    h2n0:[.815,.49,.113],h2n1:[.892,.5,.108],h2n2:[.855,.515,.11],h2n3:[.88,.51,.11],
    h2s0:[.79,.505,.127],h2s1:[.277,.6,.118],h2s2:[.296,.62,.12],h2s3:[.256,.624,.12],
    h2ne0:[.86,.494,.116],h2ne1:[.55,.62,.105],h2ne2:[.586,.64,.12],h2ne3:[.55,.616,.12],
    h2se0:[.86,.469,.115],h2se1:[.426,.60,.119],h2se2:[.439,.6,.12],h2se3:[.43,.63,.12],
    h2e0:[.882,.48,.12],h2e1:[.399,.46,.127],h2e2:[.55,.46,.125],h2e3:[.793,.163,.12],
    h2idle0:[.836,.262,.145],h2idle1:[.665,.398,.145],h2idle2:[.401,.714,.146],h2idle3:[.655,.678,.12],
    b0a:[.56,.225,.085],b1a:[.70,.289,.124],
    b2a:[.53,.233,.092],b3a:[.536,.168,.126,'#ff2515'],peta:[.803,.272,.152],
    h2r0:[.242,.573,.117,'#73f998'],h2r1:[.364,.547,.116,'#73f998'],
    h2r2:[.264,.606,.117,'#73f998'],h2r3:[.406,.544,.116,'#73f998'],
    m1a:[.752,.432,.287,'#ff9621'],m2a:[.751,.37,.069],m3a:[.561,.54,.156],
    m4a:[.553,.197,.061],m6a:[.692,.343,.072],m7a:[.51,.095,.092],
    npc:[.876,.27,.24], pet:[.899,.555,.112],
    h0:[.616,.684,.053,'#ffce62'], h0a:[.96,.20,.145,'#ffcc65'],
    h1:[.868,.206,.118],h1a:[.94,.19,.22],
    h2:[.884,.464,.137,'#73f998'],h2w:[.43,.56,.144,'#73f998'],
    h2a:[.904,.354,.2,'#73f998'],
    m1:[.65,.34,.35],m2:[.88,.485,.076],m3:[.694,.352,.142],
    m4:[.724,.194,.065],m6:[.682,.242,.087],m7:[.773,.183,.061],
    b0:[.562,.183,.091],b1:[.667,.201,.104],
    b2:[.649,.171,.08],b3:[.587,.141,.121,'#ff2515']
  };
  const compass=['e','se','s','se','e','ne','n','ne'];
  const heading=angle=>(Math.round(angle*4/Math.PI)%8+8)%8;
  const steps=[1,2,3,2];
  // Articulated upright steps. Coordinates in the standing-frame crop describe
  // the knee and boot contours. Side profiles get a shaded far leg. Long robes
  // with both boots hidden use the existing rear-view stepping poses.
  const boots={
    h0e0:[[151,273,133,273,168,273,167,320,196,343,196,356,131,356,134,326]],
    h0se0:[[149,273,134,271,162,271,151,316,151,357,121,357,123,327],
           [205,280,193,277,217,277,217,311,245,332,245,346,193,346]],
    h0ne0:[[198,270,177,268,215,268,212,323,238,336,237,353,180,353],
           [159,282,149,282,166,282,166,307,174,320,168,330,137,336]],
    h0n0:[[146,268,131,267,155,267,173,338,136,338],
          [96,286,86,285,103,284,105,338,68,338,68,321,84,311]],
    h0s0:[[120,272,106,272,134,272,132,312,132,354,96,354,96,327,107,315],
          [175,271,162,271,190,271,186,320,200,343,199,354,165,354]],
    h1e0:[[143,271,134,268,155,268,155,321,176,342,174,350,132,350]],
    h1se0:[[143,266,129,266,154,266,144,308,149,350,124,350,124,319]],
    h1ne0:[[177,274,166,271,186,271,185,323,204,343,203,351,166,349]],
    h1s0:[[121,264,109,262,132,262,134,347,126,354,112,354,110,347]],
    h2e0:[[143,279,135,278,156,278,156,335,173,355,157,360,133,357]],
    h2se0:[[142,276,129,275,157,275,150,332,159,355,138,358,130,346]],
    h2ne0:[[192,279,181,278,198,276,199,326,213,345,209,354,182,349]],
    h2s0:[[129,273,118,272,143,272,143,348,136,356,121,355,118,345]]
  };
  function articulated(key,image){
    const f=sprites[key],{w,h}=f;
    if(f.parts?.image===image)return f.parts;
    const torso=canvas(w,h),body=torso.getContext('2d');
    body.drawImage(image,0,0);
    const legs=boots[key].map(([x,y,...pairs])=>{
      const boot=canvas(w,h),c=boot.getContext('2d');
      const outline=new Path2D();
      for(let i=0;i<pairs.length;i+=2)outline.lineTo(pairs[i],pairs[i+1]);
      outline.closePath();c.clip(outline);c.drawImage(image,0,0);
      body.globalCompositeOperation='destination-out';body.fill(outline);
      // Robes close behind the moving boot.
      if(key[1]!=='0'){
        body.save();body.clip(outline);body.globalCompositeOperation='source-over';
        body.drawImage(image,34,0);body.restore()
      }
      return {x,y,boot}
    });
    if(legs.length===1){
      const boot=canvas(w,h),c=boot.getContext('2d');
      c.drawImage(legs[0].boot,0,0);c.globalCompositeOperation='source-atop';
      c.fillStyle='#09172b62';c.fillRect(0,0,w,h);legs.push({...legs[0],boot})
    }
    return f.parts={image,torso,legs}
  }
  function walkingPose(g,key,image,left,top,dw,dh,phase){
    const {torso,legs}=articulated(key,image),{w,h}=sprites[key];
    const side=key.endsWith('e0'),diagonal=key.length===5,robe=key[1]!=='0';
    g.save();g.translate(left,top);g.scale(dw/w,dh/h);
    const leg=(index)=>{
      const {x,y,boot}=legs[index],a=phase+index*Math.PI;
      const step=Math.cos(a),raised=Math.max(0,-Math.sin(a));
      const angle=(side?(diagonal?.35:.48):.08)*step;
      const depth=robe&&!side?(index?-.18:.18):0;
      // Keep the planted foot at ground level and lift only the returning leg.
      const stretch=(1-raised)*(1/Math.cos(angle)-1);
      g.save();g.translate(x+step*(side?2:0),y-raised*(side?9:14)-(index&&robe?4:0));
      g.scale(1,1+stretch);
      if(depth)g.rotate(depth);
      g.rotate(-angle);g.drawImage(boot,-x,-y);g.restore()
    };
    leg(1);
    if(key[1]==='0'){leg(0);g.drawImage(torso,0,0)}
    else {g.drawImage(torso,0,0);leg(0)}
    g.restore()
  }
  function heroPose(id,o,dir,step) {
    const tag=compass[dir];
    if(o.attack>0){
      if(o.attack>=.8)return tag==='e'?id+'w':id+tag+2;
      if(tag==='s')return id+'e2';
      if(tag==='n'||tag==='ne')return id+'e3';
      return id+'a';
    }
    if(o.walk){
      if(o.running===false&&boots[id+tag+0])return id+tag+0;
      if(tag==='e')return id+'r'+step;
      if(tag==='s'&&step===2&&id!=='h0')return id+'e1';
      return id+tag+steps[step];
    }
    return id+tag+0;
  }
  // No mutable random state. A replay or second viewer can reproduce idle
  // gestures from the hero seed and the instant this rest began.
  function gesture(id,t,idle,seed,dir) {
    if(!(idle>=1.8))return null;
    const lane=Math.floor((idle-1.8)/4.85),start=Math.round((t-idle)*8);
    const rand=Math.abs(Math.sin(seed*14.215+lane*42.26+start*1.36+Number(id[1])+1));
    const progress=(idle-1.8-lane*4.85-rand*1.35)/(1.53+rand*.42);
    if(progress<0||progress>=1)return null;
    const group=Math.floor(lane/4);
    const spin=Math.abs(Math.sin(group*77.7+seed*9.1+start+Number(id[1])))*43758;
    const pose=(Math.floor(spin)+(spin%1<.5?1:3)*lane)%4;
    // Turn through the profile when the viewer could otherwise see an
    // instantaneous switch between the front and back of a character.
    const edge=Math.min(progress,1-progress);
    const turn=dir>=5&&edge<.078?'e0':edge<.14?'se0':'idle'+pose;
    return {key:id+turn,pose,progress,envelope:Math.max(0,Math.sin(Math.PI*(progress-.14)/.72))};
  }
  const hands=[
    [[.785,.307],[.47,.39],[.685,.23],[.76,.106]],
    [[.8,.066],[.58,.287],[.583,.24],[.861,.203]],
    [[.84,.262],[.657,.399],[.724,.14],[.862,.201]]
  ];
  function idleLight(g,hero,gesture,w,h,x,y,alpha) {
    const {pose,progress:p,envelope:q}=gesture;
    if(!q)return;
    const [u,v]=hands[hero][pose];
    g.save();
    g.translate(x+u*w,y+v*h);
    g.globalCompositeOperation='lighter';
    if(hero===0&&pose<2){
      // A highlight runs from the pommel to the tip of the blade.
      const shift=(p-.18)*1.35;
      g.translate(w*shift*(pose===0?.076:.49),-h*shift*(pose===0?.288:.11));
    }
    const tint=['#ffcc76','#70d8ff','#83f9ce'][hero];
    const r=h*(pose===2?.046:.086)*q;
    g.globalAlpha=alpha*q*.78;
    g.drawImage(disc(tint),-r,-r,2*r,2*r);
    if(hero===0) {
      g.fillStyle='#fff3ce';g.rotate(p*3.28);
      g.fillRect(-r,-.88,r*2,1.76);g.fillRect(-.83,-r,1.66,r*2);
    } else if(pose!==2){
      for(let i=0;i<7;i++){
        const phase=(p*1.57+i/7)%1;
        const a=i*2.4+7*p;
        const dx=Math.cos(a)*h*.093,dy=Math.sin(a)*h*.045-h*phase*.173;
        const s=r*(.22+.67*(1-phase));
        g.globalAlpha=alpha*q*Math.sin(phase*Math.PI)*.8;
        g.drawImage(disc(tint),dx-s,dy-s,2*s,2*s);
        g.fillStyle='#ffffff';g.fillRect(dx,dy,h*.009,h*.012);
      }
    }
    g.restore();
  }
  function draw(g,id,x,y,height,o={}) {
    if(!sprites[id]||height<=0)return;
    const t=o.t||0, seed=o.seed||0;
    let face=o.face===-1?-1:1;
    const atk=o.attack||0, hurt=Math.max(0,Math.min(1,o.hurt||0));
    const angle=o.angle??(face===-1?Math.PI:0);
    const hero=id[0]==='h', boss=id[0]==='b', wolf=id==='m2'||id==='pet';
    const floating=id==='m1'||id==='m5'||id==='m7';
    const color=palette[id], walk=!!o.walk;
    const strolling=hero&&walk&&o.running===false&&!atk;
    // Travel rather than elapsed time keeps strides in sync with speed bonuses.
    const swing=hero&&Number.isFinite(o.gaitDistance)?o.gaitDistance*Math.PI/60:
      t*(hero?strolling?8.5:18:9.8)+seed;
    const breathe=t*2.7+seed;
    const stride=walk?Math.abs(Math.sin(swing+(hero&&!strolling?.786:0))):0;
    const thrust=atk>0?Math.sin(Math.PI*Math.sqrt(atk)):0;
    const pulse=.86+.14*Math.sin(t*3.8+seed);
    const alpha=g.globalAlpha;
    const h=height;
    let key=id,action=null;
    if(hero&&Number.isFinite(o.direction)){
      const dir=heading(atk>0?angle:o.direction);
      face=dir>=3&&dir<=5?-1:1;
      if(!walk&&!atk&&!hurt)action=gesture(id,t,o.idle,seed,dir);
      key=action?.key||heroPose(id,o,dir,Math.floor(swing*2/Math.PI)&3);
    }
    else if(atk>0&&atk<.78)key=id+'a';
    else if(hero&&atk>0)key=id+'w';
    else if(hero&&walk)key=id+'r'+(Math.floor(swing*2/Math.PI)&3);
    const f=sprites[key]||sprites[id];
    const dh=h*f.scale, dw=dh*f.w/f.h;
    const lift=floating?h*(.1+.04*Math.sin(breathe*1.4)):stride*h*(wolf?.075:strolling?.016:.043);
    g.save();
    g.translate(x,y);
    if(o.shadow!==false) {
      const shadow=disc('#020109');
      const sw=(wolf?1.37:1.05)*h;
      g.globalAlpha=alpha*(floating?.46:.78);
      g.drawImage(shadow,-sw/2,-h*.128,sw,h*.28);
      if(!floating)g.drawImage(shadow,-sw*.29,-h*.06,sw*.58,h*.12);
      if(hero||boss||floating||id==='pet'||id==='npc') {
        g.globalCompositeOperation='lighter';
        g.globalAlpha=alpha*pulse*(hero?.27:.19);
        g.drawImage(disc(color),-h*.64,-h*.25,h*1.28,h*.51);
        g.globalAlpha=alpha*pulse*(boss?.28:.19);
        g.drawImage(disc(color),-h*.6,-h*1.04,h*1.2,h*1.2);
        g.globalCompositeOperation='source-over';
      }
      g.globalAlpha=alpha;
    }

    const advance=h*thrust*(hero?.11:wolf?.19:.127);
    g.translate(Math.cos(angle)*advance-hurt*h*.038*face,
                Math.sin(angle)*advance-lift-h*thrust*(wolf?.085:.032));
    g.scale(face,1);
    const sway=(floating?.036:.012)*Math.sin(breathe);
    const lean=atk>0?(thrust-.3)*.16:strolling?.019*Math.sin(swing):walk?.023*Math.sin(2*swing):action?
      sway+action.envelope*[.022,.05,.017,-.03][action.pose]:sway;
    g.rotate(lean-hurt*.065);
    const left=-dw*f.ax, top=-dh*f.ay;
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality=hero?'high':'medium';
    const image=hero?dressed(key,armorStyle(o.gear?.[1])):f.image;
    if(strolling&&boots[key])walkingPose(g,key,image,left,top,dw,dh,swing);
    else g.drawImage(image,left,top,dw,dh);
    if(hurt>0) {
      g.globalAlpha=alpha*hurt*.76;
      g.drawImage(hitFlash(f),left,top,dw,dh);
      g.globalAlpha=alpha;
    }
    if(action&&o.shadow!==false)idleLight(g,+id[1],action,dw,dh,left,top,alpha);
    if(!hurt&&o.shadow!==false&&sockets[key]){
      const [u,v,size,glowColor=id==='h2'?'#73f998':color]=sockets[key];
      const r=dh*size*pulse;
      g.globalCompositeOperation='lighter';
      g.globalAlpha=alpha*pulse*(boss?.36:.74);
      g.drawImage(disc(glowColor),left+dw*u-r,top+dh*v-r,2*r,2*r);
    }
    if(!hurt&&(hero||boss||floating||id==='pet'||id==='npc')) {
      g.globalCompositeOperation='lighter';
      if(o.shadow!==false) {
        const count=boss?6:hero?4:2;
        for(let i=0;i<count;i++){
          const phase=(t*(.51+.21*(i%3))+seed+i*.617)%1;
          const px=h*(Math.sin(i*2.93+seed)*.37+Math.sin(t*4+i)*.037-(walk?.35*phase:0));
          const py=-h*(phase*.77+.08);
          const r=h*.018*(1-.53*phase);
          g.globalAlpha=alpha*Math.sin(phase*Math.PI)*.84;
          g.drawImage(disc(color),px-r*3,py-r*3,r*6,r*6);
          g.fillStyle='#fff4ce';
          g.fillRect(px-r*.3,py-r*.75,r*.6,r*1.5);
        }
      }
    }
    g.restore();
  }
  return {ready,draw,figure,portrait};
})();
