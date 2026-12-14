/* 归灯录 · 原创配乐与音效
 * Standalone Web Audio score. All instrument samples, room and effects are
 * synthesized here. No network, codec, soundfont or audio file required.
 */
(() => {
  'use strict';

  const clamp = (v, fallback) => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  const vary = (a, b) => a + (b - a) * Math.random();
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const tau = 2 * Math.PI;
  let ctx, mix, music, fx, track, air, flute, strings, bronze, room;
  let sceneName = 'title', musicVol = .72, fxVol = .80, paused = false;
  let nextBar = 0, measure = 0, ticker, suspension;
  const recent = new Map();

  function gain(bus, level = 1) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(bus);
    return g;
  }

  function stereo(bus, pan) {
    if (!pan) return bus;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(bus);
    return p;
  }

  // Reproducible instruments. Performance variations are applied separately.
  function makeBank(sampleRate) {
    let seed = 164021;
    function noise() {
      seed = Math.imul(seed, 1664525) + 1013904223 | 0;
      return seed / 2147483648;
    }
    const sr = 24000;
    air = new AudioBuffer({ numberOfChannels: 1, length: sr * 2, sampleRate: sr });
    const white = air.getChannelData(0);
    for (let i = 0; i < white.length; i++) white[i] = noise();

    // A struck mode is a damped resonator. A two-tap recurrence avoids
    // computing trigonometric functions in the inner sample loop.
    function mode(samples, f, amp, decay, phase) {
      const w = tau * f / sr, r = Math.exp(-1 / (sr * decay));
      const a = 2 * r * Math.cos(w), b = r * r;
      let x = Math.sin(phase) * amp, y = Math.sin(phase - w) * amp / r;
      const end = Math.min(samples.length, Math.ceil(sr * decay * 8));
      for (let i = 0; i < end; i++) {
        samples[i] += x;
        const z = a * x - b * y;
        y = x;
        x = z;
      }
    }
    function sample(seconds, fill) {
      const buf = new AudioBuffer({ numberOfChannels: 1, length: Math.round(sr * seconds), sampleRate: sr });
      const data = buf.getChannelData(0);
      fill(data);
      let peak = .01;
      for (let i = 0; i < data.length; i++) {
        data[i] *= Math.min(1, i / 32, (data.length - i) / 1300);
        peak = Math.max(peak, Math.abs(data[i]));
      }
      for (let i = 0; i < data.length; i++) data[i] /= peak;
      return buf;
    }
    strings = [50, 62, 74].map((root, k) => {
      const buf = sample(4.6 - .7 * k, data => {
        const f = hz(root);
        for (let n = 1; n <= 23; n++) {
          const partial = n * f * Math.sqrt(1 + n * n * .000061);
          if (partial > 8500) break;
          const position = Math.sin(n * .31) * (.8 + .2 * Math.cos(n * .91));
          const amplitude = position / Math.pow(n, 1.07);
          const decay = (1.17 - .16 * k) / (1 + n ** 1.25 * .17);
          mode(data, partial, amplitude, decay, noise() * .4);
          // Sympathetic resonance on the second polarization of the string.
          mode(data, partial * 1.0024, amplitude * .33, decay * 1.16, 1.4);
        }
        mode(data, 278, .12, .036, 0);
        mode(data, 917, .061, .042, .1);
        let pick = .13;
        for (let i = 0; i < 1200; i++) {
          data[i] += pick * noise();
          pick *= .993;
        }
      });
      return { root, buf };
    });
    bronze = sample(5.2, data => {
      for (const [n, amp, decay] of [
        [1, 1, 1.14], [1.0035, .36, 1.65], [2.01, .43, .65], [2.69, .29, .4],
        [3.77, .26, .21], [5.41, .16, .11], [6.92, .10, .09], [9.20, .07, .04]
      ]) mode(data, 440 * n, amp, decay, .08);
    });
    // Stereo stone courtyard impulse with dark diffuse tails.
    room = new AudioBuffer({ numberOfChannels: 2, length: Math.floor(2.65 * sampleRate), sampleRate });
    for (let ch = 0; ch < 2; ch++) {
      const data = room.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / sampleRate;
        low += (noise() - low) * (.48 / (1 + 5 * t));
        data[i] = low * Math.min(1, Math.max(0, (t - .022) * 40)) * (1 - i / data.length) ** 3;
      }
    }
  }

  // Prepare the samples during loading, without opening an audio device.
  if (typeof window.requestIdleCallback === 'function' && typeof window.AudioBuffer === 'function') {
    window.requestIdleCallback(() => { if (!ctx) makeBank(48000); });
  }

  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    ctx = new Audio({ latencyHint: 'interactive' });
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -11;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = .003;
    limit.release.value = .21;
    // Catch the rare transient that beats the compressor's attack time.
    const ceiling = ctx.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 2048 - 1, a = Math.abs(x);
      curve[i] = a < .77 ? x : Math.sign(x) * (.77 + .23 * Math.tanh((a - .77) / .23));
    }
    ceiling.curve = curve;
    limit.connect(ceiling);
    ceiling.connect(ctx.destination);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 33;
    hp.Q.value = .65;
    hp.connect(limit);
    mix = gain(hp, .9);
    music = gain(mix, musicVol);
    fx = gain(mix, fxVol);
    const hall = ctx.createConvolver();
    if (!room || room.sampleRate !== ctx.sampleRate) makeBank(ctx.sampleRate);
    flute = ctx.createPeriodicWave(
      new Float32Array(9), new Float32Array([0, 1, .35, .125, .048, .037, .023, .013, .009])
    );
    hall.buffer = room;
    hall.connect(mix);
    music.connect(gain(hall, .54));
    fx.connect(gain(hall, .24));
    startScore();
    return true;
  }

  function envelope(bus, t, length, attack, amplitude, pan, sustained = false) {
    const g = gain(stereo(bus, pan), 0);
    const a = g.gain;
    a.setValueAtTime(0, t);
    a.linearRampToValueAtTime(amplitude, t + attack);
    if (sustained) {
      a.linearRampToValueAtTime(amplitude * .76, t + length * .72);
      a.linearRampToValueAtTime(0, t + length);
    } else {
      a.exponentialRampToValueAtTime(.0001, t + length);
    }
    return g;
  }

  function ring(bus, t, buffer, rate, amplitude, length, pan, bend = 0) {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    const tail = Math.min(buffer.duration / rate, length);
    const g = gain(stereo(bus, pan), amplitude);
    g.gain.setValueAtTime(amplitude, t + tail * .65);
    g.gain.linearRampToValueAtTime(0, t + tail);
    if (bend) {
      s.detune.setValueAtTime(bend, t);
      s.detune.linearRampToValueAtTime(0, t + .06);
    }
    s.connect(g);
    s.start(t);
    s.stop(t + tail);
    return s;
  }

  function pluck(bus, t, note, amplitude, pan = 0, length = 3.8, slide = 0) {
    const { root, buf } = strings[note < 57 ? 0 : note < 69 ? 1 : 2];
    const s = ring(bus, t, buf, hz(note) / hz(root), amplitude, length, pan, vary(19, 29));
    if (slide) {
      s.detune.setValueAtTime(0, t + length * .32);
      s.detune.linearRampToValueAtTime(slide, t + length * .48);
      s.detune.linearRampToValueAtTime(slide - 14, t + length * .56);
    }
  }

  function bell(bus, t, note, amplitude, pan = 0, length = 3.6) {
    ring(bus, t, bronze, hz(note) / 440, amplitude, length, pan);
  }

  function tone(bus, t, length, from, to, amplitude, attack = .002, pan = 0) {
    const s = ctx.createOscillator();
    s.frequency.setValueAtTime(from, t);
    s.frequency.exponentialRampToValueAtTime(to, t + length * .72);
    s.connect(envelope(bus, t, length, attack, amplitude, pan));
    s.start(t);
    s.stop(t + length);
  }

  function wind(bus, t, length, from, to, q, amplitude, attack, pan = 0, sustained = false) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = air;
    s.loop = true;
    s.playbackRate.value = vary(.91, 1.09);
    f.type = 'bandpass';
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    f.Q.value = q;
    s.connect(f);
    f.connect(envelope(bus, t, length, attack, amplitude, pan, sustained));
    s.start(t, vary(0, 1.9));
    s.stop(t + length);
  }

  function drum(bus, t, strength, high = false, pan = 0) {
    const pitch = (high ? 1.66 : 1) * vary(.95, 1.05);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(174 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(74 * pitch, t + .038);
    o.frequency.exponentialRampToValueAtTime(57 * pitch, t + .36);
    o.connect(envelope(bus, t, .78, .004, .34 * strength, pan));
    o.start(t);
    o.stop(t + .78);
    tone(bus, t, .52, 173 * pitch, 117 * pitch, .13 * strength, .003, pan);
    wind(bus, t, .28, 1650 * pitch, 340, 1, .35 * strength, .003, pan);
    wind(bus, t, .76, 315 * pitch, 125, .75, .54 * strength, .008, pan);
  }

  function reed(bus, t, note, length, amplitude, pan, bend) {
    const n = hz(note), o = ctx.createOscillator();
    o.setPeriodicWave(flute);
    o.frequency.value = n;
    const d = o.detune;
    d.setValueAtTime(bend || -24, t);
    d.linearRampToValueAtTime(3, t + Math.min(.14, length * .22));
    d.linearRampToValueAtTime(-3, t + length * .77);
    d.linearRampToValueAtTime(-28, t + length);
    const vibrato = ctx.createOscillator(), depth = gain(d, 0);
    vibrato.frequency.value = vary(4.45, 5.26);
    depth.gain.setValueAtTime(0, t + length * .26);
    depth.gain.linearRampToValueAtTime(13, t + length * .72);
    vibrato.connect(depth);
    vibrato.start(t);
    vibrato.stop(t + length);
    const attack = Math.min(.136, length * .26);
    o.connect(envelope(bus, t, length, attack, amplitude, pan, true));
    o.start(t);
    o.stop(t + length);
    wind(bus, t, length, n * 4.3, n * 2.9, 1.34, amplitude * .56, attack * .42, pan, true);
  }

  function drone(bus, t, note, length, amplitude) {
    const n = hz(note);
    for (const [ratio, volume, pan] of [[1, 1, -.24], [2.003, .43, .37], [3.002, .27, -.11]]) {
      const o = ctx.createOscillator();
      o.frequency.value = n * ratio;
      o.detune.setValueAtTime(-4, t);
      o.detune.linearRampToValueAtTime(5, t + length);
      o.connect(envelope(bus, t, length, length * .37, amplitude * volume, pan, true));
      o.start(t);
      o.stop(t + length);
    }
  }

  // Each bar starts with a bass note, followed by [beat, MIDI, duration,
  // optional ornament in cents]. The main motif returns in different registers.
  const scores = {
    title: { bpm: 66, bars: [
      [38, [0, 57, 2], [2.5, 60, .5], [3, 62, 2.2]],
      [38, [1.5, 65, .5], [2, 62, 1.7, 35]],
      [36, [0, 60, 1.6], [2, 57, .8], [3, 55, 1]],
      [38, [0, 50, 3]],
      [41, [0, 69, 1.7], [2, 72, .7], [3, 74, 2.7]],
      [43, [2, 77, .8, -170], [3, 74, .9]],
      [36, [0, 72, 1.8], [2, 69, .55], [2.55, 67, 1.2]],
      [38, [0, 65, .7], [.75, 62, 2.3, -145]],
      [43, [.5, 67, .8], [1.5, 69, .5], [2, 72, 1.8]],
      [41, [0, 69, 2.1], [2.5, 65, .5], [3, 67, 1]],
      [36, [0, 60, .75], [.85, 62, 1], [2, 65, 2.4, 62]],
      [45, [1, 62, 1], [2, 60, 1.6]],
      [38, [0, 57, .7], [1, 60, .7], [2, 62, 2, 35]],
      [41, [0, 65, .67], [.7, 67, .37], [1.25, 69, 1.3], [3, 65, .7]],
      [36, [0, 62, 1.8], [2, 60, .7], [3, 57, 1.1]],
      [38, [0, 50, 3.5]]
    ] },
    grove: { bpm: 72, bars: [
      [38,[.5,69,1.55],[2.3,74,1.55,-104]],
      [43,[.5,76,.88],[1.5,74,.75],[2.5,69,1.42]],
      [41,[1,67,1.14],[2.5,65,1.5]],
      [38,[.5,62,2.4,38]],
      [43,[0,67,.6],[.75,69,1.35],[2.5,74,1.56,-52]],
      [45,[.25,76,1.5],[2,81,1.7]],
      [41,[.5,79,1],[1.5,76,.56],[2.25,74,1]],
      [38,[0,69,2.3,-42]]
    ] },
    town: { bpm: 79, bars: [
      [41, [0, 65, 1], [1.5, 67, .5], [2, 69, 1.7]],
      [36, [0, 72, .89], [1, 69, .6], [2, 67, 1.6, 55]],
      [38, [.5, 62, .5], [1, 65, .5], [2, 69, 2]],
      [41, [0, 65, 2.4]],
      [43, [.5, 67, .7], [1.5, 69, .47], [2, 72, 1.8]],
      [38, [0, 74, 1.3], [1.5, 77, .42], [2, 74, .9], [3, 69, 1]],
      [36, [0, 67, 1], [1, 65, .5], [1.5, 62, .52], [2, 60, 1.77]],
      [41, [0, 65, 2.6]],
      [41, [0, 72, 1.45], [1.5, 74, .5], [2, 77, 1.85, -144]],
      [36, [0, 74, 1.75], [2, 72, .45], [2.5, 69, 1.4]],
      [38, [0, 65, .87], [1, 67, .87], [2, 69, .6], [3, 74, 1.45]],
      [45, [1, 72, 2.25]],
      [43, [0, 67, .5], [.5, 69, .45], [1, 72, .78], [2, 74, 1.8]],
      [38, [0, 69, 1.62], [2, 65, .75], [3, 62, .9]],
      [36, [0, 60, .8], [1, 62, .7], [2, 67, 1.6, 55]],
      [41, [0, 65, 2.55]]
    ] },
    field: { bpm: 73, bars: [
      [38, [1, 50, 2.5]], [38, [0, 57, 1.7], [2.5, 60, .5], [3, 62, 1.65]],
      [36], [38, [0, 55, 1.55], [2, 50, 1.43]],
      [38, [0, 69, 2.6, -145]], [41, [0, 72, .95], [1, 74, 2.4]],
      [36, [0, 67, 2.5]], [38, [0, 62, 2.3]],
      [43, [.5, 55, .75], [1.5, 57, .4], [2, 60, 1.72]], [38],
      [36, [0, 60, .7], [.75, 62, .48], [1.5, 65, 1.93, 55]],
      [45, [0, 60, 2.42]], [38, [1.5, 57, .53], [2, 62, 1.8]],
      [43, [1, 55, 1.97]], [36, [.5, 48, 1.6], [2, 55, 1.8]], [38]
    ] },
    boss: { bpm: 117, bars: [
      [38, [0, 50, 1], [1.5, 57, .5], [2, 60, .5], [3, 62, 1]],
      [38, [0, 65, .7], [1, 62, .45], [1.5, 60, .7], [3, 57, 1]],
      [39, [0, 63, 1.5], [2, 58, .6], [3, 55, .66]],
      [38, [0, 50, 1.2], [2.5, 50, .55], [3.5, 57, .45]],
      [38, [0, 62, .8], [1, 65, .55], [2, 69, 1.8]],
      [41, [0, 72, .8], [1.5, 69, .45], [2, 65, 1.8]],
      [36, [0, 67, 1.3], [1.5, 65, .4], [2, 62, 1.2], [3.5, 60, .4]],
      [45, [0, 57, 1.8], [2, 61, 1.5]],
      [38, [0, 74, 1.8], [2, 77, 1.55]], [41, [0, 72, 2.3], [2.5, 69, 1.32]],
      [43, [0, 67, 1.7], [2, 69, 1.6]], [39, [0, 70, .7], [1, 67, 1.1], [2.5, 63, 1.3]],
      [38, [0, 62, 1], [1.5, 65, .5], [2, 69, .7], [3, 74, 1]],
      [36, [0, 72, 1.4], [1.5, 69, .8], [3, 67, 1]],
      [39, [0, 67, .7], [1, 63, 1.3], [2.5, 58, .7], [3.5, 55, .48]],
      [45, [0, 57, 1.43], [2, 61, 1.4]]
    ] },
    ending: { bpm: 60, bars: [
      [38, [0, 69, 1.8], [2, 72, .8], [3, 74, 2.4]],
      [41, [2, 77, 1.9, -120]], [36, [0, 72, 1.8], [2, 69, 1.4]],
      [41, [0, 65, 2.87]], [43, [.5, 55, .75], [1.5, 57, .5], [2, 62, 1.95]],
      [38, [0, 57, 1.86], [2, 53, 1.45]], [36, [0, 48, 1.35], [2, 55, 1.62]],
      [41, [0, 53, 2.89]], [41, [0, 65, .87], [1, 67, .65], [2, 69, 1.78]],
      [38, [0, 72, .87], [1, 74, 2.47]], [36, [0, 72, .55], [.6, 69, 1.3], [2, 67, 1.8]],
      [41, [0, 65, 2.8]]
    ] }
  };

  function bar(name, index, t, beat, notes) {
    const [root, ...melody] = notes;
    const bus = track, i = index % scores[name].bars.length;
    const repeat = Math.floor(index / scores[name].bars.length);
    const battle = name === 'boss', village = name === 'town'||name === 'grove', mist = name === 'field';
    const at = n => t + n * beat;
    if(name==='grove'){
      // Light canopy rustle and alternating distant birds. The old track fades
      // completely when the player leaves the grove.
      wind(bus,t,5.6,510,1350,.62,.061,2.35,i%2?.53:-.53,true);
      wind(bus,t+.4,3.2,2400,850,.94,.025,1.24,-.22,true);
      if(i%3===0){
        const pan=i%2?-.54:.54,bird=t+.78;
        tone(bus,bird,.17,1640,2610,.018,.036,pan);
        tone(bus,bird+.19,.13,2420,1920,.015,.022,pan);
        tone(bus,bird+.45,.19,1900,2680,.013,.035,pan);
      }
    }
    const phrase = Math.floor(i / 4);
    const breath = battle ? phrase === 2 : name === 'ending' ? phrase !== 1 :
      village ? phrase === 2 || (repeat % 2 && phrase === 0) :
      phrase === 1 || (!mist && repeat % 2 && phrase === 2);
    drone(bus, t, root, beat * 5.3, battle ? .094 : village ? .056 : .079);
    if (i % 2 === 0) {
      wind(bus, t, beat * 10, mist ? 570 : 950, 210, 1.2, mist ? .091 : .035,
        beat * 3, i % 4 === 0 ? -.47 : .47, true);
    }
    if (i % 8 === 0) bell(bus, t, battle ? 45 : mist ? 50 : root + 24, .105, .22, 5);
    if (!mist || i % 2 === 0) pluck(bus, t, root, battle ? .25 : .176, -.23);
    const pattern = battle ? [[.75, 7], [1.5, 12], [2, 0], [2.75, 7], [3.5, 12]] :
      village ? [[.5, 7], [1.5, 12], [2.5, 7], [3, 19]] :
      mist ? [[2.5, i % 2 ? 12 : 7]] :
      (i % 2 ? [[1.5, 7], [2.5, 12], [3, 19]] : [[.5, 7], [2, 12]]);
    for (const [tick, interval] of pattern) {
      if (i % 4 === 3 && tick > 2 && !battle) continue;
      if (mist && (i % 3 === 1 || repeat % 3 === 1)) continue;
      pluck(bus, at(tick) + vary(-.007, .017), root + interval,
        (battle ? .15 : .084) * vary(.79, 1.14), .32, battle ? .47 : 2.25);
    }
    if (repeat % 2 && i % 4 === 3) {
      bell(bus, at(2.5), root + 36, .071, -.4);
      bell(bus, at(3), root + 43, .051, .4);
    }
    if (mist && repeat % 3 === 1 && (i === 2 || i === 9 || i === 15)) {
      reed(bus, at(.5), root + 31, beat * 1.5, .052, .4, -95);
      reed(bus, at(2), root + 24, beat * 1.85, .048, .36, 14);
    }
    for (const [tick, note, sustain, bend] of melody) {
      const time = at(tick) + vary(.003, .017);
      if (breath) {
        reed(bus, time, note, sustain * beat, battle ? .12 : .091, -.13, bend);
        if (sustain > 1.65) pluck(bus, time + .037, note - 12, .114, .13);
      } else {
        pluck(bus, time, note, (battle ? .295 : mist ? .161 : .219) * vary(.88, 1.08),
          -.14, sustain * beat + (battle ? .45 : 1.02), bend);
      }
    }
    if (battle) {
      drum(bus, t, .92);
      drum(bus, at(1.5), .62, true, -.32);
      drum(bus, at(2), .75);
      drum(bus, at(3.5), .48, true, .34);
      if (i % 4 === 3) {
        drum(bus, at(2.75), .59, true, .22);
        drum(bus, at(3), .67, false, -.26);
      }
      wind(bus, at(1), .57, 5500, 2500, .5, .062, .006, .28);
      wind(bus, at(3), .43, 6500, 3300, .6, .053, .006, -.28);
    } else if (mist && i % 2 === 0) {
      drum(bus, t, .46);
      drum(bus, at(2.5), .27, true, .24);
    } else if (name === 'title' && i % 4 === 0) {
      drum(bus, t, .39);
    }
  }

  function tick() {
    if (paused || !ctx) return;
    const score = scores[sceneName], now = ctx.currentTime;
    const beat = 60 / score.bpm;
    if (nextBar < now) nextBar = now + .025;
    if (nextBar <= now + .42) {
      bar(sceneName, measure, nextBar, beat, score.bars[measure % score.bars.length]);
      nextBar += 4 * beat;
      measure++;
    }
  }

  function startScore() {
    const now = ctx.currentTime;
    if (track) {
      const old = track;
      old.gain.setTargetAtTime(0, now, .16);
      setTimeout(() => old.disconnect(), 1100);
    }
    track = gain(music, .28);
    track.gain.setTargetAtTime(1, now, .17);
    measure = 0;
    nextBar = now + .025;
    tick();
    if (!ticker) ticker = setInterval(tick, 120);
  }

  function scene(name) {
    if (name === sceneName || !Object.hasOwn(scores, name)) return;
    sceneName = name;
    if (ctx) startScore();
  }

  function unlock() {
    if (paused) return;
    if (!ctx && !initialize()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function volume(m, s) {
    musicVol = clamp(m, musicVol);
    fxVol = clamp(s, fxVol);
    if (!ctx) return;
    music.gain.setTargetAtTime(musicVol, ctx.currentTime, .026);
    fx.gain.setTargetAtTime(fxVol, ctx.currentTime, .026);
  }

  function pause(value) {
    if (paused === !!value) return;
    paused = !!value;
    if (!ctx) return;
    clearTimeout(suspension);
    mix.gain.setTargetAtTime(paused ? 0 : .9, ctx.currentTime, .037);
    if (paused) {
      suspension = setTimeout(() => {
        if (paused) ctx.suspend().catch(() => {});
      }, 200);
    } else {
      unlock();
      tick();
    }
  }

  const gaps = {
    hover: .095, hit: .057, kill: .077, pickup: .094, hurt: .124, warn: .146,
    slash: .063, shot: .072, boom: .118, rare: .31, level: .36, portal: .36
  };

  function play(name) {
    if (!ctx || paused || !fxVol) return;
    const now = ctx.currentTime;
    if (now - (recent.get(name) ?? -5) < (gaps[name] ?? .04)) return;
    recent.set(name, now);
    const t = now + .004, bus = fx, p = vary(-.14, .14), r = vary(.92, 1.08);
    function flourish(notes, step, strength, chime = false) {
      notes.forEach((note, i) => {
        const at = t + i * step, pan = i % 2 ? .2 : -.2;
        pluck(bus, at, note, strength, pan, 2.15);
        if (chime) bell(bus, at + .031, note + 12, strength * .42, -pan);
      });
    }
    switch (name) {
      case 'hover':
        pluck(bus, t, 74, .068, 0, .17);
        break;
      case 'click':
        tone(bus, t, .087, 721, 340, .15);
        wind(bus, t, .091, 2900, 1240, 1.3, .18, .001);
        pluck(bus, t, 69, .13, 0, .29);
        break;
      case 'start':
        drum(bus, t, .79);
        bell(bus, t, 50, .26, .21, 3.17);
        wind(bus, t, 1.24, 240, 3500, 1.25, .21, .29, -.18);
        flourish([50, 57, 60, 62, 69], .076, .188);
        break;
      case 'equip':
        wind(bus, t, .18, 330, 3400, 1, .44, .058);
        tone(bus, t + .061, .18, 324, 147, .18);
        bell(bus, t + .065, 83, .157, .17, .56);
        bell(bus, t + .092, 89, .094, -.21, .38);
        break;
      case 'buy':
        bell(bus, t, 81, .18, -.18, .41);
        bell(bus, t + .065, 86, .153, .16, .77);
        tone(bus, t + .064, .12, 550, 290, .13);
        break;
      case 'potion':
        for (let i = 0; i < 4; i++) {
          const f = (235 + i * 115) * vary(.95, 1.05);
          tone(bus, t + .066 * i, .138, f, f * 2.1, .153, .018);
        }
        wind(bus, t, .59, 480, 3700, 1.86, .19, .082);
        bell(bus, t + .22, 81, .102, .12);
        break;
      case 'pickup':
        bell(bus, t, 84 + (r - 1) * 9, .122, p, .32);
        bell(bus, t + .043, 88 + (r - 1) * 9, .095, -p, .46);
        wind(bus, t, .063, 4800, 2300, 1, .138, .003);
        break;
      case 'level':
        wind(bus, t, 1.16, 290, 4300, .8, .22, .27);
        drum(bus, t, .52);
        flourish([50, 57, 62, 65, 69, 74], .073, .25, true);
        break;
      case 'rare':
        flourish([65, 69, 72, 77], .104, .212, true);
        wind(bus, t, .82, 1450, 6000, .8, .135, .24);
        break;
      case 'slash':
        wind(bus, t, .229, 3200 * r, 290, 1.15, .58, .043, p);
        wind(bus, t + .015, .267, 710 * r, 160, .62, .77, .052, -p);
        tone(bus, t + .021, .195, 318 * r, 62, .14, .041, p);
        break;
      case 'shot':
        wind(bus, t, .186, 2800, 420, .85, .39, .009, p);
        tone(bus, t, .167, 700 * r, 204, .157, .006);
        pluck(bus, t, 59 + r, .211, -p, .165);
        break;
      case 'hit':
        tone(bus, t, .18, 238 * r, 53, .29, .003, p);
        wind(bus, t, .126, 2630 * r, 310, .62, .576, .001, p);
        wind(bus, t + .014, .215, 517, 117, .63, .68, .002, -p);
        bell(bus, t, 76 + (r - 1) * 10, .093, -p, .165);
        break;
      case 'hurt':
        drum(bus, t, .86);
        wind(bus, t, .315, 1430 * r, 320, .86, .72, .004);
        tone(bus, t, .32, 128 * r, 54, .216, .009);
        tone(bus, t, .31, 157 * r, 61, .127, .013);
        break;
      case 'kill':
        wind(bus, t, .62, 930 * r, 94, 1.29, .58, .038, p);
        wind(bus, t, .38, 4340, 1120, .62, .26, .013, -p);
        tone(bus, t, .49, 217 * r, 43, .204, .012, p);
        break;
      case 'dash':
        wind(bus, t, .387, 1800, 190, .8, .44, .05, -.34);
        wind(bus, t + .034, .37, 3100, 440, 1.3, .327, .057, .34);
        wind(bus, t, .318, 440, 114, .74, .77, .04);
        break;
      case 'cast':
        wind(bus, t, .49, 230, 5200, 1.37, .57, .142, p);
        tone(bus, t, .35, 213 * r, 872, .155, .11, -p);
        flourish([62, 69, 74], .044, .17);
        break;
      case 'burst':
        drum(bus, t, 1.18);
        wind(bus, t, .93, 2750, 137, 1.05, .69, .024, -.28);
        wind(bus, t, .69, 750, 97, .84, .92, .016, .28);
        bell(bus, t, 62, .28, .12, 1.4);
        bell(bus, t + .045, 81, .125, -.24, .78);
        break;
      case 'summon':
        bell(bus, t, 45, .253, .2, 2);
        wind(bus, t, .99, 217, 1950, 1.7, .539, .38, -.15);
        reed(bus, t + .051, 69, .62, .146, .16, -700);
        drum(bus, t + .4, .79);
        break;
      case 'warn':
        for (const offset of [0, .146]) {
          tone(bus, t + offset, .184, 433, 358, .21, .012);
          tone(bus, t + offset, .162, 867, 711, .098, .01);
          wind(bus, t + offset, .161, 1650, 690, 1.4, .12, .002);
        }
        break;
      case 'boom':
        drum(bus, t, 1.17);
        tone(bus, t, 1.21, 112 * r, 32, .25, .033);
        wind(bus, t, 1.16, 1230, 104, .53, 1.01, .018, -.14);
        wind(bus, t + .05, 1.32, 318, 80, .56, 1.17, .051, .17);
        break;
      case 'boss':
        bell(bus, t, 38, .33, -.14, 3);
        wind(bus, t, 2, 907, 98, 1.14, .673, .34);
        drum(bus, t, .85);
        drum(bus, t + .254, .71, true, -.31);
        drum(bus, t + .43, 1.17);
        reed(bus, t, 39, 1.74, .193, .11, -460);
        break;
      case 'win':
        drum(bus, t, .92);
        bell(bus, t, 50, .24, -.14, 3.94);
        flourish([50, 57, 62, 65, 69, 72, 74], .105, .245, true);
        reed(bus, t + .63, 74, 1.72, .115, -.15, -165);
        break;
      case 'death':
        drum(bus, t, .77);
        bell(bus, t + .018, 38, .264, 0, 4.2);
        flourish([65, 62, 60, 57, 50], .203, .195);
        wind(bus, t, 1.9, 1200, 101, .94, .51, .13);
        break;
      case 'portal':
        wind(bus, t, 1.45, 210, 3960, 1.03, .414, .39, -.32);
        wind(bus, t + .191, 1.42, 2240, 148, 1.05, .327, .29, .32);
        bell(bus, t + .354, 69, .193, -.15, 1.84);
        bell(bus, t + .43, 76, .167, .16, 1.41);
        break;
    }
  }

  window.sound = Object.freeze({ unlock, scene, play, volume, pause });
})();
