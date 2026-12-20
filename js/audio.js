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
    beep:   [.3, 0, 2900, 0, .06, .02, 1],
    siren:  [.35, 0, 620, .05, .9, .2, 1, 1, , , 320, .22, .45],
    spray:  [.35, 0, 500, .02, .3, .15, 4, 1, , , , , , 6, , , , .5, , , -1800],
    grab:   [.6, 0, 220, .01, .03, .08, 1, 2, 12],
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
    // ---- item-specific ----
    scribble: [.25, 0, 2000, .01, .15, .05, 4, 1, , , , , .05, 1, , , , , , .5, 1500],
    splat:  [.6, 0, 150, , .03, .15, 4, 1, -5, , , , , 2, , , , , , , -1500],
    page:   [.3, 0, 800, .02, .05, .1, 4, 1, , , , , , 1, , , , , , , 2000],
    typing: [.3, 0, 1800, , .25, .02, 4, 1, , , , , .06, 1, , , , , , 1, 3000],
    gulp:   [.5, 0, 320, .01, .25, .05, 0, 1, -18, , , , .13, , , , , , , , -1500],
    shutter:[.4, 0, 1500, , .01, .03, 4, 1, , , , , , 2, , , , , , , 2000],
    bark:   [.6, 0, 320, .01, .04, .08, 2, 1.2, -20, , , , , .8, , .2, , , , , -2000],
    meow:   [.4, 0, 520, .04, .12, .15, 1, 1.4, 10, , -250, .12, , , , , , , , , -2500],
    quack:  [.5, 0, 400, , .06, .06, 2, 1, -8, , , , , .4, , .15, , , , , -1800],
    beepboop:[.3, 0, 600, , .18, .02, 5, .5, , , 300, .06, .12],
    ribbit: [.5, 0, 180, , .08, .05, 5, .5, , , , , .02, .3, , .3],
    tweet:  [.3, 0, 2400, .01, .08, .05, 0, 1, 30, , , , .04, , , , , , , .5],
    blub:   [.4, 0, 200, , .02, .05, 0, 1, 25],
    splash: [.7, 0, 300, .01, .1, .4, 4, 1, , , , , , 3, , , , .4, .1, , -2500],
    dig:    [.7, 0, 140, , .03, .15, 4, 1, , , , , , 1, , , , , , , -900],
    sweep:  [.3, 0, 600, .05, .1, .15, 4, 1, , , , , , 2, , , , .6, , , 2500],
    vacuum: [.3, 0, 200, .1, .6, .2, 4, 1, , , , , , 1, , .1, , .7, , , -1800],
    tink:   [.5, 0, 1600, , .01, .2, 0, 1, , , , , , , , , , , .03],
    unlock: [.4, 0, 900, , .01, .04, 1, 1, , , 300, .05],
    tada:   [.4, 0, 523, .01, .1, .3, 1, 1, , , 262, .08, , , , , .05, .6, .05],
    heal:   [.45, 0, 523, .01, .18, .25, 0, 1, , , 262, .09, , , , , .05, .6, .05],
    dice:   [.5, 0, 700, , .01, .03, 4, 1, , , , , .05, 1, , , , , , , 1500],
    coin:   [.45, 0, 1675, , .06, .24, 1, 1.82, , , 837, .06],
    shake:  [.35, 0, 300, , .3, .05, 4, 1, , , , , .06, 2, , , , , , 1, -2000],
    ring:   [.3, 0, 1400, , .5, .05, 0, 1, , , , , .04, , , , , , , 1],
    tick:   [.3, 0, 2000, , .005, .01, 1, 1],
    sparkle:[.3, 0, 2000, .01, .05, .3, 0, 1, , , 1000, .04, .08, , , , .05, .5, .05],
    hum:    [.3, 0, 100, .05, .4, .1, 2, 1, , , , , .05, , , .1, , , , .3, -1000],
    airhorn:[.45, 0, 420, .01, .5, .1, 2, 1, , , , , , , , , , .9, , , -3000],
    fart:   [.6, 0, 90, .02, .3, .1, 2, 1, -2, , , , .03, 1, , , , .8, , .6, -900],
    squawk: [.5, 0, 700, , .15, .1, 2, 1, -15, , , , .03, 1, , , , .8, , .4, -3000],
    buzz:   [.4, 0, 120, , .3, .05, 5, .5, , , , , , .5, , .2],
    snore:  [.4, 0, 80, .3, .3, .4, 4, 1, , , , , , .5, , , , .8, , , -500],
    clank:  [.6, 0, 400, , .02, .3, 3, 1, , , , , , .5, , , , , .05],
    drop:   [.4, 0, 300, , .02, .08, 0, 1, -20],
    rumble: [.8, 0, 50, .3, .8, .6, 4, 1, , , , , , .5, , .2, , .8, , , -400],
    rain:   [.25, 0, 1000, .3, 1.5, .5, 4, 1, , , , , , 4, , , , , , , 1000],
    chime:  [.3, 0, 1500, .01, .05, .6, 0, 1, , , 500, .1, .2, , , , .1, .4, .05],
    wind:   [.35, 0, 300, .3, .6, .5, 4, 1, , , , , , 3, , , , .7, , , -900],
    charge: [.4, 0, 200, .05, .5, .1, 0, 1, 15, , , , .05, , , , , , , .5],
    fire:   [.3, 0, 300, .1, .5, .3, 4, 1, , , , , .03, 3, , .3, , .6, , .8, -2000],
    tock:   [.6, 0, 800, , .01, .06, 0, 1],
    ball:   [.6, 0, 200, , .02, .08, 0, 1, -10, , , , , , , , , , , , -1500],
    pins:   [.8, 0, 300, , .05, .4, 4, 1, , , , , .03, 1, , , , .5, .05, .5, -2500],
    whirr:  [.35, 0, 250, .05, .8, .2, 1, 1, , , , , .06, , , , , , , 1],
    bat:    [.8, 0, 900, , .01, .12, 4, 1, , , , , , 1, , , , , , , 1200],
    clang:  [.45, 0, 1200, , .01, .4, 0, 1, , , 830, .01, , , 40],
    squeak: [.4, 0, 1200, .01, .05, .08, 0, 1, 40],
    punch:  [.8, 0, 120, , .03, .12, 4, 1, -8, , , , , 1, , , , , , , -1200],
    swish:  [.3, 0, 800, .02, .05, .15, 4, 1, , , , , , 2, , , , .5, , , 1800],
    slip:   [.45, 0, 250, .01, .15, .15, 1, 1, 35],
    // ---- social / events ----
    clap:   [.8, 0, 1000, , .01, .06, 4, 1, , , , , , 4, , , , , , , 1500],
    aww:    [.35, 0, 660, .05, .15, .4, 0, 1, , , -110, .15, , , , , .08, .6, .1],
    go:     [.4, 0, 880, , .15, .05, 5, .5],
    tag:    [.5, 0, 900, , .02, .08, 5, .5, 20],
    ko:     [.45, 0, 330, .02, .6, .3, 2, 1, -2.5, , , , , , , , , , , , -1300],
    ghost:  [.3, 0, 700, .3, .5, .5, 0, 1, -3, , , , , , , , .1, .7],
    sneak:  [.45, 0, 147, , .25, .05, 1, 1, , , 49, .12, , , , , , .5, .05, , -1500],
    swipe:  [.4, 0, 500, .01, .05, .12, 4, 1, 30, , , , , 1, , , , , , , 1500],
    coins:  [.4, 0, 1675, , .3, .1, 1, 1.8, , , 837, .06, .08],
    grumble:[.4, 0, 110, .02, .3, .1, 2, 1, , , , , .05, .5, , , , .8, , .5, -800],
    suction:[.5, 0, 180, , .03, .1, 4, 1, 20, , , , , 2, , , , , , , -1200],
    spawn:  [.4, 0, 400, .01, .05, .12, 1, 1.5, 25],
    love:   [.4, 0, 392, .01, .45, .3, 0, 1, , , 98, .06, .07, , , , .08, .6, .05],
    baby:   [.35, 0, 784, .001, .4, .8, 0, 1, , , -196, .15, .15, , , , .15, .3, .02],
    giggle: [.35, 0, 900, .01, .25, .05, 0, 1, , , 200, .05, .07, , , , , , , .6],
  };
  // instruments play a random note from a scale; each has its own voice
  const INSTR = {
    pluck: f => [.5, 0, f, .002, .02, .4, 1, 1.5, , , , , , , , , , .3, .08, , -2500],
    bass:  f => [.6, 0, f / 2, .002, .03, .4, 1, 1.5, , , , , , , , , , .4, .08, , -800],
    drum:  f => Math.random() < .5 ? [.9, 0, 150, , .02, .15, 0, 1, -12, , , , , , , , , , , , -600] : [.5, 0, 200, , .02, .1, 4, 1, , , , , , 1],
    horn:  f => [.35, 0, f, .04, .18, .12, 2, 1, , , , , .06, , , , , , , .2, -2500],
    flute: f => [.35, 0, f * 2, .05, .15, .15, 0, 1, , , , , .07, .05, , , , , , .15],
    sing:  f => [.4, 0, f, .05, .2, .15, 0, 1, , , , , .07, , , , , , , .3],
    bell:  f => [.35, 0, f * 2, .001, .01, .7, 0, 1, , , , , , , , , .1, .2, .05],
    keys:  f => [.4, 0, f, .002, .05, .5, 1, 1, , , , , , , , , , .25, .1, , -3000],
    note:  f => [.4, 0, f, .01, .08, .35, 1, 2, , , , , , , , , .08, .5, .05],
  };
  // musical notes for instruments (C major pentatonic-ish), soft triangle with a short echo
  const NOTES = [262, 294, 330, 392, 440, 523, 587];
  // a little tune memory so instruments wander up and down a scale instead of jumping randomly
  let noteIdx = 3;
  function nextNote() { noteIdx = Math.max(0, Math.min(NOTES.length - 1, noteIdx + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); return NOTES[noteIdx]; }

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
    scribble: ['scratch_001', 'scratch_002', 'scratch_003'],
    page:   ['scroll_001', 'scroll_002'],
    tick:   ['tick_001', 'tick_002'],
    shutter:['switch_001', 'switch_002', 'switch_003'],
    unlock: ['open_001', 'open_002'],
    tada:   ['confirmation_001', 'confirmation_002'],
    drop:   ['drop_001', 'drop_002'],
    dig:    ['impactMining_000', 'impactMining_001', 'impactMining_002'],
    clang:  ['impactMetal_light_000', 'impactMetal_light_001', 'impactMetal_light_002'],
    tink:   ['impactMetal_light_000', 'impactMetal_light_001', 'impactMetal_light_002'],
    clank:  ['impactMetal_heavy_000', 'impactMetal_heavy_001'],
    bell:   ['impactBell_heavy_000', 'impactBell_heavy_001'],
    bat:    ['impactPlank_medium_000', 'impactPlank_medium_001', 'impactPlank_medium_002'],
    pins:   ['impactWood_medium_000', 'impactWood_medium_001', 'impactWood_medium_002'],
    dice:   ['impactWood_medium_000', 'impactWood_medium_001'],
    ball:   ['impactGeneric_light_000', 'impactGeneric_light_001', 'impactGeneric_light_002'],
    tock:   ['impactPlate_light_000', 'impactPlate_light_001', 'impactPlate_light_002'],
    punch:  ['impactPunch_heavy_000', 'impactPunch_heavy_001', 'impactPunch_medium_000', 'impactPunch_medium_001'],
    crash:  ['impactPunch_heavy_000', 'impactWood_heavy_000', 'impactWood_heavy_001'],
  };
  // how often a recording is used instead of the synth version (variety)
  const REC_MIX = { pop: 0.4, glitch: 0.6, tink: 0.7, dice: 0.6, bell: 0 };  // bell: recording only via 'boxbell'
  const VOL = { crash: 1, clang: 0.7, tink: 0.5, clank: 0.8, bell: 0.8, bat: 1, pins: 0.9, ball: 0.7, tock: 0.7, punch: 0.9, dig: 0.8, scribble: 0.5, page: 0.6, tick: 0.5, shutter: 0.7, unlock: 0.7, tada: 0.7, drop: 0.7, dice: 0.7, bonk: 0.8, thud: 0.9, land: 0.6, glass: 0.8, click: 0.5, remove: 0.6, pop: 0.7, glitch: 0.6 };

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
    // ('load' resolves either way so the queue keeps moving)
    const queue = Array.from(names);
    const next = () => { const n = queue.shift(); if (n) load(n, 2).finally(next); };
    for (let i = 0; i < 6; i++) next();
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
    if (name === 'boxbell') { const r = REC.bell.filter(n => samples[n]); if (r.length) { playBuf(samples[r[0]], 0.9 * vol, 1, pan); return; } name = 'ring'; }
    if (INSTR[name]) {
      if (name === 'bell' && Math.random() < 0.15) { const r = REC.bell.filter(n => samples[n]); if (r.length) { playBuf(samples[r[1] || r[0]], 0.5 * vol, 1.5, pan); return; } }
      const f = nextNote();
      playBuf(zbuf(name + f + (name === 'drum' ? Math.random() < .5 : ''), INSTR[name](f)), 0.8 * vol, 1, pan);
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
    names: () => Array.from(new Set(Object.keys(Z).concat(Object.keys(REC), Object.keys(INSTR), ['boxbell']))),
    get loaded() { return Object.keys(samples).length; },
  };
})();
