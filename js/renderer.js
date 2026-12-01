// Piyush Yadav — Style Vault · preview renderer
// One 15-second story ("How does AI learn?") drawn in 86 different visual languages.
const TAU = Math.PI * 2, VW = 1600, VH = 900, LOOP = 15;

export const FONTS = {
  hand: "'Caveat', cursive", marker: "'Permanent Marker', cursive", serif: "'Playfair Display', Georgia, serif",
  grotesk: "'Space Grotesk', Arial, sans-serif", mono: "'Space Mono', 'Courier New', monospace",
  pixel: "'Press Start 2P', monospace", display: "'Bebas Neue', Impact, sans-serif",
  black: "'Archivo Black', 'Arial Black', sans-serif", gothic: "'UnifrakturMaguntia', serif",
  type: "'Special Elite', 'Courier New', monospace", neon: "'Righteous', sans-serif", psy: "'Shrikhand', serif",
  comic: "'Bangers', Impact, sans-serif", round: "'Nunito', Arial, sans-serif", deco: "'Cinzel', serif",
  vt: "'VT323', monospace", times: "'Times New Roman', Times, serif"
};
const FW = { round: '900', grotesk: '700', serif: '700', deco: '700', mono: '700', hand: '700', times: '700' };
const FSCALE = { pixel: .52, display: 1.15, comic: 1.1, marker: 1, hand: 1.25, vt: 1.3, gothic: 1.05, psy: .95, deco: .9, black: .9 };

// ---------- utils ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const back = x => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.9, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const bump = (t, c, w) => Math.max(0, 1 - Math.abs(t - c) / w);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); }
function rgba(h, a) { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// ---------- textures ----------
let NOISE, PAPER, HALF, SCAN;
function textures() {
  if (NOISE) return;
  NOISE = document.createElement('canvas'); NOISE.width = NOISE.height = 256;
  let c = NOISE.getContext('2d'), id = c.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = Math.random() * 255; id.data.set([v, v, v, 255], i * 4); }
  c.putImageData(id, 0, 0);
  PAPER = document.createElement('canvas'); PAPER.width = 800; PAPER.height = 450;
  c = PAPER.getContext('2d');
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 800, y = Math.random() * 450, a = Math.random() * TAU, l = 4 + Math.random() * 16;
    c.strokeStyle = Math.random() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.08)'; c.lineWidth = .6;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .5 + 2, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 800, y = Math.random() * 450, r = 20 + Math.random() * 90, g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(120,90,40,.05)'); g.addColorStop(1, 'rgba(120,90,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  HALF = document.createElement('canvas'); HALF.width = HALF.height = 14;
  c = HALF.getContext('2d'); c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.arc(7, 7, 2.6, 0, TAU); c.fill();
  SCAN = document.createElement('canvas'); SCAN.width = 4; SCAN.height = 5;
  c = SCAN.getContext('2d'); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, 4, 2);
}

// ---------- scene ----------
const L0 = [[560, 320], [560, 440], [560, 560], [560, 680]];
const L1 = [[800, 260], [800, 380], [800, 500], [800, 620], [800, 740]];
const L2 = [[1040, 400], [1040, 600]];
const MARK = [1310, 500];
const EDGES = [];
L0.forEach((a, i) => L1.forEach((b, j) => EDGES.push({ a, b, l: 0, i, j })));
L1.forEach((a, i) => L2.forEach((b, j) => EDGES.push({ a, b, l: 1, i, j })));
EDGES.forEach((e, k) => { e.k = k; e.w0 = .12 + .88 * hash(k + 1); e.w1 = .12 + .88 * hash(k + 71); e.d = k < 20 ? 3.1 + k * .06 : 4.5 + (k - 20) * .08; });
const ITEMS = Array.from({ length: 18 }, (_, i) => ({ i, x: 170 + (i % 3) * 95, y: 262 + Math.floor(i / 3) * 88, s: ['square', 'circle', 'tri'][i % 3], t0: .15 + i * .07 }));
const FEED = [1, 7, 10, 16];
const TITLES = [[0, 1.7, 'How does AI learn?'], [1.7, 3, '1 · Feed it data'], [3, 6, '2 · Find the patterns'], [6, 9, '3 · Make a guess'], [9, 12, '4 · Learn from mistakes'], [12, 15.01, '5 · Repeat — it learns!']];
export const NARRATION = [
  [0.15, 'How does A.I. learn? It starts with data.'],
  [3.0, 'It connects the dots, hunting for patterns.'],
  [6.0, 'Then it makes a guess, and gets it wrong.'],
  [9.0, 'Each mistake nudges its connections a little.'],
  [12.0, 'Repeat that millions of times, and it learns.']
];
export const DURATION = LOOP;

function font(R, size) { const k = R.T.font || 'grotesk'; return `${FW[k] || '400'} ${Math.round(size * (FSCALE[k] || 1))}px ${FONTS[k]}`; }
const isHand = T => ['wobble', 'chalk', 'crayon'].includes(T.line);
const glowy = T => ['neon', 'trail'].includes(T.line) || ['glow', 'neon', 'thermal', 'led'].includes(T.fill);

// ---------- polylines ----------
function plen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
function truncate(p, pr) {
  if (pr >= 1) return p; const tgt = plen(p) * pr; let acc = 0; const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc + d >= tgt) { const f = (tgt - acc) / (d || 1); out.push([lerp(p[i - 1][0], p[i][0], f), lerp(p[i - 1][1], p[i][1], f)]); return out; }
    acc += d; out.push(p[i]);
  }
  return out;
}
function subdivide(p, step) {
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([lerp(x0, x1, k / n), lerp(y0, y1, k / n)]);
  }
  return out;
}
function jitter(p, amp, seed) {
  const s = subdivide(p, 26);
  return s.map((q, i) => {
    if (i === 0 || i === s.length - 1) return [q[0] + (hash(seed + i) - .5) * amp, q[1] + (hash(seed + i + 9) - .5) * amp];
    const a = s[i - 1], b = s[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, o = (hash(seed * 1.37 + i * 3.1) - .5) * 2 * amp;
    return [q[0] - dy / L * o, q[1] + dx / L * o];
  });
}
function strokePts(ctx, p) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.stroke(); }
function elbow(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (Math.abs(dy) < 1 || Math.abs(dy) >= dx) return [a, b];
  const m = (dx - Math.abs(dy)) / 2; return [a, [a[0] + m, a[1]], [b[0] - m, b[1]], b];
}

