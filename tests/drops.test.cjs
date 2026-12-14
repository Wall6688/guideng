'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
// Load the production boundary function. A stale mock could otherwise pass
// even if drops along the enlarged world's edges were no longer reachable.
const ctx = vm.createContext({cam:{x:2600,y:1463},iconDraw(){}});
ctx.window=ctx;
for (const file of ['loot.js','world.js','drops.js','game.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../app',file),'utf8'),ctx,{filename:file});
}
const {Drops,Loot,LocalSession,bound}=vm.runInContext('({Drops,Loot,LocalSession,bound})',ctx);
const corner=bound({x:0,y:0});

function field() {
  const messages=[];
  const g={
    h:{x:ctx.cam.x+757,y:ctx.cam.y+476,hp:120,ht:110},p:{job:1,bag:[],gold:60,pots:5},
    run:{coins:0,loot:[]},saves:0,
    add(item){this.p.bag.push(item)},
    save(){this.saves++},
    play(){},info(message){messages.push(message)}
  };
  const d=g.drops=new Drops(g);
  return {g,d,messages,p:g.p};
}
const stepOn=(g,o)=>{g.h.x=o.x;g.h.y=o.y;g.drops.tick(1/60)};

test('地面物品不会自己进包，命中图标、附近站立、灵狼路过、远程和重复请求均无奖励',()=>{
  const {g,d,p}=field(),gear=Loot.roll(1,2,0,'boss');
  const o=d.put(g.h,'item',gear);
  assert.ok(Math.hypot(g.h.x-o.x,g.h.y-o.y)>Drops.radius);
  g.pet={x:o.x,y:o.y};g.goal=d.hit(o);
  assert.equal(g.goal,o);
  assert.equal(d.claim(o.id),false);
  d.tick(1000);
  stepOn(g,{x:o.x+Drops.radius+1,y:o.y});
  assert.equal(d.list.length,1);
  assert.equal(p.bag.length,0);
  assert.equal(g.saves,0);
  stepOn(g,o);
  assert.equal(p.bag[0],gear);
  assert.deepEqual(g.run.loot,[gear]);
  assert.equal(d.hit(o),null);
  assert.equal(d.claim(o.id),false);
  assert.equal(g.saves,1);
  assert.equal(g.goal,null);
});

test('满包保留掉落，未出售新旧装备，腾空后再拾取',()=>{
  const {g,d,p,messages}=field(),a=Loot.start(1)[0];
  p.bag=Array.from({length:48},()=>({...a}));
  const old=JSON.stringify(p.bag);
  const drop=d.put(g.h,'item',Loot.roll(1,4,0,'boss'));
  stepOn(g,drop);
  for (let i=0;i<60;i++) d.tick(1/60);
  assert.equal(d.list[0],drop);
  assert.equal(messages.length,1);
  assert.equal(JSON.stringify(p.bag),old);
  assert.equal(p.gold,60);
  assert.equal(g.run.loot.length,0);
  p.bag.pop();
  d.tick(1/60);
  assert.equal(p.bag.at(-1),drop.value);
  assert.equal(p.bag.length,48);
  assert.equal(d.list.length,0);
});

test('还阳散上限 20，地面留余量，铜钱按实际拾取统计',()=>{
  const {g,d,p}=field();p.pots=19;
  const pot=d.put(g.h,'pot',2),cash=d.put(g.h,'gold',134);
  stepOn(g,pot);
  assert.equal(p.pots,20);
  assert.equal(pot.value,1);
  assert.equal(d.claim(pot.id),false);
  assert.equal(g.run.coins,0);
  stepOn(g,cash);
  assert.equal(g.run.coins,134);
  assert.equal(p.gold,194);
  assert.equal(d.claim(cash.id),false);
  p.pots-=1;
  stepOn(g,pot);
  assert.equal(p.pots,20);
  assert.equal(d.list.length,0);
});

test('不可重放已结算、已换图和死亡时的拾取请求',()=>{
  const {g,d,p}=field();
  const old=d.put(g.h,'gold',5);
  g.dead=true;
  stepOn(g,old);assert.equal(p.gold,60);
  g.drops=new Drops(g);g.dead=false;
  const fresh=g.drops.put(g.h,'gold',8);
  assert.notEqual(old.id,fresh.id);
  assert.equal(d.claim(old.id),false);
  assert.equal(g.drops.claim(old.id),false);
  g.play=()=>assert.equal(g.drops.claim(fresh.id),false);
  stepOn(g,fresh);
  assert.equal(p.gold,68);
  assert.equal(g.saves,1);
});

