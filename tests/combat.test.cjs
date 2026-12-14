'use strict';
// Run from Guideng with node tests/combat.test.cjs or add --balance for a seed sweep.
// Only the DOM-side decisions (equipment, seals and destination) are simulated.
// All movement, hostility, damage, rewards, timers and deaths use the shipped Game.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const scripts = ['loot','data','skills','world','drops','game','night'].map(name => new vm.Script(
  fs.readFileSync(path.join(__dirname, '..', 'app', name+'.js'), 'utf8'), {filename:name+'.js'}
));
const dt = 1 / 30;
const idle = {attack: false, vec: null};
const attack = {attack: true, vec: null};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function runtime(job, seed = 721) {
  const random = Object.create(Math);
  random.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ctx = vm.createContext({Math: random});
  ctx.window = ctx;
  for (const script of scripts) script.runInContext(ctx);
  const {Game, fresh, Loot, jobs} = vm.runInContext('({Game, fresh, Loot, jobs})', ctx);
  const totals = Object.create(null);
  function observe(type, value) {
    const key = type === 'sound' ? 'sfx.' + value : type;
    totals[key] = (totals[key] || 0) + 1;
  }
  return {g: new Game(fresh(job), observe), Game, observe, totals, Loot, title: jobs[job].name};
}

function equip({g, Loot}) {
  const p = g.p;
  let changed = 0;
  for (const item of p.bag.slice()) {
    const old = p.gear[item.slot];
    if (Loot.power(item) <= Loot.power(old)) continue;
    p.gear[item.slot] = item;
    p.bag.splice(p.bag.indexOf(item), 1);
    if (old) p.bag.push(old);
    ++changed;
  }
  if (changed) g.stats();
  return changed;
}

function claimSeal(g) {
  const p = g.p;
  const {offers, z} = p.pending;
  assert.equal(z, g.z);
  assert.equal(new Set(offers).size, 3);
  const pick = [0, 5, 2, 3, 4, 1].find(i => offers.includes(i));
  assert.ok(pick !== undefined);
  p.seals[pick]++;
  p.pending = null;
  g.stats();
}

// A movement goal is the only pickup input. Crossing a second pile on the way
// behaves just like a normal player walking through it.
function nextDrop(g) {
  const canTake = o => o.kind === 'gold' || (o.kind === 'item' ? g.p.bag.length < 48 : g.p.pots < 20);
  const rank = o => o.kind === 'item' ? o.value.q+1 : 0;
  return g.drops.list.filter(canTake).sort((a,b) =>
    rank(b)-rank(a) || distance(g.h,a)-distance(g.h,b))[0];
}

function sweep(g) {
  for (let o=nextDrop(g); o; o=nextDrop(g)) {
    g.goal = o;
    const previous = o.value;
    for (let i=0; i<45/dt && g.goal===o; i++) g.tick(dt,idle);
    assert.ok(!g.drops.list.includes(o) || (o.kind==='pot'&&o.value<previous&&g.p.pots===20),
      'Could not walk to '+o.kind+' after clearing');
  }
}

// One active decision every 200 ms, while holding the basic attack.
// Dash across an imminent warning instead of reading the enemy's internal cooldown.
function decide(g, dodge) {
  const h = g.h, m = g.near();
  if (h.hp <= .56 * g.s.hp && !h.cd[4] && g.p.pots) {
    g.use(4, h);
    return;
  }
  if (!m || h.dash > 0) return;
  if (dodge && h.cd[3] === 0) {
    const danger = g.alerts.find(w => {
      const d = distance(h, w);
      return w.left <= .32 && d < w.r && d >= w.inner;
    });
    if (danger) {
      const away = Math.atan2(h.y - m.y, h.x - m.x);
      g.use(3, m, danger.inner ? away + Math.PI : away);
      return;
    }
  }
  const d = distance(m, h);
  if (d > 585) return;
  if (!h.cd[2]) g.use(2, m);
  else if (!h.cd[1] && (g.p.job !== 0 || d < 242)) g.use(1, m);
}

