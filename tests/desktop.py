"""Two real hidden Windows launches. Run: python tests/desktop.py

Uses the build tool's verified local Electron ZIP and an isolated temporary
APPDATA. Leaves the project, dist directory and real save files untouched.
"""
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]

# In the temporary copy only, observe CSP failures and tap (without replacing)
# the final Web Audio node. Electron's --mute-audio keeps the speakers silent.
OBSERVER = """
<script>
window.checks = {errors:[], violations:[], peak:0};
addEventListener('error', e => checks.errors.push(e.message || e.target.src), true);
addEventListener('unhandledrejection', e => checks.errors.push(String(e.reason)));
addEventListener('securitypolicyviolation', e => {
  checks.violations.push([e.effectiveDirective, e.blockedURI]);
});
const originalConnect = AudioNode.prototype.connect;
AudioNode.prototype.connect = function(...args) {
  const result = originalConnect.apply(this,args);
  if (args[0] === this.context.destination) {
    const meter = this.context.createAnalyser();
    const pcm = new Float32Array(meter.fftSize);
    originalConnect.call(this,meter);
    setInterval(() => {
      meter.getFloatTimeDomainData(pcm);
      checks.state = meter.context.state;
      for (const sample of pcm) checks.peak = Math.max(checks.peak,Math.abs(sample));
    },50);
  }
  return result;
};
</script>
"""

# A disposable entry point installs the test hooks, then loads the original
# main.cjs. No changes to the game's main, preload or renderer JS are needed.
HARNESS = r"""
const {app} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {setTimeout: wait} = require('node:timers/promises');
const report = process.env.GUIDENG_REPORT;
const phase = process.env.GUIDENG_PHASE;
const root = process.env.APPDATA;
app.setPath('appData', root);
app.commandLine.appendSwitch('mute-audio');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.disableHardwareAcceleration();
function fail(reason) {
  fs.writeFileSync(report, JSON.stringify({error:String(reason.stack || reason)}));
  app.exit(1);
}
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);
setTimeout(() => fail(new Error('No graceful exit within 95 seconds')), 95000).unref();
app.on('browser-window-created', (_, win) => {
  // Report any visible window, and intercept only the two presentation calls.
  Object.defineProperty(win, 'maximize', {value:()=>{}});
  Object.defineProperty(win, 'show', {value:()=>{}});
  win.on('show', () => fail(new Error('Window became visible')));
  const wc = win.webContents;
  wc.setBackgroundThrottling(false);
  wc.on('preload-error', (_e,_p,error) => fail(error));
  wc.on('render-process-gone', (_e,info) => {
    if (info.reason !== 'clean-exit') fail(new Error(info.reason));
  });
  wc.on('did-fail-load', (_e,code,desc,url) => fail(new Error([code,desc,url].join(' '))));
  wc.once('did-finish-load', async () => {
    const run = (src,gesture=false) => wc.executeJavaScript(src,gesture);
    async function until(expr) {
      const start = Date.now();
      while (!await run(expr)) {
        if (Date.now() - start > 50000) throw Error(expr + ' timed out: ' +
          JSON.stringify(await run('({body:document.body.innerText.slice(0,300),checks,gameTime:g?.t,run:g?.run})')));
        await wait(60);
      }
    }
    async function click(action) {
      const selector = 'button[data-act="' + action + '"]:not(:disabled)';
      const result = await run('(() => {const b=[...document.querySelectorAll(' +
        JSON.stringify(selector) + ')].find(b=>b.offsetWidth && (!panel || overlay.contains(b)));' +
        'if(!b)return false;b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));' +
        'b.click();return true;})()',true);
      assert.ok(result, 'Missing visible button: ' + action);
    }
    async function followRoad(z) {
      for (const act of ['map','region:'+z,'walk:'+z]) await click(act);
      // Hidden Windows renderers can be throttled to one frame per second.
      // Wait for a real frame before advancing long road legs at 60 Hz.
      const start=await run('g.t');
      await until('g.t>'+start+' || g.z==='+z);
      const reached = await run('(() => {for(let i=0;i<60*25&&!panel&&g.z!=='+z+';i++)g.tick(1/60,{});return g.z})()');
      assert.equal(reached,z,'Failed to reach '+z);
      await until('!panel && g.run.time>0 && g.z==='+z);
      return run('g.map.name');
    }
    assert.equal(wc.getURL(), 'guideng://game/index.html');
    assert.equal(app.getPath('userData'), path.join(root,'Guideng'));
    assert.equal(app.getPath('sessionData'), path.join(root,'Guideng'));
    await until('!!document.querySelector("nav button.active") && ready && maps.every(m=>m.naturalWidth>0)');
    await until('ctx.getImageData(768,432,1,1).data[3]===255');
    assert.equal(await run('location.origin'), 'guideng://game');
    assert.equal(await run('typeof desktop.quit + "," + typeof desktop.fullscreen'), 'function,function');
    assert.equal(await run('typeof require'), 'undefined');
    assert.equal(win.isVisible(), false);
    assert.equal(await run('!!document.querySelector("button[data-act=quit]")'), true);
    // Exercise the actual response CSP with an intentionally disallowed,
    // entirely local URL. All real application requests must still succeed.
    assert.equal(await run('fetch("data:text/plain,probe").then(()=>false,()=>true)'), true);
    await until('checks.violations.some(v=>v[0]==="connect-src" && v[1]==="data")');
    const result = {phase, url:wc.getURL(), electron:process.versions.electron, hidden:!win.isVisible()};
    if (phase === 'create') {
      assert.equal(await run('slots().some(Boolean)'), false);
      for (const act of ['new','create:1','job:2','diff:0']) await click(act);
      await run('document.getElementById("heroName").value="沈归舟"');
      for (const act of ['begin','close','bag','forge','close']) await click(act);
      assert.equal(await run('g.map.name'),'落霞岛');
      result.grove=await followRoad(11);
      assert.equal(result.grove,'桃花林');
      assert.equal(await run('[17,18,19].every(k=>g.animals.some(o=>o.npc===k))'),true);
      result.coast=await followRoad(6);
      assert.equal(result.coast,'晴沙滩');
      assert.equal(await run('g.wild'),true);
      for (const act of ['map','region:1','travel:1']) await click(act);
      await until('!panel && g?.z===1 && g.wave===1 && g.run.time>.1 && g.mobs.length>0');
      result.scene = await run('g.map.name');
      await click('cast:1');
      await click('cast:2');
      await until('g.p.kills>0 || g.mobs.some(m=>m.hp<m.max)');
      result.combat = await run('({time:g.run.time,injured:g.mobs.filter(m=>m.hp<m.max).length,kills:g.p.kills})');
      await click('pause');
    } else {
      assert.equal(await run('lastSlot()'), 1);
      await click('resume');
      await until('!panel && g?.z===5');
      result.scene = await run('g.map.name');
      await click('pause');
    }
    await until('checks.state==="running" && checks.peak>0.0001');
    result.sound = await run('({peak:checks.peak,state:checks.state})');
    assert.equal(await run("g.p.name"),"沈归舟");
    assert.equal(await run("g.p.visited.includes(6)"),true);
    assert.equal(await run("g.p.visited.includes(11)"),true);
    result.save = await run('(({job,kills,gold,difficulty,xp,gear})=>({job,kills,gold,difficulty,xp,plus:gear[0].plus}))(g.p)');
    assert.equal(result.save.job,2);
    assert.equal(result.save.difficulty,0);
    assert.equal(result.save.plus,1);
    result.csp = await run('checks.violations');
    assert.deepEqual(result.csp,[['connect-src','data']]);
    assert.deepEqual(await run('checks.errors'), []);
    assert.equal(win.isVisible(),false);
    fs.writeFileSync(report, JSON.stringify(result));
    // Run the original preload IPC and the original close/save handlers.
    await click('quit');
  });
});
require('./main.cjs');
"""