function line(R, pts, o) {
  const { ctx, T, k } = R; const pr = o.p == null ? 1 : o.p; if (pr <= 0.001) return;
  const p = truncate(pts, pr), seed = (o.seed || 0) * 7 + R.boil * 17, w = o.w || 3;
  ctx.save(); ctx.globalAlpha *= (o.a == null ? 1 : o.a); ctx.strokeStyle = o.c; ctx.fillStyle = o.c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (T.line) {
    case 'wobble': ctx.lineWidth = w; strokePts(ctx, jitter(p, 2.4, seed)); ctx.lineWidth = w * .55; ctx.globalAlpha *= .8; strokePts(ctx, jitter(p, 3.2, seed + 101)); break;
    case 'chalk': for (let i = 0; i < 3; i++) { ctx.lineWidth = w * .55; ctx.globalAlpha = (o.a ?? 1) * (.55 + .15 * i); ctx.setLineDash([18 + hash(seed + i) * 40, 2 + hash(seed + i + 3) * 5]); strokePts(ctx, jitter(p, 2.6, seed + i * 31)); } break;
    case 'crayon': for (let i = 0; i < 4; i++) { ctx.lineWidth = w * .5; ctx.globalAlpha = (o.a ?? 1) * .55; strokePts(ctx, jitter(p, 3.4, seed + i * 47)); } break;
    case 'brush': ctx.lineWidth = w * 1.9; ctx.globalAlpha *= .3; strokePts(ctx, jitter(p, 1.4, seed)); ctx.globalAlpha = (o.a ?? 1) * .85; ctx.lineWidth = w * 1.1; strokePts(ctx, jitter(p, 1, seed + 5)); break;
    case 'dashed': ctx.lineWidth = w; ctx.setLineDash([16, 11]); strokePts(ctx, p); break;
    case 'stitch': ctx.lineWidth = w * 1.15; ctx.setLineDash([12, 9]); strokePts(ctx, p); break;
    case 'dotted': subdivide(p, 15).forEach(q => { ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.6, w * .55), 0, TAU); ctx.fill(); }); break;
    case 'chars': ctx.font = `700 20px ${FONTS.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; subdivide(p, 20).forEach((q, i) => ctx.fillText(i % 4 === 0 ? '+' : '·', q[0], q[1])); break;
    case 'pixel': { const G = 10; subdivide(p, 5).forEach(q => ctx.fillRect(Math.round(q[0] / G) * G - G / 2, Math.round(q[1] / G) * G - G / 2, G, G)); break; }
    case 'neon': ctx.shadowColor = o.c; ctx.shadowBlur = 16 * k; ctx.lineWidth = w * 1.1; strokePts(ctx, p); ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha *= .7; ctx.lineWidth = Math.max(1, w * .32); strokePts(ctx, p); break;
    case 'trail': ctx.lineWidth = w * 4; ctx.globalAlpha *= .14; strokePts(ctx, p); ctx.globalAlpha = (o.a ?? 1); ctx.shadowColor = o.c; ctx.shadowBlur = 18 * k; ctx.lineWidth = w; strokePts(ctx, p); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = w * .3; strokePts(ctx, p); break;
    case 'lead': ctx.strokeStyle = '#17110c'; ctx.lineWidth = w * 2.4; strokePts(ctx, p); ctx.strokeStyle = o.c; ctx.lineWidth = Math.max(1, w * .45); strokePts(ctx, p); break;
    case 'metro': ctx.lineWidth = w * 2.1; strokePts(ctx, p); break;
    default: ctx.lineWidth = w; strokePts(ctx, p);
  }
  ctx.restore();
}

// ---------- shapes & fills ----------
function shapePath(ctx, shape, x, y, r, seed = 0) {
  ctx.beginPath();
  switch (shape) {
    case 'square': ctx.roundRect ? ctx.roundRect(x - r * .88, y - r * .88, r * 1.76, r * 1.76, r * .16) : ctx.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76); break;
    case 'diamond': ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r * 1.15, y); ctx.lineTo(x, y + r * 1.15); ctx.lineTo(x - r * 1.15, y); ctx.closePath(); break;
    case 'hex': for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05); } ctx.closePath(); break;
    case 'tri': ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r * 1.1, y + r * .8); ctx.lineTo(x - r * 1.1, y + r * .8); ctx.closePath(); break;
    case 'blob': for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, q = r * (1 + .09 * Math.sin(3 * a + seed) + .06 * Math.sin(5 * a + seed * 2.3)); ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); break;
    default: ctx.arc(x, y, r, 0, TAU);
  }
}
function sketchOutline(R, shape, x, y, r, seed, col, w) {
  const { ctx } = R; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  if (shape === 'circle' || shape === 'blob') {
    for (let p = 0; p < 2; p++) {
      const s0 = hash(seed + p + R.boil) * TAU; ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const a = s0 + i / 28 * TAU, q = r * (1 + (hash(seed * 3 + i + R.boil * 7 + p) - .5) * .08); ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
      ctx.globalAlpha = p ? .6 : 1; ctx.lineWidth = p ? w * .6 : w; ctx.stroke();
    }
  } else { shapePath(ctx, shape, x + (hash(seed + R.boil) - .5) * 2, y + (hash(seed + R.boil + 4) - .5) * 2, r, seed); ctx.stroke(); }
  ctx.restore();
}

function fillNode(R, shape, x, y, r, col, seed) {
  const { ctx, P, T, k } = R; const f = T.fill || 'flat'; const ink = P.ink;
  ctx.save();
  const outline = (c = ink, w = 3.5) => { if (isHand(T)) sketchOutline(R, shape, x, y, r, seed, c, w); else { shapePath(ctx, shape, x, y, r, seed); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); } };
  switch (f) {
    case 'outline':
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = P.bg; ctx.fill(); ctx.restore(); ctx.save(); outline(col, 5); break;
    case 'hatch':
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = rgba(P.bg, .9); ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let d = -2 * r; d < 2 * r; d += 9) { const j = (hash(seed + d + R.boil) - .5) * 3; ctx.beginPath(); ctx.moveTo(x + d - r + j, y + r); ctx.lineTo(x + d + r + j, y - r); ctx.stroke(); }
      ctx.restore(); outline(ink, 3.2); break;
    case 'halftone':
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = mix(col, '#ffffff', .72); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = col;
      for (let gx = x - r - 10; gx < x + r + 10; gx += 10) for (let gy = y - r - 10; gy < y + r + 10; gy += 10) { const d = Math.hypot(gx - (x - r * .5), gy - (y - r * .6)) / (2 * r); ctx.beginPath(); ctx.arc(gx, gy, 1 + 4.4 * clamp(d * 1.2), 0, TAU); ctx.fill(); }
      ctx.restore(); shapePath(ctx, shape, x, y, r, seed); ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.stroke(); break;
    case 'watercolor':
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = .26; shapePath(ctx, 'blob', x + (hash(seed + i) - .5) * 6, y + (hash(seed + i + 3) - .5) * 6, r * (1.12 - i * .09), seed + i * 2.1); ctx.fillStyle = col; ctx.fill(); }
      ctx.globalAlpha = .5; shapePath(ctx, 'blob', x, y, r * 1.12, seed); ctx.strokeStyle = mix(col, '#000000', .25); ctx.lineWidth = 2; ctx.stroke(); break;
    case 'impasto':
      shapePath(ctx, 'blob', x, y, r, seed); ctx.fillStyle = col; ctx.fill(); ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const a = hash(seed * 31 + i) * TAU, d = r * .78 * Math.sqrt(hash(i + seed * 7)), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, ang = a + 1.2 + hash(i) * .8;
        ctx.strokeStyle = mix(col, i % 2 ? '#ffffff' : '#000000', .12 + .25 * hash(i + seed)); ctx.lineWidth = 7 + hash(i * 3) * 4;
        ctx.beginPath(); ctx.moveTo(px - Math.cos(ang) * 9, py - Math.sin(ang) * 9); ctx.lineTo(px + Math.cos(ang) * 9, py + Math.sin(ang) * 9); ctx.stroke();
      } break;
    case 'riso': {
      const c2 = col === P.a[1] ? P.a[0] : P.a[1]; ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .9;
      shapePath(ctx, shape, x - 4, y - 3, r, seed); ctx.fillStyle = col; ctx.fill(); shapePath(ctx, shape, x + 4, y + 3, r * .92, seed); ctx.fillStyle = c2; ctx.fill(); break;
    }
    case 'emboss':
      shapePath(ctx, shape, x + 2, y + 3, r, seed); ctx.fillStyle = mix(P.bg, '#000000', .18); ctx.fill();
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill();
      shapePath(ctx, shape, x - 1.5, y - 1.5, r * .96, seed); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke(); break;
    case 'paper':
      ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowOffsetX = 5 * k; ctx.shadowOffsetY = 8 * k; ctx.shadowBlur = 9 * k;
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill(); break;
    case 'fold': {
      const s = r * 1.18; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x - s, y); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(col, '#000000', .22); ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix(col, '#ffffff', .25); ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x - s * .5, y - s * .1); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke(); break;
    }
    case 'clay':
      ctx.shadowColor = 'rgba(60,30,10,.28)'; ctx.shadowOffsetY = 9 * k; ctx.shadowBlur = 14 * k;
      shapePath(ctx, shape === 'circle' ? 'blob' : shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x - r * .3, y - r * .38, r * .34, r * .2, -.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r * .82, .3, 2.6); ctx.stroke(); break;
    case 'felt':
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill(); ctx.save(); ctx.clip();
      for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${.08 + hash(i + seed) * .1})`; ctx.fillRect(x - r + hash(i * 3 + seed) * 2 * r, y - r + hash(i * 5 + seed) * 2 * r, 2, 2); }
      ctx.restore(); shapePath(ctx, shape, x, y, r - 8, seed); ctx.setLineDash([7, 6]); ctx.lineCap = 'round'; ctx.strokeStyle = mix(col, '#ffffff', .55); ctx.lineWidth = 3; ctx.stroke(); break;
    case 'sphere': {
      ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.ellipse(x + r * .1, y + r * 1.12, r * .85, r * .18, 0, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(x - r * .38, y - r * .4, r * .05, x, y, r * 1.05);
      g.addColorStop(0, mix(col, '#ffffff', .75)); g.addColorStop(.35, col); g.addColorStop(1, mix(col, '#000000', .55));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(x - r * .35, y - r * .45, r * .17, r * .1, -.6, 0, TAU); ctx.fill(); break;
    }
    case 'glass': {
      ctx.shadowColor = rgba(col, .6); ctx.shadowBlur = 24 * k;
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = rgba(col, .28); ctx.fill(); ctx.shadowBlur = 0;
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,.04)');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.stroke(); break;
    }
    case 'cube': {
      const c = .866 * r; ctx.lineJoin = 'round';
      const face = (pts, fc) => { ctx.beginPath(); pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1])); ctx.closePath(); ctx.fillStyle = fc; ctx.fill(); ctx.strokeStyle = rgba('#000000', .12); ctx.lineWidth = 1; ctx.stroke(); };
      ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.beginPath(); ctx.ellipse(x + 6, y + r * 1.05, c * 1.1, r * .35, 0, 0, TAU); ctx.fill();
      face([[x, y - r], [x + c, y - r * .5], [x, y], [x - c, y - r * .5]], mix(col, '#ffffff', .35));
      face([[x - c, y - r * .5], [x, y], [x, y + r], [x - c, y + r * .5]], col);
      face([[x, y], [x + c, y - r * .5], [x + c, y + r * .5], [x, y + r]], mix(col, '#000000', .25)); break;
    }
    case 'brick': {
      rr(ctx, x - r, y - r * .8, r * 2, r * 1.6, 6); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = mix(col, '#000000', .22); ctx.fillRect(x - r + 2, y + r * .55, r * 2 - 4, r * .25);
      [[-.45, -.25], [.45, -.25], [-.45, .25], [.45, .25]].forEach(([u, v]) => { ctx.beginPath(); ctx.arc(x + u * r, y + v * r - 2, r * .2, 0, TAU); ctx.fillStyle = mix(col, '#ffffff', .25); ctx.fill(); ctx.strokeStyle = mix(col, '#000000', .25); ctx.lineWidth = 2; ctx.stroke(); }); break;
    }
    case 'glow':
      ctx.shadowColor = col; ctx.shadowBlur = 32 * k; shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill();
      ctx.shadowBlur = 0; shapePath(ctx, shape, x, y, r * .45, seed); ctx.fillStyle = mix(col, '#ffffff', .65); ctx.fill(); break;
    case 'neon':
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = rgba(col, .12); ctx.fill(); ctx.shadowColor = col; ctx.shadowBlur = 20 * k;
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke(); break;
    case 'thermal': {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
      g.addColorStop(0, '#fffbe0'); g.addColorStop(.22, '#ffd166'); g.addColorStop(.48, '#ff6d00'); g.addColorStop(.75, 'rgba(201,24,74,.8)'); g.addColorStop(1, 'rgba(60,0,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, TAU); ctx.fill(); break;
    }
    case 'glyph': {
      const ch = 'AILEARNXYZ01?#'[Math.floor(hash(seed) * 14)];
      ctx.fillStyle = col; ctx.font = font(R, r * 2.1); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y + r * .08); break;
    }
    case 'led':
      for (let gx = -r; gx <= r; gx += 10) for (let gy = -r; gy <= r; gy += 10) {
        const d = Math.hypot(gx, gy); if (d > r + 4) continue;
        ctx.beginPath(); ctx.arc(x + gx, y + gy, 3.6, 0, TAU); ctx.fillStyle = d < r - 2 ? col : rgba(col, .2); ctx.fill();
      } break;
    case 'facet': {
      const pts = Array.from({ length: 6 }, (_, i) => { const a = i * TAU / 6 + Math.PI / 6; return [x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08]; });
      for (let i = 0; i < 6; i++) {
        const a = (i + .5) * TAU / 6 + Math.PI / 6, l = Math.cos(a + 2.2);
        ctx.beginPath(); ctx.moveTo(x + (hash(seed) - .5) * 8, y + (hash(seed + 1) - .5) * 8); ctx.lineTo(...pts[i]); ctx.lineTo(...pts[(i + 1) % 6]); ctx.closePath();
        ctx.fillStyle = l > 0 ? mix(col, '#ffffff', l * .4) : mix(col, '#000000', -l * .35); ctx.fill();
      } break;
    }
    case 'pixel': {
      const G = 10;
      for (let gx = Math.round((x - r) / G) * G; gx <= x + r; gx += G) for (let gy = Math.round((y - r) / G) * G; gy <= y + r; gy += G) {
        const d = Math.hypot(gx - x, gy - y); if (d > r) continue;
        ctx.fillStyle = d > r - G * 1.2 ? mix(col, '#000000', .35) : (gx < x - r * .2 && gy < y - r * .2 && d < r * .55 ? mix(col, '#ffffff', .4) : col);
        ctx.fillRect(gx - G / 2, gy - G / 2, G, G);
      } break;
    }
    case 'bevel': {
      const s = r * .9; ctx.fillStyle = col; ctx.fillRect(x - s, y - s, s * 2, s * 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - s, y - s, s * 2, 4); ctx.fillRect(x - s, y - s, 4, s * 2);
      ctx.fillStyle = '#000000'; ctx.fillRect(x - s, y + s - 4, s * 2, 4); ctx.fillRect(x + s - 4, y - s, 4, s * 2); break;
    }
    case 'stained': {
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = rgba(col, .9); ctx.fill();
      const g = ctx.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,230,.55)'); g.addColorStop(1, 'rgba(255,255,230,0)'); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#17110c'; ctx.lineWidth = 8; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.lineWidth = 4; ctx.stroke(); break;
    }
    case 'gradient': {
      const g = ctx.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, mix(col, '#ffffff', .3)); g.addColorStop(1, mix(col, '#000000', .35));
      ctx.shadowColor = rgba(col, .55); ctx.shadowBlur = 26 * k; shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(x, y - r * .45, r * .6, r * .22, 0, 0, TAU); ctx.fill(); break;
    }
    case 'station':
      ctx.beginPath(); ctx.arc(x, y, r * .8, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 9; ctx.stroke(); break;
    case 'pad':
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = mix(col, '#000000', .3); ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * .34, 0, TAU); ctx.fillStyle = P.bg2 || P.bg; ctx.fill(); break;
    default: // flat
      shapePath(ctx, shape, x, y, r, seed); ctx.fillStyle = col; ctx.fill();
      if (T.outline) { ctx.restore(); ctx.save(); outline(ink, 4); }
  }
  ctx.restore();
  if (T.faces && r > 18) face(R, x, y, r);
}
function face(R, x, y, r) {
  const { ctx, P } = R; ctx.save(); ctx.fillStyle = P.ink;
  [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(x + s * r * .3, y - r * .06, r * .09, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,120,150,.45)'; ctx.beginPath(); ctx.ellipse(x + s * r * .5, y + r * .18, r * .13, r * .08, 0, 0, TAU); ctx.fill(); ctx.fillStyle = P.ink; });
  ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(2, r * .07); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y + r * .08, r * .16, .2, Math.PI - .2); ctx.stroke(); ctx.restore();
}

