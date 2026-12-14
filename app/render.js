'use strict';
const cv=document.getElementById('scene'),ctx=cv.getContext('2d'),TAU=Math.PI*2;
const maps=['0','1','2','3','4','cover','icons','portraits','logo','town','5','6','7','8','9','10','fauna','relics','atlas','11','trees','animals','wild','city','hamlet','orchard','sward'].map(n=>{const i=new Image();i.src='art/'+n+'.png';return i});
const terrain=z=>maps[z===11?19:z>=5?z+5:z];
const artReady=Promise.all([document.fonts.load('24px "Guideng Pixel"','归灯录'),...maps.map(i=>i.decode()),Actors.ready]);
const cam={x:0,y:0};
function camera(g,dt=1){
 const f=1-Math.exp(-dt*13);
 cam.x+=f*(cap(g.h.x-W/2,0,MW-W)-cam.x);cam.y+=f*(cap(g.h.y-H*.55,0,MH-H)-cam.y)
}
function ring(x,y,r,col,width=2,ratio=1,start=0,len=TAU){
 ctx.beginPath();ctx.ellipse(x,y,r,r*ratio,0,start,start+len);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
}
function glow(x,y,r,color,ratio=1){
 ctx.save();ctx.translate(x,y);ctx.scale(1,ratio);const grad=ctx.createRadialGradient(0,0,0,0,0,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');ctx.fillStyle=grad;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
}
function line(x,y,xx,yy,c,w=1){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
}
function txt(msg,x,y,size,color,font='Guideng Pixel',bw=4){
 ctx.font=size+'px "'+font+'","Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=bw;ctx.strokeStyle='#050b11dd';
 if(bw)ctx.strokeText(msg,x,y);ctx.fillStyle=color;ctx.fillText(msg,x,y)
}
function glyph(x,y,r,c,t){
 ctx.save();ctx.translate(x,y);ctx.scale(1,.56);ctx.rotate(t);
 for(let n of [1,.94,.72])ring(0,0,r*n,c,1.4);
 ctx.beginPath();
 for(let i=0;i<12;i++){
   ctx.rotate(Math.PI/6);ctx.moveTo(0,-r*.72);ctx.lineTo(r*.72,0);ctx.moveTo(0,-r*.78);ctx.lineTo(0,-r*.89);
   for(let j=0;j<4;j++){const dx=-r*.05+j*r*.032;ctx.moveTo(dx,-r*.93);ctx.lineTo(dx,-r*.9)}
 }
 ctx.lineWidth=1.5;ctx.strokeStyle=c;ctx.stroke();
 ctx.restore()
}
function iconDraw(i,x,y,size){
 let img=maps[6],a=img.width/5,b=img.height/5;
 ctx.drawImage(img,(i%5)*a+2,Math.floor(i/5)*b+2,a-4,b-4,x,y,size,size)
}
function actor(a,t,shadow=true){
 if(a.npc!==undefined){drawFauna(a,t);return}
 const hero=a.id.startsWith('h');
 if(hero&&shadow)wear(ctx,a,g.p.job,g.p.gear,t);
 else Actors.draw(ctx,a.id,a.x,a.y,a.ht,{t,walk:a.walk,running:a.running,gaitDistance:a.gaitDistance,attack:a.attack,hurt:a.hurt,face:a.face,seed:a.seed,angle:a.angle,direction:a.direction,idle:a.idle,gear:hero?g.p.gear:null,shadow})
}
const propCrops=[[22,0,386,409],[428,0,410,407],[862,39,384,341],[77,425,273,391],[510,418,255,402],[891,413,260,411],[0,820,426,434],[484,820,269,434],[822,838,432,416]];
function prop(i,x,y,h){
 const [sx,sy,sw,sh]=propCrops[i],w=h*sw/sh;
 glow(x,y-4,w*.65,'#000000d5',.28);
 ctx.drawImage(maps[9],sx,sy,sw,sh,x-w/2,y-h,w,h)
}
function pointDraw(o,g){
 const {x,y,action:k}=o,t=g.t,v=Math.sin(t*2.6);
 const c=pointColor(o);
 let height=123;
 if(o.scenic!=null){
   height=124;glow(x,y-64,80,o.seen?'#54fff98a':'#ffb64c90');
   Scape.paintSprite(ctx,'t6',x,y,height,1);if(!o.seen)glyph(x,y,44,'#ffc572',.3*t);
 }else if(o.npc!==undefined){
   height=k==='guide'||k==='shop'||k==='hunts'?122:k==='herbs'?52:84;
   if(o.instance){glyph(x,y,64,'#ffb05eae',t*.18);glow(x,y-45,90,'#ff803381')}
   if(k==='herbs'){glow(x,y-15,66,'#a8fb8d99');ctx.save();ctx.beginPath();ctx.arc(x,y-22,22,0,TAU);ctx.clip();iconDraw(4,x-23,y-45,46);ctx.restore()}
   else drawFauna({...o,ht:height},t)
 }else if(k==='shop'){
   glow(x,y-15,100,'#ffb34366');Actors.draw(ctx,'npc',x,y,123,{t,face:1,seed:2})
 }else if(k==='writ'){
   height=137;prop(5,x,y,height+v*1.4)
 }else if(k==='letters'){
   height=99;glow(x,y-50,85,'#74ffcb5b');prop(3,x,y+v*5,height)
 }else if(k==='bag'){
   height=g.z===5?124:162;
   if(g.z!==5)prop(1,x+66,y-15,159);
   prop(4,x-26,y,117)
 }else{
   ctx.save();ctx.globalCompositeOperation='lighter';
   const r=k==='map'?96:67;
   glow(x,y-40,r*1.5,c+'4c');glyph(x,y,r,c+'cc',t*.32);
   for(let i=0;i<22;i++){
     let u=(i*.612+t*.57)%1,j=Math.sin(i*924+t);
     ctx.globalAlpha=Math.sin(u*Math.PI)*.94;
     line(x+j*r*.76,y-u*r*1.42,x+j*r*.76,y-u*r*1.42-6,c,2)
   }
   ctx.restore();
   height=k==='map'?207:74;prop(k==='map'?0:2,x,y,height);
   if(k==='map'){
     ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(x+3,y-79);ctx.scale(.64,1);
     for(let i=0;i<4;i++)ring(0,0,48+i*1.4,c+'a0',1,1,i+t*2,2.8);
     glow(0,0,76,c+'77');ctx.restore()
   }
 }
 return height
}
function pointColor(o){
 return o.scenic!=null?(o.seen?'#8fede4':'#ffe08f'):o.action==='map'?'#80ffdc':'#ffc367'
}
function pointLabel(o,g,height){
 const {x,y,action:k}=o,close=dist(g.h,o)<142,c=pointColor(o);
 let yy=y-height-24;
 if(Math.abs(g.h.x-x)<155&&yy>g.h.y-g.h.ht-57&&yy<g.h.y+19)yy=g.h.y-g.h.ht-61;
 const label=(close?'F  ':'')+o.name+(k==='chest'&&g.run.kills<5?' '+g.run.kills+'/5':'');
 ctx.font='22px "Guideng Pixel","Microsoft YaHei",sans-serif';const w=ctx.measureText(label).width+34;
 const bg=ctx.createLinearGradient(x-w*.64,0,x+w*.64,0);
 bg.addColorStop(0,'#060b1100');bg.addColorStop(.2,'#060b11cd');bg.addColorStop(.8,'#060b11cd');bg.addColorStop(1,'#060b1100');
 ctx.fillStyle=bg;ctx.fillRect(x-w*.64,yy-24,w*1.28,37);
 line(x-w*.43,yy+11,x+w*.43,yy+11,c+'a0');
 txt(label,x,yy+3,22,close?'#fff8d3':c)
}
function bar(m,g,hover){
 const {x,y,ht}=m,sel=g.target===m||hover===m;
 const w=m.b?134:m.e?106:74,c=m.b?'#ef453b':m.e?'#ffb03d':'#df4c3c',yy=y-ht-13;
 if(sel||m.e||m.b||m.stun>0)txt(m.stun>0?'定身':m.name,x,yy-10,m.e?19:17,m.stun>0?'#a4efff':m.e?'#ffe09c':'#fbe8c6');
 ctx.fillStyle='#0c0706';ctx.fillRect(x-w/2-2,yy-2,w+4,10);
 ctx.fillStyle=c;ctx.fillRect(x-w/2,yy,w*Math.max(0,m.hp/m.max),6);ctx.fillStyle='#fff3';ctx.fillRect(x-w/2,yy,w*Math.max(0,m.hp/m.max),2);
 if(m.stun>0)ring(x,yy+17,28,'#94ecff',3,.3,g.t*9,4.8)
}
function effect(e,t){
 const f=e.age/e.d,l=1-f,v=1-l*l*l,{type:k,color:c,x,y,size:r}=e;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.min(1,2*l);
 if(k==='num'){
   const size=(e.crit?37:26)*(1+.35*Math.sin(Math.min(1,f*4)*Math.PI));
   txt(e.msg,e.dx*(1+f),-61*v,size,c,'Georgia',5)
 }else if(k==='drop'){
   const dy=-12-42*Math.sin(Math.min(1,f*4)*Math.PI);
   glow(0,dy,50,c+'c0');line(0,dy,0,dy-l*100,c+'aa',3);
   txt(e.item.name,0,dy,18,c)
 }else if(k==='fall'||k==='echo'){
   ctx.globalAlpha=l*(k==='fall'?.9:.36);
   if(k==='fall'){ctx.rotate(-.58*f);ctx.scale(1,1-.61*f)}
   if(k==='echo')ctx.globalCompositeOperation='lighter';
   actor({...e.actor,x:0,y:0,hurt:0},t,false)
 }else{
   ctx.globalCompositeOperation='lighter';ctx.shadowColor=c;
   if(k==='sparks'){
     for(let i=0;i<13;i++){
       const a=6.283*i*.382,d=r*(.42+.58*Math.abs(Math.sin(42*i+1)));
       line(Math.cos(a)*d*v,Math.sin(a)*d*v,Math.cos(a)*d*v*.69,Math.sin(a)*d*v*.69,c,i%3+1)
     }
   }else if(k==='spawn'){
     glow(0,-r*.55,r,c+'88',1.8);ring(0,0,r*v,c,2,.48);
     for(let i=0;i<15;i++){let xx=r*Math.sin(i*77)*.72,yy=-v*r*(.6+i*.09);line(xx,yy,xx,yy-54*l,c+'bb',2)}
   }else if(k==='slash'||k==='spin'){
     ctx.translate(0,-39);ctx.scale(1,.7);ctx.rotate((e.angle||0)+f*(k==='spin'?6:1.5)-.75);if(e.rev)ctx.scale(1,-1);
     glow(0,0,r,c+'44');
     for(let i=0;i<(k==='spin'?3:1);i++){
       ctx.rotate(i?2.094:0);
       const rad=r*(.52+.48*v);
       ctx.beginPath();ctx.arc(0,0,rad,-1.45,1.1);ctx.arc(0,0,rad*.88,1.1,-1.45,true);ctx.closePath();
       const grad=ctx.createLinearGradient(0,-rad,0,rad);grad.addColorStop(0,c+'00');grad.addColorStop(.65,c);grad.addColorStop(1,'#fff7cc');
       ctx.fillStyle=grad;ctx.fill();ring(0,0,rad+6,c,2,1,-.96,1.8);
       ring(0,0,rad*.85,c+'99',2,1,-1.41,2.2)
     }
   }else if(k==='light'){
     let ax=e.from?e.from.x-x:-80,ay=e.from?e.from.y-y:-790;
     glow(0,-48,120,c+'66');
     for(let a=0;a<3;a++){
       ctx.beginPath();ctx.moveTo(ax,ay);for(let i=1;i<=15;i++){let u=i/16;ctx.lineTo(ax*(1-u)+rand(-26,26),ay*(1-u)-u*36+rand(-11,11))}
       ctx.lineTo(0,-36);ctx.strokeStyle=a?c:'#f3fcff';ctx.lineWidth=a?2:5;ctx.stroke()
     }
     glow(0,-32,115,c+'d0');if(r)ring(0,0,r*v,c,3,.58)
   }else{
     const d=r*(.45+.55*v);
     if(!e.inner)glow(0,-14,d,c+'8c',.76);
     ring(0,0,d,c,3,k==='boom'?1:.7);
     if(k==='lotus')glyph(0,0,d,c+'aa',v);
     for(let i=0;i<22;i++){
       const a=i*TAU/22,xx=Math.cos(a)*d*.88,yy=Math.sin(a)*d*(k==='boom'?.9:.62);
       let L=(.6+.4*Math.sin(i*52))*l*145;
       ctx.beginPath();ctx.moveTo(xx-12,yy);ctx.lineTo(xx+Math.cos(a)*23,yy-L);ctx.lineTo(xx+11,yy);
       ctx.fillStyle=c+'96';ctx.fill();line(xx,yy,xx+Math.cos(a)*23,yy-L,c,2)
     }
     if(k==='sword'){
       let dy=-l*l*l*290;
       line(0,-530+dy,0,dy,c,26);line(-68,-325+dy,68,-325+dy,c,15);line(0,-490+dy,0,dy,'#fffff0',8)
     }
   }
 }
 ctx.restore()
}
const dust=Array.from({length:138},()=>[Math.random()*W,Math.random()*H,rand(.27,1),rand(0,66)]);
function weather(t,z,menu){
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const [x,y,s,r] of dust){
   let snow=z===3||z===9;
   const xp=(x+t*s*(menu?23:12)+Math.sin(t+r)*13)%W,yp=((y+t*s*(snow?57:-39))%H+H)%H;
   ctx.globalAlpha=(.53+.35*Math.sin(t*2+r))*s;
   let c=snow?'#ffffff':z===2?'#9effcd':'#ffb353';
   glow(xp,yp,s*9,c+'80');line(xp,yp,xp+1,yp-s*(menu?5:2),c,s*3)
 }
 if(z===1||menu)for(const [x,y,s] of dust){
   let xx=(x+W-t*s*167%W)%W,yy=(y+t*s*713)%H;
   line(xx,yy,xx-5*s,yy+s*21,'#b8dff54d',1)
 }
 ctx.restore()
}

