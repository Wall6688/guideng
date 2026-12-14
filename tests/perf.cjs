'use strict';
// node tests/perf.cjs [--profile | --grove-profile]    Optional PLAYWRIGHT_PATH and CHROMIUM_PATH.
// This measures Chromium callback cadence. It does not emulate time or force vsync.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');

const localPW = 'D:/codebase/aigv-main/aigv/frontend/node_modules/playwright';
const localExe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
const {chromium} = require(process.env.PLAYWRIGHT_PATH || (fs.existsSync(localPW) ? localPW : 'playwright'));
const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync(localExe) ? localExe : undefined);
const profile = process.argv.includes('--profile');
const groveProfile = process.argv.includes('--grove-profile');
const viewport = {width: 1536, height: 864};
const url = pathToFileURL(path.resolve(__dirname, '../app/index.html')).href;

async function sample({scene, mode, duration}) {
  // Only the optional diagnostic trials change drawing functions, never the
  // actual baseline. All overrides are local to this disposable page.
  const undo = [];
  if (mode === 'noBlur') {
    const old = Object.getOwnPropertyDescriptor(ctx, 'shadowBlur');
    Object.defineProperty(ctx, 'shadowBlur', {configurable:true, get:() => 0, set:() => {}});
    undo.push(() => old ? Object.defineProperty(ctx, 'shadowBlur', old) : delete ctx.shadowBlur);
  } else if (mode.startsWith('skip:')) {
    for (const key of mode.slice(5).split(',')) {
      const old = Scape[key];
      if (typeof old !== 'function') throw new Error('Missing landscape function ' + key);
      Scape[key] = () => {};
      undo.push(() => {Scape[key] = old;});
    }
  } else if (mode !== 'baseline') {
    const key = mode.slice(3).toLowerCase();
    const old = window[key];
    if (typeof old !== 'function') throw new Error('Missing drawing function ' + key);
    window[key] = () => {};
    undo.push(() => {window[key] = old;});
  }

  try {
    clearInput();
    const p = fresh(1);
    p.level = 10;
    p.unlocked = 4;
    start(p);
    if (scene === 'grove') {
      g.enter(11);
      command({type:'walk',x:6300,y:1700,run:true});
    } else if (scene === 'coast') {
      g.enter(6);
      held.add('Space');
    } else if (scene !== 'town') {
      g.enter(scene === 'field' ? 1 : 4);
      // Jump to the elite wave / chapter four boss without processing loot.
      g.mobs.length = 0;
      g.effects.length = 0;
      g.wave = scene === 'field' ? 2 : 3;
      g.spawn();
      if (g.boss) {
        g.boss.x = g.h.x + 305;
        g.boss.special = 1;
      } else {
        const m=g.near();
        Object.assign(g.h,at(m,dir(m,g.h),355));
        camera(g);
      }
      held.add('Space');
    }
    const origin={x:g.h.x,y:g.h.y};

    const frames = [];
    let last, first, warm, simStart, peakEffects = 0, peakEnemies = 0, cast = 0;
    let elapsed = 0;
    const clock = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (;;) {
      const t = await clock();
      warm ??= t;
      if (t - warm < 600) continue;
      if (panel || g.dead || g.cleared) throw new Error('Unexpected combat interruption in ' + scene);
      if (last !== undefined) frames.push(t - last);
      last = t;
      first ??= t;
      simStart ??= g.t;
      elapsed = t - first;
      peakEffects = Math.max(peakEffects, g.effects.length);
      peakEnemies = Math.max(peakEnemies, g.mobs.length);
      if (!g.safe && cast < 2 && elapsed >= [450, 2600][cast]) {
        const m = g.near();
        if (m && dist(g.h, m) <= 590) {
          g.use(cast === 0 ? 2 : 1, m);
          cast++;
        }
      }
      if (elapsed >= duration && frames.length >= 4) break;
    }
    const n = frames.length;
    frames.sort((a, b) => a - b);
    const percentile = p => +frames[Math.ceil(p * n) - 1].toFixed(1);
    return {
      scene, mode, frames:n, FPS:+(n * 1000 / elapsed).toFixed(1),
      p50ms:percentile(.50), p95ms:percentile(.95), p99ms:percentile(.99),
      maxMs:percentile(1), long50ms:frames.filter(v => v >= 49.9).length,
      seconds:+(elapsed / 1000).toFixed(2), gameSeconds:+(g.t - simStart).toFixed(2),
      peakEnemies, peakEffects, cast, distance:Math.round(dist(origin,g.h))
    };
  } finally {
    clearInput();
    for (const restore of undo) restore();
  }
}

(async () => {
  // launch() creates a temporary profile and removes it on close. No user sessions.
  const browser = await chromium.launch({executablePath, headless:true});
  try {
    const session = await browser.newBrowserCDPSession();
    const {gpu} = await session.send('SystemInfo.getInfo');
    console.log('Chromium', browser.version(), viewport, gpu.auxAttributes.glRenderer,
      'compositing', gpu.featureStatus.gpu_compositing);
    await session.detach();
    const context = await browser.newContext({viewport, deviceScaleFactor:1});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.waitForSelector('nav .active', {timeout:30000});
    await page.keyboard.press('Control'); // unlock game audio before warm-up
    const modes = ['baseline'];
    if (groveProfile) modes.push('skip:petals','skip:scenery','skip:critter','skip:petals,scenery');
    else if (profile) modes.push('noBlur', 'no-glyph', 'no-weather', 'no-actor', 'no-effect', 'no-world');
    for (const mode of modes) {
      const rows = [];
      for (const scene of groveProfile ? ['grove'] : ['town','grove','coast','field','boss']) {
        const row = await page.evaluate(sample, {scene, mode, duration:groveProfile || mode === 'baseline' ? 4800 : 3100});
        assert.ok(row.FPS > 0 && row.gameSeconds > 0);
        if (scene === 'grove') assert.ok(row.distance>0);
        if (['coast','field','boss'].includes(scene) && mode === 'baseline') assert.ok(row.peakEnemies > 0 && row.cast > 0);
        rows.push(row);
      }
      console.table(rows);
    }
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
