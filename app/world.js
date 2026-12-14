'use strict';
const Land=(()=>{
 const areas={
  5:{name:'落霞岛',tier:'新手村',min:1,line:'岛上第一次亮灯时，你听见浪里有人叫你的名字。',desc:'渔村东边连着桃花林。沿东南旧海路也可直抵晴沙滩。先向老渔翁打听消息，或找药师和铁匠整备。'},
  6:{name:'晴沙滩',tier:'初级',min:1,rank:1,line:'潮水退去，蟹群爬上断船。',mob:['赤钳海蟹','獠牙野猪'],champ:'横潮蟹王',desc:'西北可进桃花林。海蟹在晴沙间横行，北面留下的纸轿印通往纸衣巷。'},
  7:{name:'石桥原',tier:'初级',min:3,rank:1,line:'古商路上的马蹄印，被狼爪覆盖。',mob:['灰背狼','拦路匪'],champ:'荒原狼王',desc:'在草原上提防远处的山匪。向北可进栖灯镇，东行直抵枫谷。'},
  8:{name:'丹枫谷',tier:'中级',min:5,rank:2,line:'人声隔溪，枫下有狐。',mob:['赤尾狐','山魈木傀'],champ:'离火狐主',desc:'林间的狐火引你走向栖鹿林。往东山路陡峭，寒风从霜岭吹来。'},
  9:{name:'霜岭驿',tier:'高级',min:9,rank:3,line:'烽火隐在风雪里，驿卒早已不见。',mob:['踏雪豹','寒岩巨灵'],champ:'冰魄兽王',desc:'追击雪豹时留心巨灵的投射。关口通往折戟关，东南小径下行至烬海。'},
  10:{name:'烬海古道',tier:'高级',min:12,rank:4,line:'走过火河，便是无常。',mob:['碳甲蝎','焚心魔'],champ:'噬星蝎皇',desc:'猎杀火蝎和赤魔，寻找渡厄套装。沿石柱北上，便是掌籍判官的地界。'},
  11:{name:'桃花林',tier:'落霞岛外',min:1,line:'春风一过，落英满径。',desc:'鹿从花树下探出头，几只白兔跃过小路。林中没有妖邪，向西回落霞岛，向东去晴沙滩。'}
 };
 const parent=[0,6,8,9,10];
 // A road between two outdoor areas has a marker on each side. Instances only have an entrance.
 const gates={
   0:[[7,2790,2410],[8,5090,2130]],
   5:[[11,4580,2030],[6,5230,2750]],
   6:[[5,2650,2470],[11,2840,1570],[7,5260,2180],[1,3900,1410]],
   7:[[6,2430,2140],[0,3720,1420],[8,5240,2360]],
   8:[[7,2310,2430],[0,3070,1530],[2,4310,1400],[9,5520,2180]],
   9:[[8,2370,2010],[3,3970,1490],[10,5420,2650]],
   10:[[9,2290,2200],[4,4840,1480]],
   11:[[5,3350,2220],[6,5500,2340]]
 };
 const edges=Object.entries(gates).flatMap(([a,list])=>list.filter(([b])=>!gates[b]||+a<b).map(([b])=>[+a,b]));
 const pos=[[43,52],[21,30],[41,12],[68,9],[91,30],[10,80],[24,61],[36,78],[53,32],[69,39],[84,66],[9,49]];
 const views={
   0:[['更鼓楼','鼓声传过长街，檐下的小灯次第亮起。'],['听雨轩','窗纸上有一行小字，写的是归家人的生辰。'],['渡灯台','一盏浮灯逆流而上，灯芯还留着余温。']],
   5:[['听潮石','礁石缝里藏着一枚螺壳，贴近耳边全是潮声。'],['望霞台','渔船从霞光里归来，桅尖像在挑着太阳。'],['归帆埠','一只草编的船系在岸边，船里放了一颗桃核。']],
   6:[['白螺湾','潮水刚退，沙面浮出一串小小的脚印。'],['搁舟滩','旧船舷上刻着一对并排的名字。'],['听海矶','风从海上带回一声唿哨，像极了渔翁的口信。']],
   7:[['野渡口','摆渡人只收半枚铜钱，另半枚留给归人。'],['牧云坡','草尖压出一条路，循着它就能望见远山。'],['长风亭','风过亭柱，半幅旧联还念着故人的姓。']],
   8:[['枫溪口','两片红叶首尾相接，越过了拦路的石头。'],['照鹿台','溪面的倒影里，一头白鹿正昂首望月。'],['寄笺谷','枫树下埋着一只信匣，收信人叫小满。']],
   9:[['松雪崖','雪压松枝，枝下露出一方旧驿印。'],['望烽坡','隔着风雪望去，山脊上似有旧时烽火。'],['围炉驿','炉里没有火，壶里的茶却是温的。']],
   10:[['灰烬渡','一把纸灰飘过火河，落地时变作一枚桃瓣。'],['熔金台','石上刻着一条指向落霞岛的归路。'],['问名碑','碑上空出四行，刻刀还插在最后一笔。']],
   11:[['听鹿坡','鹿衔着一枝落花走远，林间只剩细碎的蹄印。'],['绯霞陌','风拂过树梢，红霞沿着石径漫了下来。'],['卧兔溪','白兔从草叶间跳过，惊起两三片粉白的花。']]
 };
 const viewSites=[[1510,1465],[6190,1370],[4870,3250]];
 const names=['沈望川','叶惊鸿','徐青崖','林照夜','楚寒舟','顾疏影','白栖鹤','孟知秋','江映雪','宁归舟','苏辞月','温如故'];
 function randomName(){return names[Math.floor(Math.random()*names.length)]}
 function validName(value){return typeof value==='string'&&/^[\p{Script=Han}a-zA-Z0-9·]{1,10}$/u.test(value)&&/[\p{Script=Han}A-Za-z0-9]/u.test(value)}
 const get=i=>areas[i]||chapters[i];
 const linked=z=>edges.filter(([a,b])=>a===z||b===z).map(([a,b])=>z===a?b:a);
 function route(from,to){
    const paths=[[from]],seen=new Set([from]);
    while(paths.length){
      const r=paths.shift(),last=r.at(-1);if(last===to)return r;
      for(const nei of linked(last))if(!seen.has(nei)){seen.add(nei);paths.push([...r,nei])}
    }
    return []
 }
 function init(p){
   if(!validName(p.name))p.name=jobs[p.job].name;
   p.heroId??=globalThis.crypto?.randomUUID?.()||'hero-'+Date.now().toString(36)+'-'+Math.floor(1e9*Math.random()).toString(36);
   p.visited??=[5,0,...p.book.map(i=>parent[i])];p.hunts??={};p.shrines??=[];
   Arts.init(p)
 }
 function discover(p,z){if(!p.visited.includes(z))p.visited.push(z)}
 function allowed(p,z){
   if(z>=1&&z<=4)return z<=p.unlocked&&(p.visited.includes(parent[z])||p.book.includes(z));
   return p.visited.includes(z)
 }

 function animals(G,points){
   const heights={10:36,11:56,17:101,18:41,19:36};
   for(const [npc,x,y] of points){
     const a=unit(x,y,'wild',heights[npc]);
     Object.assign(a,{npc,home:{x,y},turn:rand(.4,3),face:x<G.h.x?1:-1,graze:0,hop:0});
     G.animals.push(a)
   }
 }
 function grove(G){
   G.h.x=3680;G.h.y=2150;G.points=[];
   animals(G,[
     [17,3810,2080],[17,4030,2210],[18,3410,2340],[18,3435,2245],[19,3770,2355],[19,3910,2315],
     [17,5145,2084],[18,4940,2270],[19,5620,2210],[18,5560,2000],[17,5760,2160],
     [17,1420,1600],[17,1620,1390],[17,1745,1700],[19,1870,1530],[18,2390,1240],
     [19,2830,1900],[18,2520,2200],[18,2580,2320],[17,1690,2590],[19,1230,2390],
     [18,1880,3190],[19,2280,3040],[17,2850,2880],[17,3270,3070],[19,3850,3120],
     [19,4680,3110],[19,4930,3020],[19,5170,3290],[18,5490,3130],[17,5990,2920],
     [17,6330,2760],[18,6540,2220],[19,6420,1800],[17,6030,1570],[19,5900,1340],
     [18,5600,1280],[18,5280,1630],[17,4720,1610],[17,4400,1330],[19,3720,1390],[18,3260,1580]
   ])
 }
 function animalStep(G,a,dt){
   const rabbit=a.npc===19,deer=a.npc===17;
   a.walk=false;a.turn-=dt;
   if(a.turn<0){
     a.turn=rand(3,7);
     a.stroll=bound(at(a.home,rand(0,Math.PI*2),rand(38,deer?160:110)))
   }
   const startled=(deer?124:88)*(G.h.walk&&G.h.running?1.5:1);
   if(a.npc>=17&&dist(a,G.h)<startled&&dist(a,a.home)<240&&!a.flee){
     a.stroll=bound(at(a,dir(G.h,a),deer?188:rabbit?132:85));
     a.turn=rand(2,3.6);a.flee=true
   }
   if(a.stroll&&dist(a,a.stroll)>4){
     const speed=a.flee?(deer?210:150):deer?61:rabbit?86:42;
     move(a,dir(a,a.stroll),Math.min(dist(a,a.stroll),dt*speed))
   }else a.flee=false;
   a.graze=a.walk?0:Math.max(0,Math.sin(G.t*(deer?1.4:3.4)+a.seed));
   a.hop=rabbit&&a.walk?10*Math.abs(Math.sin(G.t*(a.flee?13:9)+a.seed)):0
 }
 function populate(G){
   // Ten hunting groups of four, leaving the area around each road open on arrival.
   const clusters=[[3350,2190],[4550,2250],[1600,1950],[2100,2870],[2740,1230],
     [3500,3070],[4590,1220],[5220,3010],[6040,1890],[6290,2890]];
   const avoid=[G.h,...G.points];
   clusters.forEach(([x,y],k)=>{
     for(let n=0;n<4;n++){
       let best,space=-1;
       for(let j=0;j<20;j++){
         const angle=(k*.41+G.z*.57+n*1.57+j*2.4);
         const pos=bound(at({x,y},angle,245+j*16));
         const gap=Math.min(...avoid.map(o=>dist(o,pos)));
         if(gap>space){space=gap;best=pos}
         if(gap>365)break
       }
       spawn(G,{...best,i:k*4+n});
       avoid.push(best)
     }
   })
 }
 function setup(G,from){
   const z=G.z,p=G.p;G.wild=z>=6&&z<=10;G.safe=z===0||z===5||z===11;G.chapter=z>=1&&z<=4;
   G.map=get(z);G.animals=[];G.repopulate=[];G.localKills=0;G.roadLock=.75;G.lastGate=null;G.routePlan=null;
   if(G.chapter)return;
   discover(p,z);if(z===0||z===5)p.home=z;
   if(z===5){
     G.h.x=OX+1160;G.h.y=OY+622;
     G.points=[
      {x:OX+895,y:OY+691,name:'老渔翁 · 初行',npc:12,action:'guide'},
      {x:OX+1441,y:OY+526,name:'阿杏 · 补给',npc:13,action:'shop'},
      {x:OX+674,y:OY+554,name:'铁匠 · 强化',action:'bag'},
      {x:OX+1639,y:OY+793,name:'巡海卫 · 游历',npc:14,action:'hunts'}];
     animals(G,[[10,OX+1180,OY+834],[10,OX+1362,OY+747],[11,OX+1025,OY+520],
       [10,OX+929,OY+888],[11,OX+1830,OY+661],[10,2210,1675],[10,2110,1820],[11,5230,1450],
       [10,6050,1530],[10,6330,1620],[11,2520,2860],[10,2840,3010],[11,4820,3110],
       [17,4360,1910],[19,4240,2190],[19,4680,2220]])
   }else if(z===11)grove(G);
   else if(G.wild){
     G.points=[{x:OX+(z%2?1715:890),y:OY+1060,name:'采药 · 还阳散',action:'herbs',npc:16}];
     G.h.x=3350;G.h.y=2190
   }else{
     G.h.x=OX+1300;G.h.y=OY+855
   }
   for(const [to,x,y] of gates[z]){
     const instance=to>0&&to<=4;
     const name=(instance?'秘境 · ':'往 ')+get(to).name;
     G.points.push({x,y,to,action:'road:'+to,name,npc:15,instance});
     if(to===from){
       // The east path in the grove curves north around the tree line.
       const entry=z===11?(from===6?{x:5410,y:2110}:{x:3580,y:2170}):at({x,y},dir({x,y},{x:MW/2,y:MH/2}),232);
       Object.assign(G.h,entry)
     }
   }
   viewSites.forEach(([x,y],scenic)=>{
     const stamp=z*10+scenic,seen=p.shrines.includes(stamp);
     const [title,line]=views[z][scenic];
     const dx=Math.round(Math.sin(z*3+scenic)*270),dy=Math.round(Math.cos(z+scenic*5)*154);
     G.points.push({x:x+dx,y:y+dy,npc:15,scenic,stamp,seen,title,line,
       action:'scenic:'+scenic,name:title+(seen?' · 已游':' · 未游')})
   });
   if(G.wild)populate(G);
   if(G.pet)Object.assign(G.pet,{x:G.h.x-62,y:G.h.y+27})
 }
 function stamp(G,o){
   if(!o||o.scenic==null||!G.points.includes(o)||dist(G.h,o)>136)return;
   if(G.p.shrines.includes(o.stamp)){G.info(o.line,'#fae5c4');return}
   const p=G.p;
   p.shrines.push(o.stamp);o.seen=true;o.name=o.title+' · 已游';
   const count=G.points.filter(v=>v.scenic!=null&&v.seen).length;
   const rank=G.map.rank||1;
   G.drops.put(o,'gold',(10+5*rank)*(1+p.cycle));
   if(count===3)G.drops.put(o,'item',Loot.roll(p.job,rank,p.cycle,'elite'));
   G.emit('banner',o.title+'　·　寻景 '+count+' / 3');G.play('rare');
   G.info(o.line,'#fae5c4');G.info(count===3?'三景已集齐，走近拾取装备与铜钱。':'寻景有礼，走近拾取铜钱。','#ffd986');
   G.save()
 }
 function spawn(G,site,chief=false){
   const {x,y,i}=site,z=G.z,j=chief?0:i%2;
   const a=G.enemy(x,y,j,chief?'elite':'normal');
   const scale=[.56,.91,1.08,1.19,1.38][z-6];
   Object.assign(a,{npc:(z-6)*2+j,site,home:{x,y},turn:rand(1,3),active:false,ht:chief?145:85,
     name:chief?G.map.champ:G.map.mob[j],max:Math.round(a.max*scale*(chief?1.75:1)),atk:a.atk*scale*.89,
     speed:a.speed*(z===6?.74:1),roaming:true,champion:chief});
   a.hp=a.max;return a
 }
 function roam(a,dt){
   a.turn-=dt;
   if(a.turn<0){a.turn=rand(2.6,6.5);a.stroll=bound(at(a.home,rand(0,Math.PI*2),rand(41,115)))}
   if(a.stroll&&dist(a,a.stroll)>4)move(a,dir(a,a.stroll),dt*44)
 }
 function passive(G,m,dt){
   const d=dist(G.h,m);
   if(d<((G.z===6?155:285)+(m.champion?58:0))&&G.roadLock<=0)m.active=true;
   if(dist(m,m.home)>740||d>720){m.active=false;m.stroll=m.home}
   if(!m.active){m.hp=Math.min(m.max,m.hp+dt*.06*m.max);roam(m,dt)}
   return !m.active
 }
 function tick(G,dt){
   G.roadLock=Math.max(0,G.roadLock-dt);
   if(G.routePlan&&G.goal!==G.routePlan.gate)G.routePlan=null;
   for(const a of G.animals)animalStep(G,a,dt);
   for(const site of G.repopulate)if((site.wait-=dt)<=0)spawn(G,site);
   G.repopulate=G.repopulate.filter(s=>s.wait>0);
   if(G.safe&&G.h.hp<G.s.hp)G.h.hp=Math.min(G.s.hp,G.h.hp+dt*16);
   if(G.lastGate&&dist(G.h,G.lastGate)>95)G.lastGate=null;
   if(!G.roadLock&&!G.goal&&!G.lastGate){
     const gate=G.points.find(o=>o.to!=null&&dist(o,G.h)<58);
     if(gate){G.lastGate=gate;G.roadLock=2;G.emit('open',gate.action);return true}
   }
   return false
 }
 function slay(G,m){
    const p=G.p,z=G.z;
    if(!m.champion)G.localKills++;
    if(!m.champion)G.repopulate.push({...m.site,wait:rand(22,32)});
    else{
      p.hunts[z]=(p.hunts[z]||0)+1;
      G.drops.put(m,'item',Loot.roll(p.job,G.map.rank,p.cycle,'boss'));
      G.info('游历完成 · '+m.name+'，留意地上的宝物','#ffc56a');
      G.save()
    }
    if(!m.champion&&G.localKills>=6&&!G.mobs.some(v=>v.champion&&v.hp>0)){
      const toward=dir(m,{x:MW/2,y:MH/2});
      const chief=spawn(G,{...bound(at(m,toward,245)),i:0},true);
      G.localKills=0;G.emit('banner',chief.name+' 现身于野外');G.play('boss')
    }
 }
 return {areas,get,views,stamp,linked,route,parent,edges,pos,init,setup,tick,passive,slay,allowed,randomName,validName}
})();

