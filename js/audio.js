/* Tiny synthesized sound effects (no audio files). */
(function () {
  'use strict';
  let ac = null, master = null, enabled = true;
  const last = {};
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.18;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(type, f0, f1, dur, vol = 1, delay = 0) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol = 1, hp = 200) {
    const a = ctx(); if (!a) return;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hp * 10;
    const g = a.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  const S = {
    pop: () => tone('square', 520, 900, 0.08, 0.6),
    remove: () => tone('square', 700, 200, 0.12, 0.5),
    pew: () => tone('square', 1200, 300, 0.12, 0.35),
    zap: () => { tone('sawtooth', 900, 120, 0.2, 0.35); noise(0.15, 0.3, 600); },
    boom: () => { noise(0.6, 1.2, 80); tone('triangle', 160, 30, 0.5, 0.8); },
    small: () => { noise(0.25, 0.6, 120); },
    note: () => { const n = [262, 294, 330, 392, 440, 523, 587][Math.floor(Math.random() * 7)]; tone('triangle', n, n, 0.25, 0.4); },
    bonk: () => tone('square', 220, 90, 0.12, 0.5),
    whoosh: () => noise(0.18, 0.35, 300),
    chute: () => tone('triangle', 300, 600, 0.2, 0.4),
    jet: () => noise(0.3, 0.45, 150),
    glitch: () => { for (let i = 0; i < 4; i++) tone('square', 100 + Math.random() * 1600, 100 + Math.random() * 1600, 0.05, 0.25, i * 0.04); },
    alarm: () => { tone('square', 880, 880, 0.15, 0.4); tone('square', 660, 660, 0.15, 0.4, 0.18); },
    flash: () => tone('sine', 1800, 2400, 0.08, 0.3),
    chomp: () => tone('square', 180, 120, 0.06, 0.4),
    magic: () => { tone('sine', 880, 1760, 0.3, 0.3); tone('sine', 1320, 2640, 0.3, 0.2, 0.05); },
    tele: () => tone('sine', 300, 1500, 0.25, 0.35),
  };
  window.SFX = {
    play(name, minGap = 0.07) {
      if (!enabled || !S[name]) return;
      const now = performance.now() / 1000;
      if (last[name] && now - last[name] < minGap) return;
      last[name] = now;
      try { S[name](); } catch (e) { /* ignore */ }
    },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    unlock() { ctx(); },
  };
})();
