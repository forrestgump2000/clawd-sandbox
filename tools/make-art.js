// Generates the app icons and the social thumbnail as PNGs (no dependencies).
// Usage: node tools/make-art.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..');

// ---------- tiny raster ----------
function canvas(w, h, bg = [255, 255, 255, 255]) {
  const d = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) d.set(bg, i * 4);
  return { w, h, d };
}
function hex(h, a = 255) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a]; }
function px(c, x, y, col) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const i = (y * c.w + x) * 4, a = col[3] / 255;
  c.d[i] = Math.round(c.d[i] * (1 - a) + col[0] * a);
  c.d[i + 1] = Math.round(c.d[i + 1] * (1 - a) + col[1] * a);
  c.d[i + 2] = Math.round(c.d[i + 2] * (1 - a) + col[2] * a);
  c.d[i + 3] = 255;
}
function rect(c, x, y, w, h, col) {
  for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) px(c, i, j, col);
}
function poly(c, pts, col) {
  const ys = pts.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) px(c, x, y, col);
  }
}
function line(c, x1, y1, x2, y2, col, w = 2) {
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
  for (let i = 0; i <= n; i++) rect(c, x1 + (x2 - x1) * i / n - w / 2, y1 + (y2 - y1) * i / n - w / 2, w, w, col);
}
function ellipse(c, cx, cy, rx, ry, col) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) px(c, cx + x, cy + y, col);
}