function fight(rt, area, {dodge = true} = {}) {
  const {g, totals} = rt;
  const p = g.p;
  assert.ok(area <= p.unlocked);
  // Make the same inventory decision as a player selecting 批量出售
  // before a new expedition. Full packs must leave items on the ground.
  if (p.bag.length >= 30) {
    const trash=p.bag.filter(a=>a.q<2&&!a.locked&&!a.plus);
    p.gold+=trash.reduce((sum,item)=>sum+rt.Loot.price(item),0);
    p.bag=p.bag.filter(item=>!trash.includes(item));
  }
  const previous = {...totals};
  const count = key => (totals[key] || 0) - (previous[key] || 0);
  g.enter(area);
  const waves = new Set();
  let bossStart = null, swaps = 0, frame = 0, previousKills = 0;
  while (!g.cleared && !g.dead && g.run.time < 240) {
    waves.add(g.wave);
    if (g.boss && bossStart === null) bossStart = g.run.time;
    if (!g.near()) {
      if (previousKills !== g.run.kills) {
        swaps += equip(rt);
        const chest = g.points.find(a => a.action==='chest');
        if (chest && g.run.kills >= 5) g.interact(chest);
      }
      if (!g.goal) g.goal = nextDrop(g) || null;
      if (frame%6===0) swaps += equip(rt);
    }
    previousKills = g.run.kills;
    if (frame++ % 6 === 0) decide(g, dodge);
    g.tick(dt, attack);
    assert.ok(g.h.hp >= 0 && g.h.hp <= g.s.hp);
    assert.ok(Number.isFinite(g.h.x + g.h.y));
  }
  const result = {
    job: rt.title, cycle: p.cycle + 1, area, wave: g.wave, won: g.cleared,
    seconds: Math.round(g.run.time), boss: bossStart === null ? 0 : Math.round(g.run.time - bossStart),
    patterns: g.boss?.pattern || 0,
    potions: count('sfx.potion'), dodges: count('sfx.dash'), hurts: count('sfx.hurt'),
    level: p.level, atk: g.s.atk, hp: g.s.hp, kills: g.run.kills
  };
  assert.ok(g.dead || g.cleared, 'stage did not terminate ' + JSON.stringify(result));
  if (g.cleared) {
    assert.deepEqual([...waves], [1, 2, 3, 4]);
    assert.equal(g.run.kills, 25);
    assert.equal(g.mobs.length + g.shots.length + g.alerts.length, 0);
    assert.equal(count('sfx.boss'), 1);
    assert.equal(count('sfx.win'), 1);
    assert.ok(g.drops.list.some(o => o.kind==='item' && o.value.q>=3));
    assert.ok(p.book.includes(area));
    const time = g.run.time;
    for (let i = 0; i < 45; ++i) g.tick(dt, idle);
    assert.equal(count('clear'), 0);
    sweep(g);
    assert.ok(g.run.loot.some(item => item.q >= 3));
    g.settle();
    assert.equal(count('clear'), 1);
    assert.equal(g.run.time, time);
    assert.ok(g.run.coins > 0 && g.run.xp > 0);
  } else {
    assert.equal(count('dead'), 1);
    assert.equal(count('clear'), 0);
  }
  result.swaps = swaps + equip(rt);
  return result;
}

function campaign(job, seed, options = {}) {
  const rt = runtime(job, seed);
  const {g} = rt, p = g.p, rows = [];
  for (let z = 1; z <= 4; ++z) {
    const row = fight(rt, z, options);
    rows.push(row);
    if (!row.won) break;
    assert.equal(p.cleared, z);
    assert.equal(p.unlocked, Math.min(z + 1, 4));
    assert.equal(p.bosses, z);
    assert.equal(p.kills, z * 25);
    claimSeal(g);
    g.enter(0);
  }
  return {rt, rows};
}

for (let job = 0; job < 3; ++job) {
  test(['斩夜人', '引雷师', '役灵使'][job] + '从新档打通四章，可序列化角色进度', () => {
    const {rt, rows} = campaign(job, 721);
    const {g, totals, Game, observe} = rt;
    assert.ok(rows.length === 4 && rows.every(r => r.won), JSON.stringify(rows));
    assert.ok(rows.some(r => r.swaps > 0));
    assert.ok(totals['sfx.' + (job === 0 ? 'slash' : 'shot')] > 0);
    assert.ok(totals['sfx.cast'] > 0 && totals['sfx.burst'] > 0);
    if (job === 2) assert.ok(totals['sfx.summon'] > 0);
    assert.ok(totals['sfx.level'] > 0 && totals.save > 0);
    assert.equal(g.p.seals.reduce((a, b) => a + b), 4);
    assert.deepEqual([...g.p.book], [1, 2, 3, 4]);
    const loaded = new Game(JSON.parse(JSON.stringify(g.p)), observe);
    assert.deepEqual(loaded.s, g.s);
    assert.equal(loaded.p.bosses, 4);
    assert.equal(loaded.p.kills, 100);
    if (process.argv.includes('--balance')) console.table(rows);
  });
}

test('站立不反击会阵亡一次，死亡冻结战斗，回镇恢复', () => {
  const {g, totals} = runtime(0);
  g.enter(1);
  for (let i = 0; i < 90 / dt && !g.dead; ++i) g.tick(dt, idle);
  assert.ok(g.dead);
  assert.equal(g.h.hp, 0);
  assert.equal(g.p.deaths, 1);
  const t = g.run.time;
  g.use(4, g.h);
  for (let i = 0; i < 90; ++i) g.tick(dt, attack);
  assert.equal(g.run.time, t);
  assert.equal(g.h.hp, 0);
  assert.equal(totals.dead, 1);
  g.enter(0);
  assert.equal(g.dead, false);
  assert.equal(g.h.hp, g.s.hp);
  assert.equal(g.mobs.length + g.timers.length + g.alerts.length + g.shots.length, 0);
});

