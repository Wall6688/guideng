'use strict';
// node --test tests/arts.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const scripts = ['loot','data','skills','world','drops','game','night','landscape','ui','atlas','main'].map(name =>
  new vm.Script(fs.readFileSync(path.resolve(__dirname,'../app',name+'.js'),'utf8'),{filename:name+'.js'}));

// Keep the real game, save slot, road callbacks and confirmation actions.
// Rendering, sound and wall-clock timers do not affect these tests.
function app() {
  let seed=4938;
  const math=Object.create(Math), storage=new Map();
  math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
  const noop=()=>{};
  const node=()=>({style:{},innerHTML:'',appendChild:noop,remove:noop,querySelector:()=>null,getContext:()=>({})});
  const ids=Object.fromEntries(['stage','hud','overlay','menu','toast','tooltip'].map(k=>[k,node()]));
  const ctx=vm.createContext({
    Math:math,TAU:2*Math.PI,innerWidth:1536,innerHeight:864,cv:node(),ctx:{setTransform:noop},
    document:{getElementById:id=>ids[id]||null,createElement:node},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    performance:{now:()=>0},sound:{play:noop,volume:noop,scene:noop,pause:noop,unlock:noop},
    Actors:{figure:()=>''},artReady:new Promise(noop),camera:noop,world:noop,requestAnimationFrame:noop,
    addEventListener:noop,setTimeout:noop,clearTimeout:noop
  });
  ctx.window=ctx;
  for(const script of scripts)script.runInContext(ctx);
  return vm.runInContext('({Math,Arts,Land,Game,Night,fresh,jobs,start,action,read,dist,MW,MH,bound,frame,get g(){return g},get panel(){return panel}})',ctx);
}

function advance(g,seconds) {
  for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60,{});
}

test('武学二到五重的等级、修为和三重择派限制，十七级后最多十六点',()=>{
  const {Arts,Game,fresh}=app(),p=new Game(fresh(0),()=>{}).p;
  assert.deepEqual([...p.arts],[1,1,1,1]);
  assert.equal(Arts.available(p),0);
  assert.equal(Arts.improve(p,0),false);
  p.level=2;
  assert.equal(Arts.improve(p,0),true);
  assert.equal(Arts.improve(p,1),false);
  p.level=3;
  assert.equal(Arts.improve(p,0,1),false);
  p.level=4;
  for(const invalid of [0,3,-1])assert.equal(Arts.improve(p,0,invalid),false);
  assert.equal(Arts.available(p),2);
  assert.equal(Arts.improve(p,0,2),true);
  assert.equal(Arts.power(p,0),1.24);
  assert.ok(Arts.describe(p,0).includes('破军'));
  p.level=6;assert.equal(Arts.improve(p,0),false);
  p.level=7;assert.equal(Arts.improve(p,0),true);
  p.level=9;assert.equal(Arts.improve(p,0),false);
  p.level=10;assert.equal(Arts.improve(p,0),true);
  assert.equal(Arts.improve(p,0),false);
  assert.equal(Arts.power(p,0),1.48);
  p.level=17;
  assert.equal(Arts.available(p),12);
  for(let i=1;i<4;i++)for(let r=2;r<=5;r++)assert.ok(Arts.improve(p,i,r===3?1:0));
  assert.deepEqual([...p.arts],[5,5,5,5]);
  assert.deepEqual([...p.school],[2,1,1,1]);
  p.level=40;
  assert.equal(Arts.available(p),0);
  Arts.reset(p);
  assert.equal(Arts.available(p),16);
  assert.deepEqual([...p.school],[0,0,0,0]);
});

