'use strict';

// World-space ground loot. Pointer input can set a movement goal, never grant an item.
class Drops {
  static radius = 21;
  static sequence = 0;

  constructor(game) {
    this.g = game;
    this.list = [];
    this.field = globalThis.crypto?.randomUUID?.() || Date.now() + '-' + (++Drops.sequence);
    this.serial = 0;
  }

  // Keep the landing circles separate, including against the walkable edges.
  // A drop never appears under a stationary hero after a melee hit.
  landing(origin) {
    const h = this.g.h;
    const exits = this.g.points?.filter(p=>p.to!=null) || [];
    const start = this.serial * 2.39996323;
    let fallback, best = -1;
    for (let i = 0; i < Math.min(512,256 + this.list.length * 5); i++) {
      const a = start + i * 2.39996323;
      const r = 44 * Math.sqrt(1 + i * .52);
      const pt = bound({x:origin.x + r*Math.cos(a), y:origin.y + r*Math.sin(a)});
      if (Math.hypot(pt.x-h.x,pt.y-h.y) < 44) continue;
      if (Math.abs(pt.x-h.x) < 44 && pt.y<h.y && pt.y>h.y-h.ht-8) continue;
      if (exits.some(e=>Math.hypot(pt.x-e.x,pt.y-e.y)<85)) continue;
      let gap = 64*64;
      for (const o of this.list) {
        const dx=pt.x-o.x, dy=pt.y-o.y, squared=dx*dx+dy*dy;
        if (squared<gap) gap=squared;
        if (gap<=best) break;
      }
      if (gap===64*64) return pt;
      if (gap>best) {fallback=pt;best=gap}
    }
    // Relax spacing between icons in a very crowded area, never the distance
    // from the player or an exit. This matters for long, stationary hunts.
    return fallback;
  }

  put(origin, kind, value) {
    if (!['item','pot','gold'].includes(kind)) throw new RangeError('Unknown drop kind');
    if (kind !== 'item' && !(Number.isSafeInteger(value) && value > 0)) return null;
    const point = this.landing(origin);
    const o = {
      ...point, id:this.field + '/' + (++this.serial), kind, value,
      age:0, phase:this.serial*2.39996323, label:null, blocked:false
    };
    this.list.push(o);
    return o;
  }

  // Resolve the id in this field before checking range. The source of truth
  // for position, quantity and reward is the world object, never the click.
  claim(id) {
    const g = this.g, h = g.h, p = g.p;
    if (g.dead || h.hp <= 0 || (g.drops && g.drops !== this)) return false;
    const index = this.list.findIndex(o => o.id === id);
    if (index < 0) return false;
    const o = this.list[index];
    if (!(Math.hypot(o.x-h.x, o.y-h.y) <= Drops.radius)) return false;
    const item = o.kind === 'item', potion = o.kind === 'pot';
    if ((item && p.bag.length >= 48) || (potion && p.pots >= 20)) {
      if (!o.blocked) {
        o.blocked = true;
        g.info(item ? '行囊已满 · 按 B 整理后再拾取' : '还阳散已满 · 药品保留在地上', '#ffcc8b');
      }
      return false;
    }

    // Reserve before emitting any sound or log event so a second request
    // cannot pay the same id twice. A partial stack keeps its remaining units.
    this.list.splice(index,1);
    if (item) {
      if (g.add(o.value) === false) {
        this.list.splice(index,0,o);
        return false;
      }
      g.run.loot.push(o.value);
    } else if (potion) {
      const taken = Math.min(20-p.pots, o.value);
      p.pots += taken;
      if (taken < o.value) {
        o.value -= taken;
        o.blocked = true;
        this.list.splice(index,0,o);
      }
      g.info('拾取  还阳散 × ' + taken, '#ffa98b');
      g.play('pickup');
    } else {
      p.gold += o.value;
      g.run.coins += o.value;
      g.info('铜钱 +' + o.value, '#f8d38a');
      g.play('pickup');
    }
    if (g.goal === o) g.goal = null;
    g.fx?.('sparks',o,.33,this.color(o),{size:44});
    g.save();
    return true;
  }