function pulse(R, x, y, c, s = 1) {
  const { ctx, T, P, k } = R; const r = 9 * s; ctx.save();
  if (T.line === 'pixel' || T.fill === 'pixel') { ctx.fillStyle = c; ctx.fillRect(Math.round(x / 10) * 10 - 7, Math.round(y / 10) * 10 - 7, 14, 14); }
  else if (glowy(T)) { ctx.shadowColor = c; ctx.shadowBlur = 20 * k; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * .42, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); if (isHand(T) || T.fill === 'halftone') { ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.stroke(); } }
  ctx.restore();
}

// ---------- backgrounds ----------
function stars(R, n, seedOff = 0) {
  const { ctx, t } = R;
  for (let i = 0; i < n; i++) { const tw = .35 + .65 * Math.abs(Math.sin(t * (1 + hash(i + 5)) + i)); ctx.fillStyle = `rgba(255,255,255,${tw * (.3 + hash(i + seedOff) * .7)})`; const s = hash(i * 3 + seedOff) < .9 ? 1.6 : 3; ctx.fillRect(hash(i + seedOff) * VW, hash(i * 7 + seedOff) * VH, s, s); }
}
function background(R) {
  const { ctx, P, T, t } = R; const bg2 = P.bg2 || P.bg;
  const lin = () => { const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, P.bg); g.addColorStop(1, bg2); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); };
  const paper = (a = .55) => { ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(PAPER, 0, 0, VW, VH); ctx.restore(); };
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, VW, VH);
  switch (T.bg) {
    case 'grad': lin(); break;
    case 'radial': { const g = ctx.createRadialGradient(800, 460, 50, 800, 460, 950); g.addColorStop(0, bg2); g.addColorStop(1, P.bg); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); break; }
    case 'whiteboard': {
      for (let i = 0; i < 7; i++) { ctx.fillStyle = rgba(P.ink, .025); ctx.beginPath(); ctx.ellipse(hash(i) * VW, hash(i + 4) * VH, 120 + hash(i + 8) * 200, 40 + hash(i + 2) * 60, hash(i) * 3, 0, TAU); ctx.fill(); }
      const g = ctx.createLinearGradient(0, 0, VW, VH); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.45, 'rgba(255,255,255,.65)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = '#c9ccd1'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, VW - 14, VH - 14); break;
    }
    case 'paper': paper(); break;
    case 'chalk': lin(); for (let i = 0; i < 12; i++) { ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.beginPath(); ctx.ellipse(hash(i + 1) * VW, hash(i + 9) * VH, 150 + hash(i) * 260, 50 + hash(i + 3) * 80, hash(i + 6) * 3, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 24; ctx.strokeRect(0, 0, VW, VH); break;
    case 'lined': ctx.strokeStyle = 'rgba(110,150,210,.45)'; ctx.lineWidth = 1.5; for (let y = 160; y < VH; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); } ctx.strokeStyle = 'rgba(230,90,90,.7)'; ctx.beginPath(); ctx.moveTo(110, 0); ctx.lineTo(110, VH); ctx.stroke(); paper(.35); break;
    case 'blueprint': lin(); ctx.lineWidth = 1; for (let x = 0; x <= VW; x += 40) { ctx.strokeStyle = x % 200 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.17)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 0; y <= VH; y += 40) { ctx.strokeStyle = y % 200 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.17)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); } break;
    case 'grid': ctx.strokeStyle = rgba(P.ink, .08); ctx.lineWidth = 1; for (let x = 0; x <= VW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 0; y <= VH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); } break;
    case 'pcb': lin(); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; for (let x = 0; x <= VW; x += 40) for (let y = 0; y <= VH; y += 40) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); } break;
    case 'dots': for (let x = 15; x < VW; x += 30) for (let y = 15; y < VH; y += 30) { ctx.fillStyle = rgba(P.ink, .1); ctx.fillRect(x - 1.5, y - 1.5, 3, 3); } break;
    case 'tiles': for (let x = 0; x < VW; x += 60) for (let y = 0; y < VH; y += 60) { if (((x + y) / 60) % 2) { ctx.fillStyle = mix(P.bg, '#ffffff', .25); ctx.fillRect(x, y, 60, 60); } } stars(R, 40, 3); break;
    case 'stars': lin(); stars(R, 170); break;
    case 'cosmic': lin(); for (let i = 0; i < 7; i++) { const x = hash(i + 2) * VW + Math.sin(t * .2 + i) * 40, y = hash(i + 6) * VH, r = 220 + hash(i) * 260, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(P.a[i % 3], .22)); g.addColorStop(1, rgba(P.a[i % 3], 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } stars(R, 200, 11); break;
    case 'deep': lin(); for (let i = 0; i < 70; i++) { const y = (hash(i * 3) * VH - t * 14 * (.4 + hash(i))) % VH; ctx.fillStyle = rgba(P.a[i % 3], .25 + .3 * hash(i + 1)); ctx.beginPath(); ctx.arc(hash(i) * VW + Math.sin(t + i) * 8, y < 0 ? y + VH : y, 1 + hash(i + 9) * 2.5, 0, TAU); ctx.fill(); } break;
    case 'stage': { const g = ctx.createRadialGradient(800, 480, 40, 800, 480, 720); g.addColorStop(0, bg2); g.addColorStop(1, rgba(P.bg, 1)); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); break; }
    case 'parchment': paper(.75); { const g = ctx.createRadialGradient(800, 450, 300, 800, 450, 950); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(bg2, .9)); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); } break;
    case 'synth': {
      const g = ctx.createLinearGradient(0, 0, 0, 600); g.addColorStop(0, P.bg); g.addColorStop(1, bg2); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 600); stars(R, 80, 4);
      ctx.save(); ctx.beginPath(); ctx.arc(800, 600, 250, Math.PI, TAU); ctx.closePath(); ctx.clip();
      const sg = ctx.createLinearGradient(0, 350, 0, 600); sg.addColorStop(0, P.a[2]); sg.addColorStop(1, P.a[1]); ctx.fillStyle = sg; ctx.fillRect(500, 340, 600, 270);
      ctx.fillStyle = bg2; for (let i = 0; i < 7; i++) { const y = 470 + i * 19, h = 2 + i * 1.6; ctx.fillRect(500, y, 600, h); } ctx.restore();
      ctx.fillStyle = '#0a0014'; ctx.fillRect(0, 600, VW, 300); ctx.strokeStyle = P.a[1]; ctx.shadowColor = P.a[1]; ctx.shadowBlur = 10 * R.k; ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const f = ((i + (t * .6) % 1) / 14), y = 600 + Math.pow(f, 2.2) * 300; ctx.globalAlpha = f; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
      ctx.globalAlpha = 1; for (let i = -16; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(800 + i * 16, 600); ctx.lineTo(800 + i * 170, 900); ctx.stroke(); }
      ctx.shadowBlur = 0; break;
    }
    case 'brick': for (let r = 0; r < 20; r++) for (let c = -1; c < 15; c++) { const x = c * 120 + (r % 2) * 60, y = r * 48; ctx.fillStyle = mix(P.bg, P.bg2 || '#000000', hash(r * 31 + c) * .9); ctx.fillRect(x + 3, y + 3, 114, 42); } break;
    case 'bokeh': lin(); for (let i = 0; i < 18; i++) { const x = (hash(i) * VW + t * 18 * (hash(i + 3) - .5) * 2 + VW) % VW, y = hash(i + 7) * VH + Math.sin(t * .4 + i) * 20, r = 40 + hash(i + 1) * 120, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(P.a[i % 3], .38)); g.addColorStop(.7, rgba(P.a[i % 3], .16)); g.addColorStop(1, rgba(P.a[i % 3], 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } break;
    case 'truchet': { ctx.strokeStyle = rgba(P.a[1], .35); ctx.lineWidth = 12; for (let x = 0; x < VW; x += 100) for (let y = 0; y < VH; y += 100) { const o = (hash(x * 7 + y * 13) > .5) ^ (Math.floor(t * 1.2 - (x + y) / 500) % 2 === 0); ctx.beginPath(); if (o) { ctx.arc(x, y, 50, 0, Math.PI / 2); ctx.moveTo(x + 100, y + 50); ctx.arc(x + 100, y + 100, 50, -Math.PI / 2, -Math.PI, true); } else { ctx.arc(x + 100, y, 50, Math.PI / 2, Math.PI); ctx.moveTo(x + 50, y + 100); ctx.arc(x, y + 100, 50, -Math.PI / 2, 0); } ctx.stroke(); } break; }
    case 'psy': {
      const cols = [P.a[0], P.a[1], P.a[2], P.bg, '#e84a5f'];
      for (let k2 = 22; k2 >= 0; k2--) { const r = ((k2 * 70 + t * 45) % 1540); ctx.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, q = r * (1 + .06 * Math.sin(6 * a + t + k2)); ctx[i ? 'lineTo' : 'moveTo'](800 + Math.cos(a) * q, 500 + Math.sin(a) * q * .8); } ctx.closePath(); ctx.fillStyle = cols[(k2 + Math.floor(t * 45 / 70)) % 5]; ctx.globalAlpha = .55; ctx.fill(); }
      ctx.globalAlpha = 1; break;
    }
    case 'terminal': break;
  }
}