test('旧档保留角色和章节，修炼、存读档、野外禁重修、安全区取消与确认',()=>{
  const a=app(),p=JSON.parse(JSON.stringify(a.fresh(1)));
  for(const key of ['name','home','visited','arts','school','heroId','hunts'])delete p[key];
  Object.assign(p,{level:10,book:[1,2],cleared:2,unlocked:3});
  a.start(p);
  assert.equal(p.name,a.jobs[1].name);
  assert.ok(p.heroId);
  assert.equal(a.Arts.available(p),9);
  assert.deepEqual([...p.school],[0,0,0,0]);
  for(const z of [0,5,6,8,1,2])assert.ok(a.Land.allowed(p,z));
  assert.equal(a.Land.allowed(p,3),false);
  a.action('arts');a.action('learn:3');a.action('learn:3:2');
  a.action('resume');
  assert.equal(a.g.p.heroId,p.heroId);
  assert.deepEqual([...a.g.p.arts],[1,1,1,3]);
  assert.deepEqual([...a.g.p.school],[0,0,0,2]);
  a.g.enter(6);a.action('arts');a.action('respec');
  assert.equal(a.panel,'arts');
  a.g.enter(5);a.action('arts');a.action('respec');
  assert.equal(a.panel,'confirm');
  a.action('arts');assert.equal(a.g.p.arts[3],3);
  a.action('respec');a.action('accept');
  const saved=a.read(0);
  assert.deepEqual([...saved.arts],[1,1,1,1]);
  assert.deepEqual([...saved.school],[0,0,0,0]);
  assert.equal(a.Arts.available(saved),9);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.gear)),p.gear);
  assert.equal(saved.gold,p.gold);
});

// Fixed attack, health and damage variance isolate each school's multiplier.
// The attack, projectile, timers, companion AI and damage code run normally.
function duel(job,slot,school) {
  const {Arts,Game,fresh,Math:math}=app(),p=fresh(job);
  p.level=4;
  const g=new Game(p,()=>{});
  g.enter(1);
  assert.ok(Arts.improve(p,slot)&&Arts.improve(p,slot,school));
  math.random=()=>.5;
  Object.assign(g.s,{atk:100,hp:1000,haste:0,cdr:0,crit:0,def:0,leech:0,skill:0});
  g.h.hp=1000;
  if(g.pet)g.pet.cd=90;
  g.mobs=[];
  const target=dx=>Object.assign(g.enemy(g.h.x+dx,g.h.y,0,'normal'),{
    hp:100000,max:100000,speed:0,cd:90
  });
  return {g,h:g.h,target,a:target(100)};
}
const damage=m=>m.max-m.hp;
const hit=power=>Math.round(100*power*1.24);

