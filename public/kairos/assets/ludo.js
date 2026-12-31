/* 飞行棋：2–4 人（可加机器人）。每人 4 架飞机，掷到 6 飞到起飞点，6 可以再掷一次（连续三个 6 这轮作废）。
   落在自己颜色的格子往前跳 4 格；落在自己的飞行格沿虚线飞 12 格（顺路撞掉虚线穿过的那条终点通道上的飞机）。
   落到别人飞机所在的格子，把它撞回机场。走完一圈进自己颜色的终点通道，要正好走到终点，多出来的步数往回退 */
window.LUDO = (() => {
'use strict';
/* 位置：-1 机场，0 起飞点，1–49 外圈（49 是自己通道口），50–54 终点通道，55 终点 */
const MIN = 2, MAX = 4, END = 55, HOME0 = 50, LAST = 49, FLY = 17, FLYTO = 29, CROSS = 52;
const ACTS = ['sit', 'stand', 'kick', 'bot', 'deal', 'end', 'lcfg', 'roll', 'move'];
const COL = ['#E8662A', '#F5BE34', '#7FA83A', '#3E63A8'], CN = ['橙色', '黄色', '绿色', '蓝色'], TINT = ['#F6C9AE', '#FBE4A6', '#D3E3B5', '#BCCAE6'];
/* 棋盘按传统飞行棋：17×17 格，四角机场（橙左下、黄左上、绿右上、蓝右下，顺时针），外圈 52 格四色轮流，
   四个内角是圆角，终点通道是从边上指向中心的箭头。下面是左下四分之一（13 格），其余三份转 90° 得到 */
const G = 17, RC = .8, rot = ([x, y], q) => { for (let i = 0; i < q; i++) [x, y] = [G - y, x]; return [x, y]; };
const rect = (x, y, w, h) => ({ d: [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h]], c: [x + w / 2, y + h / 2] });
const tri = (a, b, c) => ({ d: [['M', ...a], ['L', ...b], ['L', ...c]], c: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3] });
const PA = [6 - RC + RC / Math.SQRT2, 11 + RC - RC / Math.SQRT2];
const T0 = [rect(4, 14, 2, 1), rect(4, 13, 2, 1),
  { d: [['M', ...PA], ['A', 6, 11 + RC], ['L', 6, 13], ['L', 4, 13]], c: [5.4, 12.4] },
  { d: [['M', 4, 11], ['L', 6 - RC, 11], ['A', ...PA], ['L', 4, 13]], c: [4.6, 11.6] },
  rect(3, 11, 1, 2), rect(2, 11, 1, 2), tri([0, 11], [2, 11], [2, 13]),
  rect(0, 10, 2, 1), rect(0, 9, 2, 1), rect(0, 8, 2, 1), rect(0, 7, 2, 1), rect(0, 6, 2, 1), tri([2, 4], [2, 6], [0, 6])];