test('拾取指令只能指向当前区域的地面物，忽略客户端坐标和数量，结算后拒绝重放',()=>{
  const {g,d,p}=field();
  g.mobs=[];g.p.heroId='traveler';g.z=6;
  const session=new LocalSession(g);
  session.begin();
  const o=d.put(g.h,'gold',7);
  const state=session.snapshot();
  assert.equal(state.items[0].id,o.id);
  const request={type:'loot',area:state.area,uid:o.id,x:g.h.x,y:g.h.y,value:10000};
  assert.equal(session.send(request),true);
  assert.equal(g.goal,o);
  d.tick(.1);assert.equal(p.gold,60);
  stepOn(g,o);
  assert.equal(p.gold,67);
  assert.equal(session.send(request),false);
  assert.equal(session.snapshot().items.length,0);
  const fresh=d.put(g.h,'gold',10);
  session.begin();
  assert.equal(session.send({...request,uid:fresh.id}),false);
  assert.equal(g.goal,null);
  assert.equal(p.gold,67);
});

test('角落密集撒落仍然可达，每件可单独拾取',()=>{
  const {g,d,p}=field();Object.assign(g.h,corner);
  for(let i=0;i<36;i++) d.put(g.h,'gold',1);
  d.tick(10);
  assert.equal(d.list.length,36);
  for(const o of [...d.list]){
    assert.deepEqual(bound({x:o.x,y:o.y}),{x:o.x,y:o.y});
    const n=d.list.length;
    stepOn(g,o);
    assert.equal(d.list.length,n-1);
  }
  assert.equal(p.gold,96);
});

test('掉落点绕开自动跨图的路口，走到物品上也不会触发路口',()=>{
  const {g,d}=field();
  const road={x:corner.x+64,y:corner.y+489,to:0};
  g.points=[road];
  for(let i=0;i<8;i++){
    const o=d.put(road,'gold',3);
    assert.ok(Math.hypot(o.x-road.x,o.y-road.y)-Drops.radius>58);
  }
});

test('超量堆叠时仍不会回落到玩家脚下或传送口',()=>{
  const {g,d,p}=field();
  Object.assign(g.h,corner);
  const road={x:corner.x+59,y:corner.y+58,to:7};g.points=[road];
  for(let i=0;i<150;i++)d.put(g.h,'gold',1);
  for(const o of d.list){
    assert.ok(Math.hypot(o.x-g.h.x,o.y-g.h.y)>Drops.radius);
    assert.ok(Math.hypot(o.x-road.x,o.y-road.y)-Drops.radius>58);
  }
  d.tick(60);
  assert.equal(d.list.length,150);
  assert.equal(p.gold,60);
});

test('密集装备名牌分层避让，切换标签不影响图标命中',()=>{
  const {g,d}=field(),dummy=()=>{};
  const noopCanvas=new Proxy({
    measureText:name=>({width:name.length*18}),
    createLinearGradient:()=>({addColorStop:dummy}),createRadialGradient:()=>({addColorStop:dummy})
  },{get:(target,key)=>target[key]??dummy});
  for(let i=0;i<15;i++) d.put(g.h,'item',Loot.roll(1,3,0,'boss'));
  d.tick(.65);d.draw(noopCanvas);
  const labels=d.list.filter(o=>o.label);
  assert.ok(labels.length>=6);
  for (const o of labels){
    assert.equal(d.hit(o.label),o);
    for(const other of labels){
      if(other===o) continue;
      const a=o.label,b=other.label;
      assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2);
    }
  }
  const previous=labels[0].label;
  const target=labels.at(-1),before=target.label;
  ctx.hover=target;d.draw(noopCanvas);
  assert.equal(d.hit(before),target);
  assert.deepEqual(target.label,before);
  ctx.hover=null;
  g.showLabels=false;d.draw(noopCanvas);
  assert.equal(d.hit(previous),null);
  for(const o of d.list){
    assert.equal(o.label,null);
    assert.equal(d.hit(o),o);
  }
});
