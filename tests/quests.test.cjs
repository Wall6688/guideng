'use strict';
// node --test tests/quests.test.cjs
// Isolate quest boundaries from combat balance. The accelerated kills still go
// through Game.hit, Game.kill, loot generation and the app's real save/action code.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const scripts = ['loot','data','skills','world','drops','game','night','ui','atlas','main'].map(file =>
  new vm.Script(fs.readFileSync(path.resolve(__dirname, '../app', file + '.js'), 'utf8'),
    {filename: file + '.js'}));

function app(seed = 3103) {
  const math = Object.create(Math);
  math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const saves = new Map();
  // Rendering, audio and wall-clock timers are unnecessary for this VM suite.
  const noop = () => {};
  const element = () => ({style:{}, innerHTML:'', appendChild:noop, querySelector:() => null, remove:noop});
  const ids = Object.fromEntries(['menu','hud','overlay','tooltip','toast','stage'].map(id => [id, element()]));
  const ctx = vm.createContext({
    Math:math, innerWidth:1536, innerHeight:864, cv:element(), ctx:{setTransform:noop}, performance:{now:() => 0},
    document:{getElementById:id => ids[id] || null, createElement:element},
    sound:{play:noop, volume:noop, scene:noop, unlock:noop, pause:noop},
    Actors:{figure:() => ''}, camera:noop, addEventListener:noop,
    localStorage:{getItem:k => saves.get(k) ?? null, setItem:(k, v) => saves.set(k, v)},
    setTimeout:noop, clearTimeout:noop, artReady:new Promise(noop)
  });
  ctx.window = ctx;
  for (const script of scripts) script.runInContext(ctx);
  const api = vm.runInContext('({fresh,start,travel(z){g.enter(Land.parent[z]);travel(z)},action,read,completeLetters,scraps,writs,endings,' +
    'get g(){return g},get panel(){return panel},get html(){return overlay.innerHTML}})', ctx);
  api.start(api.fresh(0));
  return api;
}

function step(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); ++i) g.tick(1 / 60, {});
}

function slay(g, count) {
  for (const m of g.mobs.filter(m => m.hp > 0).slice(0, count)) g.hit(m, 100000);
}

function walkTo(g,drop) {
  if(!g.drops.list.includes(drop)) return;
  g.goal=drop;
  for(let i=0;i<60*45 && g.goal===drop;i++) g.tick(1/60,{});
  assert.ok(!g.drops.list.includes(drop) || drop.kind==='pot'&&g.p.pots===20);
}
function collectAndSettle(g) {
  assert.ok(g.cleared);
  for(const o of [...g.drops.list]) {
    if(o.kind==='pot' && g.p.pots>=20) continue;
    walkTo(g,o);
  }
  g.settle();
}

function reachChest(g) {
  const chest = g.points.find(o => o.action === 'chest');
  assert.ok(chest);
  g.h.x = chest.x;
  g.h.y = chest.y;
  return chest;
}

function spawnBoss(g) {
  // Only the relative boss start timestamp matters to the timed bounty.
  g.mobs.length = 0;
  g.wave = 3;
  g.run.time = 92;
  g.spawn();
  assert.ok(g.boss?.b);
  assert.equal(g.run.bossTime, 92);
  assert.equal(g.run.bossHits, 0);
}

test('镇中悬赏和灯匣 NPC 引路，交互打开对应的归灯簿页', () => {
  const a = app();
  for (const action of ['writ', 'letters']) {
    const npc = a.g.points.find(v => v.action === action);
    assert.ok(npc);
    a.g.interact(npc);
    assert.equal(a.g.goal, npc);
    step(a.g, 2);
    assert.equal(a.panel, 'book');
    if (action === 'writ') {
      for (const challenge of a.writs) assert.ok(a.html.includes(challenge));
      assert.equal((a.html.match(/未完成/g) || []).length, 4);
    } else {
      assert.equal((a.html.match(/尚未找到/g) || []).length, 4);
      for (const line of a.scraps) assert.ok(!a.html.includes(line));
    }
    a.action('close');
  }
});

