'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function setup(job = 0, seed = 32) {
  const rng = Object.create(Math);
  rng.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const env = vm.createContext({Math:rng});
  env.window = env;
  for (const file of ['loot','data','skills','world','drops','game','night']) {
    const src = fs.readFileSync(path.join(__dirname, '../app', file + '.js'), 'utf8');
    vm.runInContext(src, env, {filename:file + '.js'});
  }
  const {Night,Game,fresh,Loot} = vm.runInContext('({Night,Game,fresh,Loot})', env);
  const p = fresh(job);
  p.ends = [0];
  p.level = 13;
  p.seals = [1,1,1,1,0,0];
  const messages = [];
  const emit = (type,data) => messages.push({type,data});
  const g = new Night(p, emit);
  return {g,p,messages,Night,Game,emit,Loot};
}

// Accelerate only the damage. All wave timers, enemy splitting, rewards, stat
// recalculations and final events go through the same code as player input.
function finish(g) {
  const waves = new Set();
  let boss = null;
  for (let tick = 0; tick < 350 && !g.choices.length; ++tick) {
    for (const m of [...g.mobs]) {
      waves.add(g.wave);
      if (m.b) boss = m.id;
      g.hit(m, 1e7);
    }
    g.tick(.04,{});
  }
  assert.equal(g.cleared, true);
  assert.equal(waves.size, g.waves);
  assert.equal(g.choices.length, 3);
  assert.equal(new Set(g.choices.map(power => power.id)).size, 3);
  assert.ok(g.drops.list.some(o => o.kind === 'item'));
  for (const drop of [...g.drops.list]) {
    if (!g.drops.list.includes(drop) || drop.kind==='pot' && g.p.pots>=20) continue;
    g.goal=drop;
    for (let i=0;i<45/.04 && g.goal===drop;i++) g.tick(.04,{});
    assert.ok(!g.drops.list.includes(drop) || (drop.kind==='pot' && g.p.pots===20));
  }
  g.settle();
  return boss;
}

test('首轮结局解锁，重入镇中时沿用主线初始化', () => {
  const {Night,g,p} = setup();
  p.ends = [];
  assert.equal(Night.unlocked(p), false);
  assert.equal(g.enter(1), false);
  assert.equal(g.z, 0);
  assert.equal(g.night, false);
  p.cycle = 1;
  assert.equal(Night.unlocked(p), true);
  assert.equal(g.enter(1), true);
  assert.equal(g.floor, 1);
  assert.equal(g.wave, 1);
  assert.equal(g.waves, 2);
  assert.equal(g.points.length, 0);
  assert.equal(g.pick(0), false);
  g.enter(0);
  assert.equal(g.floor, 0);
  assert.equal(g.night, false);
  assert.ok(g.points.some(x => x.action === 'shop'));
});

test('四张地图轮换，五层一首领，掉落结算与主线隔离', () => {
  const {g,p,messages,Loot} = setup(2);
  const story = () => JSON.stringify([p.unlocked,p.cleared,p.bosses,p.book,p.seals,p.stock,
    p.pending,p.choice,p.ends,p.records,p.cycle]);
  const start = story();
  const initialKeys = Object.keys(p);
  const names = new Set(), curses = new Set(), bosses = [];
  let previous = '';
  g.enter(1);
  for (let floor = 1; floor <= 25; ++floor) {
    assert.equal(g.z, (floor - 1) % 4 + 1);
    assert.equal(g.floor, floor);
    assert.equal(g.waves, floor % 5 ? 2 : 3);
    assert.notEqual(g.curse.id, previous);
    previous = g.curse.id;
    curses.add(previous);
    assert.equal(g.h.hp, g.s.hp);
    assert.equal(g.p.best, floor - 1);
    const boss = finish(g);
    assert.equal(g.p.best, floor);
    const report = messages.findLast(m=>m.type==='night');
    assert.equal(report.type, 'night');
    assert.equal(report.data.floor, floor);
    assert.equal(report.data.choices, g.choices);
    assert.ok(report.data.run.xp > 0 && report.data.run.coins > 0);
    assert.ok(report.data.run.loot.length >= 2);
    if (floor % 5 === 0) {
      bosses.push(boss);
      assert.ok(report.data.run.loot.some(relic => relic.q >= 3 && relic.level > 12));
    } else assert.equal(boss, null);
    assert.equal(g.pick(-1), false);
    assert.equal(g.pick(3), false);
    // A player can sell surplus equipment between floors. Keep space for boss
    // drops so the 25-floor run never relies on automatic sale or deletion.
    if (p.bag.length>=20) {
      for (const item of p.bag.splice(0,p.bag.length-5)) p.gold+=Loot.price(item);
    }
    const {id,level} = g.choices[0];
    names.add(id);
    assert.equal(g.pick(0), true);
    assert.equal(g.ranks[id], level);
    assert.equal(g.pick(0), false);
    assert.equal(story(), start);
    assert.deepEqual(Object.keys(p), initialKeys);
  }
  assert.equal(messages.filter(m => m.type === 'night').length, 25);
  assert.equal(messages.filter(m => m.type === 'clear').length, 0);
  assert.deepEqual(bosses, ['b0','b1','b2','b3','b0']);
  assert.ok(curses.size >= 5 && names.size >= 5);
  assert.ok(p.level > 13 && p.bag.length && p.gold > 65);
});