for(const school of [1,2]){
  const first=school===1;
  test('斩夜人 · '+(first?'裂甲、断岳、破阵、狂锋':'破军、缚足、不屈、铁壁'),()=>{
    {
      const {g,a,target}=duel(0,0,school),behind=target(-130);
      for(let i=0;i<3;i++){g.use(0,a);advance(g,.5)}
      assert.equal(damage(a),2*hit(1)+hit(first?2.6:1.8));
      assert.equal(damage(behind),first?0:damage(a));
    }
    {
      const {g,a,target}=duel(0,1,school),edge=target(305);
      g.use(1,a);
      assert.equal(damage(a),hit(3.5));
      assert.equal(damage(edge),first?hit(3.5):0);
      assert.equal(a.stun,first?.44:1.8);
    }
    {
      const {g,h,a}=duel(0,2,school),x=h.x;
      g.use(2,a);
      assert.ok(h.x>x&&h.x<a.x);
      assert.equal(h.immune,first?.55:1.6);
      assert.equal(damage(a),hit(first?8.5:6.2));
      g.hurt(100);assert.equal(h.hp,1000);
    }
    {
      const {g,h}=duel(0,3,school),cd=g.cooldown(0);
      g.use(5,h);assert.equal(h.roar,7.6);
      assert.ok(Math.abs(g.cooldown(0)-cd/(first?1.7:1.3))<1e-9);
      g.hurt(100);assert.equal(h.hp,first?920:945);
      advance(g,8);
      assert.equal(g.cooldown(0),cd);
      g.use(5,h);assert.equal(h.roar,0);
    }
  });

  test('引雷师 · '+(first?'连锁、凛冬、骤雨、冰棺':'贯雷、冰裂、天罚、反震'),()=>{
    {
      const {g,a,target}=duel(1,0,school),b=target(260),c=target(440);
      g.use(0,a);assert.equal(damage(a),0);
      advance(g,.3);
      assert.equal(damage(a),hit(first?1.29:1.8));
      assert.equal(damage(b),hit(.78));
      assert.equal(damage(c),first?hit(.65):0);
    }
    {
      const {g,a}=duel(1,1,school);
      g.use(1,a);assert.equal(a.stun,first?3:1.75);
      assert.equal(damage(a),hit(2.9));
      advance(g,.7);
      assert.equal(damage(a),hit(2.9)+(first?0:hit(1.6)));
    }
    {
      const {g,a,target}=duel(1,2,school),edge=target(345);
      g.use(2,a);advance(g,1.7);
      assert.equal(damage(a),(first?7:5)*hit(1.75));
      assert.equal(damage(edge),first?0:5*hit(1.75));
    }
    {
      const {g,h,a}=duel(1,3,school);
      g.use(5,h);
      assert.equal(h.guard,first?510:340);
      g.hurt(100);
      assert.equal(h.hp,1000);
      assert.equal(h.guard,first?410:240);
      assert.equal(damage(a),first?0:150);
      advance(g,10.1);
      assert.equal(h.guard,0);
      g.hurt(100);assert.equal(h.hp,900);
    }
  });

  test('役灵使 · '+(first?'蚀骨、双生、花海、清心':'回春、噬魂、镇邪、符阵'),()=>{
    {
      const {g,h,a}=duel(2,0,school);h.hp=500;
      g.use(0,a);advance(g,.3);
      assert.equal(damage(a),hit(.9));
      assert.equal(h.hp,first?500:520);
      advance(g,2);
      assert.equal(damage(a),hit(.9)+(first?3*hit(.24):0));
    }
    {
      const {g,a}=duel(2,1,school);
      g.use(1,a);assert.equal(damage(a),hit(3.2));
      assert.equal(g.pet.rage,6);
      assert.equal(!!g.twin,first);
      if(g.twin)g.twin.cd=90;
      g.pet.cd=0;advance(g,1/60);
      assert.equal(damage(a),hit(3.2)+hit(first?1.66:2.49));
      if(first){
        const before=damage(a);
        g.twin.cd=0;advance(g,1/60);
        assert.equal(damage(a)-before,hit(.83));
        advance(g,8);assert.equal(g.twin,null);
      }
    }
    {
      const {g,h,a}=duel(2,2,school);h.hp=300;
      g.use(2,a);advance(g,.1);
      assert.equal(a.stun>0,!first);
      advance(g,2.1);
      assert.equal(damage(a),(first?6:4)*hit(1.4));
      assert.equal(h.hp,first?600:500);
    }
    {
      const {g,h,a}=duel(2,3,school);h.hp=300;
      g.use(5,h);
      assert.equal(h.hp,600);assert.equal(g.pet.rage,6);
      assert.equal(damage(a),first?0:200);
      assert.equal(a.stun,first?0:1.75);
      advance(g,6.1);
      assert.equal(h.hp,first?780:600);
    }
  });
}

test('全场景面积和步行边界分别扩大到九倍，出生点、路标、怪物和动物均在界内',()=>{
  const {MW,MH,bound,Game,Night,fresh}=app();
  const nw=bound({x:0,y:0}),se=bound({x:MW,y:MH});
  assert.equal(MW*MH,2600*1463*9);
  assert.equal((se.x-nw.x)*(se.y-nw.y),(2265-335)*(1163-330)*9);
  assert.deepEqual([nw.x,nw.y,se.x,se.y],[1005,990,6795,3489]);
  const p=fresh(2);Object.assign(p,{level:17,ends:[0],unlocked:4});
  const game=new Game(p,()=>{}),night=new Night(p,()=>{});
  function inspect(g){
    for(const {x,y,name} of [g.h,g.pet,...g.points,...g.mobs,...g.animals].filter(Boolean)){
      assert.ok(x>=nw.x&&x<=se.x&&y>=nw.y&&y<=se.y,g.map.name+' '+(name||'actor')+' '+x+','+y);
    }
    for(const pt of [nw,se]){
      assert.ok(g.session.send({type:'walk',area:g.session.area,...pt}));
      assert.deepEqual([g.goal.x,g.goal.y],[pt.x,pt.y]);
    }
  }
  for(let z=0;z<=11;z++){game.enter(z);inspect(game)}
  night.enter(1);inspect(night);
});

