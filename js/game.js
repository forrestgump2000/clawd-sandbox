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
  const ODDS_ROGUE = 1 / 500, ODDS_VIRUS = 1 / 1000, ODDS_ROBBER = 1 / 100, ODDS_ULTRA = 1 / 10000;
  const MAX_HP = 1000;

  // ---------- state ----------
  const S = {
    clawds: [], parts: [], fx: [], marks: [], splats: [], plants: [], holes: [], portals: [], projs: [], cracks: [], wallCracks: [],
    floor: [], traps: [], games: [], weather: null, nextFid: 1, furn: [], nextFurn: 1, ffSquad: null, ffWanted: [], socials: [], tag: null, conga: null,
    selected: new Set(), mode: 'move', time: 0, shake: 0, flash: 0, flashColor: '#fff', glitchT: 0, nextId: 1,
    stats: { spawned: 0, rogue: 0, virus: 0, escaped: 0, exploded: 0, robber: 0, fallen: 0, couples: 0, babies: 0, ultra: 0, abducted: 0 }, escapees: [],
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
      hp: MAX_HP, maxHp: MAX_HP, hpShow: 0, lastHit: -99, sleepT: 0, dying: 0, loot: [], game: null, seek: null, chase: null, gameCd: 0, soc: null, spose: null, socCd: 0, conga: null, on: null, stackT: 0, grumpyT: 0, love: null, loveT: 0, kids: 0, baby: null,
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
        kind = Math.random() < ODDS_ULTRA ? 'ultravirus' : r < ODDS_VIRUS ? 'virus' : r < ODDS_VIRUS + ODDS_ROGUE ? 'rogue' : r < ODDS_VIRUS + ODDS_ROGUE + ODDS_ROBBER ? 'robber' : 'normal';
      }
      c.kind = kind || 'normal';
      if (opts.color) c.color = opts.color;
      if (c.kind === 'rogue') {
        c.rogue = { phase: 'scheme', t: rnd(3, 6), hits: 0 };
        S.stats.rogue++;
        toast('🚨 A ROGUE CLAWD has appeared (1 in 500). It wants out.');
        SFX.play('alarm');
        say(c, '...', 2);
      } else if (c.kind === 'robber') {
        c.robber = { phase: 'prowl', t: rnd(1, 3) };
        S.stats.robber++;
        toast('🦹 A ROBBER CLAWD showed up (1 in 100). Hide your items!');
        sfx('sneak', c);
        say(c, pick(['heh heh heh', 'nice items...', '*sneaks*']), 2);
      } else if (c.kind === 'virus') {
        c.virus = { life: rnd(9, 14), age: 0 };
        c.color = '#5FD35B';
        S.stats.virus++;
        toast('☣️ A VIRUS CLAWD has spawned (1 in 1,000). Stand back.');
        SFX.play('glitch');
      } else if (c.kind === 'ultravirus') {
        c.virus = { life: 3.5, age: 0 };
        c.color = '#C6FF00';
        S.stats.ultra++;
        toast('☢️ AN ULTRAVIRUS CLAWD (1 in 10,000)! It is trying to get out of the screen...', 4000);
        SFX.play('alarm'); SFX.play('glitch', 0);
        say(c, 'ERR0R', 1.5);
      }
      S.clawds.push(c);
      S.stats.spawned++;
      const p = proj(c);
      poof(p.x, p.y - 20 * p.s, p.s);
      c.vh = 260; c.state = 'air';
      made.push(c);
    }
    if (made.length === 1 && made[0].kind === 'normal') sfx('spawn', made[0], 0.05); else SFX.play('pop');
    reactSpawn(made);
    return made;
  }

  function removeClawd(c, silent) {
    if (c.dead) return;
    c.dead = true;
    loseLove(c, false);
    S.selected.delete(c);
    S.portals = S.portals.filter(p => p.owner !== c);
    for (const o of S.clawds) if (o.carriedBy === c) { o.carriedBy = null; o.state = 'air'; }
    if (!silent) { const p = proj(c); poof(p.x, p.y - 20 * p.s, p.s, c.color); SFX.play('remove'); }
  }

  // ---------- items on clawds ----------
  function giveItem(c, item) {
    if (c.kind === 'robber' && item) { c.loot.push(item); return; }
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
  function knock(o, dir, power = 500, dmg = 0, why = 'an accident') {
    if (o.dead || o.dying > 0) return;
    if (o.shieldT > 0 || o.powers.has('shield')) { const p = proj(o); ring(p.x, p.y - 24 * p.s, 50 * p.s, '#56CCF2', 0.4); return; }
    if (dmg) damage(o, dmg, why);
    if (o.dead || o.dying > 0) return;
    if (o.state === 'held') return;
    if (o.sleepT > 0) o.sleepT = 0;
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
        if (!(o.shieldT > 0 || o.powers.has('shield'))) { o.charred = Math.max(o.charred, 3); damage(o, (power / 700) * 70 * Math.max(0.1, 1 - d / (radius * 1.6)) + 8, 'an explosion'); }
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
          for (const o of nearby(c, 0.09 * sizeOf(c), o => (o.u - c.u) * c.dir > 0)) { knock(o, c.dir, 450, rnd(15, 35), 'a swinging ' + c.item.base.name); sfx(hitSound(c), c); }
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
          sfx(hitSound(c), c);
          if (c.item.base.name === 'Frying Pan' || c.item.base.name === 'Squeaky Hammer') text(x, y - 40, c.item.base.name === 'Frying Pan' ? 'BONK' : 'squeak!', '#1a1a1a', 16);
          if (c.item.base.name === 'Ban Hammer') text(x, y - 40, 'BANNED', '#E84A5F', 16);
          for (const o of nearby(c, 0.1 * sizeOf(c), o => (o.u - c.u) * c.dir > 0)) knock(o, c.dir, 350, rnd(25, 55), 'a ' + c.item.base.name);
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
        if (['laser', 'shrink', 'grow', 'freeze', 'color', 'gravity', 'tickle', 'sleep'].includes(mode)) {
          SFX.play('pew');
          let best = null, bd = 1e9;
          for (const o of S.clawds) {
            if (o === c || o.dead || Math.abs(o.z - z) > 0.08) continue;
            const p = proj(o); const dx = (p.x - tip.x) * c.dir;
            if (dx > 0 && dx < bd && tip.y > p.y - 50 * p.s && tip.y < p.y + 6) { bd = dx; best = o; }
          }
          const x2 = best ? proj(best).x : (c.dir > 0 ? W + 20 : -20);
          const col = { laser: '#E84A5F', shrink: '#9B51E0', grow: '#6FCF97', freeze: '#56CCF2', color: hsl(rnd(360), 90, 60), gravity: '#F2994A', tickle: '#FF9BD2', sleep: '#9B51E0' }[mode];
          const x1 = tip.x, y1 = tip.y;
          addFx(0.25, (g, k) => { g.globalAlpha = k; g.fillStyle = col; g.fillRect(Math.min(x1, x2), y1 - 3, Math.abs(x2 - x1), 6); g.fillStyle = '#fff'; g.fillRect(Math.min(x1, x2), y1 - 1, Math.abs(x2 - x1), 2); });
          if (best) {
            const p = proj(best);
            burst(p.x, y1, 10, [col, '#ffffff'], 120, 5, 100, 0.4);
            if (mode === 'laser') { best.charred = 2.5; knock(best, c.dir, 250, rnd(15, 30), 'a stray laser'); }
            if (mode === 'gravity') { best.state = 'air'; best.vh = 1100; if (chance(0.6)) best.chuteDelay = 0.8; }
            if (mode === 'tickle') { best.dance = 3; say(best, 'HAHAHA', 1.5); }
            if (mode === 'sleep') { best.sleepT = 5; }
            if (mode === 'shrink') { best.sizeTarget = 0.45; best.sizeFxT = 10; say(best, 'eep!', 1); }
            if (mode === 'grow') { best.sizeTarget = 1.9; best.sizeFxT = 10; say(best, 'WHOA', 1); }
            if (mode === 'freeze') best.frozen = 4;
            if (mode === 'color') best.color = col.startsWith('hsl') ? hsl(rnd(360), 75, 62) : col;
          }
          return;
        }
        SFX.play('pew');
        const col = { water: '#56CCF2', dart: '#F2994A', bubble: '#BFEFFF', paint: hsl(rnd(360), 80, 55), arrow: '#8B5A2B', pebble: '#7A7A7A' }[mode] || '#333';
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
          if (s.bites === 3) { const m = c.item.base.param; if (m === 'grow') { c.sizeTarget = 1.8; c.sizeFxT = 8; } else if (m === 'shrink') { c.sizeTarget = 0.5; c.sizeFxT = 8; } s.regen = rnd(2, 4); text(p.x, p.y - 10 * p.P, pick(['yum!', 'burp', 'delish', 'more?']), '#1a1a1a', 13, 1.4); }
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
          sfx(instrumentOf(c.item.base.name), c, 0.16);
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
          S.projs.push({ x: s.bob.x, y: s.bob.y, vx: -c.dir * 120, vy: -520, g: 900, z: c.z, kind: 'thrown', item: f, P: proj(c).P, life: 1.1, owner: c, toFloor: true });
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
        if (chance(0.2)) { const f = pick(I.list.filter(it => it.base.anim === 'shine')); say(c, 'found a ' + f.name + '!', 2); const p = proj(c); S.projs.push({ x: p.x + c.dir * 7 * p.P, y: p.fy, vx: 0, vy: -500, g: 900, z: c.z, kind: 'thrown', item: f, P: p.P, life: 1.1, owner: c, toFloor: true }); }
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

  // =====================================================================
  // HP, accidental damage and (rare) death
  // =====================================================================
  function damage(o, amt, why) {
    if (!o || o.dead || o.dying > 0 || !(amt > 0)) return;
    if (o.shieldT > 0 || o.powers.has('shield')) return;
    amt = Math.max(1, Math.round(amt * rnd(0.8, 1.2)));
    o.hp -= amt; o.hpShow = 3; o.lastHit = S.time;
    if (ACTOR && ACTOR !== o && isFireHarm(ACTOR, why)) smokeReport(ACTOR, o, why);
    if (o.hp > 0) reactHit(o, amt);
    const p = proj(o);
    addP({ kind: 'txt', text: '-' + amt, x: p.x + rnd(-10, 10), y: p.y - 9 * p.P, vx: rnd(-15, 15), vy: -70, size: 12 + Math.min(10, amt / 12), color: '#E84A5F', life: 0.9 });
    if (o.kind === 'robber' && o.loot.length && amt >= 8) spillLoot(o, pick(['BUSTED!', 'my loot!', 'not the loot!']));
    if (o.hp <= 0) killClawd(o, why);
  }
  function killClawd(c, why) {
    c.hp = 0; c.dying = 2.6; c.state = 'dying'; c.speech = null;
    if (c.game) endGame(c.game);
    if (c.item) { dropItem(c.item, c.u, c.z, c.h + 30, 300); c.item = null; c.ist = null; }
    if (c.loot.length) spillLoot(c);
    S.portals = S.portals.filter(p => p.owner !== c);
    for (const o of S.clawds) { if (o.carriedBy === c) o.carriedBy = null; if (o.chase === c) o.chase = null; }
    c.carrying = null;
    S.stats.fallen++;
    reactKO(c);
    loseLove(c, true);
    if (c.soc) endSocial(c.soc);
    say(c, pick(['tell my items I loved them', 'x_x', 'I regret nothing', 'avenge me', 'it took a LOT', 'worth it']), 2.4);
    toast(`💀 A Clawd went down after ${why || 'one hit too many'}. (That took a lot.)`);
    sfx('ko', c);
  }
  function updateDying(c, dt) {
    c.dying -= dt;
    if (c.h > 0) { c.vh -= G * dt; c.h = Math.max(0, c.h + c.vh * dt); }
    c.rot = lerp(c.rot, (PI / 2) * c.dir, Math.min(1, dt * 6));
    c.pose = null; c.trail.length = 0;
    if (c.speech) { c.speech.t -= dt; if (c.speech.t <= 0) c.speech = null; }
    if (c.dying <= 0) {
      const p = proj(c);
      addP({ kind: 'ghost', x: p.x, y: p.y - 6 * p.P, vy: -60, P: p.P, color: '#ffffff', life: 2 });
      sfx('ghost', c);
      text(p.x, p.y - 10 * p.P, '✝', '#9aa0a6', 18, 1.5);
      removeClawd(c, true);
      refreshTarget();
    }
  }
  function drawHp(g, c, P) {
    const w = Math.max(30, 9 * P), h = Math.max(4, P * 0.7);
    const x = -w / 2, y = -8 * P - 3.2 * P - (c.pose && c.pose.worn ? 4 * P : 0);
    const k = clamp(c.hp / c.maxHp, 0, 1);
    g.save(); g.globalAlpha = Math.min(1, Math.max(c.hpShow, S.selected.has(c) ? 1 : 0));
    g.fillStyle = '#1a1a1a'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = k > 0.5 ? '#2EBD6B' : k > 0.25 ? '#F2C94C' : '#E84A5F'; g.fillRect(x, y, w * k, h);
    g.restore();
  }

  // =====================================================================
  // Items on the floor — whoever grabs it, has it
  // =====================================================================
  function dropItem(item, u, z, h = 0, vh = 0, forC = null) {
    if (!item) return null;
    if (S.floor.length >= 500) { const old = S.floor.shift(); poof(roomX(old.u, old.z), footY(old.z), 0.5); }
    const f = { item, u: clamp(u, 0.01, 0.99), z: clamp(z, 0, 1), h, vh, vu: rnd(-0.06, 0.06), spin: h > 0 || vh > 0 ? rnd(-6, 6) : 0, rot: 0, forC, id: S.nextFid++ };
    S.floor.push(f);
    return f;
  }
  function dropForTargets(getItem, nIfNone = 1) {
    const sel = [...S.selected].filter(c => !c.dead && c.dying <= 0).slice(0, 80);
    if (sel.length) sel.forEach(c => dropItem(getItem(), c.u + c.dir * 0.035, clamp(c.z + 0.015, 0, 1), rnd(260, 420), 0, c));
    else for (let i = 0; i < nIfNone; i++) dropItem(getItem(), rnd(0.06, 0.94), rnd(0.05, 0.95), rnd(300, 500), 0);
    SFX.play('whoosh');
  }
  function updateFloor(dt) {
    for (const f of S.floor) {
      if (f.held) continue;
      if (f.h > 0 || f.vh > 0) {
        f.vh -= G * dt; f.h += f.vh * dt;
        f.u = clamp(f.u + f.vu * dt, 0.01, 0.99); f.rot += f.spin * dt;
        if (f.vh < -300 && !f.bonked) {
          for (const o of S.clawds) {
            if (o.dead || o.dying > 0 || Math.abs(o.u - f.u) > 0.025 || Math.abs(o.z - f.z) > 0.035) continue;
            const top = o.h + 52 * sizeOf(o);
            if (f.h < top && f.h > top - 25) { f.bonked = true; damage(o, 3, 'a falling ' + f.item.name); say(o, pick(['ow!', 'my head', 'bonk', 'who threw that']), 1); f.vh = 220; f.vu = rnd(-0.15, 0.15); break; }
          }
        }
        if (f.h <= 0) {
          f.h = 0;
          if (f.vh < -260) { f.vh = -f.vh * 0.3; burst(roomX(f.u, f.z), footY(f.z), 5, ['#dddddd', '#eeeeee'], 80, 4, 200, 0.4); SFX.play('bonk', 0.25); }
          else { f.vh = 0; f.spin = 0; f.vu = 0; f.rot = Math.round(f.rot / PI) * PI * 0 + 0; }
        }
      }
    }
  }
  function drawFloorItem(g, f) {
    const ds = depthScale(f.z);
    const x = roomX(f.u, f.z), fy = footY(f.z), y = fy - f.h * ds;
    const px = ds * 7.5 * 0.55 * Math.min(1.6, f.item.mod.scale || 1);
    const tp = I.T[f.item.base.tpl], w = tp.g[0].length, h = tp.g.length;
    // shadow
    g.globalAlpha = 0.08; g.fillStyle = '#000';
    g.beginPath(); g.ellipse(x, fy, w * px * 0.6, px * 1.2, 0, 0, PI * 2); g.fill(); g.globalAlpha = 1;
    const cy = y - (h * px) / 2;
    g.save(); g.translate(x, cy);
    if (f.rot) g.rotate(f.rot);
    if (f.held) g.rotate(sin(S.time * 10) * 0.15);
    I.draw(g, f.item, (tp.grip[0] + 0.5 - w / 2) * px, (tp.grip[1] + 0.5 - h / 2) * px, px, S.time);
    g.restore();
    f.bx = x - (w * px) / 2 - 6; f.by = cy - (h * px) / 2 - 6; f.bw = w * px + 12; f.bh = h * px + 12;
    if (f.h <= 0 && chance(0.01)) addP({ kind: 'star', x: x + rnd(-w, w) * px * 0.5, y: cy + rnd(-h, h) * px * 0.4, size: 2.5, color: '#F2C94C', life: 0.5 });
  }
  function hitFloor(x, y) {
    let best = null;
    for (const f of S.floor) if (f.bx != null && x >= f.bx && x <= f.bx + f.bw && y >= f.by && y <= f.by + f.bh && (!best || f.z > best.z)) best = f;
    return best;
  }

  // =====================================================================
  // Robber Clawd (1 in 100) — steals items
  // =====================================================================
  function spillLoot(c, msg) {
    if (!c.loot.length) return;
    for (const it of c.loot) { const f = dropItem(it, c.u + rnd(-0.03, 0.03), c.z + rnd(-0.03, 0.03), c.h + 30, rnd(300, 650)); if (f) f.vu = rnd(-0.35, 0.35); }
    const p = proj(c);
    text(p.x, p.y - 12 * p.P, '$$$', '#D4A017', 16, 1.2);
    c.loot = [];
    if (msg) say(c, msg, 1.6);
    sfx('coins', c);
    if (c.robber) { c.robber.phase = 'flee'; c.robber.t = 3; c.target = { u: c.u < 0.5 ? rnd(0.7, 0.98) : rnd(0.02, 0.3), z: rnd(0.05, 0.95) }; c.state = 'walk'; }
    SFX.play('pop');
  }
  function updateRobber(c, dt) {
    const r = c.robber;
    if (!r || c.state === 'held' || c.state === 'octo' || c.state === 'stacked' || c.state === 'air' || c.state === 'chute' || c.state === 'jet' || c.frozen > 0 || c.sleepT > 0) return;
    r.t -= dt;
    if (r.phase === 'prowl') {
      if (chance(dt * 0.25)) say(c, pick(['heh heh heh', '*sneaks*', 'nice items you got there', 'shhh', 'nothing to see here', 'I am just a normal Clawd']), 1.6);
      if (r.t <= 0) {
        let best = null, bd = 1e9;
        for (const f of S.floor) { if (f.held || f.h > 40) continue; const d = Math.hypot(f.u - c.u, f.z - c.z) * 0.8; if (d < bd) { bd = d; best = { f }; } }
        for (const o of S.clawds) { if (o === c || o.dead || o.dying > 0 || !o.item || o.kind === 'robber' || o.game) continue; const d = Math.hypot(o.u - c.u, o.z - c.z); if (d < bd) { bd = d; best = { o }; } }
        if (best && c.loot.length < 40) { r.phase = 'stalk'; r.tgt = best; r.t = 14; } else r.t = rnd(2, 4);
      }
    } else if (r.phase === 'stalk') {
      const tg = r.tgt;
      const pos = tg.f ? (S.floor.includes(tg.f) && !tg.f.held ? tg.f : null) : (!tg.o.dead && tg.o.dying <= 0 && tg.o.item && !tg.o.game ? tg.o : null);
      if (!pos || r.t <= 0) { r.phase = 'prowl'; r.t = rnd(1, 3); return; }
      c.state = 'walk'; c.target = { u: pos.u, z: pos.z };
      if (Math.hypot(pos.u - c.u, pos.z - c.z) < 0.03) {
        const p = proj(c);
        if (tg.f) { S.floor.splice(S.floor.indexOf(tg.f), 1); c.loot.push(tg.f.item); say(c, pick(['mine now', 'finders keepers', 'yoink']), 1.2); }
        else {
          const o = tg.o, it = o.item;
          S.portals = S.portals.filter(q => q.owner !== o);
          o.item = null; o.ist = null; c.loot.push(it);
          say(o, pick(['HEY! THIEF!', 'my ' + it.base.name + '!!', 'STOP RIGHT THERE', 'give that back!', 'ROBBER!']), 2);
          if (chance(0.75)) { o.chase = c; o.chaseT = rnd(4, 7); }
          say(c, pick(['heh', 'thanks!', 'snatched', 'see ya']), 1.2);
        }
        burst(p.x, p.y - 4 * p.P, 8, ['#F2C94C', '#D4A017'], 100, 4, 200, 0.4);
        sfx('swipe', c);
        r.phase = 'flee'; r.t = 3.5;
        c.target = { u: c.u < 0.5 ? rnd(0.7, 0.98) : rnd(0.02, 0.3), z: rnd(0.05, 0.95) };
      }
    } else if (r.phase === 'flee') {
      if (c.state !== 'walk' || !c.target) { c.state = 'walk'; c.target = { u: rnd(0.02, 0.98), z: rnd(0.05, 0.95) }; }
      if (r.t <= 0) { r.phase = 'prowl'; r.t = rnd(2, 5); }
    }
  }

  // =====================================================================
  // Floor traps (banana peels, marbles)
  // =====================================================================
  function checkTraps(c) {
    for (let i = 0; i < S.traps.length; i++) {
      const t = S.traps[i];
      if (Math.abs(t.u - c.u) < 0.018 && Math.abs(t.z - c.z) < 0.025 && t.armed <= S.time) {
        knock(c, c.dir, 450, rnd(5, 12), 'a ' + (t.kind === 'peel' ? 'banana peel' : 'marble'));
        sfx('slip', c);
        c.spin = c.dir * 12;
        say(c, pick(['WHOA', 'AAAH', 'who left this here', 'slippery!']), 1.2);
        if (t.kind === 'peel') S.traps.splice(i, 1); else t.armed = S.time + 2;
        return;
      }
    }
  }
  function drawTraps(g) {
    for (const t of S.traps) {
      const x = roomX(t.u, t.z), y = footY(t.z), ds = depthScale(t.z);
      g.globalAlpha = Math.min(1, t.life / 3);
      if (t.kind === 'marbles') {
        const P = 3 * ds;
        [[-3, 0, '#56CCF2'], [2, -1, '#E84A5F'], [5, 1, '#6FCF97'], [-1, 2, '#F2C94C'], [-5, -1, '#9B51E0']].forEach(([dx, dy, col]) => { g.fillStyle = col; g.fillRect(x + dx * P, y + dy * P - P, P * 1.6, P * 1.6); });
      } else {
        const px = 7.5 * ds * 0.45;
        g.save(); g.translate(x, y - px); g.rotate(PI / 2);
        I.draw(g, t.item, 0, 0, px, S.time); g.restore();
      }
    }
    g.globalAlpha = 1;
  }

  // =====================================================================
  // Weather (Weather Machine, Snow Globe, Rain Stick, Sun Orb)
  // =====================================================================
  function weatherTick(g, dt) {
    const w = S.weather; if (!w) return;
    w.t -= dt; if (w.t <= 0) { S.weather = null; return; }
    const k = Math.min(1, w.t, (5 - w.t) * 2);
    if (w.kind === 'snow') { for (let i = 0; i < 3; i++) addP({ x: rnd(W), y: -5, vx: rnd(-20, 20), vy: rnd(40, 90), size: rnd(3, 6), color: pick(['#cfe6f3', '#b9dcef']), life: H / 60, wave: true }); }
    else if (w.kind === 'rain') { for (let i = 0; i < 5; i++) addP({ x: rnd(W), y: -5, vx: -40, vy: rnd(600, 800), size: 3, color: '#56CCF2', life: H / 650 }); }
    else if (w.kind === 'sun') {
      g.save(); g.globalAlpha = 0.15 * k; g.fillStyle = '#F2C94C'; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.25 * k; g.fillStyle = '#F2C94C';
      for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.22 + sin(S.time) * 0.03; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * W * 1.5, Math.sin(a) * W * 1.5); g.lineTo(Math.cos(a + 0.06) * W * 1.5, Math.sin(a + 0.06) * W * 1.5); g.closePath(); g.fill(); }
      g.restore();
    } else if (w.kind === 'rainbow') {
      const cx = (R.backL + R.backR) / 2, cy = R.backB, r0 = (R.backR - R.backL) * 0.42;
      const cols = ['#E84A5F', '#F2994A', '#F2C94C', '#6FCF97', '#2D9CDB', '#9B51E0'];
      g.save(); g.globalAlpha = 0.55 * k;
      cols.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 10 * R.unit; g.beginPath(); g.arc(cx, cy, r0 - i * 10 * R.unit, PI, 0); g.stroke(); });
      g.restore();
    }
  }

  // =====================================================================
  // Multi-Clawd sports games
  // =====================================================================
  const ROLE = c => (c.item && c.item.base.sport) || '';
  function findGames() {
    if (S.games.length >= 25) return;
    const free = S.clawds.filter(c => !c.dead && c.dying <= 0 && !c.game && !c.soc && !c.conga && !c.on && c.state !== 'furn' && !carrying(c) && c.gameCd <= S.time && c.state !== 'held' && c.kind !== 'robber' && c.kind !== 'virus' && c.sleepT <= 0);
    const by = {};
    for (const c of free) { const r = ROLE(c); if (r) (by[r] = by[r] || []).push(c); }
    const pairUp = (A, B, type, maxD = 0.9) => {
      for (const a of A) {
        if (a.game) continue;
        let best = null, bd = maxD;
        for (const b of B) { if (b === a || b.game) continue; const d = Math.hypot(a.u - b.u, a.z - b.z); if (d < bd) { bd = d; best = b; } }
        if (best) startGame(type, a, best);
      }
    };
    if (by.bat && by.baseball) pairUp(by.bat, by.baseball, 'baseball', 2);
    if (by.racket) pairUp(by.racket, by.racket, 'tennis');
    if (by.stick) pairUp(by.stick, by.stick, 'hockey');
    if (by.gloves) pairUp(by.gloves, by.gloves, 'boxing');
    if (by.ball) {
      const idle = free.filter(c => !c.item && c.kind === 'normal' && !c.seek);
      for (const a of by.ball) {
        if (a.game || !chance(0.3)) continue;
        const b = idle.find(o => !o.game && Math.hypot(a.u - o.u, a.z - o.z) < 0.4);
        if (b) startGame('catch', a, b);
      }
    }
  }
  function startGame(type, a, b) {
    const gap = { baseball: 0.44, tennis: 0.42, hockey: 0.36, boxing: 0.075, catch: 0.3 }[type];
    const mu = clamp((a.u + b.u) / 2, gap / 2 + 0.04, 1 - gap / 2 - 0.04), mz = clamp((a.z + b.z) / 2, 0.15, 0.92);
    const aLeft = a.u <= b.u;
    const g = { type, a, b, phase: 'setup', t: 0, pt: 0, step: 'start', score: [0, 0], n: 0, strikes: 0, outs: 0, runs: 0, ball: null, at: a, punchT: new Map(), swingT: new Map(), len: rnd(16, 24) };
    g.spots = new Map([[a, { u: mu + (aLeft ? -1 : 1) * gap / 2, z: mz }], [b, { u: mu + (aLeft ? 1 : -1) * gap / 2, z: mz }]]);
    for (const c of [a, b]) { c.game = g; c.seek = null; c.chase = null; c.atSpot = false; if (c.ist) c.ist.using = false; if (c.state === 'use') c.state = 'idle'; }
    S.games.push(g);
    const p = proj(a);
    say(a, { baseball: 'PLAY BALL!', tennis: 'tennis, anyone?', hockey: 'face-off!', boxing: 'FIGHT ME', catch: 'catch!' }[type], 1.8);
    if (type === 'boxing') { const q = proj(b); text((p.x + q.x) / 2, p.y - 14 * p.P, 'ROUND 1', '#1a1a1a', 16, 1.6); SFX.play('boxbell'); }
  }
  function endGame(g, msg) {
    if (g.over) return;
    g.over = true;
    for (const c of [g.a, g.b]) {
      if (c.game !== g) continue;
      c.game = null; c.gameCd = S.time + rnd(12, 22); c.atSpot = false;
      if (c.state === 'use') { c.state = 'idle'; c.st = rnd(1, 2); }
    }
    if (msg) { const c = g.a.dead ? g.b : g.a; if (!c.dead) { const p = proj(c); text(p.x, p.y - 14 * p.P, msg, '#1a1a1a', 14, 2.2); } }
  }
  function gameBrain(c, dt) {
    const g = c.game, sp = g.spots.get(c); if (!sp) return;
    const du = sp.u - c.u, dz = sp.z - c.z, d = Math.hypot(du, dz);
    if (d > 0.012) {
      c.state = 'walk'; c.atSpot = false;
      const s = moveSpeed(c) * 1.4;
      c.u += du / d * s * dt; c.z += dz / d * s * dt * 1.2;
      if (Math.abs(du) > 0.002) c.dir = du > 0 ? 1 : -1;
      c.walkT += dt * 1.4;
    } else {
      c.state = 'use'; c.atSpot = true;
      const o = g.a === c ? g.b : g.a; c.dir = o.u > c.u ? 1 : -1;
    }
  }
  function roleOk(g) {
    const ra = ROLE(g.a), rb = ROLE(g.b);
    if (g.type === 'baseball') return ra === 'bat' && rb === 'baseball';
    if (g.type === 'tennis') return ra === 'racket' && rb === 'racket';
    if (g.type === 'hockey') return ra === 'stick' && rb === 'stick';
    if (g.type === 'boxing') return ra === 'gloves' && rb === 'gloves';
    if (g.type === 'catch') return ra === 'ball' && !g.b.item;
    return false;
  }
  function handPt(c, up = 0) { const p = proj(c); return { x: p.x + c.dir * 5.5 * p.P, y: p.y - (5.5 + up) * p.P, P: p.P, p }; }
  function launch(g, from, to, T, arc, item, extra) {
    g.ball = Object.assign({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, x: from.x, y: from.y, t: 0, T, arc, item, P: from.P || 6, done: false }, extra || {});
  }
  function stepBall(g, dt) {
    const b = g.ball; if (!b) return;
    b.t += dt; const k = Math.min(1, b.t / b.T);
    b.x = lerp(b.x0, b.x1, k); b.y = lerp(b.y0, b.y1, k) - b.arc * 4 * k * (1 - k);
    if (k >= 1) b.done = true;
  }
  function cheer(near, lines) {
    for (const o of S.clawds) if (!o.game && !o.dead && o.dying <= 0 && Math.abs(o.u - near.u) < 0.45 && Math.abs(o.z - near.z) < 0.45 && chance(0.5)) { say(o, pick(lines), 1.4); if (o.h < 1 && o.state !== 'held') { o.state = 'air'; o.vh = 220; } }
  }
  function hitSpectators(x, y, g, why) {
    for (const o of S.clawds) {
      if (o === g.a || o === g.b || o.dead || o.bx == null) continue;
      if (x > o.bx - 10 && x < o.bx + o.bw + 10 && y > o.by - 10 && y < o.by + o.bh + 10) { knock(o, chance(0.5) ? 1 : -1, 350, rnd(12, 25), why); say(o, pick(['OW!', 'MY HEAD', 'heads up next time']), 1.2); return true; }
    }
    return false;
  }
  const GAME = {
    baseball(g, dt) {
      const bat = g.a, pit = g.b;
      const sw = g.swingT.get(bat);
      const sk = sw != null ? (g.t - sw) / 0.28 : 9;
      bat.pose = sk < 1 ? { ang: lerp(-2.0, 2.1, sk), armUp: 1, both: true } : sk < 3 ? { ang: 2.1, armUp: 0, both: true } : { ang: -1.25 + sin(g.t * 3) * 0.08, armUp: 1, dx: -1.5, both: true };
      const pitHasBall = !g.ball && g.step !== 'flight' && g.step !== 'result';
      pit.pose = g.step === 'wind' ? { ang: 0, armUp: 2, dy: -1 } : pitHasBall ? { ang: 0, armUp: 0 } : { hide: true, armUp: g.step === 'pitch' ? 1 : 0 };
      if (!(bat.atSpot && pit.atSpot)) return;
      g.pt += dt;
      const ph = proj(bat), pp = proj(pit);
      if (g.step === 'start' && g.pt > 1.0) { g.step = 'wind'; g.pt = 0; }
      else if (g.step === 'wind' && g.pt > 0.7) {
        g.step = 'pitch'; g.pt = 0; g.n++;
        const r = Math.random();
        g.outcome = r < 0.36 ? 'hit' : r < 0.46 ? 'homer' : r < 0.58 ? 'foul' : 'strike';
        const from = handPt(pit, 1), to = { x: ph.x + bat.dir * 4 * ph.P, y: ph.y - 4.5 * ph.P };
        launch(g, from, to, 0.5, 14, pit.item);
        g.swingAt = g.outcome === 'strike' ? (chance(0.7) ? g.t + 0.2 : 99) : g.t + 0.5 - 0.12;
        SFX.play('whoosh');
      } else if (g.step === 'pitch') {
        if (g.swingAt <= g.t && !g.swung) { g.swung = true; g.swingT.set(bat, g.t); SFX.play('whoosh'); }
        stepBall(g, dt);
        if (g.ball && g.ball.done) {
          g.swung = false;
          const o = g.outcome, b = g.ball, dir = bat.dir;
          if (o === 'strike') {
            g.strikes++;
            launch(g, { x: b.x, y: b.y, P: b.P }, { x: b.x - dir * 80, y: ph.fy - 4 }, 0.3, 5, b.item);
            text(ph.x, ph.y - 12 * ph.P, g.strikes >= 3 ? "STRIKE THREE! YOU'RE OUT!" : 'STRIKE ' + g.strikes + '!', '#E84A5F', 14, 1.4);
            if (g.strikes >= 3) { g.outs++; g.strikes = 0; cheer(bat, ['boo!', 'so close', 'ouch']); }
            g.step = 'flight';
          } else {
            sfx('bat', bat);
            burst(b.x, b.y, 8, ['#ffffff', '#F2C94C'], 140, 4, 200, 0.4);
            if (o === 'homer') {
              launch(g, { x: b.x, y: b.y, P: b.P }, { x: b.x + dir * W * 0.9, y: -120 }, 1.4, 260, b.item, { spin: true });
              text(ph.x, ph.y - 13 * ph.P, 'HOME RUN!!', '#D4A017', 18, 2);
              g.runs++; sfx('tada', bat); SFX.play('clap', 0.05); S.shake = Math.max(S.shake, 4);
              for (let i = 0; i < 40; i++) addP({ x: ph.x, y: ph.y - 8 * ph.P, vx: rnd(-220, 220), vy: rnd(-420, -150), g: 500, size: rnd(3, 6), color: hsl(rnd(360), 85, 60), life: rnd(1, 2) });
              cheer(bat, ['HOME RUN!', 'WOOOO', 'LEGEND', 'out of the park!']);
            } else if (o === 'foul') {
              launch(g, { x: b.x, y: b.y, P: b.P }, { x: b.x - dir * rnd(80, 220) * ph.s, y: ph.fy - rnd(0, 60) }, 1.0, 180, b.item, { spin: true, land: true });
              text(ph.x, ph.y - 12 * ph.P, 'FOUL BALL', '#1a1a1a', 13, 1.3);
              if (g.strikes < 2) g.strikes++;
            } else {
              const lineDrive = chance(0.12);
              const tx = lineDrive ? pp.x : pp.x + dir * rnd(-60, 220) * pp.s;
              const ty = lineDrive ? pp.y - 5 * pp.P : pp.fy - rnd(-30, 60);
              launch(g, { x: b.x, y: b.y, P: b.P }, { x: tx, y: ty }, lineDrive ? 0.45 : 1.2, lineDrive ? 20 : rnd(90, 220), b.item, { spin: true, land: true, lineDrive });
              text(ph.x, ph.y - 12 * ph.P, pick(['HIT!', 'BASE HIT!', 'CRACK!', 'nice hit!']), '#1a1a1a', 14, 1.3);
              g.runs += chance(0.3) ? 1 : 0;
              cheer(bat, ['WOO!', 'nice hit!', 'run!!', 'GO GO GO']);
            }
            g.step = 'flight';
          }
          g.pt = 0;
        }
      } else if (g.step === 'flight') {
        stepBall(g, dt);
        if (g.ball && g.ball.done) {
          const b = g.ball;
          if (b.lineDrive) { knock(pit, bat.dir, 400, rnd(15, 30), 'a line drive'); say(pit, 'OOF. line drive', 1.4); }
          else if (b.land) hitSpectators(b.x, b.y, g, 'a stray baseball');
          g.ball = null; g.step = 'result'; g.pt = 0;
        }
      } else if (g.step === 'result' && g.pt > 1.1) { g.step = 'start'; g.pt = 0; }
      if ((g.n >= 9 || g.outs >= 2) && g.step === 'start') endGame(g, `GAME OVER — ${g.runs} run${g.runs === 1 ? '' : 's'}`);
    },
    rally(g, dt) {
      const { a, b } = g, type = g.type;
      const poseFor = c => {
        const sw = g.swingT.get(c), k = sw != null ? (g.t - sw) / 0.25 : 9;
        if (type === 'catch') return c === a ? (g.holder === a ? { ang: 0, armUp: 1 } : { hide: true, armUp: g.ball ? 1 : 0, both: true }) : { armUp: 1, both: true };
        if (type === 'hockey') return k < 1 ? { ang: lerp(2.2, 3.3, k), armUp: 0 } : { ang: 2.8 + sin(g.t * 4) * 0.08, armUp: 0, dx: -0.5 };
        return k < 1 ? { ang: lerp(-1.6, 1.8, k), armUp: 1 } : { ang: -0.5 + sin(g.t * 4) * 0.06, armUp: 0 };
      };
      a.pose = poseFor(a); b.pose = poseFor(b);
      if (!(a.atSpot && b.atSpot)) return;
      g.pt += dt;
      const ballItem = g.ballItem || (g.ballItem = type === 'catch' ? a.item : type === 'hockey' ? I.byName('Hockey Puck')
        : /Badminton/.test(a.item.base.name) ? I.byName('Shuttlecock') : /Ping|Pickle/.test(a.item.base.name) ? I.byName('Ping Pong Ball') : I.byName('Tennis Ball'));
      const floorBall = type === 'hockey' || (type === 'catch' && /Soccer|Kickball/.test(a.item.base.name));
      const arc = floorBall ? 0 : type === 'catch' ? 110 : /Shuttle/.test(ballItem.base.name) ? 150 : 80;
      const ptOf = c => { const p = proj(c); return floorBall ? { x: p.x + c.dir * 6 * p.P, y: p.fy - 1.2 * p.P, P: p.P } : handPt(c, 2); };
      if (g.holder === undefined) g.holder = a;
      if (!g.ball && g.holder && g.pt > (g.n ? 0.5 : 1.0)) {
        const from = g.holder, to = from === a ? b : a;
        g.swingT.set(from, g.t);
        launch(g, ptOf(from), ptOf(to), floorBall ? 0.6 : 0.9, arc * rnd(0.8, 1.2), ballItem, { to, spin: true });
        g.holder = null; g.n++;
        sfx(type === 'catch' ? 'whoosh' : type === 'hockey' ? 'tock' : 'tock', from, 0.1);
      }
      if (g.ball) {
        const bl = g.ball;
        if (bl.t > bl.T - 0.18 && !bl.swung && type !== 'catch') { bl.swung = true; g.swingT.set(bl.to, g.t); }
        stepBall(g, dt);
        if (bl.done) {
          const missP = type === 'catch' ? 0.1 : type === 'hockey' ? 0.12 : 0.14;
          if (bl.miss) { g.ball = null; g.holder = bl.to; g.pt = 0; }
          else if (chance(missP)) {
            const dir = bl.x1 > bl.x0 ? 1 : -1, p = proj(bl.to);
            launch(g, { x: bl.x, y: bl.y, P: bl.P }, { x: bl.x + dir * 120 * p.s, y: p.fy - 2 }, 0.6, floorBall ? 0 : 30, ballItem, { to: bl.to, miss: true, spin: true });
            const scorer = bl.to === a ? 1 : 0; g.score[scorer]++;
            const TN = ['love', '15', '30', '40', 'game'];
            const msg = type === 'tennis' ? `${TN[Math.min(4, g.score[0])]} - ${TN[Math.min(4, g.score[1])]}` : type === 'hockey' ? 'GOAL!' : pick(['butterfingers!', 'dropped it', 'MISS']);
            text(p.x, p.y - 12 * p.P, msg, '#1a1a1a', 14, 1.4);
            if (type === 'hockey') cheer(bl.to, ['GOAL!', 'what a shot', 'WOO']);
            hitSpectators(bl.x1 + dir * 60, bl.y1, g, 'a stray ' + ballItem.base.name);
          } else {
            g.ball = null; g.holder = bl.to; g.pt = 0;
            if (type !== 'catch') { sfx('tock', bl.to, 0.1); burst(bl.x, bl.y, 4, ['#ffffff'], 80, 3, 100, 0.3); }
            if (g.n % 6 === 0 && chance(0.5)) say(bl.to, pick(['nice one', 'rally!', 'ooh', 'catch!', 'you got this']), 1);
          }
        }
      }
      if (g.t > g.len && !g.ball) endGame(g, type === 'tennis' ? 'game, set, match!' : type === 'hockey' ? `final ${g.score[0]} - ${g.score[1]}` : 'good game!');
    },
    boxing(g, dt) {
      const { a, b } = g;
      for (const c of [a, b]) {
        const pt = g.punchT.get(c), k = pt != null ? (g.t - pt) / 0.3 : 9;
        const out = k < 1 ? (k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6) : 0;
        c.pose = { ang: 1.57, dx: -1.2 + out * 3, armUp: 0.5, bob: -Math.abs(sin(g.t * 7 + (c === a ? 0 : 1.5))) * 0.5 };
      }
      if (!(a.atSpot && b.atSpot)) return;
      g.pt += dt;
      if (g.pt > (g.nextPunch || 0.5)) {
        g.pt = 0; g.nextPunch = rnd(0.35, 0.8);
        const atk = chance(0.5) ? a : b, def = atk === a ? b : a;
        g.punchT.set(atk, g.t);
        const q = proj(def);
        if (chance(0.7)) {
          damage(def, rnd(6, 18), 'a boxing match');
          text(q.x, q.y - 10 * q.P, pick(['POW', 'BAM', 'JAB', 'OOF', 'WHAM']), '#E84A5F', 14, 0.7);
          def.u = clamp(def.u + atk.dir * 0.006, 0.01, 0.99); def.squash = 0.4;
          sfx('punch', def);
        } else text(q.x, q.y - 10 * q.P, 'dodge!', '#555555', 12, 0.6);
        if (!g.over && chance(0.08)) cheer(a, ['FIGHT FIGHT FIGHT', 'ooooh', 'get em!']);
      }
      if (g.t > 13 && !g.over) {
        const w = a.hp >= b.hp ? a : b, l = w === a ? b : a;
        knock(l, w.dir, 520, rnd(10, 20), 'a knockout punch');
        const p = proj(w); text(p.x, p.y - 14 * p.P, 'K.O.! WINNER!', '#D4A017', 16, 2);
        SFX.play('boxbell'); SFX.play('clap', 0.05);
        endGame(g);
      }
    },
  };
  GAME.tennis = GAME.rally; GAME.hockey = GAME.rally; GAME.catch = GAME.rally;
  function updateGames(dt) {
    for (const g of S.games) {
      if (g.over) continue;
      const valid = c => !c.dead && c.dying <= 0 && c.game === g && c.state !== 'held';
      if (!valid(g.a) || !valid(g.b)) { endGame(g); continue; }
      if (!roleOk(g)) { endGame(g, 'game called off'); continue; }
      g.t += dt;
      if (g.phase === 'setup') {
        g.a.pose = g.a.pose || null;
        if (g.a.atSpot && g.b.atSpot) { g.phase = 'play'; g.t = 0; }
        else if (g.t > 12) endGame(g);
        continue;
      }
      GAME[g.type](g, dt);
    }
    S.games = S.games.filter(g => !g.over);
  }
  function drawGameBalls(g) {
    for (const gm of S.games) {
      let x, y, P, item = null;
      if (gm.ball) { ({ x, y, P, item } = gm.ball); }
      else if (gm.type === 'catch' && gm.holder === gm.b && gm.phase === 'play') { const h = handPt(gm.b, 1); x = h.x; y = h.y; P = h.P; item = gm.a.item; }
      if (!item) continue;
      const tp = I.T[item.base.tpl], px = P * 0.5 * Math.min(1.5, item.mod.scale || 1);
      g.save(); g.translate(x, y); if (gm.ball && gm.ball.spin) g.rotate(S.time * 12);
      I.draw(g, item, (tp.grip[0] + 0.5 - tp.g[0].length / 2) * px, (tp.grip[1] + 0.5 - tp.g.length / 2) * px, px, S.time);
      g.restore();
    }
  }

  // =====================================================================
  // New item animations
  // =====================================================================
  const awayTick = (c, dt, s) => { if (s.away > 0) s.away -= dt; };
  Object.assign(ANIM, {
    golf: {
      period: [2, 5], dur: 1.6,
      start(c, s) { s.hit = false; },
      update(c, dt, s) {
        if (!s.hit && s.ut > 1.0) {
          s.hit = true;
          const p = proj(c);
          S.projs.push({ x: p.x + c.dir * 7 * p.P, y: p.fy - p.P, vx: c.dir * rnd(380, 620), vy: -rnd(450, 650), g: 520, z: c.z, kind: 'thrown', item: I.byName('Golf Ball'), P: p.P * 0.9, life: 1.8, owner: c, hits: true, dmg: 15 });
          text(p.x, p.y - 10 * p.P, pick(['FORE!', 'nice shot', 'hole in one?', 'FORE!!']), '#1a1a1a', 13);
          sfx('tock', c);
        }
      },
      pose(c, s) {
        if (!s.using) return { ang: 0.3 };
        if (s.ut < 0.9) return { ang: lerp(PI, 4.3, s.ut / 0.9), armUp: 1, both: true };
        return { ang: lerp(4.3, 1.4, Math.min(1, (s.ut - 0.9) / 0.15)), armUp: 0, both: true };
      },
      draw(g, c, s) { if (s.using && !s.hit) { const p = proj(c), P = p.P; g.fillStyle = '#ffffff'; g.strokeStyle = '#bbbbbb'; g.fillRect(p.x + c.dir * 7 * P - P * 0.45, p.fy - P * 0.9, P * 0.9, P * 0.9); g.strokeRect(p.x + c.dir * 7 * P - P * 0.45, p.fy - P * 0.9, P * 0.9, P * 0.9); } },
    },
    throw: {
      period: [1.5, 4], dur: 0.7, tick: awayTick,
      start(c, s) { s.thrown = false; if (s.away > 0) s.ut = s.dur; },
      update(c, dt, s) {
        if (s.thrown || s.ut < 0.35 || s.away > 0) return;
        s.thrown = true;
        const t = tipScreen(c), m = c.item.base.param, p = proj(c);
        if (m === 'boomerang') { S.projs.push({ kind: 'boomerang', ox: t.x, oy: t.y, x: t.x, y: t.y, dir: c.dir, reach: 280 * p.s, T: 1.6, age: 0, life: 1.6, z: c.z, item: c.item, P: p.P, owner: c, hitSet: new Set() }); s.away = 1.7; sfx('whirr', c); return; }
        const glide = m === 'frisbee' || m === 'plane';
        const others = nearby(c, 0.45, o => (o.u - c.u) * c.dir > 0 && o.dying <= 0);
        const o = others.length ? pick(others) : null;
        let tx, ty;
        if (o) { const q = proj(o); tx = q.x; ty = q.y - 4 * q.P; } else { tx = t.x + c.dir * rnd(150, 350) * p.s; ty = p.fy - 2; }
        const T = glide ? 1.3 : 0.8, g = glide ? 120 : 900;
        S.projs.push({ x: t.x, y: t.y, vx: (tx - t.x) / T, vy: (ty - t.y - 0.5 * g * T * T) / T, g, z: o ? o.z : c.z, kind: 'thrown', item: c.item, P: p.P, life: T, owner: c, target: o,
          dmg: m === 'dart' ? 4 : glide || m === 'tp' ? 0 : 8, kp: glide || m === 'tp' ? 0 : 300, spinR: glide || m === 'dart' ? 0 : 10, trail: m === 'tp' ? '#ffffff' : null });
        if (o && glide) setTimeout(() => !o.dead && say(o, pick(['got it!', 'nice throw', 'whoa']), 1), T * 1000);
        s.away = T + 0.6;
        SFX.play('whoosh');
      },
      pose(c, s) { if (s.away > 0) return { hide: true }; return s.using ? { ang: lerp(-1.6, 1.2, Math.min(1, s.ut / 0.4)), armUp: s.ut < 0.35 ? 2 : 1 } : { ang: 0.2 }; },
    },
    kick: {
      period: [1.2, 3.5], dur: 1.1, tick: awayTick,
      start(c, s) { s.k = false; if (s.away > 0) s.ut = s.dur; },
      update(c, dt, s) {
        if (s.k || s.ut < 0.6 || s.away > 0) return;
        s.k = true;
        const p = proj(c), puck = c.item.base.param === 'puck';
        S.projs.push({ kind: 'roll', x: p.x + c.dir * 7 * p.P, y: p.fy - 1.5 * p.P, vx: c.dir * rnd(420, 650), vy: 0, z: c.z, item: c.item, P: p.P, life: 1.4, owner: c, dmg: 8, hitSet: new Set(), spinR: puck ? 0 : 12 });
        s.away = 1.6; sfx(c.item.base.param === 'puck' ? 'tock' : 'ball', c);
        if (chance(0.3)) text(p.x, p.y - 10 * p.P, pick(['GOAL?', 'kick!', 'pass!', 'GOOOAL']), '#1a1a1a', 12);
      },
      pose(c, s) { if (s.away > 0) return { hide: true }; return { abs: { x: 7 + (s.using ? Math.min(1, s.ut / 0.6) * 0.5 : 0), y: -1.2 }, ang: s.using ? s.ut * 6 : 0, armUp: 0 }; },
    },
    dribble: {
      period: [1, 3], dur: 2.6, tick: awayTick,
      start(c, s) { s.shot = false; if (s.away > 0) s.ut = s.dur; },
      update(c, dt, s) {
        if (s.away > 0) return;
        if (!s.shot && s.ut > 2.1) {
          s.shot = true;
          const t = tipScreen(c), p = proj(c);
          const tx = lerp(R.backL, R.backR, clamp(c.u, 0.1, 0.9)), ty = R.backT + (R.backB - R.backT) * 0.35;
          const T = 1.0, g = 900;
          S.projs.push({ x: t.x, y: t.y, vx: (tx - t.x) / T, vy: (ty - t.y - 0.5 * g * T * T) / T, g, z: c.z, kind: 'thrown', item: c.item, P: p.P, life: T, owner: c, spinR: 8, swish: true });
          const P2 = 6 * R.unit * 0.6;
          addFx(1.8, (gg, k) => { gg.globalAlpha = Math.min(1, k * 3); gg.fillStyle = '#ffffff'; gg.strokeStyle = '#1a1a1a'; gg.lineWidth = 2; gg.fillRect(tx - 6 * P2, ty - 9 * P2, 12 * P2, 8 * P2); gg.strokeRect(tx - 6 * P2, ty - 9 * P2, 12 * P2, 8 * P2); gg.fillStyle = '#E84A5F'; gg.fillRect(tx - 3 * P2, ty - P2, 6 * P2, P2 * 0.8); }, 'wall');
          s.away = T + 0.5;
        } else if (!s.shot && chance(dt * 3)) sfx('ball', c, 0.3);
      },
      pose(c, s) {
        if (s.away > 0) return { hide: true };
        if (!s.using) return { ang: 0 };
        if (s.ut > 1.9) return { abs: { x: 3, y: -11 }, armUp: 2, ang: 0 };
        return { abs: { x: 5.5, y: -1.5 - Math.abs(sin(s.ut * 7)) * 4.5 }, armUp: 0, ang: 0 };
      },
    },
    bowl: {
      period: [2, 5], dur: 1.2, tick: awayTick,
      start(c, s) { s.k = false; if (s.away > 0) s.ut = s.dur; },
      update(c, dt, s) {
        if (s.k || s.ut < 0.7 || s.away > 0) return;
        s.k = true;
        const p = proj(c);
        S.projs.push({ kind: 'roll', x: p.x + c.dir * 7 * p.P, y: p.fy - 2.2 * p.P, vx: c.dir * 520, vy: 0, z: c.z, item: c.item, P: p.P * 1.1, life: 2, owner: c, dmg: 12, kp: 450, hitSet: new Set(), strike: true });
        s.away = 2.3; SFX.play('whoosh');
      },
      pose(c, s) { if (s.away > 0) return { hide: true }; return s.using ? { abs: { x: lerp(-4, 7, Math.min(1, s.ut / 0.7)), y: -2.5 }, ang: 0, armUp: 0 } : { ang: 0 }; },
    },
    lift: {
      period: [1, 3], dur: 2.6,
      start(c, s) { s.rep = 0; },
      update(c, dt, s) {
        const k = Math.floor(s.ut * 1.25);
        if (k !== s.rep) { s.rep = k; const p = proj(c); text(p.x, p.y - 13 * p.P, '+' + k, '#1a1a1a', 12, 0.8); }
        if (chance(dt * 3)) { const p = proj(c); addP({ x: p.x + rnd(-4, 4) * p.P, y: p.y - 7 * p.P, vx: rnd(-40, 40), vy: -60, g: 400, size: 3, color: '#56CCF2', life: 0.6 }); }
      },
      end(c) { c.boostT = 3; if (chance(0.35)) say(c, pick(['gains', 'feel the burn', 'one more?', 'do you even lift']), 1.4); },
      pose(c, s) { if (!s.using) return { ang: 0.1 }; const up = Math.abs(sin(s.ut * PI * 1.25)); return { abs: { x: 0, y: -6 - up * 6 }, armUp: up > 0.5 ? 2 : 1, both: true, ang: 0 }; },
    },
    jumprope: {
      period: [1, 3], dur: 3,
      pose(c, s) { if (!s.using) return { ang: 0.2 }; const a = s.ut * PI * 5; return { hide: true, lift: Math.max(0, -Math.cos(a)) * 1.6, both: true, armUp: 0 }; },
      draw(g, c, s) {
        if (!s.using) return;
        const p = proj(c), P = p.P, a = s.ut * PI * 5, lift = Math.max(0, -Math.cos(a)) * 1.6 * P;
        const hy = p.y - 5.5 * P - lift, lx = p.x - 5.5 * P, rx = p.x + 5.5 * P;
        const my = hy - Math.cos(a) * 7.5 * P;
        g.strokeStyle = I.colorFor(c.item, 'a', 0, S.time); g.lineWidth = Math.max(2, P * 0.4);
        g.beginPath(); g.moveTo(lx, hy); g.quadraticCurveTo(p.x, 2 * my - hy, rx, hy); g.stroke();
        g.fillStyle = I.colorFor(c.item, 'b', 0, S.time); g.fillRect(lx - P * 0.4, hy - P, P * 0.8, P * 1.6); g.fillRect(rx - P * 0.4, hy - P, P * 0.8, P * 1.6);
      },
    },
    hoop: {
      period: [1, 3], dur: 3.5,
      pose(c, s) { return s.using ? { hide: true, sway: sin(s.ut * 12) * 0.07 } : { ang: 0 }; },
      draw(g, c, s) {
        if (!s.using) return;
        const p = proj(c), P = p.P, a = s.ut * 12;
        g.strokeStyle = I.colorFor(c.item, 'a', 0, S.time); g.lineWidth = Math.max(2, P * 0.6);
        g.beginPath(); g.ellipse(p.x + Math.cos(a) * 1.2 * P, p.y - 3 * P + sin(a) * 0.4 * P, 7.5 * P, 1.6 * P, 0, 0, PI * 2); g.stroke();
      },
    },
    punch: {
      period: [0.6, 2], dur: 0.55,
      start(c, s) { s.hit = false; },
      update(c, dt, s) {
        if (s.hit || s.ut < 0.15) return;
        s.hit = true;
        for (const o of nearby(c, 0.07 * sizeOf(c), o => (o.u - c.u) * c.dir > 0)) {
          knock(o, c.dir, 200, rnd(8, 16), 'a stray punch');
          const q = proj(o); text(q.x, q.y - 9 * q.P, pick(['POW', 'BAM', 'WHAM']), '#E84A5F', 14, 0.7); sfx('punch', o);
        }
      },
      pose(c, s) { if (!s.using) return { ang: 1.57, dx: -1.5 }; const k = s.ut / s.dur, out = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7; return { ang: 1.57, dx: -1.5 + out * 3, armUp: 0.5 }; },
    },
    whistle: {
      period: [2, 5], dur: 1,
      start(c) {
        const p = proj(c); text(p.x, p.y - 11 * p.P, 'TWEEEET!', '#1a1a1a', 14, 1);
        for (const o of nearby(c, 0.4)) { if (o.state === 'walk' || o.state === 'idle') { o.state = 'idle'; o.st = 1.5; o.dir = o.u < c.u ? 1 : -1; if (chance(0.3)) say(o, pick(['?', 'what?', 'foul?', 'sorry ref']), 1); } }
      },
      pose(c, s) { return s.using ? { ang: -1.4, dx: -3.5, dy: -0.5, armUp: 1 } : { ang: 0.1 }; },
    },
    gum: {
      period: [2, 5], dur: 2.4,
      end(c) { const p = proj(c); burst(p.x + c.dir * p.P, p.y - 3.5 * p.P, 14, ['#FF9BD2', '#FF6FB5'], 120, 4, 200, 0.5); text(p.x, p.y - 10 * p.P, 'POP', '#FF6FB5', 13); sfx('pop', c); },
      pose() { return { hide: true }; },
      draw(g, c, s) {
        if (!s.using) return;
        const p = proj(c), r = Math.min(1, s.ut / 2.2) * 4.5 * p.P, cx = p.x + c.dir * 0.5 * p.P, cy = p.y - 3.5 * p.P;
        g.globalAlpha = 0.9; g.fillStyle = '#FF9BD2'; g.beginPath(); g.arc(cx, cy, r, 0, PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.fillRect(cx - r * 0.5, cy - r * 0.6, r * 0.25, r * 0.25); g.globalAlpha = 1;
      },
    },
    shout: {
      period: [2, 5], dur: 1.6,
      start(c) {
        say(c, pick(['ATTENTION CLAWDS', 'EVERYBODY DANCE', 'HELLO WORLD', 'WHO TOOK MY PENCIL', 'LUNCH TIME', 'STOP THAT', 'I AM THE CAPTAIN NOW']), 1.6);
        SFX.play('alarm');
        for (const o of nearby(c, 0.35)) if (o.h < 1 && o.state !== 'held' && o.dying <= 0) { o.state = 'air'; o.vh = 260; }
      },
      pose(c, s) { return s.using ? { ang: -0.05, dx: -2, dy: -1, armUp: 1 } : { ang: 0.3 }; },
    },
    teleremote: {
      period: [3, 7], dur: 1,
      end(c) {
        const o = pick(S.clawds.filter(x => x !== c && !x.dead && x.dying <= 0 && x.state !== 'held' && !x.game));
        if (!o) return;
        const p0 = proj(o); poof(p0.x, p0.y - 20 * p0.s, p0.s, '#C9A0FF');
        o.u = rnd(0.05, 0.95); o.z = rnd(0.05, 0.95);
        const p1 = proj(o); poof(p1.x, p1.y - 20 * p1.s, p1.s, '#7DF9FF');
        SFX.play('tele'); say(o, pick(['huh?', 'where am I', 'how did I get here']), 1.4);
      },
      pose(c, s) { return s.using ? { ang: -0.3, armUp: 1, dx: -1 } : { ang: 0.2 }; },
    },
    charge: {
      period: [3, 6], dur: 1.2,
      update(c, dt) { if (chance(dt * 20)) { const p = proj(c); addP({ x: p.x + rnd(-7, 7) * p.P, y: p.y - rnd(0, 8) * p.P, vx: rnd(-50, 50), vy: rnd(-50, 50), size: 3, color: '#F2E14C', life: 0.3 }); } },
      end(c) { c.boostT = 4; const p = proj(c); text(p.x, p.y - 10 * p.P, 'BZZT! charged', '#1a1a1a', 12); SFX.play('zap'); },
      pose(c, s) { return { ang: s.using ? sin(s.ut * 40) * 0.1 : 0.1, armUp: s.using ? 1 : 0 }; },
    },
    weather: {
      period: [6, 12], dur: 1.5,
      start(c) {
        const m = c.item.base.param || pick(['snow', 'rain', 'sun', 'rainbow']);
        S.weather = { kind: m, t: 5 };
        say(c, { snow: 'let it snow', rain: 'rain dance!', sun: 'sunshine!', rainbow: 'ooh, rainbow' }[m], 1.6);
        SFX.play('magic');
      },
      pose(c, s) { return s.using ? { ang: 0, armUp: 2 } : { ang: 0.1 }; },
    },
    blackhole: {
      period: [4, 8], dur: 3,
      update(c, dt) {
        const t = tipScreen(c);
        for (let i = 0; i < 3; i++) { const a = rnd(PI * 2), d = rnd(60, 160); addP({ x: t.x + Math.cos(a) * d, y: t.y + sin(a) * d, vx: -Math.cos(a) * d * 1.5, vy: -sin(a) * d * 1.5, size: 3, color: pick(['#9B51E0', '#1F2A44', '#C9A0FF']), life: 0.6 }); }
        for (const o of nearby(c, 0.45)) { if (o.state === 'held' || o.game) continue; o.u += (c.u - o.u) * dt * 1.2; o.z += (c.z - o.z) * dt * 1.2; if (chance(dt * 0.4)) say(o, 'aaaaa', 0.8); }
        for (const f of S.floor) if (!f.held && Math.abs(f.u - c.u) < 0.4) { f.u += (c.u - f.u) * dt; f.z += (c.z - f.z) * dt; }
      },
      end(c) {
        const t = tipScreen(c); ring(t.x, t.y, 160, '#9B51E0', 0.6, 6); S.shake = Math.max(S.shake, 6); SFX.play('boom');
        for (const o of nearby(c, 0.2)) knock(o, Math.sign(o.u - c.u) || 1, 700, rnd(10, 25), 'a black hole');
      },
      pose(c, s) { return s.using ? { ang: 0, armUp: 2, dy: -1 } : { ang: 0.1 }; },
      draw(g, c, s) {
        if (!s.using) return;
        const t = tipScreen(c), r = (10 + sin(S.time * 20) * 2) * t.P / 6 * Math.min(1, s.ut) * 2;
        g.fillStyle = '#000000'; g.beginPath(); g.arc(t.x, t.y - 12 * t.P / 6, r, 0, PI * 2); g.fill();
        g.strokeStyle = '#9B51E0'; g.lineWidth = 2; g.stroke();
      },
    },
    blow: {
      period: [1.5, 4], dur: 2.2,
      update(c, dt) {
        const t = tipScreen(c), foam = c.item.base.param === 'foam';
        for (let i = 0; i < 2; i++) addP({ kind: foam ? 'cloud' : 'sq', x: t.x, y: t.y + rnd(-4, 4), vx: c.dir * rnd(250, 420), vy: rnd(-40, 40), drag: 1, size: foam ? rnd(6, 10) : 2, color: foam ? '#ffffff' : '#c8cdd3', life: 0.6 });
        for (const o of nearby(c, 0.28, o => (o.u - c.u) * c.dir > 0)) {
          if (o.state === 'held' || o.game) continue;
          o.u = clamp(o.u + c.dir * dt * 0.35 / sizeOf(o), 0.01, 0.99);
          if (o.h < 1 && chance(dt * 0.8)) { o.state = 'air'; o.vh = 300; o.vu = c.dir * 0.3; }
          if (chance(dt * 0.4)) say(o, pick(['whoa', 'windy!', 'my hair', 'AAA']), 0.8);
        }
        for (const f of S.floor) if (!f.held && Math.abs(f.z - c.z) < 0.1 && (f.u - c.u) * c.dir > 0 && (f.u - c.u) * c.dir < 0.3) f.u = clamp(f.u + c.dir * dt * 0.4, 0.01, 0.99);
      },
      pose(c, s) { return s.using ? { ang: c.item.base.tpl === 'fan' ? 0.6 : c.item.base.tpl === 'bottle' ? 1.3 : -0.05, armUp: 0 } : { ang: 0.3 }; },
    },
    sleep: {
      period: [3, 8], dur: 5,
      update(c, dt) { if (chance(dt * 1.5)) { const p = proj(c); addP({ kind: 'txt', text: 'z', x: p.x, y: p.y - 4 * p.P, vx: 20, vy: -30, size: rnd(12, 18), color: '#9B51E0', life: 1.4, wave: true }); } },
      pose(c, s) { return s.using ? { lie: true, hide: true } : { ang: 0.1, scale: 0.8 }; },
      draw(g, c, s) {
        if (!s.using) return;
        const p = proj(c), px = p.P * 0.6, tp = I.T[c.item.base.tpl];
        g.save(); g.translate(p.x - c.dir * 9 * p.P, p.fy - tp.g.length * px / 2);
        I.draw(g, c.item, (tp.grip[0] + 0.5 - tp.g[0].length / 2) * px, (tp.grip[1] + 0.5 - tp.g.length / 2) * px, px, S.time);
        g.restore();
      },
    },
    pull: {
      period: [6, 12], dur: 1.4,
      update(c, dt) { if (chance(dt * 6)) { const t = tipScreen(c); addP({ x: t.x, y: t.y, vx: rnd(-60, 60), vy: rnd(-120, -40), g: 400, size: 3, color: pick(['#dddddd', '#bbbbbb']), life: 0.4 }); } },
      end(c) { const it = pick(I.list.filter(i => !i.mod.name)); dropItem(it, c.u + c.dir * 0.05, c.z, 40, 320); say(c, 'found a ' + it.name + '!', 1.6); SFX.play('pop'); },
      pose(c, s) { return s.using ? { ang: sin(s.ut * 20) * 0.3, dx: -2, armUp: 1 } : { ang: 0 }; },
    },
    chest: {
      period: [5, 10], dur: 1.5,
      end(c) {
        const t = tipScreen(c);
        for (let i = 0; i < 25; i++) addP({ x: t.x, y: t.y, vx: rnd(-150, 150), vy: rnd(-350, -150), g: 700, size: 5, color: pick(['#F2C94C', '#D4A017', '#FFF3C4']), life: 1 });
        text(t.x, t.y - 20, '$$$', '#D4A017', 16); sfx('coins', c);
        if (chance(0.35)) dropItem(pick(I.list.filter(i => i.base.cat === 'Treasure')), c.u + c.dir * 0.05, c.z, 40, 350);
      },
      pose(c, s) { return s.using ? { ang: 0, dx: -2, dy: 1, armUp: 0 } : { ang: 0 }; },
    },
    mirror: {
      period: [2, 6], dur: 2.2,
      start(c) { say(c, pick(['looking good', 'who is that?', 'hey handsome', '10/10', 'so pixelated']), 2); },
      update(c, dt) { if (chance(dt * 4)) { const t = tipScreen(c); addP({ kind: 'star', x: t.x + rnd(-5, 5), y: t.y + rnd(-5, 5), size: 3, color: '#ffffff', life: 0.4 }); } },
      pose(c, s) { return s.using ? { ang: -0.4, dx: -3, dy: -1, armUp: 1 } : { ang: 0.1 }; },
    },
    trap: {
      period: [3, 7], dur: 0.6,
      end(c) {
        if (S.traps.length > 80) S.traps.shift();
        S.traps.push({ u: clamp(c.u - c.dir * 0.045, 0.01, 0.99), z: c.z, kind: c.item.base.param, item: c.item, life: 45, armed: S.time + 1.2 });
        if (chance(0.5)) say(c, pick(['heh', 'oops', '*whistles*']), 1);
      },
      pose(c, s) { return s.using ? { ang: 2.5, dy: 1 } : { ang: 0.2 }; },
    },
    prank: {
      period: [3, 7], dur: 1,
      start(c) {
        const p = proj(c), m = c.item.base.param;
        text(p.x, p.y - 10 * p.P, { pffft: 'PFFFFT', squawk: 'SQUAWK!', bzzt: 'BZZZT' }[m] || 'ha', '#1a1a1a', 15, 1.2);
        sfx(m === 'bzzt' ? 'buzz' : m === 'pffft' ? 'fart' : 'squawk', c);
        for (const o of nearby(c, 0.3)) { if (chance(0.6)) say(o, pick(['lol', 'HAHA', 'ew', 'classic', 'not again']), 1.2); if (m === 'bzzt' && chance(0.5) && o.h < 1) { o.state = 'air'; o.vh = 350; } }
      },
      pose(c, s) { return s.using ? { ang: 0, dx: -1, armUp: 1 } : { ang: 0.1 }; },
    },
  });

  // =====================================================================
  // Social life: Clawds meet up and do things together
  // =====================================================================
  const CONVOS = [
    [['hi!', 'hey!'], ['how are you?', 'pixelated. you?'], ['same', ':)']],
    [['nice room', 'very white'], ['we should paint it', 'someone tried. the floor is still pink']],
    [['seen any rogues?', "don't jinx it"], ['...', '...'], ['ok I saw one', 'NOOO']],
    [['did you hear that?', 'hear what?'], ['exactly', '?']],
    [['I can fly, you know', 'only with a power'], ['details', 'lol']],
    [['wanna be friends?', 'already are!'], ['yay', 'yay']],
    [['what is outside the room?', 'the browser, I think'], ['spooky', 'very']],
    [['I lost my pencil', 'which one?'], ['the 11,830th one', 'oof']],
    [['knock knock', "who's there?"], ['Clawd', 'Clawd who?'], ['Clawd you hear me?', '...boo']],
    [['you look orange today', 'I always look orange'], ['it suits you', 'thanks!']],
    [['is that a robber?', 'hide your stuff'], ['too late', 'classic']],
    [['I dreamt I was a crab', 'we kind of are'], ['oh', 'yeah']],
    [['beep', 'boop'], ['beep boop?', 'BEEP BOOP']],
    [['the cursor is watching us', 'wave!'], ['*waves*', '*waves*']],
  ];
  const SOCIAL_FREE = c => c.kind === 'normal' && !c.dead && c.dying <= 0 && !c.game && !c.soc && !c.seek && !c.chase && c.h < 1
    && (c.state === 'idle' || c.state === 'walk') && c.sleepT <= 0 && c.frozen <= 0 && (c.socCd || 0) <= S.time && !(c.conga) && !(S.tag && S.tag.it === c);
  function socialScan() {
    const free = S.clawds.filter(SOCIAL_FREE);
    if (free.length < 2 || S.socials.length > 40) return;
    // try a handful of random pairings each scan, so big rooms stay cheap
    const tries = Math.min(12, free.length);
    for (let i = 0; i < tries; i++) {
      const a = pick(free);
      if (a.soc || !chance(0.5)) continue;
      let b = null, bd = 0.2;
      for (const o of free) { if (o === a || o.soc) continue; const d = Math.hypot(o.u - a.u, (o.z - a.z) * 1.3); if (d < bd) { bd = d; b = o; } }
      if (!b) continue;
      startSocial(chooseSocial(a, b), a, b);
    }
    // group fun, rarely
    if (!S.tag && free.length >= 4 && chance(0.012)) startTag(pick(free));
    else if (!S.conga && free.length >= 4 && chance(0.012)) startConga(pick(free));
  }
  function chooseSocial(a, b) {
    if (a.love === b) { const r = Math.random(); return r < 0.45 ? 'hug' : r < 0.75 ? 'chat' : r < 0.9 ? 'danceoff' : 'highfive'; }
    const isFood = c => c.item && (c.item.base.anim === 'eat' || c.item.base.anim === 'drink');
    if (isFood(a) && !b.item && chance(0.6)) return 'share';
    if (isFood(b) && !a.item && chance(0.6)) return 'share';
    if (a.item && b.item && chance(0.3)) return 'trade';
    if ((a.item || b.item) && chance(0.2)) return 'showoff';
    const r = Math.random();
    return r < 0.4 ? 'chat' : r < 0.58 ? 'highfive' : r < 0.72 ? 'hug' : r < 0.84 ? 'danceoff' : r < 0.93 ? 'race' : 'argue';
  }
  function startSocial(type, a, b) {
    if ((type === 'share' || type === 'showoff') && !a.item) [a, b] = [b, a];
    const gap = { chat: 0.07, highfive: 0.055, hug: 0.034, danceoff: 0.1, trade: 0.06, share: 0.06, showoff: 0.06, argue: 0.06, race: 0.05 }[type];
    const mu = clamp((a.u + b.u) / 2, 0.06, 0.94), mz = clamp((a.z + b.z) / 2, 0.02, 0.98);
    const left = a.u <= b.u;
    const s = { type, a, b, t: 0, started: false, step: 0, convo: pick(CONVOS), spots: new Map([[a, { u: mu + (left ? -1 : 1) * gap / 2, z: mz }], [b, { u: mu + (left ? 1 : -1) * gap / 2, z: mz }]]) };
    if (type === 'race') {
      const dir = mu < 0.5 ? 1 : -1;
      s.spots = new Map([[a, { u: mu, z: clamp(mz - 0.04, 0, 1) }], [b, { u: mu, z: clamp(mz + 0.04, 0, 1) }]]);
      s.finish = clamp(mu + dir * 0.4, 0.05, 0.95); s.dir = dir;
    }
    for (const c of [a, b]) { c.soc = s; c.atSpot = false; if (c.ist) c.ist.using = false; if (c.state === 'use') c.state = 'idle'; }
    S.socials.push(s);
  }
  function endSocial(s) {
    if (s.over) return;
    s.over = true;
    for (const c of [s.a, s.b]) {
      if (c.soc !== s) continue;
      c.soc = null; c.spose = null; c.socCd = S.time + rnd(8, 20); c.atSpot = false;
      if (c.state === 'use' || c.state === 'walk') { c.state = 'idle'; c.st = rnd(0.5, 2); c.target = null; }
    }
  }
  function socBrain(c, dt) {
    const s = c.soc, sp = s.spots.get(c); if (!sp) return;
    if (s.type === 'race' && s.started) return; // the race moves them itself
    const du = sp.u - c.u, dz = sp.z - c.z, d = Math.hypot(du, dz);
    if (d > 0.01) {
      c.state = 'walk'; c.atSpot = false;
      const v = moveSpeed(c) * 1.3;
      c.u += du / d * v * dt; c.z += dz / d * v * dt * 1.2;
      if (Math.abs(du) > 0.002) c.dir = du > 0 ? 1 : -1;
      c.walkT += dt * 1.3;
    } else {
      c.state = 'use'; c.atSpot = true;
      const o = s.a === c ? s.b : s.a;
      if (s.type !== 'race') c.dir = o.u > c.u ? 1 : -1;
    }
  }
  function hop(c, v = 280) { if (c.h < 1 && c.state !== 'held') { c.state = 'air'; c.vh = v; c.vu = 0; } }
  function heart(c) { const p = proj(c); addP({ kind: 'txt', text: '♥', x: p.x + rnd(-4, 4) * p.P, y: p.y - 9 * p.P, vx: rnd(-20, 20), vy: -50, size: rnd(12, 18), color: pick(['#FF6FB5', '#E84A5F', '#FF9BD2']), life: 1.2, wave: true }); }
  function note(c) { const p = proj(c); addP({ kind: 'txt', text: pick(['♪', '♫']), x: p.x + rnd(-5, 5) * p.P, y: p.y - 9 * p.P, vx: rnd(-25, 25), vy: -55, size: rnd(12, 17), color: hsl(rnd(360), 70, 50), life: 1.1, wave: true }); }
  const SOCIAL = {
    chat(s, dt) {
      const lines = s.convo.flat();
      const beat = 1.35;
      const i = Math.floor(s.t / beat);
      if (i !== s.step && i < lines.length) { s.step = i; const who = i % 2 ? s.b : s.a; say(who, lines[i], beat * 1.1); if (chance(0.3)) who.squash = 0.3; }
      for (const c of [s.a, s.b]) c.spose = { hand: (Math.floor(s.t / beat) % 2 ? s.b : s.a) === c ? Math.floor(s.t * 5) % 2 : 0 };
      if (s.t > lines.length * beat + 0.8) endSocial(s);
    },
    highfive(s, dt) {
      const k = s.t;
      for (const c of [s.a, s.b]) c.spose = { hand: k > 0.3 ? 2 : 1 };
      if (s.step === 0 && k > 0.6) {
        s.step = 1; hop(s.a, 240); hop(s.b, 240);
        const pa = proj(s.a), pb = proj(s.b), x = (pa.x + pb.x) / 2, y = Math.min(pa.y, pb.y) - 12 * pa.P;
        burst(x, y, 12, ['#F2C94C', '#ffffff', '#F2994A'], 160, 4, 150, 0.5);
        text(x, y - 10, pick(['*CLAP*', 'HIGH FIVE!', 'up top!', 'yeah!']), '#1a1a1a', 14, 1.1);
        sfx('clap', s.a);
      }
      if (k > 1.7) endSocial(s);
    },
    hug(s, dt) {
      for (const c of [s.a, s.b]) c.spose = { hand: 1, other: 1, bob: sin(s.t * 6) * 0.25 };
      if (chance(dt * 4)) heart(chance(0.5) ? s.a : s.b);
      if (s.step === 0) { s.step = 1; sfx('aww', s.a); if (chance(0.5)) say(s.a, pick(['hug!', 'friend!', 'bring it in']), 1.2); }
      if (s.step === 1 && s.t > 1.2) { s.step = 2; for (const o of nearby(s.a, 0.25)) if (o !== s.b && chance(0.35) && !o.soc) say(o, pick(['aww', 'cute', 'wholesome']), 1.2); }
      if (s.t > 2.6) endSocial(s);
    },
    danceoff(s, dt) {
      const turn = Math.floor(s.t / 1.4) % 2 ? s.b : s.a, other = turn === s.a ? s.b : s.a;
      if (s.step === 0) { s.step = 1; say(s.a, pick(['DANCE OFF!', 'bet you cannot do this', 'music, please']), 1.4); }
      turn.spose = { hand: Math.floor(s.t * 6) % 3, other: Math.floor(s.t * 6 + 1) % 3, bob: -Math.abs(sin(s.t * 12)) * 0.9 };
      other.spose = { hand: 0, other: 0, bob: -Math.abs(sin(s.t * 3)) * 0.2 };
      turn.dir = Math.floor(s.t * 3) % 2 ? 1 : -1;
      if (chance(dt * 5)) note(turn);
      if (s.t > 5.6 && s.step === 1) {
        s.step = 2;
        const w = chance(0.5) ? s.a : s.b, l = w === s.a ? s.b : s.a;
        say(l, pick(['ok you win', 'respect', 'teach me']), 1.6); say(w, pick(['YEAH', 'too easy', 'champ']), 1.6);
        hop(w, 320);
      }
      if (s.t > 7) endSocial(s);
    },
    trade(s) {
      for (const c of [s.a, s.b]) c.spose = { hand: 1 };
      if (s.step === 0) { s.step = 1; say(s.a, pick([`trade my ${s.a.item.base.name} for your ${s.b.item.base.name}?`, 'wanna trade?', 'swap?']), 1.6); }
      if (s.step === 1 && s.t > 1.6) {
        s.step = 2;
        if (chance(0.7)) {
          const ia = s.a.item, ib = s.b.item;
          giveItem(s.a, ib); giveItem(s.b, ia);
          say(s.b, pick(['deal!', 'sure!', 'ooh ok']), 1.3);
          const pa = proj(s.a), pb = proj(s.b); burst((pa.x + pb.x) / 2, pa.y - 6 * pa.P, 8, ['#F2C94C', '#ffffff'], 100, 3, 100, 0.4); sfx('tada', s.a);
        } else say(s.b, pick(['no way', 'mine.', 'nah, I like it']), 1.3);
      }
      if (s.t > 3) endSocial(s);
    },
    share(s) {
      s.a.spose = { hand: 1 };
      if (s.step === 0) { s.step = 1; say(s.a, pick(['want some?', 'here, try this', 'sharing is caring']), 1.5); }
      if (s.step === 1 && s.t > 1.5 && s.a.item) {
        s.step = 2;
        giveItem(s.b, s.a.item); giveItem(s.a, null);
        say(s.b, pick(['thanks!', 'yum!', 'you are the best']), 1.4); heart(s.b); heart(s.a); sfx('aww', s.b);
      }
      if (s.t > 3) endSocial(s);
    },
    showoff(s) {
      s.a.spose = { hand: 2 };
      if (s.step === 0 && s.a.item) { s.step = 1; say(s.a, pick([`check out my ${s.a.item.base.name}`, 'look what I found', 'behold!']), 1.6); }
      if (s.step === 1 && s.t > 1.6) { s.step = 2; say(s.b, pick(['ooooh', 'so cool', 'I want one', 'meh', 'where did you get that?']), 1.4); if (chance(0.4)) hop(s.b, 200); }
      if (s.t > 3.2) endSocial(s);
    },
    argue(s, dt) {
      const L = [[`that's MY spot`, 'no, MINE'], ['you bumped me', 'did not'], ['pencils > crayons', 'take that back']];
      if (!s.lines) s.lines = pick(L);
      for (const c of [s.a, s.b]) c.spose = { hand: Math.floor(s.t * 4 + (c === s.a ? 0 : 1)) % 2, bob: sin(s.t * 20) * 0.08 };
      if (s.step === 0) { s.step = 1; say(s.a, s.lines[0], 1.3); }
      if (s.step === 1 && s.t > 1.3) { s.step = 2; say(s.b, s.lines[1], 1.3); }
      if (s.step === 2 && s.t > 2.6) {
        s.step = 3;
        const shover = chance(0.5) ? s.a : s.b, other = shover === s.a ? s.b : s.a;
        knock(other, shover.dir, 260, rnd(3, 8), 'a silly argument');
        const p = proj(other); text(p.x, p.y - 10 * p.P, 'SHOVE', '#E84A5F', 13, 0.8);
        s.shover = shover; s.other = other;
      }
      if (s.step === 3 && s.t > 4.2) { s.step = 4; say(s.shover, pick(['sorry...', 'my bad', 'friends?']), 1.5); }
      if (s.step === 4 && s.t > 5.6) { s.step = 5; say(s.other, pick(['friends.', 'fine. friends.', 'ok :)']), 1.5); heart(s.other); }
      if (s.t > 6.5) endSocial(s);
    },
    race(s, dt) {
      if (!s.started) {
        if (s.t < 0.2) say(s.a, pick(['race you!', 'first one to the wall wins', 'ready? GO!']), 1.4);
        for (const c of [s.a, s.b]) { c.dir = s.dir; c.spose = null; }
        if (s.t > 1.4) { s.started = true; s.t0 = s.t; const p = proj(s.a); text(p.x, p.y - 12 * p.P, 'GO!', '#2EBD6B', 16, 0.9); sfx('go', s.a); s.spd = [rnd(0.85, 1.25), rnd(0.85, 1.25)]; }
        return;
      }
      let winner = null;
      [s.a, s.b].forEach((c, i) => {
        if (c.state === 'air' || c.state === 'held') return;
        c.state = 'walk'; c.dir = s.dir;
        c.u = clamp(c.u + s.dir * moveSpeed(c) * 2.4 * s.spd[i] * dt, 0.01, 0.99); c.walkT += dt * 2.5;
        if (chance(dt * 6)) { const p = proj(c); addP({ kind: 'cloud', x: p.x - s.dir * 4 * p.P, y: p.fy, vx: -s.dir * 40, vy: -10, size: 5, color: '#e6e6e6', life: 0.4 }); }
        if ((c.u - s.finish) * s.dir >= 0 && !winner) winner = c;
      });
      if (winner) {
        const l = winner === s.a ? s.b : s.a;
        say(winner, pick(['WINNER!', 'first!', 'too fast']), 1.6); say(l, pick(['rematch!', 'you cheated', 'next time']), 1.6);
        hop(winner, 330);
        endSocial(s);
      } else if (s.t - s.t0 > 8) endSocial(s);
    },
  };
  function updateSocials(dt) {
    for (const s of S.socials) {
      if (s.over) continue;
      const ok = c => !c.dead && c.dying <= 0 && c.soc === s && c.state !== 'held' && !c.game && c.frozen <= 0;
      if (!ok(s.a) || !ok(s.b)) { endSocial(s); continue; }
      s.wait = (s.wait || 0) + dt;
      if (!s.ready) {
        if (s.a.atSpot && s.b.atSpot) s.ready = true;
        else if (s.wait > 8) { endSocial(s); continue; }
        else continue;
      }
      s.t += dt;
      SOCIAL[s.type](s, dt);
      if (s.over && LOVE_TYPES.has(s.type)) maybeLove(s.a, s.b);
    }
    S.socials = S.socials.filter(s => !s.over);
  }

  // ---- group games: tag and conga line ----
  function startTag(it) {
    S.tag = { it, until: S.time + rnd(18, 28), noBack: null, grace: S.time + 1 };
    say(it, pick(["TAG! I'm it!", "let's play tag!", 'tag, anyone? no? TAG!']), 1.8);
    sfx('tweet', it);
  }
  function tagBrain(c, dt) {
    const T = S.tag;
    if (!T) return false;
    if (T.it.dead || T.it.dying > 0 || S.time > T.until) { const p = proj(T.it); if (!T.it.dead) text(p.x, p.y - 12 * p.P, 'tag is over!', '#1a1a1a', 13, 1.4); S.tag = null; return false; }
    if (c.kind !== 'normal' || c.game || c.soc || c.conga) return false;
    if (c === T.it) {
      if (S.time < T.grace) { c.state = 'idle'; return true; }
      let best = null, bd = 1e9;
      for (const o of S.clawds) { if (o === c || o === T.noBack || o.kind !== 'normal' || o.game || o.dead || o.dying > 0 || o.state === 'held') continue; const d = Math.hypot(o.u - c.u, o.z - c.z); if (d < bd) { bd = d; best = o; } }
      if (!best) return false;
      c.state = 'walk'; c.target = { u: best.u, z: best.z }; c.boostT = Math.max(c.boostT, 0.1);
      if (bd < 0.03) {
        T.noBack = c; T.it = best; T.grace = S.time + 1.2;
        say(best, pick(["I'm it!", 'nooo', 'no tag backs!', 'you are SO going down']), 1.4);
        const p = proj(best); text(p.x, p.y - 12 * p.P, 'TAG!', '#E84A5F', 15, 0.9); sfx('tag', best);
        c.target = { u: clamp(c.u - (best.u - c.u) * 6, 0.03, 0.97), z: rnd(0.05, 0.95) };
      }
      return true;
    }
    const it = T.it, d = Math.hypot(it.u - c.u, it.z - c.z);
    if (d < 0.22 && c.state !== 'use') {
      c.state = 'walk';
      const awayU = c.u + Math.sign(c.u - it.u || 1) * 0.25, awayZ = c.z + Math.sign(c.z - it.z || 1) * 0.2;
      c.target = { u: clamp(awayU, 0.03, 0.97), z: clamp(awayZ, 0.02, 0.98) };
      if (chance(dt * 0.5)) say(c, pick(['can\'t catch me', 'AAA', 'too slow!', 'run!!']), 1);
      return false; // keep normal walking toward the new target
    }
    return false;
  }
  function startConga(lead) {
    const near = S.clawds.filter(o => o !== lead && SOCIAL_FREE(o)).sort((x, y) => Math.hypot(x.u - lead.u, x.z - lead.z) - Math.hypot(y.u - lead.u, y.z - lead.z)).slice(0, Math.floor(rnd(3, 8)));
    if (near.length < 2) return;
    S.conga = { line: [lead, ...near], until: S.time + rnd(12, 18) };
    S.conga.line.forEach(c => { c.conga = S.conga; if (c.ist) c.ist.using = false; });
    say(lead, pick(['CONGA LINE!', 'everybody follow me!', 'party time!']), 2);
    SFX.play('magic');
  }
  function congaBrain(c, dt) {
    const L = S.conga;
    if (!L || c.conga !== L) return false;
    if (S.time > L.until) { L.line.forEach(o => { o.conga = null; o.socCd = S.time + 5; }); S.conga = null; return false; }
    L.line = L.line.filter(o => !o.dead && o.dying <= 0 && o.conga === L);
    if (L.line.length < 2) { L.line.forEach(o => o.conga = null); S.conga = null; return false; }
    const i = L.line.indexOf(c);
    if (c.state === 'use') c.state = 'idle';
    c.dance = 0.3;
    if (i === 0) {
      if (!c.target || c.state !== 'walk' || Math.hypot(c.target.u - c.u, c.target.z - c.z) < 0.02) { c.state = 'walk'; c.target = { u: rnd(0.1, 0.9), z: rnd(0.1, 0.9) }; }
      if (chance(dt * 3)) note(c);
      return false;
    }
    const lead = L.line[i - 1];
    const tu = lead.u - lead.dir * 0.035, tz = lead.z;
    const d = Math.hypot(tu - c.u, tz - c.z);
    if (d > 0.006) {
      c.state = 'walk';
      const v = moveSpeed(c) * clamp(d * 25, 0.5, 1.6);
      c.u += (tu - c.u) / d * v * dt; c.z += (tz - c.z) / d * v * dt;
      if (Math.abs(tu - c.u) > 0.002) c.dir = tu > c.u ? 1 : -1;
      c.walkT += dt;
    } else { c.state = 'idle'; c.st = 0.3; c.dir = lead.dir; }
    return true;
  }

  // ---- small reactions ----
  function onlookers(c, r, n) { return nearby(c, r, o => o.kind === 'normal' && !o.dead && o.dying <= 0 && !o.speech && o.state !== 'held').slice(0, n); }
  function reactHit(o, amt) {
    if (amt < 3 || !chance(amt > 25 ? 0.5 : 0.18)) return;
    const w = onlookers(o, 0.25, 1)[0]; if (!w) return;
    say(w, pick(amt > 25 ? ['you ok?!', 'OOF', 'that looked bad', 'medic!'] : ['lol', 'haha', 'ouch', 'clumsy', 'nice one']), 1.2);
    w.dir = o.u > w.u ? 1 : -1;
  }
  function reactSpawn(made) {
    if (made.length !== 1 || S.clawds.length < 3) return;
    const c = made[0];
    for (const w of onlookers(c, 0.35, 2)) { if (chance(0.6)) { say(w, pick(['welcome!', 'hi new friend', 'oh hello', 'a new one!', 'hey!']), 1.4); w.dir = c.u > w.u ? 1 : -1; } }
  }
  function reactKO(c) {
    for (const w of onlookers(c, 0.4, 4)) { say(w, pick(['NOOO', 'not like this', 'rest easy, buddy', ':(', 'they took a LOT']), 2); w.dir = c.u > w.u ? 1 : -1; w.socCd = S.time + 6; }
  }

  // =====================================================================
  // Stacking: drop a Clawd on another one's head. Nobody enjoys it.
  // =====================================================================
  const HEAD = c => c.h + 58 * sizeOf(c);
  function stackLevel(c) { let n = 0; while (c.on && n < 50) { c = c.on; n++; } return n; }
  function stackBase(c) { let n = 0; while (c.on && n < 50) { c = c.on; n++; } return c; }
  function carrying(o) { const t = o.topper; return t && t.on === o && t.state === 'stacked' && !t.dead ? t : null; }
  function towerAbove(o) { const out = []; let c = carrying(o); while (c && out.length < 50) { out.push(c); c = carrying(c); } return out; }
  function findPerch(c, prevH) {
    let best = null, bh = -1;
    for (const o of S.clawds) {
      if (o === c || o.dead || o.dying > 0 || o.state === 'held' || o.kind === 'virus' || carrying(o)) continue;
      if (Math.abs(o.z - c.z) > 0.045) continue;
      const w = 0.028 * Math.max(sizeOf(o), sizeOf(c));
      if (Math.abs(o.u - c.u) > w) continue;
      let b = o, loop = false; for (let i = 0; i < 50 && b; i++) { if (b === c) { loop = true; break; } b = b.on; }
      if (loop) continue;
      const top = HEAD(o);
      if (prevH >= top - 22 && c.h <= top + 2 && top > bh) { best = o; bh = top; }
    }
    return best;
  }
  const TOP_LINES = ['get me DOWN', 'I am not a hat', 'this is undignified', 'why', 'heights!!', 'I did not agree to this', 'put me back', 'excuse me??', 'not cool'];
  const BASE_LINES = ['get OFF me', 'you are heavy', 'my back!', 'I am not furniture', 'oof', 'seriously?', 'hey!!', 'ow, my head'];
  const TOWER_LINES = ['this is a bad idea', 'who is building this', 'it is wobbling', 'I can see the ceiling', 'nobody sneeze'];
  function stackOn(c, o) {
    c.on = o; o.topper = c; c.state = 'stacked';
    c.h = HEAD(o); c.vh = 0; c.vu = 0; c.rot = 0; c.spin = 0; c.chuteDelay = -1; c.octo = null;
    c.u = o.u; c.z = o.z; c.stackT = 0; c.leaveAt = rnd(3, 7); c.target = null;
    c.squash = 0.6; o.squash = 0.8;
    if (c.soc) endSocial(c.soc); if (o.soc) endSocial(o.soc);
    if (c.game) endGame(c.game);
    if (c.ist) c.ist.using = false;
    c.grumpyT = 99; o.grumpyT = 4;
    const lvl = stackLevel(c);
    const base = stackBase(c);
    if (lvl >= 3 && chance(0.6)) say(pick([base, c]), pick(TOWER_LINES), 1.8);
    else { say(c, pick(TOP_LINES), 1.6); if (o.kind === 'normal' || o.kind === 'robber') say(o, pick(BASE_LINES), 1.6); }
    if (o.kind === 'robber' && o.loot.length && chance(0.5)) spillLoot(o, 'my loot!');
    const p = proj(c); burst(p.x, p.fy - (HEAD(o)) * p.ds, 6, ['#ffffff', '#dddddd'], 80, 3, 150, 0.3);
    sfx('bonk', c); sfx('grumble', o, 0.3);
  }
  function hopOff(c, vh = rnd(300, 450), msg) {
    c.on = null; c.state = 'air'; c.vh = vh; c.vu = pick([-1, 1]) * rnd(0.12, 0.3); c.spin = c.vu * 4; c.grumpyT = 2;
    if (msg) say(c, msg, 1.2);
  }
  function updateStacked(c, dt) {
    const o = c.on;
    if (!o || o.dead || o.dying > 0 || o.state === 'held' || o.state === 'octo') {
      c.on = null; c.state = 'air'; c.vh = 0; c.vu = rnd(-0.1, 0.1);
      if (chance(0.6)) say(c, pick(['WHOA', 'AAA', 'hey!!', 'no floor!']), 1); return;
    }
    if (o.state === 'air' || o.state === 'jet' || o.state === 'chute') {
      c.on = null; c.state = 'air'; c.vh = Math.max(o.vh, 0) + 150; c.vu = o.vu + rnd(-0.1, 0.1); c.spin = rnd(-5, 5);
      say(c, pick(['WHOA', 'bye!', 'nope']), 1); return;
    }
    const lvl = stackLevel(c);
    c.stackT += dt; c.grumpyT = Math.max(c.grumpyT, 0.5); o.grumpyT = Math.max(o.grumpyT, 0.5);
    c.u = o.u; c.z = o.z; c.h = HEAD(o); c.vh = 0; c.vu = 0;
    c.dir = o.dir;
    // the higher it goes, the more it wobbles
    c.rot = sin(S.time * (3 + lvl) + lvl) * 0.03 * lvl + sin(c.stackT * 20) * 0.02;
    c.bob = 0;
    // complaints
    if (chance(dt * 0.35) && !c.speech) { say(c, pick(lvl >= 3 ? TOP_LINES.concat(TOWER_LINES) : TOP_LINES), 1.4); sfx('grumble', c, 0.5, 0.6); }
    if (lvl === 1 && chance(dt * 0.3) && !o.speech && o.kind !== 'virus') say(o, pick(BASE_LINES), 1.4);
    if (chance(dt * 0.7)) { const p = proj(c); addP({ kind: 'txt', text: pick(['!!', '#', '>:(']), x: p.x + rnd(3, 6) * p.P * pick([-1, 1]), y: p.y - 9 * p.P, vx: 0, vy: -40, size: 12, color: '#E84A5F', life: 0.7 }); }
    // the base slows down and sometimes shakes everyone off
    if (lvl === 1) {
      const load = 1 + towerAbove(c).length;
      if (o.state === 'walk') o.walkT -= dt * 0.4;
      o.squash = Math.max(o.squash, 0.15 + Math.min(0.4, load * 0.08));
      if (c.stackT > 3 && chance(dt * 0.08) && o.kind !== 'virus' && o.state !== 'stacked') {
        say(o, pick(['ENOUGH', 'shake it off!', 'GET. OFF.']), 1.3);
        o.squash = 0.9; S.shake = Math.max(S.shake, 2);
        hopOff(c, rnd(380, 520), pick(['whoa!', 'rude', 'fine!']));
        return;
      }
    }
    // tall towers topple
    if (lvl >= 3 && !carrying(c) && c.stackT > 1.5 && chance(dt * 0.06 * (lvl - 2))) { topple(stackBase(c)); return; }
    // the top one gives up and jumps down
    if (!carrying(c) && c.stackT > c.leaveAt) hopOff(c, rnd(300, 450), pick(['I am outta here', 'never again', 'bye', 'hmph']));
  }
  function topple(base) {
    const tower = towerAbove(base); if (!tower.length) return;
    const side = pick([-1, 1]);
    const p = proj(base); text(p.x, p.y - 12 * p.P - tower.length * 6 * p.P, pick(['TIMBER!', 'TOWER DOWN', 'oh no oh no']), '#E84A5F', 16, 1.6);
    tower.forEach((c, i) => {
      c.on = null; c.state = 'air'; c.vh = rnd(100, 250); c.vu = side * (0.1 + i * 0.07) + rnd(-0.04, 0.04); c.spin = side * rnd(3, 8);
      c.grumpyT = 3; if (chance(0.5)) say(c, pick(['AAAA', 'WHY', 'nooo', 'told you']), 1.2);
      damage(c, rnd(4, 10) + i * 3, 'a toppling Clawd tower');
    });
    base.grumpyT = 3; say(base, pick(['finally', 'my back...', 'good riddance']), 1.5);
    S.shake = Math.max(S.shake, 4); sfx('crash', base);
  }

  // =====================================================================
  // Love (rare) and babies (rarer)
  // =====================================================================
  const LOVE_TYPES = new Set(['hug', 'chat', 'danceoff', 'share', 'highfive']);
  const LOVE_ODDS = 0.012;     // per friendly interaction that finishes
  const BABY_RATE = 1 / 300;   // per second for a couple that is together (about every 5 minutes)
  const canLove = c => c.kind === 'normal' && !c.love && !c.baby && !c.dead && c.dying <= 0;
  function maybeLove(a, b) { if (canLove(a) && canLove(b) && chance(LOVE_ODDS)) fallInLove(a, b); }
  function fallInLove(a, b) {
    if (!a || !b || a === b) return;
    a.love = b; b.love = a; a.loveT = b.loveT = 0;
    a.dir = b.u > a.u ? 1 : -1; b.dir = -a.dir;
    for (const c of [a, b]) { const p = proj(c); for (let i = 0; i < 10; i++) addP({ kind: 'txt', text: '♥', x: p.x + rnd(-6, 6) * p.P, y: p.y - rnd(6, 11) * p.P, vx: rnd(-60, 60), vy: rnd(-120, -40), size: rnd(12, 22), color: pick(['#FF6FB5', '#E84A5F', '#FF9BD2']), life: rnd(1, 1.8), wave: true }); }
    const pa = proj(a), pb = proj(b);
    ring((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 6 * pa.P, 90 * pa.s, '#FF6FB5', 0.8, 4);
    say(a, pick(['...wow', 'hi. you are... wow', 'my heart!', 'is it warm in here?']), 2);
    say(b, pick(['♥', 'oh!', 'hi... ♥', '*blushes*']), 2);
    sfx('love', a);
    S.stats.couples++;
    toast('💘 Two Clawds fell in love!');
  }
  function loseLove(c, ko) {
    const p = c.love;
    if (p && p.love === c) {
      p.love = null;
      if (!p.dead && p.dying <= 0) {
        say(p, ko ? pick(['NOOO, my love!', 'not them!!', 'I will never forget you']) : pick(['where did they go?', 'come back...', 'my love?']), 2.4);
        const q = proj(p); text(q.x, q.y - 12 * q.P, '💔', '#E84A5F', 18, 2);
        p.socCd = S.time + 20;
      }
    }
    c.love = null;
  }
  function updateLove(c, dt) {
    if (c.love) {
      const p = c.love;
      if (p.dead || p.dying > 0 || p.love !== c) { c.love = null; return; }
      c.loveT += dt;
      const d = Math.hypot(p.u - c.u, p.z - c.z);
      if (d < 0.12 && chance(dt * 0.8)) { const q = proj(c); addP({ kind: 'txt', text: '♥', x: q.x + rnd(-3, 3) * q.P, y: q.y - 9 * q.P, vx: rnd(-15, 15), vy: -45, size: rnd(10, 14), color: '#FF6FB5', life: 1, wave: true }); }
      else if (chance(dt * 0.12)) { const q = proj(c); addP({ kind: 'txt', text: '♥', x: q.x, y: q.y - 9 * q.P, vx: 0, vy: -40, size: 10, color: '#FF9BD2', life: 0.9, wave: true }); }
      // one of the pair rolls the (very rare) baby dice
      if (c.id < p.id && c.loveT > 25 && p.loveT > 25 && c.kids < 3 && d < 0.09 && S.clawds.length < MAX_CLAWDS - 1
          && c.h < 1 && p.h < 1 && !c.on && !p.on && !c.game && !p.game && chance(dt * BABY_RATE)) haveBaby(c, p);
    }
    if (c.baby) {
      const B = c.baby;
      B.age += dt;
      const k = Math.min(1, B.age / B.growTime);
      c.size = lerp(0.42, 1, k);
      if (chance(dt * 0.08) && !c.speech) { say(c, pick(['goo goo', 'mama?', 'papa?', 'ba!', 'hehe', 'wawa', '*giggles*']), 1.2); sfx('giggle', c, 0.5, 0.7); }
      if (k >= 1) {
        c.baby = null; c.size = 1;
        say(c, pick(["I'm all grown up!", 'look, no more baby!', 'big Clawd now']), 2);
        sfx('tada', c);
      }
    }
  }
  function loveBrain(c, dt) {
    // babies toddle after a parent
    if (c.baby) {
      const ps = c.baby.parents.filter(p => !p.dead && p.dying <= 0);
      if (!ps.length) return false;
      const p = ps[c.id % ps.length];
      const d = Math.hypot(p.u - c.u, p.z - c.z);
      if (d > 0.06 && (c.state === 'idle' || chance(dt * 0.5))) { c.state = 'walk'; c.target = { u: clamp(p.u - p.dir * 0.04, 0.02, 0.98), z: clamp(p.z + 0.02, 0, 1) }; }
      return false;
    }
    // lovers drift back toward each other
    const p = c.love;
    if (!p) return false;
    const d = Math.hypot(p.u - c.u, p.z - c.z);
    if (d > 0.1 && c.state === 'idle' && chance(dt * 1.5)) { c.state = 'walk'; c.target = { u: clamp(p.u + rnd(-0.04, 0.04), 0.02, 0.98), z: clamp(p.z + rnd(-0.03, 0.03), 0, 1) }; }
    else if (d < 0.05 && c.state === 'idle' && chance(dt * 0.1) && !c.speech) say(c, pick(['♥', 'hi you', 'my favorite Clawd', 'you are so orange', 'together forever']), 1.6);
    return false;
  }
  function toRgb(col) {
    if (!col) return [239, 106, 76];
    if (col[0] === '#') return hexRgb(col);
    let m = col.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)/);
    if (m) return [+m[1], +m[2], +m[3]];
    m = col.match(/^hsl\(([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%/);
    if (m) {
      const h = +m[1] / 360, s2 = +m[2] / 100, l = +m[3] / 100;
      const f = n => { const k = (n + h * 12) % 12, a = s2 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
      return [f(0), f(8), f(4)];
    }
    return [239, 106, 76];
  }
  function babyColor(a, b) {
    const x = toRgb(a.color), y = toRgb(b.color), t = rnd(0.35, 0.65);
    const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + h(lerp(x[0], y[0], t)) + h(lerp(x[1], y[1], t)) + h(lerp(x[2], y[2], t));
  }
  function haveBaby(a, b) {
    if (!a || !b || a.dead || b.dead) return null;
    const u = (a.u + b.u) / 2, z = clamp((a.z + b.z) / 2 + 0.015, 0, 1);
    const made = spawn(1, { noRoll: true, at: { u, z }, quiet: true });
    const c = made[0]; if (!c) return null;
    c.color = (a.color === CLASSIC && b.color === CLASSIC) ? CLASSIC : babyColor(a, b);
    c.size = 0.42; c.baby = { parents: [a, b], age: 0, growTime: rnd(150, 240) };
    c.socCd = S.time + 30; c.speech = null;
    a.kids++; b.kids++;
    const p = proj(c);
    for (let i = 0; i < 24; i++) addP({ kind: i % 3 ? 'star' : 'txt', text: '♥', x: p.x, y: p.y - 4 * p.P, vx: rnd(-160, 160), vy: rnd(-260, -60), g: 300, size: rnd(4, 14), color: pick(['#FF6FB5', '#F2C94C', '#ffffff', '#FF9BD2']), life: rnd(0.8, 1.6) });
    ring(p.x, p.y - 4 * p.P, 70 * p.s, '#F2C94C', 0.7, 3);
    say(a, pick(['our baby!!', 'look at them!', 'it has your eyes', 'hello little one']), 2.4);
    say(b, pick(['so tiny!', '♥♥♥', 'I am crying', 'welcome, baby']), 2.4);
    setTimeout(() => { if (!c.dead) { say(c, pick(['goo!', 'ba ba', 'hi!', '*giggles*']), 1.6); sfx('giggle', c); } }, 1200);
    sfx('baby', c);
    S.stats.babies++;
    toast('👶 A little Clawd was born!');
    for (const o of onlookers(c, 0.35, 3)) if (o !== a && o !== b) say(o, pick(['awww', 'a baby!', 'congrats!', 'so smol']), 1.6);
    return c;
  }

  // =====================================================================
  // Furniture
  // =====================================================================
  const FURN = window.FURN;
  const FP = 3.75;                // world units per furniture pixel (half a Clawd pixel)
  const MAX_FURN = 120;
  const uPerFp = z => FP * depthScale(z) / pxPerU(z);
  const fScale = f => f.scale || 1;
  const fHalfU = f => f.base.W / 2 * uPerFp(f.z) * fScale(f);
  const fSpotU = (f, dx) => f.u + dx * f.dir * uPerFp(f.z) * fScale(f);
  const wallPx = () => FP * depthScale(0) * 0.85;
  const isFloorFurn = f => f.base.kind === 'floor';
  const tickEvery = (s, k, dt, a, b) => { s[k] = (s[k] == null ? rnd(a, b) : s[k]) - dt; if (s[k] <= 0) { s[k] = rnd(a, b); return true; } return false; };
  const furnName = f => f.item.name;

  function freeFloorSpot(b) {
    let best = null, bs = -1;
    for (let i = 0; i < 24; i++) {
      const u = rnd(0.1, 0.9), z = rnd(0.06, 0.9);
      let md = 9;
      for (const o of S.furn) if (o.base.kind === b.kind || (b.kind === 'floor' && o.base.kind === 'floor')) md = Math.min(md, Math.hypot((o.u - u) * 1.2, o.z - z));
      if (md > bs) { bs = md; best = { u, z }; }
    }
    return best;
  }
  function freeWallSpot() {
    let best = null, bs = -1;
    for (let i = 0; i < 24; i++) {
      const u = rnd(0.08, 0.92), yf = rnd(0.22, 0.6);
      let md = 9;
      for (const o of S.furn) if (o.base.kind === 'wall') md = Math.min(md, Math.hypot(o.u - u, (o.yf - yf) * 0.6));
      if (md > bs) { bs = md; best = { u, yf }; }
    }
    return best;
  }

  function placeFurn(item, at = {}) {
    if (S.furn.length >= MAX_FURN) { toast(`The room is full of furniture (${MAX_FURN} max). Remove some first.`); return null; }
    const b = item.base;
    const f = {
      id: S.nextFurn++, item, base: b, u: 0.5, z: 0.5, yf: 0.4, h: 0, vh: 0, vu: 0, dir: chance(0.5) ? 1 : -1, occ: [],
      on: b.use === 'lamp' || !!b.light || !!b.lava || !!b.neonText || !!b.blades, busy: 0, shake: 0, squash: 0, rot: 0, rotV: 0, drive: 0,
      t: rnd(100), scale: 1, hits: 0, hp: Math.floor(rnd(7, 13)), hauntT: rnd(4, 9), paint: [], marks: [], cord: 12,
    };
    if (b.kind === 'wall') { const p = at.u != null ? at : freeWallSpot(); f.u = p.u; f.yf = p.yf != null ? p.yf : 0.4; f.dir = 1; SFX.play('tink'); }
    else {
      const p = at.u != null ? at : freeFloorSpot(b); f.u = p.u; f.z = p.z;
      if (b.kind === 'ceil') { f.cord = rnd(4, 22); f.dir = 1; SFX.play('drop'); }
      else if (b.kind === 'rug') { f.dir = 1; SFX.play('swish'); }
      else if (!at.noDrop) { f.h = rnd(380, 520); f.vh = -80; SFX.play('whoosh', 0.1); }
    }
    S.furn.push(f);
    if (b.kind !== 'floor' || at.noDrop) { const q = furnScreen(f); poof(q.x, q.y - b.H * q.px / 2, 0.7); }
    return f;
  }
  function removeFurn(f, silent) {
    for (const c of S.clawds) if (c.furn && c.furn.f === f) leaveFurn(c);
    const i = S.furn.indexOf(f); if (i >= 0) S.furn.splice(i, 1);
    if (!silent) { const q = furnScreen(f); poof(q.x, q.y - f.base.H * q.px / 2, 0.9); SFX.play('remove'); }
  }

  // ---------- where things are on screen ----------
  function furnScreen(f) {
    const b = f.base;
    if (b.kind === 'wall') { const px = wallPx(); return { x: lerp(R.backL, R.backR, f.u), y: lerp(R.backT, R.backB, f.yf) + b.H * px / 2, px }; }
    const ds = depthScale(f.z), px = FP * ds * fScale(f), x = roomX(f.u, f.z);
    if (b.kind === 'ceil') { const top = ceilY(footY(f.z)); return { x, y: top + f.cord * px + b.H * px, px, top }; }
    return { x, y: footY(f.z) - f.h * ds, px };
  }
  function rugQuad(f) {
    const b = f.base, ds = depthScale(f.z);
    const hu = fHalfU(f), dz = b.H * FP * ds / (footY(1) - footY(0)) / 2;
    return { u0: f.u - hu, u1: f.u + hu, z0: clamp(f.z - dz, 0, 1), z1: clamp(f.z + dz, 0, 1) };
  }
  const furnTop = f => f.h + ((f.base.top || (f.base.spots && f.base.spots[0][1]) || 0) * FP * fScale(f));

  // ---------- physics, haunting, ambience ----------
  function updateFurn(dt) {
    const half = S.time % 0.5 < dt;
    for (const f of S.furn.slice()) {
      const b = f.base;
      f.t += dt;
      f.busy = Math.max(0, f.busy - dt);
      f.shake *= Math.pow(0.03, dt);
      f.squash *= Math.pow(0.002, dt);
      if (f.drive > 0) f.drive -= dt;
      else if (f.rot || f.rotV) { f.rotV += (-f.rot * 28 - f.rotV * 2.5) * dt; f.rot += f.rotV * dt; if (Math.abs(f.rot) < 0.001 && Math.abs(f.rotV) < 0.01) { f.rot = 0; f.rotV = 0; } }
      if (b.kind === 'floor' && !f.held) {
        if (f.h > 0 || f.vh > 0) {
          f.vh -= G * dt; f.h += f.vh * dt; f.u = clamp(f.u + f.vu * dt, 0.03, 0.97);
          if (f.h <= 0) landFurn(f);
        } else if (Math.abs(f.vu) > 0.002) { f.u = clamp(f.u + f.vu * dt, 0.03, 0.97); f.vu *= Math.pow(0.02, dt); if (f.u <= 0.03 || f.u >= 0.97) f.vu = 0; }
      }
      const st = f.item.style.fx;
      if (st === 'haunted' && !f.held) {
        f.hauntT -= dt;
        if (f.hauntT <= 0) {
          f.hauntT = rnd(5, 12);
          if (b.kind === 'floor' && f.h <= 0) { f.vh = rnd(160, 300); f.vu = rnd(-0.12, 0.12); }
          else { f.rotV += rnd(-4, 4); if (b.kind === 'ceil') f.cord = clamp(f.cord + rnd(-6, 6), 2, 40); }
          const q = furnScreen(f); text(q.x, q.y - b.H * q.px - 6, pick(['ooOOoo', 'boo', '*creak*', 'wooo']), '#7d7da8', 12, 1.2);
          SFX.play('ghost', 0.5, 0.5);
          for (const c of S.clawds) if (c.furn && c.furn.f === f) { endFurn(c); say(c, pick(['AAAH!', 'it moved!!', 'NOPE', 'haunted!!']), 1.4); c.boostT = 2; }
          const o = S.clawds.find(c => c.kind === 'normal' && !c.speech && Math.hypot(c.u - f.u, c.z - f.z) < 0.3);
          if (o) say(o, pick(['did that just move?', 'nope nope nope', 'I saw that', 'who did that??']), 1.6);
        }
      }
      if (st === 'sparkle' && chance(dt * 0.9)) { const q = furnScreen(f); addP({ kind: 'star', x: q.x + rnd(-0.5, 0.5) * b.W * q.px, y: q.y - rnd(0, 1) * Math.max(4, b.H) * q.px, vy: -10, size: rnd(2, 4), color: '#FFF3B0', life: 0.6 }); }
      // ambience particles
      if (b.water && chance(dt * 12)) { const q = furnScreen(f); addP({ x: q.x + rnd(-1, 1) * q.px, y: q.y - 31 * q.px, vx: rnd(-50, 50) * q.px / 4, vy: rnd(-120, -60), g: 400, size: rnd(2, 3.5) * q.px / 3, color: pick(['#56CCF2', '#BFE6FF', '#ffffff']), life: 0.7 }); }
      if (b.smoke && f.busy > 0 && chance(dt * 6)) { const q = furnScreen(f); addP({ x: q.x + rnd(-8, 8) * q.px, y: q.y - b.H * q.px, vx: rnd(-10, 10), vy: rnd(-50, -30), size: rnd(4, 8) * q.px / 3, color: pick(['#d9d9d9', '#bdbdbd']), life: 1.2 }); }
      if (b.bubbles && f.occ.some(c => c && c.furn && c.furn.f === f) && chance(dt * 6)) { const q = furnScreen(f); addP({ kind: 'ring', x: q.x + rnd(-0.45, 0.45) * b.W * q.px, y: q.y - (b.H - 4) * q.px, vy: -30, size: rnd(2, 5) * q.px / 3, color: '#ffffff', life: 0.9 }); }
      if (b.fire && chance(dt * 3)) { const q = furnScreen(f); addP({ x: q.x + rnd(-4, 4) * q.px, y: q.y - (b.H - b.fire[1]) * q.px, vx: rnd(-15, 15), vy: rnd(-70, -40), size: rnd(1.5, 3) * q.px / 3, color: pick(['#F2C94C', '#F2994A']), life: 0.6 }); }
      if (half) furnAmbience(f);
    }
  }
  function furnAmbience(f) {
    const b = f.base;
    const party = b.use === 'disco' || ((b.use === 'jukebox' || b.use === 'dj') && f.busy > 0);
    if (party) for (const c of S.clawds) if (c.kind === 'normal' && Math.hypot(c.u - f.u, c.z - f.z) < 0.28 && (c.state === 'idle' || c.state === 'walk')) c.dance = Math.max(c.dance, 1.2);
    if (b.pattern === 'dance') { const q = rugQuad(f); for (const c of S.clawds) if (c.h < 1 && c.u > q.u0 && c.u < q.u1 && c.z > q.z0 && c.z < q.z1 && c.kind !== 'virus') c.dance = Math.max(c.dance, 1); }
    if (b.use === 'fan' && f.on && chance(0.05)) { const c = S.clawds.find(o => o.kind === 'normal' && !o.speech && Math.abs(o.u - f.u) < 0.08 && Math.abs(o.z - f.z) < 0.08); if (c) say(c, pick(['nice breeze', 'ahh, wind', 'my antennae... wait, I have none']), 1.4); }
  }
  function landFurn(f) {
    const b = f.base, v = -f.vh;
    f.h = 0; f.vh = v > 700 ? v * 0.18 : 0; f.vu *= 0.5;
    if (v < 120) return;
    const q = furnScreen(f), big = b.W * b.H;
    f.squash = Math.min(1, v / 900);
    burst(q.x, q.y, 8 + Math.min(10, big / 200), ['#d6d6d6', '#e6e6e6'], 140, 5 * q.px / 3, 200, 0.5);
    SFX.play(big > 900 || v > 800 ? 'thud' : 'land', 0.05, Math.min(1, 0.5 + v / 1500));
    S.shake = Math.max(S.shake, Math.min(9, (big / 300) * (v / 1400)));
    if (v > 400) {
      const hu = fHalfU(f) * 0.9, top = furnTop(f) || b.H * FP * 0.6;
      for (const c of S.clawds) {
        if (c.dead || c.dying > 0 || c.state === 'held' || c.state === 'furn' || c.h > top) continue;
        if (Math.abs(c.u - f.u) < hu && Math.abs(c.z - f.z) < 0.04) { knock(c, c.u < f.u ? -1 : 1, 500, rnd(8, 18) + big / 120, 'a falling ' + furnName(f)); say(c, pick(['OW', 'my head!', 'who dropped a ' + b.name.toLowerCase() + '??', 'ouch!!']), 1.4); }
      }
    }
  }

  // ---------- drawing ----------
  function drawFurnFloor(g) {
    for (const f of S.furn) {
      const b = f.base;
      if (b.kind === 'rug') { drawRug(g, f); continue; }
      if (b.kind === 'floor') {
        const x = roomX(f.u, f.z), y = footY(f.z), px = FP * depthScale(f.z) * fScale(f), k = Math.max(0.2, 1 - f.h / 400);
        g.globalAlpha = 0.08 * k; g.fillStyle = '#000';
        g.beginPath(); g.ellipse(x, y, b.W * px * 0.55 * k, 3 * px * k, 0, 0, PI * 2); g.fill();
        g.globalAlpha = 1;
      }
      if (b.use === 'disco') {
        const x = roomX(f.u, f.z), y = footY(f.z), r = 90 * depthScale(f.z);
        for (let i = 0; i < 9; i++) {
          const a = S.time * 0.9 + i * 0.7, rr = r * (0.3 + (i % 3) * 0.3);
          g.globalAlpha = 0.25; g.fillStyle = ['#FF6FB5', '#56CCF2', '#F2C94C', '#B6F03C'][i % 4];
          g.fillRect(x + Math.cos(a) * rr - 4, y + Math.sin(a) * rr * 0.35 - 2, 8, 4);
        }
        g.globalAlpha = 1;
      }
    }
  }
  function drawRug(g, f) {
    const b = f.base, pal = FURN.palette(f.item.style), q = rugQuad(f);
    const nx = b.pattern === 'hopscotch' ? 4 : 14, ny = b.pattern === 'hopscotch' ? 12 : b.pattern === 'yoga' ? 14 : 9;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let j = 0; j < ny; j++) {
      const za = lerp(q.z0, q.z1, j / ny), zb = lerp(q.z0, q.z1, (j + 1) / ny), ya = footY(za), yb = footY(zb);
      for (let i = 0; i < nx; i++) {
        const s = FURN.rugCell(b.pattern, i, j, nx, ny, S.time);
        if (!s) continue;
        const ua = lerp(q.u0, q.u1, i / nx), ub = lerp(q.u0, q.u1, (i + 1) / nx);
        const x1 = roomX(ua, za), x2 = roomX(ub, za), x3 = roomX(ub, zb), x4 = roomX(ua, zb);
        g.fillStyle = pal[s];
        g.beginPath(); g.moveTo(x1, ya); g.lineTo(x2 + 0.5, ya); g.lineTo(x3 + 0.5, yb + 0.5); g.lineTo(x4, yb + 0.5); g.closePath(); g.fill();
        minX = Math.min(minX, x1, x4); maxX = Math.max(maxX, x2, x3); minY = Math.min(minY, ya); maxY = Math.max(maxY, yb);
      }
    }
    if (b.pattern === 'mat') { g.fillStyle = pal.d; g.font = `bold ${Math.max(7, (maxY - minY) * 0.35)}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HI', (minX + maxX) / 2, (minY + maxY) / 2); }
    if (b.pattern === 'hopscotch') { g.fillStyle = '#ffffff'; g.font = `bold ${Math.max(7, (maxY - minY) / 10)}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 0; k < 4; k++) { const z = lerp(q.z1, q.z0, (k * 3 + 1.5) / 12); g.fillText(String(k + 1), roomX(f.u, z), footY(z)); } }
    f.bx = minX; f.by = minY; f.bw = maxX - minX; f.bh = maxY - minY;
  }
  function drawFurn(g, f, front) {
    const b = f.base, sp = FURN.sprite(f.item), q = furnScreen(f), px = q.px;
    const img = front ? sp.front : sp.back;
    if (!img) return;
    const w = b.W * px, h = b.H * px;
    if (!front) { f.bx = q.x - w / 2; f.by = q.y - h; f.bw = w; f.bh = h; }
    if (!front && b.kind === 'ceil') {
      g.strokeStyle = '#5F6368'; g.lineWidth = Math.max(1, px * 0.5);
      g.beginPath(); g.moveTo(q.x, q.top); g.lineTo(q.x + Math.sin(f.rot) * f.cord * px, q.y - h); g.stroke();
    }
    g.save();
    const sx = f.shake > 0.03 ? Math.sin(S.time * 55) * f.shake * px * 1.6 : 0;
    g.translate(q.x + sx, q.y);
    if (f.squash > 0.02) g.scale(1 + f.squash * 0.12, 1 - f.squash * 0.12);
    if (f.rot) {
      const top = b.kind === 'ceil' || b.use === 'punchbag' || b.kind === 'wall';
      if (top) { g.translate(0, -h); g.rotate(f.rot); g.translate(0, h); }
      else { const pv = b.use === 'seesaw' ? -7 * px : 0; g.translate(0, pv); g.rotate(f.rot); g.translate(0, -pv); }
    }
    if (f.dir < 0) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    if (!front && f.item.style.fx === 'neon') { g.shadowColor = f.item.style.c; g.shadowBlur = 12; }
    g.drawImage(img, -w / 2, -h, w, h);
    g.shadowBlur = 0;
    if (!front) { g.scale(px, px); g.translate(-b.W / 2, -b.H); drawFurnFx(g, f); }
    g.restore();
  }
  // animated bits, drawn in furniture-pixel coordinates (0,0 = top-left of the piece)
  function drawFurnFx(g, f) {
    const b = f.base, t = S.time, on = f.on || f.busy > 0, pal = FURN.palette(f.item.style);
    const R2 = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (b.alarm) {
      const [x, y] = b.alarm, ring = f.alarmT > 0;
      if (f.blinkT > 0) f.blinkT -= 1 / 60;
      const lit = ring ? Math.floor(t * 8) % 2 === 0 : (f.blinkT > 0 || Math.floor(t * 1.2) % 4 === 0);
      R2(x, y, 2, 2, ring ? (lit ? '#FF2D2D' : '#7a1010') : (lit ? '#2EBD6B' : '#1d5e37'));
      if (ring && lit) { g.save(); g.globalAlpha = 0.35; R2(x - 3, y - 3, 8, 8, '#FF2D2D'); g.restore(); }
    }
    if (b.screen && on) {
      const [x, y, w, h] = b.screen;
      if (b.staticTv && f.busy <= 0) { for (let i = 0; i < 40; i++) R2(x + Math.random() * (w - 1), y + Math.random() * (h - 1), 1, 1, pick(['#ffffff', '#9AA0A6', '#3a3a3a'])); }
      else if (b.use === 'arcade') {
        R2(x, y, w, h, '#0b0b1a');
        for (let i = 0; i < 4; i++) R2(x + 2 + ((i * 4 + Math.floor(t * 3)) % Math.max(1, w - 4)), y + 2 + (i % 2) * 3, 2, 2, ['#B6F03C', '#FF6FB5', '#56CCF2', '#F2C94C'][i]);
        R2(x + w / 2 + Math.sin(t * 3) * (w / 2 - 2) - 1, y + h - 3, 3, 2, '#EF6A4C');
        if (Math.floor(t * 6) % 3 === 0) R2(x + w / 2 + Math.sin(t * 3) * (w / 2 - 2), y + h - 4 - (t * 20) % (h - 4), 1, 2, '#ffffff');
      } else if (b.use === 'computer') {
        R2(x, y, w, h, '#14213D');
        for (let i = 0; i < Math.floor(h / 2); i++) { const ln = ((i * 7 + Math.floor(t * 4)) % 9) + 2; R2(x + 1 + (i % 3), y + 1 + i * 2, Math.min(w - 3, ln), 1, ['#B6F03C', '#56CCF2', '#FF9BD2', '#F2C94C'][(i + Math.floor(t * 4)) % 4]); }
      } else if (b.use === 'microwave') {
        R2(x, y, w, h, '#F2C94C'); R2(x + w / 2 + Math.cos(t * 4) * 3 - 1.5, y + h / 2 - 1, 3, 2, '#EF6A4C');
      } else if (b.use === 'karaoke') {
        R2(x, y, w, h, '#1D2B53'); for (let i = 0; i < 2; i++) { R2(x + 1, y + 2 + i * 3, w - 2, 1, '#9AA0A6'); R2(x + 1, y + 2 + i * 3, (w - 2) * ((t * 0.4 + i * 0.5) % 1), 1, '#FF6FB5'); }
      } else {
        // a tiny TV show starring a tiny Clawd
        const hue = (Math.floor(t / 4) * 67 + f.id * 40) % 360;
        R2(x, y, w, h, `hsl(${hue},60%,70%)`);
        R2(x, y + h * 0.7, w, h * 0.3, `hsl(${(hue + 120) % 360},45%,45%)`);
        const cx = x + w / 2 + Math.sin(t * 1.3) * (w / 2 - 4), cy = y + h * 0.7 - 4 - Math.abs(Math.sin(t * 5)) * 2;
        R2(cx - 2, cy, 4, 3, '#EF6A4C'); R2(cx - 3, cy + 1, 1, 1, '#EF6A4C'); R2(cx + 2, cy + 1, 1, 1, '#EF6A4C'); R2(cx - 1, cy + 3, 1, 1, '#EF6A4C'); R2(cx + 1, cy + 3, 1, 1, '#EF6A4C');
        R2(cx - 1, cy + 0.6, 0.6, 0.6, '#1a1a1a'); R2(cx + 0.9, cy + 0.6, 0.6, 0.6, '#1a1a1a');
      }
    }
    if (b.flame && f.busy > 0) for (const [fx, fy] of b.flame) { const fh = 2 + Math.abs(Math.sin(t * 13 + fx)) * 2; R2(fx - 2, fy - fh, 4, fh, '#F2994A'); R2(fx - 1, fy - fh + 1, 2, fh - 1, '#F2C94C'); }
    if (b.fire) {
      const [x, y, w, h] = b.fire;
      for (let i = 0; i < w; i += 2) {
        const fh = h * (0.35 + 0.6 * Math.abs(Math.sin(t * 7 + i * 1.3) * Math.cos(t * 3 + i)));
        R2(x + i, y + h - fh, 2, fh, '#E84A5F'); R2(x + i, y + h - fh * 0.75, 2, fh * 0.75, '#F2994A'); R2(x + i + 0.5, y + h - fh * 0.4, 1, fh * 0.4, '#F2C94C');
      }
    }
    if (b.glow) { const c = `hsl(${(t * 90 + f.id * 30) % 360},90%,${on ? 62 : 45}%)`; g.globalAlpha = on ? 0.9 : 0.45; R2(0, 0, 1, b.H, c); R2(b.W - 1, 0, 1, b.H, c); g.globalAlpha = 1; }
    if (b.lava) {
      const [x, y, w, h] = b.lava;
      if (f.on) for (let i = 0; i < 3; i++) { const by = y + 2 + (h - 6) * (0.5 + 0.5 * Math.sin(t * (0.5 + i * 0.2) + i * 2)); R2(x + 1 + (i % 2) * 2, by, 4 - (i % 2), 3 + (i % 2), i % 2 ? '#F2994A' : '#E84A5F'); }
      else R2(x, y, w, h, '#b07090');
    }
    if (b.light && f.on) {
      const [lx, ly] = b.light;
      const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 34);
      gr.addColorStop(0, 'rgba(255,240,160,0.45)'); gr.addColorStop(1, 'rgba(255,240,160,0)');
      g.fillStyle = gr; g.fillRect(lx - 34, ly - 34, 68, 68);
    }
    if (b.tank) {
      const [x, y, w, h] = b.tank;
      for (let i = 0; i < 3; i++) {
        const s = Math.sin(t * (0.5 + i * 0.13) + i * 2), fx = x + 2 + (w - 7) * (0.5 + 0.5 * s), fy = y + 3 + i * 4, d = Math.cos(t * (0.5 + i * 0.13) + i * 2) > 0 ? 1 : -1;
        R2(fx, fy, 4, 2, ['#EF6A4C', '#F2C94C', '#FF6FB5'][i]); R2(d > 0 ? fx - 1 : fx + 4, fy, 1, 2, ['#EF6A4C', '#F2C94C', '#FF6FB5'][i]);
      }
      R2(x + 6, y + h - 2 - (t * 6) % (h - 2), 1, 1, '#ffffff'); R2(x + 30 % w, y + h - 2 - ((t * 5 + 7) % (h - 2)), 1, 1, '#ffffff');
    }
    if (b.face) {
      const [cx, cy, r] = b.face, d = new Date();
      const mA = (d.getMinutes() + d.getSeconds() / 60) / 60 * PI * 2, hA = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * PI * 2;
      g.strokeStyle = '#2B2B2B'; g.lineWidth = 0.8; g.beginPath();
      g.moveTo(cx, cy); g.lineTo(cx + Math.sin(mA) * r * 0.85, cy - Math.cos(mA) * r * 0.85);
      g.moveTo(cx, cy); g.lineTo(cx + Math.sin(hA) * r * 0.5, cy - Math.cos(hA) * r * 0.5); g.stroke();
      if (b.use === 'cuckoo' && f.busy > 0) { R2(cx - 2, cy - 9, 4, 3, '#F2C94C'); R2(cx + 2, cy - 8, 1.5, 1, '#F2994A'); }
    }
    if (b.pendulum) { const [px0, py0, len] = b.pendulum, a = Math.sin(t * 3.2) * 0.35; g.strokeStyle = '#F2C94C'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px0, py0); g.lineTo(px0 + Math.sin(a) * len, py0 + Math.cos(a) * len); g.stroke(); R2(px0 + Math.sin(a) * len - 1.5, py0 + Math.cos(a) * len - 1.5, 3, 3, '#F2C94C'); }
    if (b.spin && f.busy > 0) { const [x, y, w, h] = b.spin; for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1; R2(x + w / 2 + Math.cos(a) * w * 0.3 - 1.5, y + h / 2 + Math.sin(a) * h * 0.3 - 1.5, 3, 3, ['#E84A5F', '#4A7BF7', '#F2C94C'][i]); } }
    if (b.sky) {
      const [x, y, w, h] = b.sky, hr = new Date().getHours(), night = hr < 6 || hr >= 20;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (night) { R2(x, y, w, h, '#1D2B53'); for (let i = 0; i < 9; i++) R2(x + (i * 37 % w), y + (i * 23 % h), 0.8, 0.8, Math.sin(t * 2 + i) > 0 ? '#ffffff' : '#9AA0A6'); R2(x + w - 8, y + 3, 4, 4, '#FFE8B0'); }
      else { R2(x, y, w, h, '#8FD3FF'); R2(x + 2, y + 2, 4, 4, '#F2C94C'); for (let i = 0; i < 3; i++) { const cx = x + ((t * (2 + i) + i * 14) % (w + 12)) - 6; R2(cx, y + 5 + i * 7, 8, 2, '#ffffff'); R2(cx + 2, y + 4 + i * 7, 4, 1, '#ffffff'); } }
      g.restore();
      R2(16, 2, 2, 26, pal.a); R2(2, 14, 30, 2, pal.a);
    }
    if (b.neonText) {
      const flick = Math.sin(t * 13) > 0.97 && Math.random() < 0.5;
      if (f.on && !flick) {
        g.save(); if (f.dir < 0) { g.translate(b.W, 0); g.scale(-1, 1); }
        g.shadowColor = f.item.style.c; g.shadowBlur = 8; g.fillStyle = f.item.style.c;
        g.font = `bold ${b.neonText.length > 1 ? 8 : 13}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(b.neonText, b.W / 2, b.H / 2 + 0.5); g.restore();
      }
    }
    if (b.board) { g.lineWidth = 0.6; for (const m of f.marks) { g.strokeStyle = m[4]; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[2], m[3]); g.stroke(); } }
    if (b.canvas) for (const p of f.paint) R2(p[0], p[1], p[3], p[3], p[2]);
    if (b.blades) {
      const [cx, cy] = b.blades, a = f.on ? t * 9 : 0.4;
      for (let i = 0; i < 2; i++) { const l = Math.cos(a + i * PI / 2) * 18; R2(Math.min(cx, cx + l), cy - 0.5 + i * 0.6, Math.abs(l), 1.4, pal.b); R2(Math.min(cx, cx - l), cy - 0.5 + i * 0.6, Math.abs(l), 1.4, pal.b); }
    }
    if (b.beam) {
      const k = f.busy > 0 ? 0.55 : 0.12 + 0.08 * Math.sin(t * 4);
      g.globalAlpha = k; R2(5, -40, b.W - 10, 41, '#56CCF2'); g.globalAlpha = Math.min(1, k * 1.5); R2(7, -40, b.W - 14, 41, '#BFE6FF'); g.globalAlpha = 1;
    }
    if (b.lights) { for (let i = 0; i < 14; i++) { const x = 6 + (i * 37 % 28), y = 8 + (i * 13 % 38); if (Math.sin(t * 3 + i * 1.7) > 0) R2(x, y, 1.4, 1.4, ['#ffffff', '#F2C94C', '#FF6FB5', '#56CCF2'][i % 4]); } }
    if (b.use === 'disco') { for (let i = 0; i < 6; i++) { const x = 1 + ((i * 5 + Math.floor(t * 8)) % 12), y = 3 + (i * 3 % 8); R2(x, y, 1.2, 1.2, i % 2 ? '#ffffff' : '#BFE6FF'); } }
    if (b.use === 'globe' && f.busy > 0) { g.save(); g.beginPath(); g.rect(2, 0, 12, 12); g.clip(); const o = (t * 14) % 12; R2(2 + o, 2, 4, 3, '#2EBD6B'); R2(2 + o - 12, 2, 4, 3, '#2EBD6B'); R2(6 + o, 6, 3, 4, '#2EBD6B'); R2(6 + o - 12, 6, 3, 4, '#2EBD6B'); g.restore(); }
  }

  // ---------- how Clawds use furniture ----------
  // mode: seat (on a spot), stand (beside it), front (in front of it), inside (hidden in it), bounce, slide,
  //       wall (under a wall piece), under (below a ceiling piece), rug (on a rug), perch (landed on top)
  const sideOf = s => (s.spot % 2 ? 1 : -1);
  const giveCat = (c, f, how, odds = 0.65) => { if (f.base.give && chance(odds)) { furnGift(c, f.base.give, how); return true; } return false; };
  function furnGift(c, cat, how) {
    const pool = cat === 'any' ? I.list : I.list.filter(it => it.base.cat === cat);
    if (!pool.length) return null;
    const it = pick(pool);
    if (c.item) dropItem(it, clamp(c.u + c.dir * 0.04, 0.01, 0.99), c.z, 30, 200); else giveItem(c, it);
    say(c, `${how || 'found a'} ${it.name}!`, 2);
    return it;
  }
  function notes(c, n = 1) { const p = proj(c); for (let i = 0; i < n; i++) addP({ kind: 'txt', text: pick(['♪', '♫']), x: p.x + rnd(-4, 4) * p.P, y: p.y - 9 * p.P, vx: rnd(-25, 25), vy: -50, size: rnd(12, 16), color: pick(['#9B51E0', '#4A7BF7', '#E84A5F']), life: 1.1, wave: true }); }
  const fpos = f => { const q = furnScreen(f); return q; };
  const FU = {
    sit: { mode: 'seat', dur: [5, 14], snd: 'squeak', lines: ['comfy', 'ahh', 'nice chair', 'this is my spot', 'my feet hurt', '*sits*'] },
    spin: { mode: 'seat', dur: [4, 10], lines: ['wheee', 'spinny chair!', 'again!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.25, 0.5)) { c.dir *= -1; if (chance(0.3)) sfx('whirr', c, 0.4, 0.5); } } },
    rock: { mode: 'seat', dur: [6, 14], lines: ['back and forth', 'so relaxing', 'rock rock rock'], tick(c, f, s) { f.rot = Math.sin(s.t * 2.6) * 0.09; f.drive = 0.1; c.rot = f.rot; } },
    squish: { mode: 'seat', dur: [5, 12], snd: 'squeak', lines: ['squishy!', 'I am sinking', 'never getting up'], start(c, f) { c.squash = 1; f.squash = 1; } },
    royal: { mode: 'seat', dur: [6, 14], snd: 'tada', lines: ['I am the king now', 'bow before me', 'royal Clawd', 'fetch me a snack'], start(c) { for (const o of onlookers(c, 0.3, 2)) say(o, pick(['your majesty', 'ugh, fine', '*bows*']), 1.6); } },
    toilet: { mode: 'seat', dur: [3, 6], lines: ['occupied!', 'do not look', 'privacy please', 'busy!'], end(c, f) { sfx('vacuum', c); const q = fpos(f); burst(q.x, q.y - 14 * q.px, 8, ['#56CCF2', '#BFE6FF'], 120, 3, 300, 0.5); say(c, 'ahh, much better', 1.4); } },
    massage: { mode: 'seat', dur: [6, 12], snd: 'hum', lines: ['ohhh yes', 'mmmmmm', 'vi-bra-ting', 'my back thanks you'], tick(c, f, s) { c.bob = Math.sin(s.t * 60) * 0.25; f.shake = 0.15; } },
    swing: { mode: 'seat', dur: [6, 12], lines: ['higher!', 'wheee', 'I can fly'], tick(c, f, s, dt) { const a = Math.sin(s.t * 2.4) * 0.6; s.ox = Math.sin(a) * 26 * f.dir; s.oh = (1 - Math.cos(a)) * 26 * FP; c.rot = a * 0.5; if (tickEvery(s, 'w', dt, 1.3, 1.3)) sfx('whoosh', c, 0.5, 0.4); } },
    seesaw: { mode: 'seat', dur: [6, 12], lines: ['up!', 'down!', 'you are heavy', 'wheee'], tick(c, f, s) { const both = f.occ.filter(o => o && o.furn && o.furn.f === f).length > 1; const r = both ? Math.sin(S.time * 2.2) * 0.22 : 0.2 * (f.occ[0] && f.occ[0].furn && f.occ[0].furn.f === f ? -1 : 1); f.rot = r; f.drive = 0.1; const dx = f.base.spots[s.spot][0] * f.dir; s.oh = Math.sin(r) * dx * FP; } },
    lie: { mode: 'seat', lie: true, dur: [8, 20], snd: 'snore', lines: ['zzz', '5 more minutes', '*snore*'], tick(c, f, s, dt) { c.nap = true; if (tickEvery(s, 'zz', dt, 0.8, 1.4)) { const p = proj(c); addP({ kind: 'txt', text: 'z', x: p.x + 3 * p.P, y: p.y - 7 * p.P, vx: 20, vy: -30, size: rnd(12, 18), color: '#9B51E0', life: 1.4, wave: true }); } if (f.base.sway) { f.rot = Math.sin(s.t * 1.4) * 0.05; f.drive = 0.1; } if (f.base.wobble) c.bob = Math.sin(s.t * 3) * 0.4; if (tickEvery(s, 'z', dt, 3, 6)) sfx('snore', c, 1, 0.5); }, end(c) { say(c, pick(['what a nap', '*yawn*', 'refreshed!', 'was I asleep?']), 1.5); } },
    coffin: { mode: 'seat', lie: true, dur: [6, 14], lines: ['bleh', 'I vant to nap', 'do not disturb'], tick(c, f, s, dt) { c.nap = true; if (tickEvery(s, 'zz', dt, 0.8, 1.4)) { const p = proj(c); addP({ kind: 'txt', text: 'z', x: p.x + 3 * p.P, y: p.y - 7 * p.P, vx: 20, vy: -30, size: rnd(12, 18), color: '#9B51E0', life: 1.4, wave: true }); } }, end(c) { say(c, 'BLEH! good morning', 1.5); sfx('ghost', c); } },
    soak: { mode: 'seat', dur: [6, 15], snd: 'splash', lines: ['ahhh', 'bubbles!', 'so warm', 'where is my rubber duck?'], tick(c, f, s, dt) { if (f.base.balls && tickEvery(s, 'b', dt, 0.2, 0.5)) { const p = proj(c); addP({ x: p.x, y: p.y - 4 * p.P, vx: rnd(-120, 120), vy: rnd(-260, -120), g: 600, size: 5 * p.s, color: pick(['#E84A5F', '#F2C94C', '#4A7BF7', '#2EBD6B', '#FF9BD2']), life: 0.8 }); if (chance(0.2)) sfx('ball', c, 0.3, 0.4); } if (!f.base.balls && tickEvery(s, 's', dt, 3, 6)) sfx('splash', c, 0.5, 0.4); } },
    shower: { mode: 'seat', dur: [5, 10], snd: 'rain', lines: ['♪ la la la ♪', 'shampoo time', 'cold! COLD!', 'singing in the shower'], tick(c, f, s, dt) { const q = fpos(f); if (chance(dt * 25)) addP({ x: q.x + (14 + rnd(-4, 4)) * q.px * f.dir - 13 * q.px * f.dir + rnd(-2, 2), y: q.y - 44 * q.px, vy: rnd(150, 260), size: 2, color: '#56CCF2', life: 0.5 }); if (tickEvery(s, 'n', dt, 1, 2)) notes(c); } },
    wash: { mode: 'stand', dur: [3, 6], snd: 'splash', lines: ['washing my claws', 'squeaky clean', 'germs, begone'], tick(c, f, s, dt) { if (chance(dt * 10)) { const q = fpos(f); addP({ x: q.x, y: q.y - 18 * q.px, vx: rnd(-30, 30), vy: rnd(-60, 0), g: 400, size: 2.5, color: '#56CCF2', life: 0.5 }); } } },
    table: { mode: 'stand', dur: [3, 8], lines: ['nice table', '*leans*', 'is it dinner time?', 'I could dance on this'] },
    study: { mode: 'stand', dur: [4, 8], snd: 'scribble', lines: ['homework...', 'studying hard', '2 + 2 = fish', 'writing my novel'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.8, 1.6)) sfx('scribble', c, 0.5, 0.5); } },
    computer: { mode: 'stand', dur: [5, 10], snd: 'typing', lines: ['npm install', 'one more tab', 'reading the docs', 'is it compiling?', 'it works on my machine'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.7, 1.4)) sfx('typing', c, 0.4, 0.5); } },
    cook: { mode: 'stand', dur: [4, 7], snd: 'fire', lines: ['cooking!', 'smells good', 'chef Clawd at your service'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.2, 2)) sfx('fire', c, 0.5, 0.5); }, end(c, f) { if (giveCat(c, f, 'cooked a', 0.8)) sfx('tada', c); } },
    microwave: { mode: 'stand', dur: [3, 5], snd: 'hum', lines: ['beep beep beep', 'leftovers!', 'is it hot yet?'], end(c, f) { sfx('tink', c); text(fpos(f).x, fpos(f).y - 14 * fpos(f).px, 'DING!', '#1a1a1a', 13, 1); giveCat(c, f, 'heated up a', 0.8); } },
    coffee: { mode: 'stand', dur: [2.5, 4], snd: 'gulp', lines: ['coffee...', 'need... caffeine'], end(c) { c.boostT = 14; say(c, pick(['COFFEE!!!', 'I CAN SEE SOUNDS', 'zoom zoom']), 1.6); sfx('charge', c); } },
    drink: { mode: 'stand', dur: [2, 4], snd: 'gulp', lines: ['refreshing', 'glug glug', 'hydration!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.8, 1.4)) sfx('blub', c, 0.4, 0.5); } },
    washer: { mode: 'stand', dur: [4, 8], snd: 'rumble', lines: ['laundry day', 'spin cycle!', 'where did my sock go'], tick(c, f) { f.shake = 0.35; } },
    lemonade: { mode: 'stand', dur: [3, 6], lines: ['lemonade! 5 cents!', 'fresh lemonade', 'very sour, very good'], end(c, f) { sfx('coin', c); giveCat(c, f, 'bought a', 0.6); } },
    pool: { mode: 'stand', dur: [4, 9], lines: ['corner pocket', 'nice shot', 'eight ball, side pocket'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1, 2.5)) sfx('tock', c, 0.2, 0.7); } },
    pingpong: { mode: 'stand', dur: [5, 10], lines: ['ping', 'pong', 'my serve!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.45, 0.6)) { sfx('tock', c, 0.15, 0.7); const q = fpos(f); addP({ x: q.x - sideOf(s) * 20 * q.px * 0.5, y: q.y - 18 * q.px, vx: sideOf(s) * 160, vy: -120, g: 500, size: 3, color: '#ffffff', life: 0.45 }); } } },
    foosball: { mode: 'stand', dur: [4, 9], lines: ['GOAL!', 'no spinning!', 'defense!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.3, 0.7)) { sfx('tock', c, 0.1, 0.6); f.shake = 0.1; } } },
    airhockey: { mode: 'stand', dur: [4, 9], lines: ['GOAL!', 'too fast!', 'clack clack'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.4, 0.8)) sfx('tock', c, 0.1, 0.6); } },
    cards: { mode: 'stand', dur: [5, 10], snd: 'page', lines: ['royal flush!', 'go fish', 'I fold', 'is that an ace up your claw?'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.5, 3)) sfx('page', c, 0.4, 0.6); } },
    build: { mode: 'stand', dur: [4, 8], snd: 'tink', lines: ['building stuff', 'measure twice...', 'needs more glue'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.4, 0.9)) sfx('tink', c, 0.2, 0.6); }, end(c, f) { giveCat(c, f, 'built a', 0.5); } },
    drawer: { mode: 'stand', dur: [2, 4], snd: 'unlock', lines: ['what is in here?', '*rummage*', 'ooh'], end(c, f) { if (giveCat(c, f, 'found a')) { if (f.base.give === 'Treasure') sfx('coins', c); } else say(c, pick(['nothing good in here', 'just socks', 'empty!']), 1.4); } },
    browse: { mode: 'stand', dur: [3, 6], snd: 'page', lines: ['so many books', 'have you read this one?', 'hmm, interesting'], end(c, f) { giveCat(c, f, 'borrowed a', 0.5); } },
    fridge: { mode: 'stand', dur: [2, 4], snd: 'unlock', lines: ['snack time', 'what is in the fridge', '*cold air*'], end(c, f) { giveCat(c, f, 'grabbed a', 0.85); } },
    vending: { mode: 'stand', dur: [2, 3.5], snd: 'coin', lines: ['which one...', 'B4 please'], end(c, f) { sfx('drop', c); if (!giveCat(c, f, 'got a', 0.75)) { say(c, 'it is STUCK', 1.5); f.shake = 0.6; } } },
    watch: { mode: 'front', dur: [6, 14], lines: ['lol', 'what is this show', 'no spoilers', 'one more episode', 'that Clawd on TV looks like me'], tick(c, f, s, dt) { f.on = true; if (tickEvery(s, 'k', dt, 3, 7) && chance(0.4)) sfx('giggle', c, 0.6, 0.5); } },
    arcade: { mode: 'stand', dur: [5, 10], snd: 'coin', lines: ['one more game', 'boss level!', 'press start'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.4, 1)) sfx('beepboop', c, 0.2, 0.5); }, end(c) { if (chance(0.35)) { say(c, 'NEW HIGH SCORE!', 1.6); sfx('tada', c); } else { say(c, 'game over...', 1.4); sfx('ko', c, 0.5, 0.4); } } },
    jukebox: { mode: 'stand', dur: [6, 12], snd: 'coin', lines: ['play my song', 'this one slaps', 'everybody dance'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.35, 0.6)) { sfx(pick(['note', 'keys', 'pluck']), c, 0.2, 0.6); if (chance(0.5)) notes(c); } c.dance = 1; } },
    piano: { mode: 'stand', dur: [5, 12], lines: ['♪', 'a little Mozart', 'chopsticks!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.22, 0.4)) { sfx('keys', c, 0.15, 0.7); if (chance(0.4)) notes(c); } } },
    drums: { mode: 'stand', dur: [5, 10], lines: ['ba dum tss', 'DRUM SOLO', 'rock on!'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.18, 0.3)) { sfx('drum', c, 0.1, 0.8); f.shake = 0.08; } } },
    dj: { mode: 'stand', dur: [6, 12], lines: ['DROP THE BEAT', 'hands up!', 'this is my jam'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.45, 0.45)) { sfx(chance(0.5) ? 'bass' : 'drum', c, 0.2, 0.7); notes(c); } c.dance = 1; } },
    karaoke: { mode: 'stand', dur: [5, 10], lines: ['♪ I am a Clawd ♪', '♪ la la laaa ♪', 'mic check', 'this one is for my fans'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.3, 0.5)) { sfx('sing', c, 0.2, 0.7); notes(c); } } },
    run: { mode: 'seat', legs: true, dur: [5, 10], lines: ['cardio!', 'huff huff', 'must... keep... going'], tick(c, f, s, dt) { c.bob = -Math.abs(Math.sin(s.t * 14)) * 0.5; if (tickEvery(s, 'k', dt, 0.6, 1)) { const p = proj(c); addP({ x: p.x + 4 * p.P * c.dir, y: p.y - 7 * p.P, vx: rnd(-20, 20), vy: -40, g: 300, size: 3, color: '#56CCF2', life: 0.5 }); } } },
    bike: { mode: 'seat', legs: true, dur: [5, 10], lines: ['pedal pedal', 'feel the burn', 'tour de Clawd'], tick(c, f, s) { c.bob = Math.sin(s.t * 12) * 0.3; } },
    lift: { mode: 'seat', dur: [4, 8], lines: ['GAINS', 'one more rep', 'do you even lift?'], tick(c, f, s, dt) { c.bob = -Math.abs(Math.sin(s.t * 2.5)) * 1.5; if (tickEvery(s, 'k', dt, 1.25, 1.25)) sfx('clank', c, 0.5, 0.6); } },
    punchbag: { mode: 'stand', dur: [4, 8], lines: ['POW', 'take that!', 'float like a Clawd'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.45, 0.8)) { sfx('punch', c, 0.1, 0.8); f.rotV += -sideOf(s) * f.dir * 3.5; const q = fpos(f); text(q.x, q.y - 30 * q.px, pick(['POW', 'BAM', 'WHAP']), '#E84A5F', 12, 0.6); } } },
    bounce: { mode: 'bounce', dur: [5, 12], lines: ['wheee', 'higher!', 'BOING', 'I can touch the ceiling'] },
    slide: { mode: 'slide', dur: [99, 99] },
    dig: { mode: 'seat', dur: [4, 8], snd: 'dig', lines: ['digging to the center of the earth', 'sand castle time', 'I found... sand'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.5, 1)) { sfx('dig', c, 0.3, 0.6); const p = proj(c); burst(p.x, p.fy, 4, ['#FFE8B0', '#E3C08D'], 100, 3, 400, 0.4); } }, end(c) { if (chance(0.2)) { furnGift(c, 'Treasure', 'dug up a'); sfx('coins', c); } } },
    paint: { mode: 'stand', dur: [4, 9], snd: 'splat', lines: ['a masterpiece', 'happy little trees', 'it is abstract', 'modern art'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.25, 0.5)) { const [x, y, w, h] = f.base.canvas; f.paint.push([x + rnd(w - 2), y + rnd(h - 2), pick(['#E84A5F', '#4A7BF7', '#F2C94C', '#2EBD6B', '#9B51E0', '#EF6A4C']), rnd(1, 3)]); if (f.paint.length > 140) f.paint.shift(); if (chance(0.3)) sfx('splat', c, 0.3, 0.4); } } },
    telescope: { mode: 'stand', dur: [4, 8], lines: ['I see a star!', 'is that a UFO?', 'the moon!', 'hello, space'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.5, 3)) { const q = fpos(f); addP({ kind: 'star', x: q.x + rnd(-20, 20), y: q.y - 40 * q.px - rnd(20), size: 3, color: '#F2C94C', life: 0.8 }); sfx('sparkle', c, 0.5, 0.5); } } },
    globe: { mode: 'stand', dur: [3, 6], snd: 'whirr', lines: ['I want to go there', 'spin it!', 'where are we?'] },
    aquarium: { mode: 'stand', dur: [4, 9], snd: 'blub', lines: ['hi fishies', 'blub blub', 'they are so calm'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 2, 4)) sfx('blub', c, 0.5, 0.5); } },
    warm: { mode: 'stand', dur: [5, 12], snd: 'fire', lines: ['cozy', 'toasty', 'warming my claws', 'marshmallow time'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 3, 5)) sfx('fire', c, 0.5, 0.4); } },
    clock: { mode: 'stand', dur: [3, 6], snd: 'tick', lines: ['tick tock', 'is it nap time?', 'time flies'] },
    cuckoo: { mode: 'wall', dur: [3, 6], lines: ['tick tock', 'wait for it...'], tick(c, f, s) { if (s.t > 1.5 && !s.done) { s.done = 1; f.busy = 1.5; sfx('tweet', c); sfx('tweet', c, 0.3); const q = fpos(f); text(q.x, q.y - f.base.H * q.px - 4, 'CUCKOO!', '#1a1a1a', 12, 1); } } },
    statue: { mode: 'stand', dur: [3, 6], lines: ['is that... me?', 'very lifelike', 'I have a better side', 'nice carrot nose'] },
    armor: { mode: 'stand', dur: [3, 6], lines: ['hello? anyone in there?', 'shiny', '*knock knock*'], end(c, f) { if (chance(0.25)) { const q = fpos(f); text(q.x, q.y - 48 * q.px, 'BOO!', '#1a1a1a', 14, 1); sfx('ghost', c); say(c, 'AAAAH', 1.2); launchUp(c, 500); } } },
    mirror: { mode: 'stand', dur: [3, 6], snd: 'sparkle', lines: ['looking good', 'who is that handsome Clawd?', 'hey, you', 'nice claws'] },
    fountain: { mode: 'stand', dur: [3, 6], lines: ['make a wish', 'so pretty', 'splash!'], end(c) { sfx('coin', c); if (chance(0.1)) furnGift(c, 'Treasure', 'fished out a'); } },
    xmas: { mode: 'stand', dur: [3, 6], snd: 'bell', lines: ['presents!', 'so festive', 'is it Christmas yet?', 'the star is my favorite'], end(c, f) { if (chance(0.5)) { furnGift(c, 'any', 'unwrapped a'); sfx('tada', c); } } },
    teleport: { mode: 'seat', dur: [1, 1.5], snd: 'charge', lines: ['beam me up', 'here goes nothing'], exit(c, f) {
      const pads = S.furn.filter(o => o !== f && o.base.use === 'teleport');
      const p0 = proj(c); ring(p0.x, p0.y - 4 * p0.P, 50 * p0.s, '#56CCF2', 0.5);
      if (pads.length) { const d = pick(pads); c.u = d.u; c.z = clamp(d.z + 0.02, 0, 1); d.busy = 1; } else { c.u = rnd(0.1, 0.9); c.z = rnd(0.1, 0.9); }
      c.h = 0; c.state = 'idle'; c.st = 1; sfx('tele', c); const p1 = proj(c); ring(p1.x, p1.y - 4 * p1.P, 50 * p1.s, '#56CCF2', 0.5); say(c, pick(['ZAP', 'whoa', 'where am I?']), 1.2);
    } },
    rocket: { mode: 'inside', dur: [2.5, 3.5], snd: 'drop', lines: ['3... 2... 1...', 'T-minus 3'], tick(c, f, s) { if (s.t > 1) { f.shake = 0.5; const q = fpos(f); if (chance(0.5)) addP({ x: q.x + rnd(-6, 6) * q.px, y: q.y, vx: rnd(-40, 40), vy: rnd(20, 80), size: 6 * q.px / 3, color: pick(['#F2994A', '#F2C94C', '#d9d9d9']), life: 0.5 }); } }, exit(c, f) {
      c.hiddenIn = null; c.u = f.u; c.z = clamp(f.z + 0.002, 0, 1); c.h = f.h + 50 * FP; c.state = 'air'; c.vh = 700; c.rocketT = 1.2; c.vu = rnd(-0.05, 0.05);
      sfx('jet', c); S.shake = Math.max(S.shake, 5); say(c, pick(['TO SPACE!', 'LIFTOFF!', 'blast off!']), 1.4);
    } },
    clone: { mode: 'seat', dur: [3.5, 3.5], snd: 'charge', lines: ['what does this button do?', 'scanning...'], tick(c, f, s) { f.busy = 0.3; if (s.t > 2.5 && !s.done) {
      s.done = 1; const q = fpos(f); ring(q.x, q.y - 25 * q.px, 60 * q.px / 3, '#56CCF2', 0.5); sfx('magic', c);
      if (chance(0.5) && S.clawds.length < MAX_CLAWDS - 1) { const [d] = spawn(1, { noRoll: true, at: { u: clamp(f.u + 0.06, 0.02, 0.98), z: clamp(f.z + 0.03, 0, 1) } }); if (d) { d.color = c.color; d.powers = new Set(c.powers); say(d, 'hello, me', 1.8); } say(c, 'there are two of me!', 1.8); }
      else say(c, 'cloning failed. still just me.', 1.6);
    } } },
    charge: { mode: 'stand', dur: [3, 5], snd: 'charge', lines: ['charging...', '43%... 87%... 100%!', 'bzzt'], end(c) { c.boostT = 8; say(c, 'fully charged!', 1.2); } },
    timemachine: { mode: 'inside', dur: [2.5, 3.5], snd: 'charge', tick(c, f) { f.shake = 0.4; f.busy = 0.3; }, exit(c, f) {
      c.hiddenIn = null; c.state = 'idle'; c.st = 1; c.z = clamp(f.z + 0.03, 0, 1); c.h = 0;
      const q = fpos(f); ring(q.x, q.y - 22 * q.px, 70 * q.px / 3, '#9B51E0', 0.6); sfx('tele', c);
      if (chance(0.5)) { c.sizeTarget = 0.55; c.sizeFxT = 25; say(c, 'I went back in time... I am tiny!', 2); }
      else { c.sizeTarget = 1.3; c.sizeFxT = 25; say(c, 'I have seen the future. it has more Clawds.', 2.2); }
    } },
    photo: { mode: 'inside', dur: [2.5, 3.5], snd: 'drop', tick(c, f, s) { if (s.t > 1.5 && !s.done) { s.done = 1; const q = fpos(f); ring(q.x, q.y - 30 * q.px, 50 * q.px / 3, '#ffffff', 0.3, 8); sfx('shutter', c); f.shake = 0.2; } }, end(c) { say(c, pick(['cheese!', 'did I blink?', 'photo for my mom']), 1.4); } },
    hide: { mode: 'inside', dur: [3, 9], snd: 'drop', lines: ['you cannot see me', 'shhh', '*giggles*', 'I am not here'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.5, 3)) f.shake = 0.3; }, end(c, f) {
      say(c, pick(['BOO!', 'peekaboo!', 'surprise!', 'ta-da!']), 1.4); sfx('giggle', c);
      for (const o of onlookers(c, 0.2, 3)) { say(o, pick(['AAH!', 'where did you come from?', 'eek!']), 1.2); if (o.h < 1 && o.state !== 'furn') launchUp(o, 420); }
      if (f.base.give) giveCat(c, f, 'found a', 0.4);
    } },
    lamp: { mode: 'stand', dur: [1, 1.6], lines: null, start(c, f) { f.on = !f.on; sfx('shutter', c); say(c, f.on ? pick(['let there be light', 'click', 'much better']) : pick(['lights out', 'too bright', 'mood lighting']), 1.3); } },
    water: { mode: 'stand', dur: [2.5, 4], snd: 'splash', lines: ['grow, little buddy', 'drink up', 'you are doing great'], tick(c, f, s, dt) { if (chance(dt * 14)) { const q = fpos(f); addP({ x: q.x + rnd(-3, 3) * q.px, y: q.y - f.base.H * q.px - 4, vy: rnd(40, 90), g: 300, size: 2.5, color: '#56CCF2', life: 0.5 }); } }, end(c, f) { if (f.scale < 1.6) { f.scale = Math.min(1.6, f.scale + 0.07); const q = fpos(f); for (let i = 0; i < 4; i++) addP({ kind: 'star', x: q.x + rnd(-10, 10), y: q.y - rnd(f.base.H * q.px), size: 3, color: '#B6F03C', life: 0.7 }); if (f.scale >= 1.6) say(c, 'it is HUGE now', 1.4); } } },
    flytrap: { mode: 'stand', dur: [2, 3], lines: ['hello, plant', 'nice teeth', 'boop'], end(c, f, s) { if (chance(0.6)) { sfx('chomp', c); f.rotV += 6; knock(c, sideOf(s), 300, 5, 'a Venus Flytrap'); say(c, 'IT BIT ME', 1.4); } } },
    admire: { mode: 'wall', dur: [3, 6], lines: ['art', 'hmm, yes, very nice', 'I could paint that', 'so moving', 'what does it mean?'] },
    window: { mode: 'wall', dur: [4, 8], lines: ['nice day out', 'is that... the outside?', 'I want to go out there', 'look, a bird'] },
    neon: { mode: 'wall', dur: [3, 5], lines: ['so bright', 'that is my name!', 'very cool sign'] },
    darts: { mode: 'wall', dur: [4, 8], lines: ['bullseye!', 'almost!', 'one more throw'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1, 1.6)) { const q = fpos(f), p = proj(c); addP({ x: p.x, y: p.y - 6 * p.P, vx: (q.x - p.x) / 0.35, vy: (q.y - f.base.H * q.px / 2 - (p.y - 6 * p.P)) / 0.35, size: 2, color: '#E84A5F', life: 0.35 }); setTimeout(() => sfx('tock', c, 0.1, 0.6), 330); if (chance(0.2)) setTimeout(() => say(c, 'BULLSEYE!', 1), 360); } } },
    hoop: { mode: 'wall', dur: [4, 9], lines: ['SWISH', 'buzzer beater!', 'airball...', 'nothing but net'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.2, 2)) { const q = fpos(f), p = proj(c), T = 0.7, ty = q.y - 14 * q.px; addP({ x: p.x, y: p.y - 6 * p.P, vx: (q.x - p.x) / T, vy: (ty - (p.y - 6 * p.P)) / T - 0.5 * 700 * T, g: 700, size: 5 * p.s, color: '#F2994A', life: T }); setTimeout(() => sfx(chance(0.6) ? 'swish' : 'ball', c, 0.1, 0.7), T * 1000); } } },
    singfish: { mode: 'wall', dur: [4, 8], lines: ['the fish is singing', 'make it stop', 'what a voice'], tick(c, f, s, dt) { f.busy = 0.3; if (tickEvery(s, 'k', dt, 0.3, 0.5)) { sfx('sing', c, 0.2, 0.5); f.rotV += rnd(-1, 1); } } },
    whiteboard: { mode: 'wall', dur: [4, 8], snd: 'scribble', lines: ['the plan:', 'step 1: snacks', 'trust me, this works', 'and then... profit'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 0.15, 0.3)) { const [x, y, w, h] = f.base.board; const lx = x + 2 + rnd(w - 4), ly = y + 2 + rnd(h - 4); f.marks.push([lx, ly, clamp(lx + rnd(-6, 6), x + 1, x + w - 1), clamp(ly + rnd(-2, 2), y + 1, y + h - 1), pick(['#4A7BF7', '#E84A5F', '#2B2B2B', '#2EBD6B'])]); if (f.marks.length > 160) f.marks.shift(); if (chance(0.2)) sfx('scribble', c, 0.3, 0.4); } } },
    disco: { mode: 'under', dur: [5, 10], lines: ['disco!', 'stayin\' alive... I mean, staying here', 'shiny!'], tick(c) { c.dance = 1; } },
    fan: { mode: 'under', dur: [3, 6], lines: ['nice breeze', 'ahh, wind', 'so fresh'] },
    smoke: { mode: 'under', dur: [2, 4], lines: ['is it... watching me?', 'beep?', 'safety first', 'test test'], tick(c, f, s, dt) { if (tickEvery(s, 'k', dt, 1.5, 2.5)) { sfx('beep', c, 0.3, 0.3); f.blinkT = 0.3; } } },
    mobile: { mode: 'under', dur: [3, 6], lines: ['so pretty', 'stars!', 'spin, spin'], tick(c, f) { f.rotV += 0.02; } },
    pinata: { mode: 'under', dur: [8, 14], lines: ['candy!', 'hit it!', 'whack!'], tick(c, f, s, dt) {
      s.jh = Math.max(0, (s.jh || 0) - dt * 2.5);
      if (tickEvery(s, 'k', dt, 0.8, 1.6)) { s.jh = 1; s.whack = 0.22; }
      if (s.whack > 0 && (s.whack -= dt) <= 0) { f.hits++; f.rotV += rnd(-4, 4); sfx('bonk', c, 0.1); const q = fpos(f); text(q.x, q.y - 10 * q.px, pick(['WHACK', 'BONK', 'SMACK']), '#E84A5F', 12, 0.6); if (f.hits >= f.hp) { pinataBurst(f); return; } }
      c.h = Math.sin(s.jh * PI) * 70;
    } },
    yoga: { mode: 'rug', dur: [6, 12], lines: ['namaste', 'stretchy', 'downward Clawd', 'breathe in...'], tick(c, f, s) { c.rot = Math.sin(s.t * 1.2) * 0.45; c.squash = Math.max(0, Math.sin(s.t * 1.2)) * 0.5; } },
    hopscotch: { mode: 'rug', dur: [5, 5], lines: ['hop!', 'one, two, three...', 'no stepping on lines'], tick(c, f, s) { const q = rugQuad(f), k = clamp(s.t / 5, 0, 1); c.z = lerp(q.z1, q.z0, k); c.u = f.u; c.h = Math.abs(Math.sin(k * PI * 6)) * 30; if (Math.abs(Math.sin(k * PI * 6)) < 0.08 && chance(0.3)) sfx('squeak', c, 0.25, 0.4); } },
    dancefloor: { mode: 'rug', dur: [6, 12], snd: 'note', lines: ['dance floor!', 'look at my moves', 'boogie!'], tick(c, f, s, dt) { c.dance = 1; if (tickEvery(s, 'k', dt, 0.5, 0.5)) sfx('drum', c, 0.3, 0.4); } },
    rug: { mode: 'rug', dur: [4, 10], lines: ['comfy rug', '*rolls around*', 'soft!', 'nap spot'], tick(c, f, s) { c.rot = Math.sin(s.t * 2) * 0.08; } },
    perch: { mode: 'perch', dur: [2.5, 6], lines: ['how did I get up here?', 'nice view', 'I live here now', 'get me down?'] },
  };
  const spotsOf = (f, def) => {
    switch (def.mode) {
      case 'seat': return f.base.spots ? f.base.spots.length : 1;
      case 'stand': case 'wall': return 2;
      case 'front': return 3;
      case 'inside': case 'slide': return 1;
      case 'bounce': case 'under': return 3;
      case 'rug': return f.base.pattern === 'dance' ? 6 : (f.base.pattern === 'yoga' || f.base.pattern === 'hopscotch') ? 1 : 3;
    }
    return 1;
  };
  function spotTaken(f, i, c) { const o = f.occ[i]; return !!(o && o !== c && !o.dead && o.furn && o.furn.f === f && o.state === 'furn'); }
  function spotDx(f, def, spot) {
    const b = f.base;
    if (def.mode === 'seat') return b.spots ? b.spots[spot][0] : 0;
    if (def.mode === 'bounce') return [-b.W / 4, 0, b.W / 4][spot] || 0;
    if (def.mode === 'slide') return -b.W / 2 + 4;
    return 0;
  }
  function approachPoint(f, def, spot) {
    const b = f.base;
    switch (def.mode) {
      case 'stand': return { u: clamp(f.u + (spot % 2 ? 1 : -1) * (fHalfU(f) + 9 * uPerFp(f.z)), 0.02, 0.98), z: clamp(f.z + 0.002, 0, 1) };
      case 'front': return { u: clamp(f.u + (spot - 1) * 16 * uPerFp(f.z), 0.02, 0.98), z: clamp(f.z + 0.07 + (spot % 2) * 0.02, 0, 1) };
      case 'wall': { const x = lerp(R.backL, R.backR, f.u); return { u: clamp(uFromX(x, 0.03) + (spot ? 0.035 : -0.035), 0.02, 0.98), z: 0.03 }; }
      case 'under': return { u: clamp(f.u + (spot - 1) * 0.04, 0.02, 0.98), z: clamp(f.z + 0.004, 0, 1) };
      case 'rug': { const q = rugQuad(f); return { u: clamp(lerp(q.u0, q.u1, b.pattern === 'yoga' || b.pattern === 'hopscotch' ? 0.5 : (spot + 0.5) / spotsOf(f, def)), 0.02, 0.98), z: clamp(b.pattern === 'hopscotch' ? q.z1 : lerp(q.z0, q.z1, 0.3 + (spot % 2) * 0.4), 0, 1) }; }
    }
    return { u: clamp(fSpotU(f, spotDx(f, def, spot)), 0.02, 0.98), z: clamp(f.z + 0.025, 0, 1) };
  }
  function pickFurn(c) {
    let best = null, bs = -1;
    for (const f of S.furn) {
      if (f.held || f.h > 1) continue;
      const def = FU[f.base.use]; if (!def || def.mode === 'perch') continue;
      if (def.mode === 'under' && f.cord > 40) continue;
      const n = spotsOf(f, def), free = [];
      for (let i = 0; i < n; i++) if (!spotTaken(f, i, c)) free.push(i);
      if (!free.length) continue;
      const a = approachPoint(f, def, free[0]);
      const d = Math.hypot(a.u - c.u, a.z - c.z);
      let sc = rnd(0.4, 1) / (0.12 + d);
      if (c.baby && f.base.baby) sc *= 8;
      if (c.love && f.base.love) sc *= 6;
      if (f.item.style.fx === 'haunted') sc *= 0.4;
      if (sc > bs) { bs = sc; best = { f, spot: pick(free) }; }
    }
    return best;
  }
  function furnSeek(c, dt) {
    const { f, spot } = c.fseek, def = FU[f.base.use];
    c.fseekT = (c.fseekT || 0) + dt;
    if (!S.furn.includes(f) || f.held || f.h > 1 || spotTaken(f, spot, c) || c.fseekT > 14) { c.fseek = null; c.fseekT = 0; return false; }
    const a = approachPoint(f, def, spot);
    if (Math.hypot(a.u - c.u, a.z - c.z) < 0.025) { c.fseekT = 0; c.fseek = null; return startFurn(c, f, spot, def); }
    c.state = 'walk'; c.target = a;
    return false;
  }
  function startFurn(c, f, spot, def) {
    def = def || FU[f.base.use];
    if (spotTaken(f, spot, c)) return false;
    f.occ[spot] = c;
    const st = f.item.style.fx;
    c.furn = { f, spot, def, t: 0, dur: rnd(def.dur[0], def.dur[1]) * (st === 'ice' && def.mode !== 'slide' ? 0.5 : 1), ox: 0, oh: 0 };
    c.state = 'furn'; c.target = null; c.vh = 0; c.vu = 0; c.rot = 0; c.spin = 0; c.chuteDelay = -1; c.seek = null;
    if (def.mode === 'bounce') { c.furn.hh = furnTop(f); c.furn.vh = 600; }
    if (def.start) def.start(c, f, c.furn);
    if (def.snd) sfx(def.snd, c, 0.25, 0.7);
    if (st === 'ice') say(c, pick(['brrr', 'so cold!', 'my butt is frozen']), 1.4);
    else if (st === 'cookie' && chance(0.4)) { say(c, pick(['it is made of cookie!', '*nibble*', 'tasty furniture']), 1.4); sfx('chomp', c); }
    else if (st === 'haunted' && chance(0.5)) say(c, pick(['this feels... spooky', 'is it cold in here?', 'did someone whisper?']), 1.6);
    else if (st === 'sparkle' && chance(0.4)) say(c, pick(['fancy!', 'so golden', 'I feel rich']), 1.4);
    else if (def.lines && chance(0.55)) say(c, pick(def.lines), 1.6);
    // lovers like to sit together
    if (c.love && def.mode === 'seat' && !c.love.furn && c.love.state !== 'furn') {
      const n = spotsOf(f, def); for (let i = 0; i < n; i++) if (i !== spot && !spotTaken(f, i, c.love)) { c.love.fseek = { f, spot: i }; c.love.fseekT = 0; break; }
    }
    return true;
  }
  function positionOnFurn(c, f, s, def) {
    const m = def.mode;
    if (m === 'seat') {
      const sp = f.base.spots ? f.base.spots[s.spot] : [0, 0];
      c.u = clamp(fSpotU(f, sp[0]) + (s.ox || 0) * uPerFp(f.z), 0.01, 0.99); c.z = clamp(f.z + 0.0008, 0, 1);
      c.h = Math.max(0, f.h + (sp[1] - (def.lie ? (FURN.sprite(f.item).front ? 5.5 : 4) : 0)) * FP * fScale(f) - (def.lie ? 0 : 15 * sizeOf(c)) + (s.oh || 0));
    } else if (m === 'stand' || m === 'front' || m === 'wall' || m === 'under') {
      const a = approachPoint(f, def, s.spot);
      c.u = lerp(c.u, a.u, 0.3); c.z = m === 'stand' ? clamp(f.z + 0.0008, 0, 1) : a.z;
      if (m !== 'under') c.h = 0;
      if (m === 'stand') c.dir = s.spot % 2 ? -1 : 1;
      else if (m === 'wall' && s.t < 0.1) c.dir = c.u < uFromX(lerp(R.backL, R.backR, f.u), 0.03) ? 1 : -1;
    } else if (m === 'inside') {
      c.hiddenIn = f; c.u = f.u; c.z = clamp(f.z + 0.0008, 0, 1); c.h = f.h;
    } else if (m === 'perch') {
      c.u = clamp(f.u + s.du, 0.01, 0.99); c.z = clamp(f.z + 0.0008, 0, 1); c.h = furnTop(f);
    }
    c.vh = 0; c.vu = 0;
  }
  function updateFurnUse(c, dt) {
    const s = c.furn;
    if (!s || !S.furn.includes(s.f) || s.f.held) { leaveFurn(c); if (c.state === 'furn') { c.state = 'air'; c.vh = 0; } return; }
    const f = s.f, def = s.def;
    s.t += dt;
    if (def.mode === 'bounce') {
      s.vh -= G * dt; s.hh += s.vh * dt;
      const top = furnTop(f);
      if (s.hh <= top) { s.hh = top; s.vh = rnd(700, 1000) * Math.min(1.2, (f.base.bouncy || 2) / 2); c.squash = 0.7; f.squash = 0.6; sfx('squeak', c, 0.2, 0.4); if (chance(0.25)) c.spin = rnd(-12, 12); else c.spin = 0; c.rot = 0; }
      c.rot += (c.spin || 0) * dt;
      c.u = clamp(fSpotU(f, spotDx(f, def, s.spot)), 0.01, 0.99); c.z = clamp(f.z + 0.0008, 0, 1); c.h = s.hh;
      if (s.t > s.dur && s.hh <= top + 5) { endFurn(c); return; }
    } else if (def.mode === 'slide') {
      const b = f.base, topH = f.h + (b.H - 3) * FP, x0 = -b.W / 2 + 4, x1 = b.W / 2 - 3;
      c.z = clamp(f.z + 0.0008, 0, 1);
      if (s.t < 1.4) { c.u = fSpotU(f, x0); c.h = topH * (s.t / 1.4); c.walkT += dt * 3; if (chance(dt * 4)) sfx('tick', c, 0.2, 0.4); }
      else if (s.t < 1.8) { c.u = fSpotU(f, x0 + 6); c.h = topH; if (!s.said) { s.said = 1; say(c, pick(['wheee!', 'here I go!', 'geronimo!']), 1); sfx('whoosh', c); } }
      else { const k = clamp((s.t - 1.8) / 0.7, 0, 1); c.u = fSpotU(f, lerp(x0 + 6, x1, k)); c.h = lerp(topH, f.h + 4 * FP, k * k); c.rot = 0.3 * f.dir; if (k >= 1) { endFurn(c); return; } }
      c.dir = f.dir;
    } else if (def.mode === 'rug') {
      if (s.t < 0.05) { const a = approachPoint(f, def, s.spot); c.u = a.u; c.z = a.z; }
      if (f.base.pattern !== 'hopscotch') c.h = 0;
    } else positionOnFurn(c, f, s, def);
    if (def.tick) def.tick(c, f, s, dt);
    f.busy = Math.max(f.busy, 0.3);
    if (s.t > s.dur && def.mode !== 'slide' && def.mode !== 'bounce') { endFurn(c); return; }
    if (def.lines && chance(dt * 0.1) && !c.speech) say(c, pick(def.lines), 1.5);
  }
  function leaveFurn(c) {
    const s = c.furn; if (!s) return;
    if (s.f.occ[s.spot] === c) s.f.occ[s.spot] = null;
    c.furn = null; c.hiddenIn = null; c.nap = false; c.furnCd = S.time + rnd(4, 10); c.bob = 0;
  }
  function endFurn(c) {
    const s = c.furn; if (!s) return;
    const f = s.f, def = s.def, m = def.mode;
    if (def.end) def.end(c, f, s);
    leaveFurn(c);
    if (c.state !== 'furn') return;           // the end hook already sent it somewhere
    if (def.exit) { def.exit(c, f, s); return; }
    c.sleepT = 0; c.rot = 0; c.spin = 0;
    if (m === 'seat' || m === 'bounce' || m === 'perch' || m === 'slide' || (m === 'under' && c.h > 1)) {
      c.state = 'air'; c.vh = m === 'slide' ? 80 : m === 'bounce' ? 350 : 260;
      c.vu = m === 'slide' ? f.dir * 0.3 : rnd(-0.05, 0.05);
      if (m !== 'slide' && m !== 'under') c.z = clamp(f.z + 0.03, 0, 1);
    } else if (m === 'inside') {
      c.state = 'idle'; c.st = rnd(0.5, 1.5); c.z = clamp(f.z + 0.03, 0, 1); c.h = 0;
      const p = proj(c); poof(p.x, p.y - 4 * p.P, 0.6);
    } else { c.state = c.h > 1 ? 'air' : 'idle'; c.st = rnd(0.5, 2); if (c.state === 'idle') c.h = 0; }
  }
  // a thrown Clawd can land on top of furniture, or bounce off beds, sofas and trampolines
  function furnCatch(c, prevH) {
    for (const f of S.furn) {
      const b = f.base;
      if (b.kind !== 'floor' || f.held || (!b.top && !b.bouncy)) continue;
      if (Math.abs(c.u - f.u) > fHalfU(f) * 0.85 || Math.abs(c.z - f.z) > 0.05) continue;
      const top = furnTop(f);
      if (prevH < top - 4 || c.h > top) continue;
      if (b.bouncy && c.vh < -280) {
        c.h = top; c.vh = Math.min(1700, Math.max(420, -c.vh * Math.min(0.92, 0.45 * b.bouncy))); c.squash = 0.8; f.squash = 0.8;
        sfx('squeak', c, 0.1); const p = proj(c); text(p.x, p.fy - top * p.ds, 'BOING', '#9B51E0', 12, 0.6);
        return true;
      }
      c.h = top; c.vh = 0; c.vu = 0; c.rot = 0; c.spin = 0; c.chuteDelay = -1;
      c.state = 'furn'; c.furn = { f, spot: -1, def: FU.perch, t: 0, dur: rnd(2.5, 6), du: c.u - f.u };
      sfx('land', c, 0.1); if (chance(0.6)) say(c, pick(FU.perch.lines), 1.5);
      return true;
    }
    return false;
  }
  function pinataBurst(f) {
    const q = furnScreen(f);
    burst(q.x, q.y - 10 * q.px, 30, ['#E84A5F', '#F2C94C', '#4A7BF7', '#2EBD6B', '#FF9BD2', '#ffffff'], 260, 5, 400, 1.2);
    const pool = I.list.filter(it => it.base.cat === 'Food' || it.base.cat === 'Toys');
    for (let i = 0; i < 7; i++) dropItem(pick(pool), clamp(f.u + rnd(-0.08, 0.08), 0.02, 0.98), clamp(f.z + rnd(-0.05, 0.05), 0, 1), 200, rnd(100, 300));
    SFX.play('tada'); SFX.play('clap', 0.05); S.shake = Math.max(S.shake, 4);
    toast('🪅 The piñata burst! Candy everywhere!');
    for (const c of S.clawds) if (c.furn && c.furn.f === f) { leaveFurn(c); c.state = 'air'; c.vh = 0; say(c, pick(['CANDY!!', 'YES!', 'mine mine mine']), 1.4); }
    removeFurn(f, true);
  }
  function hitFurn(x, y) {
    let best = null, bk = -1;
    for (const f of S.furn) {
      if (f.bx == null || x < f.bx || x > f.bx + f.bw || y < f.by || y > f.by + f.bh) continue;
      const k = f.base.kind === 'rug' ? 0 : f.base.kind === 'wall' ? 1 : 2 + f.z;
      if (k > bk) { bk = k; best = f; }
    }
    return best;
  }
  function clickFurn(f) {
    const b = f.base;
    if (b.use === 'pinata') { f.hits++; f.rotV += rnd(-5, 5); SFX.play('bonk'); if (f.hits >= f.hp) pinataBurst(f); return; }
    if (b.light || b.lava || b.screen || b.neonText || b.blades || b.use === 'lamp' || b.glow) { f.on = !f.on; if (!f.on) f.busy = 0; SFX.play('shutter'); return; }
    if (b.kind === 'wall' || b.kind === 'ceil') { f.rotV += 4; SFX.play('tink'); return; }
    f.dir *= -1; SFX.play('click');
    if (b.kind === 'floor' && f.h <= 0) f.vh = 140;
  }
  // build a cozy room in one style
  function furnishRoom() {
    const st = pick(FURN.STYLES);
    const byUse = (re, cat) => FURN.bases.filter(b => (re ? re.test(b.name) : true) && (!cat || b.cat === cat));
    const want = [
      pick(byUse(/Sofa|Big Couch|Loveseat|Armchair/)), pick(byUse(null, 'Beds')), pick(byUse(/TV/)), pick(byUse(/Dining Table|Coffee Table|Picnic Table/)),
      pick(byUse(null, 'Lights')), pick(byUse(null, 'Plants')), pick(byUse(null, 'Rugs')), pick(byUse(null, 'Wall')), pick(byUse(null, 'Wall')),
      pick(byUse(null, 'Ceiling')), pick(byUse(null, 'Storage')), pick(byUse(null, 'Kitchen')),
      pick(byUse(null, 'Games').concat(byUse(null, 'Play'), byUse(null, 'Music'), byUse(null, 'Fun'))),
    ];
    let n = 0;
    for (const b of want) { const it = FURN.list.find(x => x.base === b && x.style === st); if (it && placeFurn(it)) n++; }
    toast(`🛋️ Furnished the room in ${st.name} (${n} pieces).`);
  }


  // =====================================================================
  // Ultravirus Clawd (1 in 10,000): breaks out of the screen and clicks your buttons
  // =====================================================================
  const ULTRA_LINES = ['ooh, buttons', 'click click click', 'what does THIS do', 'mine now', 'h4ck3d', 'I live out here now', 'ERR0R: too many buttons', 'wheee'];
  function updateUltra(c, dt) {
    c.virus.age += dt;
    if (chance(dt * 3)) S.glitchT = Math.max(S.glitchT, 0.08);
    if (chance(dt * 1.2) && !c.speech) say(c, pick(['L3T M3 OUT', 'ERR0R', '01001000 01001001', 'the screen... I can see past it', 'I WANT THE BUTTONS']), 1);
    if (c.virus.age >= c.virus.life && !S.ultraAgent) ultraBreakout(c);
  }
  function ultraBreakout(c) {
    const p = proj(c), r = cv.getBoundingClientRect();
    S.cracks.push(makeCrack(p.x, p.y - 5 * p.P, 140 * p.s, 9));
    S.cracks.push(makeCrack(p.x + rnd(-20, 20), p.y - 5 * p.P, 90 * p.s, 6));
    S.shake = Math.max(S.shake, 10); S.glitchT = 0.6;
    SFX.play('glass'); SFX.play('glitch', 0); SFX.play('boom', 0.05, 0.6);
    toast('☢️ THE ULTRAVIRUS BROKE OUT OF THE SCREEN! Click it to catch it!', 4500);
    removeClawd(c, true);
    startUltraAgent(r.left + p.x, r.top + p.y, p.P);
  }
  function startUltraAgent(x, y, P0) {
    const PX = 6;
    const el = document.createElement('canvas');
    el.width = 13 * PX; el.height = 10 * PX;
    el.className = 'ultravirus';
    el.title = 'Ultravirus Clawd! Click to catch it.';
    const bubble = document.createElement('div');
    bubble.className = 'ultra-bubble';
    document.body.appendChild(el); document.body.appendChild(bubble);
    const g = el.getContext('2d');
    const A = { el, bubble, g, x, y, s: P0 / PX, phase: 'emerge', t: 0, clicks: 0, maxClicks: Math.floor(rnd(14, 22)), target: null, plan: [], press: 0, dir: 1, sayT: 0, last: performance.now() };
    S.ultraAgent = A;
    el.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); if (A.phase !== 'caught' && A.phase !== 'gone') ultraCatch(A); });
    requestAnimationFrame(now => ultraLoop(A, now));
  }
  function ultraSay(A, t) { A.bubble.textContent = t; A.sayT = 1.6; }
  function ultraPlan() {
    const cat = pick(['items', 'powers', 'furniture', 'colors']);
    const sel = { items: '#items .item', powers: '#powers .power', furniture: '#furn-grid .item', colors: '#swatches .swatch' }[cat];
    const tab = document.querySelector(`.tab[data-tab="${cat}"]`);
    return [{ el: tab, tab: true }, { sel }];
  }
  function ultraLoop(A, now) {
    if (A.phase === 'gone') return;
    const dt = Math.min(0.05, (now - A.last) / 1000); A.last = now; A.t += dt;
    let tx = A.x, ty = A.y;
    if (A.phase === 'emerge') {
      A.s = lerp(A.s, 1.4, Math.min(1, dt * 3));
      A.y -= 40 * dt;
      if (A.t > 1.1) { A.phase = 'act'; A.t = 0; ultraSay(A, 'I AM FREE'); document.body.classList.add('panel-open'); }
    } else if (A.phase === 'act') {
      if (!A.target) {
        if (!A.plan.length) A.plan = ultraPlan();
        const step = A.plan.shift();
        let el = step.el;
        if (!el && step.sel) { const all = [...document.querySelectorAll(step.sel)]; el = all.length ? pick(all.slice(0, 60)) : null; }
        if (el) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } A.target = el; A.press = 0; }
      }
      if (A.target) {
        const r = A.target.getBoundingClientRect();
        tx = r.left + r.width / 2; ty = r.top + r.height / 2 + 10;
        const dx = tx - A.x, dy = ty - A.y, d = Math.hypot(dx, dy);
        if (d > 10) {
          const sp = 950 * dt;
          A.x += dx / d * Math.min(sp, d) + Math.sin(A.t * 20) * 2; A.y += dy / d * Math.min(sp, d) + Math.cos(A.t * 17) * 2;
          if (Math.abs(dx) > 2) A.dir = dx > 0 ? 1 : -1;
        } else {
          A.press += dt;
          if (A.press > 0.18) {
            const b = A.target; A.target = null;
            b.classList.add('ultra-hit'); setTimeout(() => b.classList.remove('ultra-hit'), 350);
            b.click();
            SFX.play('glitch', 0.05, 0.5);
            if (!b.classList.contains('tab')) { A.clicks++; if (chance(0.45)) ultraSay(A, pick(ULTRA_LINES)); }
            if (A.clicks >= A.maxClicks) { A.phase = 'return'; A.t = 0; ultraSay(A, pick(['bye bye', 'OK I am done', 'back to the void'])); }
          }
        }
      }
    } else if (A.phase === 'return') {
      const r = cv.getBoundingClientRect();
      tx = r.left + r.width / 2; ty = r.top + r.height * 0.6;
      A.x = lerp(A.x, tx, Math.min(1, dt * 3)); A.y = lerp(A.y, ty, Math.min(1, dt * 3));
      A.s = lerp(A.s, 0.6, Math.min(1, dt * 2));
      if (Math.hypot(tx - A.x, ty - A.y) < 12 || A.t > 3) {
        const x = A.x - r.left, y = A.y - r.top;
        burst(x, y, 40, ['#C6FF00', '#ff00ff', '#00e5ff', '#ffffff', '#1a1a1a'], 360, 7, 300, 1);
        ring(x, y, 160, '#C6FF00', 0.6, 6);
        S.shake = Math.max(S.shake, 9); S.glitchT = 0.5; SFX.play('boom'); SFX.play('glitch', 0);
        toast(`💥 The Ultravirus glitched back into the room and blew up. It clicked ${A.clicks} things.`, 4000);
        ultraEnd(A); return;
      }
    } else if (A.phase === 'caught') {
      A.s *= Math.pow(0.02, dt); A.y -= 60 * dt;
      if (A.t > 0.6) { ultraEnd(A); return; }
    }
    if (A.press > 0 && A.target) A.s = 1.4 * (1 - 0.15 * Math.sin(A.press / 0.18 * PI));
    ultraDraw(A);
    A.sayT -= dt; A.bubble.style.opacity = A.sayT > 0 ? '1' : '0';
    requestAnimationFrame(t => ultraLoop(A, t));
  }
  function ultraDraw(A) {
    const { el, g } = A, PX = 6;
    g.clearRect(0, 0, el.width, el.height);
    const legFrame = A.target ? Math.floor(A.t * 12) % 2 : -1;
    const o = { color: '#C6FF00', legFrame, dir: A.dir, eyeColor: chance(0.5) ? '#ff2d2d' : '#1a1a1a', armUp: A.press > 0 ? 1 : 0 };
    const j = PX * 0.6;
    g.globalAlpha = 0.6;
    drawSprite(g, 6.5 * PX - j * rnd(0.5, 1.5), 9 * PX, PX, Object.assign({}, o, { color: '#ff00ff', eyeColor: '#ff00ff' }));
    drawSprite(g, 6.5 * PX + j * rnd(0.5, 1.5), 9 * PX, PX, Object.assign({}, o, { color: '#00e5ff', eyeColor: '#00e5ff' }));
    g.globalAlpha = 1;
    drawSprite(g, 6.5 * PX + rnd(-1, 1), 9 * PX, PX, o);
    for (let i = 0; i < 3; i++) if (chance(0.4)) { g.fillStyle = pick(['#ffffff', '#C6FF00', '#1a1a1a']); g.fillRect(rnd(el.width), rnd(el.height), rnd(6, 30), rnd(2, 5)); }
    const jx = chance(0.1) ? rnd(-8, 8) : 0;
    el.style.transform = `translate(${A.x - el.width / 2 + jx}px, ${A.y - el.height + 8}px) scale(${A.s})`;
    A.bubble.style.transform = `translate(${A.x - 60}px, ${A.y - el.height * A.s - 34}px)`;
  }
  function ultraCatch(A) {
    A.phase = 'caught'; A.t = 0; A.target = null;
    ultraSay(A, pick(['NOOO', 'caught!?', 'how did you...']));
    SFX.play('magic'); SFX.play('ko', 0.05, 0.5);
    S.stats.ultraCaught = (S.stats.ultraCaught || 0) + 1;
    toast(`🎯 You caught the Ultravirus after ${A.clicks} click${A.clicks === 1 ? '' : 's'}!`, 3500);
  }
  function ultraEnd(A) {
    A.phase = 'gone';
    A.el.remove(); A.bubble.remove();
    if (S.ultraAgent === A) S.ultraAgent = null;
  }

  // =====================================================================
  // Smoke alarm + Clawd firefighter squad
  // =====================================================================
  let ACTOR = null; // the Clawd whose item/power/projectile is currently acting
  const FIRE_RX = /fire|flam|torch|candle|tiki|lava|dynamite|bomb|explo|laser|lightning|burn|lighter|dragon|magma|blaze|inferno|sparkler|grill|volcano|meteor|phoenix|match/i;
  function isFireHarm(a, why) {
    if (FIRE_RX.test(why || '')) return true;
    const it = a.item;
    if (it && (it.mod.fx === 'fire' || FIRE_RX.test(it.name))) return true;
    return a.powers.has('fire');
  }
  const alarms = () => S.furn.filter(f => f.base.use === 'smoke');
  function smokeReport(culprit, victim, why) {
    if (!culprit || culprit.dead || culprit.dying > 0 || culprit === victim) return;
    if (culprit.kind === 'firefighter' || culprit.kind === 'ultravirus') return;
    const al = alarms();
    if (!al.length) return;
    const sq = S.ffSquad;
    if (sq && sq.culprit === culprit) return;
    if (sq) { if (!S.ffWanted.includes(culprit)) S.ffWanted.push(culprit); return; }
    const f = al.reduce((b, x) => Math.abs(x.u - culprit.u) + Math.abs(x.z - culprit.z) < Math.abs(b.u - culprit.u) + Math.abs(b.z - culprit.z) ? x : b);
    S.ffSquad = { f, culprit, members: [], phase: 'alarm', t: 0, chaseT: 0 };
    f.alarmT = 3.5;
    SFX.play('alarm');
    const what = culprit.item ? 'a ' + culprit.item.name : (why || 'fire').replace(/^an? /, 'a ');
    toast(`🚨 SMOKE ALARM! A Clawd got hurt by ${what}. Calling the Clawd Fire Squad...`, 4000);
    const q = furnScreen(f);
    text(q.x, q.y + 8, 'BEEP BEEP BEEP', '#E84A5F', 16, 1.4);
    say(culprit, pick(['uh oh', 'it was an accident!', 'wasn\'t me', 'oh no. the alarm.', '...I can explain']), 1.8);
  }
  const poleH = f => Math.max(60, (footY(f.z) - furnScreen(f).y) / depthScale(f.z));
  function spawnFirefighter(sq, i) {
    const f = sq.f;
    const [c] = spawn(1, { kind: 'firefighter', noRoll: true, silent: true });
    if (!c) return;
    c.kind = 'firefighter';
    c.u = clamp(f.u, 0.02, 0.98); c.z = f.z; c.h = poleH(f); c.vh = 0; c.vu = 0; c.state = 'ff';
    c.ffPole = 'down'; c.ffGoal = null; c.ffRole = ['chief', 'hose', 'axe'][i] || 'axe';
    c.dir = i % 2 ? -1 : 1; c.chuteDelay = -1;
    c.maxHp = c.hp = 400;
    sq.members.push(c);
    sfx('whoosh', c, 0.05);
    if (i === 0) say(c, pick(['FIRE SQUAD!', 'nobody move!', 'who did this?', 'Clawd Fire Department!']), 1.8);
  }
  function updateFireSquad(dt) {
    for (const f of S.furn) if (f.alarmT > 0) {
      f.alarmT -= dt;
      if (tickEvery(f, 'beep', dt, 0.45, 0.45)) { SFX.play('beep', 0, 0.6); const q = furnScreen(f); text(q.x + rnd(-20, 20), q.y + 6, 'BEEP', '#E84A5F', 13, 0.7); }
    }
    const sq = S.ffSquad;
    if (!sq) { if (S.ffWanted.length) { const c = S.ffWanted.shift(); if (!c.dead) smokeReport(c, null, 'fire'); } return; }
    sq.t += dt;
    sq.members = sq.members.filter(m => !m.dead && m.dying <= 0);
    const cul = sq.culprit, gone = !cul || cul.dead || cul.dying > 0;
    if (!S.furn.includes(sq.f)) { // alarm removed: the squad leaves through the floor
      for (const m of sq.members) { const p = proj(m); poof(p.x, p.y - 20 * p.s, p.s, '#E84A5F'); removeClawd(m, true); }
      if (cul && cul.carriedBy && cul.carriedBy.kind === 'firefighter') { cul.carriedBy = null; cul.state = 'air'; }
      S.ffSquad = null; return;
    }
    if (sq.phase === 'alarm') {
      if (sq.t > 1.2) { sq.phase = 'descend'; sq.t = 0; sq.n = 0; }
    } else if (sq.phase === 'descend') {
      if (sq.n < 3 && sq.t > sq.n * 0.35) spawnFirefighter(sq, sq.n++);
      if (sq.n >= 3 && sq.members.every(m => !m.ffPole)) { sq.phase = 'chase'; sq.t = 0; }
    } else if (sq.phase === 'chase') {
      if (gone || sq.t > 25 || !sq.members.length) { ffReturn(sq, gone ? 'suspect is gone. heading back' : 'they got away... this time'); return; }
      if (cul.state === 'held') { for (const m of sq.members) { m.ffGoal = null; if (chance(dt * 0.6)) say(m, pick(['hey, hand them over!', 'put the suspect down', 'obstruction!']), 1.2); } return; }
      if (chance(dt * 0.7) && !cul.speech) say(cul, pick(['I\'m innocent!', 'run!!', 'not the fire squad', 'it was the torch\'s idea']), 1.2);
      sq.members.forEach((m, i) => {
        if (m.state !== 'ff' || m.ffPole) return;
        if (m.ffRole === 'hose') {
          const side = m.u < cul.u ? -1 : 1;
          m.ffGoal = { u: clamp(cul.u + side * 0.13, 0.02, 0.98), z: cul.z };
          m.ffSpray = Math.hypot(m.u - m.ffGoal.u, (m.z - m.ffGoal.z) * 0.6) < 0.04;
          if (m.ffSpray) { m.dir = cul.u > m.u ? 1 : -1; for (const o of S.clawds) if (o.charred > 0 && Math.abs(o.u - cul.u) < 0.25 && Math.abs(o.z - cul.z) < 0.25) o.charred = 0; }
        } else {
          const off = m.ffRole === 'axe' ? (m.u < cul.u ? -0.04 : 0.04) : 0;
          m.ffGoal = { u: clamp(cul.u + off, 0.02, 0.98), z: cul.z };
        }
      });
      const chief = sq.members.find(m => m.ffRole === 'chief') || sq.members[0];
      if (chief && !chief.ffPole && chief.state === 'ff' && Math.abs(chief.u - cul.u) < 0.035 && Math.abs(chief.z - cul.z) < 0.05 && cul.h < 40) {
        if (cul.item) { const p = proj(cul); text(p.x, p.y - 12 * p.P, 'CONFISCATED', '#E84A5F', 14, 1.4); cul.item = null; cul.ist = null; }
        if (cul.carrying) { cul.carrying.carriedBy = null; cul.carrying.state = 'air'; cul.carrying = null; }
        cul.carriedBy = chief; chief.carrying = cul; cul.stackT = 0;
        sfx('grab', chief); say(chief, pick(['GOTCHA', 'you\'re coming with us', 'fire safety violation!', 'no more playing with fire']), 1.8);
        say(cul, pick(['NOOOO', 'I want a lawyer', 'it was ONE fire!', 'put me down!']), 2);
        ffReturn(sq);
      }
    } else if (sq.phase === 'return') {
      if (sq.culprit && sq.culprit.carriedBy && sq.culprit.carriedBy.dead) sq.culprit = null;
      let all = true;
      for (const m of sq.members) {
        if (m.state !== 'ff') { all = false; continue; }
        if (!m.ffPole) {
          m.ffGoal = { u: sq.f.u, z: sq.f.z };
          if (Math.abs(m.u - sq.f.u) < 0.012 && Math.abs(m.z - sq.f.z) < 0.02) { m.ffPole = 'up'; m.ffGoal = null; }
        }
        if (m.ffPole !== 'top') all = false;
      }
      if (all || sq.t > 20) ffFinish(sq);
    }
  }
  function ffReturn(sq, line) {
    sq.phase = 'return'; sq.t = 0;
    for (const m of sq.members) { m.ffSpray = false; if (line && m.ffRole === 'chief') say(m, line, 1.8); }
  }
  function ffFinish(sq) {
    const cul = sq.culprit;
    const took = cul && !cul.dead && cul.carriedBy && cul.carriedBy.kind === 'firefighter';
    if (took) { removeClawd(cul, true); S.stats.abducted = (S.stats.abducted || 0) + 1; }
    for (const m of sq.members) removeClawd(m, true);
    const q = furnScreen(sq.f); burst(q.x, q.y, 10, ['#E84A5F', '#F2C94C', '#ffffff'], 120, 4, 200, 0.6);
    SFX.play('siren', 0, 0.6);
    toast(took ? '🚒 The Clawd Fire Squad hauled the fire-starter away. Fire safety matters!' : '🚒 The Clawd Fire Squad went back up the pole.', 3500);
    S.ffSquad = null;
    refreshTarget();
  }
  function updateFirefighter(c, dt) {
    if (c.state === 'air') {
      c.vh -= G * dt; c.h = Math.max(0, c.h + c.vh * dt); c.u = clamp(c.u + (c.vu || 0) * dt, 0.02, 0.98);
      c.rot = (c.rot || 0) + (c.spin || 0) * dt;
      if (c.h <= 0) { c.h = 0; c.vh = 0; c.vu = 0; c.spin = 0; c.rot = 0; c.state = 'ff'; if (c.ffPole) c.ffPole = null; say(c, pick(['I\'m fine!', 'back on duty']), 1); }
      return;
    }
    if (c.state !== 'ff') c.state = 'ff';
    c.ffRun = false;
    const sq = S.ffSquad;
    if (!sq || !sq.members.includes(c)) { c.ffPole = c.ffPole === 'top' ? 'top' : 'up'; }
    if (c.ffPole === 'down') {
      c.h = Math.max(0, c.h - 520 * dt); c.rot = 0;
      if (c.h <= 0) { c.ffPole = null; const p = proj(c); poof(p.x, p.y, p.s * 0.6); sfx('land', c, 0.1); }
      return;
    }
    if (c.ffPole === 'up' || c.ffPole === 'top') {
      const top = sq ? poleH(sq.f) : 400;
      c.u = lerp(c.u, sq ? sq.f.u : c.u, Math.min(1, dt * 8));
      c.h = Math.min(top, c.h + 300 * dt); c.legsT = (c.legsT || 0) + dt; c.ffRun = true;
      if (c.h >= top) { c.ffPole = 'top'; if (!sq) removeClawd(c, true); }
      return;
    }
    if (c.ffGoal) {
      const du = c.ffGoal.u - c.u, dz = c.ffGoal.z - c.z, d = Math.hypot(du, dz * 0.6);
      if (d > 0.01) {
        const sp = (c.ffRole === 'chief' ? 0.42 : 0.36) * dt;
        c.u += du / d * Math.min(sp, d); c.z = clamp(c.z + dz / d * Math.min(sp, d) * 0.6, 0, 1);
        if (Math.abs(du) > 0.004) c.dir = du > 0 ? 1 : -1;
        c.ffRun = true; c.walkT = (c.walkT || 0) + dt;
      }
    }
    if (c.ffSpray) {
      const p = proj(c), hs = { x: p.x + c.dir * 7 * p.P, y: p.y - 4 * p.P };
      for (let i = 0; i < 3; i++) addP({ x: hs.x, y: hs.y, vx: c.dir * rnd(380, 520), vy: rnd(-140, -40), g: 700, size: rnd(3, 6) * p.s, color: pick(['#56CCF2', '#BFEFFF', '#2D9CDB', '#ffffff']), life: rnd(0.35, 0.6) });
      if (tickEvery(c, 'hose', dt, 0.9, 1.4)) sfx('spray', c, 0.3, 0.5);
    }
  }
  function drawFirePoles(g) {
    const sq = S.ffSquad;
    if (!sq || sq.phase === 'alarm' || !S.furn.includes(sq.f)) return;
    const f = sq.f, q = furnScreen(f), fy = footY(f.z), w = Math.max(2, 1.2 * q.px);
    g.fillStyle = '#C9D1D9'; g.fillRect(q.x - w / 2, q.y, w, fy - q.y);
    g.fillStyle = '#ffffff'; g.fillRect(q.x - w / 2, q.y, Math.max(1, w / 3), fy - q.y);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(q.x, fy, 10 * q.px, 3 * q.px, 0, 0, PI * 2); g.fill();
  }
  function fireDrill() {
    let al = alarms()[0];
    if (!al) al = placeFurn(FURN.list.find(x => x.base.use === 'smoke' && x.style.name === 'Snow White') || FURN.list.find(x => x.base.use === 'smoke'), { u: 0.5, z: 0.45 });
    const [a, b] = spawn(2, { noRoll: true });
    a.u = 0.3; a.z = 0.6; b.u = 0.36; b.z = 0.6; a.dir = 1;
    const torch = I.list.find(x => x.name === 'Flaming Bat') || I.list.find(x => x.mod.fx === 'fire');
    giveItem(a, torch);
    setTimeout(() => { if (a.dead || b.dead) return; ACTOR = a; knock(b, 1, 350, 10, 'a swinging ' + a.item.base.name); ACTOR = null; say(a, 'oops', 1); }, 1200);
  }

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
    if (c.kind === 'robber') s *= c.robber.phase === 'flee' ? 2.6 : 1.5;
    if (c.seek) s *= 1.3;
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
    if (c.dying > 0) { updateDying(c, dt); return; }
    c.hpShow = Math.max(0, c.hpShow - dt);
    if (c.hp < c.maxHp && S.time - c.lastHit > 5) c.hp = Math.min(c.maxHp, c.hp + 4 * dt);
    c.portalCd = Math.max(0, c.portalCd - dt);
    c.squash *= Math.pow(0.002, dt);
    if (c.sizeFxT > 0) { c.sizeFxT -= dt; if (c.sizeFxT <= 0) c.sizeTarget = 1; }
    c.sizeFx += (c.sizeTarget - c.sizeFx) * Math.min(1, dt * 5);
    c.blinkT -= dt; if (c.blinkT <= 0) { c.blink = 0.12; c.blinkT = rnd(2, 6); }
    c.blink = Math.max(0, c.blink - dt);
    if (c.speech) { c.speech.t -= dt; if (c.speech.t <= 0) c.speech = null; }
    if (S.time % 0.1 < dt) { c.hist.push({ u: c.u, z: c.z, h: c.h }); if (c.hist.length > 25) c.hist.shift(); }

    if (c.kind === 'virus') { updateVirus(c, dt); if (c.dead) return; }
    if (c.kind === 'ultravirus') { updateUltra(c, dt); if (c.dead) return; }
    if (c.kind === 'rogue') updateRogue(c, dt);
    if (c.kind === 'robber') updateRobber(c, dt);

    c.pose = c.item ? (ANIM[c.item.base.anim].pose(c, c.ist) || {}) : null;
    if (c.on && c.state !== 'stacked') c.on = null;
    if (c.furn && c.state !== 'furn') leaveFurn(c);
    if (c.grumpyT > 0) c.grumpyT -= dt;
    if (c.love || c.baby) updateLove(c, dt);
    if (c.octo && c.octo.phase === 'retract') { c.octo.rt -= dt; if (c.octo.rt <= 0) c.octo = null; }
    if (c.state === 'held') return;
    if (c.kind === 'firefighter') { updateFirefighter(c, dt); return; }
    if (c.carriedBy) {
      const k = c.carriedBy;
      if (k.dead) { c.carriedBy = null; c.state = 'air'; }
      else { c.u = k.u; c.z = k.z + 0.001; c.h = k.h + 50 * sizeOf(k) / 1; c.vh = 0; c.state = 'carried'; return; }
    }

    ACTOR = c;
    updatePowers(c, dt);
    if (c.item && c.frozen <= 0 && !c.game && !c.soc && !c.conga && c.sleepT <= 0 && c.state !== 'stacked' && c.state !== 'furn') updateItem(c, dt);
    ACTOR = null;
    if (c.sleepT > 0) {
      c.sleepT -= dt; if (c.state === 'walk' || c.state === 'use') c.state = 'idle'; c.st = 1;
      if (chance(dt * 1.5)) { const p = proj(c); addP({ kind: 'txt', text: 'z', x: p.x, y: p.y - 4 * p.P, vx: 20, vy: -30, size: rnd(12, 18), color: '#9B51E0', life: 1.4, wave: true }); }
    }
    if (S.traps.length && c.h < 1 && c.state === 'walk') checkTraps(c);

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
    } else if (c.state === 'furn') {
      updateFurnUse(c, dt);
    } else if (c.state === 'stacked') {
      updateStacked(c, dt);
    } else if (c.state === 'octo') {
      updateOcto(c, dt);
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
      if (c.frozen <= 0 && c.sleepT <= 0) { if (c.game) gameBrain(c, dt); else if (c.soc) socBrain(c, dt); else brain(c, dt); }
      if (hov != null) { c.h += (hov - c.h) * Math.min(1, dt * 2.5); c.vh = 0; }
      else if (c.h > 0.5) { c.state = 'air'; c.vh = 0; }
      else c.h = 0;
      c.rot = lerp(c.rot, 0, Math.min(1, dt * 8));
    }

    if (c.state === 'air' || c.state === 'chute' || c.state === 'jet') {
      const prevH = c.h;
      c.h += c.vh * dt;
      c.u += c.vu * dt;
      if (c.state === 'air' && !c.octo && Math.abs(c.vu) > 0.45) {
        const side = c.vu < 0 ? -1 : 1, gap = side < 0 ? c.u : 1 - c.u;
        if (gap < Math.abs(c.vu) * 0.16 + 0.03) startOcto(c, side);
      }
      const hm = hMax(c);
      if (c.h > hm) { c.h = hm; if (c.vh > 0) c.vh = -c.vh * 0.2; }
      if (c.vh <= 0 && c.state !== 'jet' && c.h < prevH + 1) {
        const base = findPerch(c, prevH);
        if (base) stackOn(c, base);
        else if (S.furn.length) furnCatch(c, prevH);
      }
      if (c.state !== 'stacked' && c.state !== 'furn' && c.h <= 0 && c.vh <= 0) land(c);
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

  // ---- octopus arms: thrown hard at a side wall, a Clawd grabs it instead of crashing ----
  function startOcto(c, side) {
    c.state = 'octo';
    c.octo = { side, t: 0, phase: 'hang', hang: rnd(0.8, 1.5), seed: rnd(10), grabbed: false };
    c.vh = 0; c.spin = 0; c.chuteDelay = -1;
    c.dir = -side;
    if (chance(0.5)) say(c, pick(['OCTO MODE', 'not today, wall', 'tentacles!', 'nope nope nope', 'safe!', 'blub']), 1.4);
    SFX.play('whoosh');
  }
  function updateOcto(c, dt) {
    const o = c.octo;
    if (!o) { c.state = 'air'; return; }
    o.t += dt;
    const stopU = o.side < 0 ? 0.035 : 0.965;
    c.vu = lerp(c.vu, 0, Math.min(1, dt * 10));
    c.u += c.vu * dt;
    if ((c.u - stopU) * o.side > 0) { c.u = stopU; c.vu = 0; }
    if (o.t > 0.25) c.u = lerp(c.u, stopU - o.side * 0.02, Math.min(1, dt * 2));
    c.vh = 0;
    c.h = Math.max(0, c.h + sin(o.t * 5) * 6 * dt);
    c.rot = lerp(c.rot, 0, Math.min(1, dt * 8));
    if (o.t < 0.2) c.squash = Math.max(c.squash, 0.5);
    if (!o.grabbed && o.t > 0.1) {
      o.grabbed = true;
      const p = proj(c), wx = o.side < 0 ? edgeL(p.fy) : edgeR(p.fy);
      burst(wx, p.y - 5 * p.P, 8, ['#FFD9CF', '#ffffff'], 90, 3, 100, 0.35);
      sfx('suction', c);
    }
    if (o.t > o.hang) {
      o.phase = 'retract'; o.rt = 0.3;
      c.state = 'air';
      c.vu = -o.side * rnd(0.2, 0.4); c.vh = rnd(200, 420);
      if (c.h > 140 && chance(0.4)) c.chuteDelay = rnd(0.3, 0.6);
    }
  }
  function drawOctoArms(g, c, p, alpha) {
    const o = c.octo; if (!o) return;
    const P = p.P;
    const k = o.phase === 'retract' ? Math.max(0, o.rt / 0.3) : Math.min(1, o.t / 0.1);
    if (k <= 0) return;
    const wallX = o.side < 0 ? edgeL(p.fy) : edgeR(p.fy);
    const col = bodyColor(c);
    g.save(); g.globalAlpha = alpha;
    const ax = p.x + o.side * 4 * P;
    for (let i = 0; i < 4; i++) {
      const ay = p.y - (6.8 - i * 1.4) * P;
      const ey = ay + (i - 1.5) * 2.2 * P + sin(S.time * 3 + i) * 0.6 * P;
      const ex = lerp(ax, wallX - o.side * 0.4 * P, k);
      const len = Math.abs(ex - ax), n = Math.max(3, Math.ceil(len / (P * 0.7)));
      const wig = o.phase === 'hang' && o.t > 0.15 ? 1 : 0.4;
      for (let s2 = 0; s2 <= n; s2++) {
        const t = s2 / n;
        const x = lerp(ax, ex, t);
        const y = lerp(ay, ey, t) + sin(t * PI * 2.5 + S.time * 9 + i * 1.7 + o.seed) * P * 0.9 * wig * sin(t * PI);
        const sz = lerp(1.25, 0.6, t) * P;
        g.fillStyle = col; g.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2), Math.ceil(sz), Math.ceil(sz));
        if (s2 % 3 === 1 && t < 0.95) { g.fillStyle = 'rgba(255,230,220,0.9)'; const q = sz * 0.38; g.fillRect(Math.round(x - q / 2), Math.round(y + sz * 0.1), Math.ceil(q), Math.ceil(q)); }
      }
      if (k >= 1) { g.fillStyle = col; g.fillRect(Math.round(ex - (o.side < 0 ? 0.2 : 0.8) * P), Math.round(ey - 0.9 * P), Math.ceil(P), Math.ceil(1.8 * P)); }
    }
    g.restore();
  }
  function deployChute(c) {
    c.state = 'chute'; c.chuteDelay = -1; c.spin = 0;
    c.chuteColor = pick(['#E84A5F', '#2D9CDB', '#F2C94C', '#6FCF97', '#9B51E0', '#F2994A', '#FF6FB5']);
    c.chuteOpen = 0;
    SFX.play('chute');
  }

  function land(c) {
    const p = proj(c);
    const fallDmg = c.vh < -1300 && c.state !== 'chute' ? (-c.vh - 1300) / 25 : 0;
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
      if (fallDmg) damage(c, fallDmg, 'a hard landing');
      SFX.play(fallDmg || c.vh < -900 ? 'thud' : 'land', 0.05);
      if (chance(0.3)) say(c, pick(['ow', 'nailed it', 'ouch', 'I meant to do that']), 1.4);
    } else c.squash = 0.4;
  }

  function nearestFloor(c, maxD = 2) {
    let best = null, bd = maxD;
    for (const f of S.floor) {
      if (f.held || f.h > 60) continue;
      let d = Math.hypot(f.u - c.u, (f.z - c.z) * 1.2);
      if (f.forC === c) d *= 0.2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  function pickUp(c, f) {
    const i = S.floor.indexOf(f); if (i < 0) return;
    S.floor.splice(i, 1);
    for (const o of S.clawds) if (o.seek === f) o.seek = null;
    if (c.item) dropItem(c.item, clamp(c.u - c.dir * 0.03, 0.01, 0.99), c.z, 25, 200);
    giveItem(c, f.item);
    c.squash = 0.6; c.seek = null;
    if (chance(0.6)) say(c, pick(['ooh, a ' + f.item.name + '!', 'mine!', 'yoink', 'neat', 'finders keepers', f.item.name + '!']), 1.5);
    SFX.play('pop');
  }
  function brain(c, dt) {
    if (S.conga && c.conga && congaBrain(c, dt)) return;
    if (S.tag && tagBrain(c, dt)) return;
    if (c.state === 'use') return;
    if (c.fseek && furnSeek(c, dt)) return;
    if ((c.love || c.baby) && loveBrain(c, dt)) return;
    if (c.chase) {
      const r = c.chase;
      c.chaseT -= dt;
      if (r.dead || r.dying > 0 || c.chaseT <= 0) c.chase = null;
      else {
        c.state = 'walk'; c.target = { u: r.u, z: r.z }; c.boostT = Math.max(c.boostT, 0.1);
        if (Math.hypot(r.u - c.u, r.z - c.z) < 0.035) {
          c.chase = null;
          if (r.loot.length && !c.item) { giveItem(c, r.loot.pop()); say(c, 'got it back!', 1.5); }
          knock(r, c.dir, 300, rnd(15, 30), 'an angry victim');
        }
      }
    } else if (c.kind !== 'robber') {
      if (c.seek && (!S.floor.includes(c.seek) || c.seek.held)) c.seek = null;
      if (!c.seek && chance(dt * 2) && S.floor.length) {
        const f = nearestFloor(c, c.item ? 0.06 : 2);
        if (f && (!c.item || f.forC === c || chance(0.15))) c.seek = f;
        else { const mine = S.floor.find(x => x.forC === c && !x.held); if (mine) c.seek = mine; }
      }
      if (c.seek) {
        const f = c.seek;
        c.state = 'walk'; c.target = { u: f.u, z: f.z };
        if (Math.hypot(f.u - c.u, f.z - c.z) < 0.03 && f.h < 40) { pickUp(c, f); c.state = 'idle'; c.st = rnd(0.3, 1); c.target = null; return; }
      }
    }
    if (c.state === 'idle') {
      c.st -= dt;
      if (c.st <= 0) {
        if (S.furn.length && c.kind === 'normal' && !c.fseek && (c.furnCd || 0) <= S.time && chance(0.5)) {
          const pf = pickFurn(c);
          if (pf) { c.fseek = pf; c.fseekT = 0; c.st = 1; return; }
        }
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

  // sound panned to where the Clawd is on screen
  function sfx(name, c, gap = 0.07, vol = 1) { SFX.play(name, gap, vol, c ? clamp((proj(c).x / W) * 2 - 1, -1, 1) * 0.6 : 0); }
  function instrumentOf(n) {
    if (/Bass/.test(n)) return 'bass';
    if (/Guitar|Ukulele|Banjo|Harp|Violin|Cello|Lute|Sitar/.test(n)) return 'pluck';
    if (/Drum|Tambourine|Maracas|Bongo|Cymbal|Cowbell/.test(n)) return 'drum';
    if (/Trumpet|Sax|Horn|Tuba|Trombone|Harmonica|Kazoo|Bagpipe|Accordion/.test(n)) return 'horn';
    if (/Flute|Recorder|Ocarina|Pan Pipe/.test(n)) return 'flute';
    if (/Mic|Karaoke/.test(n)) return 'sing';
    if (/Bell|Triangle|Xylophone|Glockenspiel|Chime|Music Box/.test(n)) return 'bell';
    if (/Piano|Keyboard|Keytar|Synth|Organ/.test(n)) return 'keys';
    return 'note';
  }
  function petSound(n) {
    if (/Dog|Puppy|Pup/.test(n)) return 'bark';
    if (/Cat|Kitten/.test(n)) return 'meow';
    if (/Duck/.test(n)) return 'quack';
    if (/Robot/.test(n)) return 'beepboop';
    if (/Frog/.test(n)) return 'ribbit';
    if (/Bird|Parrot|Chick|Owl/.test(n)) return 'tweet';
    if (/Fish/.test(n)) return 'blub';
    if (/Dino|Dragon/.test(n)) return 'grumble';
    return 'squeak';
  }
  // the sound an item makes when a Clawd starts using it
  function itemStartSound(c) {
    const b = c.item.base, n = b.name, m = b.param;
    switch (b.anim) {
      case 'write': return 'scribble';
      case 'paint': return 'splat';
      case 'read': return 'page';
      case 'type': return m === 'clone' ? 'charge' : 'typing';
      case 'drink': return 'gulp';
      case 'photo': return 'shutter';
      case 'pet': return petSound(n);
      case 'light': return m === 'beam' ? 'shutter' : 'fire';
      case 'fish': return 'whoosh';
      case 'dig': return 'dig';
      case 'sweep': return /Vacuum/.test(n) ? 'vacuum' : 'sweep';
      case 'build': return 'tink';
      case 'unlock': return 'unlock';
      case 'heal': return 'heal';
      case 'roll': return m === 'dice' ? 'dice' : m === 'coin' ? 'coin' : 'shake';
      case 'time': return /Alarm/.test(n) ? 'ring' : 'tick';
      case 'trophy': return 'tada';
      case 'shine': case 'mirror': return 'sparkle';
      case 'magnet': return 'hum';
      case 'sleep': return 'snore';
      case 'lift': return 'clank';
      case 'trap': return 'drop';
      case 'chest': return 'coins';
      case 'blackhole': return 'rumble';
      case 'weather': return m === 'snow' ? 'chime' : m === 'sun' ? 'sparkle' : 'rain';
      case 'blow': return m === 'foam' ? 'vacuum' : 'wind';
      case 'charge': return 'charge';
      case 'float': return 'squeak';
      case 'wear': return m === 'dance' ? 'note' : null;
      case 'shout': return /Air Horn/.test(n) ? 'airhorn' : null;
      case 'whistle': return 'tweet';
      case 'gift': return 'drop';
      case 'grow': return 'sparkle';
      case 'inspect': return 'tick';
      case 'shield': return 'clang';
      case 'jumprope': return 'whirr';
      case 'hoop': return 'whirr';
      case 'gum': return 'squeak';
      case 'ride': return m === 'pogo' ? 'squeak' : m === 'surf' ? 'splash' : null;
      case 'explode': return m === 'stink' ? 'fart' : m === 'firework' ? 'slip' : null;
    }
    return null;
  }
  // what a swing or smash sounds like when it connects
  function hitSound(c) {
    const n = c.item.base.name;
    if (/Bat/.test(n)) return 'bat';
    if (/Squeaky/.test(n)) return 'squeak';
    if (/Pan|Sword|Katana|Cutlass|Axe|Blade|Saber|Shield|Lid/.test(n)) return 'clang';
    if (/Foam|Pillow|Plush/.test(n)) return 'ball';
    if (/Hammer|Mallet|Sledge/.test(n)) return 'thud';
    return 'bonk';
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
        if (c.item) { const snd = itemStartSound(c); if (snd) sfx(snd, c, 0.3, 0.75); }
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
      if (best) { best.charred = 2; knock(best, c.dir, 300, 20, 'laser eyes'); const q = proj(best); burst(q.x, ey, 8, ['#ff2d2d', '#F2C94C'], 100, 4, 100, 0.4); }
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
      if (tgt) { tgt.charred = 2; knock(tgt, Math.sign(tgt.u - c.u) || 1, 300, 35, 'lightning'); }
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
        S.shake = Math.max(S.shake, 5); SFX.play('thud');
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
        S.shake = Math.max(S.shake, 4); SFX.play('glass');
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
    if (o.robber) {
      // beanie + stripes + eye mask
      rect(2, -0.6 + bob, 8, 1.3, '#2a2a2a'); rect(5.5, -1.2 + bob, 1, 0.6, '#2a2a2a');
      rect(2, 3.2 + bob, 8, 0.5, 'rgba(0,0,0,0.28)'); rect(2, 4.6 + bob, 8, 0.5, 'rgba(0,0,0,0.28)');
    }
    if (o.ff) {
      rect(2, 3.6 + bob, 8, 0.6, '#F2C94C'); rect(2, 4.8 + bob, 8, 0.3, '#ffffff');
      rect(1, -0.5 + bob, 10, 0.7, '#B71C1C'); rect(3, -1.9 + bob, 6, 1.5, '#E53935'); rect(5.3, -1.6 + bob, 1.4, 1, '#F2C94C');
    }
    if (o.dead) {
      for (const e of [3, 8]) { const q = 0.34; rect(e, 1 + bob, q, q, '#1a1a1a'); rect(e + 0.66, 1 + bob, q, q, '#1a1a1a'); rect(e + 0.33, 1.33 + bob, q, q, '#1a1a1a'); rect(e, 1.66 + bob, q, q, '#1a1a1a'); rect(e + 0.66, 1.66 + bob, q, q, '#1a1a1a'); }
    } else if (o.mask || o.robber) {
      rect(2, 0.8 + bob, 8, 1.4, '#262626');
      rect(3, 1 + bob, 1, 1, '#ffffff'); rect(8, 1 + bob, 1, 1, '#ffffff');
    } else {
      const eye = o.eyeColor || '#1a1a1a';
      if (o.blink) { rect(3, 1.6 + bob, 1, 0.35, eye); rect(8, 1.6 + bob, 1, 0.35, eye); }
      else { rect(3, 1 + bob, 1, 1, eye); rect(8, 1 + bob, 1, 1, eye); }
      if (o.blush && !o.angry) { rect(2.2, 2.1 + bob, 1.6, 0.7, '#FF4F9A'); rect(8.2, 2.1 + bob, 1.6, 0.7, '#FF4F9A'); }
      if (o.angry) {
        rect(2.5, 0.1 + bob, 0.7, 0.4, eye); rect(3.2, 0.35 + bob, 0.7, 0.4, eye);
        rect(8.8, 0.1 + bob, 0.7, 0.4, eye); rect(8.1, 0.35 + bob, 0.7, 0.4, eye);
      }
    }
  }

  function bodyColor(c) {
    let col = c.color;
    if (c.charred > 0) col = mix(col.startsWith('#') ? col : '#888888', '#2a2a2a', Math.min(1, c.charred / 1.5) * 0.85);
    if (c.frozen > 0) col = mix(col.startsWith('#') ? col : col.startsWith('rgb') ? '#9BE3FF' : '#9BE3FF', '#BFEFFF', 0.6);
    return col;
  }

  function drawClawd(g, c) {
    if (c.hiddenIn) { c.bx = null; return; }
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

    if (c.octo) drawOctoArms(g, c, p, alpha);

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
    if (pose.sway) g.rotate(pose.sway);
    if (pose.lift) g.translate(0, -pose.lift * P);
    if (pose.lie || c.sleepT > 0) { g.translate(0, -6 * P); g.rotate(-PI / 2 * c.dir); g.translate(0, 6 * P); g.translate(0, 0); }
    // robber loot sack
    if (c.kind === 'robber' && c.loot.length) {
      const n = Math.min(7, 2 + c.loot.length * 0.4);
      const sx = -c.dir * (5 + n / 2) * P - n * P / 2, sy = -4 * P - n * P;
      g.fillStyle = '#B08D57'; g.fillRect(sx, sy, n * P, n * P); g.fillRect(sx + n * P * 0.35, sy - P * 0.8, n * P * 0.3, P * 0.8);
      g.fillStyle = '#6B4F2A'; g.font = `bold ${Math.round(n * P * 0.6)}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('$', sx + n * P / 2, sy + n * P / 2); g.textBaseline = 'alphabetic';
    }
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

    const legFrame = (c.state === 'ff' && c.ffRun) ? Math.floor(S.time * 14) % 2 : (c.state === 'furn' && c.furn && c.furn.def.legs) ? Math.floor(S.time * 14) % 2 : c.state === 'walk' && c.h < 1 ? Math.floor(c.walkT * 9) % 2 : (c.state === 'held' || c.state === 'carried') ? Math.floor(S.time * 12) % 2 : -1;
    const sp = c.spose;
    const armHand = sp && sp.hand != null ? sp.hand : item && !pose.hide && !pose.worn ? (pose.armUp || 0) : (c.state === 'chute' || c.state === 'held' || c.state === 'carried' ? 1 : c.carrying ? 2 : 0);
    const armOther = sp && sp.other != null ? sp.other : pose.both ? (pose.armUp || 0) : c.state === 'chute' || c.state === 'held' || c.state === 'carried' ? 1 : c.carrying ? 2 : (c.dance > 0 ? (Math.floor(c.t * 4) % 2) : 0);
    let eyeColor = '#1a1a1a';
    if (c.powers.has('laser')) eyeColor = '#ff2d2d';
    if (c.kind === 'virus' || c.kind === 'ultravirus') eyeColor = chance(0.5) ? '#ff2d2d' : '#1a1a1a';

    const bob = (c.bob || 0) + (pose.bob || 0) + (sp && sp.bob || 0);
    const col = bodyColor(c);
    const spriteOpts = { color: col, legFrame, armUp: armOther, armUpHand: armHand, dir: c.dir, blink: c.blink > 0 || c.sleepT > 0 || !!pose.lie || !!c.nap, ff: c.kind === 'firefighter', mask: c.kind === 'rogue', robber: c.kind === 'robber', dead: c.dying > 0, angry: c.grumpyT > 0, blush: !!(c.love || c.baby), eyeColor, bob };

    if (c.kind === 'virus' || c.kind === 'ultravirus') {
      const k = Math.min(1, c.virus.age / c.virus.life);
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
        else if (tpl === 'mustache') { px = P * 0.8; left = -w * px / 2; top = -8 * P + 2.4 * P + bob * P; }
        else if (tpl === 'halo') { px = P; left = -w * px / 2; top = -8 * P - 4 * P + sin(S.time * 3) * 0.3 * P + bob * P; }
        else if (tpl === 'ears' || tpl === 'horns') { px = P; left = -w * px / 2; top = -8 * P - h * px + bob * P; }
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

    if (c.dying <= 0 && (c.hpShow > 0 || (S.selected.has(c) && c.hp < c.maxHp))) drawHp(g, c, P);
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
    if (c.hiddenIn) return;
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
      ACTOR = pr.owner || null;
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
      if (pr.trail && chance(0.6)) addP({ x: pr.x, y: pr.y, vy: 20, size: 4, color: pr.trail, life: 1.2 });
      if (pr.kind === 'boomerang') {
        pr.age += dt; const k = Math.min(1, pr.age / pr.T);
        pr.x = pr.ox + pr.dir * pr.reach * Math.sin(k * PI); pr.y = pr.oy - Math.sin(k * PI * 2) * 40;
        for (const o of S.clawds) {
          if (o === pr.owner || o.dead || pr.hitSet.has(o) || Math.abs(o.z - pr.z) > 0.1 || o.bx == null) continue;
          if (pr.x > o.bx && pr.x < o.bx + o.bw && pr.y > o.by && pr.y < o.by + o.bh) { pr.hitSet.add(o); knock(o, pr.dir, 250, rnd(8, 14), 'a boomerang'); sfx('bonk', o); }
        }
        continue;
      }
      if (pr.kind === 'roll') {
        pr.vx *= Math.pow(0.45, dt); pr.rot = (pr.rot || 0) + pr.vx * dt * 0.05;
        for (const o of S.clawds) {
          if (o === pr.owner || o.dead || pr.hitSet.has(o) || Math.abs(o.z - pr.z) > 0.07 || o.bx == null) continue;
          if (pr.x > o.bx && pr.x < o.bx + o.bw) { pr.hitSet.add(o); knock(o, Math.sign(pr.vx) || 1, pr.kp || 250, pr.dmg || 6, 'a ' + pr.item.base.name); sfx(pr.strike ? 'pins' : 'ball', o); }
        }
        if (pr.life <= 0 && pr.strike) { const n = pr.hitSet.size; text(pr.x, pr.y - 40, n >= 3 ? 'STRIKE!!' : n ? 'spare-ish' : 'gutter ball', '#1a1a1a', 15, 1.6); sfx(n >= 3 ? 'pins' : 'ball'); if (n >= 3) SFX.play('tada', 0.1); }
        continue;
      }
      if (pr.kind === 'thrown') {
        if (pr.hits && pr.life > 0) {
          for (const o of S.clawds) {
            if (o === pr.owner || o.dead || Math.abs(o.z - pr.z) > 0.12 || o.bx == null) continue;
            if (pr.x > o.bx && pr.x < o.bx + o.bw && pr.y > o.by && pr.y < o.by + o.bh) { knock(o, Math.sign(pr.vx) || 1, 300, pr.dmg || 10, 'a flying ' + pr.item.base.name); say(o, 'OW', 0.8); pr.life = 0; SFX.play('bonk'); break; }
          }
        }
        if (pr.life <= 0 && pr.target && !pr.target.dead) { knock(pr.target, Math.sign(pr.vx) || 1, pr.kp != null ? pr.kp : 300, pr.dmg != null ? pr.dmg : 8, 'a thrown ' + pr.item.base.name); if (pr.kp !== 0) SFX.play('bonk'); const q = proj(pr.target); burst(q.x, q.y - 20 * q.s, 8, ['#fff', '#ddd'], 120, 4, 200, 0.4); }
        if (pr.life <= 0 && pr.toFloor) dropItem(pr.item, clamp(uFromX(pr.x, pr.z), 0.02, 0.98), pr.z, 10, 150);
        if (pr.life <= 0 && pr.swish) text(pr.x, pr.y - 10, chance(0.6) ? 'SWISH!' : 'brick.', '#1a1a1a', 15, 1.4);
        continue;
      }
      // hits
      for (const o of S.clawds) {
        if (o === pr.owner || o.dead || Math.abs(o.z - pr.z) > 0.08) continue;
        if (o.bx == null || pr.x < o.bx || pr.x > o.bx + o.bw || pr.y < o.by || pr.y > o.by + o.bh) continue;
        pr.life = 0;
        burst(pr.x, pr.y, 10, [pr.color, '#ffffff'], 120, 4, 300, 0.5);
        if (pr.kind === 'water') { say(o, pick(['hey!', 'cold!', 'splash']), 0.8); o.state === 'idle' && (o.state = 'air', o.vh = 220); }
        else if (pr.kind === 'dart' || pr.kind === 'arrow' || pr.kind === 'pebble') { knock(o, Math.sign(pr.vx), 220, pr.kind === 'arrow' ? 10 : pr.kind === 'dart' ? 4 : 3, 'a stray ' + pr.kind); SFX.play('bonk'); }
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
      if (pr.kind === 'thrown' || pr.kind === 'boomerang' || pr.kind === 'roll') {
        g.save(); g.translate(pr.x, pr.y);
        if (pr.kind === 'roll') g.rotate(pr.spinR === 0 ? 0 : pr.rot || 0);
        else if (pr.spinR !== 0) g.rotate(S.time * (pr.kind === 'boomerang' ? 18 : 10));
        else g.scale(Math.sign(pr.vx) || 1, 1);
        const tp = I.T[pr.item.base.tpl];
        const px = pr.P * 0.5 * (pr.item.mod.scale || 1);
        I.draw(g, pr.item, (tp.grip[0] + 0.5 - tp.g[0].length / 2) * px, (tp.grip[1] + 0.5 - tp.g.length / 2) * px, px, S.time);
        g.restore(); continue;
      }
      if (pr.kind === 'firework') { g.fillStyle = '#E84A5F'; g.fillRect(pr.x - 3, pr.y - 6, 6, 12); continue; }
      if (pr.kind === 'bubble') { g.strokeStyle = '#56CCF2'; g.lineWidth = 2; g.beginPath(); g.arc(pr.x, pr.y, 9, 0, PI * 2); g.stroke(); continue; }
      g.fillStyle = pr.color;
      if (pr.kind === 'dart' || pr.kind === 'arrow') { g.fillRect(pr.x - 8, pr.y - 2, 12, 4); g.fillStyle = '#2D9CDB'; g.fillRect(pr.x + 4 * Math.sign(pr.vx), pr.y - 3, 4, 6); }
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
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    S.time += dt;
    for (const c of S.clawds) if (!c.dead) updateClawd(c, dt);
    S.clawds = S.clawds.filter(c => !c.dead);
    for (const c of S.clawds) { if (c.trail.length) { for (const t of c.trail) t.t -= dt; c.trail = c.trail.filter(t => t.t > 0); } }
    updateProjs(dt);
    ACTOR = null;
    updateFireSquad(dt);
    updateEscapees(dt);
    updateFloor(dt);
    updateFurn(dt);
    updateGames(dt);
    updateSocials(dt);
    socScan -= dt; if (socScan <= 0) { socScan = 0.6; socialScan(); }
    gameScan -= dt; if (gameScan <= 0) { gameScan = 0.7; findGames(); }
    for (const t of S.traps) t.life -= dt; if (S.traps.length && S.time % 1 < dt) S.traps = S.traps.filter(t => t.life > 0);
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
    for (const fu of S.furn) if (fu.base.kind === 'wall') drawFurn(g, fu, false);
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
    drawFurnFloor(g);
    drawFirePoles(g);
    drawTraps(g);
    for (const c of S.clawds) drawShadow(g, c);

    // depth-sorted things
    const list = [];
    for (const c of S.clawds) list.push({ z: c.z + stackLevel(c) * 1e-4, c });
    for (const pt of S.portals) list.push({ z: pt.z - 0.001, pt });
    for (const pl of S.plants) list.push({ z: pl.z - 0.0005, pl });
    for (const f of S.floor) list.push({ z: f.z + 0.0005, f });
    for (const fu of S.furn) {
      const k = fu.base.kind;
      if (k === 'floor') { list.push({ z: fu.z - 0.003, fu }); if (FURN.sprite(fu.item).front) list.push({ z: fu.z + 0.004, fu, front: true }); }
      else if (k === 'ceil') list.push({ z: fu.z, fu });
    }
    list.sort((a, b) => a.z - b.z);
    for (const e of list) {
      if (e.c) drawClawd(g, e.c);
      else if (e.pt) drawPortal(g, e.pt);
      else if (e.f) drawFloorItem(g, e.f);
      else if (e.fu) drawFurn(g, e.fu, e.front);
      else drawPlant(g, e.pl);
    }
    drawProjs(g);
    drawGameBalls(g);
    weatherTick(g, dt);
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
    if (!ffwd) requestAnimationFrame(frame);
  }
  let uiT = 0, gameScan = 1, ffwd = false, socScan = 2;

  // ---------- input ----------
  let drag = null;
  function hit(x, y) {
    let best = null, bz = -1;
    for (const c of S.clawds) {
      if (c.bx == null) continue;
      const kz = c.z + stackLevel(c) * 1e-4; if (x >= c.bx && x <= c.bx + c.bw && y >= c.by && y <= c.by + c.bh && kz > bz) { best = c; bz = kz; }
    }
    return best;
  }
  function local(ev) { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }

  cv.addEventListener('pointerdown', ev => {
    SFX.unlock();
    const { x, y } = local(ev);
    const c = hit(x, y);
    const fi = c ? null : hitFloor(x, y);
    const fu = (c || fi) ? null : hitFurn(x, y);
    if (S.mode === 'remove') { if (c) removeClawd(c); else if (fi) { S.floor.splice(S.floor.indexOf(fi), 1); poof(x, y, 0.6); SFX.play('remove'); } else if (fu) removeFurn(fu); return; }
    if (fu && S.mode === 'move') {
      cv.setPointerCapture(ev.pointerId);
      const q = furnScreen(fu);
      drag = { fu, sx: x, sy: y, lx: x, ly: y, vx: 0, vy: 0, moved: false, t: performance.now(), offX: q.x - x, offY: q.y - y };
      return;
    }
    if (fi && S.mode === 'move') {
      cv.setPointerCapture(ev.pointerId);
      fi.held = true; fi.forC = null;
      drag = { f: fi, sx: x, sy: y, lx: x, ly: y, vx: 0, vy: 0, moved: true, t: performance.now() };
      return;
    }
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
    if (!drag) { cv.style.cursor = (hit(x, y) || hitFurn(x, y)) ? (S.mode === 'remove' ? 'not-allowed' : 'grab') : (S.mode === 'spawn' ? 'copy' : 'default'); return; }
    const now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
    drag.vx = lerp(drag.vx, (x - drag.lx) / dt, 0.4); drag.vy = lerp(drag.vy, (y - drag.ly) / dt, 0.4);
    drag.lx = x; drag.ly = y; drag.t = now;
    if (drag.fu) {
      const f = drag.fu, b = f.base;
      if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 5) {
        drag.moved = true; f.held = true; cv.style.cursor = 'grabbing';
        for (const o of S.clawds) if (o.furn && o.furn.f === f) { leaveFurn(o); o.state = 'air'; o.vh = 200; o.sleepT = 0; say(o, pick(['hey!', 'I was using that!', 'whoa']), 1.2); }
      }
      if (!drag.moved) return;
      const qx = x + drag.offX, qy = y + drag.offY;
      if (b.kind === 'wall') { const px = wallPx(); f.u = clamp((qx - R.backL) / (R.backR - R.backL), 0.03, 0.97); f.yf = clamp((qy - b.H * px / 2 - R.backT) / (R.backB - R.backT), 0.06, 0.9); }
      else if (b.kind === 'ceil') { f.u = clamp(uFromX(qx, f.z), 0.03, 0.97); const q = furnScreen(f); f.cord = clamp(f.cord + (qy - q.y) / q.px, 1, 120); }
      else if (b.kind === 'rug') { f.z = clamp(zFromY(qy), 0, 1); f.u = clamp(uFromX(qx, f.z), 0.03, 0.97); }
      else {
        if (qy >= footY(f.z) - 2) { f.z = clamp(zFromY(qy), 0, 1); f.h = 0; } else f.h = Math.min(500, (footY(f.z) - qy) / depthScale(f.z));
        f.u = clamp(uFromX(qx, f.z), 0.03, 0.97); f.vh = 0; f.vu = 0;
      }
      return;
    }
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 5) {
      drag.moved = true;
      const c = drag.c;
      if (c.dying > 0) { drag = null; return; }
      c.state = 'held'; c.carriedBy = null; c.tkH = null; c.target = null; c.rot = 0; c.chuteDelay = -1; c.sleepT = 0; c.octo = null;
      if (c.kind === 'robber' && c.loot.length) spillLoot(c, 'BUSTED!');
      if (chance(0.4)) say(c, pick(['whoa!', 'hey!', 'where are we going', 'wheee', 'put me down!']), 1.2);
      cv.style.cursor = 'grabbing';
    }
    if (drag.f) {
      const f = drag.f;
      if (y >= footY(f.z) - 2) { f.z = clamp(zFromY(y), 0, 1); f.h = 0; } else f.h = Math.max(0, (footY(f.z) - y) / depthScale(f.z));
      f.u = clamp(uFromX(x, f.z), 0.01, 0.99); f.rot = 0;
      return;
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
    if (d.fu) {
      const f = d.fu; f.held = false;
      if (!d.moved) { clickFurn(f); return; }
      if (f.base.kind === 'floor') {
        const ds = depthScale(f.z);
        f.vh = f.h > 0 ? clamp(-d.vy / ds * 0.5, -1200, 900) : 0;
        f.vu = clamp(d.vx / pxPerU(f.z) * 0.35, -0.7, 0.7);
        if (f.h <= 0 && f.vh <= 0) f.vh = 0;
      }
      return;
    }
    if (d.f) {
      const f = d.f; f.held = false;
      const { x, y } = local(ev);
      const target = hit(x, y);
      if (target && target.dying <= 0) { if (target.kind === 'robber') { target.loot.push(f.item); S.floor.splice(S.floor.indexOf(f), 1); say(target, 'thanks, sucker', 1.4); } else pickUp(target, f); return; }
      const ds = depthScale(f.z);
      f.vh = clamp(-d.vy / ds * 0.6, -1500, 1500); f.vu = clamp(d.vx / pxPerU(f.z) * 0.5, -1, 1); f.spin = rnd(-8, 8);
      if (f.h <= 0 && f.vh <= 0) f.vh = 0;
      return;
    }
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
    $('#stat-robber').textContent = S.stats.robber;
    $('#stat-fallen').textContent = S.stats.fallen;
    $('#stat-couples').textContent = S.stats.couples;
    $('#stat-babies').textContent = S.stats.babies;
    $('#stat-ultra').textContent = S.stats.ultra;
    $('#stat-abducted').textContent = S.stats.abducted;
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
      S.clawds.forEach(c => removeClawd(c, true)); S.clawds = []; S.ffSquad = null; S.ffWanted = []; S.marks = []; S.splats = []; S.plants = []; S.holes = []; S.portals = []; S.cracks = []; S.wallCracks = []; S.selected.clear(); S.floor = []; S.traps = []; S.games = []; S.furn = []; S.projs = []; S.weather = null; S.socials = []; S.tag = null; S.conga = null;
      $('#clear').textContent = 'Clear room'; clearArmed = 0; SFX.play('remove'); refreshTarget();
    };
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && b.id !== 'sound') SFX.play('click', 0.03); }, true);
    const soundUI = on => { const b = $('#sound'); b.textContent = on ? '🔊' : '🔇'; b.title = on ? 'Turn sound off' : 'Turn sound on'; b.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); b.classList.toggle('muted', !on); };
    $('#sound').onclick = () => { const on = SFX.toggle(); soundUI(on); try { localStorage.setItem('clawd-sound', on ? 'on' : 'off'); } catch (e) { /* private mode */ } };
    try { if (localStorage.getItem('clawd-sound') === 'off' && SFX.enabled) SFX.toggle(); } catch (e) { /* ignore */ }
    soundUI(SFX.enabled);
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
        b.onclick = () => dropForTargets(() => it);
        frag.appendChild(b);
      }
      grid.appendChild(frag);
      $('#item-shown').textContent = `Showing ${Math.min(shown, all.length).toLocaleString()} of ${all.length.toLocaleString()}`;
      $('#more-items').style.display = all.length > shown ? '' : 'none';
    }
    $('#more-items').onclick = () => { shown += 240; renderItems(); };
    let qt;
    $('#item-search').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { query = e.target.value; shown = 120; renderItems(); }, 120); };
    $('#random-item').onclick = () => dropForTargets(() => pick(I.list), 5);
    $('#item-rain').onclick = () => { for (let i = 0; i < 25; i++) dropItem(pick(I.list), rnd(0.04, 0.96), rnd(0.03, 0.97), rnd(300, 700), 0); SFX.play('whoosh'); toast('☔ It is raining items.'); };
    $('#drop-item').onclick = () => { targets().forEach(c => { if (!c.item) return; dropItem(c.item, clamp(c.u + c.dir * 0.05, 0.01, 0.99), c.z, 30, 250); giveItem(c, null); c.gameCd = S.time + 2; }); SFX.play('remove'); };
    renderItems();

    // furniture
    $('#furn-count').textContent = FURN.list.length.toLocaleString();
    const fcats = $('#furn-cats'), fgrid = $('#furn-grid');
    let fcat = 'All', fquery = '', fshown = 120;
    for (const cName of FURN.CATS) {
      const b = document.createElement('button');
      b.className = 'chip' + (cName === 'All' ? ' active' : ''); b.textContent = cName;
      b.onclick = () => { fcat = cName; fshown = 120; fcats.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === b)); renderFurn(); };
      fcats.appendChild(b);
    }
    function renderFurn() {
      const q = fquery.trim().toLowerCase();
      const all = FURN.list.filter(it => (fcat === 'All' || it.base.cat === fcat) && (!q || it.name.toLowerCase().includes(q) || it.base.cat.toLowerCase().includes(q)));
      fgrid.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (const it of all.slice(0, fshown)) {
        const b = document.createElement('button');
        b.className = 'item'; b.title = `${it.name} (${it.base.cat})`;
        b.innerHTML = `<img alt="" src="${FURN.icon(it)}"><span>${it.name}</span>`;
        b.onclick = () => placeFurn(it);
        frag.appendChild(b);
      }
      fgrid.appendChild(frag);
      $('#furn-shown').textContent = `Showing ${Math.min(fshown, all.length).toLocaleString()} of ${all.length.toLocaleString()}`;
      $('#more-furn').style.display = all.length > fshown ? '' : 'none';
    }
    $('#more-furn').onclick = () => { fshown += 240; renderFurn(); };
    let fqt;
    $('#furn-search').oninput = e => { clearTimeout(fqt); fqt = setTimeout(() => { fquery = e.target.value; fshown = 120; renderFurn(); }, 120); };
    $('#furn-random').onclick = () => placeFurn(pick(FURN.list));
    $('#furn-furnish').onclick = () => furnishRoom();
    $('#furn-clear').onclick = () => { if (!S.furn.length) return; S.furn.slice().forEach(f => removeFurn(f, true)); SFX.play('remove'); toast('🧹 All furniture removed.'); };
    renderFurn();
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
  if (params.has('robber')) spawn(1, { kind: 'robber' });
  if (params.has('ultra')) spawn(1, { kind: 'ultravirus' });
  if (params.has('firedrill')) setTimeout(fireDrill, 600);
  if (params.has('love') || params.has('baby')) {
    const [a, b] = spawn(2, { noRoll: true });
    if (a && b) { a.u = 0.45; b.u = 0.55; a.z = b.z = 0.5; fallInLove(a, b); if (params.has('baby')) { a.loveT = b.loveT = 99; setTimeout(() => haveBaby(a, b), 2500); } }
  }
  if (params.has('furnish')) furnishRoom();
  if (params.has('n')) spawn(clamp(+params.get('n') || 0, 0, MAX_CLAWDS));
  refreshTarget();
  requestAnimationFrame(frame);

  // little debug / console API
  window.sandbox = { S, spawn, giveItem, damage, dropItem, fallInLove, haveBaby, placeFurn, furnishRoom, removeFurn, FURN, ultra: () => spawn(1, { kind: 'ultravirus' }), fireDrill, smokeReport, ffwd(sec) { ffwd = true; try { for (let t = 0; t < sec; t += 0.033) frame(last + 33); } finally { ffwd = false; last = performance.now(); } }, items: I, powers: POWERS.map(p => p[0]), byName: n => I.list.find(i => i.name.toLowerCase() === n.toLowerCase()) };
})();