const shades=['#010813a8','#b00b0aaa'].map(color=>{
 const el=document.createElement('canvas');el.width=W;el.height=H;const c=el.getContext('2d');
 const grad=c.createRadialGradient(768,420,301,768,420,886);
 grad.addColorStop(0,'#00000000');grad.addColorStop(1,color);c.fillStyle=grad;c.fillRect(0,0,W,H);return el
});
const scenery=[
 [[6,539,693,378],[6,2054,711,369],[7,790,794,129],[7,1850,731,132],[7,1053,482,105],[7,1465,458,105],[6,215,1199,388],[7,2340,1115,171]],
 [[7,490,650,113],[7,1030,336,147],[8,1896,1231,120],[7,2160,860,103]],
 [[6,224,792,311],[6,2380,1082,369],[7,1740,452,91],[7,946,1105,101]],
 [[8,588,509,120],[8,1399,332,153],[8,2213,861,147],[8,1078,1216,110]],
 [[7,1402,388,185],[7,1112,388,185],[8,212,861,175],[8,2293,1089,192]]
].map(list=>list.map(([i,x,y,ht])=>({i,x:x+OX,y:y+OY,ht})));
// Each tint covers the entire screen. Resample it only when the light or
// display mode changes, then composite without per-frame interpolation.
let tintSource=null,tint=null;
function applyTint(c,src){
 if(tintSource!==src||tint.width!==cv.width||tint.height!==cv.height){
   tintSource=src;
   tint??=document.createElement('canvas');
   tint.width=cv.width;tint.height=cv.height;
   tint.getContext('2d').drawImage(src,0,0,cv.width,cv.height)
 }
 c.save();c.resetTransform();c.drawImage(tint,0,0);c.restore()
}
function world(g,hover,shake){
 const c=ctx,h=g.h,t=g.t;c.save();const d=shake?g.impact:0,zoom=cv.width/W;
 const sx=Math.round(zoom*(cam.x+rand(-d,d))),sy=Math.round(zoom*(cam.y+rand(-d,d)));
 c.translate(-sx/zoom,-sy/zoom);
 Scape.ground(c,g,sx,sy,zoom);
 for(const w of g.alerts){
   const f=1-w.left/w.total;
   c.beginPath();c.arc(w.x,w.y,w.r,0,TAU);if(w.inner)c.arc(w.x,w.y,w.inner,0,TAU,true);
   c.fillStyle='rgba(235,35,13,'+(.19+.26*f)+')';c.fill('evenodd');
   ring(w.x,w.y,w.r,'#ff6143',3);ring(w.x,w.y,w.inner+(w.r-w.inner)*f,'#ffdf92',3);
   if(w.inner)ring(w.x,w.y,w.inner,'#ff7656',3)
 }
 if(g.goal&&!g.goal.action)glyph(g.goal.x,g.goal.y,26+4*Math.sin(t*10),'#ffda90',t);
 const vis=a=>a&&Math.abs(a.x-cam.x-W/2)<W*.5+350&&a.y>cam.y-100&&a.y<cam.y+H+(a.ht||270)+90;
 const labels=[];
 const all=[h,...g.mobs,...g.points,...g.animals,...(scenery[g.z]||[]),...g.landscape.props,g.pet,g.twin].filter(vis).sort((a,b)=>a.y-b.y);
 Scape.petals(c,g,0);
 for(const m of all){
   if(m.art){Scape.scenery(c,g,m);continue}
   if(m.i!==undefined){
     if(m.x<cam.x-200||m.x>cam.x+W+200)continue;
     c.save();if(Math.abs(h.x-m.x)<m.ht*.44&&h.y<m.y&&h.y>m.y-m.ht)c.globalAlpha=.36;
     prop(m.i,m.x,m.y,m.ht);c.restore();continue
   }
   if(m.action){labels.push([m,pointDraw(m,g)]);continue}
   if(m===h){
     ring(m.x,m.y,42,'#f9e8ab98',2,.39);
     if(m.immune>.2)glow(m.x,m.y-54,93,'#80ffe488')
   }
   if(m.kind&&(m===g.target||m===hover||m.e||m.b)){
     ring(m.x,m.y,m.b?89:55,m.e?'#ffa938':'#ff6753',3,.42,t*3,5.4);
     glow(m.x,m.y,m.ht*.78,m.e?'#ff9a2166':'#ef381d69',.44)
   }
   actor(m,t)
 }
 // Apply the canopy to residents and their stalls, leaving directions legible.
 for(const [o,height] of labels)pointLabel(o,g,height);
 g.drops.draw(c);
 for(const a of g.mobs)if(vis(a))bar(a,g,hover);
 txt(g.p.name,h.x,h.y-h.ht-(g.safe?16:27),22,'#fff4bc');
 if(!g.safe){
   const x=h.x,y=h.y-h.ht-15;
   c.fillStyle='#090e0e';c.fillRect(x-44,y-2,88,10);c.fillStyle='#7adcac';c.fillRect(x-42,y,84*h.hp/g.s.hp,6);if(h.guard){c.fillStyle='#8cdeff';c.fillRect(x-42,y+6,84*h.guard/g.s.hp,4)}
 }
 for(const s of g.shots){
   c.save();c.translate(s.x,s.y);c.rotate(s.angle);c.globalCompositeOperation='lighter';glow(0,0,32,s.color);line(-49,0,0,0,s.color+'be',7);line(-16,0,3,0,'#fffeed',5);c.restore()
 }
 for(const e of g.effects)effect(e,t);
 Scape.petals(c,g,1);
 c.restore();if(g.z!==11)weather(t,g.z,false);
 applyTint(c,g.z===11?Scape.atmosphere():shades[h.hp/g.s.hp<.3?1:0])
}
function radar(el,g){
 const c=el.getContext('2d'),w=el.width,h=el.height;
 Scape.radar(c,g,w,h);c.fillStyle='#03111680';c.fillRect(0,0,w,h);
 c.strokeStyle='#eedcb370';c.strokeRect(cam.x/MW*w,cam.y/MH*h,W/MW*w,H/MH*h);
 for(const o of g.drops.list){c.fillStyle=o.kind==='item'?Loot.colors[o.value.q]:'#ffd889';c.fillRect(o.x*w/MW-1,o.y*h/MH-1,3,3)}
 for(const o of [...g.points,...g.mobs,g.h]){
   c.fillStyle=o===g.h?'#86fff2':o.scenic!=null?(o.seen?'#73bfc1':'#fff87c'):o.to!=null?'#8cfe91':o.action?'#ffe293':o.e?'#ffaf47':'#ff6441';c.beginPath();c.arc(o.x/MW*w,o.y/MH*h,o===g.h||o.b?5:o.action||o.e?3.4:2.3,0,TAU);c.fill();c.strokeStyle='#151313';c.stroke()
 }
}
const cuts=[
 [6,58,310,217],[320,40,310,232],[636,64,309,211],[980,20,265,275],
 [0,306,314,290],[322,312,291,302],[621,367,325,213],[952,309,301,301],
 [12,622,300,303],[334,624,284,309],[669,665,223,231],[961,656,283,254],
 [36,942,249,309],[344,941,210,310],[695,914,190,340],[1014,944,196,300]
];
function drawFauna(a,t){
 if(a.npc>=17)return Scape.critter(ctx,a,t);
 const i=a.npc,[left,top,w,h]=cuts[i],f=a.face===-1?-1:1;
 const phase=(a.seed||a.x)*.54+t*(a.walk?14:2.6),bob=i===15?0:Math.sin(phase)*(a.walk?3:1.4),lunge=Math.sin((a.attack||0)*Math.PI);
 const ht=a.ht*(i<=11?Math.min(1,1.42*h/w):1),width=ht*w/h;
 glow(a.x,a.y,width*.64,'#211405ad',.29);ctx.save();ctx.translate(a.x+f*lunge*21,a.y+bob);ctx.scale(f,1);
 if(i!==15)ctx.rotate(Math.sin(phase)*(a.walk?.052:.012)+lunge*.15);
 if(a.hurt>.1)ctx.globalAlpha=1-a.hurt*.43;
 ctx.drawImage(maps[16],left,top,w,h,-width*.5,-ht,width,ht);
 ctx.restore()
}
const relicArt=[];
function relicFrame(j,tier){
 const key=j*4+tier;
 if(relicArt[key])return relicArt[key];
 const w=[184,250,294][j],h=[352,356,353,374][tier],el=document.createElement('canvas');
 el.width=w;el.height=h;
 const c=el.getContext('2d');
 c.drawImage(maps[17],[134,420,699][j],[0,359,719,1074][tier],w,h,0,0,w,h);
 c.globalCompositeOperation='destination-in';
 for(const horizontal of [true,false]){
   const mask=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
   const edge=horizontal?.17:.038;
   mask.addColorStop(0,'#0000');mask.addColorStop(edge,'black');mask.addColorStop(1-edge,'black');mask.addColorStop(1,'#0000');
   c.fillStyle=mask;c.fillRect(0,0,w,h)
 }
 return relicArt[key]=el
}
const relicTier=w=>w.level>=10||w.q>=4?3:w.q>=2||w.level>=7?2:w.level>1||w.q?1:0;
function wear(c,h,j,gear,t){
 const w=gear[0],u=h.ht/117,f=h.face||1;
 const colors=['#93ffe9','#a6c9ff','#ef95e7','#ffb652'];
 const color=a=>a.set>=0?colors[a.set]:Loot.colors[a.q];
 c.save();c.translate(h.x,h.y);c.scale(u,u);
 if(gear[1]||h.roar>0){
   const cc=h.roar>0?'#ff7835':color(gear[1]);
   c.save();c.scale(1,.39);c.rotate(t*.88);c.strokeStyle=cc;c.lineWidth=1.5;c.globalAlpha=.75;
   for(let i=0;i<4;i++){c.beginPath();c.arc(0,0,46+(gear[1]?.plus||0),i*1.57,i*1.57+1.31);c.stroke()}
   c.restore()
 }
 // Two pieces trace the insignia underfoot. Four add an orbiting trail.
 for(let n=0;n<colors.length;n++){
   const count=gear.reduce((v,a)=>v+(a?.set===n?1:0),0);if(count<2)continue;
   c.save();c.scale(1,.39);c.rotate((n%2?1:-1)*t*.42);
   c.lineWidth=1.6;c.strokeStyle=colors[n];c.fillStyle=colors[n];c.globalAlpha=.65;
   const petals=[3,6,5,8][n],r=52+n*1.8;
   for(let k=0;k<petals;k++){
     c.rotate(TAU/petals);
     c.beginPath();c.moveTo(r-6,-7);c.lineTo(r+9,0);c.lineTo(r-6,7);c.lineTo(r-1,0);c.closePath();c.stroke();
     if(count>=4){
       c.beginPath();c.arc(0,0,r+10,0,TAU/petals*.74);c.stroke();
       c.beginPath();c.arc(r+10,0,3,0,TAU);c.fill()
     }
   }
   c.restore()
 }
 if(h.guard>0){
   c.save();c.scale(.77,1);const grad=c.createRadialGradient(0,-61,20,0,-61,75);
   grad.addColorStop(0,'#559bff11');grad.addColorStop(.85,'#76c9ff55');grad.addColorStop(1,'#ccfcffaf');
   c.beginPath();c.arc(0,-61,74,0,TAU);c.fillStyle=grad;c.fill();c.strokeStyle='#9fefff';c.stroke();c.restore()
 }
 if(w&&(w.level>1||w.q||w.plus)){
   const tier=relicTier(w),frame=relicFrame(j,tier),height=(j===2?42:91)+tier*3;
   const wid=height*frame.width/frame.height,fx=color(w);
   c.save();c.translate(-f*(j===2?44:27),-68+Math.sin(t*2)*3);c.rotate(-f*(j===2?.08:.58));
   if(w.q||w.plus){
     const r=12+2*w.plus;
     const glow=c.createRadialGradient(0,-height*.5,0,0,-height*.5,r);
     glow.addColorStop(0,fx+'ae');glow.addColorStop(1,fx+'00');
     c.fillStyle=glow;c.fillRect(-r,-height*.5-r,r*2,r*2)
   }
   c.drawImage(frame,-wid/2,-height*.71,wid,height);
   c.restore()
 }
 c.restore();
 Actors.draw(c,h.id,h.x,h.y,h.ht,{t,walk:h.walk,running:h.running,gaitDistance:h.gaitDistance,attack:h.attack,hurt:h.hurt,face:h.face,seed:h.seed,angle:h.angle,direction:h.direction,idle:h.idle,gear,shadow:true});
 c.save();c.translate(h.x,h.y);c.scale(u,u);
 for(let i=0;i<gear.length;i++){
    const item=gear[i];if(!item)continue;
    const col=color(item),count=i===0?item.q+item.plus:i===1?item.plus:1+Math.floor(item.q/2);
    for(let n=0;n<count;n++){
       const a=t*(1.3+i*.22)+n*TAU/count+i*1.1,s=(.71+item.q*.14)*(.81+.39*Math.sin(3*a+t));
       const x=i===2?Math.cos(a)*22:i===0?-f*(42+Math.cos(a)*10):Math.cos(a)*(29+i*4);
       const y=i===2?-112+Math.sin(a)*5:i===0?-94+Math.sin(a)*23:-(i===3?68:i===4?42:14)+Math.sin(a)*11;
       const r=s*5.2,halo=c.createRadialGradient(x,y,0,x,y,r);
       halo.addColorStop(0,col+'e6');halo.addColorStop(.36,col+'64');halo.addColorStop(1,col+'00');
       c.fillStyle=halo;c.fillRect(x-r,y-r,2*r,2*r);
       c.fillStyle='#fff9dc';c.beginPath();c.moveTo(x,y-s*2.45);
       c.quadraticCurveTo(x+.18*s,y-.25*s,x+s*1.5,y);
       c.quadraticCurveTo(x+.18*s,y+.25*s,x,y+s*2.45);
       c.quadraticCurveTo(x-.18*s,y+.25*s,x-s*1.5,y);
       c.quadraticCurveTo(x-.18*s,y-.25*s,x,y-s*2.45);c.fill()
    }
 }
 c.restore()
}
function previewGear(t){
 const el=$('tryOn');if(!el)return;
 const c=el.getContext('2d'),gear=g.p.gear.slice(),item=getItem();if(item)gear[item.slot]=item;
 c.clearRect(0,0,el.width,el.height);
 wear(c,{...g.h,x:129,y:267,ht:223,direction:Math.PI/4,face:1,walk:false,idle:0,hurt:0,attack:0,guard:0,roar:0},g.p.job,gear,t)
}