def exercise(tmp, build):
    runtime = build["runtime_path"](None)
    folder = tmp / "Guideng"
    build["package"](runtime, folder, False)
    app = folder / "resources/app"
    pkg = app / "package.json"
    info = json.loads(pkg.read_text("utf-8"))
    assert info["main"] == "main.cjs"
    info["main"] = "harness.cjs"
    pkg.write_text(json.dumps(info), "utf-8")
    (app / info["main"]).write_text(HARNESS, "utf-8")
    html = app / "index.html"
    src = html.read_text("utf-8")
    marker = '<script src="audio.js">'
    assert marker in src
    html.write_text(src.replace(marker, OBSERVER + marker, 1), "utf-8")
    for name in ("roaming","local","scratch"):
        (tmp / name).mkdir()
    profile = tmp / "roaming/Guideng"
    env = dict(os.environ, APPDATA=str(tmp/"roaming"), LOCALAPPDATA=str(tmp/"local"),
               TEMP=str(tmp/"scratch"), TMP=str(tmp/"scratch"))
    env.pop("ELECTRON_RUN_AS_NODE",None)
    saved = None
    for phase in ("create","restore"):
        report = tmp / (phase + ".json")
        env.update(GUIDENG_REPORT=str(report), GUIDENG_PHASE=phase)
        process = subprocess.run(
            [str(folder / build["EXE"]), "--user-data-dir=" + str(profile), "--mute-audio"],
            creationflags=subprocess.CREATE_NO_WINDOW, env=env, cwd=folder,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120,
        )
        data = json.loads(report.read_text("utf-8")) if report.exists() else {}
        if process.returncode or not data or "error" in data:
            raise RuntimeError((process.returncode,data,process.stdout.decode("utf-8","replace")[-3000:]))
        print(json.dumps(data, ensure_ascii=False))
        if phase == "create":
            saved = data["save"]
        elif data["save"] != saved:
            raise RuntimeError("Reloaded save did not match.")
    print("PASS: hidden title, custom scheme, CSP, preload, combat, audio signal, quit and save restart.")


if __name__ == "__main__":
    build = runpy.run_path(str(ROOT / "tools/build.py"))
    import time
    sandbox = tempfile.TemporaryDirectory(prefix="guideng-desktop-")
    try:
        exercise(Path(sandbox.name), build)
    finally:
        # The last Chromium child can keep DLLs or locale data mapped after
        # the parent exits. Retry only transient Windows file-sharing errors.
        deadline = time.monotonic() + 45
        delay = .10
        while True:
            try:
                sandbox.cleanup()
                break
            except OSError as exc:
                if getattr(exc, "winerror", None) not in (5, 32, 145) or time.monotonic() >= deadline:
                    raise
                time.sleep(delay)
                delay = min(2.0, delay * 2)