// ---------- pre / post effects ----------
const PRE = {
  dims(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = rgba(P.ink, .55); ctx.fillStyle = rgba(P.ink, .7); ctx.lineWidth = 1.5; ctx.font = `400 18px ${FONTS.mono}`; ctx.textAlign = 'center';
    const arrow = (x1, y1, x2, y2, label) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); const a = Math.atan2(y2 - y1, x2 - x1); [[x1, y1, a], [x2, y2, a + Math.PI]].forEach(([x, y, b]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b + .35) * 14, y + Math.sin(b + .35) * 14); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b - .35) * 14, y + Math.sin(b - .35) * 14); ctx.stroke(); }); ctx.fillText(label, (x1 + x2) / 2 + (y1 === y2 ? 0 : -26), (y1 + y2) / 2 + (y1 === y2 ? -10 : 5)); };
    arrow(560, 810, 1040, 810, '480'); arrow(480, 260, 480, 740, '480');
    ctx.strokeRect(1290, 770, 270, 100); ctx.beginPath(); ctx.moveTo(1290, 805); ctx.lineTo(1560, 805); ctx.stroke(); ctx.textAlign = 'left'; ctx.fillText('DWG · NEURAL-NET-01', 1302, 795); ctx.fillText('SCALE 1:1   REV B', 1302, 832); ctx.fillText('P. YADAV', 1302, 858); ctx.restore(); },
  dabs(R) { const { ctx, P, t } = R; ctx.save(); ctx.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = hash(i) * VW, y = hash(i + 500) * VH, a = hash(i + 900) * 3; ctx.strokeStyle = rgba(P.a[i % 3], .16 + .1 * Math.sin(t * 2 + i)); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); ctx.stroke(); } ctx.restore(); },
  collage(R) { const { ctx, P, k } = R; ctx.save(); const pcs = [[125, 215, 345, 530, -2, mix(P.bg, '#ffffff', .6)], [480, 205, 650, 580, 1.2, mix(P.a[2], '#ffffff', .62)], [1180, 385, 260, 240, -3, mix(P.a[0], '#ffffff', .6)]];
    pcs.forEach(([x, y, w, h, rot, c], n) => { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot * Math.PI / 180); ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 10 * k; ctx.shadowOffsetY = 4 * k; ctx.beginPath(); const pts = []; const per = (u) => { const L = 2 * (w + h); let d = u * L; if (d < w) return [d - w / 2, -h / 2]; d -= w; if (d < h) return [w / 2, d - h / 2]; d -= h; if (d < w) return [w / 2 - d, h / 2]; d -= w; return [-w / 2, h / 2 - d]; }; for (let i = 0; i < 120; i++) { const q = per(i / 120); pts.push([q[0] + (hash(i + n * 200) - .5) * 7, q[1] + (hash(i * 3 + n * 200) - .5) * 7]); } pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1])); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(240,225,170,.65)'; ctx.fillRect(-w / 2 - 20, -h / 2 - 12, 90, 26); ctx.restore(); }); ctx.restore(); },
  squiggles(R) { const { ctx, P, t } = R; ctx.save(); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const spots = [[150, 170], [1460, 200], [1480, 760], [380, 820], [1130, 830], [80, 520], [1540, 470], [690, 150], [960, 860]];
    spots.forEach(([x, y], i) => { y += Math.sin(t * 1.5 + i) * 8; const c = P.a[i % 3]; ctx.strokeStyle = c; ctx.fillStyle = c; const kind = i % 4; ctx.beginPath();
      if (kind === 0) { for (let j = 0; j < 6; j++) ctx.lineTo(x + j * 16, y + (j % 2 ? 14 : -14)); ctx.stroke(); }
      else if (kind === 1) { ctx.arc(x, y, 16, 0, TAU); ctx.fill(); }
      else if (kind === 2) { ctx.moveTo(x, y - 18); ctx.lineTo(x + 18, y + 14); ctx.lineTo(x - 18, y + 14); ctx.closePath(); ctx.stroke(); }
      else { ctx.moveTo(x - 16, y); ctx.lineTo(x + 16, y); ctx.moveTo(x, y - 16); ctx.lineTo(x, y + 16); ctx.stroke(); } }); ctx.restore(); },
  annot(R) { const { ctx, P, t } = R; ctx.save(); ctx.fillStyle = rgba(P.ink, .75); ctx.strokeStyle = rgba(P.ink, .6); ctx.lineWidth = 1.5; ctx.font = `italic 400 24px ${FONTS.serif}`; ctx.textAlign = 'left';
    ctx.fillText('fig. i — specimens', 140, 790); ctx.fillText('fig. ii — the network', 640, 830); ctx.fillText('fig. iii', 1265, 650);
    ctx.font = `italic 400 20px ${FONTS.serif}`; L0.forEach(([x, y], i) => ctx.fillText(String.fromCharCode(97 + i) + '.', x - 60, y + 6)); ctx.beginPath(); ctx.moveTo(800, 806); ctx.quadraticCurveTo(760, 790, 790, 765); ctx.stroke(); ctx.restore(); },
  starburst(R) { const { ctx, P, t } = R; ctx.save(); [[1450, 190, 70, 0], [120, 800, 52, 1], [1470, 790, 60, 2], [700, 160, 26, 1]].forEach(([x, y, r, c], i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(t * .3 * (i % 2 ? -1 : 1)); ctx.fillStyle = P.a[c]; ctx.beginPath(); for (let j = 0; j < 16; j++) { const q = j % 2 ? r * .28 : r; ctx.lineTo(Math.cos(j / 16 * TAU) * q, Math.sin(j / 16 * TAU) * q); } ctx.closePath(); ctx.fill(); ctx.restore(); }); ctx.restore(); },
  shapes(R) { const { ctx, P } = R; ctx.save(); ctx.fillStyle = P.a[1]; ctx.beginPath(); ctx.arc(1460, 170, 140, 0, TAU); ctx.fill(); ctx.fillStyle = P.a[0]; ctx.fillRect(1390, 700, 210, 200); ctx.fillStyle = P.a[2]; ctx.beginPath(); ctx.moveTo(0, 900); ctx.lineTo(300, 900); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill(); ctx.fillStyle = P.ink; ctx.fillRect(60, 160, 380, 14); ctx.fillRect(1160, 760, 14, 140); ctx.restore(); },
  fan(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = rgba(P.a[0], .22); ctx.lineWidth = 2; for (let i = 0; i <= 24; i++) { const a = Math.PI + i / 24 * Math.PI; ctx.beginPath(); ctx.moveTo(800, 900); ctx.lineTo(800 + Math.cos(a) * 1100, 900 + Math.sin(a) * 1100); ctx.stroke(); } for (let r = 120; r < 1100; r += 140) { ctx.beginPath(); ctx.arc(800, 900, r, Math.PI, TAU); ctx.stroke(); } ctx.restore(); },
  rays(R) { const { ctx, P, t } = R; ctx.save(); ctx.translate(800, 480); ctx.rotate(t * .06); ctx.fillStyle = rgba(P.ray || P.a[0], P.rayA || .14); for (let i = 0; i < 24; i += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 1400, i / 24 * TAU, (i + 1) / 24 * TAU); ctx.closePath(); ctx.fill(); } ctx.restore(); },
  stijl(R) { const { ctx, P } = R; ctx.save(); ctx.fillStyle = P.a[0]; ctx.fillRect(0, 0, 470, 175); ctx.fillStyle = P.a[2]; ctx.fillRect(1185, 0, 415, 175); ctx.fillStyle = P.a[1]; ctx.fillRect(1185, 785, 415, 115); ctx.fillStyle = P.ink; [[465, 0, 12, 900], [1180, 0, 12, 900], [0, 175, 1600, 12], [0, 780, 1600, 12], [1185, 630, 415, 10]].forEach(r => ctx.fillRect(...r)); ctx.restore(); },
  terminal(R) { const { ctx, P, t } = R; const lines = [[.5, '> load dataset ........ ok'], [6.6, '> epoch 1   loss 0.912  ✗'], [9.4, '> backprop  Δw applied'], [13.4, '> epoch 2   loss 0.084  ✓']]; ctx.save(); ctx.font = `400 30px ${FONTS.vt}`; ctx.fillStyle = P.a[0]; ctx.textAlign = 'left'; let y = 792;
    lines.forEach(([s, txt]) => { const n = Math.floor(clamp((t - s) / 1.2) * txt.length); if (n > 0) { ctx.fillText(txt.slice(0, n), 60, y); if (n < txt.length || (s === 13.4)) { if (Math.floor(t * 3) % 2) ctx.fillRect(60 + ctx.measureText(txt.slice(0, n)).width + 4, y - 22, 12, 24); } y += 30; } }); ctx.restore(); },
  tris(R) { const { ctx, P } = R; ctx.save(); const cols = 9, rows = 6, pt = (i, j) => [i * VW / (cols - 1) + (i % (cols - 1) ? (hash(i * 13 + j) - .5) * 120 : 0), j * VH / (rows - 1) + (j % (rows - 1) ? (hash(i * 7 + j * 3) - .5) * 100 : 0)];
    for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1); [[a, b, c], [b, d, c]].forEach((tr, n) => { ctx.beginPath(); tr.forEach((q, m) => ctx[m ? 'lineTo' : 'moveTo'](q[0], q[1])); ctx.closePath(); ctx.fillStyle = R.T.mosaic ? rgba(P.a[(i + j + n) % 3], .22) : rgba(hash(i * 5 + j * 9 + n) > .5 ? '#ffffff' : '#000000', .03 + hash(i + j + n) * .07); ctx.fill(); if (R.T.mosaic) { ctx.strokeStyle = '#17110c'; ctx.lineWidth = 6; ctx.stroke(); } }); } ctx.restore(); },
  iso(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = rgba(P.ink, .1); ctx.lineWidth = 1.5; for (let b = -1800; b < 2400; b += 52) { ctx.beginPath(); ctx.moveTo(0, b); ctx.lineTo(VW, b + VW * .577); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, b); ctx.lineTo(VW, b - VW * .577); ctx.stroke(); } ctx.restore(); },
  bubbles(R) { const { ctx, P, t } = R; ctx.save(); ctx.lineWidth = 1.5; for (let i = 0; i < 34; i++) { const sp = 30 + hash(i) * 60, y = VH + 40 - ((t * sp + hash(i + 3) * 1000) % 1000), x = hash(i + 8) * VW + Math.sin(t * 1.3 + i) * 18, r = 3 + hash(i + 5) * 9; ctx.strokeStyle = rgba(P.a[i % 2], .45); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); } ctx.restore(); },
  streaks(R) { const { ctx, P, t, k } = R; ctx.save(); ctx.lineCap = 'round'; for (let i = 0; i < 9; i++) { const c = P.a[i % 3], y0 = hash(i) * VH, y1 = hash(i + 4) * VH; ctx.strokeStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 14 * k; ctx.lineWidth = 2 + hash(i + 2) * 3; ctx.globalAlpha = .45; ctx.setLineDash([380 + hash(i) * 400, 900]); ctx.lineDashOffset = -t * (260 + hash(i + 1) * 200); ctx.beginPath(); ctx.moveTo(-100, y0); ctx.bezierCurveTo(500, y0 + (hash(i + 7) - .5) * 700, 1100, y1 + (hash(i + 9) - .5) * 700, 1700, y1); ctx.stroke(); } ctx.restore(); },
  cards(R) { const { ctx, k } = R; ctx.save(); ctx.shadowColor = 'rgba(30,40,80,.12)'; ctx.shadowBlur = 24 * k; ctx.shadowOffsetY = 6 * k; ctx.fillStyle = '#ffffff'; [[120, 170, 310, 590], [480, 170, 640, 620], [1170, 360, 280, 290], [1170, 680, 360, 180]].forEach(([x, y, w, h]) => { rr(ctx, x, y, w, h, 22); ctx.fill(); }); ctx.restore(); },
  chart(R) { const { ctx, P, t } = R; const x0 = 1195, y0 = 840, w = 310, h = 130; ctx.save(); ctx.strokeStyle = rgba(P.ink, .25); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0 - h); ctx.lineTo(x0, y0); ctx.lineTo(x0 + w, y0); ctx.stroke();
    const f = u => { const base = .9 * Math.exp(-u * 2.6) + .06; return base + .12 * bump(u, .55, .08); }; const pr = clamp(t / 14.2); ctx.strokeStyle = P.a[0]; ctx.lineWidth = 3.5; ctx.beginPath(); for (let i = 0; i <= 60 * pr; i++) { const u = i / 60; ctx[i ? 'lineTo' : 'moveTo'](x0 + u * w, y0 - f(u) * h); } ctx.stroke();
    ctx.fillStyle = rgba(P.ink, .7); ctx.font = `700 18px ${FONTS.grotesk}`; ctx.textAlign = 'left'; ctx.fillText('LOSS  ' + f(pr).toFixed(2), x0 + 8, y0 - h - 10); ctx.restore(); },
  bars(R) { const { ctx, P, t } = R; ctx.save(); const v = Math.round(lerp(12, 97, ease(seg(t, 6, 14.2)))); ctx.textAlign = 'center'; ctx.fillStyle = P.a[2]; ctx.font = font(R, 84); ctx.fillText(v + '%', 1310, 720); ctx.fillStyle = rgba(P.ink, .7); ctx.font = `700 20px ${FONTS.grotesk}`; ctx.fillText('ACCURACY', 1310, 750);
    for (let i = 0; i < 5; i++) { const hgt = 20 + 80 * ease(seg(t, 2 + i * 2.4, 3.5 + i * 2.4)) * (.4 + i * .15); ctx.fillStyle = P.a[i % 3]; rr(ctx, 150 + i * 56, 860 - hgt, 40, hgt, 6); ctx.fill(); } ctx.restore(); },
  figure(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = rgba(P.ink, .45); ctx.lineWidth = 1.2; [[120, 180, 320, 570], [470, 180, 650, 600], [1180, 370, 260, 260]].forEach(r => ctx.strokeRect(...r)); ctx.fillStyle = P.ink; ctx.font = `700 26px ${FONTS.serif}`; ctx.textAlign = 'left'; ctx.fillText('a', 132, 212); ctx.fillText('b', 482, 212); ctx.fillText('c', 1192, 402); ctx.font = `400 20px ${FONTS.serif}`; ctx.fillText('Fig. 2 | Supervised learning loop: data (a), network (b), prediction (c).', 120, 830); ctx.restore(); },
  contour(R) { const { ctx, P } = R; ctx.save(); [[250, 300, 1.3], [1350, 760, 4.1], [1300, 180, 2.2], [700, 880, 5]].forEach(([cx, cy, s]) => { for (let q = 1; q < 11; q++) { ctx.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = q * 42 * (1 + .12 * Math.sin(3 * a + s) + .07 * Math.sin(5 * a + q * .3 + s)); ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8); } ctx.closePath(); if (q < 4) { ctx.fillStyle = rgba(P.a[0], .07); ctx.fill(); } ctx.strokeStyle = rgba(P.ink, q % 4 ? .18 : .35); ctx.lineWidth = q % 4 ? 1.2 : 2; ctx.stroke(); } }); ctx.restore(); },
  kinetic(R) { const { ctx, P, t } = R; const words = ['DATA', 'PATTERNS', 'GUESS', 'ADJUST', 'LEARN']; const i = Math.min(4, Math.floor(t / 3)), u = (t % 3) / 3; ctx.save(); ctx.globalAlpha = .13 * (1 - seg(u, .85, 1)) * (seg(u, 0, .08)); ctx.fillStyle = P.a[1]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.translate(lerp(900, 700, u), 520); const s = back(seg(u, 0, .2)) * (1 + u * .1); ctx.scale(s, s); ctx.font = font(R, 340); ctx.fillText(words[i], 0, 0); ctx.restore(); },
  flow(R) { const { ctx, P, t } = R; ctx.save(); ctx.lineWidth = 1.4; for (let i = 0; i < 150; i++) { let x = hash(i) * VW, y = hash(i + 300) * VH; ctx.strokeStyle = rgba(P.a[i % 3], .26); ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 34; s++) { const a = Math.sin(x * .004 + t * .35) * Math.cos(y * .005 - t * .25) * 3 + Math.sin((x + y) * .002); x += Math.cos(a) * 9; y += Math.sin(a) * 9; ctx.lineTo(x, y); } ctx.stroke(); } ctx.restore(); },
  particles(R) { const { ctx, P, t } = R; const targets = [...ITEMS.map(q => [q.x, q.y]), ...L0, ...L1, ...L2, MARK]; const form = ease(seg(t, .5, 3)); ctx.save(); for (let i = 0; i < 300; i++) { const tg = targets[i % targets.length], a = hash(i) * TAU + t * (.4 + hash(i + 1)) * (i % 2 ? 1 : -1), rad = 30 + hash(i + 2) * 46, sx = hash(i + 3) * VW, sy = hash(i + 4) * VH, x = lerp(sx, tg[0] + Math.cos(a) * rad, form), y = lerp(sy, tg[1] + Math.sin(a) * rad, form); ctx.fillStyle = rgba(P.a[i % 3], .75); ctx.fillRect(x - 1.5, y - 1.5, 3, 3); } ctx.restore(); },
  axes(R) { const { ctx, P, t } = R; ctx.save(); ctx.strokeStyle = rgba(P.ink, .07); ctx.lineWidth = 1; for (let x = 0; x <= VW; x += 100) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 0; y <= VH; y += 100) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
    ctx.strokeStyle = rgba(P.ink, .5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(470, 820); ctx.lineTo(1540 * 1, 820); ctx.moveTo(470, 820); ctx.lineTo(470, 180); ctx.stroke();
    for (let x = 570; x < 1540; x += 100) { ctx.beginPath(); ctx.moveTo(x, 812); ctx.lineTo(x, 828); ctx.stroke(); }
    const eq = (txt, x, y, c, s0) => { const p = seg(t, s0, s0 + 1); if (p <= 0) return; ctx.save(); ctx.font = `italic 400 34px ${FONTS.serif}`; ctx.fillStyle = c; ctx.textAlign = 'center'; const w = ctx.measureText(txt).width; ctx.beginPath(); ctx.rect(x - w / 2 - 4, y - 40, (w + 8) * p, 60); ctx.clip(); ctx.fillText(txt, x, y); ctx.restore(); };
    eq('ŷ = σ(Wx + b)', 1310, 330, P.a[0], 3.4); eq('L = (ŷ − y)²', 1310, 700, P.a[2], 8.6); eq('W ← W − η∇L', 1310, 760, P.a[1], 10); ctx.restore(); },
  mandala(R) { const { ctx, P, t } = R; ctx.save(); ctx.translate(800, 500); for (let m = 0; m < 3; m++) { ctx.save(); ctx.rotate(t * .12 * (m % 2 ? -1 : 1)); const n = 12 + m * 6, rad = 220 + m * 140; ctx.fillStyle = rgba(P.a[m % 3], .38); for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(i / n * TAU); ctx.beginPath(); ctx.ellipse(rad, 0, 70 + m * 10, 24, 0, 0, TAU); ctx.fill(); ctx.restore(); } ctx.restore(); } ctx.restore(); },
  orbit(R) { const { ctx, P, t, k } = R; ctx.save(); ctx.translate(800, 500); ctx.rotate(-.18); [[420, .3, 0, 14], [560, .33, 1, 22], [700, .34, 2, 10]].forEach(([rx, ry, c, pr], i) => { ctx.strokeStyle = rgba(P.ink, .16); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * ry, 0, 0, TAU); ctx.stroke(); const a = t * (.4 - i * .1) + i * 2; ctx.fillStyle = P.a[c]; ctx.shadowColor = P.a[c]; ctx.shadowBlur = 20 * k; ctx.beginPath(); ctx.arc(Math.cos(a) * rx, Math.sin(a) * rx * ry, pr, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }); ctx.restore(); },
  projector(R) { const { ctx, P } = R; ctx.save(); const g = ctx.createLinearGradient(0, 900, 0, 200); g.addColorStop(0, rgba(P.a[0], .22)); g.addColorStop(1, rgba(P.a[0], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(740, 900); ctx.lineTo(860, 900); ctx.lineTo(1400, 160); ctx.lineTo(200, 160); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgba(P.a[0], .5); ctx.beginPath(); ctx.ellipse(800, 890, 140, 18, 0, 0, TAU); ctx.fill(); ctx.restore(); },
  stars(R) { stars(R, 120, 21); }
};

const POST = {
  cursor(R) { const { ctx, P, t } = R; let pos = [1450, 820];
    if (t < 1.5) { const it = ITEMS[Math.min(17, Math.max(0, Math.floor((t - .15) / .07)))]; pos = [it.x, it.y]; }
    else if (t < 3) pos = L0[Math.min(3, Math.floor((t - 1.6) / .1))] || L0[3];
    else if (t < 6) { const e = EDGES.filter(e => t > e.d && t < e.d + .6).pop(); if (e) { const p = ease(seg(t, e.d, e.d + .6)); pos = [lerp(e.a[0], e.b[0], p), lerp(e.a[1], e.b[1], p)]; } else pos = L2[1]; }
    else if (t > 8.3 && t < 9) pos = [MARK[0] - 24 + 48 * seg(t, 8.4, 8.8), MARK[1] - 24 + 48 * seg(t, 8.4, 8.8)];
    else if (t > 13.5 && t < 14.3) pos = [MARK[0] + 30 * seg(t, 13.6, 14), MARK[1] - 22 * seg(t, 13.8, 14)];
    const [x, y] = pos; ctx.save(); ctx.translate(x, y); ctx.rotate(-.65); ctx.fillStyle = '#2a2f3a'; rr(ctx, -8, 6, 16, 26, 3); ctx.fill(); ctx.fillStyle = P.a[0]; rr(ctx, -12, 30, 24, 120, 6); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-12, 70, 24, 26); ctx.fillStyle = '#2a2f3a'; ctx.beginPath(); ctx.moveTo(-5, 7); ctx.lineTo(5, 7); ctx.lineTo(0, -2); ctx.fill(); ctx.restore(); },
  grain(R) { const { ctx } = R; ctx.save(); ctx.globalAlpha = R.T.grainA || .16; ctx.globalCompositeOperation = 'overlay'; const ox = Math.floor(Math.random() * 256), oy = Math.floor(Math.random() * 256); for (let x = -ox; x < VW; x += 256) for (let y = -oy; y < VH; y += 256) ctx.drawImage(NOISE, x, y); ctx.restore(); },
  vig(R) { const { ctx } = R; const g = ctx.createRadialGradient(800, 450, 380, 800, 450, 1000); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${R.T.vig || .5})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); },
  halftone(R) { const { ctx } = R; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ctx.createPattern(HALF, 'repeat'); ctx.globalAlpha = .7; ctx.fillRect(0, 0, VW, VH); ctx.restore(); },
  scan(R) { const { ctx } = R; ctx.save(); ctx.fillStyle = ctx.createPattern(SCAN, 'repeat'); ctx.globalAlpha = .5; ctx.fillRect(0, 0, VW, VH); ctx.restore(); },
  crt(R) { POST.scan(R); const { ctx } = R; ctx.save(); ctx.strokeStyle = '#000'; ctx.lineWidth = 60; rr(ctx, -20, -20, VW + 40, VH + 40, 120); ctx.stroke(); ctx.restore(); POST.vig(R); },
  crease(R) { const { ctx } = R; ctx.save(); const g = ctx.createLinearGradient(700, 0, 900, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.48, 'rgba(0,0,0,.12)'); g.addColorStop(.5, 'rgba(255,255,255,.5)'); g.addColorStop(.52, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(700, 0, 200, VH); ctx.restore(); },
  score(R) { const { ctx, P, t } = R; ctx.save(); ctx.font = `400 22px ${FONTS.pixel}`; ctx.fillStyle = P.a[2]; ctx.textAlign = 'left'; ctx.fillText('SCORE ' + String(Math.floor(seg(t, 13.6, 14.4) * 1000 + seg(t, 6, 8) * 120)).padStart(6, '0'), 40, 860); ctx.textAlign = 'right'; ctx.fillStyle = P.ink; ctx.fillText('LV 01', 1560, 860); ctx.restore(); },
  lcd(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = 'rgba(15,56,15,.08)'; ctx.lineWidth = 1; for (let x = 0; x < VW; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 0; y < VH; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); } ctx.strokeStyle = '#4a4f45'; ctx.lineWidth = 34; ctx.strokeRect(0, 0, VW, VH); ctx.restore(); },
  chrome(R) { const { ctx } = R; ctx.save(); ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 16; ctx.strokeRect(8, 8, VW - 16, VH - 16); const g = ctx.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, '#000080'); g.addColorStop(1, '#1084d0'); ctx.fillStyle = g; ctx.fillRect(14, 14, VW - 28, 40); ctx.fillStyle = '#fff'; ctx.font = `400 30px ${FONTS.vt}`; ctx.textAlign = 'left'; ctx.fillText('  training.exe — Piyush AI', 20, 44);
    ['_', '□', '×'].forEach((s, i) => { const x = VW - 130 + i * 38; ctx.fillStyle = '#c0c0c0'; ctx.fillRect(x, 20, 32, 28); ctx.fillStyle = '#fff'; ctx.fillRect(x, 20, 32, 2); ctx.fillStyle = '#000'; ctx.fillRect(x, 46, 32, 2); ctx.textAlign = 'center'; ctx.fillText(s, x + 16, 42); }); ctx.restore(); },
  progress(R) { const { ctx, t } = R; ctx.save(); ctx.fillStyle = '#c0c0c0'; ctx.fillRect(520, 790, 560, 80); ctx.fillStyle = '#fff'; ctx.fillRect(520, 790, 560, 3); ctx.fillRect(520, 790, 3, 80); ctx.fillStyle = '#404040'; ctx.fillRect(520, 867, 560, 3); ctx.fillRect(1077, 790, 3, 80);
    ctx.fillStyle = '#000'; ctx.font = `400 26px ${FONTS.vt}`; ctx.textAlign = 'left'; const p = clamp(t / 14.2); ctx.fillText(`Training model... ${Math.round(p * 100)}%`, 540, 818); ctx.fillStyle = '#fff'; ctx.fillRect(540, 830, 520, 26); ctx.fillStyle = '#000080'; for (let i = 0; i < Math.floor(p * 26); i++) ctx.fillRect(543 + i * 20, 833, 16, 20); ctx.restore(); },
  hud(R) { const { ctx, P, t } = R; ctx.save(); ctx.strokeStyle = P.a[0]; ctx.fillStyle = P.a[0]; ctx.lineWidth = 3; const c = 50, L = 60; [[c, c, 1, 1], [VW - c, c, -1, 1], [c, VH - c, 1, -1], [VW - c, VH - c, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x + sx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * L); ctx.stroke(); });
    ctx.font = `700 18px ${FONTS.mono}`; ctx.textAlign = 'left'; ctx.globalAlpha = .85; ctx.fillText('SYS://NEURAL.NET  v2.6', 70, 78); ctx.fillText('EPOCH ' + String(1 + Math.floor(t / 3)).padStart(2, '0'), 70, 102); ctx.textAlign = 'right'; ctx.fillText('ACC ' + Math.round(lerp(12, 97, seg(t, 6, 14))) + '%', VW - 70, 78); ctx.fillText('T+' + t.toFixed(2), VW - 70, 102); ctx.restore(); },
  vhs(R) { const { ctx, t } = R; ctx.save(); const y = (t * 140) % 1100 - 100; ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, y, VW, 26); for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${hash(i + Math.floor(t * 20)) * .5})`; ctx.fillRect(hash(i * 3 + Math.floor(t * 20)) * VW, y + hash(i) * 26, 30 + hash(i + 1) * 80, 2); }
    ctx.font = `400 46px ${FONTS.vt}`; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.textAlign = 'left'; if (Math.floor(t * 1.5) % 2 === 0) ctx.fillText('PLAY ►', 60, 80); ctx.textAlign = 'right'; ctx.fillText('SP  0:00:' + String(Math.floor(t)).padStart(2, '0'), VW - 60, VH - 50); ctx.restore(); },
  flicker(R) { const { ctx, t } = R; ctx.fillStyle = `rgba(0,0,0,${hash(Math.floor(t * 14)) * .12})`; ctx.fillRect(0, 0, VW, VH); },
  blinds(R) { const { ctx } = R; ctx.save(); ctx.translate(800, 450); ctx.rotate(-.38); ctx.fillStyle = 'rgba(0,0,0,.42)'; for (let y = -1000; y < 1000; y += 64) ctx.fillRect(-1200, y, 2400, 28); ctx.restore(); },
  scratch(R) { const { ctx, t } = R; ctx.save(); const f = Math.floor(t * 12); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { if (hash(f + i * 9) < .5) continue; const x = hash(f * 3 + i) * VW; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (hash(f + i) - .5) * 20, VH); ctx.stroke(); } ctx.fillStyle = 'rgba(30,20,10,.6)'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(hash(f * 7 + i) * VW, hash(f * 11 + i) * VH, 1 + hash(f + i * 3) * 2.5, 0, TAU); ctx.fill(); } ctx.restore(); },
  letterbox(R) { const { ctx } = R; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, 46); ctx.fillRect(0, VH - 46, VW, 46); },
  sweep(R) { const { ctx, P, t } = R; const x = (t * 210) % 1900 - 150; ctx.save(); const g = ctx.createLinearGradient(x - 120, 0, x, 0); g.addColorStop(0, rgba(P.a[1], 0)); g.addColorStop(1, rgba(P.a[1], .25)); ctx.fillStyle = g; ctx.fillRect(x - 120, 0, 120, VH); ctx.fillStyle = rgba(P.a[1], .9); ctx.fillRect(x, 0, 2, VH); ctx.restore(); },
  lens(R) { const { ctx, P, t } = R; ctx.save(); ctx.globalCompositeOperation = 'screen'; const sx = 1380 + Math.sin(t * .3) * 40, sy = 130; let g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 260); g.addColorStop(0, 'rgba(255,240,220,.5)'); g.addColorStop(1, 'rgba(255,240,220,0)'); ctx.fillStyle = g; ctx.fillRect(sx - 260, sy - 260, 520, 520);
    [.3, .55, .8, 1.15].forEach((f, i) => { const x = lerp(sx, 800, f * 2) , y = lerp(sy, 450, f * 2), r = 20 + i * 18; ctx.fillStyle = rgba(P.a[i % 3], .1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }); ctx.restore(); },
  beams(R) { const { ctx, P, t } = R; ctx.save(); ctx.globalCompositeOperation = 'screen'; [[200, 0], [600, 1], [1000, 2]].forEach(([x, c], i) => { const g = ctx.createLinearGradient(x, 0, x + 500, 900); g.addColorStop(0, rgba(P.a[c], .22 + .05 * Math.sin(t + i))); g.addColorStop(1, rgba(P.a[c], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 140, 0); ctx.lineTo(x + 700, 900); ctx.lineTo(x + 380, 900); ctx.closePath(); ctx.fill(); }); ctx.restore(); },
  compass(R) { const { ctx, P } = R; ctx.save(); ctx.translate(1480, 790); ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(10, 0); ctx.lineTo(0, 64); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill(); ctx.font = `700 20px ${FONTS.serif}`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -72); ctx.restore(); },
  ticker(R) { const { ctx, P, t, T } = R; ctx.save(); ctx.fillStyle = T.tickerBg || P.a[0]; ctx.fillRect(0, VH - 58, VW, 58); ctx.fillStyle = T.tickerLabel || '#111'; ctx.fillRect(0, VH - 58, 170, 58); ctx.fillStyle = '#fff'; ctx.font = font(R, 38); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(T.tickerTag || 'LIVE', 85, VH - 28);
    ctx.save(); ctx.beginPath(); ctx.rect(170, VH - 58, VW - 170, 58); ctx.clip(); ctx.fillStyle = T.tickerInk || '#fff'; ctx.textAlign = 'left'; const msg = 'AI LEARNS FROM ITS MISTAKES  •  ACCURACY CLIMBS EVERY ROUND  •  DATA → PATTERNS → GUESS → LEARN  •  '; const w = ctx.measureText(msg).width; const off = -(t * 140) % w; for (let x = 180 + off; x < VW; x += w) ctx.fillText(msg, x, VH - 28); ctx.restore(); ctx.restore(); },
  panels(R) { const { ctx, P } = R; ctx.save(); ctx.fillStyle = P.bg; ctx.fillRect(452, 0, 26, VH); ctx.fillRect(1162, 0, 26, VH); ctx.strokeStyle = P.ink; ctx.lineWidth = 7; [[14, 14, 438, 872], [478, 14, 684, 872], [1188, 14, 398, 872]].forEach(r => ctx.strokeRect(...r)); ctx.fillStyle = P.bg; ctx.restore(); },
  speech(R) { const { ctx, P, t } = R; let txt = null; if (t > 7.9 && t < 9.6) txt = 'HMM?!'; if (t > 13.8) txt = 'GOT IT!'; if (!txt) return; const s = back(seg(t, txt === 'HMM?!' ? 7.9 : 13.8, (txt === 'HMM?!' ? 7.9 : 13.8) + .3)); ctx.save(); ctx.translate(1340, 300); ctx.scale(s, s); ctx.fillStyle = '#fff'; ctx.strokeStyle = P.ink; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 150, 66, 0, 0, TAU); ctx.moveTo(-30, 55); ctx.lineTo(-50, 130); ctx.lineTo(10, 60); ctx.fill(); ctx.stroke(); ctx.fillStyle = P.ink; ctx.font = `400 58px ${FONTS.comic}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 4); ctx.restore(); },
  film(R) { const { ctx, t } = R; ctx.save(); ctx.fillStyle = '#111'; ctx.fillRect(0, 0, 54, VH); ctx.fillRect(VW - 54, 0, 54, VH); ctx.fillStyle = '#d9c7a4'; const off = (t * 60) % 70; for (let y = -70 + off; y < VH; y += 70) { rr(ctx, 14, y, 26, 36, 5); ctx.fill(); rr(ctx, VW - 40, y, 26, 36, 5); ctx.fill(); } ctx.restore(); },
  border(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = P.a[0]; ctx.lineWidth = 3; ctx.strokeRect(24, 24, VW - 48, VH - 48); ctx.lineWidth = 1.5; ctx.strokeRect(36, 36, VW - 72, VH - 72); [[36, 36], [VW - 36, 36], [36, VH - 36], [VW - 36, VH - 36]].forEach(([x, y]) => { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = P.a[0]; ctx.fillRect(-12, -12, 24, 24); ctx.fillStyle = P.bg; ctx.fillRect(-6, -6, 12, 12); ctx.restore(); }); ctx.restore(); },
  frame(R) { const { ctx, P } = R; ctx.save(); ctx.strokeStyle = rgba(P.ink, .7); ctx.lineWidth = 2.5; ctx.strokeRect(30, 30, VW - 60, VH - 60); ctx.lineWidth = 1; ctx.strokeRect(40, 40, VW - 80, VH - 80); ctx.restore(); },
  glitch(R) { const { ctx, t, cv } = R; if (hash(Math.floor(t * 9)) < .86) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 4; i++) { const h = Math.floor(cv.height * (.02 + hash(i + t) * .05)), y = Math.floor(hash(i * 7 + Math.floor(t * 9)) * (cv.height - h)), dx = Math.floor((hash(i * 3 + Math.floor(t * 9)) - .5) * cv.width * .06); ctx.drawImage(cv, 0, y, cv.width, h, dx, y, cv.width, h); } ctx.restore(); }
};

