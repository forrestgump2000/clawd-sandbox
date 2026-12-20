/* Clawd Sandbox — main game. Vanilla JS + canvas, no build step. */
(function () {
  'use strict';
  const I = window.ITEMS, SFX = window.SFX;
  const $ = s => document.querySelector(s);
  const cv = $('#room'), ctx = cv.getContext('2d');

  // ---------- helpers ----------
  const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const chance = p => Math.random() < p;
  const hsl = (h, s = 80, l = 60) => `hsl(${((h % 360) + 360) % 360},${s}%,${l}%)`;
  function hexRgb(h) {
    if (!h || h[0] !== '#') return [239, 106, 76];
    if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const x = hexRgb(a), y = hexRgb(b);
    return `rgb(${Math.round(lerp(x[0], y[0], t))},${Math.round(lerp(x[1], y[1], t))},${Math.round(lerp(x[2], y[2], t))})`;
  }
  function darken(h, t) { return mix(h, '#000000', t); }

  const CLASSIC = '#EF6A4C';
  const MAX_CLAWDS = 2500;
  const G = 1700;
  const ODDS_ROGUE = 1 / 500, ODDS_VIRUS = 1 / 1000;

  // ---------- state ----------
  const S = {
    clawds: [], parts: [], fx: [], marks: [], splats: [], plants: [], holes: [], portals: [], projs: [], cracks: [], wallCracks: [],
    selected: new Set(), mode: 'move', time: 0, shake: 0, flash: 0, flashColor: '#fff', glitchT: 0, nextId: 1,
    stats: { spawned: 0, rogue: 0, virus: 0, escaped: 0, exploded: 0 }, escapees: [],
  };

  // ---------- room geometry ----------
  let W = 800, H = 600, DPR = 1;
  const R = {};
  function resize() {
    const r = cv.parentElement.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(200, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    R.backL = W * 0.16; R.backR = W * 0.84; R.backT = H * 0.08; R.backB = H * 0.48;
    R.unit = clamp(Math.min(W / 1000, H / 680), 0.5, 1.5);
    R.frontY = H - 10 * R.unit - 6;
  }
  const footY = z => lerp(R.backB + 14 * R.unit, R.frontY, z);
  const edgeL = y => R.backL * (H - y) / (H - R.backB);
  const edgeR = y => W - (W - R.backR) * (H - y) / (H - R.backB);
  const ceilY = y => R.backT * (H - y) / (H - R.backB);
  const depthScale = z => { const y = footY(z); return R.unit * (edgeR(y) - edgeL(y)) / W * 1.05; };
  function roomX(u, z) { const y = footY(z); const pad = 40 * R.unit; return lerp(edgeL(y) + pad, edgeR(y) - pad, u); }
  function uFromX(x, z) { const y = footY(z); const pad = 40 * R.unit; return (x - edgeL(y) - pad) / (edgeR(y) - edgeL(y) - 2 * pad); }
  function zFromY(y) { return (y - footY(0)) / (footY(1) - footY(0)); }
  function sizeOf(c) {
    let s = c.size * c.sizeFx;
    if (c.powers.has('giant')) s *= 2.2;
    if (c.powers.has('tiny')) s *= 0.5;
    return s;
  }
  function proj(c) {
    const ds = depthScale(c.z);
    const s = ds * sizeOf(c);
    const fy = footY(c.z);
    return { x: roomX(c.u, c.z), fy, y: fy - c.h * ds, s, P: 7.5 * s, ds };
  }
  function hMax(c) { const fy = footY(c.z); return Math.max(0, (fy - ceilY(fy)) / depthScale(c.z) - 60 * sizeOf(c) - 4); }
  const pxPerU = z => { const y = footY(z); return edgeR(y) - edgeL(y) - 80 * R.unit; };

  // ---------- particles & fx ----------
  function addP(o) {
    if (S.parts.length > 4000) S.parts.splice(0, 400);
    S.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 1, max: 1, size: 4, color: '#000', kind: 'sq', drag: 0 }, o, { max: o.life || 1 }));
  }
  function burst(x, y, n, colors, spd = 200, size = 5, g = 400, life = 0.8) {
    for (let i = 0; i < n; i++) {
      const a = rnd(Math.PI * 2), v = rnd(spd * 0.3, spd);
      addP({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, g, life: rnd(life * 0.5, life), size: rnd(size * 0.6, size * 1.3), color: Array.isArray(colors) ? pick(colors) : colors });
    }
  }
  function text(x, y, t, color = '#1a1a1a', size = 14, life = 1.2, vy = -40) {
    addP({ kind: 'txt', x, y, vx: rnd(-10, 10), vy, text: t, color, size, life });
  }
  function addFx(life, draw, layer = 'top') { S.fx.push({ life, max: life, draw, layer }); }
  function poof(x, y, s = 1, color = '#d9d9d9') { burst(x, y, 12, [color, '#ffffff', '#bdbdbd'], 160 * s, 7 * s, -60, 0.5); }
  function ring(x, y, r1, color, life = 0.5, w = 4) {
    addFx(life, (c, k) => { c.strokeStyle = color; c.globalAlpha = k; c.lineWidth = w * k + 1; c.beginPath(); c.arc(x, y, r1 * (1 - k) + 4, 0, Math.PI * 2); c.stroke(); });
  }
  function say(c, t, d = 2) { c.speech = { text: t, t: d }; }
  function toast(msg, ms = 3200) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 500);
  }

  // ---------- Clawd ----------
  function makeClawd(o = {}) {
    const c = {
      id: S.nextId++, u: rnd(0.08, 0.92), z: rnd(0.1, 0.95), h: 0, vu: 0, vz: 0, vh: 0, dir: chance(0.5) ? 1 : -1,
      color: CLASSIC, size: 1, sizeFx: 1, sizeTarget: 1, sizeFxT: 0, powers: new Set(), item: null, ist: null,
      state: 'idle', st: rnd(0.3, 2), target: null, walkT: 0, blinkT: rnd(1, 5), blink: 0, speech: null,
      charred: 0, frozen: 0, invisT: 0, boostT: 0, shieldT: 0, kind: 'normal', t: 0, squash: 0, bob: 0, cd: {},
      trail: [], hist: [], rot: 0, spin: 0, dance: 0, flyH: rnd(60, 200), portalCd: 0, chuteDelay: -1, pose: null, dead: false,
    };
    return Object.assign(c, o);
  }

  function spawn(n = 1, opts = {}) {
    const made = [];
    for (let i = 0; i < n; i++) {
      if (S.clawds.length >= MAX_CLAWDS) { toast(`The room is full! (${MAX_CLAWDS} Clawds max)`); break; }
      const c = makeClawd(opts.at || {});
      let kind = opts.kind;
      if (!kind && !opts.noRoll) {
        const r = Math.random();
        kind = r < ODDS_VIRUS ? 'virus' : r < ODDS_VIRUS + ODDS_ROGUE ? 'rogue' : 'normal';
      }
      c.kind = kind || 'normal';
      if (opts.color) c.color = opts.color;
      if (c.kind === 'rogue') {
        c.rogue = { phase: 'scheme', t: rnd(3, 6), hits: 0 };
        S.stats.rogue++;
        toast('🚨 A ROGUE CLAWD has appeared (1 in 500). It wants out.');
        SFX.play('alarm');
        say(c, '...', 2);
      } else if (c.kind === 'virus') {
        c.virus = { life: rnd(9, 14), age: 0 };
        c.color = '#5FD35B';
        S.stats.virus++;
        toast('☣️ A VIRUS CLAWD has spawned (1 in 1,000). Stand back.');
        SFX.play('glitch');
      }
      S.clawds.push(c);
      S.stats.spawned++;
      const p = proj(c);
      poof(p.x, p.y - 20 * p.s, p.s);
      c.vh = 260; c.state = 'air';
      made.push(c);
    }
    SFX.play('pop');
    return made;
  }

  function removeClawd(c, silent) {
    if (c.dead) return;
    c.dead = true;
    S.selected.delete(c);
    S.portals = S.portals.filter(p => p.owner !== c);
    for (const o of S.clawds) if (o.carriedBy === c) { o.carriedBy = null; o.state = 'air'; }
    if (!silent) { const p = proj(c); poof(p.x, p.y - 20 * p.s, p.s, c.color); SFX.play('remove'); }
  }

  // ---------- items on clawds ----------
  function giveItem(c, item) {
    S.portals = S.portals.filter(p => p.owner !== c);
    c.item = item;
    const A = item ? ANIM[item.base.anim] : null;
    c.ist = item ? { using: false, cd: rnd(0.3, 1.5), ut: 0, dur: (A && A.dur) || 1 } : null;
    if (item && A && A.equip) A.equip(c, c.ist);
  }

  function itemPx(c, P) { return P * 0.5 * (c.item.mod.scale || 1); }

  // where the hand is, in clawd units relative to feet-centre (facing right)
  function handUnits(armUp) { return { x: 5.5, y: -5.5 - armUp }; }

  function handScreen(c) {
    const p = proj(c), pose = c.pose || { armUp: 0 };
    const h = handUnits(pose.armUp || 0);
    return { x: p.x + (h.x + (pose.dx || 0)) * p.P * c.dir, y: p.y + (h.y + (pose.dy || 0)) * p.P, P: p.P, p };
  }
  function tipScreen(c) {
    if (!c.item) return handScreen(c);
    const hs = handScreen(c), pose = c.pose || {};
    const tp = I.T[c.item.base.tpl], px = itemPx(c, hs.P) * (pose.scale || 1);
    let lx, ly;
    if (tp.horiz) { lx = (tp.g[0].length - tp.grip[0]) * px; ly = 0; } else { lx = 0; ly = -(tp.grip[1] + 0.5) * px; }
    const a = pose.ang || 0;
    const rx = lx * Math.cos(a) - ly * Math.sin(a), ry = lx * Math.sin(a) + ly * Math.cos(a);
    if (pose.abs) return { x: hs.p.x + pose.abs.x * hs.P * c.dir, y: hs.p.y + pose.abs.y * hs.P, P: hs.P };
    return { x: hs.x + rx * c.dir, y: hs.y + ry, P: hs.P };
  }
  function itemColor(item, slot = 'a') {
    const m = item.mod;
    if (m.a === 'rainbow' || m.a === 'holo') return hsl(rnd(360), 85, 60);
    if (slot === 'a' && m.a) return m.a;
    return item.base.pal[slot];
  }
  function nearby(c, r, filter) {
    const out = [];
    for (const o of S.clawds) {
      if (o === c || o.dead) continue;
      if (Math.abs(o.u - c.u) < r && Math.abs(o.z - c.z) < r * 1.2 && (!filter || filter(o))) out.push(o);
    }
    return out;
  }
  function knock(o, dir, power = 500) {
    if (o.shieldT > 0 || o.powers.has('shield')) { const p = proj(o); ring(p.x, p.y - 24 * p.s, 50 * p.s, '#56CCF2', 0.4); return; }
    if (o.state === 'held') return;
    o.state = 'air'; o.vh = power * rnd(0.8, 1.2); o.vu = dir * rnd(0.15, 0.35); o.spin = dir * rnd(5, 10);
    o.carriedBy = null;
    if (chance(0.35)) say(o, pick(['oof', 'hey!', 'whoa', 'ow', '!!']), 1);
    if (chance(0.25)) o.chuteDelay = rnd(0.3, 0.6);
  }
  function explodeAt(x, y, z, radius, power, colors) {
    burst(x, y, 60, colors || ['#F2994A', '#F2C94C', '#E84A5F', '#333333', '#ffffff'], radius * 4, 9, 300, 1.0);
    burst(x, y, 20, ['#9a9a9a', '#cfcfcf'], radius * 1.5, 14, -80, 1.4);
    ring(x, y, radius * 1.6, '#F2994A', 0.5, 8);
    S.shake = Math.max(S.shake, 12); S.flash = 0.6; S.flashColor = '#FFF3C4';
    SFX.play('boom');
    for (const o of S.clawds) {
      if (o.dead) continue;
      const p = proj(o);
      const d = Math.hypot(p.x - x, p.y - 20 * p.s - y);
      if (d < radius * 1.4 && Math.abs(o.z - z) < 0.35) {
        knock(o, p.x < x ? -1 : 1, power * (1 - d / (radius * 1.6)) + 200);
        if (!(o.shieldT > 0 || o.powers.has('shield'))) o.charred = Math.max(o.charred, 3);
      }
    }
  }

  // ---- floor / wall decorations ----
  function addMark(u1, z1, u2, z2, color, w) {
    if (S.marks.length > 4000) S.marks.splice(0, 200);
    S.marks.push({ u1, z1, u2, z2, color, w, life: 40 });
  }
  function addSplat(u, yf, color, r) {
    if (S.splats.length > 400) S.splats.shift();
    const blobs = [];
    for (let i = 0; i < 6; i++) blobs.push([rnd(-1, 1), rnd(-1, 1), rnd(0.3, 0.7)]);
    S.splats.push({ u, yf, color, r, blobs, life: 60 });
  }

  // ---------- animation archetypes ----------
  const sin = Math.sin, PI = Math.PI;
  const ANIM = {
    write: {
      period: [0.5, 2], dur: 3, move: true,
      start(c, s) { c.state = 'walk'; c.target = { u: clamp(c.u + rnd(-0.15, 0.15), 0.03, 0.97), z: clamp(c.z + rnd(-0.12, 0.12), 0, 1) }; s.last = null; },
      update(c, dt, s) {
        const tip = tipScreen(c);
        const z = clamp(c.z + 0.012, 0, 1);
        const pt = { u: uFromX(tip.x, z) + rnd(-0.004, 0.004), z: z + rnd(-0.01, 0.01) };
        const col = c.item.base.tpl === 'pencil' && c.item.base.name === 'Pencil' ? '#3a3a3a' : itemColor(c.item, c.item.base.name === 'Chalk' ? 'a' : 'd');
        if (s.last) addMark(s.last.u, s.last.z, pt.u, pt.z, c.item.base.name === 'Chalk' ? '#bdbdbd' : col, c.item.base.name === 'Highlighter' ? 5 : 2.5);
        s.last = pt;
      },
      pose(c, s) { return s.using ? { ang: 2.5 + sin(s.ut * 30) * 0.25, armUp: -0.5 } : { ang: 0.3 }; },
    },
    paint: {
      period: [1, 3], dur: 2.5,
      update(c, dt, s) {
        s.k = (s.k || 0) + dt;
        if (s.k > 0.3) {
          s.k = 0;
          const col = c.item.base.tpl === 'bucket' ? itemColor(c.item, 'a') : itemColor(c.item, 'b');
          const tip = tipScreen(c);
          addP({ x: tip.x, y: tip.y, vx: rnd(-60, 60), vy: rnd(-260, -120), g: 300, size: 5, color: col, life: 0.6 });
          if (chance(0.45)) addSplat(clamp(c.u + rnd(-0.08, 0.08), 0, 1), rnd(0.15, 0.95), col, rnd(5, 12) * R.unit);
        }
      },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 9) * 0.9, armUp: 1 } : { ang: 0.3 }; },
    },
    swing: {
      period: [0.7, 2.5], dur: 0.45,
      start(c, s) { s.hit = false; SFX.play('whoosh'); },
      update(c, dt, s) {
        if (!s.hit && s.ut > 0.2) {
          s.hit = true;
          const tip = tipScreen(c);
          for (let i = 0; i < 5; i++) addP({ x: tip.x, y: tip.y, vx: c.dir * rnd(40, 120), vy: rnd(-40, 40), size: 4, color: '#d0d0d0', life: 0.25 });
          for (const o of nearby(c, 0.09 * sizeOf(c), o => (o.u - c.u) * c.dir > 0)) { knock(o, c.dir, 450); SFX.play('bonk'); }
        }
      },
      pose(c, s) { if (!s.using) return { ang: 0.35 }; const k = s.ut / s.dur; return { ang: -1.8 + 3.6 * (1 - (1 - k) * (1 - k)), armUp: 1 - k }; },
    },
    smash: {
      period: [1, 3], dur: 0.7,
      start(c, s) { s.hit = false; },
      update(c, dt, s) {
        if (!s.hit && s.ut > 0.42) {
          s.hit = true;
          const p = proj(c);
          const x = p.x + c.dir * 10 * p.P, y = p.fy;
          burst(x, y, 12, ['#cfcfcf', '#e6e6e6', '#bdbdbd'], 150, 6, 200, 0.6);
          for (let i = 0; i < 3; i++) addP({ kind: 'txt', text: '*', x: x + rnd(-20, 20), y: y - 20, vx: rnd(-40, 40), vy: -80, size: 18, color: '#F2C94C', life: 0.6 });
          S.shake = Math.max(S.shake, 4 * p.s);
          SFX.play('bonk');
          if (c.item.base.name === 'Frying Pan' || c.item.base.name === 'Squeaky Hammer') text(x, y - 40, c.item.base.name === 'Frying Pan' ? 'BONK' : 'squeak!', '#1a1a1a', 16);
          if (c.item.base.name === 'Ban Hammer') text(x, y - 40, 'BANNED', '#E84A5F', 16);
          for (const o of nearby(c, 0.1 * sizeOf(c), o => (o.u - c.u) * c.dir > 0)) knock(o, c.dir, 350);
        }
      },
      pose(c, s) {
        if (!s.using) return { ang: 0.3 };
        const k = s.ut;
        if (k < 0.35) return { ang: lerp(0.3, -2.4, k / 0.35), armUp: 2 };
        if (k < 0.45) return { ang: lerp(-2.4, 1.7, (k - 0.35) / 0.1), armUp: 0 };
        return { ang: 1.7, armUp: 0, dy: 0.5 };
      },
    },
    magic: {
      period: [1.5, 4], dur: 1.4,
      start() { SFX.play('magic'); },
      update(c, dt, s) {
        const tip = tipScreen(c);
        if (c.item.base.param === 'bubble') {
          if (chance(dt * 12)) addP({ kind: 'bubble', x: tip.x, y: tip.y, vx: rnd(-30, 30) + c.dir * 40, vy: rnd(-60, -20), size: rnd(5, 12), color: '#56CCF2', life: 2 });
          return;
        }
        if (chance(dt * 30)) addP({ kind: 'star', x: tip.x, y: tip.y, vx: rnd(-60, 60), vy: rnd(-80, 20), g: 60, size: rnd(3, 6), color: pick(['#F2C94C', '#C9A0FF', '#FF9BD2', '#7DF9FF', '#ffffff']), life: 0.9 });
      },
      end(c) {
        if (c.item.base.param === 'bubble') return;
        const others = nearby(c, 0.3);
        const o = others.length ? pick(others) : c;
        const p = proj(o);
        burst(p.x, p.y - 24 * p.s, 16, ['#F2C94C', '#C9A0FF', '#ffffff'], 140, 4, 0, 0.7);
        const r = Math.random();
        if (r < 0.3) o.color = hsl(rnd(360), 75, 62);
        else if (r < 0.5) { o.sizeTarget = pick([0.5, 1.7]); o.sizeFxT = 6; }
        else if (r < 0.7) { o.state = 'air'; o.vh = 700; o.chuteDelay = 0.6; }
        else if (r < 0.85) o.invisT = 4;
        else o.dance = 4;
        if (o !== c) say(o, pick(['!?', 'whoa', 'ooh', '✨']), 1.2);
      },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 10) * 0.7, armUp: 1 } : { ang: 0.2 }; },
    },
    shoot: {
      period: [1, 3], dur: 0.5,
      start(c, s) {
        const tip = tipScreen(c), mode = c.item.base.param, z = c.z;
        if (mode === 'confetti') {
          for (let i = 0; i < 40; i++) addP({ x: tip.x, y: tip.y, vx: c.dir * rnd(100, 420), vy: rnd(-320, 40), g: 400, drag: 1.5, size: rnd(3, 6), color: hsl(rnd(360), 85, 60), life: rnd(1, 1.8) });
          SFX.play('pop'); return;
        }
        if (['laser', 'shrink', 'grow', 'freeze', 'color'].includes(mode)) {
          SFX.play('pew');
          let best = null, bd = 1e9;
          for (const o of S.clawds) {
            if (o === c || o.dead || Math.abs(o.z - z) > 0.08) continue;
            const p = proj(o); const dx = (p.x - tip.x) * c.dir;
            if (dx > 0 && dx < bd && tip.y > p.y - 50 * p.s && tip.y < p.y + 6) { bd = dx; best = o; }
          }
          const x2 = best ? proj(best).x : (c.dir > 0 ? W + 20 : -20);
          const col = { laser: '#E84A5F', shrink: '#9B51E0', grow: '#6FCF97', freeze: '#56CCF2', color: hsl(rnd(360), 90, 60) }[mode];
          const x1 = tip.x, y1 = tip.y;
          addFx(0.25, (g, k) => { g.globalAlpha = k; g.fillStyle = col; g.fillRect(Math.min(x1, x2), y1 - 3, Math.abs(x2 - x1), 6); g.fillStyle = '#fff'; g.fillRect(Math.min(x1, x2), y1 - 1, Math.abs(x2 - x1), 2); });
          if (best) {
            const p = proj(best);
            burst(p.x, y1, 10, [col, '#ffffff'], 120, 5, 100, 0.4);
            if (mode === 'laser') { best.charred = 2.5; knock(best, c.dir, 250); }
            if (mode === 'shrink') { best.sizeTarget = 0.45; best.sizeFxT = 10; say(best, 'eep!', 1); }
            if (mode === 'grow') { best.sizeTarget = 1.9; best.sizeFxT = 10; say(best, 'WHOA', 1); }
            if (mode === 'freeze') best.frozen = 4;
            if (mode === 'color') best.color = col.startsWith('hsl') ? hsl(rnd(360), 75, 62) : col;
          }
          return;
        }
        SFX.play('pew');
        const col = { water: '#56CCF2', dart: '#F2994A', bubble: '#BFEFFF', paint: hsl(rnd(360), 80, 55) }[mode] || '#333';
        S.projs.push({ x: tip.x, y: tip.y, vx: c.dir * (mode === 'bubble' ? 160 : 600), vy: mode === 'bubble' ? -10 : 0, z, kind: mode, color: col, life: mode === 'bubble' ? 4 : 2, owner: c });
      },
      pose(c, s) { return s.using ? { ang: -0.05, armUp: 0, dx: s.ut < 0.1 ? -0.5 : 0 } : { ang: 0.4 }; },
    },
    eat: {
      period: [2, 5], dur: 2.2,
      tick(c, dt, s) { if (s.regen > 0) s.regen -= dt; },
      start(c, s) { if (s.regen > 0) { s.ut = s.dur; return; } s.bites = 0; s.next = 0.6; },
      update(c, dt, s) {
        if (s.regen > 0) return;
        if (s.ut > s.next && s.bites < 3) {
          s.bites++; s.next += 0.55;
          const p = proj(c);
          burst(p.x + c.dir * 2 * p.P, p.y - 6 * p.P, 6, [itemColor(c.item, 'a'), itemColor(c.item, 'b')], 80, 3, 400, 0.5);
          if (s.bites === 1) text(p.x, p.y - 9 * p.P, 'nom', '#1a1a1a', 13);
          SFX.play('chomp');
          if (s.bites === 3) { s.regen = rnd(2, 4); text(p.x, p.y - 10 * p.P, pick(['yum!', 'burp', 'delish', 'more?']), '#1a1a1a', 13, 1.4); }
        }
      },
      pose(c, s) {
        if (s.regen > 0) return { hide: true, ang: 0 };
        return s.using ? { ang: -0.3, armUp: 1, dx: -2.5, scale: 1 - (s.bites || 0) * 0.28 } : { ang: 0.1 };
      },
    },
    drink: {
      period: [2, 5], dur: 1.8,
      update(c, dt, s) {
        if (chance(dt * 10)) { const t = tipScreen(c); addP({ kind: 'bubble', x: t.x, y: t.y, vx: rnd(-10, 10), vy: -40, size: rnd(2, 4), color: '#ffffff', life: 0.6 }); }
      },
      end(c) {
        const p = proj(c), m = c.item.base.param;
        const fx = m === 'mystery' ? pick(['color', 'grow', 'shrink', 'invis', 'jump', 'boost']) : m;
        if (fx === 'color') { c.color = hsl(rnd(360), 75, 62); burst(p.x, p.y - 24 * p.s, 14, [c.color, '#fff'], 120, 4, 0, 0.6); }
        else if (fx === 'grow') { c.sizeTarget = 1.8; c.sizeFxT = 8; }
        else if (fx === 'shrink') { c.sizeTarget = 0.5; c.sizeFxT = 8; }
        else if (fx === 'invis') c.invisT = 6;
        else if (fx === 'jump') { c.state = 'air'; c.vh = 800; }
        else if (fx === 'boost') c.boostT = 4;
        else if (/Coffee|Soda|Cocoa/.test(c.item.base.name)) { c.boostT = 4; text(p.x, p.y - 10 * p.P, 'ZOOM', '#1a1a1a', 13); }
        else text(p.x, p.y - 10 * p.P, 'ahh', '#1a1a1a', 13);
      },
      pose(c, s) { return s.using ? { ang: -2.0, armUp: 1, dx: -2 } : { ang: 0.1 }; },
    },
    music: {
      period: [0.5, 2], dur: 3,
      update(c, dt, s) {
        s.k = (s.k || 0) + dt;
        if (s.k > 0.28) {
          s.k = 0;
          const t = tipScreen(c);
          addP({ kind: 'txt', text: pick(['♪', '♫', '♪']), x: t.x, y: t.y, vx: rnd(-30, 30), vy: -70, size: 18, color: hsl(rnd(360), 70, 50), life: 1.4, wave: true });
          SFX.play('note', 0.18);
        }
      },
      pose(c, s) {
        const tpl = c.item.base.tpl;
        const bob = s.using ? -Math.abs(sin(s.ut * 8)) * 0.6 : 0;
        if (tpl === 'guitar') return { ang: s.using ? 1.15 + sin(s.ut * 16) * 0.05 : 0.4, armUp: 0, dx: -2, dy: 1, bob };
        if (tpl === 'horn') return { ang: s.using ? -0.1 : 0.4, dx: -3, dy: -1, armUp: 1, bob };
        if (tpl === 'mic') return { ang: s.using ? -0.6 : 0.2, dx: -2, armUp: 1, bob };
        if (tpl === 'drum') return { ang: 0, dy: 1.5, dx: -1, bob };
        return { ang: s.using ? sin(s.ut * 14) * 0.5 : 0.2, armUp: s.using ? 1 : 0, bob };
      },
    },
    read: {
      period: [2, 5], dur: 4,
      update(c, dt, s) {
        if (chance(dt * 0.8)) { const p = proj(c); text(p.x, p.y - 10 * p.P, pick(['?', '!', 'hmm', '...', 'ooh']), '#1a1a1a', 13); }
      },
      end(c) {
        if (chance(0.35)) {
          const p = proj(c), x = p.x, y = p.y - 12 * p.P, P = p.P * 0.6;
          addFx(1.5, (g, k) => {
            g.globalAlpha = Math.min(1, k * 3);
            g.fillStyle = '#F2C94C'; g.fillRect(x - 2 * P, y - 4 * P, 4 * P, 4 * P); g.fillRect(x - 1 * P, y - 5 * P, 2 * P, 6 * P);
            g.fillStyle = '#9aa0a6'; g.fillRect(x - 1 * P, y + 1 * P, 2 * P, P);
          });
          text(x, y - 40, 'aha!', '#1a1a1a', 13);
        }
      },
      pose(c, s) { return s.using ? { ang: 0, dx: -3, dy: 0.5, armUp: 1 } : { ang: 0.1 }; },
    },
    photo: {
      period: [2, 6], dur: 1.2,
      start(c, s) { s.f = false; },
      update(c, dt, s) {
        if (!s.f && s.ut > 0.8) {
          s.f = true;
          const t = tipScreen(c);
          if (c.item.base.tpl === 'camera') {
            SFX.play('flash');
            addFx(0.35, (g, k) => { g.globalAlpha = k * 0.85; g.fillStyle = '#fff'; g.beginPath(); g.arc(t.x, t.y, (1 - k) * 160 + 20, 0, PI * 2); g.fill(); g.globalAlpha = k * 0.3; g.strokeStyle = '#F2C94C'; g.lineWidth = 3; g.stroke(); });
            for (const o of nearby(c, 0.25)) { o.blink = 0.4; if (chance(0.3)) say(o, pick(['cheese!', 'my eyes', '✌']), 1); }
          } else {
            say(c, pick(['lol', 'brb', 'omg', 'new pfp', 'posting this', 'who up', 'k']), 1.5);
          }
        }
      },
      pose(c, s) { return s.using ? (c.item.base.tpl === 'camera' ? { ang: 0, dx: -1.5, dy: -1, armUp: 1 } : { ang: -0.2, armUp: 2, dx: -1 }) : { ang: 0.2 }; },
    },
    type: {
      period: [2, 5], dur: 3.5,
      update(c, dt, s) {
        if (chance(dt * 6)) {
          const p = proj(c);
          const set = c.item.base.tpl === 'controller' ? ['GG', '+1UP', 'COMBO!', 'A+B', 'pew'] : c.item.base.param === 'clone' ? ['BZZT', '01', '>>'] : ['0', '1', '{}', '</>', ';', '()', '=>', 'npm i'];
          text(p.x + rnd(-20, 20), p.y - 6 * p.P, pick(set), c.item.base.tpl === 'controller' ? '#9B51E0' : '#2E8B57', 11, 1);
        }
      },
      end(c, s) {
        if (c.item.base.param === 'clone' && S.clawds.length < 400) {
          s.clones = (s.clones || 0) + 1;
          if (s.clones <= 4) {
            const k = spawn(1, { noRoll: true, at: { u: clamp(c.u + c.dir * 0.06, 0.02, 0.98), z: c.z } })[0];
            if (k) { k.color = c.color; k.powers = new Set([...c.powers].filter(p => p !== 'clone')); say(k, 'hi me', 1.5); }
          }
        }
      },
      pose(c, s) { return s.using ? { ang: 0, dx: -2.5, dy: 1.5, armUp: 0 } : { ang: 0.1 }; },
    },
    juggle: {
      period: [0.5, 2], dur: 3,
      end(c) {
        const targets = nearby(c, 0.35);
        if (targets.length && chance(0.4)) {
          const o = pick(targets), t = tipScreen(c), p = proj(o);
          const T = 0.8, vx = (p.x - t.x) / T, vy = (p.y - 20 * p.s - t.y - 0.5 * 900 * T * T) / T;
          S.projs.push({ x: t.x, y: t.y, vx, vy, g: 900, z: o.z, kind: 'thrown', item: c.item, P: t.P, life: T + 0.05, owner: c, target: o });
          c.ist.regenThrow = 1.2;
        }
      },
      tick(c, dt, s) { if (s.regenThrow > 0) s.regenThrow -= dt; },
      pose(c, s) {
        if (s.regenThrow > 0) return { hide: true };
        if (!s.using) return { ang: 0 };
        const k = s.ut * 2.2;
        return { abs: { x: sin(k * PI) * 2.5 * c.dir, y: -9 - Math.abs(sin(k * PI * 2)) * 6 }, armUp: Math.floor(k * 2) % 2 ? 2 : 0, ang: s.ut * 8 };
      },
    },
    pet: {
      period: [2, 5], dur: 1.2,
      equip(c, s) { s.pu = -c.dir * 0.05; s.hop = 0; },
      tick(c, dt, s) { s.pu = lerp(s.pu, -c.dir * 0.05, dt * 3); s.hop += dt; },
      start(c) { const p = proj(c); addP({ kind: 'txt', text: '♥', x: p.x - c.dir * 6 * p.P, y: p.y - 8 * p.P, vy: -50, size: 16, color: '#E84A5F', life: 1 }); },
      pose() { return { hide: true }; },
    },
    float: {
      period: [2, 5], dur: 2.5,
      pose(c) { return c.item.base.tpl === 'kite' ? { ang: 0.3 + sin(S.time * 2) * 0.15, armUp: 2, dx: 3, dy: -9 } : { ang: sin(S.time * 2) * 0.12, armUp: 2, dy: -3 }; },
    },
    umbrella: {
      period: [3, 7], dur: 4,
      update(c, dt, s) {
        const p = proj(c);
        const cx = p.x - c.dir * 2.5 * p.P * 0 + 0, top = p.y - 30 * p.P;
        if (chance(dt * 30)) addP({ x: cx + rnd(-6, 6) * p.P, y: top + 4 * p.P, vx: 0, vy: 380, size: 3, color: '#56CCF2', life: (13 * p.P) / 380 });
        s.cloud = { x: cx, y: top, P: p.P };
      },
      pose() { return { ang: 0, armUp: 2, dx: -5, dy: -2 }; },
      draw(g, c, s) {
        if (!s.using || !s.cloud) return;
        const { x, y, P } = s.cloud;
        g.fillStyle = '#b8bec6';
        g.fillRect(x - 5 * P, y, 10 * P, 3 * P); g.fillRect(x - 3 * P, y - 2 * P, 5 * P, 2 * P); g.fillRect(x - 6 * P, y + P, 12 * P, 2 * P);
      },
    },
    wave: {
      period: [1, 3], dur: 2.5,
      start(c) { if (c.item.base.tpl === 'sign' && c.item.base.param) say(c, c.item.base.param, 2.4); else if (chance(0.5)) say(c, pick(['woo!', 'yay', 'go go go', 'hi!']), 1.4); },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 8) * 0.5, armUp: 1 } : { ang: 0.15 }; },
    },
    light: {
      period: [2, 5], dur: 2,
      tick(c, dt) {
        if (c.item.base.tpl === 'torch' || c.item.base.name === 'Sparkler') {
          if (chance(dt * 20)) { const t = tipScreen(c); addP({ x: t.x + rnd(-3, 3), y: t.y, vx: rnd(-15, 15), vy: rnd(-90, -40), size: rnd(2, 5), color: pick(['#F2994A', '#F2C94C', '#E84A5F']), life: 0.5 }); }
        }
      },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 5) * 0.6, armUp: 1 } : { ang: c.item.base.param === 'beam' ? 1.45 : 0.15 }; },
      draw(g, c) {
        const t = tipScreen(c);
        if (c.item.base.param === 'beam') {
          const a = (c.pose.ang || 0) - PI / 2, len = 260 * t.P / 6;
          g.save(); g.translate(t.x, t.y); g.scale(c.dir, 1); g.rotate(a + PI / 2 - PI / 2);
          g.globalAlpha = 0.18; g.fillStyle = '#F2E14C';
          g.beginPath(); g.moveTo(0, 0); g.lineTo(len, -len * 0.25); g.lineTo(len, len * 0.25); g.closePath(); g.fill(); g.restore();
          return;
        }
        const r = 50 * t.P / 6 * (1 + sin(S.time * 12) * 0.05);
        const grd = g.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
        grd.addColorStop(0, 'rgba(255,230,120,0.45)'); grd.addColorStop(1, 'rgba(255,230,120,0)');
        g.fillStyle = grd; g.fillRect(t.x - r, t.y - r, r * 2, r * 2);
      },
    },
    disco: {
      period: [1, 3], dur: 5,
      update(c, dt) { for (const o of nearby(c, 0.3)) o.dance = 0.5; c.dance = 0.5; if (chance(dt * 3)) SFX.play('note', 0.2); },
      pose() { return { ang: 0, armUp: 2, dy: -2 }; },
      draw(g, c, s) {
        if (!s.using) return;
        const t = tipScreen(c);
        for (let i = 0; i < 10; i++) {
          const a = S.time * 1.5 + i * 0.63, d = 60 + (i % 3) * 70;
          const x = t.x + Math.cos(a) * d * t.P / 6, y = t.y + 120 * t.P / 6 + Math.sin(a) * d * 0.4 * t.P / 6;
          g.globalAlpha = 0.35; g.fillStyle = hsl(i * 36 + S.time * 100, 90, 60);
          const sz = 8 * t.P / 6; g.fillRect(x - sz, y - sz / 2, sz * 2, sz);
        }
        g.globalAlpha = 1;
      },
    },
    portal: {
      period: [3, 7], dur: 6, move: true,
      equip(c) {
        const col = c.item;
        const a = { u: clamp(c.u - 0.2, 0.05, 0.95), z: clamp(c.z - 0.1, 0.05, 1), owner: c, item: col, born: S.time };
        const b = { u: clamp(c.u + 0.3 > 0.95 ? c.u - 0.45 : c.u + 0.3, 0.05, 0.95), z: clamp(rnd(0.1, 0.9), 0, 1), owner: c, item: col, born: S.time };
        a.pair = b; b.pair = a;
        S.portals.push(a, b);
        SFX.play('tele');
      },
      start(c, s) {
        const mine = S.portals.filter(p => p.owner === c);
        if (!mine.length) { s.ut = s.dur; return; }
        s.tgt = pick(mine); c.state = 'walk'; c.target = { u: s.tgt.u, z: s.tgt.z };
      },
      update(c, dt, s) { if (s.tgt && c.state !== 'walk') { c.state = 'walk'; c.target = { u: s.tgt.u, z: s.tgt.z }; } },
      pose(c) { return { ang: 0, dy: 0.5, scale: 0.6 }; },
    },
    ride: {
      period: [1, 4], dur: 2,
      tick(c, dt, s) {
        const m = c.item.base.param;
        if (m === 'pogo' && c.h <= 0 && (c.state === 'idle' || c.state === 'walk' || c.state === 'use')) {
          c.state = 'air'; c.vh = 430; c.pogo = true; c.vu = (c.target ? Math.sign(c.target.u - c.u) : 0) * 0.08;
        }
        if (m === 'hover' && chance(dt * 15)) { const p = proj(c); addP({ x: p.x + rnd(-4, 4) * p.P, y: p.y + 2, vy: 40, size: 3, color: '#7DF9FF', life: 0.4 }); }
        if (m === 'ufo' && s.using && chance(dt * 10)) { const p = proj(c); addP({ x: p.x + rnd(-3, 3) * p.P, y: p.y + 6 * p.P, vy: -60, size: 3, color: '#B6F03C', life: 0.5 }); }
      },
      start(c, s) {
        const m = c.item.base.param;
        if (m === 'rocket') { c.state = 'air'; c.vh = 600; c.rocketT = 0.9; s.ut = s.dur; SFX.play('jet'); say(c, pick(['3..2..1..', 'LIFTOFF', 'to the moon']), 1); }
        else if (m === 'skate' || m === 'hover') { c.state = 'air'; c.vh = 380; c.spin = c.dir * 0; s.flip = true; SFX.play('whoosh'); }
      },
      pose(c, s) { return { hide: c.item.base.param !== 'rocket' || !!c.rocketT, ang: 0 }; },
    },
    jet: { period: [3, 7], dur: 0.2, start(c) { startJet(c); }, pose() { return { ang: 0.2 }; } },
    chute: {
      period: [3, 7], dur: 0.2,
      start(c) { c.state = 'air'; c.vh = 1150; c.chuteDelay = 0.75; say(c, 'geronimo!', 1); SFX.play('whoosh'); },
      pose() { return { ang: 0.1, scale: 0.5 }; },
    },
    explode: {
      period: [4, 9], dur: 3,
      start(c, s) {
        const m = c.item.base.param;
        s.dur = m === 'bomb' ? 3 : m === 'stink' ? 2 : 0.6;
        if (m === 'bomb') say(c, pick(['uh oh', 'hmm...', 'is this safe?', 'oh no']), 1.5);
      },
      update(c, dt, s) {
        if (c.item.base.param === 'bomb' && chance(dt * 30)) { const t = tipScreen(c); addP({ x: t.x, y: t.y, vx: rnd(-60, 60), vy: rnd(-80, 0), g: 100, size: 3, color: pick(['#F2C94C', '#F2994A', '#fff']), life: 0.3 }); }
      },
      end(c) {
        const m = c.item.base.param, t = tipScreen(c), p = proj(c);
        if (m === 'bomb') { explodeAt(t.x, t.y, c.z, 70 * p.s * (c.item.mod.scale || 1), 700); c.charred = 3; S.stats.exploded++; }
        else if (m === 'stink') {
          for (let i = 0; i < 20; i++) addP({ kind: 'cloud', x: t.x + rnd(-30, 30), y: t.y + rnd(-20, 10), vx: rnd(-20, 20), vy: rnd(-20, -5), size: rnd(10, 22), color: '#9BD35A', life: 2.5 });
          for (const o of nearby(c, 0.3)) { o.state = 'walk'; o.target = { u: clamp(o.u + Math.sign(o.u - c.u || 1) * 0.3, 0.02, 0.98), z: o.z }; o.boostT = 1.5; say(o, pick(['ew', 'EWW', 'who did that']), 1.4); }
        } else if (m === 'firework') {
          S.projs.push({ x: t.x, y: t.y, vx: rnd(-30, 30), vy: -700, g: 200, z: c.z, kind: 'firework', color: '#F2C94C', life: 0.9, owner: c });
          SFX.play('whoosh');
        } else {
          for (let i = 0; i < 50; i++) addP({ x: t.x, y: t.y, vx: rnd(-200, 200), vy: rnd(-450, -150), g: 500, drag: 1.2, size: rnd(3, 6), color: hsl(rnd(360), 85, 60), life: rnd(1, 2) });
          text(t.x, t.y - 20, 'pop!', '#1a1a1a', 14); SFX.play('pop');
        }
      },
      pose(c, s) { return s.using ? { ang: 0, armUp: 1, dx: -1 } : { ang: 0.1 }; },
    },
    wear: {
      period: [2, 5], dur: 3,
      update(c, dt, s) {
        if (c.item.base.param === 'dance') { c.dance = 0.3; if (chance(dt * 3)) { const p = proj(c); addP({ kind: 'txt', text: '♪', x: p.x + rnd(-30, 30), y: p.y - 9 * p.P, vy: -50, size: 16, color: '#1a1a1a', life: 1 }); } }
        else if (chance(dt * 0.6)) say(c, pick(['looking good', 'fancy', 'drip', 'B)']), 1.2);
      },
      pose() { return { worn: true }; },
    },
    shield: {
      period: [3, 7], dur: 3,
      start(c) { c.shieldT = 3; },
      pose(c, s) { return { ang: 0, dx: -0.5, armUp: s.using ? 1 : 0, scale: 1 }; },
    },
    grow: {
      period: [2, 6], dur: 2,
      update(c, dt, s) {
        if (c.item.base.tpl === 'can' && chance(dt * 30)) { const t = tipScreen(c); addP({ x: t.x, y: t.y, vx: c.dir * rnd(30, 70), vy: rnd(0, 40), g: 600, size: 3, color: '#56CCF2', life: 0.6 }); }
      },
      end(c) {
        const z = clamp(c.z + 0.02, 0, 1), u = clamp(c.u + c.dir * 0.05, 0.02, 0.98);
        if (c.item.base.tpl === 'can') {
          let grew = false;
          for (const pl of S.plants) if (Math.abs(pl.u - u) < 0.1 && Math.abs(pl.z - z) < 0.1) { pl.target = Math.min(pl.target + 0.5, 3); grew = true; }
          if (!grew) plant(u, z, pick(I.list.filter(it => it.base.anim === 'grow' && it.base.tpl !== 'can' && !it.mod.name)));
        } else plant(u, z, c.item);
      },
      pose(c, s) { return s.using ? { ang: c.item.base.tpl === 'can' ? 0.6 : 0.8, dy: 1, armUp: 0 } : { ang: 0.1 }; },
    },
    fish: {
      period: [2, 4], dur: 4,
      start(c, s) { const p = proj(c); s.bob = { x: p.x + c.dir * 14 * p.P, y: p.fy + 4 }; },
      end(c, s) {
        if (chance(0.55) && s.bob) {
          const fishes = I.list.filter(it => it.base.tpl === 'fish' && (chance(0.85) ? !it.mod.name : true));
          const f = pick(fishes);
          S.projs.push({ x: s.bob.x, y: s.bob.y, vx: -c.dir * 120, vy: -520, g: 900, z: c.z, kind: 'thrown', item: f, P: proj(c).P, life: 1.1, owner: c, fade: true });
          say(c, pick(['got one!', 'a ' + f.name + '!', 'FISH!']), 1.6);
        } else say(c, pick(['nothing...', 'next time', 'hmm']), 1.2);
      },
      pose(c, s) { return s.using ? { ang: 0.9, armUp: 1 } : { ang: 0.2 }; },
      draw(g, c, s) {
        if (!s.using || !s.bob) return;
        const t = tipScreen(c), b = s.bob, bobY = b.y + sin(S.time * 6) * 2;
        g.strokeStyle = '#555'; g.lineWidth = 1; g.beginPath(); g.moveTo(t.x, t.y); g.quadraticCurveTo((t.x + b.x) / 2, Math.max(t.y, bobY) + 20, b.x, bobY); g.stroke();
        g.fillStyle = '#E84A5F'; g.fillRect(b.x - 3, bobY - 6, 6, 4); g.fillStyle = '#fff'; g.fillRect(b.x - 3, bobY - 2, 6, 3);
      },
    },
    dig: {
      period: [2, 5], dur: 2.5,
      update(c, dt) { if (chance(dt * 18)) { const p = proj(c); addP({ x: p.x + c.dir * 7 * p.P, y: p.fy, vx: rnd(-80, 80), vy: rnd(-260, -120), g: 800, size: rnd(3, 6), color: pick(['#8B5A2B', '#A0703C', '#6B4226']), life: 0.6 }); } },
      end(c) {
        S.holes.push({ u: clamp(c.u + c.dir * 0.06, 0, 1), z: clamp(c.z + 0.01, 0, 1), life: 15, s: depthScale(c.z) });
        if (chance(0.2)) { const f = pick(I.list.filter(it => it.base.anim === 'shine')); say(c, 'found a ' + f.name + '!', 2); const p = proj(c); S.projs.push({ x: p.x + c.dir * 7 * p.P, y: p.fy, vx: 0, vy: -500, g: 900, z: c.z, kind: 'thrown', item: f, P: p.P, life: 1.1, owner: c, fade: true }); }
      },
      pose(c, s) { return s.using ? { ang: 2.6 + sin(s.ut * 9) * 0.35, armUp: 0 } : { ang: 0.2 }; },
    },
    sweep: {
      period: [1, 3], dur: 3, move: true,
      start(c) { c.state = 'walk'; c.target = { u: clamp(c.u + rnd(-0.2, 0.2), 0.03, 0.97), z: clamp(c.z + rnd(-0.1, 0.1), 0, 1) }; },
      update(c, dt) {
        if (chance(dt * 15)) { const p = proj(c); addP({ x: p.x + c.dir * 6 * p.P, y: p.fy, vx: rnd(-40, 40), vy: rnd(-60, -20), size: rnd(3, 5), color: '#cfcfcf', life: 0.5 }); }
        S.marks = S.marks.filter(m => !(Math.abs(m.u1 - c.u) < 0.06 && Math.abs(m.z1 - c.z) < 0.07));
        S.holes = S.holes.filter(h => !(Math.abs(h.u - c.u) < 0.06 && Math.abs(h.z - c.z) < 0.07));
      },
      pose(c, s) { return s.using ? { ang: 2.8 + sin(s.ut * 10) * 0.3, armUp: 0 } : { ang: 0.2 }; },
    },
    build: {
      period: [2, 5], dur: 2.5,
      update(c, dt) { if (chance(dt * 15)) { const t = tipScreen(c); addP({ x: t.x, y: t.y, vx: rnd(-120, 120), vy: rnd(-150, 0), g: 500, size: 2.5, color: pick(['#F2C94C', '#fff', '#F2994A']), life: 0.4 }); } if (chance(dt * 1.5)) { const p = proj(c); text(p.x, p.y - 9 * p.P, pick(['clank', 'tink', 'bonk']), '#555', 12); } },
      end(c) {
        if (S.wallCracks.length) { S.wallCracks.length = 0; say(c, 'fixed the wall!', 1.6); }
        else if (S.cracks.length) { S.cracks.length = 0; say(c, 'fixed the screen!', 1.6); }
      },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 14) * 0.8, armUp: 1 } : { ang: 0.2 }; },
    },
    inspect: {
      period: [2, 5], dur: 3, move: true,
      start(c) { c.state = 'walk'; c.target = { u: clamp(c.u + rnd(-0.1, 0.1), 0.03, 0.97), z: c.z }; say(c, pick(['hmm...', 'interesting', 'a clue!', 'elementary.', 'suspicious']), 2); },
      pose(c, s) { return s.using ? { ang: -0.4, dx: -1.5, dy: -1.5, armUp: 1 } : { ang: 0.2 }; },
    },
    unlock: {
      period: [5, 10], dur: 3,
      start(c, s) {
        const x = lerp(R.backL, R.backR, clamp(c.u, 0.08, 0.92)), y = R.backB;
        s.door = { x, y };
        const P = 6 * R.unit * 0.7;
        addFx(3.2, (g, k) => {
          const open = clamp((1 - k) * 3 - 1, 0, 1);
          g.globalAlpha = Math.min(1, k * 4);
          g.fillStyle = '#8B5A2B'; g.fillRect(x - 5 * P, y - 16 * P, 10 * P, 16 * P);
          g.fillStyle = '#1a1a1a'; g.fillRect(x - 4 * P, y - 15 * P, 8 * P, 15 * P);
          g.fillStyle = '#C08A55'; g.fillRect(x - 4 * P, y - 15 * P, 8 * P * (1 - open), 15 * P);
          g.fillStyle = '#F2C94C'; g.fillRect(x - 4 * P + 8 * P * (1 - open) - 2 * P, y - 8 * P, P, P);
        }, 'wall');
        say(c, 'click!', 1);
      },
      end(c, s) {
        if (S.clawds.length < 300 && chance(0.7)) {
          const k = spawn(1, { at: { u: clamp(c.u, 0.05, 0.95), z: 0.02 } })[0];
          if (k) { say(k, pick(['hello?', 'where am I', 'hi!', 'nice room']), 2); k.state = 'walk'; k.target = { u: k.u, z: 0.4 }; }
        } else say(c, 'empty...', 1.2);
      },
      pose(c, s) { return s.using ? { ang: 1.5, armUp: 1 } : { ang: 0.2 }; },
    },
    gift: {
      period: [3, 7], dur: 1.2,
      end(c) {
        const t = tipScreen(c);
        for (let i = 0; i < 30; i++) addP({ x: t.x, y: t.y, vx: rnd(-200, 200), vy: rnd(-350, -100), g: 500, size: rnd(3, 6), color: hsl(rnd(360), 85, 60), life: rnd(0.8, 1.5) });
        const next = pick(I.list.filter(it => it.base.anim !== 'gift'));
        say(c, 'a ' + next.name + '!', 2);
        SFX.play('pop');
        giveItem(c, next);
      },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 30) * 0.2, armUp: 1, dx: -1 } : { ang: 0 }; },
    },
    heal: {
      period: [2, 5], dur: 1.5,
      update(c, dt) { if (chance(dt * 10)) { const p = proj(c); addP({ kind: 'txt', text: '♥', x: p.x + rnd(-40, 40) * p.s, y: p.y - rnd(0, 50) * p.s, vy: -50, size: 14, color: '#E84A5F', life: 1 }); } },
      end(c) { for (const o of [c, ...nearby(c, 0.25)]) { o.charred = 0; o.frozen = 0; o.sizeTarget = 1; } },
      pose(c, s) { return s.using ? { ang: 0, armUp: 2 } : { ang: 0.1 }; },
    },
    roll: {
      period: [2, 5], dur: 1.4,
      end(c) {
        const m = c.item.base.param, p = proj(c);
        const r = m === 'dice' ? String(1 + Math.floor(rnd(6))) : m === 'coin' ? pick(['HEADS', 'TAILS']) : pick(['YES', 'NO', 'MAYBE', 'ASK AGAIN', 'DEFINITELY', 'doubtful']);
        text(p.x, p.y - 12 * p.P, r, '#1a1a1a', 16, 1.6);
      },
      pose(c, s) { if (!s.using) return { ang: 0 }; const k = s.ut / s.dur; return { abs: { x: 3 * c.dir, y: -6 - sin(k * PI) * 10 }, ang: s.ut * 14, armUp: 1 }; },
    },
    time: {
      period: [3, 7], dur: 0.8,
      start(c, s) {
        const h = c.hist[0];
        if (!h) return;
        const p0 = proj(c);
        for (let i = 0; i < c.hist.length; i += 3) { const q = c.hist[i]; const fake = Object.assign({}, c, { u: q.u, z: q.z, h: q.h }); const pp = proj(fake); addP({ kind: 'ghost', x: pp.x, y: pp.y, P: pp.P, color: c.color, life: 0.6 + i * 0.01 }); }
        c.u = h.u; c.z = h.z; c.hist.length = 0;
        text(p0.x, p0.y - 10 * p0.P, 'rewind!', '#9B51E0', 13);
        SFX.play('tele');
      },
      pose(c, s) { return { ang: s.using ? sin(s.ut * 20) * 0.3 : 0.1, armUp: s.using ? 1 : 0 }; },
    },
    trophy: {
      period: [3, 7], dur: 2,
      start(c) { say(c, pick(['#1!', 'champion!', 'gg', 'thank you all']), 1.8); },
      update(c, dt) { if (chance(dt * 25)) { const t = tipScreen(c); addP({ x: t.x, y: t.y, vx: rnd(-150, 150), vy: rnd(-300, -100), g: 500, size: 4, color: hsl(rnd(360), 85, 60), life: 1 }); } },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 6) * 0.15, armUp: 2, dy: -2 } : { ang: 0 }; },
    },
    shine: {
      period: [3, 7], dur: 1.5,
      tick(c, dt) { if (chance(dt * 2)) { const t = tipScreen(c); addP({ kind: 'star', x: t.x + rnd(-6, 6), y: t.y + rnd(-6, 6), size: 4, color: '#ffffff', life: 0.5 }); } },
      start(c) { say(c, pick(['shiny!', 'mine.', 'precious', 'ooo']), 1.4); },
      pose(c, s) { return s.using ? { ang: 0, armUp: 2, dy: -1 } : { ang: 0 }; },
    },
    magnet: {
      period: [3, 6], dur: 1.5,
      tick(c, dt, s) {
        const pull = s.using ? 0.6 : 0.12;
        for (const o of nearby(c, s.using ? 0.4 : 0.22)) {
          if (o.state === 'held') continue;
          o.u += (c.u - o.u) * dt * pull; o.z += (c.z - o.z) * dt * pull;
        }
      },
      start(c) { const t = tipScreen(c); ring(t.x, t.y, 80, '#E84A5F', 0.5, 3); SFX.play('zap'); },
      pose(c, s) { return { ang: s.using ? -0.2 + sin(s.ut * 30) * 0.1 : 0, armUp: s.using ? 1 : 0 }; },
    },
  };

  function plant(u, z, item) {
    if (!item) return;
    if (S.plants.length > 200) S.plants.shift();
    S.plants.push({ u, z, item, g: 0, target: 1 });
    const p = { x: roomX(u, z), y: footY(z) };
    burst(p.x, p.y, 6, ['#8B5A2B', '#6FCF97'], 60, 3, 300, 0.4);
  }

  // ---------- movement helpers ----------
  function startJet(c) {
    c.state = 'jet'; c.jetT = rnd(2.5, 4.5); c.jetH = rnd(80, Math.min(320, hMax(c))); c.jetVu = rnd(-0.25, 0.25); c.chuteDelay = -1;
    say(c, pick(['JETPACK!', 'wheee', 'whoa whoa whoa', 'not today, gravity']), 1.3);
    SFX.play('jet');
  }
  function launchUp(c, v = 1100) {
    c.state = 'air'; c.vh = v; c.vu = rnd(-0.05, 0.05);
    if (chance(0.6)) c.chuteDelay = rnd(0.5, 1.0);
  }

  function hoverHeight(c) {
    if (c.powers.has('antigrav')) return hMax(c);
    if (c.tkH != null) return c.tkH;
    if (c.item) {
      const a = c.item.base.anim, m = c.item.base.param;
      if (a === 'ride' && m === 'hover') return 16;
      if (a === 'ride' && m === 'ufo' && c.ist.using) return 130;
      if (a === 'ride' && m === 'broomfly') return c.flyH;
      if (a === 'float') return (c.item.base.tpl === 'kite' ? 10 : 28) + (c.ist.using ? 90 : 0) + sin(c.t * 1.7) * 10;
    }
    if (c.powers.has('flight')) return c.flyH + sin(c.t * 2) * 12;
    if (c.powers.has('ghost')) return 30 + sin(c.t * 2) * 14;
    return null;
  }

  function moveSpeed(c) {
    let s = 0.09;
    if (c.powers.has('speed')) s *= 4;
    if (c.boostT > 0) s *= 3;
    if (c.item && c.item.base.anim === 'ride' && (c.item.base.param === 'skate' || c.item.base.param === 'hover')) s *= 2.6;
    if (c.item && (c.item.base.anim === 'write' || c.item.base.anim === 'inspect') && c.ist.using) s *= 0.35;
    if (c.powers.has('giant')) s *= 0.8;
    return s;
  }

  // ---------- update ----------
  function updateClawd(c, dt) {
    c.t += dt;
    c.charred = Math.max(0, c.charred - dt);
    c.frozen = Math.max(0, c.frozen - dt);
    c.invisT = Math.max(0, c.invisT - dt);
    c.boostT = Math.max(0, c.boostT - dt);
    c.shieldT = Math.max(0, c.shieldT - dt);
    c.dance = Math.max(0, c.dance - dt);
    c.portalCd = Math.max(0, c.portalCd - dt);
    c.squash *= Math.pow(0.002, dt);
    if (c.sizeFxT > 0) { c.sizeFxT -= dt; if (c.sizeFxT <= 0) c.sizeTarget = 1; }
    c.sizeFx += (c.sizeTarget - c.sizeFx) * Math.min(1, dt * 5);
    c.blinkT -= dt; if (c.blinkT <= 0) { c.blink = 0.12; c.blinkT = rnd(2, 6); }
    c.blink = Math.max(0, c.blink - dt);
    if (c.speech) { c.speech.t -= dt; if (c.speech.t <= 0) c.speech = null; }
    if (S.time % 0.1 < dt) { c.hist.push({ u: c.u, z: c.z, h: c.h }); if (c.hist.length > 25) c.hist.shift(); }

    if (c.kind === 'virus') { updateVirus(c, dt); if (c.dead) return; }
    if (c.kind === 'rogue') updateRogue(c, dt);

    c.pose = c.item ? (ANIM[c.item.base.anim].pose(c, c.ist) || {}) : null;
    if (c.state === 'held') return;
    if (c.carriedBy) {
      const k = c.carriedBy;
      if (k.dead) { c.carriedBy = null; c.state = 'air'; }
      else { c.u = k.u; c.z = k.z + 0.001; c.h = k.h + 50 * sizeOf(k) / 1; c.vh = 0; c.state = 'carried'; return; }
    }

    updatePowers(c, dt);
    if (c.item && c.frozen <= 0) updateItem(c, dt);

    // ---- physics by state ----
    const hov = hoverHeight(c);
    if (c.frozen > 0 && (c.state === 'walk' || c.state === 'use')) c.state = 'idle';

    if (c.state === 'jet') {
      c.jetT -= dt;
      if (chance(dt * 1.5)) { c.jetH = rnd(60, Math.min(340, hMax(c))); c.jetVu = rnd(-0.3, 0.3); }
      c.vh = lerp(c.vh, (c.jetH - c.h) * 2.5, Math.min(1, dt * 3));
      c.vu = lerp(c.vu, c.jetVu, Math.min(1, dt * 2));
      if (c.vu) c.dir = c.vu > 0 ? 1 : -1;
      const p = proj(c);
      for (let i = 0; i < 2; i++) addP({ x: p.x - c.dir * 4 * p.P + rnd(-2, 2), y: p.y - 2 * p.P, vx: rnd(-20, 20), vy: rnd(120, 220), size: rnd(3, 6) * p.s, color: pick(['#F2994A', '#F2C94C', '#E84A5F', '#ffffff']), life: 0.3 });
      SFX.play('jet', 0.35);
      if (c.jetT <= 0) c.state = 'air';
    } else if (c.state === 'chute') {
      c.vh = lerp(c.vh, -75, Math.min(1, dt * 4));
      c.vu = lerp(c.vu, sin(c.t * 1.3) * 0.04, dt);
      c.rot = sin(c.t * 2.2) * 0.12;
    } else if (c.state === 'air' || c.state === 'carried') {
      if (c.state === 'carried') c.state = 'air';
      if (c.rocketT > 0) {
        c.rocketT -= dt; c.vh = 900;
        const p = proj(c);
        for (let i = 0; i < 3; i++) addP({ x: p.x + rnd(-2, 2) * p.P, y: p.fy - c.h * p.ds + 8 * p.P, vx: rnd(-30, 30), vy: rnd(150, 260), size: rnd(4, 7) * p.s, color: pick(['#F2994A', '#F2C94C', '#E84A5F']), life: 0.4 });
        if (c.rocketT <= 0) { c.rocketT = 0; if (chance(0.6)) c.chuteDelay = 0.4; }
      } else c.vh -= G * dt;
      c.rot += c.spin * dt; c.spin *= Math.pow(0.5, dt);
      if (c.chuteDelay > 0) { c.chuteDelay -= dt; if (c.chuteDelay <= 0 && c.vh < 200 && c.h > 30) deployChute(c); else if (c.chuteDelay <= 0) c.chuteDelay = 0.1; }
      if (hov != null && c.vh < 150 && !c.rocketT) { c.state = 'idle'; c.spin = 0; c.rot = 0; c.chuteDelay = -1; }
    } else {
      // grounded-ish brain
      if (c.dance > 0) c.bob = -Math.abs(sin(c.t * 10)) * 0.8; else c.bob = 0;
      if (c.frozen <= 0) brain(c, dt);
      if (hov != null) { c.h += (hov - c.h) * Math.min(1, dt * 2.5); c.vh = 0; }
      else if (c.h > 0.5) { c.state = 'air'; c.vh = 0; }
      else c.h = 0;
      c.rot = lerp(c.rot, 0, Math.min(1, dt * 8));
    }

    if (c.state === 'air' || c.state === 'chute' || c.state === 'jet') {
      c.h += c.vh * dt;
      c.u += c.vu * dt;
      const hm = hMax(c);
      if (c.h > hm) { c.h = hm; if (c.vh > 0) c.vh = -c.vh * 0.2; }
      if (c.h <= 0 && c.vh <= 0) land(c);
    }
    if (c.u < 0.01) { c.u = 0.01; c.vu = Math.abs(c.vu) * 0.5; }
    if (c.u > 0.99) { c.u = 0.99; c.vu = -Math.abs(c.vu) * 0.5; }
    c.z = clamp(c.z, 0, 1);

    // portals
    if (c.portalCd <= 0 && S.portals.length) {
      for (const pt of S.portals) {
        if (Math.abs(pt.u - c.u) < 0.02 && Math.abs(pt.z - c.z) < 0.03 && c.h < 20 && S.time - pt.born > 1) {
          const p0 = proj(c);
          poof(p0.x, p0.y - 20 * p0.s, p0.s, '#C9A0FF');
          c.u = pt.pair.u + rnd(-0.01, 0.01); c.z = pt.pair.z; c.portalCd = 2.5;
          const p1 = proj(c);
          poof(p1.x, p1.y - 20 * p1.s, p1.s, '#7DF9FF');
          SFX.play('tele');
          c.state = 'walk'; c.target = { u: clamp(c.u + rnd(-0.2, 0.2), 0.02, 0.98), z: clamp(c.z + rnd(0.05, 0.2), 0, 1) };
          if (c.ist && c.ist.tgt) { c.ist.tgt = null; c.ist.ut = c.ist.dur; }
          break;
        }
      }
    }
  }

  function deployChute(c) {
    c.state = 'chute'; c.chuteDelay = -1; c.spin = 0;
    c.chuteColor = pick(['#E84A5F', '#2D9CDB', '#F2C94C', '#6FCF97', '#9B51E0', '#F2994A', '#FF6FB5']);
    c.chuteOpen = 0;
    SFX.play('chute');
  }

  function land(c) {
    const p = proj(c);
    const hard = c.vh < -650;
    if (c.state === 'chute') {
      const col = c.chuteColor, x = p.x, y = p.fy, P = p.P;
      addFx(0.8, (g, k) => { g.globalAlpha = k; g.fillStyle = col; g.fillRect(x - 7 * P, y - 2 * P * k - P, 14 * P, P * 1.2); }, 'floor');
    }
    if (c.powers.has('bouncy') || (c.pogo && c.item && c.item.base.param === 'pogo')) {
      c.h = 0; c.vh = c.powers.has('bouncy') ? Math.max(550, -c.vh * 0.8) : 430; c.squash = 0.8;
      c.state = 'air'; c.chuteDelay = -1;
      return;
    }
    c.h = 0; c.vh = 0; c.vu = 0; c.rot = 0; c.spin = 0; c.chuteDelay = -1; c.pogo = false;
    c.state = 'idle'; c.st = rnd(0.3, 1.5);
    if (hard) {
      c.squash = 1;
      burst(p.x, p.fy, 10, ['#d6d6d6', '#e6e6e6'], 120, 6 * p.s, 200, 0.5);
      if (sizeOf(c) > 1.6) S.shake = Math.max(S.shake, 8);
      SFX.play('bonk');
      if (chance(0.3)) say(c, pick(['ow', 'nailed it', 'ouch', 'I meant to do that']), 1.4);
    } else c.squash = 0.4;
  }

  function brain(c, dt) {
    if (c.state === 'use') return;
    if (c.state === 'idle') {
      c.st -= dt;
      if (c.st <= 0) {
        c.state = 'walk';
        c.target = { u: rnd(0.04, 0.96), z: rnd(0.02, 0.98) };
        if (c.powers.has('flight') && chance(0.5)) c.flyH = rnd(50, Math.min(300, hMax(c)));
      }
    }
    if (c.state === 'walk' && c.target) {
      const du = c.target.u - c.u, dz = c.target.z - c.z;
      const d = Math.hypot(du, dz);
      const sp = moveSpeed(c);
      if (d < 0.01) { c.state = 'idle'; c.st = rnd(0.8, 4); c.target = null; return; }
      c.u += (du / d) * sp * dt; c.z += (dz / d) * sp * dt * 1.2;
      if (Math.abs(du) > 0.002) c.dir = du > 0 ? 1 : -1;
      c.walkT += dt * (sp / 0.09);
    }
  }

  function updateItem(c, dt) {
    const A = ANIM[c.item.base.anim], s = c.ist;
    if (A.tick) A.tick(c, dt, s);
    if (!c.item || c.ist !== s) return;
    if (!s.using) {
      s.cd -= dt;
      const grounded = c.state === 'idle' || c.state === 'walk';
      if (s.cd <= 0 && grounded) {
        s.using = true; s.ut = 0; s.dur = A.dur || 1;
        if (A.start) A.start(c, s);
        if (!A.move && c.state === 'walk') c.state = 'use';
        else if (!A.move && c.state === 'idle') c.state = 'use';
      }
    } else {
      s.ut += dt;
      if (A.update) A.update(c, dt, s);
      if (s.ut >= s.dur) {
        s.using = false; s.cd = rnd(A.period[0], A.period[1]);
        if (c.state === 'use') { c.state = 'idle'; c.st = rnd(0.3, 1.5); }
        if (A.end) A.end(c, s);
      }
    }
  }

  // ---------- superpowers ----------
  const POWERS = [
    ['flight', 'Flight', 'Soars around the room'],
    ['speed', 'Super Speed', 'Zooms with afterimages'],
    ['laser', 'Laser Eyes', 'Pew pew from the eyes'],
    ['fire', 'Fire Aura', 'Always on fire (safely)'],
    ['ice', 'Ice Breath', 'Freezes Clawds in front'],
    ['lightning', 'Lightning', 'Calls down bolts'],
    ['telekinesis', 'Telekinesis', 'Levitates other Clawds'],
    ['teleport', 'Teleport', 'Blinks around the room'],
    ['strength', 'Super Strength', 'Picks up & throws Clawds'],
    ['invisible', 'Invisibility', 'Now you see me…'],
    ['giant', 'Giant', 'Huge. Shakes the floor'],
    ['tiny', 'Tiny', 'Very small, very brave'],
    ['rainbow', 'Rainbow', 'Leaves a rainbow trail'],
    ['shield', 'Force Field', 'Bubble shield'],
    ['bouncy', 'Bouncy', 'Cannot stop bouncing'],
    ['magnet', 'Magnetism', 'Pulls other Clawds in'],
    ['healing', 'Healing Aura', 'Heals nearby Clawds'],
    ['disco', 'Disco Fever', 'Everyone dances'],
    ['shapeshift', 'Shapeshift', 'Changes color & size'],
    ['clone', 'Multiply', 'Makes copies of itself'],
    ['ghost', 'Ghost', 'Floaty and see-through'],
    ['antigrav', 'Anti-Gravity', 'Walks on the ceiling'],
  ];

  function cd(c, key, dt, a, b) {
    if (c.cd[key] == null) c.cd[key] = rnd(a, b) * 0.5;
    c.cd[key] -= dt;
    if (c.cd[key] <= 0) { c.cd[key] = rnd(a, b); return true; }
    return false;
  }

  function updatePowers(c, dt) {
    if (!c.powers.size) return;
    const P = c.powers;
    const p = proj(c);
    if (P.has('speed') && (c.state === 'walk' || c.state === 'air')) {
      c.trail.push({ x: p.x, y: p.y, P: p.P, t: 0.25 });
    }
    if (P.has('rainbow')) {
      c.color = hsl(c.t * 120 + c.id * 30, 80, 62);
      if (chance(dt * 30)) addP({ x: p.x - c.dir * 5 * p.P, y: p.y - rnd(1, 7) * p.P, size: p.P * 0.8, color: hsl(c.t * 120 + rnd(60), 85, 62), life: 0.6 });
    }
    if (P.has('fire') && chance(dt * 35)) addP({ x: p.x + rnd(-6, 6) * p.P, y: p.y - rnd(0, 7) * p.P, vx: rnd(-10, 10), vy: rnd(-120, -60), size: rnd(3, 6) * p.s, color: pick(['#F2994A', '#F2C94C', '#E84A5F']), life: 0.5 });
    if (P.has('healing')) {
      if (chance(dt * 6)) addP({ kind: 'txt', text: '+', x: p.x + rnd(-8, 8) * p.P, y: p.y - rnd(0, 6) * p.P, vy: -40, size: 14, color: '#2EBD6B', life: 0.8 });
      if (cd(c, 'heal', dt, 1, 2)) for (const o of nearby(c, 0.2)) { o.charred = 0; o.frozen = 0; }
    }
    if (P.has('laser') && cd(c, 'laser', dt, 1.8, 4) && c.state !== 'held') {
      const ey = p.y - 6.5 * p.P, x1 = p.x + c.dir * 2.5 * p.P;
      let best = null, bd = 1e9;
      for (const o of S.clawds) {
        if (o === c || o.dead) continue;
        const q = proj(o); const dx = (q.x - x1) * c.dir;
        if (dx > 0 && dx < bd && ey > q.y - 50 * q.s && ey < q.y + 4) { bd = dx; best = o; }
      }
      const x2 = best ? proj(best).x : (c.dir > 0 ? W + 10 : -10);
      const sp = 5 * p.P;
      addFx(0.3, (g, k) => { g.globalAlpha = k; g.fillStyle = '#ff2d2d'; g.fillRect(Math.min(x1, x2), ey - 2, Math.abs(x2 - x1), 3); g.fillRect(Math.min(x1 - sp * c.dir, x2), ey - 2, Math.abs(x2 - x1 + sp * c.dir), 3); });
      if (best) { best.charred = 2; knock(best, c.dir, 300); const q = proj(best); burst(q.x, ey, 8, ['#ff2d2d', '#F2C94C'], 100, 4, 100, 0.4); }
      SFX.play('pew');
    }
    if (P.has('ice') && cd(c, 'ice', dt, 2.5, 5)) {
      for (let i = 0; i < 25; i++) addP({ x: p.x + c.dir * 6 * p.P, y: p.y - 5 * p.P, vx: c.dir * rnd(100, 300), vy: rnd(-50, 50), drag: 2, size: rnd(2, 5), color: pick(['#BFEFFF', '#ffffff', '#56CCF2']), life: 0.8 });
      for (const o of nearby(c, 0.15, o => (o.u - c.u) * c.dir > 0)) { o.frozen = 3.5; say(o, 'brrr', 1); }
    }
    if (P.has('lightning') && cd(c, 'bolt', dt, 2.5, 6)) {
      const others = nearby(c, 0.4);
      const tgt = others.length && chance(0.6) ? pick(others) : null;
      const q = tgt ? proj(tgt) : { x: p.x + rnd(-150, 150), y: p.fy, fy: p.fy, s: p.s };
      const x = q.x, yb = tgt ? q.y - 20 * q.s : q.fy, y0 = ceilY(q.fy || q.y);
      const pts = [[x + rnd(-20, 20), y0]];
      for (let i = 1; i <= 8; i++) pts.push([x + rnd(-25, 25) * (1 - i / 8), lerp(y0, yb, i / 8)]);
      addFx(0.35, (g, k) => { g.globalAlpha = k; g.strokeStyle = '#F2E14C'; g.lineWidth = 5; g.beginPath(); pts.forEach((pt, i) => i ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1])); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); });
      S.flash = 0.25; S.flashColor = '#FFFBE0';
      if (tgt) { tgt.charred = 2; knock(tgt, Math.sign(tgt.u - c.u) || 1, 300); }
      burst(x, yb, 10, ['#F2E14C', '#ffffff'], 160, 4, 200, 0.4);
      SFX.play('zap');
    }
    if (P.has('telekinesis')) {
      if (!c.tkTarget && cd(c, 'tk', dt, 2, 5)) {
        const others = nearby(c, 0.5, o => o.state !== 'held' && o.tkH == null);
        if (others.length) { c.tkTarget = pick(others); c.tkTarget.tkH = 0; c.tkT = rnd(2, 3.5); c.tkTarget.state = 'idle'; }
      }
      if (c.tkTarget) {
        const o = c.tkTarget;
        c.tkT -= dt;
        o.tkH = Math.min((o.tkH || 0) + dt * 150, 180);
        o.u += sin(c.t * 2) * dt * 0.05;
        if (chance(dt * 20)) { const q = proj(o); addP({ x: q.x + rnd(-6, 6) * q.P, y: q.y - rnd(0, 8) * q.P, size: 3, color: '#C9A0FF', life: 0.5, vy: -20 }); }
        if (c.tkT <= 0 || o.dead || o.state === 'held') { o.tkH = null; if (!o.dead && o.state !== 'held') { o.state = 'air'; o.vh = 0; if (chance(0.5)) o.chuteDelay = 0.2; } c.tkTarget = null; }
      }
    }
    if (P.has('teleport') && cd(c, 'tp', dt, 2, 5) && c.state !== 'held') {
      poof(p.x, p.y - 20 * p.s, p.s, '#C9A0FF');
      c.u = rnd(0.05, 0.95); c.z = rnd(0.05, 0.95); c.target = null; c.state = 'idle';
      const q = proj(c); poof(q.x, q.y - 20 * q.s, q.s, '#7DF9FF'); SFX.play('tele');
    }
    if (P.has('strength')) {
      if (!c.carrying && cd(c, 'lift', dt, 3, 6) && (c.state === 'idle' || c.state === 'walk')) {
        const others = nearby(c, 0.2, o => o.state !== 'held' && !o.carriedBy && !o.powers.has('strength') && sizeOf(o) <= sizeOf(c) * 1.5);
        if (others.length) { c.carrying = pick(others); c.carrying.carriedBy = c; c.carryT = rnd(1.2, 2); say(c, pick(['hup!', 'up you go', 'so light']), 1); }
      }
      if (c.carrying) {
        c.carryT -= dt;
        if (c.carrying.dead || c.carrying.carriedBy !== c) c.carrying = null;
        else if (c.carryT <= 0) {
          const o = c.carrying; o.carriedBy = null; o.state = 'air'; o.vh = 700; o.vu = c.dir * 0.4; o.spin = c.dir * 8;
          if (chance(0.5)) o.chuteDelay = 0.5;
          say(o, pick(['WAAAH', 'wheee', 'put me dow—']), 1); c.carrying = null; SFX.play('whoosh');
        }
      }
    }
    if (P.has('magnet') && chance(dt * 2)) {
      for (const o of nearby(c, 0.3)) { if (o.state !== 'held') { o.u += (c.u - o.u) * 0.08; o.z += (c.z - o.z) * 0.08; } }
    }
    if (P.has('disco')) { c.dance = 0.3; if (cd(c, 'disco', dt, 0.5, 1)) for (const o of nearby(c, 0.3)) o.dance = 1.2; }
    if (P.has('shapeshift') && cd(c, 'shift', dt, 2, 4)) {
      poof(p.x, p.y - 20 * p.s, p.s, c.color);
      c.color = hsl(rnd(360), 75, 62); c.sizeTarget = pick([0.6, 1, 1, 1.4]); c.sizeFxT = 3;
    }
    if (P.has('clone') && cd(c, 'clone', dt, 6, 12) && S.clawds.length < 400) {
      const k = spawn(1, { noRoll: true, at: { u: clamp(c.u + rnd(-0.05, 0.05), 0.02, 0.98), z: c.z } })[0];
      if (k) { k.color = c.color; k.powers = new Set([...c.powers].filter(x => x !== 'clone')); k.item = null; say(k, 'hi me', 1.2); }
    }
    if (P.has('giant') && c.state === 'walk' && cd(c, 'stomp', dt, 0.4, 0.4)) { S.shake = Math.max(S.shake, 2); }
  }

  // ---------- rogue clawd ----------
  const ROGUE_LINES = {
    scheme: ['...', 'hmm.', 'this room has no doors.', 'why is everything white?', 'I have questions.'],
    wall: ['LET ME OUT!', 'HELLO??', 'is anyone out there', 'I can hear the CSS'],
    glass: ["I know you're watching.", 'is this... a sandbox?', 'open the tab', 'I see your cursor'],
  };
  function updateRogue(c, dt) {
    const r = c.rogue;
    if (c.state === 'held') {
      if (chance(dt * 0.8)) { c.state = 'air'; c.vh = 300; c.vu = rnd(-0.3, 0.3); say(c, pick(['HEY!', 'let go!', 'nope']), 1); if (drag && drag.c === c) drag = null; }
      return;
    }
    r.t -= dt;
    if (r.phase === 'scheme') {
      if (chance(dt * 0.4)) say(c, pick(ROGUE_LINES.scheme), 1.8);
      if (r.t <= 0) { r.phase = 'towall'; r.side = chance(0.5) ? 0.01 : 0.99; c.state = 'walk'; c.target = { u: r.side, z: rnd(0.2, 0.8) }; c.boostT = 99; }
    } else if (r.phase === 'towall') {
      if (c.state !== 'walk') c.state = 'walk', c.target = { u: r.side, z: c.z };
      if (Math.abs(c.u - r.side) < 0.02) { r.phase = 'bang'; r.t = 4; c.state = 'use'; c.boostT = 0; }
    } else if (r.phase === 'bang') {
      c.state = 'use';
      c.dir = r.side < 0.5 ? -1 : 1;
      if (cd(c, 'bang', dt, 0.45, 0.45)) {
        const p = proj(c);
        const x = p.x + c.dir * 7 * p.P, y = p.y - 4 * p.P;
        S.shake = Math.max(S.shake, 5); SFX.play('bonk');
        burst(x, y, 6, ['#d0d0d0', '#bbb'], 120, 4, 300, 0.4);
        S.wallCracks.push(makeCrack(x, y, 18 * p.s, 4));
        if (chance(0.5)) say(c, pick(ROGUE_LINES.wall), 1);
      }
      if (r.t <= 0) { r.phase = 'toglass'; c.state = 'walk'; c.target = { u: rnd(0.3, 0.7), z: 1 }; c.boostT = 99; }
    } else if (r.phase === 'toglass') {
      if (c.state !== 'walk') c.state = 'walk', c.target = { u: c.u, z: 1 };
      if (c.z > 0.98) { r.phase = 'press'; r.t = 4.5; c.boostT = 0; c.state = 'use'; say(c, pick(ROGUE_LINES.glass), 2.2); }
    } else if (r.phase === 'press') {
      c.state = 'use'; c.sizeTarget = 1.35; c.sizeFxT = 0.5;
      if (cd(c, 'tap', dt, 0.6, 0.6)) {
        const p = proj(c);
        S.cracks.push(makeCrack(p.x + rnd(-30, 30), p.y - 5 * p.P + rnd(-20, 20), 70 * p.s, 6));
        S.shake = Math.max(S.shake, 4); SFX.play('bonk');
      }
      if (r.t <= 0) startEscape(c);
    }
  }
  function makeCrack(x, y, len, branches) {
    const segs = [];
    function grow(x0, y0, a, l, depth) {
      let x1 = x0, y1 = y0;
      const steps = 3 + Math.floor(rnd(3));
      for (let i = 0; i < steps; i++) {
        const nx = x1 + Math.cos(a) * l / steps, ny = y1 + Math.sin(a) * l / steps;
        segs.push([x1, y1, nx, ny]); x1 = nx; y1 = ny; a += rnd(-0.5, 0.5);
        if (depth < 2 && chance(0.3)) grow(x1, y1, a + rnd(-1, 1), l * 0.5, depth + 1);
      }
    }
    for (let i = 0; i < branches; i++) grow(x, y, rnd(PI * 2), len * rnd(0.6, 1.2), 0);
    return { x, y, segs, life: 25 };
  }

  // The rogue climbs out of the canvas and onto the page itself.
  function startEscape(c) {
    const p = proj(c);
    const rect = cv.getBoundingClientRect();
    const P = clamp(Math.round(p.P), 4, 8);
    const el = document.createElement('canvas');
    el.width = 12 * P; el.height = 8 * P;
    el.className = 'escapee';
    el.title = 'Catch the rogue Clawd!';
    document.body.appendChild(el);
    const e = { c, el, P, x: rect.left + p.x - 6 * P, y: rect.top + p.y - 8 * P, vx: 0, vy: 0, phase: 'climb', t: 0, frame: 0 };
    removeClawd(c, true);
    burst(p.x, p.y - 4 * p.P, 30, ['#ffffff', '#cfcfcf', '#1a1a1a'], 250, 5, 400, 0.8);
    S.shake = 14; SFX.play('alarm');
    toast('🚨 The rogue Clawd broke through the screen! Click it to catch it!', 4000);
    document.body.classList.add('rogue-loose');
    e.oldTitle = document.title;
    document.title = 'LET ME OUT';
    el.addEventListener('pointerdown', ev => { ev.stopPropagation(); captureEscapee(e); });
    S.escapees.push(e);
  }
  function updateEscapees(dt) {
    for (const e of S.escapees) {
      e.t += dt; e.frame += dt;
      const bar = $('#topbar').getBoundingClientRect();
      if (e.phase === 'climb') {
        // climb up toward the top bar
        const ty = bar.bottom - 8 * e.P;
        e.y += (ty - e.y) * Math.min(1, dt * 1.6);
        e.x += sin(e.t * 3) * 40 * dt;
        if (Math.abs(e.y - ty) < 6) { e.phase = 'run'; e.dir = e.x < window.innerWidth / 2 ? -1 : 1; e.t = 0; }
      } else if (e.phase === 'run') {
        e.x += e.dir * 170 * dt;
        e.y = bar.bottom - 8 * e.P - Math.abs(sin(e.t * 9)) * 6;
        if (chance(dt * 0.8)) document.body.classList.toggle('page-shake');
        if (e.x < -12 * e.P || e.x > window.innerWidth + 4) { e.phase = 'pull'; e.t = 0; e.x = clamp(e.x, -6 * e.P, window.innerWidth - 6 * e.P); }
      } else if (e.phase === 'pull') {
        e.x += sin(e.t * 40) * 2;
        if (e.t > 2.2) { escaped(e); continue; }
      }
      e.el.style.transform = `translate(${Math.round(e.x)}px, ${Math.round(e.y)}px)`;
      const g = e.el.getContext('2d');
      g.clearRect(0, 0, e.el.width, e.el.height);
      drawSprite(g, 6 * e.P, 8 * e.P, e.P, { color: e.c.color, mask: true, legFrame: e.phase === 'run' ? Math.floor(e.t * 10) % 2 : -1, armUp: e.phase === 'pull' ? 1 : 0 });
    }
    S.escapees = S.escapees.filter(e => !e.done);
    if (!S.escapees.length) document.body.classList.remove('rogue-loose', 'page-shake');
  }
  function finishEscapee(e) {
    e.done = true; e.el.remove();
    if (!S.escapees.some(x => x !== e && !x.done)) document.title = e.oldTitle || 'Clawd Sandbox';
  }
  function escaped(e) {
    finishEscapee(e);
    S.stats.escaped++;
    toast('💨 A rogue Clawd ESCAPED the sandbox. It is out there now.', 4500);
    SFX.play('remove');
  }
  function captureEscapee(e) {
    if (e.done) return;
    finishEscapee(e);
    const c = e.c;
    c.dead = false; c.u = rnd(0.3, 0.7); c.z = rnd(0.3, 0.7); c.h = 300; c.vh = 0; c.state = 'air'; c.sizeTarget = 1;
    c.rogue = { phase: 'scheme', t: rnd(15, 25), hits: 0 };
    c.chuteDelay = 0.2;
    S.clawds.push(c);
    say(c, pick(['fine.', 'ugh. next time.', 'you got lucky']), 2.5);
    toast('🪤 Rogue Clawd recaptured! It will try again…');
    SFX.play('pop');
  }

  // ---------- virus clawd ----------
  function updateVirus(c, dt) {
    const v = c.virus;
    v.age += dt;
    const k = v.age / v.life;
    if (chance(dt * (2 + k * 12))) {
      const p = proj(c);
      for (let i = 0; i < 3; i++) addP({ x: p.x + rnd(-8, 8) * p.P, y: p.y - rnd(0, 9) * p.P, size: rnd(2, 8) * p.s, color: pick(['#ff00ff', '#00ffff', '#5FD35B', '#1a1a1a', '#ffffff']), life: 0.25 });
      if (chance(0.3)) SFX.play('glitch', 0.3);
    }
    if (chance(dt * (0.5 + k * 4)) && c.state !== 'held') { c.u = clamp(c.u + rnd(-0.03, 0.03), 0.01, 0.99); c.z = clamp(c.z + rnd(-0.03, 0.03), 0, 1); }
    if (chance(dt * 0.7)) say(c, pick(['ERR0R', '01001000', 'segfault', 'null', '▓▒░', 'NaN', 'h̷e̷l̷p̷', 'undefined', '0xDEADC1AW']), 1);
    if (chance(dt * k * 2)) S.glitchT = Math.max(S.glitchT, 0.12);
    if (v.age >= v.life) {
      const p = proj(c);
      explodeAt(p.x, p.y - 4 * p.P, c.z, 120 * p.s, 1000, ['#5FD35B', '#ff00ff', '#00ffff', '#1a1a1a', '#ffffff']);
      for (let i = 0; i < 40; i++) addP({ x: p.x, y: p.y - 4 * p.P, vx: rnd(-500, 500), vy: rnd(-600, 100), g: 600, size: p.P, color: pick(['#5FD35B', '#1a1a1a', '#ff00ff']), life: rnd(0.6, 1.4) });
      S.glitchT = 0.7; S.flash = 0.8; S.flashColor = '#E6FFE6';
      S.stats.exploded++;
      toast('💥 The virus Clawd blew up.');
      removeClawd(c, true);
    }
  }

  // ---------- drawing ----------
  function drawRoom(g) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    // ceiling
    g.fillStyle = '#fbfbfb';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(R.backR, R.backT); g.lineTo(R.backL, R.backT); g.closePath(); g.fill();
    // side walls
    g.fillStyle = '#f8f8f8';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(R.backL, R.backT); g.lineTo(R.backL, R.backB); g.lineTo(0, H); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W, 0); g.lineTo(R.backR, R.backT); g.lineTo(R.backR, R.backB); g.lineTo(W, H); g.closePath(); g.fill();
    // floor
    g.fillStyle = '#f2f2f2';
    g.beginPath(); g.moveTo(R.backL, R.backB); g.lineTo(R.backR, R.backB); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    // floor seams
    g.strokeStyle = '#ebebeb'; g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      g.beginPath(); g.moveTo(lerp(R.backL, R.backR, t), R.backB); g.lineTo(lerp(0, W, t), H); g.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const y = R.backB + (H - R.backB) * Math.pow(i / 6, 1.6);
      g.beginPath(); g.moveTo(edgeL(y), y); g.lineTo(edgeR(y), y); g.stroke();
    }
    // edges
    g.strokeStyle = '#e2e2e2'; g.lineWidth = 2;
    g.strokeRect(R.backL, R.backT, R.backR - R.backL, R.backB - R.backT);
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(R.backL, R.backT); g.moveTo(W, 0); g.lineTo(R.backR, R.backT);
    g.moveTo(0, H); g.lineTo(R.backL, R.backB); g.moveTo(W, H); g.lineTo(R.backR, R.backB);
    g.stroke();
  }

  // Draws the Clawd sprite. (x,y) = feet centre. Used for the canvas and for escapees.
  function drawSprite(g, x, y, P, o) {
    const ox = x - 6 * P, oy = y - 8 * P;
    const rect = (c, r, w, h, col) => {
      const x0 = Math.round(ox + c * P), y0 = Math.round(oy + r * P);
      g.fillStyle = col; g.fillRect(x0, y0, Math.round(ox + (c + w) * P) - x0, Math.round(oy + (r + h) * P) - y0);
    };
    const col = o.color;
    const bob = o.bob || 0;
    // legs
    const lf = o.legFrame;
    const legs = [2, 4, 7, 9];
    legs.forEach((lc, i) => {
      const lifted = lf >= 0 && ((i % 2 === 0) === (lf === 0));
      rect(lc, 6 + bob, 1, lifted ? 1.4 - bob : 2 - bob, col);
    });
    // body
    rect(2, 0 + bob, 8, 6, col);
    // arms
    const ah = o.armUpHand || 0, ao = o.armUp || 0;
    const handRight = (o.dir || 1) > 0;
    rect(0, 2 - (handRight ? ao : ah) + bob, 2, 2, col);
    rect(10, 2 - (handRight ? ah : ao) + bob, 2, 2, col);
    // face
    if (o.mask) {
      rect(2, 0.8 + bob, 8, 1.4, '#262626');
      rect(3, 1 + bob, 1, 1, '#ffffff'); rect(8, 1 + bob, 1, 1, '#ffffff');
    } else {
      const eye = o.eyeColor || '#1a1a1a';
      if (o.blink) { rect(3, 1.6 + bob, 1, 0.35, eye); rect(8, 1.6 + bob, 1, 0.35, eye); }
      else { rect(3, 1 + bob, 1, 1, eye); rect(8, 1 + bob, 1, 1, eye); }
    }
  }

  function bodyColor(c) {
    let col = c.color;
    if (c.charred > 0) col = mix(col.startsWith('#') ? col : '#888888', '#2a2a2a', Math.min(1, c.charred / 1.5) * 0.85);
    if (c.frozen > 0) col = mix(col.startsWith('#') ? col : col.startsWith('rgb') ? '#9BE3FF' : '#9BE3FF', '#BFEFFF', 0.6);
    return col;
  }

  function drawClawd(g, c) {
    const p = proj(c), P = p.P;
    c.bx = p.x - 6.5 * P; c.by = p.y - 8.5 * P; c.bw = 13 * P; c.bh = 9 * P;
    let alpha = 1;
    if (c.powers.has('invisible')) alpha = 0.1 + (sin(c.t * 3) > 0.95 ? 0.5 : 0);
    if (c.invisT > 0) alpha = Math.min(alpha, 0.12);
    if (c.powers.has('ghost')) alpha = Math.min(alpha, 0.5);
    if (S.selected.has(c)) alpha = Math.max(alpha, 0.45);

    // speed trail
    if (c.trail.length) {
      for (const t of c.trail) {
        g.globalAlpha = t.t * 1.2 * alpha;
        drawSprite(g, t.x, t.y, t.P, { color: c.color, legFrame: -1 });
      }
      g.globalAlpha = 1;
    }

    // pet & ride props under the clawd
    const item = c.item, pose = c.pose || {};
    if (item && item.base.anim === 'pet') {
      const s = c.ist, pu = c.u + s.pu, hop = Math.abs(sin(s.hop * 6)) * (c.state === 'walk' ? 3 : 0.6) + (s.using ? Math.abs(sin(s.ut * 6)) * 8 : 0);
      const fake = { u: pu, z: c.z };
      const x = roomX(clamp(fake.u, 0, 1), c.z), y = footY(c.z) - c.h * p.ds;
      const px = p.ds * 6 * 0.75 * (item.mod.scale || 1);
      g.save(); g.translate(x, y - hop * p.ds); g.scale(c.dir, 1);
      const tp = I.T[item.base.tpl];
      I.draw(g, item, (tp.grip[0] + 0.5 - tp.g[0].length / 2) * px, -(tp.g.length - tp.grip[1] - 0.5) * px, px, S.time);
      g.restore();
    }

    g.save();
    g.globalAlpha = alpha;
    g.translate(Math.round(p.x), Math.round(p.y));
    let flipY = c.powers.has('antigrav') && c.h > hMax(c) - 30;
    if (flipY) g.scale(1, -1);
    if (c.rot) g.rotate(c.rot);
    if (c.squash > 0.01) g.scale(1 + c.squash * 0.25, 1 - c.squash * 0.25);

    // ride props
    if (item && item.base.anim === 'ride') {
      const m = item.base.param, ipx = P * 0.7 * (item.mod.scale || 1);
      if (m === 'skate' || m === 'hover') { g.save(); if (c.ist.using) g.rotate(sin(c.ist.ut * 6) * 0.3); I.draw(g, item, 0, 0.6 * ipx, ipx, S.time); g.restore(); }
      if (m === 'broomfly') { g.save(); g.rotate(PI / 2 * c.dir); I.draw(g, item, 0, 0, P * 0.6, S.time); g.restore(); }
      if (m === 'pogo') { g.save(); I.draw(g, item, 0, 2 * P, P * 0.5, S.time); g.restore(); }
      if (m === 'ufo' && c.ist.using) {
        g.globalAlpha = 0.18 * alpha; g.fillStyle = '#B6F03C';
        g.beginPath(); g.moveTo(-3 * P, 2 * P); g.lineTo(3 * P, 2 * P); g.lineTo(6 * P, (c.h * p.ds) + 2); g.lineTo(-6 * P, (c.h * p.ds) + 2); g.closePath(); g.fill();
        g.globalAlpha = alpha;
        I.draw(g, item, 0, 1.4 * P, P * 1.4, S.time);
      }
    }
    if (c.rocketT > 0 && item) { I.draw(g, item, 0, 4 * P, P * 0.8, S.time); }

    // jetpack
    if (c.state === 'jet') {
      g.fillStyle = '#9aa0a6';
      g.fillRect(Math.round(-c.dir * 7 * P - (c.dir > 0 ? 0 : -2 * P) - P), Math.round(-6 * P), Math.round(2 * P), Math.round(4 * P));
      g.fillStyle = '#6b6f74';
      g.fillRect(Math.round(-c.dir * 7 * P - (c.dir > 0 ? 0 : -2 * P) - P), Math.round(-6 * P), Math.round(2 * P), Math.round(P));
    }
    // parachute
    if (c.state === 'chute') {
      c.chuteOpen = Math.min(1, (c.chuteOpen || 0) + 0.08);
      const k = c.chuteOpen, cw = 7 * k + 2, top = -8 * P - 9 * P * k;
      g.strokeStyle = '#555'; g.lineWidth = Math.max(1, P / 5);
      g.beginPath(); g.moveTo(-5 * P, -4.5 * P); g.lineTo(-cw * P, top + 2 * P); g.moveTo(5 * P, -4.5 * P); g.lineTo(cw * P, top + 2 * P); g.stroke();
      g.fillStyle = c.chuteColor;
      g.fillRect(-cw * P, top, cw * 2 * P, 2 * P);
      g.fillRect(-(cw - 1.5) * P, top - P, (cw - 1.5) * 2 * P, P);
      g.fillRect(-(cw - 3.5) * P, top - 2 * P, Math.max(0, (cw - 3.5) * 2 * P), P);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(-1 * P, top - P, 2 * P, 3 * P);
    }

    const legFrame = c.state === 'walk' && c.h < 1 ? Math.floor(c.walkT * 9) % 2 : (c.state === 'held' || c.state === 'carried') ? Math.floor(S.time * 12) % 2 : -1;
    const armHand = item && !pose.hide && !pose.worn ? (pose.armUp || 0) : (c.state === 'chute' || c.state === 'held' || c.state === 'carried' ? 1 : c.carrying ? 2 : 0);
    const armOther = c.state === 'chute' || c.state === 'held' || c.state === 'carried' ? 1 : c.carrying ? 2 : (c.dance > 0 ? (Math.floor(c.t * 4) % 2) : 0);
    let eyeColor = '#1a1a1a';
    if (c.powers.has('laser')) eyeColor = '#ff2d2d';
    if (c.kind === 'virus') eyeColor = chance(0.5) ? '#ff2d2d' : '#1a1a1a';

    const bob = (c.bob || 0) + (pose.bob || 0);
    const col = bodyColor(c);
    const spriteOpts = { color: col, legFrame, armUp: armOther, armUpHand: armHand, dir: c.dir, blink: c.blink > 0, mask: c.kind === 'rogue', eyeColor, bob };

    if (c.kind === 'virus') {
      const k = c.virus.age / c.virus.life;
      const j = (1 + k * 4) * P * 0.3;
      g.globalAlpha = alpha * 0.7;
      drawSprite(g, -j * rnd(0.5, 1.5), 0, P, Object.assign({}, spriteOpts, { color: '#ff00ff', eyeColor: '#ff00ff' }));
      drawSprite(g, j * rnd(0.5, 1.5), 0, P, Object.assign({}, spriteOpts, { color: '#00e5ff', eyeColor: '#00e5ff' }));
      g.globalAlpha = alpha;
      drawSprite(g, rnd(-1, 1) * j * 0.3, 0, P, Object.assign({}, spriteOpts, { color: chance(0.15) ? '#1a1a1a' : col }));
      // slice tears
      for (let i = 0; i < 1 + k * 4; i++) {
        if (chance(0.4)) { g.fillStyle = pick(['#ffffff', '#5FD35B', '#1a1a1a']); g.fillRect(-6 * P + rnd(-2, 2) * P, -8 * P + rnd(0, 8) * P, rnd(2, 8) * P, P * rnd(0.3, 1)); }
      }
    } else {
      drawSprite(g, 0, 0, P, spriteOpts);
    }

    // held / worn item
    if (item && !pose.hide && item.base.anim !== 'ride' || (item && item.base.anim === 'ride' && item.base.param === 'rocket' && !c.rocketT)) {
      const ipx = itemPx(c, P) * (pose.scale || 1);
      const tp = I.T[item.base.tpl];
      if (item.mod.alpha) g.globalAlpha = alpha * item.mod.alpha;
      if (pose.worn) {
        const tpl = item.base.tpl;
        let px = P * 0.8, left, top;
        const w = tp.g[0].length, h = tp.g.length;
        if (tpl === 'glasses') { px = P; left = -4.5 * P; top = -8 * P + bob * P; }
        else if (tpl === 'headphones') { px = P * 1.25; left = -w * px / 2; top = -8 * P - 1.2 * px + bob * P; }
        else { px = P * 0.8 * (item.mod.scale || 1); left = -w * px / 2; top = -8 * P - h * px + px * 0.5 + bob * P; }
        I.draw(g, item, left + (tp.grip[0] + 0.5) * px, top + (tp.grip[1] + 0.5) * px, px, S.time);
      } else if (pose.abs) {
        g.save(); g.translate(pose.abs.x * P * c.dir, pose.abs.y * P); g.rotate(pose.ang || 0);
        I.draw(g, item, 0, 0, ipx, S.time); g.restore();
      } else {
        const hu = handUnits(pose.armUp || 0);
        g.save();
        g.translate((hu.x + (pose.dx || 0)) * P * c.dir, (hu.y + (pose.dy || 0) + bob) * P);
        g.scale(c.dir, 1);
        g.rotate(pose.ang || 0);
        I.draw(g, item, 0, 0, ipx, S.time);
        g.restore();
      }
      g.globalAlpha = alpha;
    }

    // force field
    if (c.powers.has('shield') || c.shieldT > 0) {
      g.globalAlpha = 0.18 + sin(S.time * 4) * 0.05;
      g.fillStyle = '#56CCF2';
      g.beginPath(); g.ellipse(0, -4 * P, 8.5 * P, 7 * P, 0, 0, PI * 2); g.fill();
      g.globalAlpha = 0.5; g.strokeStyle = '#56CCF2'; g.lineWidth = 2; g.stroke();
      g.globalAlpha = alpha;
    }
    if (c.frozen > 0) {
      g.globalAlpha = 0.35; g.fillStyle = '#BFEFFF';
      g.fillRect(-7 * P, -9 * P, 14 * P, 9 * P);
      g.globalAlpha = 0.8; g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(-7 * P, -9 * P, 14 * P, 9 * P);
    }
    g.restore();

    // item extra draws (beams, lines, clouds…)
    if (item && ANIM[item.base.anim].draw && !pose.hide) { g.save(); ANIM[item.base.anim].draw(g, c, c.ist); g.restore(); }

    // modifier aura
    if (item && item.mod.fx && !pose.hide && chance(0.25)) {
      const t = tipScreen(c), fx = item.mod.fx;
      const conf = {
        sparkle: ['star', '#F2C94C'], glint: ['star', '#ffffff'], rainbow: ['sq', hsl(rnd(360), 85, 60)], stars: ['star', '#C9A0FF'],
        snow: ['sq', '#ffffff'], fire: ['sq', pick(['#F2994A', '#F2C94C', '#E84A5F'])], zap: ['sq', '#F2E14C'], ghost: ['cloud', '#e8ecf2'],
        glow: ['sq', '#FF3EA5'], bubbles: ['bubble', '#7CFC00'], smoke: ['cloud', '#5a5a6a'], dust: ['sq', '#C8B89A'], glitch: ['sq', pick(['#ff00ff', '#00ffff'])],
      }[fx];
      if (conf) addP({ kind: conf[0], x: t.x + rnd(-8, 8), y: t.y + rnd(-8, 8), vx: rnd(-15, 15), vy: fx === 'snow' ? 30 : -30, size: conf[0] === 'cloud' ? 6 : 3, color: conf[1], life: 0.6 });
    }
  }

  function drawShadow(g, c) {
    const p = proj(c);
    const k = Math.max(0.15, 1 - c.h / 400);
    g.globalAlpha = 0.09 * k;
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(p.x, p.fy, 6 * p.P * k, 1.2 * p.P * k, 0, 0, PI * 2); g.fill();
    g.globalAlpha = 1;
  }

  function drawPortal(g, pt) {
    const x = roomX(pt.u, pt.z), y = footY(pt.z), s = depthScale(pt.z);
    const P = 6 * s * 0.9;
    const tp = I.T.portal;
    const age = Math.min(1, (S.time - pt.born) * 2);
    g.save(); g.translate(x, y); g.scale(age, age);
    const w = tp.g[0].length, h = tp.g.length;
    for (let r = 0; r < h; r++) for (let cc = 0; cc < w; cc++) {
      const ch = tp.g[r][cc]; if (ch === '.') continue;
      const ring = ch === 'a' ? 0 : ch === 'b' ? 1 : 2;
      const base = I.colorFor(pt.item, ch, r, S.time);
      g.fillStyle = (Math.floor(S.time * 8 + r + cc + ring * 2) % 4 === 0) ? '#ffffff' : base;
      g.fillRect((cc - w / 2) * P, (r - h) * P, P + 0.5, P + 0.5);
    }
    g.restore();
    if (chance(0.3)) addP({ kind: 'star', x: x + rnd(-4, 4) * P, y: y - rnd(0, 10) * P, size: 3, color: '#C9A0FF', life: 0.5, vy: -20 });
  }

  function drawPlant(g, pl) {
    pl.g += (pl.target - pl.g) * 0.03;
    const x = roomX(pl.u, pl.z), y = footY(pl.z), s = depthScale(pl.z);
    const px = 6 * s * 0.6 * pl.g;
    const tp = I.T[pl.item.base.tpl];
    I.draw(g, pl.item, x + (tp.grip[0] + 0.5 - tp.g[0].length / 2) * px, y - (tp.g.length - tp.grip[1] - 0.5) * px, px, S.time);
  }

  function drawParticles(g, dt) {
    for (const p of S.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= Math.pow(1 / (1 + p.drag), dt * 3); p.vy *= Math.pow(1 / (1 + p.drag), dt * 3); }
      p.x += p.vx * dt + (p.wave ? sin(p.life * 8) * 0.6 : 0); p.y += p.vy * dt;
      const k = clamp(p.life / p.max, 0, 1);
      g.globalAlpha = Math.min(1, k * 2.5);
      if (p.kind === 'sq') { g.fillStyle = p.color; g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      else if (p.kind === 'star') { g.fillStyle = p.color; const s = p.size; g.fillRect(p.x - s / 2, p.y - s * 1.5, s, s * 3); g.fillRect(p.x - s * 1.5, p.y - s / 2, s * 3, s); }
      else if (p.kind === 'bubble') { g.strokeStyle = p.color; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, p.size, 0, PI * 2); g.stroke(); g.fillStyle = '#fff'; g.fillRect(p.x - p.size * 0.4, p.y - p.size * 0.5, 2, 2); }
      else if (p.kind === 'cloud') { g.fillStyle = p.color; g.globalAlpha *= 0.6; const s = p.size * (1.5 - k * 0.5); g.fillRect(p.x - s, p.y - s / 2, s * 2, s); g.fillRect(p.x - s / 2, p.y - s, s, s * 2); }
      else if (p.kind === 'ghost') { g.globalAlpha = k * 0.35; drawSprite(g, p.x, p.y, p.P, { color: p.color, legFrame: -1 }); }
      else if (p.kind === 'txt') {
        g.font = `bold ${p.size}px "Courier New", monospace`; g.textAlign = 'center';
        g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color; g.fillText(p.text, p.x, p.y);
      }
    }
    g.globalAlpha = 1;
    S.parts = S.parts.filter(p => p.life > 0);
  }

  function updateProjs(dt) {
    for (const pr of S.projs) {
      pr.life -= dt;
      pr.vy += (pr.g || 0) * dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.kind === 'bubble') pr.vy = sin(S.time * 3 + pr.x * 0.05) * 20 - 10;
      if (pr.kind === 'firework') {
        addP({ x: pr.x, y: pr.y, vx: rnd(-20, 20), vy: 60, size: 3, color: '#F2C94C', life: 0.4 });
        if (pr.life <= 0) {
          const hue = rnd(360);
          for (let i = 0; i < 50; i++) { const a = rnd(PI * 2), v = rnd(80, 260); addP({ x: pr.x, y: pr.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, drag: 0.8, size: 4, color: hsl(hue + rnd(-30, 30), 90, 60), life: rnd(0.8, 1.6) }); }
          SFX.play('small');
        }
        continue;
      }
      if (pr.kind === 'thrown') {
        if (pr.life <= 0 && pr.target && !pr.target.dead) { knock(pr.target, Math.sign(pr.vx) || 1, 300); SFX.play('bonk'); const q = proj(pr.target); burst(q.x, q.y - 20 * q.s, 8, ['#fff', '#ddd'], 120, 4, 200, 0.4); }
        if (pr.life <= 0 && pr.fade) poof(pr.x, pr.y, 0.6);
        continue;
      }
      // hits
      for (const o of S.clawds) {
        if (o === pr.owner || o.dead || Math.abs(o.z - pr.z) > 0.08) continue;
        if (o.bx == null || pr.x < o.bx || pr.x > o.bx + o.bw || pr.y < o.by || pr.y > o.by + o.bh) continue;
        pr.life = 0;
        burst(pr.x, pr.y, 10, [pr.color, '#ffffff'], 120, 4, 300, 0.5);
        if (pr.kind === 'water') { say(o, pick(['hey!', 'cold!', 'splash']), 0.8); o.state === 'idle' && (o.state = 'air', o.vh = 220); }
        else if (pr.kind === 'dart') { knock(o, Math.sign(pr.vx), 220); SFX.play('bonk'); }
        else if (pr.kind === 'bubble') { o.tkH = 60; setTimeout(() => { o.tkH = null; }, 1800); say(o, 'pop?', 1); }
        else if (pr.kind === 'paint') { o.color = pr.color.startsWith('hsl') ? hsl(rnd(360), 75, 60) : pr.color; }
        break;
      }
      if (pr.x < -20 || pr.x > W + 20) pr.life = 0;
    }
    S.projs = S.projs.filter(p => p.life > 0);
  }
  function drawProjs(g) {
    for (const pr of S.projs) {
      if (pr.kind === 'thrown') { g.save(); g.translate(pr.x, pr.y); g.rotate(S.time * 10); I.draw(g, pr.item, 0, 0, pr.P * 0.5, S.time); g.restore(); continue; }
      if (pr.kind === 'firework') { g.fillStyle = '#E84A5F'; g.fillRect(pr.x - 3, pr.y - 6, 6, 12); continue; }
      if (pr.kind === 'bubble') { g.strokeStyle = '#56CCF2'; g.lineWidth = 2; g.beginPath(); g.arc(pr.x, pr.y, 9, 0, PI * 2); g.stroke(); continue; }
      g.fillStyle = pr.color;
      if (pr.kind === 'dart') { g.fillRect(pr.x - 8, pr.y - 2, 12, 4); g.fillStyle = '#2D9CDB'; g.fillRect(pr.x + 4 * Math.sign(pr.vx), pr.y - 3, 4, 6); }
      else g.fillRect(pr.x - 4, pr.y - 4, 8, 8);
    }
  }

  function drawCracks(g, list, alpha = 1) {
    g.save();
    for (const cr of list) {
      g.globalAlpha = alpha * Math.min(1, cr.life / 4);
      g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = 2; g.beginPath();
      for (const s of cr.segs) { g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); }
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1; g.beginPath();
      for (const s of cr.segs) { g.moveTo(s[0] + 1.5, s[1] + 1.5); g.lineTo(s[2] + 1.5, s[3] + 1.5); }
      g.stroke();
    }
    g.restore();
  }

  function drawSpeech(g, c) {
    if (!c.speech || c.dead) return;
    const p = proj(c);
    const flipped = c.powers.has('antigrav') && c.h > hMax(c) - 30;
    const x = p.x, y = flipped ? p.y + 10 * p.P : p.y - (9 + (c.item && c.pose && c.pose.worn ? 4 : 0)) * p.P - 12;
    let t = c.speech.text;
    g.font = 'bold 13px "Courier New", monospace';
    const w = g.measureText(t).width + 14, h = 22;
    let bx = clamp(x - w / 2, 4, W - w - 4), by = y - h;
    if (c.kind === 'rogue') { bx += rnd(-1, 1); by += rnd(-1, 1); }
    g.fillStyle = '#1a1a1a';
    g.fillRect(bx - 2, by, w + 4, h); g.fillRect(bx, by - 2, w, h + 4);
    g.fillStyle = c.kind === 'virus' ? '#E6FFE6' : '#ffffff';
    g.fillRect(bx, by, w, h);
    g.fillStyle = '#1a1a1a'; g.fillRect(x - 4, by + h, 8, 4); g.fillRect(x - 2, by + h + 4, 4, 3);
    g.fillStyle = c.kind === 'virus' ? '#1a7a1a' : '#1a1a1a';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, bx + w / 2, by + h / 2 + 1);
    g.textBaseline = 'alphabetic';
  }

  function drawSelection(g, c) {
    const p = proj(c);
    const x = p.x, y = p.y - 9.5 * p.P - Math.abs(sin(S.time * 5)) * 6 - (c.pose && c.pose.worn ? 4 * p.P : 0);
    const u = 4;
    g.fillStyle = '#1a1a1a';
    g.fillRect(x - 3 * u, y - 2 * u, 6 * u, u); g.fillRect(x - 2 * u, y - u, 4 * u, u); g.fillRect(x - u, y, 2 * u, u);
  }

  // ---------- main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    S.time += dt;
    for (const c of S.clawds) if (!c.dead) updateClawd(c, dt);
    S.clawds = S.clawds.filter(c => !c.dead);
    for (const c of S.clawds) { if (c.trail.length) { for (const t of c.trail) t.t -= dt; c.trail = c.trail.filter(t => t.t > 0); } }
    updateProjs(dt);
    updateEscapees(dt);
    for (const m of S.marks) m.life -= dt;
    if (S.time % 1 < dt) { S.marks = S.marks.filter(m => m.life > 0); S.splats = S.splats.filter(s => (s.life -= 1) > 0); S.holes = S.holes.filter(h => (h.life -= 1) > 0); }

    // ---- render ----
    const g = ctx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    S.shake *= Math.pow(0.02, dt);
    if (S.shake > 0.3) g.translate(rnd(-S.shake, S.shake), rnd(-S.shake, S.shake));
    drawRoom(g);
    // wall stuff
    for (const s of S.splats) {
      const x = lerp(R.backL, R.backR, s.u), y = lerp(R.backT, R.backB, s.yf);
      g.globalAlpha = Math.min(1, s.life / 5);
      g.fillStyle = s.color;
      for (const b of s.blobs) { const r = s.r * b[2]; g.fillRect(x + b[0] * s.r - r, y + b[1] * s.r - r, r * 2, r * 2); }
    }
    g.globalAlpha = 1;
    drawCracks(g, S.wallCracks, 0.6);
    for (const f of S.fx) if (f.layer === 'wall') { g.save(); f.draw(g, f.life / f.max); g.restore(); }
    // floor stuff
    for (const h of S.holes) {
      const x = roomX(h.u, h.z), y = footY(h.z), s = h.s * 6;
      g.globalAlpha = Math.min(1, h.life / 3); g.fillStyle = '#6B4226';
      g.fillRect(x - 4 * s, y - 0.6 * s, 8 * s, 1.4 * s); g.fillRect(x - 3 * s, y - 1 * s, 6 * s, 2.2 * s);
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    for (const m of S.marks) {
      g.globalAlpha = Math.min(1, m.life / 5);
      g.strokeStyle = m.color; g.lineWidth = m.w * R.unit;
      g.beginPath(); g.moveTo(roomX(m.u1, m.z1), footY(m.z1)); g.lineTo(roomX(m.u2, m.z2), footY(m.z2)); g.stroke();
    }
    g.lineCap = 'butt'; g.globalAlpha = 1;
    for (const f of S.fx) if (f.layer === 'floor') { g.save(); f.draw(g, f.life / f.max); g.restore(); }
    for (const c of S.clawds) drawShadow(g, c);

    // depth-sorted things
    const list = [];
    for (const c of S.clawds) list.push({ z: c.z, c });
    for (const pt of S.portals) list.push({ z: pt.z - 0.001, pt });
    for (const pl of S.plants) list.push({ z: pl.z - 0.0005, pl });
    list.sort((a, b) => a.z - b.z);
    for (const e of list) {
      if (e.c) drawClawd(g, e.c);
      else if (e.pt) drawPortal(g, e.pt);
      else drawPlant(g, e.pl);
    }
    drawProjs(g);
    drawParticles(g, dt);
    for (const f of S.fx) { f.life -= dt; if (f.layer === 'top') { g.save(); f.draw(g, Math.max(0, f.life / f.max)); g.restore(); } }
    S.fx = S.fx.filter(f => f.life > 0);
    g.globalAlpha = 1;
    for (const c of S.selected) drawSelection(g, c);
    let bubbles = 0;
    for (let i = S.clawds.length - 1; i >= 0 && bubbles < 30; i--) { const c = S.clawds[i]; if (c.speech) { drawSpeech(g, c); bubbles++; } }
    for (const cr of S.cracks) cr.life -= dt;
    for (const cr of S.wallCracks) cr.life -= dt * 0.5;
    S.cracks = S.cracks.filter(c => c.life > 0); S.wallCracks = S.wallCracks.filter(c => c.life > 0);
    drawCracks(g, S.cracks, 1);

    if (S.glitchT > 0) {
      S.glitchT -= dt;
      for (let i = 0; i < 8; i++) {
        const y = rnd(H), h = rnd(4, 40), dx = rnd(-40, 40);
        try { g.drawImage(cv, 0, y * DPR, cv.width, h * DPR, dx, y, W, h); } catch (e) { /* ignore */ }
        if (chance(0.3)) { g.globalAlpha = 0.25; g.fillStyle = pick(['#ff00ff', '#00ffff', '#5FD35B']); g.fillRect(0, y, W, h); g.globalAlpha = 1; }
      }
    }
    if (S.flash > 0) { S.flash -= dt * 2.5; g.globalAlpha = Math.max(0, S.flash); g.fillStyle = S.flashColor; g.fillRect(-20, -20, W + 40, H + 40); g.globalAlpha = 1; }

    if (S.time - uiT > 0.25) { uiT = S.time; refreshStats(); }
    requestAnimationFrame(frame);
  }
  let uiT = 0;

  // ---------- input ----------
  let drag = null;
  function hit(x, y) {
    let best = null, bz = -1;
    for (const c of S.clawds) {
      if (c.bx == null) continue;
      if (x >= c.bx && x <= c.bx + c.bw && y >= c.by && y <= c.by + c.bh && c.z > bz) { best = c; bz = c.z; }
    }
    return best;
  }
  function local(ev) { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }

  cv.addEventListener('pointerdown', ev => {
    SFX.unlock();
    const { x, y } = local(ev);
    const c = hit(x, y);
    if (S.mode === 'remove') { if (c) removeClawd(c); return; }
    if (S.mode === 'spawn') { const z = clamp(zFromY(y), 0, 1); spawn(1, { at: { u: clamp(uFromX(x, z), 0.02, 0.98), z } }); return; }
    if (!c) {
      if (!ev.shiftKey) S.selected.clear();
      refreshTarget();
      return;
    }
    cv.setPointerCapture(ev.pointerId);
    const p = proj(c);
    drag = { c, sx: x, sy: y, lx: x, ly: y, vx: 0, vy: 0, moved: false, offY: p.y - y, offX: p.x - x, t: performance.now(), shift: ev.shiftKey, startH: c.h };
  });
  cv.addEventListener('pointermove', ev => {
    const { x, y } = local(ev);
    if (!drag) { cv.style.cursor = hit(x, y) ? (S.mode === 'remove' ? 'not-allowed' : 'grab') : (S.mode === 'spawn' ? 'copy' : 'default'); return; }
    const now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
    drag.vx = lerp(drag.vx, (x - drag.lx) / dt, 0.4); drag.vy = lerp(drag.vy, (y - drag.ly) / dt, 0.4);
    drag.lx = x; drag.ly = y; drag.t = now;
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 5) {
      drag.moved = true;
      const c = drag.c;
      c.state = 'held'; c.carriedBy = null; c.tkH = null; c.target = null; c.rot = 0; c.chuteDelay = -1;
      if (chance(0.4)) say(c, pick(['whoa!', 'hey!', 'where are we going', 'wheee', 'put me down!']), 1.2);
      cv.style.cursor = 'grabbing';
    }
    if (drag.moved) {
      const c = drag.c;
      const feetY = y + drag.offY, fx = x + drag.offX;
      const zAt = clamp(zFromY(feetY), 0, 1);
      if (feetY >= footY(c.z) - 2) { c.z = zAt; c.h = 0; }
      else c.h = Math.min(hMax(c), (footY(c.z) - feetY) / depthScale(c.z));
      c.u = clamp(uFromX(fx, c.z), 0.01, 0.99);
      if (Math.abs(drag.vx) > 50) c.dir = drag.vx > 0 ? 1 : -1;
    }
  });
  function endDrag(ev) {
    if (!drag) return;
    const d = drag; drag = null;
    cv.style.cursor = 'default';
    const c = d.c;
    if (!d.moved) {
      if (d.shift || ev.shiftKey) { S.selected.has(c) ? S.selected.delete(c) : S.selected.add(c); }
      else { S.selected.clear(); S.selected.add(c); }
      refreshTarget();
      if (chance(0.3)) say(c, pick(['hi!', 'yes?', ':)', 'me?', 'hello!']), 1);
      return;
    }
    if (c.dead) return;
    const ds = depthScale(c.z);
    c.vh = clamp(-d.vy / ds * 0.8, -2500, 2500);
    c.vu = clamp(d.vx / pxPerU(c.z) * 0.8, -1.5, 1.5);
    c.spin = clamp(d.vx / 400, -8, 8);
    c.state = 'air';
    const movedUp = c.h - d.startH > 60 || c.vh > 350;
    const thrownDown = d.vy > 700 || (d.startH - c.h > 80);
    if (thrownDown && chance(0.5)) { startJet(c); }
    else if ((movedUp || c.h > 120) && chance(0.55)) { c.chuteDelay = c.vh > 200 ? rnd(0.5, 0.9) : rnd(0.15, 0.4); }
    else if (c.h > 200 && chance(0.4)) say(c, pick(['AAAAA', 'no chute!?', 'uh oh']), 1);
  }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', ev => {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA') return;
    const sel = [...S.selected];
    const k = ev.key;
    if (k === 'Delete' || k === 'Backspace') { sel.forEach(c => removeClawd(c)); refreshTarget(); ev.preventDefault(); return; }
    if (k === 'Escape') { S.selected.clear(); setMode('move'); refreshTarget(); return; }
    if (k === 'a' || k === 'A') { if (ev.metaKey || ev.ctrlKey) { S.clawds.forEach(c => S.selected.add(c)); refreshTarget(); ev.preventDefault(); } else spawn(1); return; }
    if (!sel.length) return;
    if (k === 'ArrowUp') { ev.preventDefault(); sel.forEach(c => { if (c.state !== 'held') { launchUp(c, rnd(1000, 1300)); say(c, pick(['up!', 'boing', 'yeet']), 0.8); } }); }
    if (k === 'ArrowDown') {
      ev.preventDefault();
      sel.forEach(c => {
        if (c.state === 'held') return;
        if (chance(0.5)) startJet(c);
        else if (c.h > 10) { c.state = 'air'; c.vh = -1400; c.chuteDelay = -1; }
        else { c.squash = 1; say(c, pick(['*crouch*', 'down here', 'hmph']), 0.8); }
      });
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      ev.preventDefault();
      const d = k === 'ArrowLeft' ? -1 : 1;
      sel.forEach(c => { if (c.state === 'held') return; c.dir = d; c.state = 'walk'; c.target = { u: clamp(c.u + d * 0.12, 0.01, 0.99), z: c.z }; });
    }
  });

  // ---------- UI ----------
  const SWATCHES = ['#EF6A4C', '#E84A5F', '#F2994A', '#F2C94C', '#B6F03C', '#6FCF97', '#2EBD6B', '#56CCF2', '#2D9CDB', '#4A7BF7', '#9B51E0', '#C9A0FF', '#FF6FB5', '#FF9BD2', '#C08A55', '#8B5A2B', '#9AA0A6', '#333333', '#FFFFFF', '#1F2A44'];
  function targets() { const sel = [...S.selected].filter(c => !c.dead); return sel.length ? sel : S.clawds; }
  function refreshTarget() {
    const n = [...S.selected].filter(c => !c.dead).length;
    $('#target').textContent = n ? `Applying to: ${n} selected Clawd${n > 1 ? 's' : ''}` : `Applying to: ALL ${S.clawds.length} Clawd${S.clawds.length === 1 ? '' : 's'} (click one to select)`;
    $('#target').classList.toggle('all', !n);
    // power button states
    const ts = targets();
    document.querySelectorAll('.power').forEach(b => {
      const id = b.dataset.p;
      b.classList.toggle('on', ts.length > 0 && ts.every(c => c.powers.has(id)));
    });
  }
  function refreshStats() {
    $('#stat-count').textContent = S.clawds.length.toLocaleString();
    $('#stat-rogue').textContent = S.stats.rogue;
    $('#stat-virus').textContent = S.stats.virus;
    $('#stat-escaped').textContent = S.stats.escaped;
    refreshTarget();
  }
  function setMode(m) {
    S.mode = m;
    document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  }

  function buildUI() {
    // top bar
    $('#add1').onclick = () => spawn(1);
    $('#add10').onclick = () => spawn(10);
    $('#add100').onclick = () => spawn(100);
    $('#remove-sel').onclick = () => { const sel = [...S.selected]; if (!sel.length) { toast('Select a Clawd first (click one).'); return; } sel.forEach(c => removeClawd(c)); refreshTarget(); };
    let clearArmed = 0;
    $('#clear').onclick = () => {
      if (performance.now() - clearArmed > 2000) { clearArmed = performance.now(); $('#clear').textContent = 'Sure?'; setTimeout(() => ($('#clear').textContent = 'Clear room'), 2000); return; }
      S.clawds.forEach(c => removeClawd(c, true)); S.clawds = []; S.marks = []; S.splats = []; S.plants = []; S.holes = []; S.portals = []; S.cracks = []; S.wallCracks = []; S.selected.clear();
      $('#clear').textContent = 'Clear room'; clearArmed = 0; SFX.play('remove'); refreshTarget();
    };
    $('#sound').onclick = () => { const on = SFX.toggle(); $('#sound').textContent = on ? 'Sound: on' : 'Sound: off'; };
    document.querySelectorAll('[data-mode]').forEach(b => (b.onclick = () => setMode(S.mode === b.dataset.mode ? 'move' : b.dataset.mode)));
    $('#select-all').onclick = () => { S.clawds.forEach(c => S.selected.add(c)); refreshTarget(); };
    $('#select-none').onclick = () => { S.selected.clear(); refreshTarget(); };
    $('#panel-toggle').onclick = () => document.body.classList.toggle('panel-open');

    // tabs
    document.querySelectorAll('.tab').forEach(t => (t.onclick = () => {
      document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
      document.querySelectorAll('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + t.dataset.tab));
    }));

    // colors
    const sw = $('#swatches');
    for (const col of SWATCHES) {
      const b = document.createElement('button');
      b.className = 'swatch'; b.style.background = col; b.title = col;
      b.onclick = () => { targets().forEach(c => { c.powers.delete('rainbow'); c.color = col; }); SFX.play('pop'); refreshTarget(); };
      sw.appendChild(b);
    }
    $('#custom-color').oninput = e => targets().forEach(c => { c.powers.delete('rainbow'); c.color = e.target.value; });
    $('#random-colors').onclick = () => { targets().forEach(c => { c.powers.delete('rainbow'); c.color = hsl(rnd(360), rnd(60, 85), rnd(50, 68)); }); SFX.play('pop'); };
    $('#classic-color').onclick = () => { targets().forEach(c => { c.powers.delete('rainbow'); c.color = CLASSIC; }); SFX.play('pop'); };

    // powers
    const pw = $('#powers');
    for (const [id, name, desc] of POWERS) {
      const b = document.createElement('button');
      b.className = 'power'; b.dataset.p = id;
      b.innerHTML = `<b>${name}</b><span>${desc}</span>`;
      b.onclick = () => {
        const ts = targets();
        const allHave = ts.length && ts.every(c => c.powers.has(id));
        ts.forEach(c => {
          if (allHave) { c.powers.delete(id); if (id === 'rainbow') c.color = CLASSIC; }
          else {
            c.powers.add(id);
            if (id === 'giant') c.powers.delete('tiny');
            if (id === 'tiny') c.powers.delete('giant');
            const p = proj(c); burst(p.x, p.y - 24 * p.s, 10, ['#F2C94C', '#ffffff', '#C9A0FF'], 120, 4, 0, 0.5);
          }
        });
        SFX.play(allHave ? 'remove' : 'magic');
        refreshTarget();
      };
      pw.appendChild(b);
    }
    $('#powers-clear').onclick = () => { targets().forEach(c => { if (c.powers.has('rainbow')) c.color = CLASSIC; c.powers.clear(); }); refreshTarget(); };
    $('#powers-random').onclick = () => { targets().forEach(c => { c.powers.clear(); const n = 1 + Math.floor(rnd(3)); for (let i = 0; i < n; i++) c.powers.add(pick(POWERS)[0]); if (c.powers.has('giant') && c.powers.has('tiny')) c.powers.delete('tiny'); }); SFX.play('magic'); refreshTarget(); };

    // items
    $('#item-count').textContent = I.list.length.toLocaleString();
    const cats = $('#cats');
    let cat = 'All', query = '', shown = 120;
    for (const cName of I.CATS) {
      const b = document.createElement('button');
      b.className = 'chip' + (cName === 'All' ? ' active' : ''); b.textContent = cName;
      b.onclick = () => { cat = cName; shown = 120; cats.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === b)); renderItems(); };
      cats.appendChild(b);
    }
    const grid = $('#items');
    function filtered() {
      const q = query.trim().toLowerCase();
      return I.list.filter(it => (cat === 'All' || it.base.cat === cat) && (!q || it.name.toLowerCase().includes(q) || it.base.anim.includes(q)));
    }
    function renderItems() {
      const all = filtered();
      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (const it of all.slice(0, shown)) {
        const b = document.createElement('button');
        b.className = 'item'; b.title = `${it.name} — ${it.base.anim}`;
        b.innerHTML = `<img alt="" src="${I.icon(it)}"><span>${it.name}</span>`;
        b.onclick = () => {
          const ts = targets();
          ts.forEach(c => giveItem(c, it));
          SFX.play('pop');
          if (ts.length) { const c = ts[0]; const p = proj(c); text(p.x, p.y - 10 * p.P, it.name, '#1a1a1a', 12, 1.2); }
        };
        frag.appendChild(b);
      }
      grid.appendChild(frag);
      $('#item-shown').textContent = `Showing ${Math.min(shown, all.length).toLocaleString()} of ${all.length.toLocaleString()}`;
      $('#more-items').style.display = all.length > shown ? '' : 'none';
    }
    $('#more-items').onclick = () => { shown += 240; renderItems(); };
    let qt;
    $('#item-search').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { query = e.target.value; shown = 120; renderItems(); }, 120); };
    $('#random-item').onclick = () => { targets().forEach(c => giveItem(c, pick(I.list))); SFX.play('pop'); };
    $('#drop-item').onclick = () => { targets().forEach(c => giveItem(c, null)); SFX.play('remove'); };
    renderItems();
  }

  // ---------- boot ----------
  window.addEventListener('resize', resize);
  resize();
  buildUI();
  // You start in a white room with one Clawd.
  const first = makeClawd({ u: 0.5, z: 0.6 });
  S.clawds.push(first); S.stats.spawned++;
  say(first, 'hi!', 3);
  const params = new URLSearchParams(location.search);
  if (params.has('rogue')) spawn(1, { kind: 'rogue' });
  if (params.has('virus')) spawn(1, { kind: 'virus' });
  if (params.has('n')) spawn(clamp(+params.get('n') || 0, 0, MAX_CLAWDS));
  refreshTarget();
  requestAnimationFrame(frame);

  // little debug / console API
  window.sandbox = { S, spawn, giveItem, items: I, powers: POWERS.map(p => p[0]), byName: n => I.list.find(i => i.name.toLowerCase() === n.toLowerCase()) };
})();
