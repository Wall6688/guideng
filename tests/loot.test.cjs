'use strict';
// Run with node tests/loot.test.cjs, no external dependencies.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../app/loot.js'), 'utf8');

function instance(seed = 99) {
  const rng = Object.create(Math);
  rng.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const window = {};
  vm.runInNewContext(source, {window, Math: rng});
  return window.Loot;
}
const create = (L, job) => ({job, level: 1, gear: L.start(job), xp: 0});

test('三职业捡起的装备保留等级、品质、词缀和强化值，踩取前后不自动换装',()=>{
  const env=vm.createContext({});
  env.window=env;
  for(const name of ['loot','data','skills','world','drops','game','night']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../app',name+'.js'),'utf8'),env,{filename:name+'.js'});
  }
  const {Game,fresh,Loot}=vm.runInContext('({Game,fresh,Loot})',env);
  for(const job of [0,1,2]) {
    const g=new Game(fresh(job),()=>{});
    const equipped=JSON.stringify(g.p.gear);
    const item=Loot.roll(job,3,0,'boss');
    item.plus=2;
    const expected=JSON.stringify(item);
    const drop=g.drops.put({x:g.h.x+160,y:g.h.y},'item',item);
    g.tick(1/60,{});
    assert.equal(g.p.bag.length,0);
    g.goal=g.drops.hit(drop);
    assert.equal(g.goal,drop);
    assert.equal(g.run.loot.length,0);
    for(let i=0;i<120 && g.goal;i++) g.tick(1/60,{});
    assert.equal(g.p.bag.length,1);
    assert.equal(g.run.loot[0],g.p.bag[0]);
    assert.equal(JSON.stringify(g.p.bag[0]),expected);
    assert.equal(JSON.stringify(g.p.gear),equipped);
    assert.equal(g.drops.list.length,0);
  }
});

test('三职业初装、空位、独立存档', () => {
  const L = instance();
  for (const job of [0, 1, 2]) {
    const p = create(L, job);
    assert.equal(p.gear.length, L.slots.length);
    assert.ok(p.gear.slice(1).every(it => it === null));
    const s = L.stats(p);
    assert.equal(s.hp, [260, 190, 215][job]);
    assert.equal(s.atk, [26, 29, 23][job]);
    assert.equal(s.crit, [0.08, 0.10, 0.07][job]);
    assert.equal(s.def, [0.10, 0.04, 0.06][job]);
    p.gear[0].plus++;
    assert.equal(create(L, job).gear[0].plus, 0);
    assert.equal(L.stats(p).atk, s.atk + 1);
  }
  assert.equal(L.power(null), 0);
  assert.equal(L.price(null), 0);
  assert.equal(L.lines(null).length, 0);
});

test('掉落分布、装备持久化、面板数值与强化成本', () => {
  const L = instance();
  const coverage = new Set();
  for (let i = 0; i < 8000; i++) {
    const job = i % 3;
    const zone = 1 + (i >> 2) % 4;
    const kind = ['boss', 'normal', 'elite', 'shop'][i % 4];
    const cycle = (i >> 5) % 3;
    const item = L.roll(job, zone, cycle, kind);
    assert.ok(item.name && L.slots[item.slot] && L.quality[item.q] && L.colors[item.q]);
    assert.ok(item.level <= cycle * 12 + zone * 3 && item.level > cycle * 12 + zone * 3 - 3);
    assert.equal(item.set >= 0, item.q >= 2);
    assert.equal(item.plus, 0);
    if (kind === 'boss') assert.ok(item.q >= 3);
    if (kind === 'shop' || kind === 'elite') assert.ok(item.q >= 1);
    assert.ok(L.lines(item).every(text => text.length <= 10));
    coverage.add(item.slot + '/' + item.q);
    const p = create(L, job);
    p.gear[item.slot] = item;
    assert.deepEqual(L.stats(p), L.stats(JSON.parse(JSON.stringify(p))));
    const resale = L.price(item);
    let spent = 0;
    for (; item.plus < 5;) {
      const before = L.stats(p);
      const power = L.power(item);
      const cost = L.cost(item);
      assert.ok(cost > 0);
      spent += cost;
      item.plus++;
      const after = L.stats(p);
      assert.ok(after.hp > before.hp || after.atk > before.atk);
      assert.ok(L.power(item) > power);
      assert.ok(L.price(item) - resale < spent);
    }
    assert.equal(L.cost(item), 0);
  }
  assert.equal(coverage.size, L.slots.length * L.quality.length);
});

test('套装按实际穿戴数激活，满四件时保留二件效果，卸装后消失', () => {
  const L = instance();
  const p = create(L, 0);
  for (let slot = 0; slot < p.gear.length; ++slot) {
    p.gear[slot] = {...L.start(0)[0], slot, set: slot < 4 ? 0 : 2};
    assert.equal(L.effects(p).length, Math.floor((slot + 1) / 2));
  }
  const stats = L.stats(p);
  assert.equal(stats.crit, 0.16);
  assert.equal(stats.haste, 0.18);
  assert.equal(stats.leech, 0.02);
  p.gear[2] = null;
  assert.equal(L.stats(p).haste, 0);
  assert.equal(L.effects(p).length, 2);
  for (const item of p.gear) {
    if (item) item.affix = {leech: 2};
  }
  assert.equal(L.stats(p).leech, 0.08);
});

test('未强化、每区 24 只普通怪和 1 名精英及首领的固定种子样本', () => {
  const L = instance();
  const runs = 300;
  const summary = [];
  for (let job = 0; job < 3; ++job) {
    const avg = [];
    for (let run = 0; run < runs; ++run) {
      const p = create(L, job);
      for (let area = 0; area < 8; ++area) {
        const zone = area % 4 + 1;
        const cycle = Math.floor(area / 4);
        const wear = kind => {
          const item = L.roll(job, zone, cycle, kind);
          if (L.power(item) > L.power(p.gear[item.slot])) p.gear[item.slot] = item;
        };
        for (let n = 0; n < 7; ++n) wear('normal');
        wear('elite');
        wear('boss');
        wear('elite');
        p.xp += Math.round(37 * (8 + zone * 2) * (1 + cycle * 0.65));
        while (p.xp >= L.need(p.level)) p.xp -= L.need(p.level++);
        const s = L.stats(p);
        const row = avg[area] ??= {job, area: area + 1, lvl: p.level, atk: 0, hp: 0};
        row.atk += s.atk;
        row.hp += s.hp;
      }
    }
    for (const row of avg) {
      row.atk = Math.round(row.atk / runs);
      row.hp = Math.round(row.hp / runs);
      summary.push(row);
    }
    assert.ok(avg[3].atk >= 55 && avg[3].atk <= 90);
    assert.ok(avg[3].hp >= 480 && avg[3].hp <= 790);
    assert.ok(avg[7].atk > avg[3].atk && avg[7].hp > avg[3].hp);
  }
  if (process.argv.includes('--balance')) console.table(summary);
});
