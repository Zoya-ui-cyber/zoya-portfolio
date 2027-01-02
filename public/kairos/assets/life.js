/* 院子里的日子：种菜 + 宠物。
   菜地：每块菜地（家具 veggie）种一种，4 个阶段，每个阶段浇一次水、过一段时间长大；房间里谁都能种、浇、收。
     状态 {c 作物, s 阶段 0–4, w 浇水时间, t 最后改动}；谁改的新听谁的；房主在场时存进账号。
   宠物：房主在空间设置里选；走到哪、做什么由时钟推算，所有人看到的是同一只、同一处，不用传位置 */
window.LIFE = (() => {
'use strict';
const SZ = {"carrot_1":[53,62],"carrot_2":[117,127],"carrot_3":[179,184],"carrot_4":[193,224],"cat_b1":[110,167],"cat_b2":[107,177],"cat_b3":[115,180],"cat_b4":[128,163],"cat_f1":[123,167],"cat_f2":[127,168],"cat_f3":[132,163],"cat_f4":[120,158],"cat_lick":[142,160],"cat_r1":[252,143],"cat_r2":[252,143],"cat_r3":[255,144],"cat_r4":[255,141],"cat_sit":[115,182],"cat_sleep":[212,95],"cat_stretch":[214,183],"corn_1":[77,104],"corn_2":[133,169],"corn_3":[150,257],"corn_4":[165,296],"crop_carrot":[288,266],"crop_corn":[258,263],"crop_lettuce":[287,230],"crop_pumpkin":[277,267],"crop_strawberry":[261,238],"crop_tomato":[228,234],"dog_b1":[90,163],"dog_b2":[95,161],"dog_b3":[108,161],"dog_b4":[95,163],"dog_f1":[90,173],"dog_f2":[95,173],"dog_f3":[101,171],"dog_f4":[87,174],"dog_r1":[211,145],"dog_r2":[201,147],"dog_r3":[215,149],"dog_r4":[212,148],"dog_sit":[117,182],"dog_sleep":[215,95],"dog_tilt":[151,180],"dog_wag":[176,169],"lettuce_1":[70,60],"lettuce_2":[137,102],"lettuce_3":[175,136],"lettuce_4":[200,161],"plot_empty":[392,242],"plot_seed":[392,242],"plot_wet":[392,242],"pumpkin_1":[88,62],"pumpkin_2":[186,87],"pumpkin_3":[239,113],"pumpkin_4":[266,131],"strawberry_1":[71,57],"strawberry_2":[148,113],"strawberry_3":[218,141],"strawberry_4":[232,152],"tomato_1":[86,66],"tomato_2":[183,160],"tomato_3":[217,247],"tomato_4":[214,286]};
const H = 3600e3, NS = 'http://www.w3.org/2000/svg', DIR = 'assets/life/', url = n => DIR + n + '.webp';
const CROPS = { lettuce: ['生菜', .5, 3], carrot: ['胡萝卜', .75, 4], tomato: ['番茄', 1, 3], strawberry: ['草莓', 1, 3], corn: ['玉米', 1.25, 4], pumpkin: ['南瓜', 1.5, 2] };   // 名字、每个阶段几小时、一排几棵
let api, farm = { p: {}, bag: {} }, kept = null, sig = '', saveT = 0;
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };

/* ---------- 菜地 ---------- */
const blank = () => ({ p: {}, bag: {} }), now = () => Date.now();
function okPlot(q) {   // 别人传来的、存档里的：只认格式正确的
  if (!q || typeof q !== 'object') return null; const t = +q.t; if (!(t > 1.7e12) || t > now() + 12e4) return null;
  const c = Object.hasOwn(CROPS, q.c) ? q.c : null, w = Math.min(Math.max(0, +q.w || 0), now() + 12e4);
  return c ? { c, s: Math.min(4, Math.max(0, q.s | 0)), w, t } : { c: null, s: 0, w: 0, t };
}
function at(u) {   // 现在长成什么样
  const q = farm.p[u]; if (!q?.c) return { c: null, s: 0 }; const g = CROPS[q.c][1] * H;
  if (q.s < 4 && q.w) { const left = q.w + g - now(); return left > 0 ? { ...q, wet: true, left } : { ...q, s: q.s + 1, w: 0, wet: false }; }
  return { ...q, wet: false };
}
function put(u, q) { farm.p[u] = q; }
function merge(d) {   // 一块一块比，新的留下；收获数量取大的
  if (!d || typeof d !== 'object') return false; let ch = false;
  Object.entries(d.p || {}).slice(0, 80).forEach(([u, q]) => { if (!/^\w{1,24}$/.test(u)) return; q = okPlot(q); if (q && !(farm.p[u]?.t >= q.t)) { put(u, q); ch = true; } });
  Object.keys(CROPS).forEach(c => { const n = Math.min(99999, Math.max(0, d.bag?.[c] | 0)); if (n > (farm.bag[c] | 0)) { farm.bag[c] = n; ch = true; } });
  return ch;
}
function changed() { sig = ''; refresh(); clearTimeout(saveT); saveT = setTimeout(() => api.save(), 2500); }
const need = m => m < 60e3 ? '不到 1 分钟' : m < H ? `约 ${Math.ceil(m / 60e3)} 分钟` : `约 ${(m / H).toFixed(1).replace('.0', '')} 小时`;
function act(u, k, c) {
  const a = at(u), t = Math.max(now(), (farm.p[u]?.t || 0) + 1); let q;
  if (k === 'sow' && !a.c) q = { c, s: 0, w: 0, t }; else if (k === 'water' && a.c && a.s < 4 && !a.wet) q = { c: a.c, s: a.s, w: t, t };
  else if (k === 'pick' && a.c && a.s === 4) { q = { c: null, s: 0, w: 0, t }; farm.bag[a.c] = (farm.bag[a.c] | 0) + 1; } else if (k === 'dig' && a.c) q = { c: null, s: 0, w: 0, t }; else return;
  put(u, q); api.send({ k: 'farm', u, a: k, c: a.c || c, p: q }); pop(u, k, a.c || c); changed();
  const n = CROPS[a.c || c][0];
  api.toast(k === 'sow' ? `种下了${n}，记得浇水` : k === 'water' ? `浇好了，${need(CROPS[a.c][1] * H)}后长大` : k === 'pick' ? `收了一篮${n}` : '铲掉了，可以重新种');
}
function got(m, who) {
  const u = String(m.u), q = okPlot(m.p); if (!/^\w{1,24}$/.test(u) || !q || farm.p[u]?.t >= q.t) return; const a = at(u);
  if (m.a === 'pick' && a.c && a.s === 4) farm.bag[a.c] = (farm.bag[a.c] | 0) + 1;
  put(u, q); pop(u, m.a, Object.hasOwn(CROPS, m.c) ? m.c : null); changed();
  if (Object.hasOwn(CROPS, m.c)) { const n = CROPS[m.c][0]; if (m.a === 'sow') api.toast(`${who}种下了${n}`); else if (m.a === 'water') api.toast(`${who}给${n}浇了水`); else if (m.a === 'pick') api.toast(`${who}收了一篮${n}`); }
}
function pop(u, k, c) {   // 浇水的水滴、收获的菜冒一下
  const o = api.byId(u), r = o && api.rect(o); if (!r || !c) return; const n = k === 'water' ? 6 : 1;
  for (let i = 0; i < n; i++) { const e = k === 'pick' || k === 'sow' ? Object.assign(new Image(), { src: url(k === 'pick' ? 'crop_' + c : c + '_1') }) : k === 'water' ? mk('i', 'drop') : null; if (!e) return;
    e.classList.add('lifepop'); if (k === 'water') e.classList.add('fall'); e.style.left = r.x + r.w * (n > 1 ? .14 + i * .145 : .5) + 'px'; e.style.top = r.y + r.h * (k === 'water' ? .05 + (i % 2) * .12 : .3) + 'px'; e.style.animationDelay = i * 70 + 'ms'; api.wrap.append(e); setTimeout(() => e.remove(), 1500 + i * 70); }
}
function menu(o) {
  const u = o.uid, a = at(u), M = api.menu, B = (t, f, sub, img) => { const b = mk('button', img ? 'crop' : ''); if (img) b.append(Object.assign(new Image(), { src: url(img), alt: '' })); const s = mk('span', '', t); if (sub) s.append(mk('small', '', sub)); b.append(s); b.onclick = () => { M.hidden = true; f(); }; return b; };
  if (a.c && a.s === 4) return act(u, 'pick'); if (a.c && !a.wet) return act(u, 'water');   // 熟了点一下就收，干了点一下就浇
  const out = [mk('b', '', a.c ? CROPS[a.c][0] : '种点什么')];
  if (!a.c) { const g = mk('div', 'crops'); Object.entries(CROPS).forEach(([c, v]) => g.append(B(v[0], () => act(u, 'sow', c), `${v[1] * 4} 小时`, 'crop_' + c))); out.push(g, mk('p', 'lnote', '一共长 4 次，每次浇一回水')); }
  else out.push(mk('p', 'lnote', `水浇过了，${need(a.left)}后${a.s === 3 ? '成熟' : '长大一点'}`), B('铲掉重种', () => act(u, 'dig')));
  const bag = Object.keys(CROPS).filter(c => farm.bag[c]); if (bag.length) { const d = mk('div', 'bag'); d.append(mk('span', '', '收成')); bag.forEach(c => { const s = mk('span', 'bi'); s.title = CROPS[c][0]; s.append(Object.assign(new Image(), { src: url('crop_' + c), alt: CROPS[c][0] }), String(farm.bag[c])); d.append(s); }); out.push(d); }
  M.replaceChildren(...out); api.openMenu(o);
}
const plotArt = o => { const a = at(o.uid); return url(a.wet ? 'plot_wet' : a.c && a.s === 0 ? 'plot_seed' : 'plot_empty'); };
function plants(o, w, h, x, y) {   // 菜地上的菜：两排，后排先画；(x, y) 是菜地底边中点
  const a = at(o.uid), g = el('g', { class: 'plants' }); g.style.pointerEvents = 'none'; if (!a.c) return null;
  if (a.s > 0) { const n = a.c + '_' + a.s, [pw, ph] = SZ[n], k = w / 392 * (a.c === 'corn' ? .52 : a.c === 'tomato' ? .5 : a.c === 'pumpkin' ? .62 : a.c === 'carrot' ? .46 : .5), cols = CROPS[a.c][2];
    for (const ry of [.5, .76]) for (let i = 0; i < cols; i++) { const px = x - w / 2 + w * (.07 + .86 * (i + .5) / cols) + (ry > .6 ? 2 : -2), py = y - h + h * ry; g.append(el('image', { href: url(n), width: pw * k, height: ph * k, x: px - pw * k / 2, y: py - ph * k })); } }
  if (a.s === 4 || !a.wet) {   // 小牌子：熟了 / 要浇水
    const by = y - h - (a.s === 4 ? 26 : 16), b = el('g', { transform: `translate(${x} ${by})`, class: 'lifeflag' }); b.append(el('path', { d: 'M-17 -17Q0 -20 17 -17Q20 0 17 15L5 16L0 24L-5 16L-17 15Q-20 0 -17 -17Z', fill: '#FFFDF6', stroke: '#3A2415', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
    if (a.s === 4) b.append(el('image', { href: url('crop_' + a.c), x: -13, y: -14, width: 26, height: 26 })); else b.append(el('path', { d: 'M0 -12Q10 0 9 5A9 8 0 0 1 -9 5Q-10 0 0 -12Z', fill: '#6FA3D8', stroke: '#3A2415', 'stroke-width': 2 }));
    g.append(b); }
  return g;
}
function refresh() {   // 有菜长大了就重画
  const s = api.plots().map(o => { const a = at(o.uid); return o.uid + a.c + a.s + !!a.wet; }).join(); if (s !== sig) { sig = s; api.draw(); }
}

/* ---------- 宠物 ---------- */
const PET = { cat: { name: '小猫', k: .45, v: .85, idle: ['sit', 'lick', 'stretch', 'sleep', 'sit'] }, dog: { name: '小狗', k: .52, v: 1.15, idle: ['sit', 'tilt', 'wag', 'sleep', 'wag'] } };
const T = 40e3, G = .2, R = .16, rnd = n => { let t = (n * 0x6D2B79F5 + 0x9E3779B9) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let world = null, worldKey = '', legs = new Map(), node = null, raf = 0, cur = null;
const inP = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
function build() {   // 能走的格子：房间地面 - 墙 - 家具脚下
  const W = api.world(), key = W.key; if (key === worldKey) return; worldKey = key; legs.clear();
  const cell = new Map(), polys = W.polys.filter((p, i) => !['walk'].includes(W.ids[i])), ok = (x, y) => { for (const [a, b] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) if (!polys.some(p => inP(p, x + a, y + b))) return false; return !W.walls.some(([a, b, c, d]) => x > a - R && x < c + R && y > b - .34 && y < d + R); };
  const hit = (x, y) => W.items.some(([a, b, c, d]) => x > a - .1 && x < c + .1 && y > b - .05 && y < d + .1);
  W.polys.forEach((p, n) => { if (!polys.includes(p)) return; const xs = p.map(q => q[0]), ys = p.map(q => q[1]); for (let i = Math.ceil(Math.min(...xs) / G); i * G <= Math.max(...xs); i++) for (let j = Math.ceil(Math.min(...ys) / G); j * G <= Math.max(...ys); j++) { const id = i * 1000 + j; if (!cell.has(id) && ok(i * G, j * G)) cell.set(id, hit(i * G, j * G) ? 2 : 1); } });
  /* 只留连得起来的最大一片，免得走进死角 */
  const seen = new Set(); let best = []; for (const [s, v] of cell) { if (v !== 1 || seen.has(s)) continue; const q = [s]; seen.add(s); for (let i = 0; i < q.length; i++) for (const d of [1000, -1000, 1, -1]) { const n = q[i] + d; if (cell.get(n) === 1 && !seen.has(n)) { seen.add(n); q.push(n); } } if (q.length > best.length) best = q; }
  const hid = s => { const x = Math.floor(s / 1000) * G, y = s % 1000 * G; return W.items.some(([a, , c, d, top]) => x > a - .3 && x < c + .3 && y > top && y < d + .05); };   // 家具背后看不见的地方不停
  const rooms = polys.map(p => best.filter(s => !hid(s) && inP(p, Math.floor(s / 1000) * G, s % 1000 * G)).sort((a, b) => a - b)).filter(a => a.length > 6); world = { free: new Set(best), rooms };
}
function spot(n) { const r = world.rooms; if (!r.length) return null; let i = rnd(n * 3 + 1) * r.length | 0; const a = r[i]; return a[rnd(n * 3 + 2) * a.length | 0]; }
function leg(n) {   // 第 n 段：从上一个落脚点走到这一个
  if (legs.has(n)) return legs.get(n); const a = spot(n - 1), b = spot(n); if (a == null || b == null) return null;
  const from = new Map([[a, null]]), q = [a], bx = Math.floor(b / 1000), by = b % 1000, dist = new Map([[a, 0]]), h = s => Math.hypot(Math.floor(s / 1000) - bx, s % 1000 - by), open = [[h(a), a]], f = world.free;
  const push = x => { let i = open.length; open.push(x); while (i) { const p = i - 1 >> 1; if (open[p][0] <= x[0]) break; open[i] = open[p]; i = p; } open[i] = x; }, pull = () => { const t = open[0], x = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= x[0]) break; open[i] = open[c]; i = c; } open[i] = x; } return t[1]; };
  while (open.length) { const c = pull(); if (c === b) break; for (const d of [1000, -1000, 1, -1, 1001, 999, -999, -1001]) { const m = c + d; if (!f.has(m)) continue; const dx = Math.abs(d) > 500 ? Math.sign(d) * 1000 : 0, dy = d - dx; if (dx && dy && (!f.has(c + dx) || !f.has(c + dy))) continue; const g = dist.get(c) + (dx && dy ? 1.414 : 1); if (g < (dist.get(m) ?? 1e9)) { dist.set(m, g); from.set(m, c); push([g + h(m), m]); } } }
  let pts = [], c = b; if (!from.has(b)) pts = [b]; else while (c != null) { pts.unshift(c); c = from.get(c); }
  pts = pts.map(s => [Math.floor(s / 1000) * G, s % 1000 * G]); const see = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(l / .1); for (let i = 1; i < k; i++) if (!f.has(Math.round((p[0] + (q[0] - p[0]) * i / k) / G) * 1000 + Math.round((p[1] + (q[1] - p[1]) * i / k) / G))) return false; return true; };
  const line = [pts[0]]; let i = 0; while (i < pts.length - 1) { let k = Math.min(pts.length - 1, i + 30); while (k > i + 1 && !see(pts[i], pts[k])) k--; line.push(pts[k]); i = k; }   // 拉直，不走锯齿
  let len = 0; const L = line.map((p, i) => { if (i) len += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]); return [...p, len]; }); if (legs.size > 6) legs.delete(legs.keys().next().value);
  const o = { L, len }; legs.set(n, o); return o;
}
function where(kind, t = now()) {
  build(); const n = Math.floor(t / T), s = (t - n * T) / 1000, g = leg(n), P = PET[kind]; if (!g) return null;
  const v = Math.max(P.v, g.len / (T / 1000 - 6)), d = s * v;
  if (d < g.len) { const i = g.L.findIndex(p => p[2] > d), a = g.L[i - 1], b = g.L[i], k = (d - a[2]) / (b[2] - a[2]), dx = b[0] - a[0], dy = b[1] - a[1], f = 1 + Math.floor(d / .17) % 4, side = Math.abs(dx) > Math.abs(dy) * .6;
    return { x: a[0] + dx * k, y: a[1] + dy * k, img: `${kind}_${side ? 'r' : dy > 0 ? 'f' : 'b'}${f}`, flip: side && dx < 0 }; }
  const e = g.L[g.L.length - 1], j = Math.floor((s - g.len / v) / 11), o = P.idle[rnd(n * 7 + j) * P.idle.length | 0]; return { x: e[0], y: e[1], img: `${kind}_${o}`, flip: rnd(n * 7 + 5) < .5 };
}
function paintPet() {   // 画进家具那一层，按前后排
  const kind = api.pet(), L = api.layer, up = api.up(); if (!kind || !PET[kind]) { node?.remove(); node = cur = null; return; }
  const p = where(kind); if (!p || (up && !up(p))) { node?.remove(); cur = null; return; } cur = p;
  if (!node) { node = el('g', { id: 'pet' }); node.style.pointerEvents = 'none'; node.append(el('image', {})); }
  const im = node.firstChild, [w, h] = SZ[p.img], k = PET[kind].k; if (im.dataset.n !== p.img) { im.dataset.n = p.img; im.setAttribute('href', url(p.img)); im.setAttribute('width', w * k); im.setAttribute('height', h * k); im.setAttribute('x', -w * k / 2); im.setAttribute('y', -h * k); }
  const [X, Y] = api.px(p.x, p.y); node.setAttribute('transform', `translate(${X.toFixed(1)} ${Y.toFixed(1)}) scale(${p.flip ? -1 : 1} 1)`);
  let ref = null; for (const c of L.children) if (c !== node && c._k > p.y) { ref = c; break; } if (!ref) ref = [...L.children].find(c => c !== node && c._k === undefined) || null; if (node.parentNode !== L || node.nextSibling !== ref) L.insertBefore(node, ref);
}
let last = 0; function loop(t) { raf = requestAnimationFrame(loop); if (t - last < 30 || document.hidden) return; last = t; if (api.view() === 'room') paintPet(); else if (node?.parentNode) node.remove(); }
function init(a) {
  api = a; setInterval(() => { if (api.view() !== 'home') refresh(); }, 5000); raf = requestAnimationFrame(loop);
  for (const k of ['cat', 'dog']) for (const n in SZ) if (n.startsWith(k + '_') && api.pet() === k) new Image().src = url(n);
}
return { init, tap: menu, got, merge: d => { const c = merge(d); if (c) { sig = ''; } return c; }, data: () => farm, load: d => { farm = blank(); merge(d); sig = ''; }, visit: () => { kept ||= farm; farm = blank(); sig = ''; }, home: () => { if (kept) { farm = kept; kept = null; sig = ''; } },
  plotArt, plants, refresh, paintPet, pets: PET, where: () => cur, at, CROPS, url };
})();
