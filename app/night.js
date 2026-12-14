'use strict';

// All marks, hazards and temporary powers live on this instance. Only the hero
// and the highest *finished* floor survive a return to town or a closed window.
class Night extends Game {
  static unlocked(p) {
    return !!(p.ends?.length || p.cycle > 0);
  }

  static omens = [
    ['red', '赤月', '敌方伤害提高 20%，你的技能伤害提高 25%。'],
    ['fog', '雾锁', '移速降低 18%，暴击率提高 15%。'],
    ['wind', '追魂', '群鬼移速提高 35%，你的攻速提高 25%。'],
    ['stone', '石心', '敌方气血提高 25%，你额外减伤 8%。'],
    ['storm', '天殛', '每 4 秒落下一道劫雷，留意脚下红圈。'],
    ['wax', '残烛', '治疗效果减半，攻击提高 25%。'],
    ['twins', '重影', '精英死后分裂成两只疾行的残影。']
  ];

  // [display name, description per rank, optional maximum]
  static powers = {
    ember: ['余烬', '击杀引爆周围敌人，造成 135% 技能伤害。', 4],
    thunder: ['雷鼓', '每 5 次非技能命中落雷，造成 230% 范围伤害。', 4],
    dash: ['踏火', '闪避时原地爆燃，造成 240% 伤害，闪避冷却减 0.25 秒。', 4],
    bell: ['护心铃', '每阵首次受伤后气血不足 35% 时，回复 25% 气血。', 3],
    edge: ['破晓', '攻击提高 15%。'],
    armor: ['金身', '气血上限提高 20%，额外减伤 2%。'],
    moon: ['逐月', '攻速提高 18%，移速提高 6%。', 5],
    spell: ['照影', '技能伤害提高 22%，技能冷却缩减 5%。'],
    judge: ['点名', '对精英与首领造成的伤害提高 32%。', 5],
    frost: ['霜降', '命中满血敌人时伤害提高 80%，定身非首领 1 秒。', 4]
  };

  enter(zone) {
    if (zone && !Night.unlocked(this.p)) {
      this.info('完成一次结局后开启百鬼长夜');
      return false;
    }
    this.night = !!zone;
    this.floor = this.waves = 0;
    this.curse = null;
    this.boons = [];
    this.choices = [];
    this.ranks = {};
    if (this.night) this.nextFloor();
    else {
      this.stats();
      super.enter(0);
    }
    return true;
  }

  nextFloor() {
    this.floor++;
    this.waves = this.floor % 5 === 0 ? 3 : 2;
    const pool = Night.omens.filter(([id]) => id !== this.curse?.id);
    const [id,name,desc] = pool[Math.floor(Math.random() * pool.length)];
    this.curse = {id,name,desc};
    this.strikes = 0;
    this.choices = [];
    this.stats();
    // Map changes every floor. Advancing five floors rotates the boss as well.
    super.enter(1 + (this.floor - 1) % 4);
    this.info(name + ' · ' + desc, '#ffc990');
  }

  stats() {
    // Game.stats clamps current HP to the base cap. Retain HP from this run's
    // bonus pool when changing equipment without granting free healing.
    const hp = this.h?.hp;
    const s = super.stats();
    if (!this.night) return s;
    const r = this.ranks;
    const c = this.curse.id;
    s.atk = Math.round(s.atk * (1 + (r.edge || 0) * .15 + (c === 'wax' ? .25 : 0)));
    s.hp = Math.round(s.hp * (1 + (r.armor || 0) * .20));
    s.def = Math.min(.70, s.def + (r.armor || 0) * .02 + (c === 'stone' ? .08 : 0));
    s.crit = Math.min(.95, s.crit + (c === 'fog' ? .15 : 0));
    s.haste += (r.moon || 0) * .18 + (c === 'wind' ? .25 : 0);
    s.speed += (r.moon || 0) * .06 - (c === 'fog' ? .18 : 0);
    s.skill += (r.spell || 0) * .22 + (c === 'red' ? .25 : 0);
    s.cdr = Math.min(.65, s.cdr + (r.spell || 0) * .05);
    if (this.h) this.h.hp = Math.min(hp, s.hp);
    return s;
  }

  spawn() {
    this.wave++;
    this.points = []; // Story chests and their permanent records stay in story mode.
    this.goal = this.target = null;
    this.auto = false;
    this.bellReady = true;
    this.nextStorm = 4;
    if (this.wave === 3) {
      this.boss = this.enemy(this.h.x + (this.h.x < MW/2 ? 1 : -1)*545, cap(this.h.y-70,1110,MH-1000), 0, 'boss');
      this.play('boss');
      this.emit('scene', 'boss');
      this.emit('banner', this.map.boss);
      return;
    }
    const groups = this.wave === 1
      ? [[3970,2163], [5200,1480], [6070,2830]]
      : [[2040,2880], [3120,1460], [4230,2915]];
    const size = 7 + Math.min(4, Math.floor(this.floor / 4));
    const elite = Math.floor(rand(0, 3));
    for (let i = 0; i < size; i++) {
      const [x,y] = groups[i % 3];
      let pos = bound(at({x,y}, i * 1.93, rand(38,120)));
      if (dist(pos, this.h) < 300) {
        pos = bound(at(this.h, dir(this.h,{x:MW/2,y:MH/2}), 355));
      }
      const strong = i === elite || (this.floor >= 8 && i === elite + 4);
      this.enemy(pos.x, pos.y, (i + this.wave + this.floor) % 2, strong ? 'elite' : 'normal');
    }
    if (this.wave > 1) this.emit('banner', '长夜第 ' + this.floor + ' 层 · 群鬼合围');
  }

