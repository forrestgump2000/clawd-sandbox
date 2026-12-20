/*
  Clawd Sandbox audio.
  - Most sounds are generated with ZzFX (js/zzfx.js, MIT) and cached as buffers.
  - Impacts, clicks and glitches use CC0 recordings by Kenney (audio/, see CREDITS.txt).
  - Everything runs through one mixer: a bus compressor and a limiter, so a
    crowded room gets louder smoothly instead of clipping into harsh noise.
  - A voice cap and per-sound spacing keep 100 Clawds from playing 100 sounds at once.
*/
(function () {
  'use strict';
  let ac = null, master = null, enabled = true, loading = false;
  const last = {}, cache = {}, samples = {};
  let voices = 0;
  const MAX_VOICES = 20;

  // ---------- sound designs ----------
  // ZzFX params: volume, randomness, frequency, attack, sustain, release, shape, shapeCurve,
  // slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush,
  // delay, sustainVolume, decay, tremolo, filter (negative = low-pass)
  const Z = {
    pop:    [.7, 0, 520, , .015, .07, 1, 1.6, 14],
    remove: [.6, 0, 700, , .02, .14, 1, 1.5, -22],
    pew:    [.45, 0, 1300, , .03, .13, 2, 1.4, -60, , , , , , , , , , , , -3000],
    zap:    [.5, 0, 900, , .05, .22, 3, 1.6, -40, , , , .04, 1.5, , .3],
    boom:   [1.3, 0, 80, .01, .15, 1, 4, 1.9, -1, , , , , 1.2, , .5, , .5, .1, , -1400],
    small:  [1, 0, 200, .02, .05, .3, 4, 1, , , , , , .6, , , , .6, , , -900],
    bonk:   [.6, 0, 220, , .02, .1, 1, 2, -25, , , , , , , , , , , , -1600],
    thud:   [.9, 0, 120, , .03, .2, 1, 2, -12, , , , , .3, , , , , , , -900],
    land:   [.35, 0, 160, , .01, .06, 4, 1, , , , , , .4, , , , , , , -700],
    glass:  [.6, 0, 2400, , .02, .3, 4, 1, , , , , .02, 2, , .2, , .6, , , 2500],
    whoosh: [.55, 0, 400, .05, .06, .18, 4, 1, -2, , , , , 4, , , , .7, , , -1400],
    chute:  [.45, 0, 250, .02, .05, .18, 1, 1, 8, , , , , .5],
    jet:    [.45, 0, 110, .02, .16, .14, 4, 1, , , , , , 2, , .15, , .8, , , -900],
    glitch: [.3, 0, 600, , .05, .15, 5, .3, , , 600, .03, .04, , 30, .3],
    alarm:  [.28, 0, 880, .01, .35, .05, 5, .5, , , -220, .09, .18],
    flash:  [.22, 0, 1800, , .02, .08, 0, 1, 30, , , , , , , , , , , , 1000],
    chomp:  [.35, 0, 180, , .02, .06, 5, .5, -15, , , , , .5, , , , , , , -1200],
    magic:  [.75, 0, 880, .02, .1, .4, 0, 1, , , 440, .06, .1, , , , .05, .6, .05, .1],
    tele:   [.65, 0, 300, .03, .1, .25, 0, 1, 30, 1, , , , , 8, , .04],
    click:  [.5, 0, 1400, , .005, .02, 1, 1],
  };
  // musical notes for instruments (C major pentatonic-ish), soft triangle with a short echo
  const NOTES = [262, 294, 330, 392, 440, 523, 587];

  // CC0 recordings by Kenney; one is picked at random each time for variety
  const REC = {
    bonk:   ['impactSoft_medium_000', 'impactSoft_medium_001', 'impactSoft_medium_002', 'impactSoft_medium_003', 'impactSoft_medium_004',
             'impactPunch_medium_000', 'impactPunch_medium_001', 'impactPunch_medium_002', 'impactPunch_medium_003', 'impactPunch_medium_004'],
    thud:   ['impactPunch_heavy_000', 'impactPunch_heavy_001', 'impactPunch_heavy_002', 'impactWood_heavy_000', 'impactWood_heavy_001'],
    land:   ['footstep_carpet_000', 'footstep_carpet_001', 'footstep_carpet_002'],
    glass:  ['impactGlass_heavy_000', 'impactGlass_heavy_001', 'impactGlass_heavy_002'],
    click:  ['click_001', 'click_002', 'click_003'],
    remove: ['minimize_001', 'minimize_002'],
    pop:    ['pluck_001', 'pluck_002'],
    glitch: ['glitch_001', 'glitch_002', 'glitch_003'],
  };
  // how often a recording is used instead of the synth version (variety)
  const REC_MIX = { pop: 0.4, glitch: 0.6 };
  const VOL = { bonk: 0.8, thud: 0.9, land: 0.6, glass: 0.8, click: 0.5, remove: 0.6, pop: 0.7, glitch: 0.6 };

  // ---------- mixer ----------
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.55;
      const bus = ac.createDynamicsCompressor();       // glue: tames piles of sounds
      bus.threshold.value = -20; bus.knee.value = 8; bus.ratio.value = 4; bus.attack.value = 0.004; bus.release.value = 0.2;
      const limiter = ac.createDynamicsCompressor();   // safety: never clip
      limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.1;
      const tone = ac.createBiquadFilter();            // shave the harshest highs
      tone.type = 'highshelf'; tone.frequency.value = 7000; tone.gain.value = -4;
      master.connect(bus); bus.connect(tone); tone.connect(limiter); limiter.connect(ac.destination);
      loadRecordings();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function loadRecordings() {
    if (loading) return; loading = true;
    const names = new Set(Object.values(REC).flat());
    const load = (n, tries) => fetch('/audio/' + n + '.ogg')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((res, rej) => ac.decodeAudioData(b, res, rej)))
      .then(buf => { samples[n] = buf; })
      .catch(() => { if (tries > 0) setTimeout(() => load(n, tries - 1), 800); /* else the synth version plays */ });
    for (const n of names) load(n, 2);
  }
  function zbuf(key, params) {
    if (cache[key]) return cache[key];
    const data = window.ZZFX_build(...params);
    const buf = ac.createBuffer(1, Math.max(1, data.length), window.ZZFX_rate);
    buf.getChannelData(0).set(data);
    return (cache[key] = buf);
  }
  function playBuf(buf, vol = 1, rate = 1, pan = 0) {
    if (voices >= MAX_VOICES) return;
    const src = ac.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = ac.createGain(); g.gain.value = vol;
    let node = src;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); src.connect(p); node = p; }
    node.connect(g); g.connect(master);
    voices++;
    src.onended = () => { voices--; try { g.disconnect(); } catch (e) { /* ignore */ } };
    src.start();
  }
  const vary = (amt = 0.06) => 1 + (Math.random() * 2 - 1) * amt;

  function play(name, vol, pan) {
    if (name === 'note') {
      const f = NOTES[Math.floor(Math.random() * NOTES.length)];
      playBuf(zbuf('note' + f, [.4, 0, f, .01, .08, .35, 1, 2, , , , , , , , , .08, .5, .05]), 0.8 * vol, 1, pan);
      return;
    }
    const recs = REC[name];
    if (recs && (!Z[name] || Math.random() < (REC_MIX[name] ?? 1))) {
      const ready = recs.filter(n => samples[n]);
      if (ready.length) { playBuf(ready[Math.floor(Math.random() * ready.length)], (VOL[name] || 1) * vol, vary(0.08), pan); return; }
    }
    if (Z[name]) playBuf(zbuf(name, Z[name]), vol, vary(), pan);
  }

  window.SFX = {
    // pan: -1 (left) .. 1 (right), optional
    play(name, minGap = 0.07, vol = 1, pan = 0) {
      if (!enabled) return;
      const now = performance.now() / 1000;
      if (last[name] && now - last[name] < minGap) return;
      last[name] = now;
      try { if (ctx()) play(name, vol, pan); } catch (e) { /* ignore */ }
    },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    unlock() { ctx(); },
    names: () => Array.from(new Set(Object.keys(Z).concat(Object.keys(REC), ['note']))),
    get loaded() { return Object.keys(samples).length; },
  };
})();