const TRACK = []; for (let q = 0; q < 4; q++) T0.forEach(t => TRACK.push({ d: t.d.map(([o, ...p]) => [o, ...rot(p, q)]), c: rot(t.c, q) }));
const pathOf = d => d.map(([o, x, y]) => o === 'A' ? `A${RC} ${RC} 0 0 1 ${x} ${y}` : `${o}${x} ${y}`).join('') + 'Z';
const HANG = [[1, 14], [3, 14], [1, 16], [3, 16]], PAD = [[4, 15], [4, 17], [6, 17]];
const abs = (k, r) => (13 * k + r - 1) % 52;
function cell(k, r, i) {
  if (r < 0) return rot(HANG[i], k);
  if (r === 0) return rot([4.62, 16.38], k);
  if (r <= LAST) return TRACK[abs(k, r)].c;
  if (r >= END) return rot([8.5, 9.62], k);
  return rot([8.5, 14.5 - (r - HOME0)], k);
}
/* 从 r 走 d 步落在哪：返回经过的落点（直接落点、跳、飞） */
function walk(r, d, easy) {
  if (r < 0) return d === 6 || (easy && d === 5) ? [0] : null;
  if (r >= END) return null;
  let t = r + d; if (t > END) t = END - (t - END);
  const out = [t];
  if (t >= 1 && t <= LAST && t % 4 === 1) { if (t === FLY) out.push(FLYTO); else if (t + 4 <= LAST) { out.push(t + 4); if (t + 4 === FLY) out.push(FLYTO); } }
  return out;
}
const name = (S, id) => S.seats.find(x => x.id === id)?.name || '有人';
const live = S => S.phase === 'play';
function enter(S) { PG.enter(S, MAX, { easy: !!S.cfg.easy }); S.note = '2 到 4 人，人不够可以加机器人'; }
function sync(S) { const g = S.g; S.turn = g && live(S) ? S.seats.findIndex(x => x.id === g.cur) : -1; }
function deal(S) {
  const n = S.seats.length; if (n < MIN) return `至少 ${MIN} 个人才能开始（可以加机器人）`;
  const ks = n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n), cols = {}, pos = {}; S.seats.forEach((x, i) => { cols[x.id] = ks[i]; pos[x.id] = [-1, -1, -1, -1]; });
  const first = S.seats[PG.rnd(n)].id;
  S.g = { cols, pos, cur: first, dice: 0, rolled: false, sixes: 0, until: 0, last: null, win: null };
  S.gid = crypto.randomUUID().slice(0, 8); S.phase = 'play'; S.hist = []; sync(S); S.note = `${name(S, first)}先掷`;
}
const movable = (S, id) => { const g = S.g; return g.pos[id].map((r, k) => walk(r, g.dice, S.cfg.easy) ? k : -1).filter(k => k >= 0); };
function nextTurn(S) {
  const g = S.g, ids = S.seats.map(x => x.id).filter(id => id in g.pos); if (!ids.length) return;
  const i = ids.indexOf(g.cur); g.cur = ids[(i + 1) % ids.length]; g.rolled = false; g.dice = 0; g.sixes = 0; g.until = 0; sync(S);
}
function roll(S, now) {
  const g = S.g, d = 1 + PG.rnd(6); g.dice = d; g.rolled = true; g.seq = (g.seq || 0) + 1; g.last = { id: g.cur, roll: d }; if (d === 6) g.sixes++;
  if (g.sixes >= 3) { S.note = `${name(S, g.cur)}连续三个 6，这轮作废`; g.until = now + 1400; g.skip = true; return; }
  const m = movable(S, g.cur);
  if (!m.length) { S.note = `${name(S, g.cur)}掷出 ${d}，没有能走的飞机`; g.until = now + 1300; g.skip = true; return; }
  g.skip = false; S.note = '';
}
function move(S, k) {
  const g = S.g, id = g.cur, kc = g.cols[id], from = g.pos[id][k], path = walk(from, g.dice, S.cfg.easy); if (!path) return '这架飞机走不了';
  const cap = [];
  path.forEach(r => { if (r < 1 || r > LAST) return; const a = abs(kc, r); Object.entries(g.pos).forEach(([o, ps]) => { if (o === id) return; ps.forEach((q, j) => { if (q >= 1 && q <= LAST && abs(g.cols[o], q) === a) { ps[j] = -1; cap.push(name(S, o)); } }); }); });
  if (path.length > 1 && path[path.length - 2] === FLY) Object.entries(g.pos).forEach(([o, ps]) => { if (o !== id && g.cols[o] === (kc + 2) % 4) ps.forEach((q, j) => { if (q === CROSS) { ps[j] = -1; cap.push(name(S, o)); } }); });   // 飞过去时撞掉虚线下面终点通道里的飞机
  const to = path[path.length - 1]; g.pos[id][k] = to;
  g.seq = (g.seq || 0) + 1; g.last = { id, k, from, to, roll: g.dice, jump: path.length > 1, fly: path.length > 1 && path[path.length - 2] === FLY, cap };
  S.note = `${name(S, id)}${from < 0 ? '飞到起飞点' : to === END ? '一架飞机到终点了' : `走了 ${g.dice} 步`}${g.last.fly ? '，飞过去了' : g.last.jump ? '，跳了一下' : ''}${cap.length ? `，把${[...new Set(cap)].join('、')}的飞机撞回机场` : ''}`;
  if (g.pos[id].every(r => r === END)) { g.win = id; S.phase = 'over'; S.turn = -1; const sc = S.match.score; sc[name(S, id)] = (sc[name(S, id)] || 0) + 1; S.note = `${name(S, id)}的 4 架飞机都到终点了，赢了！`;
    { const far = o => g.pos[o].reduce((t, r) => t + (r < 0 ? -1 : r), 0), rest = Object.keys(g.pos).filter(o => o !== id).sort((a, b) => far(b) - far(a)); window.KING?.add(S, [[name(S, id)], ...rest.map(o => [name(S, o)])]); }   // 今晚游戏之王：其他人按飞机走得多远排
    return true; }
  if (g.dice === 6) { g.rolled = false; g.dice = 0; S.note += '。掷到 6，再掷一次'; } else nextTurn(S);
  return true;
}
function tick(S, now) { const g = S.g; if (!live(S) || !g || !g.until || now < g.until) return false; g.skip = false; nextTurn(S); return true; }
function act(S, d, X) {
  const from = X.from, s = PG.at(S, from), g = S.g, L = live(S), now = Date.now();
  switch (d.t) {
    case 'sit': return PG.sit(S, d, X, MAX, L, (a, b) => rename(S, a, b));
    case 'bot': {
      if (!X.me) return;
      if (Number.isInteger(d.s)) { const o = S.seats[d.s]; if (!o || o.bot || X.here.has(o.id)) return; const b = X.newBot(); S.seats[d.s] = b; rename(S, o.id, b.id); S.note = `${b.name}接手了${o.name}的座位`; sync(S); return true; }
      if (L) return '这一局开始了'; if (S.seats.length >= MAX) return '座位满了'; S.seats.push(X.newBot()); PG.align(S); return true;
    }
    case 'stand': case 'kick': {
      const k = d.t === 'stand' ? s : d.s | 0; if (k < 0 || (d.t === 'kick' && !X.me)) return; const x = S.seats[k]; if (!x) return;
      const turn = L && g.cur === x.id; if (turn) nextTurn(S); PG.leave(S, k);
      if (L) { delete g.pos[x.id]; delete g.cols[x.id]; S.note = `${x.name}离开了`; if (Object.keys(g.pos).length < 2) Object.assign(S, { phase: 'seat', g: null, note: '人太少，这一局结束了' }); } sync(S);
      return true;
    }
    case 'deal': if (!X.me) return; return deal(S) || true;
    case 'end': if (!X.me) return; Object.assign(S, { phase: 'seat', g: null, turn: -1, note: '这一局取消了' }); return true;
    case 'lcfg': if (!X.me || L) return; if (typeof d.easy === 'boolean') S.cfg.easy = d.easy; return true;
    case 'roll': if (!L || g.cur !== from || g.rolled) return; roll(S, now); return true;
    case 'move': if (!L || g.cur !== from || !g.rolled || g.skip || !Number.isInteger(d.k) || d.k < 0 || d.k > 3) return; return move(S, d.k);
  }
}
function rename(S, a, b) { const g = S.g; if (!g) return; ['pos', 'cols'].forEach(k => { if (a in g[k]) { g[k][b] = g[k][a]; delete g[k][a]; } }); if (g.cur === a) g.cur = b; if (g.win === a) g.win = b; if (g.last?.id === a) g.last.id = b; }
function view(S, you) {
  const g = S.g, idx = id => S.seats.findIndex(x => x.id === id), me = S.seats[you]?.id;
  const base = { cfg: { easy: !!S.cfg.easy }, score: Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12) };
  if (!g) { const n = S.seats.length; return { ...base, pre: true, cols: S.seats.map((x, i) => n === 2 ? [0, 2][i] : i) }; }   // 还没开始：也按开局的颜色坐到各自的角，界面和对局时一样
  return { ...base, ph: S.phase, cols: S.seats.map(x => g.cols[x.id] ?? -1), pos: S.seats.map(x => g.pos[x.id] || null), cur: idx(g.cur), dice: g.dice, rolled: g.rolled, seq: g.seq || 0, wait: !!g.skip,
    mov: me && me === g.cur && g.rolled && !g.skip ? movable(S, me) : [], last: g.last && { ...g.last, s: idx(g.last.id), id: undefined }, win: g.win ? idx(g.win) : -1 };
}
/* 机器人：能撞人先撞人，其次进终点、起飞、进终点通道，否则走得最远的 */
function decide(V) {
  const g = V.g; if (V.phase !== 'play' || !g?.ph || g.cur !== V.you || g.wait) return null;
  if (!g.rolled) return { t: 'roll' };
  const kc = g.cols[V.you], mine = g.pos[V.you]; let best = null;
  for (let k = 0; k < 4; k++) {
    const path = walk(mine[k], g.dice, V.g.cfg.easy); if (!path) continue; const to = path[path.length - 1]; let sc = Math.random() * 3;
    path.forEach(r => { if (r < 1 || r > LAST) return; const a = abs(kc, r); g.pos.forEach((ps, s) => { if (s === V.you || !ps) return; ps.forEach(q => { if (q >= 1 && q <= LAST && abs(g.cols[s], q) === a) sc += 100; }); }); });
    if (to === END) sc += 60; if (mine[k] < 0) sc += 45; if (to >= HOME0 && mine[k] <= LAST) sc += 30; sc += (to - Math.max(0, mine[k])) * 1.5;
    if (mine[k] > LAST && to < mine[k]) sc -= 40;   // 终点通道里往回退
    if (!best || sc > best.sc) best = { k, sc };
  }
  return best ? { t: 'move', k: best.k } : null;
}