// ---------- PNG ----------
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, cr]);
}
function png(c, file) {
  const raw = Buffer.alloc((c.w * 4 + 1) * c.h);
  for (let y = 0; y < c.h; y++) { raw[y * (c.w * 4 + 1)] = 0; c.d.copy(raw, y * (c.w * 4 + 1) + 1, y * c.w * 4, (y + 1) * c.w * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(c.w, 0); ihdr.writeUInt32BE(c.h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const out = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  console.log('wrote', path.relative(OUT, file), c.w + 'x' + c.h);
}

// ---------- Clawd sprite (same 12x8 grid as the game) ----------
const K = hex('#1a1a1a');
function clawd(c, fx, fy, P, color, o = {}) {
  const col = hex(color);
  const ox = fx - 6 * P, oy = fy - 8 * P;
  const r = (cc, rr, w, h, cl) => rect(c, ox + cc * P, oy + rr * P, w * P, h * P, cl);
  const lf = o.legFrame ?? -1;
  [2, 4, 7, 9].forEach((lc, i) => { const lifted = lf >= 0 && ((i % 2 === 0) === (lf === 0)); r(lc, 6, 1, lifted ? 1.4 : 2, col); });
  r(2, 0, 8, 6, col);
  r(0, 2 - (o.armL || 0), 2, 2, col);
  r(10, 2 - (o.armR || 0), 2, 2, col);
  if (o.mask) { r(2, 0.8, 8, 1.4, hex('#262626')); r(3, 1, 1, 1, hex('#ffffff')); r(8, 1, 1, 1, hex('#ffffff')); }
  else { r(3, 1, 1, 1, K); r(8, 1, 1, 1, K); }
}
function shadow(c, x, y, P, a = 22) { ellipse(c, x, y, Math.round(6 * P), Math.round(1.2 * P), [0, 0, 0, a]); }

// ---------- pixel font 5x7 ----------
const FONT = {
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};
function textW(s, P) { return s.length * 6 * P - P; }
function drawText(c, s, x, y, P, col) {
  [...s].forEach((ch, i) => {
    const g = FONT[ch]; if (!g) return;
    g.forEach((row, r) => [...row].forEach((v, k) => { if (v === '#') rect(c, x + (i * 6 + k) * P, y + r * P, P, P, col); }));
  });
}

// ---------- icon ----------
function icon(size, file, opts = {}) {
  const c = canvas(size, size, hex('#ffffff'));
  // soft floor
  rect(c, 0, Math.round(size * 0.70), size, size, hex('#f1f1f1'));
  const P = Math.max(1, Math.round(size / (opts.tight ? 13 : 16)));
  const fy = Math.round(size * 0.70 + P * 0.6);
  if (size >= 64) shadow(c, size / 2, fy, P, 18);
  clawd(c, Math.round(size / 2), fy, P, '#EF6A4C');
  png(c, file);
}

icon(512, path.join(OUT, 'icons/icon-512.png'));
icon(192, path.join(OUT, 'icons/icon-192.png'));
icon(180, path.join(OUT, 'icons/apple-touch-icon.png'));
icon(32, path.join(OUT, 'icons/favicon-32.png'), { tight: true });
// maskable: extra safe-zone padding
(() => {
  const size = 512, c = canvas(size, size, hex('#ffffff'));
  rect(c, 0, Math.round(size * 0.66), size, size, hex('#f1f1f1'));
  const P = 24, fy = Math.round(size * 0.66 + 14);
  shadow(c, size / 2, fy, P, 18);
  clawd(c, size / 2, fy, P, '#EF6A4C');
  png(c, path.join(OUT, 'icons/icon-maskable-512.png'));
})();

// ---------- thumbnail 1200x630 ----------
(() => {
  const W = 1200, H = 630, c = canvas(W, H, hex('#ffffff'));
  const bl = 190, br = 1010, bt = 40, bb = 330;
  poly(c, [[0, 0], [W, 0], [br, bt], [bl, bt]], hex('#fbfbfb'));
  poly(c, [[0, 0], [bl, bt], [bl, bb], [0, H]], hex('#f6f6f6'));
  poly(c, [[W, 0], [br, bt], [br, bb], [W, H]], hex('#f6f6f6'));
  poly(c, [[bl, bb], [br, bb], [W, H], [0, H]], hex('#efefef'));
  const L = hex('#e0e0e0');
  line(c, bl, bt, br, bt, L); line(c, bl, bb, br, bb, L); line(c, bl, bt, bl, bb, L); line(c, br, bt, br, bb, L);
  line(c, 0, 0, bl, bt, L); line(c, W, 0, br, bt, L); line(c, 0, H, bl, bb, L); line(c, W, H, br, bb, L);

  // title
  const TP = 11, title1 = 'CLAWD', title2 = 'SANDBOX';
  drawText(c, title1, (W - textW(title1, TP)) / 2 + 5, 78, TP, hex('#1a1a1a'));
  drawText(c, title2, (W - textW(title2, TP)) / 2 + 5, 78 + 9 * TP, TP, hex('#EF6A4C'));

  // the gang
  const P = 13;
  // hero
  shadow(c, 600, 560, P, 30);
  clawd(c, 600, 560, P, '#EF6A4C', { armR: 1 });
  // pencil in hero's hand
  rect(c, 600 + 5 * P, 560 - 13 * P, P * 0.9, P * 5, hex('#F5C542')); rect(c, 600 + 5 * P, 560 - 14 * P, P * 0.9, P, hex('#E9C9A0')); rect(c, 600 + 5 * P, 560 - 8 * P, P * 0.9, P, hex('#F28CA0'));
  // blue clawd left
  shadow(c, 300, 590, 11, 25);
  clawd(c, 300, 590, 11, '#2D9CDB', { legFrame: 0 });
  // green clawd right
  shadow(c, 900, 590, 11, 25);
  clawd(c, 900, 590, 11, '#6FCF97', { legFrame: 1 });
  // parachuter
  const px0 = 250, py0 = 330, pP = 8;
  rect(c, px0 - 9 * pP, py0 - 19 * pP, 18 * pP, 2 * pP, hex('#F2C94C'));
  rect(c, px0 - 7 * pP, py0 - 20 * pP, 14 * pP, pP, hex('#F2C94C'));
  rect(c, px0 - 1 * pP, py0 - 20 * pP, 2 * pP, 3 * pP, hex('#E84A5F'));
  line(c, px0 - 5 * pP, py0 - 4.5 * pP, px0 - 9 * pP, py0 - 17 * pP, hex('#555555'), 2);
  line(c, px0 + 5 * pP, py0 - 4.5 * pP, px0 + 9 * pP, py0 - 17 * pP, hex('#555555'), 2);
  clawd(c, px0, py0, pP, '#9B51E0', { armL: 1, armR: 1 });
  // jetpacker
  const jx = 960, jy = 300, jP = 8;
  rect(c, jx - 8 * jP, jy - 6 * jP, 2 * jP, 4 * jP, hex('#9aa0a6'));
  rect(c, jx - 8 * jP, jy - 2 * jP, 2 * jP, 2 * jP, hex('#F2994A'));
  rect(c, jx - 7.5 * jP, jy, jP, 2 * jP, hex('#F2C94C'));
  rect(c, jx - 7.2 * jP, jy + 2 * jP, 0.5 * jP, jP, hex('#E84A5F'));
  clawd(c, jx, jy, jP, '#FF6FB5');
  // rogue in the corner, masked
  shadow(c, 1080, 615, 7, 20);
  clawd(c, 1080, 615, 7, '#EF6A4C', { mask: true });
  // a crack next to the rogue
  const cr = hex('#333333');
  line(c, 1118, 560, 1140, 540, cr, 2); line(c, 1140, 540, 1150, 545, cr, 2); line(c, 1140, 540, 1146, 515, cr, 2); line(c, 1118, 560, 1130, 575, cr, 2);
  // portal on the back wall floor
  const tx = 460, ty = 330, T = 6;
  const portal = ['..aaaaa..', '.aabbbaa.', 'aabbcbbaa', 'abbcccbba', 'abbcccbba', 'abbcccbba', 'abbcccbba', 'aabbcbbaa', '.aabbbaa.', '..aaaaa..'];
  const pc = { a: hex('#9B51E0'), b: hex('#56CCF2'), c: hex('#ffffff') };
  portal.forEach((row, r) => [...row].forEach((ch, k) => { if (pc[ch]) rect(c, tx + (k - 4.5) * T, ty + (r - 10) * T, T, T, pc[ch]); }));
  const tx2 = 750;
  portal.forEach((row, r) => [...row].forEach((ch, k) => { if (pc[ch]) rect(c, tx2 + (k - 4.5) * T, ty + (r - 10) * T, T, T, pc[ch]); }));
  clawd(c, tx2 + 60, ty, 6, '#F2C94C', { legFrame: 0 });
  png(c, path.join(OUT, 'thumbnail.png'));
})();