test('前四杀不可开匣，第五杀解锁，药品封顶、回复、掉落与记录持久化', () => {
  const a = app(), g = a.g, p = g.p;
  g.enter(1);
  const box = reachChest(g);
  slay(g, 4);
  assert.equal(g.run.kills, 4);
  const before = p.bag.length;
  g.interact();
  assert.equal(g.points[0], box);
  assert.equal(g.run.chest, false);
  assert.equal(p.bag.length, before);
  assert.equal(p.records.length, 0);
  slay(g, 1);
  p.pots = 19;
  g.hurt(60);
  const hp = g.h.hp, items = p.bag.length, loot = g.run.loot.length;
  const beforeChest=new Set(g.drops.list);
  g.interact();
  assert.equal(g.run.chest, true);
  assert.equal(g.points.length, 0);
  assert.equal(p.pots, 19);
  assert.equal(p.bag.length,items);
  assert.equal(g.run.loot.length,loot);
  assert.ok(g.h.hp > hp && g.h.hp <= g.s.hp);
  const prize=g.drops.list.filter(o=>!beforeChest.has(o));
  const pot=prize.find(o=>o.kind==='pot'),gear=prize.find(o=>o.kind==='item');
  assert.ok(pot&&gear);
  walkTo(g,pot);
  walkTo(g,gear);
  assert.equal(p.pots,20);
  assert.equal(p.bag.length, items + 1);
  assert.equal(g.run.loot.length, loot + 1);
  assert.equal(g.run.loot.at(-1), p.bag.at(-1));
  assert.ok(p.bag.at(-1).q >= 1);
  assert.deepEqual([...a.read(0).records], [1]);
  a.action('resume');
  assert.equal(a.g.z, 0);
  a.action('letters');
  assert.ok(a.html.includes(a.scraps[0]));
  assert.equal((a.html.match(/尚未找到/g) || []).length, 3);
  a.action('close');
  a.travel(1);
  slay(a.g, 5);
  const bag = a.g.p.bag.length;
  reachChest(a.g);
  const old=a.g.drops.list.filter(o=>o.kind==='item').length;
  a.g.interact();
  assert.equal(a.g.run.chest, true);
  assert.equal(a.g.p.bag.length, bag);
  assert.equal(a.g.drops.list.filter(o=>o.kind==='item').length,old);
  assert.deepEqual([...a.g.p.records], [1]);
});

// Exercise each success/failure threshold against an already-paid control with
// the same RNG path, so normal boss loot cannot masquerade as a bounty prize.
function finish(zone, cycle, succeeds, paid = false) {
  const a = app(), g = a.g, p = g.p;
  p.cycle = cycle;
  p.unlocked = 4;
  const id = cycle * 10 + zone;
  if (paid) p.writs.push(id);
  g.enter(zone);
  if (zone === 1) {
    g.use(4, g.h);
    assert.equal(g.run.potions, 0); // full health
    if (!succeeds) {
      g.hurt(20);
      g.use(4, g.h);
      g.use(4, g.h);
      assert.equal(g.run.potions, 1);
    }
  }
  if (zone === 2) {
    // Previously discovering a page must not satisfy this run's contract.
    p.records.push(id);
    slay(g, 5);
    if (succeeds) {
      reachChest(g);
      g.interact();
    }
    assert.equal(g.run.chest, succeeds);
  }
  if (zone === 4) {
    g.hurt(10); // pre-boss damage does not count
    assert.equal(g.run.bossHits, 0);
  }
  spawnBoss(g);
  if (zone === 3) g.run.time += succeeds ? 40 : 40.01;
  if (zone === 4) {
    const n = succeeds ? 3 : 4;
    for (let i = 0; i < n; ++i) {
      g.h.immune = 0;
      g.hurt(10);
      g.hurt(10); // same impact during invincibility does not count twice
    }
    assert.equal(g.run.bossHits, n);
  }
  const gold = p.gold, coins = g.run.coins, items = p.bag.length, drops = g.run.loot.length;
  const existing=g.drops.list.filter(o=>o.kind==='item').length;
  g.hit(g.boss, 100000);
  assert.ok(g.cleared);
  const awarded = succeeds && !paid;
  assert.equal(!!g.run.bounty, awarded);
  assert.deepEqual([...p.writs], paid || succeeds ? [id] : []);
  assert.deepEqual([...a.read(0).writs], [...p.writs]);
  assert.equal(p.gold,gold);
  assert.equal(p.bag.length,items);
  assert.equal(g.run.loot.length,drops);
  const gear=g.drops.list.filter(o=>o.kind==='item');
  assert.equal(gear.length-existing,awarded?3:2);
  if(awarded)assert.ok(gear.at(-1).value.q>=3);
  step(g, 1.2);
  assert.notEqual(a.panel,'clear');
  collectAndSettle(g);
  assert.equal(p.bag.length-items,gear.length);
  assert.equal(g.run.loot.length-drops,gear.length);
  assert.equal(g.run.coins - coins, p.gold - gold);
  assert.equal(a.html.includes('悬赏达成'), awarded);
  return p.gold - gold;
}

for (const [i, name] of ['不服药', '开本区灯匣', '首领现身后 40 秒内', '首领现身后受伤至多 3 次'].entries()) {
  const z = i + 1;
  test('悬赏' + z + ' · ' + name + '，两周目正反边界与重复结算', () => {
    for (const cycle of [0, 1]) {
      const prize = finish(z, cycle, true) - finish(z, cycle, true, true);
      assert.equal(prize, (70 + 30 * z) * (cycle + 1));
      finish(z, cycle, false);
    }
  });
}