  tick(dt) {
    const h = this.g.h;
    for (let i=this.list.length-1; i>=0; i--) {
      const o = this.list[i];
      o.age += dt;
      if (Math.hypot(o.x-h.x, o.y-h.y) <= Drops.radius) this.claim(o.id);
      else o.blocked = false;
    }
  }

  size(o) { return o.kind === 'item' ? 34 : o.kind === 'gold' ? 23 : 27; }
  color(o) {
    return o.kind === 'item' ? Loot.colors[o.value.q] : o.kind === 'gold' ? '#ffcf66' : '#ff9475';
  }
  center(o) {
    const f = Math.min(1,o.age/.38);
    return o.y - 8 - Math.sin(f*Math.PI)*26*(1-.42*f) - Math.sin(o.age*2+o.phase)*1.5;
  }
  name(o) {
    if (o.kind==='gold') return '铜钱 ' + o.value;
    if (o.kind==='pot') return '还阳散 ×' + o.value;
    return Loot.quality[o.value.q][0] + '·' + o.value.name;
  }

  hit(pt) {
    for (const o of this.list) {
      if (Math.hypot(pt.x-o.x, pt.y-o.y)<=Drops.radius ||
          Math.hypot(pt.x-o.x, pt.y-this.center(o))<=this.size(o)/2+4) return o;
    }
    if (this.g.showLabels!==false) {
      for (const o of this.list) {
        const b=o.label;
        if (b && Math.abs(pt.x-b.x)<=b.w/2 && Math.abs(pt.y-b.y)<=b.h/2) return o;
      }
    }
    return null;
  }

  drawIcon(ctx,o,selected) {
    const color=this.color(o), y=this.center(o), gear=o.kind==='item';
    const size=this.size(o), rare=gear && o.value.q>=2;
    const icon=gear ? (o.value.slot ? o.value.slot+17 : 15+this.g.p.job) : o.kind==='gold' ? 9 : 4;
    const pulse=.5+.5*Math.sin(o.age*3+o.phase);
    ctx.save();
    ctx.translate(o.x,o.y);
    ctx.beginPath();
    ctx.ellipse(0,2,size*.73,size*.27,0,0,Math.PI*2);
    ctx.fillStyle='#04090dba';ctx.fill();
    ctx.strokeStyle=selected?'#fff8ce':color+'a0';ctx.lineWidth=selected?2:1;ctx.stroke();
    if (gear || selected) {
      const top=-(rare ? 70+o.value.q*12 : 50)-pulse*8;
      const beam=ctx.createLinearGradient(0,0,0,top);
      beam.addColorStop(0,color+'a0');beam.addColorStop(1,color+'00');
      ctx.fillStyle=beam;
      ctx.fillRect(-2,top,4,-top);
      ctx.globalAlpha=.37;
      ctx.fillRect(-9,top,18,-top);
      ctx.globalAlpha=1;
      if (rare || selected) {
        for (let j=0;j<5;j++) {
          const f=(o.age*.59+j*.27)%1;
          ctx.globalAlpha=Math.sin(f*Math.PI);
          ctx.fillStyle=color;
          ctx.fillRect(19*Math.cos(o.phase+j*5+f*1.9),top*f,2.4,4);
        }
        ctx.globalAlpha=1;
      }
    }
    ctx.translate(0,y-o.y);
    if (rare || selected) {
      const halo=ctx.createRadialGradient(0,0,6,0,0,33);
      halo.addColorStop(0,color+'c0');halo.addColorStop(1,color+'00');
      ctx.fillStyle=halo;ctx.fillRect(-33,-33,66,66);
    }
    ctx.beginPath();
    ctx.arc(0,0,size/2,0,Math.PI*2);
    ctx.save();ctx.clip();iconDraw(icon,-size/2,-size/2,size);ctx.restore();
    ctx.strokeStyle=selected?'#fff7ce':color;ctx.lineWidth=selected?2.5:1.3;ctx.stroke();
    ctx.restore();
  }

