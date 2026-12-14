'use strict';
// World-space footpaths. The floor and its minimap share this pass on entry.
const Lanes=(()=>{
  // Widths are measured across the ground, before isometric foreshortening.
  const village=[
    [154,[650,1060],[1510,1465],[2130,1530],[2580,1730],[2960,1900],[3274,2017],[3495,2154],[3760,2085],[4041,1989],[4280,1970],[4580,2030],[5120,1790],[5500,1700],[6190,1370],[6920,1010]],
    [132,[3760,2085],[3950,2120],[4239,2256],[4710,2510],[5230,2750],[5860,2930],[6370,3220],[7180,3510]],
    [108,[3495,2154],[3280,2290],[2890,2480],[2460,2630],[2110,2900],[1620,3130],[740,3300]],
    [90,[5230,2750],[5120,2970],[4870,3250],[4300,3730]],
    [81,[2110,2900],[2580,3090],[3110,3210],[3680,3450]],
    [79,[2580,1730],[2990,1500],[3370,1350],[3780,980]],
    [76,[5500,1700],[5850,1890],[6110,2060],[6460,2150],[6960,2420]],
  ];
  const orchardPath=x=>2196+89*Math.sin((x-3420)*.0044)+53*Math.cos(x*.0028);
  const fork=x=>[x,orchardPath(x)];
  const wood=[
    [124,...Array.from({length:43},(_,i)=>fork(540+160*i))],
    [93,fork(3150),[3350,2220],fork(3570)],
    [95,fork(5260),[5500,2340],[5700,2280],fork(5840)],
    [73,fork(3050),[2720,1950],[2140,1800],[1860,1570],[1510,1465],[1050,1120]],
    [88,fork(4550),[4460,2420],[4600,2770],[4830,2960],[4870,3250],[5090,3480]],
    [72,fork(5300),[5530,2090],[5680,1800],[6080,1580],[6190,1370],[6500,1140]],
    [62,fork(2390),[2320,2540],[1990,2740],[1880,3190],[1400,3420]],
    [62,[5700,2280],[6000,2450],[6150,2750],[5960,2950],[5520,3170],[4870,3250]],
  ];

  // A repeating dirt grain with broad variations in wear, broken edges and
  // small chips. Rendering once avoids reading back the full terrain canvas.
  let soil;
  function texture(){
    if(soil)return soil;
    const tile=Object.assign(document.createElement('canvas'),{width:512,height:512});
    const c=tile.getContext('2d'), d=c.createImageData(512,512);
    let seed=486;
    const field=Float32Array.from({length:512*512},()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5);
    function noise(x,y,s){
      const i=x>>s,j=y>>s,u=(x&((1<<s)-1))/(1<<s),v=(y&((1<<s)-1))/(1<<s);
      const k=(511>>s),a=i+512*j,b=((i+1)&k)+512*j,p=512*(((j+1)&k)-j);
      return (field[a]*(1-u)+field[b]*u)*(1-v)+(field[a+p]*(1-u)+field[b+p]*u)*v
    }
    for(let y=0,i=0;y<512;y++)for(let x=0;x<512;x++,i+=4){
      const l=field[i>>2],f=noise(x,y,2),m=noise(x,y,4),b=noise(x,y,6);
      const tint=44*l+29*f+17*m+24*b, warm=m*9+5*b;
      d.data[i]=162+tint+warm;d.data[i+1]=145+tint;d.data[i+2]=111+tint-warm;
      d.data[i+3]=224+100*f+54*l+67*m+(l<-.46?-77:0)
    }
    c.putImageData(d,0,0);
    return soil=tile
  }
  function spline(a,b,c,d,t){
    return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)))
  }
  function trail([width,...nodes],r){
    const points=[];
    let advance=0;
    for(let i=1;i<nodes.length;i++){
      const a=nodes[Math.max(i-2,0)],b=nodes[i-1],c=nodes[i],d=nodes[Math.min(i+1,nodes.length-1)];
      const len=Math.hypot(c[0]-b[0],c[1]-b[1]),steps=Math.ceil(len/10);
      for(let k=0;k<steps;k++){
        const t=k/steps, x=spline(a[0],b[0],c[0],d[0],t),y=spline(a[1],b[1],c[1],d[1],t);
        const bend=6*Math.sin(advance*.031)+2*Math.sin(advance*.092);
        const radius=width*(.5+.055*Math.sin(advance*.018)+.076*Math.cos(advance*.006)+.15*(r()-.5));
        points.push([x+bend,y+bend*.4,radius]);
        advance+=len/steps
      }
    }
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-3)],b=points[Math.min(points.length-1,i+3)];
      const dx=b[0]-a[0],dy=(b[1]-a[1])*1.6;
      const s=points[i][2]/Math.max(1,Math.hypot(dx,dy));
      points[i].push(s*dy,-s*dx*.625)
    }
    return points
  }
  function contour(path,line,size){
    const [x,y,,dx,dy]=line[0];
    path.moveTo(x+dx*size,y+dy*size);
    // All polygons wind clockwise, so nonzero filling merges the forks.
    for(let i=1;i<line.length;i++){
      const [x,y,,dx,dy]=line[i];
      path.lineTo(x+dx*size,y+dy*size)
    }
    for(let i=line.length-1;i>=0;i--){
      const [x,y,,dx,dy]=line[i];
      path.lineTo(x-dx*size,y-dy*size)
    }
    path.closePath()
  }
  // The radii are stretched along X. A stippled fringe of shoots and rubble
  // breaks the transition between trodden soil and the surrounding sward.
  function verge(c,points,r){
    for(let i=1;i<points.length;i++){
      const [x,y,,dx,dy]=points[i];
      const edge=(.87+r()*.64)*(r()>.5?1:-1);
      const xx=x+dx*edge,yy=y+dy*edge;
      if(r()>.48){
        c.fillStyle=r()<.5?'#503f2a80':'#61594299';
        c.fillRect(xx-6,yy,13,2);
        for(let n=0;n<5;n++){
          const u=xx+12*r()-6,v=yy+3*r(),ht=4+r()*9;
          c.fillStyle=['#384421b0','#748132cc','#acac51cc','#575e20bb','#bdb058bb'][n];
          c.beginPath();c.moveTo(u,v);c.lineTo(u-3,v);c.lineTo(u+r()*12-8,v-ht);c.fill()
        }
      }else{
        for(let n=0;n<3;n++){
          const sx=xx+25*r(),sy=yy+13*r(),s=2+7*r();
          c.fillStyle='#413a2e88';c.fillRect(sx,sy,s,s*.52);
          c.fillStyle=r()<.4?'#d2bf9fbb':'#9a9475c5';c.fillRect(sx,sy-1,s*.78,s*.31)
        }
      }
    }
  }
  function stone(c,x,y,s,r){
    const w=s*(.81+r()*.27),h=s*.44;
    const p=new Path2D();
    p.moveTo(x-w,y);p.lineTo(x-w*.14,y-h);p.lineTo(x+w*.16,y-h*.98);
    p.lineTo(x+w,y);p.lineTo(x+w*.82,y+h*.31);p.lineTo(x,y+h);p.closePath();
    c.translate(0,3);c.fillStyle='#483e2fb0';c.fill(p);c.translate(0,-3);
    c.fillStyle=r()<.5?'#ada78e':'#928d79';c.fill(p);
    c.strokeStyle='#d6c8a891';c.lineWidth=1.6;c.stroke(p);
    c.fillStyle='#5f614b77';
    for(let i=0;i<7;i++)c.fillRect(x+(.5-r())*w,y+(.5-r())*h,1+4*r(),1+r())
  }
  function draw(c,scene,r){
    if(scene.z!==5&&scene.z!==11)return;
    c.save();
    const town=scene.z===5;
    const roads=(town?village:wood).map(a=>trail(a,r));
    c.fillStyle=c.createPattern(texture(),'repeat');
    // One fill per pass, so road junctions never get a doubled edge.
    for(const [size,opacity] of [[1.38,.16],[1.15,.3],[.95,.48],[.75,.59]]){
      const path=new Path2D();
      for(const line of roads)contour(path,line,size);
      if(town){
        path.moveTo(3870+size*242,2040);path.ellipse(3870,2040,size*242,size*139,0,0,Math.PI*2)
      }
      c.globalAlpha=town?opacity:opacity*.84;c.fill(path)
    }
    c.globalAlpha=1;
    for(const line of roads)verge(c,line,r);
    const paving=town?[[3240,1989,1,5],[3715,2122,-1,5],[4050,2174,1,5],[4430,2017,-1,4],[5100,2680,1,4],[2090,2920,-1,3]]
      :[[3340,2218,-1,3],[4900,3240,-1,3],[6130,1430,-1,3],[1720,1510,1,3]];
    for(const [x,y,dir,n] of paving)for(let j=0;j<n;j++){
      stone(c,x+24*j+4*r(),y+dir*12*j+3*r(),20+7*r(),r)
    }
    c.restore()
  }
  return {draw,orchardPath}
})();