// One owner for client commands and authoritative world snapshots. A future
// transport can forward commands without treating DOM labels as game state.
class LocalSession{
 constructor(game){this.game=game;this.id=game.p.heroId;this.seq=0;this.area=0}
 begin(){
   const G=this.game;this.area++;
   G.h.uid=this.id;this.seq=0;
   for(const m of G.mobs)this.tag(m)
 }
 tag(m){m.uid=this.id+'/'+this.area+'/'+(++this.seq)}
 send(input){
   const G=this.game;
   if(G.dead||input.area!==this.area)return false;
   if(input.type==='walk'){
     if(!Number.isFinite(input.x+input.y))return false;
     G.target=null;G.auto=false;G.goalRun=input.run!==false;G.goal=bound({x:input.x,y:input.y})
   }else if(input.type==='target'){
     const m=G.mobs.find(v=>v.uid===input.uid&&v.hp>0);if(!m)return false;
     G.goalRun=input.run!==false;G.target=m;G.goal=null;G.auto=true
   }else if(input.type==='cast'){
     if(!Number.isInteger(input.i)||input.i<1||input.i>5||!Number.isFinite(input.x+input.y))return false;
     G.use(input.i,input,input.angle)
   }else if(input.type==='loot'){
     const item=G.drops.list.find(v=>v.id===input.uid);if(!item)return false;
     G.target=null;G.auto=false;G.goalRun=input.run!==false;G.goal=item
   }else return false;
   return true
 }
 snapshot(){
   const G=this.game;
   const state=a=>({id:a.uid,sprite:a.id,x:a.x,y:a.y,hp:a.hp,angle:a.direction,moving:!!a.walk,running:!!(a.walk&&a.running)});
   return {version:1,zone:G.z,area:this.area,time:G.t,player:{...state(G.h),name:G.p.name,job:G.p.job},enemies:G.mobs.map(state),items:G.drops.list.map(o=>({id:o.id,x:o.x,y:o.y,kind:o.kind}))}
 }
}