/* ================= 画面 ================= */
const NS = 'http://www.w3.org/2000/svg'; let uid = 0;
const sv = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
const PLANE = 'M0 -4.2 L1 -1.3 L4.2 .4 L4.2 1.6 L1 .9 L.8 3 L2 4 L2 4.6 L0 4.1 L-2 4.6 L-2 4 L-.8 3 L-1 .9 L-4.2 1.6 L-4.2 .4 L-1 -1.3 Z';
const PIPS = { 1: [[5, 5]], 2: [[3, 3], [7, 7]], 3: [[3, 3], [5, 5], [7, 7]], 4: [[3, 3], [7, 3], [3, 7], [7, 7]], 5: [[3, 3], [7, 3], [5, 5], [3, 7], [7, 7]], 6: [[3, 2.6], [7, 2.6], [3, 5], [7, 5], [3, 7.4], [7, 7.4]] };
function dice(n, size, q) { const s = sv('svg', { viewBox: '0 0 10 10', width: size, height: size, class: 'ldice', 'aria-hidden': 'true' }); sv('rect', { x: .6, y: .6, width: 8.8, height: 8.8, rx: 2, fill: '#FFFDF6', stroke: '#3A2415', 'stroke-width': .8 }, s);
  if (q) { const t = sv('text', { x: 5, y: 6.9, 'text-anchor': 'middle', 'font-size': 5.6, 'font-weight': 700, fill: '#3A2415' }, s); t.textContent = '?'; }
  (PIPS[n] || []).forEach(([x, y]) => sv('circle', { cx: x, cy: y, r: .95, fill: n === 1 ? '#E8662A' : '#3A2415' }, s)); return s; }
