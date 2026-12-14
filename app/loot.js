// 物品保留原始词缀，面板、对比和战斗使用同一套强化与套装计算。
(() => {
  'use strict';
  const slots = ['武器', '衣甲', '头冠', '项链', '手镯', '戒指'];
  const quality = ['凡品', '良品', '珍品', '玄品', '天品'];
  const colors = ['#d8d6c9', '#7de2a5', '#79caff', '#dda2ff', '#ffbb62'];
  const weapons = [
    ['断芦剑', '松纹剑', '照胆剑', '问天剑', '辞尘剑'],
    ['铜枝杖', '青藤杖', '引霆杖', '紫微杖', '惊蛰杖'],
    ['招魂铃', '鹿骨铃', '伏灵铃', '镇魂铃', '怀音铃']
  ];
  const coats=[['藤编轻甲','雁翎铠','赤鳞铠','虎贲甲','金乌战甲'],['烟霞衣','流云法衣','碧霄袍','星霜袍','太虚云裳'],['青布道袍','五叶法袍','皓月衣','紫霄道袍','玄鸟羽衣']];
  const armor = [
    ['苇衣', '缀叶甲', '乌鳞甲', '明光甲', '百衲衣'],
    ['竹笠', '青玉冠', '兽面冠', '玄羽冠', '长生冠'],
    ['贝链', '沉香链', '琥珀链', '天珠链', '相思扣'],
    ['铜镯', '藤镯', '赤金镯', '星石镯', '并蒂镯'],
    ['骨戒', '碧玉戒', '火纹戒', '龙纹戒', '同心戒']
  ];
  const base = [
    {hp: 260, atk: 21, def: 10, crit: 8},
    {hp: 190, atk: 24, def: 4, crit: 10},
    {hp: 215, atk: 18, def: 6, crit: 7}
  ];
  const primary = [{atk: 5}, {hp: 38}, {hp: 23}, {atk: 2}, {atk: 1, hp: 12}, {atk: 2}];
  const grade = [1, 1.17, 1.36, 1.6, 1.91];
  const labels = {
    atk: '攻击', hp: '生命', def: '减伤', crit: '暴击', haste: '攻速',
    leech: '吸血', cdr: '冷却缩减', speed: '移速', skill: '技能伤害', boss: '首领增伤'
  };
  // 百分点仅在结算时转成小数。装备不重复抽取同一条词缀。
  const rolls = {
    crit:  [0, 3, 4, 5, 7],   haste: [0, 4, 5, 6, 8],
    def:   [0, 2, 3, 4, 5],   speed: [0, 3, 4, 5, 7],
    skill: [0, 5, 7, 9, 12],  boss:  [0, 7, 10, 13, 16],
    cdr:   [0, 3, 4, 5, 7],   leech: [0, 0, 1, 1.5, 2]
  };
  const caps = {def: 55, crit: 75, haste: 70, leech: 8, cdr: 45, speed: 40, skill: 100, boss: 100};
  const sets = [
    {name: '逐影', pair: {crit: 8}, four: {haste: 18}},
    {name: '诵名', pair: {skill: 15}, four: {cdr: 16}},
    {name: '借命', pair: {leech: 2}, four: {hp: 20}},
    {name: '渡厄', pair: {boss: 18}, four: {atk: 15}}
  ];
  const rarity = {
    normal: [35, 32, 24, 8, 1],
    elite:  [0, 20, 51, 25, 4],
    boss:   [0, 0, 0, 65, 35],
    shop:   [0, 25, 50, 22, 3]
  };
  const forge = [16, 34, 66, 112, 180];
  const pick = n => Math.floor(Math.random() * n);

  function start(job) {
    const weapon = {name: weapons[job][0], slot: 0, q: 0, level: 1, plus: 0, set: -1, affix: {}};
    return [weapon, null, null, null, null, null];
  }
  function roll(job, zone, cycle = 0, kind = 'normal') {
    let chance = pick(100);
    const q = rarity[kind].findIndex(weight => (chance -= weight) < 0);
    const slot = pick(6);
    const level = 12 * cycle + 3 * zone - (kind === 'boss' ? 0 : pick(kind === 'elite' ? 2 : 3));
    // 本地套装权重高，杂件保留跨区凑套的机会。
    const set = q < 2 ? -1 : pick(10) < 6 ? zone - 1 : pick(4);
    const names = slot === 0 ? weapons[job] : slot===1 ? coats[job] : armor[slot - 1];
    const name = (set >= 0 ? sets[set].name + '·' : '') + names[q === 4 ? 4 : zone - 1];
    const affix = {};
    const pool = Object.keys(rolls).filter(key => rolls[key][q]);
    for (let n = [0, 1, 1, 2, 2][q]; n > 0; --n) {
      const key = pool.splice(pick(pool.length), 1)[0];
      affix[key] = rolls[key][q];
    }
    return {name, slot, q, level, plus: 0, set, affix};
  }

  function scale(item) {
    return (1 + (item.level - 1) * 0.108) * grade[item.q];
  }
  function attributes(item) {
    const values = {...item.affix};
    const factor = scale(item);
    const main = primary[item.slot];
    for (const [key, amount] of Object.entries(main)) {
      // 低阶纯攻击饰品每次强化保底 +1，避免整数取整后花钱却不涨属性。
      const gain = Math.max(amount * factor * 0.1, main.hp ? 0 : 1);
      values[key] = Math.round(amount * factor + gain * item.plus);
    }
    return values;
  }
  function active(p) {
    const count = sets.map(() => 0);
    for (const item of p.gear) if (item && item.set >= 0) ++count[item.set];
    const list = [];
    sets.forEach((set, i) => {
      if (count[i] >= 2) list.push([set.name, 2, set.pair]);
      if (count[i] >= 4) list.push([set.name, 4, set.four]);
    });
    return list;
  }
  function stats(p) {
    const values = {haste: 0, leech: 0, cdr: 0, speed: 0, skill: 0, boss: 0, ...base[p.job]};
    values.hp = Math.round(values.hp * (1 + 0.055 * (p.level - 1)));
    values.atk = Math.round(values.atk * (1 + 0.058 * (p.level - 1)));
    for (const item of p.gear) {
      if (!item) continue;
      for (const [key, value] of Object.entries(attributes(item))) values[key] += value;
    }
    for (const [, , bonus] of active(p)) {
      for (const [key, amount] of Object.entries(bonus)) {
        if (key === 'hp' || key === 'atk') values[key] = Math.round(values[key] * (1 + amount / 100));
        else values[key] += amount;
      }
    }
    for (const key in caps) values[key] = Math.min(values[key], caps[key]) / 100;
    return values;
  }

  function bonusText(bonus) {
    const [key, amount] = Object.entries(bonus)[0];
    return labels[key] + '+' + amount + '%';
  }
  function lines(item) {
    if (!item) return [];
    const attrs = attributes(item);
    const out = [];
    for (const key in labels) {
      if (attrs[key]) out.push(labels[key] + ' +' + attrs[key] + (key in caps ? '%' : ''));
    }
    const set = sets[item.set];
    if (set) {
      out.push('2件' + bonusText(set.pair), '4件' + bonusText(set.four));
    }
    return out;
  }
  function effects(p) {
    return active(p).map(([name, count, bonus]) => name + ' ' + count + '件 · ' + bonusText(bonus));
  }
  function cost(item) {
    if (!item || item.plus >= forge.length) return 0;
    return Math.round(forge[item.plus] * (1 + 0.05 * (item.level - 1)) * (1 + 0.1 * item.q));
  }
  function price(item) {
    if (!item) return 0;
    let spent = 0;
    for (let plus = 0; plus < Math.min(item.plus, forge.length); ++plus) spent += cost({...item, plus});
    return Math.round((6 + (item.level - 1) * 0.55) * [1, 1.35, 2.1, 3.3, 5.4][item.q] + spent * 0.35);
  }
  function power(item) {
    if (!item) return 0;
    const values = attributes(item);
    const main = Object.entries(primary[item.slot]);
    const weight = main.reduce((sum, [key, amount]) => sum + values[key] / amount, 0) / main.length;
    return Math.round(weight * 24 + [0, 6, 12, 22, 29][item.q]);
  }
  function need(level) {
    return 62 + 16 * (level - 1);
  }
  window.Loot = Object.freeze({
    start, roll, stats, lines, effects, cost, price, power, need, slots, quality, colors
  });
})();