test('闪避位移与无敌窗口，药品满血禁用和冷却', () => {
  const {g, totals} = runtime(1);
  g.enter(1);
  const h = g.h, x = h.x, hp = h.hp, pots = g.p.pots;
  g.use(4, h);
  assert.equal(g.p.pots, pots);
  g.use(3, h, 0);
  g.use(3, h, Math.PI);
  assert.equal(totals['sfx.dash'], 1);
  for (let i = 0; i < 7; ++i) g.tick(dt, idle);
  assert.ok(h.x > x + 175 && h.x < x + 230);
  g.hurt(50);
  assert.equal(h.hp, hp);
  for (let i = 0; i < 7; ++i) g.tick(dt, idle);
  g.hurt(120);
  assert.ok(h.hp < hp);
  const injured = h.hp;
  g.use(4, h);
  g.use(4, h);
  assert.equal(g.p.pots, pots - 1);
  assert.equal(h.hp, Math.min(hp, injured + Math.round(hp * .45)));
  assert.equal(totals['sfx.potion'], 1);
});

test('同一种子下，休闲难度降低承伤，不改变怪物生命与角色攻击', () => {
  const normal = runtime(1).g, easy = runtime(1).g;
  easy.p.difficulty = 0;
  for (const g of [normal, easy]) {
    g.enter(1);
    g.hurt(100);
  }
  assert.equal(easy.mobs[0].hp, normal.mobs[0].hp);
  assert.equal(easy.s.atk, normal.s.atk);
  const ratio = (easy.s.hp - easy.h.hp) / (normal.s.hp - normal.h.hp);
  assert.ok(ratio > 0 && ratio < 1);
});

test('印记达到描述的上限后不再进入三选一', () => {
  const {g} = runtime(2);
  g.p.seals[3] = 4;
  g.p.seals[4] = 5;
  for (let n = 0; n < 30; ++n) {
    const offers = g.offers();
    assert.equal(new Set(offers).size, 3);
    assert.ok(offers.every(i => [0, 1, 2, 5].includes(i)));
  }
});

test('已通关章节可重打，首通印记和灯匣记录不重复', () => {
  const rt = runtime(0), {g} = rt;
  assert.ok(fight(rt, 1).won);
  claimSeal(g);
  g.enter(0);
  assert.ok(fight(rt, 1).won);
  assert.equal(g.p.pending, null);
  assert.equal(g.p.bosses, 2);
  assert.deepEqual([...g.p.book], [1]);
  assert.deepEqual([...g.p.records], [1]);
  assert.equal(g.p.seals.reduce((a, b) => a + b), 1);
});

test('二周目档案应用新的敌人强度与掉落等级', () => {
  const {rt} = campaign(1, 721);
  const {g} = rt, p = g.p;
  assert.equal(p.bosses, 4);
  // The ending and reset button live outside Game. Supply the resulting cycle state.
  g.enter(1);
  const before = g.mobs[0];
  p.cycle++;
  p.unlocked = 1;
  p.cleared = 0;
  p.pending = null;
  p.stock = [];
  g.enter(0);
  assert.ok(p.stock.every(item => item.level > 12));
  g.enter(1);
  assert.ok(g.mobs[0].max > before.max && g.mobs[0].atk > before.atk);
  assert.ok(fight(rt, 1).won);
  assert.equal(p.pending.z, 1);
  assert.ok(g.run.loot.every(item => item.level > 12));
  assert.equal(p.kills, 125);
});

if (process.argv.includes('--balance')) {
  test('固定种子平衡抽样', () => {
    const summary = [];
    for (const dodge of [true, false]) {
      for (let job = 0; job < 3; ++job) {
        const runs = Array.from({length: 10}, (_, i) => campaign(job, 700 + i, {dodge}).rows);
        for (let z = 1; z <= 4; ++z) {
          const all = runs.map(rows => rows[z - 1]).filter(Boolean);
          if (!all.length) continue;
          const wins = all.filter(row => row.won);
          const avg = key => wins.length ? +(wins.reduce((n, row) => n + row[key], 0) / wins.length).toFixed(1) : null;
          summary.push({dodge, job: all[0].job, area: z, entered: all.length, won: wins.length,
            seconds: avg('seconds'), boss: avg('boss'), patterns: avg('patterns'),
            potions: avg('potions'), hurts: avg('hurts')});
        }
      }
    }
    console.table(summary);
  });
}