test('四章和长夜的实际刷怪点横跨新地图，四个方向都超出原有可行走区域',()=>{
  const {Game,Night,fresh}=app();
  function formations(Type,zone,waves){
    const p=fresh(0);Object.assign(p,{level:17,ends:[0],unlocked:4});
    const g=new Type(p,()=>{}),sites=[];
    g.enter(zone);
    for(let wave=1;wave<=waves;wave++){
      assert.equal(g.wave,wave);
      sites.push(...g.mobs.map(({x,y})=>({x,y})));
      if(wave===waves)break;
      for(let i=0;i<60*10&&g.wave===wave;i++){
        for(const m of [...g.mobs])if(m.hp>0)g.hit(m,1e6);
        g.tick(1/60,{});
      }
    }
    assert.ok(sites.every(({x,y})=>x>=1005&&x<=6795&&y>=990&&y<=3489));
    assert.ok(sites.some(o=>o.x<2300)&&sites.some(o=>o.x>5700));
    assert.ok(sites.some(o=>o.y<1700)&&sites.some(o=>o.y>2700));
  }
  for(let z=1;z<=4;z++)formations(Game,z,3);
  formations(Night,1,2);
});

test('三处安全区都能用真实移动指令走到扩大后的对角，不在旧边界停下',()=>{
  const {Game,fresh,dist}=app();
  const g=new Game(fresh(0),()=>{});
  for(const z of [0,5,11]){
    g.enter(z);
    for(const pt of [{x:1005,y:990},{x:6795,y:3489}]){
      const origin={x:g.h.x,y:g.h.y};
      assert.ok(g.session.send({type:'walk',area:g.session.area,...pt,run:true}));
      for(let n=0;n<60*45&&g.goal;n++)g.tick(1/60,{});
      assert.equal(g.goal,null);
      assert.ok(dist(origin,g.h)>2400&&dist(pt,g.h)<9,g.map.name+' → '+pt.x+','+pt.y);
      const state=g.session.snapshot();
      assert.deepEqual([state.player.x,state.player.y],[g.h.x,g.h.y]);
    }
  }
});

test('桃林直线路径正中有树时，步行与跑步都能绕开树干后继续抵达目的地',()=>{
  const {Game,fresh,dist}=app(),g=new Game(fresh(0),()=>{});
  g.enter(11);
  const trunks=g.landscape.trunks;
  const tree=trunks.find(o=>o.x>1800&&o.x<6000&&o.y>1300&&o.y<3100&&
    trunks.every(t=>t===o||dist(o,t)>235));
  assert.ok(tree);
  for(const run of [false,true]){
    Object.assign(g.h,{x:tree.x-152,y:tree.y});
    const dst={x:tree.x+152,y:tree.y};
    assert.ok(g.session.send({type:'walk',area:g.session.area,...dst,run}));
    for(let i=0;i<60*6&&g.goal;i++){
      g.tick(1/60,{});
      assert.ok(dist(tree,g.h)>=tree.r,'穿过树干');
    }
    assert.ok(dist(dst,g.h)<9,'绕行后未能到达');
  }
});

test('八张区域图各有三处独立景点，近身才解锁，三景掉落装备且读档不重领',()=>{
  const a=app(),p=a.fresh(0);a.start(p);
  const g=a.g;
  for(const z of [0,5,6,7,8,9,10,11]){
    g.enter(z);
    const places=g.points.filter(o=>o.scenic!=null);
    assert.equal(places.length,3);
    assert.ok(places.some(o=>o.x<2000)&&places.some(o=>o.x>5700),'未覆盖东西区域 '+z);
    for(const [i,o] of places.entries()){
      a.Land.stamp(g,o);
      assert.equal(o.seen,false);
      Object.assign(g.h,{x:o.x,y:o.y});
      a.Land.stamp(g,o);
      assert.ok(o.seen&&p.shrines.includes(o.stamp));
      a.Land.stamp(g,o);
      assert.equal(g.drops.list.filter(v=>v.kind==='gold').length,i+1);
      assert.equal(g.drops.list.filter(v=>v.kind==='item').length,+(i===2));
    }
  }
  assert.equal(p.bag.length,0);assert.equal(p.gold,65);
  assert.equal(new Set(a.read(0).shrines).size,24);
  a.action('resume');a.g.enter(11);
  const site=a.g.points.find(o=>o.scenic===0);
  assert.equal(site.seen,true);
  Object.assign(a.g.h,{x:site.x,y:site.y});
  a.Land.stamp(a.g,site);
  assert.equal(a.g.drops.list.length,0);
});