  enemy(x,y,i,kind) {
    const m = super.enemy(x,y,i,kind);
    const depth = this.floor - 1, cycle = this.p.cycle, curse = this.curse.id;
    // Scale by floor, independent of the backdrop. Revisiting map 1 never
    // resets the challenge to the first chapter's difficulty.
    const vitality = (415 + 280 * cycle) * (1 + .13 * depth + .021 * depth * depth);
    const force = (42 + 24 * cycle) * (1 + .085 * depth + .004 * depth * depth);
    m.hp = m.max = Math.round(vitality * (m.b ? 18 : m.e ? 3.5 : m.ranged ? .83 : 1)
      * (curse === 'stone' ? 1.25 : 1));
    m.atk = force * (m.b ? 2.55 : m.e ? 1.55 : 1) * (curse === 'red' ? 1.2 : 1);
    m.speed *= (1 + Math.min(.38, depth * .016)) * (curse === 'wind' ? 1.35 : 1);
    m.active = true;
    return m;
  }

  kill(m) {
    if (this.cleared || this.dead) return;
    // Keep boss reward tables, but never submit a story boss completion.
    super.kill(m.b ? {...m, b:false} : m);
    if (m.e && this.curse.id === 'twins') {
      for (const side of [-1,1]) {
        const pos = bound({x:m.x + side * 70, y:m.y});
        const copy = this.enemy(pos.x, pos.y, 0, 'normal');
        copy.name = '残影';
        copy.hp = copy.max = Math.ceil(copy.max * .45);
        copy.ht = 75;
        copy.speed *= 1.6;
      }
    }
    if (this.wave === this.waves && !this.mobs.some(a => a.hp > 0)) {
      this.finishFloor(m);
    } else if (this.ranks.ember) {
      this.after(.09, () => {
        this.fx('boom', m, .44, '#ff9051', {size:190});
        this.aoe(m, 190, 1.35 * this.ranks.ember);
      });
    }
  }

  finishFloor(m) {
    this.cleared = true;
    this.auto = false;
    this.goal = this.target = this.boss = null;
    this.shots = [];
    this.alerts = [];
    this.timers = [];
    this.mobs.length = 0;
    const p = this.p;
    p.best = Math.max(p.best || 0, this.floor);
    if (this.floor % 5 === 0) {
      // A guaranteed high-level relic at each five-floor milestone.
      const relic = Loot.roll(p.job, this.z, p.cycle + Math.ceil(this.floor / 10), 'boss');
      this.drops.put(m,'item',relic);
      this.drops.put(m,'pot',2);
      this.shake(10);
    }
    this.play('win');
    this.save();
    {
      const pool = Object.keys(Night.powers).filter(id =>
        !Night.powers[id][2] || (this.ranks[id] || 0) < Night.powers[id][2]);
      this.choices = Array.from({length:3}, () => {
        const id = pool.splice(Math.floor(rand(0, pool.length)), 1)[0];
        const [name,desc] = Night.powers[id];
        return {id,name,desc,level:(this.ranks[id] || 0) + 1};
      });
      this.emit('banner', '长夜已破 · 走到战利品上拾取');
    }
  }

  pick(i) {
    if (!this.night || !this.cleared || this.dead || !Number.isInteger(i) || !this.choices[i]) return false;
    const power = this.choices[i];
    this.ranks[power.id] = power.level;
    this.boons = this.boons.filter(b => b.id !== power.id);
    this.boons.push(power);
    this.play('level');
    this.nextFloor();
    return true;
  }

  cooldown(i) {
    return super.cooldown(i) - (i === 3 ? (this.ranks.dash || 0) * .25 : 0);
  }

  use(i,aim,vec) {
    const ready = this.h.cd[i] <= 0;
    super.use(i,aim,vec);
    if (i === 3 && ready && this.h.cd[i] > 0 && this.ranks.dash) {
      this.fx('boom', this.h, .45, '#ff912e', {size:235});
      this.aoe(this.h, 235, 2.4 * this.ranks.dash);
    }
  }

  hit(m,power,skill=false,stun=0) {
    if (!m || m.hp <= 0 || this.dead || this.cleared) return;
    const r = this.ranks;
    if (r.frost && m.hp === m.max) {
      power *= 1 + .8 * r.frost;
      stun = Math.max(stun, 1);
      this.fx('frost', m, .36, '#a0dfff', {size:95});
    }
    if ((m.e || m.b) && r.judge) power *= 1 + .32 * r.judge;
    super.hit(m, power, skill, stun);
    if (!this.cleared && !skill && r.thunder && ++this.strikes % 5 === 0) {
      this.fx('light', m, .35, '#b2dcff', {size:185});
      this.aoe(m, 185, 2.3 * r.thunder);
    }
  }

  heal(n) {
    super.heal(n * (this.curse?.id === 'wax' ? .5 : 1));
  }

  hurt(n) {
    const old = this.h.hp;
    super.hurt(n);
    if (!this.dead && this.bellReady && this.ranks.bell && this.h.hp < old && this.h.hp < this.s.hp * .35) {
      this.bellReady = false;
      this.fx('lotus', this.h, .7, '#6affd7', {size:150});
      this.heal(this.s.hp * .25 * this.ranks.bell);
    }
  }

  tick(dt,input) {
    super.tick(dt,input);
    if (!this.night || this.dead || this.cleared || this.curse.id !== 'storm') return;
    if (this.mobs.length && (this.nextStorm -= dt) <= 0) {
      this.nextStorm = 4;
      const force = this.mobs[0].atk / (this.mobs[0].b ? 2.55 : this.mobs[0].e ? 1.55 : 1);
      this.warn({hp:1, atk:force}, this.h, 144, 1.05, 1.85);
    }
  }
}
