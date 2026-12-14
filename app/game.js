'use strict';
const rand=(a,b)=>a+Math.random()*(b-a), cap=(n,a,b)=>Math.max(a,Math.min(b,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), dir=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const W=1536,H=864,OX=2600,OY=1463,MW=OX*3,MH=OY*3;
function at(a,angle,length){return {x:a.x+Math.cos(angle)*length,y:a.y+Math.sin(angle)*length}}
function bound(a){a.x=cap(a.x,1005,MW-1005);a.y=cap(a.y,990,MH-900);return a}
function move(a,angle,length,running=true){
 const pt=bound(at(a,angle,length));
 const step=dist(a,pt);
 if(step<.0001)return;
 a.gaitDistance=(a.gaitDistance||0)+step;
 Object.assign(a,pt);a.direction=angle;a.idle=0;a.walk=true;a.running=running;
 if(Math.abs(Math.cos(angle))>.12)a.face=Math.sign(Math.cos(angle))
}
function unit(x,y,id,ht){return {x,y,id,ht,face:1,angle:0,direction:Math.PI/4,idle:0,walk:false,attack:0,hurt:0,seed:rand(1,90)}}
function fresh(job){
  return {version:1,job,level:1,gear:Loot.start(job),bag:[],gold:65,xp:0,pots:6,unlocked:1,cleared:0,cycle:0,kills:0,
    time:0,bosses:0,deaths:0,book:[],seals:[0,0,0,0,0,0],stock:[],pending:null,choice:false,ends:[],best:0,records:[],writs:[],difficulty:1}
}
class Game{
 constructor(p,emit){
   this.p=p;Land.init(p);this.session=new LocalSession(this);p.writs??=[];this.emit=emit;this.t=0;this.stats();this.enter(this.constructor===Game&&p.home===5?5:0);
 }
 stats(){
   const p=this.p,s=Loot.stats(p);
   seals.forEach((v,i)=>{
     const k=v[2],n=p.seals[i];
     if(i<2)s[k]=Math.round(s[k]*(1+n*[.12,.18][i]));
     else s[k]+=n*[0,0,.2,.02,.08,.24][i]
   });
   s.crit=Math.min(.95,s.crit);this.s=s;
   if(this.h)this.h.hp=Math.min(s.hp,this.h.hp);
   return s;
 }
 save(){this.emit('save')}
 play(name){this.emit('sound',name)}
 info(msg,color){this.emit('info',{msg,color})}
 fx(type,o,d,color,params={}){this.effects.push({type,x:o.x,y:o.y,d,age:0,color,...params})}
 float(o,msg,color,crit=false){this.fx('num',o,.82,color,{msg,crit,dx:rand(-20,20),y:o.y-o.ht*.8})}
 shake(value){this.impact=Math.max(this.impact,value)}
 enter(z,from=null){
   const p=this.p;
   this.drops=new Drops(this);this.twin=null;this.goalRun=true;
   this.z=z;this.map=chapters[z];this.wave=0;this.cleared=false;this.impact=0;
   this.run={time:0,kills:0,coins:0,loot:[],xp:0,potions:0,bossTime:0,chest:false,bossHits:0};this.goal=null;this.target=null;this.boss=null;
   this.next=0;this.mobs=[];this.effects=[];this.alerts=[];this.shots=[];this.timers=[];this.dead=false;this.auto=false;
   this.h={...unit(OX+(z?880:1300),OY+(z?810:855),'h'+p.job,117),hp:this.s.hp,cd:[0,0,0,0,0,0],guard:0,roar:0,shieldTTL:0,immune:0,combo:0,comboTTL:0,dash:0};
   this.pet=p.job===2?{...unit(this.h.x-85,this.h.y+38,'pet',72),cd:0,rage:0}:null;
   this.points=z?[{x:[0,2030,478,2080,690][z],y:[0,476,968,1030,434][z],name:'遗落的灯匣',action:'chest'}]:[
     {x:948,y:722,name:'守灯人 · 补给',action:'shop'},
     {x:1618,y:704,name:'渡口 · 出城',action:'map'},
     {x:1755,y:1032,name:'铁匠 · 强化',action:'bag'},
     {x:870,y:1015,name:'红绡 · 悬赏',action:'writ'},
     {x:1288,y:576,name:'小满 · 灯匣',action:'letters'}];
   if(z<5)for(const point of this.points){point.x+=OX;point.y+=OY}
   Land.setup(this,from);
   this.landscape=typeof Scape==='undefined'?null:Scape.layout(this);
   this.session.begin();
   if(this.chapter)this.spawn();
   else if(this.safe) {p.pots=Math.max(5,p.pots);if(!p.stock.length)this.stock()}
   this.emit('enter',z);this.save();
 }
 stock(){const p=this.p;p.stock=Array.from({length:6},()=>Loot.roll(p.job,p.unlocked,p.cycle,'shop'))}
 spawn(){
   this.wave++;this.auto=false;if(this.goal?.action!=='chest'&&!this.goal?.kind)this.goal=null;this.target=null;
   const w=this.wave;
   if(w===4){
     const h=this.h;
     const side=h.x<MW/2?1:-1;
     this.boss=this.enemy(h.x+side*565,cap(h.y-68,1110,MH-1000),0,'boss');
     this.boss.active=true;this.run.bossTime=this.run.time;
     this.play('boss');this.emit('scene','boss');
     this.emit('banner',this.map.boss);
   }else{
     // Each formation advances through another stretch of the expanded district.
     const pts=[[[3910,2163],[3210,1620],[4840,2610]],[[2510,2870],[1850,1890],[3630,1390]],[[4920,1650],[6040,2210],[5480,3060]]][w-1];
     pts.forEach(([x,y],i)=>{
       for(let j=0;j<(i===2?2:3);j++){
         let pt=bound(at({x,y},j*2.1+w+i,rand(44,124)));
         if(dist(pt,this.h)<270)pt=bound(at(this.h,dir(this.h,pt),305));
         const m=this.enemy(pt.x,pt.y,(i+j+w)%2,i===1&&j===0&&w>1?'elite':'normal');
         m.active=w===1&&i===0;
       }
     });
     if(w>1)this.emit('banner','第 '+w+' / 3 阵  ·  '+(w===2?'精英出没':'群鬼夜行'));
   }
 }
 enemy(x,y,i,kind){
   const z=this.map.rank||this.z,c=this.p.cycle,b=kind==='boss',e=kind==='elite',ranged=!b&&i===1;
   const life=([0,104,172,245,335][z]+c*275)*(b?[0,32,36,40,44][z]:(e?4.1:ranged?.84:1)*[0,1.08,1.12,1.18,1.22][z])*(1+c*.08);
   const m={...unit(x,y,b?'b'+(z-1):'m'+(2*z-2+i),b?188:e?135:ranged?94:99),kind,b,e,ranged,name:b?this.map.boss:(e?'精英 · ':'')+this.map.mob[i],
     hp:life,max:life,atk:([0,13,21,28,35][z]+c*23)*(b?2.15:e?1.6:1),speed:rand(78,107)+(b?41:z*4),cd:rand(.8,1.55),stun:0,
     pattern:0,rage:false,active:false,wind:0,special:b?2.5:5,face:x>this.h.x?-1:1};
   this.session.tag(m);this.mobs.push(m);this.fx('spawn',m,.72,b?'#ff5343':'#79ced4',{size:b?135:48});return m;
 }
 add(item){
   const p=this.p;
   if(p.bag.length>=48)return false;
   p.bag.push(item);this.info('拾取  '+item.name,Loot.colors[item.q]);this.play(item.q>2?'rare':'pickup');
 }
 reward(kind,m){
   const p=this.p,z=this.map.rank||this.z,n=kind==='boss'?9:kind==='elite'?4:1;
   const coins=Math.round((3+z*2+Math.floor(rand(-2,3)))*n*(1+p.cycle*.55)),xp=Math.round((8+z*2)*n*(1+p.cycle*.65));
   this.drops.put(m,'gold',coins);this.run.xp+=xp;p.xp+=xp;
   while(p.xp>=Loot.need(p.level)){
     p.xp-=Loot.need(p.level);p.level++;this.stats();this.h.hp=this.s.hp;this.play('level');
     this.fx('spawn',this.h,1.1,'#ffdd7f',{size:115});this.info('升至 '+p.level+' 级 · K 修习武学','#ffdb84');
   }
   if(kind!=='normal'||Math.random()<.29){
     for(let i=0;i<(n===9?2:1);i++){
       const item=Loot.roll(p.job,z,p.cycle,i?'elite':kind);this.drops.put(m,'item',item)
     }
   }else if(Math.random()<.12)this.drops.put(m,'pot',1)
   this.save()
 }
 kill(m){
   this.run.kills++;this.p.kills++;this.play('kill');this.fx('fall',m,.42,'#ffe0ac',{actor:{...m}});this.fx('sparks',m,.53,'#ffbe68',{size:78});
   this.reward(m.kind,m);
   if(this.target===m)this.target=null;
   if(this.wild)Land.slay(this,m);
   if(m.b){
     const p=this.p,z=this.z;
     const id=p.cycle*10+z;
     if(!p.writs.includes(id)&&[false,this.run.potions===0,this.run.chest,this.run.time-this.run.bossTime<=40,this.run.bossHits<=3][z]){
       p.writs.push(id);this.run.bounty=true;
       const prize=Loot.roll(p.job,z,p.cycle,'boss');this.drops.put(m,'item',prize);
       const prizeGold=(70+z*30)*(p.cycle+1);this.drops.put(m,'gold',prizeGold);this.info('悬赏达成 · '+prize.name,'#ffe8ac')
     }
     this.cleared=true;p.bosses++;this.auto=false;this.goal=null;
     this.shots=[];this.alerts=[];this.timers=[];this.mobs.length=0;
     if(p.cleared<z){
       p.cleared=z;p.unlocked=Math.min(4,z+1);
       p.pending={z,offers:this.offers()};this.stock()
     }
     if(!p.book.includes(z))p.book.push(z);
     this.play('win');this.shake(12);this.save();this.emit('banner','已破阵 · 走到战利品上拾取')
   }
 }
 settle(){
   if(!this.cleared||this.dead)return;
   if(this.night)this.emit('night',{floor:this.floor,run:this.run,choices:this.choices});
   else this.emit('clear',this.run)
 }
 offers(){
   const arr=[0,1,2,3,4,5].filter(i=>!(i===3&&this.p.seals[i]>=4||i===4&&this.p.seals[i]>=5));
   return Array.from({length:3},()=>arr.splice(Math.floor(rand(0,arr.length)),1)[0])
 }
 heal(n){
   const before=this.h.hp;this.h.hp=Math.min(before+Math.round(n),this.s.hp);
   if(this.h.hp-before>=5)this.float(this.h,'+'+(this.h.hp-before),'#84ff9c')
 }
 hit(m,power,skill=false,stun=0){
   if(!m||m.hp<=0||this.dead||this.cleared)return;
   const s=this.s,crit=Math.random()<s.crit,dmg=Math.round(s.atk*power*(skill?1+s.skill:1)*(m.b?1+s.boss:1)*(crit?1.8:1)*rand(.93,1.07));
   this.play('hit');m.hurt=.95;m.stun=Math.max(m.stun,m.b?0:stun);m.active=true;
   this.heal(Math.min(m.hp,dmg)*s.leech);
   m.hp-=dmg;this.float(m,dmg,crit?'#ffcf55':skill?'#a6e7ff':'#fff4d8',crit);
   this.fx('sparks',{x:m.x,y:m.y-m.ht*.46},.3,crit?'#ffc233':jobs[this.p.job].color,{size:crit?80:44});
   if(m.hp<=0)this.kill(m)
 }
 hurt(n){
   const h=this.h;if(h.immune>0||this.dead||this.cleared)return;
   let loss=Math.max(1,Math.round(n*(1-this.s.def)*rand(.9,1.1)*(this.p.difficulty===0?.68:1)));
   if(h.roar>0)loss=Math.round(loss*(this.p.school[3]===2?.55:.8));
   if(h.guard>0){
     const absorb=Math.min(h.guard,loss);h.guard-=absorb;loss-=absorb;
     this.float(h,'盾 '+absorb,'#91deff');
     if(this.p.school[3]===2){const m=this.near(h,700);if(m)this.hit(m,1.5,true)}
     if(!loss||this.cleared)return
   }
   if(this.boss)this.run.bossHits++;
   h.hp=Math.max(0,h.hp-loss);h.hurt=1;h.immune=this.boss?.42:.19;this.play('hurt');this.shake(4);this.float(h,'−'+loss,'#ff6959',true);
   if(h.hp===0){this.dead=true;this.p.deaths++;this.play('death');this.save();this.emit('dead')}
 }
 after(time,fn){this.timers.push({time,fn})}
 near(o=this.h,max=Infinity,exclude=null){
   let best=null;for(const a of this.mobs){if(a.hp>0&&a!==exclude&&dist(a,o)<max){max=dist(a,o);best=a}}return best
 }
 aoe(o,r,damage,stun=0){
   for(const a of [...this.mobs])if(dist(a,o)<r+(a.b?42:20))this.hit(a,damage,true,stun)
 }
 act(a,target){a.angle=dir(a,target);a.direction=a.angle;a.idle=0;a.face=target.x<a.x?-1:1;a.attack=.01}
 cooldown(i){
   const haste=this.s.haste+(this.h.roar>0?(this.p.school[3]===1?.7:.3):0);
   return (i===5?Arts.extras[this.p.job]:i<3?jobs[this.p.job].skills[i]:sharedSkills[i-3])[2]*(i===0?1/(1+haste):i<3||i===5?1-this.s.cdr:1)
 }
 use(i,aim,vec){
   const h=this.h,p=this.p,j=p.job,color=jobs[j].color;
   if(h.cd[i]>0||this.dead||(this.cleared&&i!==3))return;
   const mult=i<3?Arts.power(p,i):1,path=p.school[i];
   if(i===4){
     if(!p.pots)return this.info('还阳散已用尽，回镇补给');
     if(h.hp>=this.s.hp)return this.info('气血已满');
     this.run.potions++;this.heal(this.s.hp*.45);p.pots--;this.play('potion');this.fx('spawn',h,.6,'#85efa3',{size:75});this.save()
   }else if(i===5){Arts.utility(this)}else if(i===3){
     h.dash=.175;h.immune=.38;h.da=vec??dir(h,aim);this.goal=null;this.play('dash');
   }else{
     if(this.safe)return this.info('安全区不可动武，按 M 查看出城路线');
     const a=this.target&&dist(h,this.target)<610?this.target:this.near(h,610);
     const point=a?{x:a.x,y:a.y}:bound(at(h,dir(h,aim),Math.min(315,dist(h,aim))));
     if(!a&&i===0)return;
     if(!a&&i!==0&& !this.near(h,705))return this.info('附近没有敌人');
     this.act(h,point);
     if(i===0){
       h.combo=(h.combo+1)%3;h.comboTTL=1.5;
       if(j===0){
         const heavy=h.combo===0;
         this.play('slash');this.fx('slash',h,.29,heavy?'#ffda82':'#ffeece',{angle:h.angle,size:heavy?176:157,rev:h.combo===1});
         for(const m of [...this.mobs])if(dist(h,m)<(m.b?198:167)&&(path===2||Math.cos(dir(h,m)-h.angle)>-.16))this.hit(m,(heavy?(path===1?2.6:1.8):1)*mult);
         if(heavy)this.shake(3)
       }else{
         this.play('shot');this.bolt(h,a,color,780,()=>{
           this.hit(a,mult*(j===1?(path===2?1.8:1.29):.9));
           if(j===2&&path===1)for(let k=1;k<=3;k++)this.after(k*.6,()=>this.hit(a,.24*mult,true));
           if(j===2&&path===2)this.heal(this.s.hp*.02);
           if(j===1){const b=this.near(a,225,a);if(b){this.fx('light',b,.27,color,{from:{x:a.x,y:a.y-45}});this.hit(b,.78*mult);if(path===1){const other=this.mobs.find(m=>m!==a&&m!==b&&m.hp>0&&dist(m,b)<270);if(other){this.fx('light',other,.22,color,{from:b});this.hit(other,.65*mult)}}}}
         })
       }
     }else{
       this.play(i===1?'cast':'burst');this.shake(i===1?4:7);
       if(!j&&i===1){
         const r=path===1?330:245;this.fx('spin',h,.55,color,{size:r});this.aoe(h,r,3.5*mult,path===2?1.8:.44)
       }else if(!j){
         this.fx('slash',h,.4,'#ffcb63',{angle:h.angle,size:dist(h,point)+55});Object.assign(h,bound(at(point,h.angle+Math.PI,42)));
         this.goal=null;h.immune=path===2?1.6:.55;this.fx('sword',point,.62,'#ffcb63',{size:220});this.aoe(point,220,(path===1?8.5:6.2)*mult,1.2)
       }else if(j===1&&i===1){
         this.fx('frost',point,.82,color,{size:212});this.aoe(point,210,2.9*mult,path===1?3:1.75);
         if(path===2)this.after(.55,()=>{this.fx('frost',point,.52,color,{size:212});this.aoe(point,210,1.6*mult)})
       }else if(j===1){
         for(let k=0;k<(path===1?7:5);k++)this.after(.25*k,()=>{
           const b=this.near(point,360)||this.near(h,660)||point;
           this.fx('light',b,.35,'#b4eaff',{size:path===2?265:190});this.play('hit');this.shake(3);this.aoe(b,path===2?265:190,1.75*mult)
         })
       }else if(i===1){
         this.pet.rage=6;Object.assign(this.pet,point);this.play('summon');this.fx('spin',point,.64,color,{size:210});this.aoe(point,210,3.2*mult,.6);
         if(path===1)this.twin={...unit(point.x,point.y+46,'pet',61),cd:0,rage:0,left:8}
       }else for(let k=0;k<(path===1?6:4);k++)this.after(.41*k,()=>{
         this.fx('lotus',point,.62,color,{size:248});if(this.near(point,248))this.heal(this.s.hp*.05);this.aoe(point,248,1.4*mult,path===2?.78:0)
       })
     }
   }
   h.cd[i]=this.cooldown(i)
 }
 bolt(o,target,color,speed,fn,bad=false){
   this.shots.push({x:o.x,y:o.y-o.ht*.55,color,target,speed,fn,bad,life:4})
 }
 warn(m,o,r,delay,mult,inner=0){
   this.alerts.push({x:o.x,y:o.y,r,left:delay,total:delay,dmg:m.atk*mult,owner:m,inner});this.play('warn')
 }
 special(m){
   const h=this.h,z=this.z,a=dir(m,h),n=m.pattern++%3;
   m.wind=1.23;m.special=m.rage?3.2:4.5;this.act(m,h);
   if(!m.b){this.warn(m,h,117,1,1.5);return}
   if(n===0){
     for(let i=-1;i<=1;i++)this.warn(m,at(h,a+1.57,i*205),130,1.13,1.62)
   }else if(n===1){
     this.warn(m,m,265,1.25,1.78);
     if(z>1)this.warn(m,m,480,1.96,1.56,260)
   }else if(z===1){
     for(let i=0;i<3;i++)this.after(i*.52,()=>{if(m.hp>0)this.warn(m,h,130,.95,1.4)})
   }else if(z===2){
     for(let i=0;i<8;i++)this.warn(m,at(h,Math.PI*i/4,220),108,1,1.6);
     this.warn(m,h,150,1.7,1.4)
   }else if(z===3){
     for(let i=0;i<8;i++)this.warn(m,at(m,a,106*i),111,.86+.09*i,1.55)
   }else{
     for(let i=0;i<7;i++)this.after(i*.32,()=>{if(m.hp>0)this.warn(m,h,126,1.1,1.45)})
   }
 }
 ai(m,dt){
   const h=this.h,d=dist(h,m);
   if(this.wild){if(Land.passive(this,m,dt))return}else if(d<635||this.mobs.length<=2||m.b)m.active=true;
   if(!m.active||m.stun>0||m.wind>0)return;
   m.cd-=dt;m.special-=dt;
   if(m.b&&!m.rage&&m.hp<m.max*.45){m.rage=true;m.speed+=50;this.emit('banner','狂暴 · '+m.name);m.special=0}
   if((m.e||m.b)&&m.special<=0&&d<660){this.special(m);return}
   let reach=m.ranged?370:m.b?119:87;
   if(d>reach){move(m,dir(m,h),Math.min(m.speed*dt,d-reach+2))}
   else if(m.cd<=0){
     m.cd=m.b?1.6:m.ranged?2.55:1.82;this.act(m,h);
     if(m.ranged)this.bolt(m,{x:h.x,y:h.y-45},'#ff7441',234,()=>this.hurt(m.atk),true);
     else{
       m.wind=.48;
       this.after(.27,()=>{if(m.hp>0&&m.stun<=0){
         this.fx('slash',m,.24,'#ff6846',{angle:m.angle,size:reach+20});
         if(dist(m,h)<reach+39&&Math.cos(dir(m,h)-m.angle)>-.1)this.hurt(m.atk)
       }})
     }
   }
   for(const other of this.mobs){
     if(m===other)continue;
     const d=dist(m,other),gap=m.b||other.b?84:57;
     if(d<gap)Object.assign(m,bound(at(m,dir(other,m),dt*6*(gap-d))))
   }
 }
 interact(point,run=true){
   const a=point||this.points.slice().sort((a,b)=>dist(a,this.h)-dist(b,this.h))[0];
   if(!a||!this.points.includes(a))return;
   this.goalRun=run;
   if(dist(a,this.h)>136){this.goal=a;this.auto=false;this.target=null;return}
   this.goal=null;
   if(a.action==='chest'){
     if(this.run.kills<5){this.info('灯匣封印 · 再击败 '+(5-this.run.kills)+' 名妖邪即可开启');return}
     this.run.chest=true;
     this.points=[];this.play('rare');this.drops.put(a,'pot',2);this.info('灯匣 · 还阳散已落地，气血恢复');this.heal(this.s.hp*.4);
     if(this.run.kills>=5&&!this.p.records.includes(this.p.cycle*10+this.z)){
       const relic=Loot.roll(this.p.job,this.z,this.p.cycle,'elite');this.drops.put(a,'item',relic);this.p.records.push(this.p.cycle*10+this.z);
       this.info('灯匣残页已收进归灯簿 · J 查看','#85efce')
     }
     this.save()
   }else this.emit('open',a.action)
 }
 tick(dt,input){
   if(this.dead||dt<1e-6)return;
   this.t+=dt;this.p.time+=dt;if(this.z&&!this.cleared)this.run.time+=dt;
   const h=this.h,p=this.p;
   this.impact=Math.max(0,this.impact-28*dt);
   for(const e of this.effects)e.age+=dt;
   this.effects=this.effects.filter(e=>e.age<e.d);
   for(const a of [h,...this.mobs,this.pet,this.twin].filter(Boolean)){
     a.idle=a.walk||a.attack?0:(a.idle||0)+dt;a.walk=false;a.hurt=Math.max(0,a.hurt-dt*5);
     if(a.attack>0){a.attack+=dt/.32;if(a.attack>=1)a.attack=0}
     if(a.kind){a.stun=Math.max(0,a.stun-dt);a.wind=Math.max(0,a.wind-dt)}
   }
   const due=this.timers.filter(a=>(a.time-=dt)<=0);this.timers=this.timers.filter(a=>a.time>0);
   for(const a of due)if(!this.dead)a.fn();
   if(this.dead)return;
   h.roar=Math.max(0,h.roar-dt);if((h.shieldTTL-=dt)<=0)h.guard=0;
   h.cd=h.cd.map(v=>Math.max(0,v-dt));h.immune-=dt;h.comboTTL-=dt;if(h.comboTTL<=0)h.combo=0;
   const v=input.vec,range=p.job?465:132;
   const run=v!=null?input.run!==false:input.attack||this.goalRun!==false;
   const sp=(run?345:162)*(1+this.s.speed);
   const stride=(a,len,to)=>{
     if(this.landscape?.trunks.length){
        const step=Scape.steer(this.landscape,h,a,len,to);
        a=step.angle;len=step.len;
     }
     move(h,a,len,run);return len
   };
   if(v!=null){this.goal=null;this.auto=false;this.target=null}
   if(this.target?.hp<=0)this.target=null;
   const attack=this.auto||input.attack;
   let a=this.target||this.near();
   if(h.dash>0){
     this.fx('echo',h,.2,'',{actor:{...h}});move(h,h.da,Math.min(h.dash,dt)*1220);h.dash-=dt
   }else{
     if(v!=null)stride(v,dt*sp);
     else if(this.goal){
       const g=this.goal,dd=dist(h,g);
       if(dd<(g.action?120:8)){this.goal=null;if(g.action){this.interact(g);return}}
       else if(stride(dir(h,g),Math.min(dd,sp*dt),g)===0)this.goal=null;
     }else if(attack&&a&&dist(h,a)>range)stride(dir(h,a),sp*dt,a);
     if(attack&&a&&dist(h,a)<=range+8)this.use(0,a)
   }
   if(this.pet){
     for(const f of [this.pet,this.twin].filter(Boolean)){
     f.cd-=dt;f.rage-=dt;
     const foe=a&&dist(h,a)<580&&(!this.wild||a.active||attack)?a:null,to=foe||h,d=dist(f,to);
     if(d>(foe?85:121))move(f,dir(f,to),dt*389);
     else if(foe&&f.cd<=0){this.act(f,foe);this.fx('slash',f,.25,'#ce9cff',{angle:f.angle,size:90});this.hit(foe,(f.rage>0?(p.school[1]===2?2.49:1.66):.83)*Arts.power(p,1));f.cd=.79}
     }
     if(this.twin&&(this.twin.left-=dt)<=0)this.twin=null
   }
   this.drops.tick(dt);
   if(this.cleared)return;
   if(!this.chapter&&Land.tick(this,dt))return;
   this.mobs=this.mobs.filter(m=>m.hp>0);
   for(const m of this.mobs)this.ai(m,dt);
   for(const s of this.shots){
     const dest=s.bad?s.target:{x:s.target.x,y:s.target.y-40};
     const step=dt*s.speed;
     s.life-=dt;s.angle=dir(s,dest);
     if(s.bad&&dist(s,{x:h.x,y:h.y-45})<39){s.fn();s.life=0}
     else if(dist(s,dest)<step){s.life=0;if(!s.bad)s.fn()}
     else Object.assign(s,at(s,s.angle,step))
   }
   this.shots=this.shots.filter(s=>s.life>0);
   for(const w of this.alerts){
     if((w.left-=dt)<=0&&w.owner.hp>0){
       this.fx('boom',w,.48,'#ff6131',{size:w.r,inner:w.inner});this.shake(5);this.play('boom');
       if(dist(w,h)<w.r&&dist(w,h)>=w.inner)this.hurt(w.dmg)
     }
   }
   this.alerts=this.alerts.filter(w=>w.left>0&&w.owner.hp>0);
   if(this.chapter&&!this.cleared&&!this.mobs.length&&this.wave<4){
     if(!this.next){this.next=2.4;this.heal(this.s.hp*.22);this.info('这一阵已破 · 气血恢复 22%','#82ebba')}
     this.next=Math.max(0,this.next-dt);if(!this.next)this.spawn()
   }
 }
}