// ---------- main draw ----------
export function drawFrame(cv, ctx, time, S) {
  textures();
  const W = cv.width, H = cv.height, T = S.t, P = S.p;
  let t = ((time % LOOP) + LOOP) % LOOP;
  if (T.motion === 'stop') t = Math.floor(t * 8) / 8;
  const R = { ctx, cv, S, T, P, t, k: W / VW, boil: (T.motion === 'boil' || T.motion === 'stop' || isHand(T)) ? Math.floor(t * 7) : 0 };
  ctx.save(); ctx.setTransform(W / VW, 0, 0, H / VH, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setLineDash([]);
  background(R);
  (T.pre || []).forEach(f => PRE[f] && PRE[f](R));

  // camera
  ctx.save();
  const z = 1 + .035 * ease(seg(t, 12, 15)), sh = Math.sin(t * 70) * 9 * bump(t, 8.6, .25);
  ctx.translate(800 + sh, 480); ctx.scale(z, z); ctx.translate(-800, -480);

  const ink = P.txt || P.ink, labA = seg(t, .6, 1.2);
  if (labA > 0 && !T.noLabels) { ctx.save(); ctx.globalAlpha = .55 * labA; ctx.fillStyle = ink; ctx.font = font(R, 22); ctx.textAlign = 'center'; if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '4px'; ctx.fillText('DATA', 265, 205); if (t > 1.6) ctx.fillText('MODEL', 800, 205); if (t > 7.8) ctx.fillText('GUESS', MARK[0], 405); ctx.restore(); }

  // data items
  ITEMS.forEach(it => { const p = ease(seg(t, it.t0, it.t0 + .5)); if (p <= 0) return; const hl = FEED.includes(it.i) ? Math.max(bump(t, 6.1, .35), bump(t, 11.7, .35)) : 0; const x = lerp(-80, it.x, p), y = it.y + (1 - p) * -40;
    fillNode(R, it.s === 'circle' && T.shape && T.shape !== 'circle' ? T.shape : it.s, x, y, 22 + hl * 6, P.a[(it.i + Math.floor(it.i / 3)) % 3], 200 + it.i); });

  // edges
  const wk = ease(seg(t, 9.6, 11.6)), flash = bump(t, 10.6, 1);
  EDGES.forEach(e => { const p = ease(seg(t, e.d, e.d + .6)); if (p <= 0) return; const w = lerp(e.w0, e.w1, wk);
    const c = T.edgeColors ? T.edgeColors[(e.l ? e.i + 1 : e.j) % T.edgeColors.length] : (P.edge || P.ink);
    line(R, T.line === 'metro' ? elbow(e.a, e.b) : [e.a, e.b], { w: (T.edgeW || 3) * (.45 + w * 1.1), c, a: Math.min(1, (T.edgeA || 1) * (.25 + .6 * w + .3 * flash)), p, seed: e.k }); });

  // pulses
  const fwd = (T0, c) => {
    FEED.forEach((ii, f) => { const p = seg(t, T0 - .6, T0); if (p > 0 && p < 1) { const it = ITEMS[ii]; pulse(R, lerp(it.x, L0[f][0], ease(p)), lerp(it.y, L0[f][1], ease(p)), c, .9); } });
    EDGES.forEach(e => { const p = seg(t, T0 + e.l * .8, T0 + .8 + e.l * .8); if (p > 0 && p < 1) { const pts = T.line === 'metro' ? elbow(e.a, e.b) : [e.a, e.b]; const q = truncate(pts, p).pop(); pulse(R, q[0], q[1], c, .6 + .6 * lerp(e.w0, e.w1, wk)); } });
  };
  fwd(6.4, P.a[1]); fwd(12, P.a[1]);
  EDGES.forEach(e => { const p = seg(t, e.l ? 9 : 9.8, e.l ? 9.8 : 10.6); if (p > 0 && p < 1) { const pts = T.line === 'metro' ? elbow(e.b, e.a) : [e.b, e.a]; const q = truncate(pts, p).pop(); pulse(R, q[0], q[1], P.a[2], .8); } });

  // nodes
  const fin = seg(t, 13.8, 14.2) * .8;
  const layer = (nodes, start, step, r, fw, bk) => nodes.forEach(([x, y], i) => {
    const s = back(seg(t, start + i * step, start + i * step + .45)); if (s <= 0) return;
    const good = Math.max(fw(i), fin), bad = bk(i), act = Math.max(good, bad);
    if (act > .02) { ctx.save(); ctx.globalAlpha = act * .75; ctx.strokeStyle = bad > good ? P.a[2] : P.a[1]; ctx.lineWidth = 4; if (glowy(T)) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18 * R.k; } ctx.beginPath(); ctx.arc(x, y, r + 10 + act * 10, 0, TAU); ctx.stroke(); ctx.restore(); }
    fillNode(R, T.shape || 'circle', x, y, r * s * (1 + act * .12), P.node || P.a[0], i * 13 + r);
  });
  layer(L0, 1.6, .1, 32, i => Math.max(bump(t, 6.4, .35), bump(t, 12, .35)), () => bump(t, 10.6, .35));
  layer(L1, 2.8, .1, 32, i => Math.max(bump(t, 7.2, .35), bump(t, 12.8, .35)), () => bump(t, 9.8, .35));
  layer(L2, 3.6, .15, 38, i => (i === 0 ? seg(t, 13.5, 13.8) : 0), () => seg(t, 7.95, 8.2) * (1 - seg(t, 9.3, 9.7)));

  // guess mark
  const ms = back(seg(t, 7.8, 8.2));
  if (ms > 0) {
    const [x, y] = MARK; const swap = { glow: 'neon', thermal: 'neon', led: 'neon', glyph: 'outline', impasto: 'flat' }[T.fill];
    const mshape = T.shape === 'hex' ? 'hex' : T.shape === 'square' ? 'square' : 'circle';
    if (swap) { const R2 = { ...R, T: { ...T, fill: swap } }; fillNode(R2, mshape, x, y, 70 * ms, swap === 'flat' ? (P.markBg || mix(P.bg, P.ink, .12)) : P.a[0], 99); }
    else fillNode(R, mshape, x, y, 70 * ms, P.markBg || mix(P.bg, P.ink, .12), 99);
    const ck = seg(t, 13.6, 14), xp = seg(t, 8.4, 8.8), xf = 1 - seg(t, 9.4, 9.8);
    if (ck > 0) line(R, [[x - 30, y + 2], [x - 8, y + 24], [x + 32, y - 24]], { w: 13, c: P.a[1], p: ease(ck), seed: 5 });
    else if (xp > 0 && xf > 0) { ctx.save(); ctx.globalAlpha = xf; line(R, [[x - 24, y - 24], [x + 24, y + 24]], { w: 13, c: P.a[2], p: seg(xp, 0, .5), seed: 3 }); line(R, [[x + 24, y - 24], [x - 24, y + 24]], { w: 13, c: P.a[2], p: seg(xp, .5, 1), seed: 4 }); ctx.restore(); }
    const qa = t < 8.4 ? 1 : seg(t, 9.8, 10.3) * .7;
    if (qa > 0 && ck <= 0) { ctx.save(); ctx.globalAlpha = qa; ctx.fillStyle = ink; ctx.font = font(R, 76); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x, y + 4); ctx.restore(); }
    if (t > 13.8) { const sp = seg(t, 13.8, 14.6); ctx.save(); ctx.globalAlpha = 1 - sp * .7; ctx.strokeStyle = P.a[1]; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, r0 = 90 + sp * 30, r1 = r0 + 28 * (1 - sp * .5); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke(); } ctx.restore(); }
  }
  ctx.restore(); // camera

  // title
  TITLES.forEach(([a, b, txt]) => {
    const al = Math.min(a === 0 ? seg(t, .05, .35) : seg(t, a, a + .3), b > 15 ? 1 : 1 - seg(t, b - .3, b)); if (al <= 0) return;
    ctx.save(); ctx.globalAlpha = al; ctx.font = font(R, 58); const left = T.titleAlign === 'left'; ctx.textAlign = left ? 'left' : 'center'; ctx.textBaseline = 'middle'; const x = left ? 90 : 800, y = T.titleY || 108; const dy = (1 - ease(al)) * 14;
    switch (T.titleFx) {
      case 'neon': ctx.shadowColor = P.a[0]; ctx.shadowBlur = 22 * R.k; ctx.fillStyle = '#ffffff'; ctx.fillText(txt, x, y + dy); ctx.fillText(txt, x, y + dy); break;
      case 'gold': { const g = ctx.createLinearGradient(0, y - 30, 0, y + 30); g.addColorStop(0, '#fff3c4'); g.addColorStop(.5, '#d4af37'); g.addColorStop(1, '#8a6a12'); ctx.fillStyle = g; ctx.fillText(txt.toUpperCase(), x, y + dy); break; }
      case 'shadow': ctx.fillStyle = P.a[0]; ctx.fillText(txt, x + 6, y + dy + 6); ctx.fillStyle = ink; ctx.fillText(txt, x, y + dy); break;
      case 'box': { const w = ctx.measureText(txt).width; ctx.fillStyle = T.boxBg || P.a[0]; const bx = left ? x - 20 : x - w / 2 - 24; ctx.fillRect(bx, y - 42 + dy, w + 48, 82); if (T.boxStroke) { ctx.strokeStyle = P.ink; ctx.lineWidth = 5; ctx.strokeRect(bx, y - 42 + dy, w + 48, 82); } ctx.fillStyle = T.boxInk || '#fff'; ctx.fillText(txt, x, y + dy + 2); break; }
      case 'dialog': ctx.fillStyle = 'rgba(20,24,110,.92)'; rr(ctx, 260, y - 50, 1080, 100, 14); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + 4); break;
      default: ctx.fillStyle = ink; ctx.fillText(txt, x, y + dy);
    }
    ctx.restore();
  });

  (T.post || []).forEach(f => POST[f] && POST[f](R));
  if (T.motion === 'glitch') POST.glitch(R);
  const fade = Math.max(1 - seg(t, 0, .3), seg(t, 14.65, 15));
  if (fade > 0) { ctx.fillStyle = rgba(P.bg, fade); ctx.fillRect(0, 0, VW, VH); }
  ctx.restore();
}
