/* 院子烟花：点烟花箱放一组烟花，房间里所有人用同一个随机种子同时看到。
   画法：剪纸色块的小星星、短线拖尾，深棕细描边；放的时候画面稍微变暗。声音现场合成。 */
window.FIRE = (() => {
'use strict';
let api, cv, g, raf = 0, shows = [], ac = null, last = 0;
const INK = '#3A2415', COL = ['#E8662A', '#F5BE34', '#7FA83A', '#3E63A8', '#E86A9A', '#FFF1D6'];
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function init(a) {
  api = a; cv = document.createElement('canvas'); cv.className = 'fwcv'; cv.setAttribute('aria-hidden', 'true');
  a.wrap.append(cv); g = cv.getContext('2d');
}
/* 一组烟花的剧本：几发，每发的出发时间、落点（米，相对烟花箱）、花型、颜色 */
function plan(seed) {
  const r = rng(seed), n = calm() ? 3 : 6 + (r() * 3 | 0), out = [];
  for (let i = 0; i < n; i++) out.push({ t: i * .62 + r() * .35, dx: (r() - .5) * 7, up: 4.2 + r() * 3.2, kind: ['peony', 'ring', 'willow', 'peony', 'star'][r() * 5 | 0], c: COL[r() * 5 | 0], c2: COL[r() * 6 | 0], n: 30 + (r() * 16 | 0), rot: r() * 6.28, seed: r() * 1e9 | 0 });
  return out;
}
function launch(x, y, seed) {
  if (shows.length >= 3) return false;
  shows.push({ x, y, t0: performance.now() / 1000, shells: plan(seed), parts: [], fired: new Set() });
  boot(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  return true;
}
function size() {
  const b = api.wrap.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(b.width * d) || cv.height !== Math.round(b.height * d)) { cv.width = Math.round(b.width * d); cv.height = Math.round(b.height * d); }
  g.setTransform(d, 0, 0, d, 0, 0); return b;
}
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const T = now / 1000, b = size();
  g.clearRect(0, 0, b.width, b.height);
  // 夜色：有烟花时画面变暗一点
  const dim = shows.reduce((m, s) => Math.max(m, Math.min(1, (T - s.t0) / .6, Math.max(0, s.end ? (s.end - T) / 1.2 : 1))), 0);
  if (dim > 0 && !api.night?.()) { g.fillStyle = `rgba(28,24,52,${.34 * dim})`; g.fillRect(0, 0, b.width, b.height); }
  shows = shows.filter(s => {
    const o = api.screen(s.x, s.y), m = o.m, el = T - s.t0;
    s.shells.forEach((h, i) => {
      const rise = .9, k = (el - h.t) / rise;
      if (k < 0) return;
      const bx = o.x + h.dx * m, by = o.y - h.up * m;
      if (k < 1) {   // 上升：一条抖动的短线，尾部火星
        const e = 1 - (1 - k) * (1 - k), x = o.x + (bx - o.x) * e + Math.sin(el * 30 + i) * 1.2, y = o.y + (by - o.y) * e;
        if (!s.fired.has('l' + i)) { s.fired.add('l' + i); whoosh(); }
        g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 6; line(x, y, x, y + Math.max(18, m * .6));
        g.strokeStyle = '#F5BE34'; g.lineWidth = 3; line(x, y, x, y + Math.max(18, m * .6));
        return;
      }
      if (!s.fired.has(i)) { s.fired.add(i); burst(s, h, bx - o.x, by - o.y, m); boom(h.kind); }
    });
    s.parts = s.parts.filter(p => (p.life -= dt) > 0);
    s.parts.forEach(p => {
      p.vy += (p.kind === 'willow' ? 1.6 : .9) * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = Math.min(1, p.life / .5), x = o.x + p.x * m, y = o.y + p.y * m, L = Math.max(8, Math.hypot(p.vx, p.vy) * m * .12);
      g.globalAlpha = a;
      if (p.kind === 'star' || p.kind === 'spark') star(x, y, Math.max(p.kind === 'spark' ? 4 : 7, (p.kind === 'spark' ? .09 : .17) * m), p.c, p.rot += dt * 3);
      else { const ux = p.vx / (Math.hypot(p.vx, p.vy) || 1), uy = p.vy / (Math.hypot(p.vx, p.vy) || 1); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(5, m * .11); line(x, y, x - ux * L, y - uy * L); g.strokeStyle = p.c; g.lineWidth = Math.max(2.8, m * .065); line(x, y, x - ux * L, y - uy * L); }
      g.globalAlpha = 1;
    });
    const done = s.fired.size >= s.shells.length * 2 && !s.parts.length;
    if (done && !s.end) s.end = T + 1.2;
    return !(s.end && T > s.end);
  });
  raf = shows.length ? requestAnimationFrame(tick) : 0;
  if (!raf) g.clearRect(0, 0, b.width, b.height);
}
function burst(s, h, bx, by, m) {
  const r = rng(h.seed), cx = bx / m, cy = by / m, sp = h.kind === 'willow' ? 4.2 : 5.6;
  for (let i = 0; i < h.n; i++) {
    const a = h.rot + i / h.n * 6.28 + (r() - .5) * .25, v = h.kind === 'ring' ? sp : sp * (.45 + r() * .65);
    s.parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8, life: (h.kind === 'willow' ? 2.2 : 1.4) + r() * .5, c: i % 3 ? h.c : h.c2, kind: h.kind === 'star' ? 'star' : h.kind, rot: r() * 6 });
  }
  for (let i = 0; i < 8; i++) { const a = r() * 6.28, v = r() * 1.2; s.parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .7 + r() * .5, c: '#FFFDF6', kind: 'spark', rot: r() * 6 }); }
}
function line(a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
function star(x, y, R, c, rot) {
  g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? R * .45 : R, a = rot + k * Math.PI / 5; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath();
  g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.2, R * .28); g.lineJoin = 'round'; g.stroke();
}
/* 声音 */
function boot() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch {} }
const on = () => ac && api.sound?.() !== false;
function noise(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; }
function whoosh() {
  if (!on()) return; const t = ac.currentTime, n = noise(.9), f = ac.createBiquadFilter(), v = ac.createGain();
  f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + .85);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.09, t + .15); v.gain.linearRampToValueAtTime(0, t + .9);
  n.connect(f).connect(v).connect(ac.destination); n.start(t);
}
function boom(kind) {
  if (!on()) return; const t = ac.currentTime, o = ac.createOscillator(), og = ac.createGain();
  o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + .5); og.gain.setValueAtTime(.5, t); og.gain.exponentialRampToValueAtTime(.001, t + .7);
  o.connect(og).connect(ac.destination); o.start(t); o.stop(t + .75);
  const n = noise(1.2), f = ac.createBiquadFilter(), v = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 1800;
  v.gain.setValueAtTime(.32, t); v.gain.exponentialRampToValueAtTime(.001, t + 1.1); n.connect(f).connect(v).connect(ac.destination); n.start(t);
  const cr = kind === 'willow' || kind === 'star' ? 18 : 9;   // 噼啪声
  for (let i = 0; i < cr; i++) {
    const s = t + .25 + Math.random() * 1.1, c = noise(.03), cg = ac.createGain(), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    cg.gain.setValueAtTime(.07 + Math.random() * .06, s); cg.gain.exponentialRampToValueAtTime(.001, s + .03); c.connect(hp).connect(cg).connect(ac.destination); c.start(s);
  }
}
return { init, launch, busy: () => shows.length >= 3 };
})();