/* 全屏桌面的排法：棋盘尽量大；横屏时头像放左右两边，竖屏时放上下两边，各坐在自己机场那个角；
   两边头像之间的空当放状态（dockA）和按钮（dockB）。F = 桌布 {w, h, top: 按钮行下沿} */
function layout(F) {
  const W = F.w, H = F.h, top = F.top + 4, port = H > W * 1.02, ext = 60;   // ext：头像下面颜色牌、名字、请离的高度
  if (port) {
    const room = H - top - 8, av = Math.max(40, Math.min(72, Math.floor((room - (W - 12)) / 2 - ext - 8))), strip = av + ext;
    const bs = Math.max(200, Math.min(W - 12, room - strip * 2)), bx = (W - bs) / 2, gap = (room - bs - strip * 2) / 2, by = top + strip + Math.max(0, gap), sw = Math.max(av + 8, 92);
    const sx = c => c < 0 ? Math.max(sw / 2 + 2, bx + bs * 2 / G) : Math.min(W - sw / 2 - 2, bx + bs * 15 / G);
    return { port, av, bs, bx, by, seat: ([qx, qy]) => ({ x: sx(qx), y: qy < 0 ? by - 4 : by + bs + 4, cls: qy < 0 ? 'at-b' : 'at-t' }),
      dockB: { x: sw + 6, y: by - strip - Math.max(0, gap) + 2, w: W - 2 * sw - 12, h: strip + Math.max(0, gap) - 6 },
      dockA: { x: sw + 6, y: by + bs + 4, w: W - 2 * sw - 12, h: H - (by + bs + 4) - 4 } };
  }
  const room = H - top - 8, av = Math.max(40, Math.min(84, Math.floor((room - 110) / 2 - ext))), seatH = av + ext, sw = Math.max(av + 10, 112);
  const bs = Math.max(200, Math.min(room, W - 2 * Math.max(sw + 16, 176))), bx = (W - bs) / 2, by = top + (room - bs) / 2;
  const dh = bs - 2 * seatH - 16;
  return { port, av, bs, bx, by, seat: ([qx, qy]) => ({ x: qx < 0 ? bx / 2 : W - bx / 2, y: qy < 0 ? by : by + bs, cls: qy < 0 ? 'at-t' : 'at-b' }),
    dockA: { x: 6, y: by + seatH + 8, w: bx - 12, h: dh }, dockB: { x: W - bx + 6, y: by + seatH + 8, w: bx - 12, h: dh } };
}
function board(V, h) {
  const g = V.g, F = h.felt, w = h.mk('div', 'lboard');
  let bs, bx, by; if (F.ly) ({ bs, bx, by } = F.ly); else { bs = Math.max(200, Math.floor(Math.min(F.w - 260, F.h - F.top - 16))); bx = (F.w - bs) / 2; by = F.top + 8 + Math.max(0, (F.h - F.top - 16 - bs) / 2); }
  w.style.width = w.style.height = bs + 'px'; w.style.left = bx + 'px'; w.style.top = by + 'px';
  const s = sv('svg', { viewBox: '-.25 -.25 17.5 17.5', width: '100%', height: '100%', role: 'img', 'aria-label': '飞行棋棋盘' }); w.append(s);
  const ink = '#3A2415', paper = '#FFFDF6', fid = 'lwob' + (++uid);
  /* 画风：色块像剪纸平涂，稍微错开；深棕线略抖、有粗细，每条边只画一笔 */
  const df = sv('defs', {}, s), fl = sv('filter', { id: fid, x: -.05, y: -.05, width: 1.1, height: 1.1, filterUnits: 'objectBoundingBox' }, df);
  sv('feTurbulence', { type: 'fractalNoise', baseFrequency: .55, numOctaves: 2, seed: 7, result: 'n' }, fl); sv('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: .16, xChannelSelector: 'R', yChannelSelector: 'G' }, fl);
  sv('rect', { x: -.15, y: -.15, width: 17.3, height: 17.3, rx: .5, fill: '#FFF1D6' }, s);
  sv('rect', { x: .25, y: .25, width: 16.5, height: 16.5, rx: .35, fill: 'none', stroke: '#C98F45', 'stroke-width': .05, 'stroke-dasharray': '.22 .16', opacity: .7 }, s);
  const gF = sv('g', { transform: 'translate(.07 .05)' }, s), gL = sv('g', { filter: `url(#${fid})`, fill: 'none', stroke: ink, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, s);
  const shp = (tag, at, fill, sw = .07, line = true) => { sv(tag, { ...at, fill }, gF); if (line) sv(tag, { ...at, 'stroke-width': sw }, gL); };
  const dot = (cx, cy, r, fill = paper) => { sv('circle', { cx, cy, r, fill }, gF); sv('circle', { cx: cx - .03, cy: cy - .02, r, 'stroke-width': .05 }, gL); };
  sv('rect', { x: -.1, y: -.12, width: 17.22, height: 17.2, rx: .5, 'stroke-width': .14 }, gL);
  const used = g.cols ? new Set(g.cols.filter(k => k >= 0)) : new Set([0, 1, 2, 3]), P = (pts, k) => pts.map(p => rot(p, k).join(' ')).join(' L');
  for (let k = 0; k < 4; k++) {   // 机场（带一圈手缝针脚）和起飞点
    const on = used.has(k), [ax, ay] = rot([0, 13], k), [bx2, by2] = rot([4, 17], k), x0 = Math.min(ax, bx2), y0 = Math.min(ay, by2);
    shp('rect', { x: x0 + .12, y: y0 + .12, width: 3.76, height: 3.76, rx: .45 }, on ? COL[k] : '#E6DCC6', .11);
    sv('rect', { x: x0 + .42, y: y0 + .42, width: 3.16, height: 3.16, rx: .3, fill: 'none', stroke: on ? paper : '#FFFDF6', 'stroke-width': .06, 'stroke-dasharray': '.2 .16', opacity: .85 }, gF);
    HANG.forEach(p => { const [cx, cy] = rot(p, k); dot(cx, cy, .7, on ? paper : '#F3EBDA'); });
    sv('path', { d: `M${P(PAD, k)}Z`, fill: on ? TINT[k] : '#EFE6D3' }, gF);
    sv('path', { d: `M${P(PAD, k)}Z`, stroke: on ? COL[k] : '#CFC3A8', 'stroke-width': .09, 'stroke-dasharray': '.2 .15' }, gL);
    const [px, py] = rot([4.62, 16.38], k); sv('path', { d: PLANE, transform: `translate(${px} ${py}) rotate(${k * 90 + 45}) scale(.07)`, fill: on ? COL[k] : '#CFC3A8', opacity: .55 }, s);
  }
  TRACK.forEach((t, a) => { shp('path', { d: pathOf(t.d) }, COL[a % 4]); dot(t.c[0], t.c[1], .33); });
  for (let k = 0; k < 4; k++) {   // 终点通道：从边上指向中心的箭头
    shp('path', { d: `M${P([[8, 15], [9, 15], [9, 10.6], [9.55, 10.6], [8.5, 8.5], [7.45, 10.6], [8, 10.6]], k)}Z` }, COL[k]);
    for (let j = 0; j < 5; j++) { const [cx, cy] = cell(k, HOME0 + j); dot(cx, cy, .31); }
    const [ex, ey] = cell(k, END); dot(ex, ey, .29);
  }
  for (let k = 0; k < 4; k++) {   // 飞行线：自己颜色的飞行格直线飞到对面，穿过别人的终点通道
    const [fx, fy] = TRACK[abs(k, FLY)].c, [tx, ty] = TRACK[abs(k, FLYTO)].c, dx = Math.sign(tx - fx) * .42, dy = Math.sign(ty - fy) * .42;
    sv('path', { d: `M${fx + dx} ${fy + dy} L${tx - dx * 1.2} ${ty - dy * 1.2}`, fill: 'none', stroke: ink, 'stroke-width': .2, 'stroke-dasharray': '.3 .24', 'stroke-linecap': 'round', opacity: .9 }, s);
    sv('path', { d: `M${fx + dx} ${fy + dy} L${tx - dx * 1.2} ${ty - dy * 1.2}`, fill: 'none', stroke: COL[k], 'stroke-width': .11, 'stroke-dasharray': '.3 .24', 'stroke-linecap': 'round' }, s);
    const ang = Math.atan2(ty - fy, tx - fx) * 180 / Math.PI;
    sv('path', { d: 'M.3 0 L-.22 -.24 L-.22 .24 Z', transform: `translate(${tx - dx} ${ty - dy}) rotate(${ang})`, fill: COL[k], stroke: ink, 'stroke-width': .05, 'stroke-linejoin': 'round' }, s);
    sv('path', { d: PLANE, transform: `translate(${fx} ${fy}) rotate(${ang + 90}) scale(.065)`, fill: ink, opacity: .6 }, s);
  }
  if (g.pos) {
    hopNote(V);
    const at = new Map(), mv = new Set(V.you >= 0 && g.cur === V.you ? g.mov : []), lastTo = g.last && g.last.to != null ? g.last : null;
    g.pos.forEach((ps, si) => { if (!ps) return; ps.forEach((r, k) => { const p = cell(g.cols[si], r, k), key = r < 0 ? `h${si}${k}` : p.join(); if (!at.has(key)) at.set(key, []); at.get(key).push({ si, k, r, p }); }); });
    at.forEach(list => list.forEach((q, i) => {
      const n = list.length, off = n > 1 ? (i - (n - 1) / 2) * .3 : 0, [x, y] = q.p, mine = q.si === V.you && mv.has(q.k), big = q.r < 0 ? .13 : .095;
      const gp = sv('g', { class: 'lp' + (mine ? ' mv' : '') + (lastTo && lastTo.s === q.si && lastTo.k === q.k ? ' lastp' : ''), transform: `translate(${x + off} ${y - Math.abs(off) * .3})` }, s);
      if (mine) { sv('circle', { r: q.r < 0 ? .78 : .56, class: 'lring', fill: 'none', stroke: ink, 'stroke-width': .14 }, gp); gp.setAttribute('tabindex', '0'); gp.setAttribute('role', 'button'); gp.setAttribute('aria-label', `走第 ${q.k + 1} 架飞机`); const go = e => { e.stopPropagation(); h.ask({ t: 'move', k: q.k }); }; gp.addEventListener('click', go); gp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); }); }
      sv('path', { d: PLANE, transform: `rotate(${g.cols[q.si] * 90}) scale(${big})`, fill: COL[g.cols[q.si]], stroke: ink, 'stroke-width': .8, 'stroke-linejoin': 'round' }, gp);
      if (hop && hop.s === q.si && hop.k === q.k) hopPlay(gp, hop, [x + off, y - Math.abs(off) * .3]);
    }));
  }
  return w;
}
/* 飞机一格一格跳过去：看得清走了几格（起飞点和第一格只有一个角相连，中间那个三角是别人的格子，不算） */
let hopSeq = null, hop = null; const HOP = 160;
function hopNote(V) {
  const g = V.g, l = g.last, key = V.gid + ':' + g.seq; if (hopSeq === null) { hopSeq = key; return; } if (key === hopSeq) return; hopSeq = key;
  if (!l || l.k == null || l.to == null) return; const k = g.cols[l.s]; if (k == null || k < 0) return;
  const pts = []; if (l.from < 0) pts.push(cell(k, -1, l.k), cell(k, 0));
  else { let p = l.from, dir = 1; pts.push(cell(k, p)); for (let i = 0; i < l.roll; i++) { if (p >= END) dir = -1; p += dir; pts.push(cell(k, p)); } const w = walk(l.from, l.roll); (w || []).slice(1).forEach(r => pts.push(cell(k, r))); }
  hop = { s: l.s, k: l.k, pts, at: Date.now() };
}
function hopPlay(gp, H, end) {
  const n = H.pts.length - 1, dur = n * HOP, el = Date.now() - H.at; if (n < 1 || el >= dur || !gp.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const P = H.pts.map((p, i) => i === n ? end : p), kf = []; P.forEach((p, i) => { if (i) { const a = P[i - 1]; kf.push({ transform: `translate(${(a[0] + p[0]) / 2}px, ${(a[1] + p[1]) / 2 - .35}px) scale(1.25)`, offset: (i - .5) / n }); } kf.push({ transform: `translate(${p[0]}px, ${p[1]}px)`, offset: i / n }); });
  try { const a = gp.animate(kf, { duration: dur, easing: 'linear' }); a.currentTime = el; } catch {}
}
function center(V, h) {
  const g = V.g, box = h.mk('div', 'pgc'); if (!g.ph) return box;
  if (g.ph === 'over') { box.append(h.mk('p', 'pgbig good', `${h.nm(g.win)}赢了`)); }
  return box;
}
function panel(V, h) {
  const g = V.g, w = h.mk('div', 'pgcard ludo');
  if (!g.ph) { w.append(h.mk('p', 'pgsub', V.you >= 0 ? '等裁判开始。人不够可以让裁判加机器人' : '点座位旁边的 + 坐下')); return w; }
  if (V.you >= 0) {
    const k = g.cols[V.you], row = h.mk('div', 'lrow'), tag = h.mk('span', 'lcol', `你是${CN[k]}`); tag.style.setProperty('--c', COL[k]);
    const home = (g.pos[V.you] || []).filter(r => r === END).length; row.append(tag, h.mk('span', 'pgsub', `到终点 ${home}/4`)); w.append(row);
  } else w.append(h.mk('p', 'pgsub', '你在旁观'));
  if (V.note) w.append(h.mk('p', 'pgsub lnote', V.note));
  return w;
}
/* 新的一掷/一步：放音效；刚掷完的 0.65 秒骰子翻滚 */
let seen = null, rollAt = 0;
function events(V, h) {
  const g = V.g, key = V.gid + ':' + g.seq; if (seen === null || !seen.startsWith(V.gid + ':')) { seen = key; return; } if (seen === key) return; seen = key;
  const l = g.last; if (!l) return;
  if (l.k == null) { rollAt = Date.now(); h.sfx?.('dice'); return; }
  h.sfx?.('hop', l.from < 0 ? 1 : l.roll); if (l.fly) setTimeout(() => h.sfx?.('fly'), Math.min(l.roll, 8) * 160); else if (l.jump) setTimeout(() => h.sfx?.('jump'), Math.min(l.roll, 8) * 160);
}
function dieShow(n, size) {
  const left = 650 - (Date.now() - rollAt); if (left <= 0) return dice(n, size);
  const w = document.createElement('span'); w.className = 'ldroll'; w.append(dice(1 + Math.floor(Math.random() * 6), size));
  const iv = setInterval(() => { if (!w.isConnected) return clearInterval(iv); w.replaceChildren(dice(1 + Math.floor(Math.random() * 6), size)); }, 75);
  setTimeout(() => { clearInterval(iv); w.classList.add('done'); w.replaceChildren(dice(n, size)); }, left);
  return w;
}
function actions(V, h) {
  const g = V.g, out = []; if (!g.ph || g.ph !== 'play') return out; events(V, h); const mine = g.cur === V.you && V.you >= 0;
  if (!mine) { const t = h.mk('span', 'kwhat lturn', g.cur >= 0 ? `轮到${h.nm(g.cur)}` : ''); if (g.cur >= 0 && g.cols[g.cur] >= 0) t.style.setProperty('--c', COL[g.cols[g.cur]]); out.push(t); if (g.dice) out.push(dieShow(g.dice, 30)); return out; }
  if (!g.rolled) { const b = h.B('掷骰子', () => h.ask({ t: 'roll' }), 'primary lroll'); b.prepend(dice(0, 26, true)); out.push(b); }
  else if (g.wait) out.push(dieShow(g.dice, 30), h.mk('span', 'kwhat', '这次走不了'));
  else out.push(dieShow(g.dice, 30), h.mk('span', 'kwhat', '点一架亮起来的飞机'));
  return out;
}
function seat(V, s) {
  const g = V.g; if (!g.ph || !g.cols) return null; const k = g.cols[s]; if (k < 0) return null;
  return { tag: g.win === s ? '赢了' : CN[k], cls: 'lseat lc' + k, click: null };
}
/* 有颜色以后，每个人（包括自己）坐到自己机场那个角：橙左下、黄左上、绿右上、蓝右下 */
function seatPos(V, s) { const g = V.g; if (!g.cols || g.cols[s] < 0) return null; return [[-1, 1], [-1, -1], [1, -1], [1, 1]][g.cols[s]]; }
const turnMsg = V => { const g = V.g; return g?.ph === 'play' && g.cur === V.you && V.you >= 0 && !g.rolled ? '轮到你掷骰子了' : ''; };
function cfgUI(V, h) {
  return [h.mk('p', 'kl2', '2 到 4 人，人不够可以加机器人。掷到 6 起飞，落在自己颜色的格子往前跳，落在飞行格沿虚线飞过去，撞到别人的飞机就把它送回机场。'),
    h.row('起飞', h.check(V.g.cfg.easy, '掷到 5 或 6 都能起飞', v => h.ask({ t: 'lcfg', easy: v }), V.phase === 'play'))];
}
const RULES = [
  { h: '怎么玩', p: ['每人 4 架飞机停在自己颜色的机场。轮到你就掷骰子，再点一架亮起来的飞机走。', '掷到 6 才能飞到起飞点（设置里可以改成 5、6 都能起飞）。掷到 6 走完还能再掷一次，连续三个 6 这轮作废。'] },
  { h: '跳和飞', p: ['落在和自己飞机同色的格子，往前跳到下一个同色格。', '落在自己的飞行格（画着小飞机、连着虚线的格子），沿虚线飞 12 格；虚线穿过的那条终点通道上如果停着别人的飞机，也会被撞回机场。'] },
  { h: '撞机', p: ['落在别人飞机所在的格子，把那些飞机都撞回它们的机场。起飞点和终点通道里是安全的。'] },
  { h: '回家', p: ['绕一圈后从自己颜色的箭头进终点通道，要正好走到中心的终点，多出来的步数往回退。', '先把 4 架飞机都送到终点的人赢。'] },
];
return { MIN, MAX, ACTS, title: '飞行棋', bots: true, enter, act, rename, view, tick, decide, board, layout, center, panel, actions, seat, seatPos, turnMsg, cfgUI, RULES, walk, startLabel: '开始', minText: `至少 ${MIN} 人（可以加机器人）` };
})();