test('真实帧循环在 50 毫秒帧间隔下不因浮点余量打断寻路',()=>{
  const a=app(),p=a.fresh(0);
  Object.assign(p,{home:5,visited:[5]});a.start(p);
  a.action('walk:11');
  for(let i=1;i<=500&&a.g.z===5;i++){
    a.frame(i*50);
    if(a.g.z===5)assert.ok(a.g.goal,'寻路在第 '+i+' 帧中断');
  }
  assert.equal(a.g.z,11);
});

test('落霞岛与桃花林保留安全区进度，林间鹿、鸡、兔各自活动',()=>{
  const a=app(),p=a.fresh(0);
  Object.assign(p,{home:5,visited:[5]});a.start(p);
  const g=a.g;
  assert.equal(g.map.name,'落霞岛');
  assert.equal(a.Land.allowed(p,11),false);
  a.action('walk:11');
  for(let n=0;n<60*25&&g.z===5&&!a.panel;n++)g.tick(1/60,{});
  assert.equal(g.z,11);assert.equal(g.map.name,'桃花林');
  assert.equal(g.mobs.length,0);assert.equal(g.h.hp,g.s.hp);
  assert.ok(g.landscape.trunks.length>0);
  assert.equal(new Set(g.landscape.dust.map(o=>o.layer)).size,2);
  const before=g.animals.map(({x,y})=>({x,y}));
  advance(g,9);
  for(const npc of [17,18,19]){
    assert.ok(g.animals.some((o,i)=>o.npc===npc&&a.dist(o,before[i])>5),'静止动物 '+npc);
  }
  const saved=a.read(0);
  assert.equal(saved.home,5);assert.ok(saved.visited.includes(11));
  a.action('resume');assert.equal(a.g.z,5);
  a.action('travel:11');assert.equal(a.g.z,11);
});

test('落霞岛出发，所有路标与地图线路匹配，双向走通野外道路，四个秘境均有入口',()=>{
  const a=app(),p=a.fresh(0);
  Object.assign(p,{home:5,visited:[5],level:17,unlocked:4});
  a.start(p);
  assert.equal(a.g.z,5);
  assert.equal(a.Land.allowed(p,0),false);
  a.action('travel:6');assert.equal(a.g.z,5);
  function walk(to){
    const g=a.g,from=g.z;
    const linked=[...a.Land.linked(from)].sort((x,y)=>x-y);
    assert.deepEqual(Array.from(g.points.filter(o=>o.to!=null),o=>o.to).sort((x,y)=>x-y),linked);
    assert.ok(linked.includes(to));
    a.action('walk:'+to);
    for(let j=0;j<60*25&&!a.panel&&g.z===from;j++)g.tick(1/60,{});
    assert.equal(g.z,to,from+' → '+to);
    assert.ok(a.Land.allowed(p,to));
    assert.ok(!g.dead&&!a.panel);
  }
  for(const z of [11,6,11,5,6,5,6,7,0,8,7,6,7,8,9,10,9,8,0,7])walk(z);
  assert.deepEqual([...p.visited].sort((x,y)=>x-y),[0,5,6,7,8,9,10,11]);
  for(let z=1;z<=4;z++){
    const route=a.Land.route(5,z);
    assert.equal(route[0],5);assert.equal(route.at(-2),a.Land.parent[z]);assert.equal(route.at(-1),z);
    for(let j=1;j<route.length;j++)assert.ok(a.Land.linked(route[j-1]).includes(route[j]));
    a.g.enter(a.Land.parent[z]);walk(z);
    assert.ok(a.g.chapter&&a.g.mobs.length>0);
  }
});