test('存档不会带出长夜加护，战死与退出均从第一层重新开始', () => {
  const {g,p,messages,Night,Game,emit} = setup(1);
  g.enter(1);
  finish(g);
  g.pick(1);
  assert.equal(g.boons.length, 1);
  g.hurt(1e8);
  assert.ok(g.dead);
  assert.equal(messages.at(-1).type, 'dead');
  assert.equal(p.best, 1);
  assert.equal(g.pick(1), false);
  const restored = JSON.parse(JSON.stringify(p));
  const freshNight = new Night(restored, emit);
  assert.equal(freshNight.boons.length, 0);
  assert.equal(freshNight.floor, 0);
  const plain = new Game({...p}, emit);
  assert.deepEqual(freshNight.s, plain.s);
  g.enter(1);
  assert.equal(g.floor, 1);
  assert.equal(g.boons.length, 0);
  assert.equal(p.best, 1);
  g.enter(0);
  assert.equal(g.curse, null);
  assert.deepEqual(g.s, plain.s);
});

test('临时能力影响战斗，穿脱装备重算时不重复叠加或扣除额外生命', () => {
  const {g} = setup();
  g.enter(1);
  g.curse = {id:'storm'};
  Object.assign(g.ranks, {edge:2,armor:3,dash:2,thunder:1,bell:1,moon:1,spell:1});
  g.stats();
  g.h.hp = g.s.hp - 3;
  const snapshot = {...g.s};
  assert.equal(g.stats().atk, snapshot.atk);
  assert.equal(g.h.hp, snapshot.hp - 3);
  const m = g.mobs[0];
  m.x = g.h.x + 20;
  m.y = g.h.y;
  g.use(3,m);
  assert.ok(Math.abs(g.h.cd[3] - 1.8) < 1e-10);
  assert.ok(m.hp < m.max);
  for (let i = 0; i < 5; ++i) g.hit(m, .01);
  assert.ok(g.effects.some(e => e.type === 'light'));
  g.h.immune = 0;
  g.h.hp = Math.floor(g.s.hp * .30);
  g.hurt(1);
  assert.ok(g.h.hp > g.s.hp * .5);
  assert.equal(g.bellReady, false);
  g.nextStorm = .01;
  g.tick(.03,{});
  assert.ok(g.alerts.some(a => a.r === 144));
});

test('三个职业依靠正常普攻与技能均能完成首层', () => {
  for (const job of [0,1,2]) {
    const {p,g,Loot} = setup(job);
    for (let i = 0; i < 40; ++i) {
      const item = Loot.roll(job, 1 + Math.floor(i / 10), 0, i % 10 === 9 ? 'boss' : 'normal');
      if (Loot.power(item) > Loot.power(p.gear[item.slot])) p.gear[item.slot] = item;
    }
    g.enter(1);
    for (let i = 0; i < 30 * 120 && !g.dead && !g.choices.length; ++i) {
      const m = g.near();
      if (m && Math.hypot(m.x - g.h.x, m.y - g.h.y) < (job ? 455 : 155)) {
        g.use(2,m);
        g.use(1,m);
      }
      if (g.h.hp < g.s.hp * .52) g.use(4,m);
      g.tick(1 / 30, {attack:true});
    }
    assert.equal(g.choices.length, 3);
    assert.equal(p.best, 1);
  }
});