test('首通错过悬赏后可再战补领，退出读档不重复发放，也不补发命印', () => {
  const a = app();
  a.travel(1);
  a.g.hurt(20);
  a.g.use(4, a.g.h);
  spawnBoss(a.g);
  a.g.hit(a.g.boss, 100000);
  step(a.g, 1.2);
  collectAndSettle(a.g);
  assert.deepEqual([...a.g.p.writs], []);
  a.action('seal:' + a.g.p.pending.offers[0]);
  for (let attempt = 0; attempt < 2; ++attempt) {
    a.travel(1);
    const g = a.g;
    assert.equal(g.run.potions, 0);
    spawnBoss(g);
    g.hit(g.boss, 100000);
    step(g, 1.2);
    collectAndSettle(g);
    assert.equal(!!g.run.bounty, attempt === 0);
    assert.equal(g.p.pending, null);
    assert.equal(g.run.loot.length, attempt === 0 ? 3 : 2);
    a.action('resume');
    assert.deepEqual([...a.g.p.writs], [1]);
    assert.equal(a.g.p.seals.reduce((sum, n) => sum + n), 1);
  }
});

test('本周目四区集齐残页，过关、读档、第三结局、下周目进度相互独立', () => {
  const a = app();
  for (let z = 1; z <= 4; ++z) {
    a.travel(z);
    const g = a.g;
    assert.equal(g.z, z);
    assert.equal(g.run.chest, false);
    assert.equal(g.run.potions + g.run.bossHits + g.run.bossTime, 0);
    assert.equal(a.completeLetters(g.p), false);
    slay(g, 5);
    reachChest(g);
    g.interact();
    assert.equal(a.completeLetters(g.p), z === 4);
    spawnBoss(g);
    g.hit(g.boss, 100000);
    step(g, 1.2);
    collectAndSettle(g);
    assert.equal(g.p.pending.z, z);
    a.action('seal:' + g.p.pending.offers[0]);
  }
  assert.equal(a.panel, 'ending');
  assert.deepEqual([...a.g.p.writs], [1, 2, 3, 4]);
  assert.deepEqual([...a.g.p.records], [1, 2, 3, 4]);
  a.action('resume');
  assert.equal(a.panel, 'ending');
  for (const [i, ending] of a.endings.entries()) {
    assert.ok(a.html.includes('data-act="end:' + i + '"'));
    assert.ok(a.html.includes(ending[0]));
  }
  a.action('end:2');
  assert.ok(a.html.includes(a.endings[2][2]));
  assert.equal(a.read(0).choice, false);
  assert.deepEqual([...a.read(0).ends], [2]);
  a.action('town');
  a.action('cycle');
  a.action('accept');
  assert.equal(a.g.p.cycle, 1);
  assert.equal(a.completeLetters(a.g.p), false);
  assert.equal(a.g.p.cleared, 0);
  assert.deepEqual([...a.g.p.ends], [2]);
  a.action('writ');
  assert.equal((a.html.match(/未完成/g) || []).length, 4);
  a.travel(1);
  slay(a.g, 5);
  reachChest(a.g);
  a.g.interact();
  spawnBoss(a.g);
  a.g.hit(a.g.boss, 100000);
  assert.deepEqual([...a.g.p.writs], [1, 2, 3, 4, 11]);
  assert.deepEqual([...a.g.p.records], [1, 2, 3, 4, 11]);
});

test('连续按 F 和到达目标回调只开一次灯匣', () => {
  const a=app();a.travel(1);
  const g=a.g,box=g.points[0];
  slay(g,5);g.h.x=box.x-158;g.h.y=box.y;
  g.interact();assert.equal(g.goal,box);
  g.h.x=box.x-128;const before=g.p.pots;const old=new Set(g.drops.list);
  g.interact();g.interact(box);step(g,.15);
  const pots=g.drops.list.filter(o=>!old.has(o)&&o.kind==='pot');
  assert.equal(pots.reduce((n,o)=>n+o.value,0),2);
  assert.equal(g.p.pots,before);assert.equal(g.goal,null);
  pots.forEach(o=>walkTo(g,o));
  assert.equal(g.p.pots,before+2);
});

test('在已通关的本周目补全灯匣，再战判官也能选择隐藏结局', () => {
  const a=app(),p=a.fresh(1);
  p.unlocked=p.cleared=4;p.ends=[1];p.records=[1,2,3];
  a.start(p);a.travel(4);slay(a.g,5);reachChest(a.g);a.g.interact();
  spawnBoss(a.g);a.g.hit(a.g.boss,100000);step(a.g,1.2);
  collectAndSettle(a.g);
  assert.ok(a.html.includes('data-act="revisit"'));a.action('revisit');
  assert.ok(a.html.includes('data-act="end:2"'));a.action('end:2');
  assert.deepEqual([...a.read(0).ends],[1,2]);assert.equal(a.g.p.pending,null);
});
test('缺残页、跨周目拼凑、重复旧残页都不能解锁第三结局，旧档兼容新增悬赏', () => {
  const a = app(), p = a.fresh(2);
  delete p.writs;
  p.cycle = 1;
  p.choice = true;
  p.records = [1, 2, 3, 4, 11, 12, 13, 13];
  a.start(p);
  assert.deepEqual([...a.g.p.writs], []);
  assert.equal(a.completeLetters(p), false);
  assert.ok(a.html.includes('data-act="end:0"') && a.html.includes('data-act="end:1"'));
  assert.ok(!a.html.includes('data-act="end:2"'));
});