test('长程指路支持手动取消，留有物品时中途确认，继续后按路标逐段换图',()=>{
  const a=app(),p=a.fresh(0);
  Object.assign(p,{level:17,home:5,visited:[5]});a.start(p);
  const g=a.g,route=Array.from(a.Land.route(5,0));
  assert.ok(route.length>=3);
  a.action('route:0');
  assert.equal(g.goal.to,route[1]);
  g.tick(1/60,{vec:Math.PI,run:true});
  assert.equal(g.goal,null);
  assert.equal(g.routePlan,null);
  const prize=g.drops.put({x:g.h.x-500,y:g.h.y},'gold',1);
  a.action('route:0');
  for(let i=0;i<25*60&&!a.panel;i++)g.tick(1/60,{});
  assert.equal(a.panel,'confirm');
  assert.equal(g.z,5);assert.ok(g.drops.list.includes(prize));
  a.action('accept');
  for(const next of route.slice(1)){
    for(let i=0;i<25*60&&!a.panel&&g.z!==next;i++)g.tick(1/60,{});
    assert.equal(g.z,next);
    assert.ok(p.visited.includes(next));
  }
  assert.equal(p.home,0);assert.equal(g.routePlan,null);
});

test('秘境门槛、地上遗留物的离开确认与连续踩在路口时的防重复触发',()=>{
  const a=app(),p=a.fresh(0);p.level=17;a.start(p);
  const g=a.g;
  g.enter(8);a.action('walk:2');
  for(let i=0;i<60*25&&g.goal;i++)g.tick(1/60,{});
  assert.equal(g.z,8);assert.equal(g.goal,null);
  assert.equal(a.Land.allowed(p,2),false);
  g.enter(6);advance(g,.85); // Allow the arrival lock to expire before retracing the road.
  const gate=g.points.find(o=>o.to===5);
  const item=g.drops.put({x:g.h.x,y:g.h.y+400},'gold',10);
  function standOn(x){
    g.session.send({type:'walk',area:g.session.area,x,y:gate.y});
    for(let j=0;j<60*45&&!a.panel&&g.goal;j++)g.tick(1/60,{});
  }
  standOn(gate.x);
  assert.equal(a.panel,'confirm');a.action('close');
  advance(g,3);
  assert.equal(a.panel,'');assert.equal(g.z,6);
  assert.equal(g.drops.list[0],item);
  standOn(gate.x+140);standOn(gate.x);
  assert.equal(a.panel,'confirm');a.action('accept');
  assert.equal(g.z,5);assert.equal(g.drops.list.length,0);
});

for(const zone of [6,7,8,9,10]){
  test('野外 '+zone+' · 六杀引出头领，保证玄品以上踩取，野怪重生与下轮计数独立',()=>{
    const a=app(),p=a.fresh(0);p.level=17;a.start(p);
    const g=a.g;g.enter(zone);
    const live=()=>g.mobs.filter(m=>m.hp>0);
    const slay=()=>g.hit(live().find(m=>!m.champion),10000);
    assert.equal(live().length,40);
    for(let i=0;i<5;i++)slay();
    assert.equal(g.localKills,5);
    assert.ok(!live().some(m=>m.champion));
    slay();
    const chief=live().find(m=>m.champion);
    assert.equal(chief.name,g.map.champ);
    assert.equal(g.localKills,0);
    const existing=new Set(g.drops.list);
    g.hit(chief,10000);
    assert.equal(p.hunts[zone],1);
    assert.equal(a.read(0).hunts[zone],1);
    assert.equal(g.localKills,0);
    assert.equal(g.cleared,false);
    assert.equal(p.bosses,0);
    const prize=g.drops.list.find(o=>!existing.has(o)&&o.kind==='item'&&o.value.q>=3);
    assert.ok(prize);assert.equal(p.bag.length,0);
    assert.ok(g.session.send({type:'loot',area:g.session.area,uid:prize.id}));
    for(let i=0;i<60*45&&g.goal===prize;i++)g.tick(1/60,{});
    assert.ok(p.bag.includes(prize.value));
    assert.ok(!g.drops.list.includes(prize));
    assert.equal(g.repopulate.length,6);
    a.Land.tick(g,33);
    assert.equal(live().length,40);
    for(let i=0;i<5;i++)slay();
    assert.ok(!live().some(m=>m.champion));
    slay();
    assert.equal(live().filter(m=>m.champion).length,1);
    g.enter(5);g.enter(zone);
    assert.equal(g.localKills,0);assert.equal(p.hunts[zone],1);
  });
}