  // Try the two nearest rows first. Dense piles keep their icons even if a
  // label cannot be placed without covering a higher-quality drop or the hero.
  drawLabel(ctx,o,selected,occupied) {
    const name=this.name(o), color=this.color(o);
    const w=Math.ceil(ctx.measureText(name).width)+16, h=25;
    const side=w/2+31;
    const shifts=o.kind==='item' ? [0,-side,side] : [0];
    let b;
    for(const dx of shifts){
      const x=Math.max(cam.x+w/2+4,Math.min(cam.x+W-w/2-4,o.x+dx));
      for (const offset of [-46,31,-75,60,-104,89,-133,118]) {
        const y=o.y+offset;
        if (y<cam.y+14 || y>cam.y+H-14) continue;
        if (!occupied.some(r=>Math.abs(x-r.x)<(w+r.w)/2+3 && Math.abs(y-r.y)<(h+r.h)/2+2)) {
          b={x,y,w,h};break;
        }
      }
      if(b)break;
    }
    if (!b) return;
    const {x}=b;
    o.label=b;occupied.push(b);
    ctx.beginPath();
    ctx.moveTo(o.x,o.y+(b.y<o.y?-22:10));
    ctx.lineTo(x,b.y);
    ctx.strokeStyle=color+'a0';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=selected?'#302316f0':'#030c14d3';
    ctx.fillRect(x-w/2,b.y-h/2,w,h);
    ctx.fillStyle=color+(selected?'ff':'87');
    ctx.fillRect(x-w/2,b.y+h/2-1,w,1);
    ctx.fillStyle=selected?'#fff8d1':color;
    ctx.fillText(name,x,b.y+1);
  }

  draw(ctx) {
    if (!this.list.length) return;
    const g=this.g,h=g.h;
    const selected=o=>g.goal===o || (typeof hover!=='undefined' && hover===o);
    const visible=[];
    const occupied=[{x:h.x,y:h.y-h.ht*.5,w:61,h:h.ht+14},
      {x:h.x,y:h.y-h.ht-30,w:Math.max(94,(g.p.name?.length||0)*24+12),h:44}];
    // HUD rectangles use the same logical canvas dimensions in all three modes.
    if (typeof hud!=='undefined' && g.showLabels!==false) {
      const reserve=(x,y,w,h)=>occupied.push({x:cam.x+x+w/2,y:cam.y+y+h/2,w,h});
      reserve(0,0,450,140);                 // player status
      reserve(W-255,0,255,185);             // minimap
      reserve(W-320,190,320,135);           // current objective
      reserve(W/2-300,H-140,600,140);       // skill bar
      reserve(W-405,H-140,405,140);         // inventory and menus
      if(g.boss?.hp>0) reserve(W/2-270,0,540,108);
    }
    for (const o of this.list) {
      o.label=null;
      if (o.x<cam.x-24 || o.y<cam.y-18 || o.x>cam.x+W+24 || o.y>cam.y+H+30) continue;
      visible.push(o);
      occupied.push({x:o.x,y:o.y-5,w:42,h:42});
    }
    if (!visible.length) return;
    ctx.save();
    for (const o of visible) this.drawIcon(ctx,o,selected(o));
    if (g.showLabels!==false) {
      ctx.font='18px "Guideng Pixel","Microsoft YaHei",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      // Hover changes the highlight only. Reflowing the pile on pointermove
      // could make pointerdown target a different item in the very next frame.
      const priority=o=>o.kind==='item'?2+o.value.q:o.kind==='pot'?1:0;
      visible.sort((a,b)=>priority(b)-priority(a));
      for (const o of visible) this.drawLabel(ctx,o,selected(o),occupied);
    }
    ctx.restore();
  }
}
