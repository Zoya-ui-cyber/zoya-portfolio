(() => {
'use strict';
const K = window.KAIROS, $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const S = 100, MX = .8, MY = 2.3, KEY = 'kairos-room-v1', NICK = 'kairos-nick';
const FLOORS = { plank: '浅木板', plankV: '竖木板', deck: '深木板', terrazzo: '水磨石', checker: '绿格', tile: '橙砖', dots: '十字花', stripe: '绿条纹', cream: '奶油', tatami: '榻榻米', mosaic: '马赛克', grass: '草地' };
const DEF = Object.fromEntries(K.items.map(i => [i.id, i]));
/* 2026-12-31 两套户型：flat 大平层、small 原来的房子。K 上的 svg/rooms/walls/walk/layout… 跟着当前户型换 */
const MAPS = K.maps, LF = MAPS.flat.layout;
/* 2027-01 原来的房子改成小洋房：房子整体平移 HX，外面加了院子。L0 = 原来 59 件的旧坐标，旧的升级步骤都按旧坐标做，最后 r=9 再整体平移 */
const HX = MAPS.small.offset || [0, 0], SMALL_N = 59, WB_N = 144, L0 = MAPS.small.layout.slice(0, SMALL_N).map((o, k) => { const q = MAPS.small.hist?.[0]?.[k] || o; return { ...o, x: +(q.x - HX[0]).toFixed(3), y: +(q.y - HX[1]).toFixed(3) }; });   // 新户型后按 r=12 的默认位置算
const toHouse = list => (list || []).forEach(o => { o.x = +(o.x + HX[0]).toFixed(3); o.y = +(o.y + HX[1]).toFixed(3); });
const mapOf = r => MAPS[r?.map] ? r.map : 'small';
Object.assign(K, MAPS.flat);
const art = d => d.src || 'assets/furniture/' + d.file;
const copy = o => JSON.parse(JSON.stringify(o));
const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/* ---------- 房间数据 ---------- */
let doors = {}, lights = {}, walkNow = null;
/* 楼层：每人自己记在几楼（FL 0 一楼 / 1 二楼）。二楼是小洋房的一部分，布置存在 room.up，地图用 MAPS.up */
let FL = 0;
const upFresh = () => ({ items: copy(MAPS.up.layout), floors: {}, walls: {} });
const mapKey = () => FL && mapOf(room) === 'small' ? 'up' : mapOf(room), fam = id => id === 'up' ? 'small' : id;
const RM = () => mapKey() === 'up' ? (room.up ||= upFresh()) : room;   // 现在看到的这一层的布置
let seq = Date.now(), night = load('kairos-night') === '1';   // 白天/夜晚：每人自己记，有人切换时同步给房间里的人
const uid = () => 'u' + (seq++).toString(36);
const fresh = (map = 'flat') => ({ map, items: copy(MAPS[map].layout), floors: {}, walls: {}, v: 2, r: 18 });
function initial() {
  try { const s = JSON.parse(load(KEY)); if (s && Array.isArray(s.items)) { s.items = s.items.filter(o => DEF[o.id]); Object.values(s.other || {}).concat(s.up || []).forEach(m => m.items = (m.items || []).filter(o => DEF[o.id])); s.floors ||= {}; s.walls ||= {}; return s; } } catch {}
  const base = fresh();
  // 首次进入：沿用小样页里拖过的布置
  try {
    const p = JSON.parse(load('kairos-sample-v5'));
    if (p && Array.isArray(p.items)) {
      const pool = K.layout.filter(o => o.url), used = new Set();
      const items = p.items.filter(o => DEF[o.id]).map(o => {
        const n = { uid: uid(), id: o.id, x: o.x, y: o.y, f: o.f };
        const b = pool.find(q => q.id === o.id && !used.has(q.id));
        if (b) { used.add(b.id); Object.assign(n, { name: b.name, url: b.url, open: b.open }); }
        return n;
      });
      return { items, floors: p.floors || {}, walls: p.walls || {} };
    }
  } catch {}
  return base;
}
let room = initial();
// 旧存档补上音乐角音响的默认链接（只补一次）
if (!room.v) { room.v = 2; if (!room.items.some(o => o.id === 'speaker' && o.url)) { const q = L0.find(o => o.id === 'speaker' && o.url), n = room.items.filter(o => o.id === 'speaker').sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]; if (n) Object.assign(n, { name: q.name, url: q.url, open: q.open }); } }
room.v = 2;
if (!room.r) {   // 2026-11-23 默认绑定更新，只改没动过的
  room.r = 1;
  room.items.forEach(o => {
    if (o.url === 'content/video.html') o.url = 'https://www.bilibili.com/';
    if (o.url === 'content/design.html') { delete o.url; delete o.name; }
    if (o.id === 'coatrack' && !o.url) Object.assign(o, { name: '衣帽架', url: 'https://www.asos.com/', open: 'embed' });
  });
}
if (room.r < 2) {   // 加入平板、手机，笔记本改正面、椅子转到桌前；只动没挪过的
  room.r = 2; const near = (o, x, y) => Math.hypot(o.x - x, o.y - y) < .02, has = id => room.items.some(o => o.id === id), def = id => L0.find(o => o.id === id);
  const go = (id, x, y, f) => room.items.filter(o => o.id === id && near(o, x, y)).forEach(f);
  go('workchair', 2.2, 2.95, o => { const d = def('workchair_back'); Object.assign(o, { id: 'workchair_back', x: d.x, y: d.y }); });
  go('laptop', 2.2, 3.28, o => o.y = 3.5); go('mug', 2.85, 3.2, o => { o.x = 2.95; o.y = 3.15; }); go('books', 1.75, 3.25, o => { o.x = 3.15; o.y = 3.5; });
  go('book', 9.55, 2.05, o => { o.x = 9.4; o.y = 2.1; }); go('book', 12.85, 3.95, o => { o.x = 13.1; o.y = 4.05; }); go('mug', 13.4, 3.85, o => { o.x = 13.5; o.y = 3.8; });
  for (const id of ['tablet', 'phone']) if (!has(id) && def(id)) room.items.push({ ...copy(def(id)), uid: 'n' + id });
}
/* 2026-12-25 牌桌：没设过牌桌的房间，把餐厅的圆餐桌设成牌桌（只做一次，房主可改回） */
function cardsDefault(r) {
  if ((r.r | 0) < 3) { r.r = 3; cardsTea(r); }
  if ((r.r | 0) < 6) { r.r = 6; cardsSet(r); }
  if ((r.r | 0) < 7) { r.r = 7; r.map ||= 'small'; }   // 旧存档留在原来的房子，房主可以在编辑里换户型
  if ((r.r | 0) < 8) { r.r = 8; cardsRead(r.map === 'flat' ? r : null); cardsRead(r.other?.flat); }
  if ((r.r | 0) < 9) { r.r = 15; if (mapOf(r) === 'small') { toHouse(r.items); toNew(r.items); houseExtras(r); } if (r.other?.small) { toHouse(r.other.small.items); toNew(r.other.small.items); houseExtras(r.other.small); } }   // 搬进小洋房：家具跟着房子平移，院子里补上树和花
  if ((r.r | 0) < 15) { const v = r.r | 0; r.r = 15; for (const x of [mapOf(r) === 'small' ? r : null, r.other?.small]) if (x) houseSync(x, v); }   // 2027-01 栅栏两侧灌木改成两排；新户型：家具跟着房间搬
  if ((r.r | 0) < 16) { r.r = 16; for (const x of [mapOf(r) === 'small' ? r : null, r.other?.small]) if (x) { const e = x.items.find(o => o.id === 'easel' && Math.abs(o.x - 9.55) < .05 && Math.abs(o.y - 4.2) < .05); if (e) { e.x = 10.75; e.y = 8.45; } houseExtras(x, WB_N, x.items); } }   // 2027-01 工作区加白板，画架挪到音乐角
  if ((r.r | 0) < 17) { r.r = 17; for (const x of [mapOf(r) === 'small' ? r : null, r.other?.small]) if (x) houseExtras(x, 145, x.items); }   // 2027-01 院门口的邮箱、路边的邮筒
  if ((r.r | 0) < 18) { r.r = 18; for (const x of [mapOf(r) === 'small' ? r : null, r.other?.small]) if (x) houseExtras(x, 147, x.items); }   // 2027-01 茶几右边的 KTV 话筒
  if (!r.up && MAPS.up) r.up = upFresh();   // 2027-01 二楼
  return r;
}
function cardsTea(r) {
  if (!r.items.some(o => o.open === 'cards')) { const t = r.items.filter(o => o.id === 'teatable' && !o.url).sort((a, b) => Math.hypot(a.x - 9.35, a.y - 6.95) - Math.hypot(b.x - 9.35, b.y - 6.95))[0]; if (t) { t.open = 'cards'; t.name ||= '牌桌'; } }
}
/* 2026-12-26 方牌桌：沙发还在默认位置的房间，把沙发和前面的圆凳换成方牌桌 + 四个坐墩；圆餐桌如果是自动设的牌桌就改回去 */
function cardsSet(r) {
  const at = (o, id, x, y) => o.id === id && Math.abs(o.x - x) < .05 && Math.abs(o.y - y) < .05, mine = o => o.id === 'cardtable' || o.id.startsWith('pouf_');
  const OLD = { cardtable: [6.55, 2.39], pouf_yellow: [6.55, 1.335], pouf_orange: [5.92, 1.985], pouf_cream: [7.18, 1.985], pouf_green: [6.55, 2.665] };   // 上一版（r=4）的默认位置
  if (r.items.some(o => o.id === 'cardtable')) {
    const NEW = L0.find(q => q.id === 'cardtable');
    if (!r.items.some(o => at(o, 'cardtable', ...OLD.cardtable) || at(o, 'cardtable', NEW.x, NEW.y))) return;   // 牌桌被挪过，不动
    r.items.filter(o => mine(o) && OLD[o.id] && at(o, o.id, ...OLD[o.id])).forEach(o => { const d = L0.find(q => q.id === o.id); o.x = d.x; o.y = d.y; });
  } else {
    if (!r.items.some(o => at(o, 'sofa', 6.5, 1.5))) return;
    r.items = r.items.filter(o => !at(o, 'sofa', 6.5, 1.5) && !at(o, 'stool', 6.5, 2.75));
    const used = new Set(r.items.map(o => o.uid));
    L0.filter(mine).forEach(o => { const n = copy(o); if (used.has(n.uid)) n.uid = uid(); r.items.push(n); });
    const t = r.items.find(o => o.id === 'teatable' && o.open === 'cards' && o.name === '牌桌' && !o.url); if (t) { delete t.open; delete t.name; }
  }
  r.items = r.items.filter(o => !at(o, 'armchair', 5.25, 3));   // 单人沙发去掉（家具库里还有）
  r.items.filter(o => at(o, 'pouf', 7.95, 2.6)).forEach(o => { o.x = 7.75; });
  if (!r.items.some(o => o.id === 'rug_card')) { const n = copy(L0.find(q => q.id === 'rug_card')); if (r.items.some(o => o.uid === n.uid)) n.uid = uid(); r.items.push(n); }   // 牌桌下的地毯
}
/* 2026-12-31 大平层客厅的阅读桌（还在默认位置的）换成第二张牌桌 + 四个坐墩 + 地毯；书桌上的小东西一起收走 */
function cardsRead(r, add) {
  if (!r?.items) return; const at = (o, id, x, y) => o.id === id && Math.abs(o.x - x) < .05 && Math.abs(o.y - y) < .05;
  if (!add && !r.items.some(o => at(o, 'readtable', 2.5, 8))) return;
  r.items = r.items.filter(o => !at(o, 'readtable', 2.5, 8) && !at(o, 'chair', 2.5, 7.05) && !at(o, 'tablet', 2.1, 7.45) && !at(o, 'book', 2.65, 7.55) && !at(o, 'mug', 3.05, 7.3));
  const fresh = LF.filter(o => (o.id === 'cardtable' || o.id.startsWith('pouf_') || o.id === 'rug_card') && o.x < 4 && o.y > 6), used = new Set(r.items.map(o => o.uid));
  fresh.forEach(o => { if (r.items.some(q => at(q, o.id, o.x, o.y))) return; const n = copy(o); if (used.has(n.uid)) n.uid = uid(); r.items.push(n); });
}
/* 小洋房院子里的树、花（默认布置第 60 件起），老存档补上 */
/* 2027-01 新户型：旧小洋房（r≤12）每个房间 → 新房间。没动过的默认家具直接放到新默认位置，其余按房间整体平移 */
const ZN = [['work', [7.8, 3.2, 12.4, 7.2], [7.8, 6, 10.8, 10]], ['media', [12.4, 2, 18.8, 7.2], [12, 2, 19, 7]], ['tea', [15.2, 7.2, 18.8, 9.6], [16, 7, 22.2, 10]],
  ['read', [18.8, 3.8, 22.2, 8.6], [19, 2, 22.2, 7]], ['music', [8.6, 7.2, 12.7, 9.8], [7.8, 2, 12, 6]], ['entry', [12.7, 7.2, 15.2, 10.8], [10.8, 7, 16, 10]]];
const inZ = (o, b) => o.x >= b[0] && o.x <= b[2] && o.y >= b[1] - (DEF[o.id]?.layer === 'wall' ? 1.7 : 0) && o.y <= b[3];
const near2 = (o, q) => q && o.id === q.id && Math.abs(o.x - q.x) < .05 && Math.abs(o.y - q.y) < .05;
/* 2027-01-02 用户草图户型（r=14）：r13 的房间 → 新房间 */
const ZN2 = [['work', [7.8, 6, 10.8, 10], [7.8, 2, 11.6, 5.2]], ['read', [19, 2, 22.2, 7], [11.6, 2, 15, 5.2]], ['music', [7.8, 2, 12, 6], [7.8, 7, 11.2, 10]],
  ['media', [12, 2, 19, 7], [15, 6.5, 22.2, 10]], ['entry', [10.8, 7, 16, 10], [11.2, 7, 15, 10]], ['tea', [16, 7, 22.2, 10], [15, 2, 22.2, 6.5]]];
const HIST = MAPS.small.hist || [], STEPS = [{ P: HIST[0] || [], N: HIST[1] || [], Z: ZN }, { P: HIST[1] || [], N: HIST[2] || [], Z: ZN2 }, { P: HIST[2] || [], N: MAPS.small.layout, Z: [] }];   // r12→r13→r14→r15（r15 只是微调位置）
function step(items, { P, N, Z }) {
  const used = new Set(), cl = (v, a, b) => +Math.min(b, Math.max(a, v)).toFixed(3);
  items.forEach(o => {
    const k = P.findIndex((q, i) => !used.has(i) && near2(o, q));
    if (k >= 0 && N[k]?.id === o.id) { used.add(k); o.x = N[k].x; o.y = N[k].y; return; }
    const z = Z.find(z => inZ(o, z[1])), wall = DEF[o.id]?.layer === 'wall';
    if (z) { const [a, b] = [z[1], z[2]], hw = Math.min(1.4, (o.w || DEF[o.id]?.w || .4) / 2) + .05; o.x = cl(o.x - a[0] + b[0], b[0] + hw, b[2] - hw); o.y = cl(o.y - a[1] + b[1], b[1] - (wall ? 1.6 : -.3), b[3] - .1); }
    else if (o.y > 10.2) { o.x = cl(o.x, 8, 22); o.y = cl(o.y, 10.7, 12.8); }   // 前院里的东西留在前院
  });
}
function unstep(items, { P, N, Z }) {
  const used = new Set();
  items.forEach(o => {
    const k = N.findIndex((q, i) => !used.has(i) && near2(o, q));
    if (k >= 0 && P[k]?.id === o.id) { used.add(k); o.x = P[k].x; o.y = P[k].y; return; }
    if (k >= P.length) { used.add(k); o.x = -99; return; }   // 新户型才有的默认家具（厨房、吧台、会议椅）：大平层自己有，不带过去
    const z = Z.find(z => inZ(o, z[2])); if (z) { o.x = +(o.x - z[2][0] + z[1][0]).toFixed(3); o.y = +(o.y - z[2][1] + z[1][1]).toFixed(3); }
  });
}
const toNew = (items, from = 12) => STEPS.forEach((s, i) => { if (from <= 12 + i) step(items, s); });   // r12→r13→r14
const toOld = items => [2, 1, 0].forEach(i => unstep(items.filter(o => o.x > -50), STEPS[i]));   // 换去大平层前一步步换回 r12 坐标   // 换去大平层前先换回 r12 坐标
/* 院子里零散的灌木换成两排：删掉旧位置上没动过的，再补上新布置里没有的 */
const OLD_BUSH = [["bush",7.1,12.45],["bush",7,6.6],["bush",7,3.4],["flowers",23,8.4],["bush",23,4.2],["bush",6.95,5],["flowers",7.05,7.95],["bush",7.4,9.3],["flowers",7.1,10.9],["bush",23.05,5.85],["bush",22.95,7.35],["bush",23,10.1],["flowers",23.1,11.3],["bush",5.85,2.6],["bush",5.8,5.7],["flowers",5.9,8.6],["bush",5.85,10.6],["bush",24.15,3.1],["bush",24.2,6.3],["flowers",24.1,9],["bush",24.2,11],["bush",6.95,1.7],["bush",6.95,4.2],["flowers",7,5.8],["bush",6.95,11.8],["bush",23.05,1.9],["flowers",23,3],["bush",23.05,6.6],["bush",23,9.3],["bush",23.05,11.9],["bush",5.85,1.2],["bush",5.8,4.1],["bush",5.85,7.2],["bush",5.8,9.5],["flowers",5.9,12.2],["bush",24.15,1.5],["flowers",24.1,4.7],["bush",24.2,7.6],["bush",24.15,12.3]];
function houseSync(r, v = 12) {
  const at = (o, id, x, y) => o.id === id && Math.abs(o.x - x) < .05 && Math.abs(o.y - y) < .05;
  if (v < 12) r.items = r.items.filter(o => !OLD_BUSH.some(([id, x, y]) => at(o, id, x, y)));
  toNew(r.items, v);
  houseExtras({ items: r.items }, SMALL_N, r.items);
}
function houseExtras(r, from = SMALL_N, skipHave) { const used = new Set(r.items.map(o => o.uid)); MAPS.small.layout.slice(from).forEach(o => { if (skipHave && skipHave.some(q => q !== o && q.id === o.id && Math.abs(q.x - o.x) < .05 && Math.abs(q.y - o.y) < .05)) return; const n = copy(o); if (used.has(n.uid)) n.uid = uid(); r.items.push(n); }); }
/* 第一次从原来的房子换到大平层：家具按区域整体平移到新房间；还在旧默认位置的直接放到新默认位置 */
function bigFlat(r) {
  toOld(r.items); r.items.forEach(o => { o.x = +(o.x - HX[0]).toFixed(3); o.y = +(o.y - HX[1]).toFixed(3); });   // 先换回原来房子的坐标
  r.items = r.items.filter(o => o.x > -.6 && o.x < 15 && o.y > -2.5 && o.y < 9.3);   // 院子里的树、花不带去大平层
  const near = (o, q) => Math.abs(o.x - q.x) < .05 && Math.abs(o.y - q.y) < .05, used = new Set();
  r.items.forEach(o => {
    const k = L0.findIndex((q, i) => !used.has(i) && q.id === o.id && near(o, q));
    if (k >= 0 && LF[k]?.id === o.id) { used.add(k); o.x = LF[k].x; o.y = LF[k].y; return; }
    const z = K.zones.find(z => o.x >= z.box[0] && o.x <= z.box[2] && o.y >= z.box[1] - 1.6 && o.y <= z.box[3]) || K.zones[1], c = z.clamp;
    o.x = +Math.min(c[2], Math.max(c[0], o.x + z.d[0])).toFixed(3); o.y = +Math.min(c[3], Math.max(c[1] - (DEF[o.id]?.layer === 'wall' ? 1.4 : 0), o.y + z.d[1])).toFixed(3);
  });
  const fl = {}, map = { work: 'study', media: 'living', tea: 'dining', music: 'music', entry: 'entry', deck: 'deck', read: 'tea' };
  Object.entries(r.floors || {}).forEach(([k, v]) => { const n = map[k] || (k in MAPS.flat.rooms ? k : null); if (n) fl[n] = v; });
  r.floors = fl; r.walls = r.walls?.[0] ? { 2: r.walls[0] } : {};
  LF.slice(L0.length).forEach(o => r.items.push({ ...copy(o), uid: uid() }));   // 大平层才有的：厨房、卫生间、和室、院子
  cardsRead(r, true);   // 客厅第二张牌桌
}
function switchMap(id) {   // 在草稿上换户型；另一套的布置收在 other 里，换回来还在
  const cur = mapOf(room); if (cur === id || !MAPS[id]) return; FL = 0;
  room.other ||= {}; room.other[cur] = { items: room.items, floors: room.floors, walls: room.walls };
  let n = room.other[id]; delete room.other[id];
  if (!n) { if (id === 'flat') { n = copy(room.other[cur]); bigFlat(n); } else n = { items: copy(MAPS[id].layout), floors: {}, walls: {} }; }
  Object.assign(room, { map: id, items: n.items, floors: n.floors || {}, walls: n.walls || {} });
}
const freshRoom = () => cardsDefault(fresh());
room = cardsDefault(room);
// 当前显示（编辑时是草稿）
let saved = copy(room), hist = [], sel = null, view = 'home';

/* ---------- 场景 ---------- */
const wrap = $('stageWrap');
wrap.insertAdjacentHTML('afterbegin', '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
const svg = wrap.querySelector('svg'); svg.id = 'stage';
const layer = document.createElementNS(NS, 'g'), baseFill = {}, V = { x: 0, y: 0, z: 1 };
let curMap = null, FW = 1, FH = 1, ZMAX = 1, NW = 0, WI = [];
function mount(id) {
  const first = !curMap, same = curMap && fam(curMap) === fam(id); curMap = id; Object.assign(K, MAPS[id]);
  const t = document.createElement('div'); t.innerHTML = K.svg; const src = t.querySelector('svg');
  svg.replaceChildren(...src.childNodes); svg.setAttribute('viewBox', src.getAttribute('viewBox'));
  const defs = svg.querySelector('defs');
  defs.insertAdjacentHTML('beforeend', '<radialGradient id="glow"><stop offset="0" stop-color="#FFD58A" stop-opacity=".9"/><stop offset=".45" stop-color="#FFC266" stop-opacity=".38"/><stop offset="1" stop-color="#FFC266" stop-opacity="0"/></radialGradient>');
  K.low.forEach((r, i) => {
  const c = defs.appendChild(document.createElementNS(NS, 'clipPath')); c.id = 'cl' + i;
  const q = c.appendChild(document.createElementNS(NS, 'rect'));
  q.setAttribute('x', (r[0] + MX) * S - 3); q.setAttribute('y', (r[1] - K.lo + MY) * S - 3);
  q.setAttribute('width', (r[2] - r[0]) * S + 6); q.setAttribute('height', (r[3] - r[1] + K.lo) * S + 6);
  });
  svg.appendChild(layer);
  const vb = svg.viewBox.baseVal; FW = vb.width; FH = vb.height; ZMAX = FH / 360;
  Object.keys(baseFill).forEach(k => delete baseFill[k]);
  Object.keys(K.rooms).forEach(r => baseFill['f' + r] = floorEl(r).getAttribute('fill'));
  NW = K.walls.length; WI = [...Array(NW).keys()];
  WI.forEach(i => baseFill['w' + i] = wallEl(i).getAttribute('fill'));
  const keep = (el, v0) => { const v = el.value; el.replaceChildren(); return v || v0; };
  const rv = keep($('rRoom'), ''), wv = keep($('rWall'), '');
  Object.entries(K.rooms).forEach(([k, n]) => $('rRoom').add(new Option(n, k)));
  K.walls.forEach((n, i) => $('rWall').add(new Option(n, i)));
  $('rRoom').value = rv in K.rooms ? rv : 'living' in K.rooms ? 'living' : 'media' in K.rooms ? 'media' : Object.keys(K.rooms)[0]; $('rWall').value = wv !== '' && +wv < NW ? wv : id === 'small' ? '1' : '0';
  if (!same) { doors = {}; lights = {}; } walkNow = null;
  paintNight();
  if (!first && !same) { V.x = V.y = 0; V.z = 1; look(); ME.scatter(); }
}
const floorEl = r => svg.querySelector('#floor-' + r), wallEl = i => svg.querySelector('#wall-' + i).firstElementChild;
mount(mapKey());
const skin = f => f.slice(7, -1);
const size = o => { const d = DEF[o.id], w = (d.custom && o.w || d.w) * S; return { w, h: w * d.px[1] / d.px[0] }; };
const title = o => o.name || DEF[o.id].name;
const key = o => o.y + (DEF[o.id].layer === 'tabletop' ? 1 : 0) - (DEF[o.id].layer === 'wall' ? 50 : 0) - (DEF[o.id].layer === 'floor' ? 90 : 0);

const isMail = o => (o?.id === 'mailbox' || o?.id === 'postbox') && !o.url;
const isMic = o => o?.id === 'ktvmic' && !o.url;
const isPiano = o => o?.id === 'keyboard' && !o.url;
const isDev = o => !!DEF[o?.id]?.screen;
function use(href, clip) {
  const u = document.createElementNS(NS, 'use'); u.setAttribute('href', href);
  if (clip) u.setAttribute('clip-path', `url(#${clip})`);
  u.style.pointerEvents = 'none'; return u;
}
function draw() {
  walkNow = null;
  if (mapKey() !== curMap) mount(mapKey());
  Object.keys(K.rooms).forEach(r => floorEl(r).setAttribute('fill', RM().floors[r] ? `url(#p-${RM().floors[r]})` : baseFill['f' + r]));
  WI.forEach(i => wallEl(i).setAttribute('fill', RM().walls[i] ? `url(#p-${RM().walls[i]})` : baseFill['w' + i]));
  const list = RM().items.map(o => ({ k: key(o), o }));
  if (curMap === 'up') room.items.forEach(o => { const h = K.house; if (o.x < h[0] || o.x > h[2] || o.y > h[3] - .7) list.push({ k: key(o), o, far: 1 }); });   // 从二楼看下去：院子里的树、灌木、菜地
  K.low.forEach((r, i) => list.push({ k: r[3], el: use('#lowwalls', 'cl' + i) }));
  if (svg.querySelector('#rail-0')) K.railKs.forEach((k, i) => list.push({ k, el: use('#rail-' + i) })); else list.push({ k: K.railK, el: use('#rails') });
  if (K.stairsK) list.push({ k: K.stairsK, el: use('#stairsx') });
  if (K.slideK) list.push({ k: K.slideK, el: use('#slide') });   // 音乐角移门
  (K.built || []).forEach(([id, k]) => list.push({ k, el: use('#built-' + id) }));   // 吧台等砌死的台面   // 横向楼梯挡住它北边的家具
  K.doors.forEach(d => list.push({ k: isOpen(d.id) ? d.y : d.y + .2, el: doorEl(d) }));
  Object.entries(LSW[curMap] || {}).forEach(([r, p]) => list.push({ k: p[2] ? p[1] - 1 : p[1] + .25, el: switchEl(r, p) }));
  list.sort((a, b) => a.k - b.k);
  if (view !== 'edit') list.slice().forEach(q => { if (q.o?.id !== 'veggie') return; const { w, h } = size(q.o), g = LIFE.plants(q.o, w, h, (q.o.x + MX) * S, (q.o.y + MY) * S); if (g) list.push({ k: q.k + .001, el: g }); });   // 菜地里的菜
  list.sort((a, b) => a.k - b.k);
  layer.replaceChildren(...list.map(({ k, o, el, far }) => {
    if (el) { el._k = k; return el; }
    const e = document.createElementNS(NS, 'image'), { w, h } = size(o); e._k = k;
    e.setAttribute('href', o.id === 'veggie' && view !== 'edit' ? LIFE.plotArt(o) : art(DEF[o.id])); e.setAttribute('width', w); e.setAttribute('height', h);
    e.setAttribute('transform', `translate(${(o.x + MX) * S} ${(o.y + MY) * S}) scale(${o.f || 1} 1) translate(${-w / 2} ${-h})`);
    if (far) { e.style.pointerEvents = 'none'; return e; }
    e.setAttribute('class', 'it' + (o.url || o.open === 'cards' || o.id === 'fireworks' || o.id === 'veggie' || isMail(o) || isPiano(o) || isMic(o) || isDev(o) ? ' bound' : '') + (o.uid === sel ? ' sel' : ''));
    e.dataset.u = o.uid; e.id = 'it-' + o.uid; return e;
  }));
  if (night) layer.append(nightLayer());
  const c = view === 'edit' && sel && byId(sel); if (c && DEF[c.id].custom) layer.append(grip(c));
  floorPill(); drawTags(); occlude(); if (view === 'room') LIFE.paintPet();
}
/* 前后遮挡：只有比人高的东西（书架、冰箱、大树…）才挡人；要真站到它后面、左右也对上，才盖住。
   做法：被挡住的部分在头像上挖空（CSS mask 用家具图片），并按前后给头像排层 */
const TALL = new Set(['shelf', 'fridge', 'coatrack', 'curioshelf', 'tree', 'tree_small', 'easel', 'floorlamp']);
const tall = o => { const d = DEF[o.id]; if (!d) return false; if (d.custom) return d.layer === 'object' && size(o).h / S >= 1.6; return TALL.has(o.id); };
let occRaf = 0;
function occlude() { if (!occRaf) occRaf = requestAnimationFrame(occNow); }
function occNow() {
  occRaf = 0; const box = $('peers'), m = svg.getScreenCTM(); if (!m || !m.a) return;
  if ($('me').parentNode !== box) box.append($('me'));
  const b = wrap.getBoundingClientRect(), av = [...box.children].filter(e => (e.id === 'me' || e.classList.contains('peer')) && !e.hidden && e.dataset.wy);
  av.sort((p, q) => p.dataset.wy - q.dataset.wy);
  av.forEach((el, i) => {
    el.style.zIndex = i + 1;
    const d = el.offsetWidth, cx = parseFloat(el.style.left), cy = parseFloat(el.style.top), wy = +el.dataset.wy;
    const X0 = (cx - d / 2 + b.left - m.e) / m.a / S - MX, Y0 = (cy - d / 2 + b.top - m.f) / m.d / S - MY, X1 = X0 + d / m.a / S, Y1 = Y0 + d / m.a / S;
    const L = [];
    RM().items.forEach(o => {
      if (!tall(o) || key(o) - wy < .35) return;   // 只在后面一点点不算
      const { w, h } = size(o), a = o.x - w / 2 / S, c = o.x + w / 2 / S;
      if (Math.min(c, X1) - Math.max(a, X0) < (X1 - X0) * .4 || !(a < X1 && c > X0 && o.y - h / S < Y1 && o.y > Y0)) return;   // 左右只擦到边不算
      const k = m.a, px = ((o.x + MX) * S - w / 2) * k + m.e - b.left - (cx - d / 2), py = ((o.y + MY) * S - h) * k + m.f - b.top - (cy - d / 2);
      L.push({ u: art(DEF[o.id]).replace(/["\\]/g, '\\$&'), p: `${px.toFixed(1)}px ${py.toFixed(1)}px`, z: `${(w * k).toFixed(1)}px ${(h * k).toFixed(1)}px` });
    });
    // 挡住的部分把头像挖空，露出底下真正的家具（不复制家具，夜色和灯光自然一致）
    const css = L.length ? { image: 'linear-gradient(#000,#000),' + L.map(l => `url("${l.u}")`).join(','), position: '0 0,' + L.map(l => l.p).join(','), size: '100% 100%,' + L.map(l => l.z).join(','), composite: ['subtract', ...L.map(() => 'add')].join(',') } : null;
    const sig = css ? css.image + css.position + css.size : '';
    if (el.dataset.occ === sig) return; el.dataset.occ = sig;
    el.querySelectorAll(':scope > .pf, :scope > .pv, #meFace, #meCam').forEach(c => {
      c.style.maskImage = css ? css.image : ''; c.style.maskPosition = css ? css.position : ''; c.style.maskSize = css ? css.size : '';
      c.style.maskRepeat = css ? 'no-repeat' : ''; c.style.maskComposite = css ? css.composite : '';
    });
  });
}
/* 房间门：点门开关；关着的门挡路，屋里屋外听不到彼此（NET.voice 里用 apart 判断） */
function isOpen(id) { return !doors[id] || doors[id][0]; }
function doorEl(d) {
  const g = document.createElementNS(NS, 'g'), [x0, x1] = d.x, y = d.y, lo = K.lo, P = (x, y) => [(x + MX) * S, (y + MY) * S];
  const rect = (a, b, c, e, fill, extra) => { const r = document.createElementNS(NS, 'rect'), [px, py] = P(a, b), [qx, qy] = P(c, e); Object.entries({ x: px, y: py, width: qx - px, height: qy - py, fill, stroke: '#3A2415', 'stroke-width': 2.4, ...extra }).forEach(([k, v]) => r.setAttribute(k, v)); g.append(r); return r; };
  if (isOpen(d.id)) {   // 开着：门扇转进屋里，竖着一条
    rect(x0, y - .85 - lo, x0 + .1, y + .2 - lo, '#C98F45'); rect(x0, y + .2 - lo, x0 + .1, y + .2, '#8F5B29');
    rect(x0 - .15, y - .85 - lo, x0 + .35, y + .2, 'transparent', { stroke: 'none' });
  } else {
    rect(x0, y - lo, x1, y + .2 - lo, '#C98F45'); rect(x0, y + .2 - lo, x1, y + .2, '#8F5B29');
    const c = document.createElementNS(NS, 'circle'), [cx, cy] = P(x1 - .14, y + .2 - lo / 2); Object.entries({ cx, cy, r: 5, fill: '#F5BE34', stroke: '#3A2415', 'stroke-width': 2 }).forEach(([k, v]) => c.setAttribute(k, v)); g.append(c);
  }
  g.setAttribute('class', 'door it bound'); g.dataset.door = d.id; g.id = 'dr-' + d.id; const t = document.createElementNS(NS, 'title'); t.textContent = isOpen(d.id) ? '关门' : '开门'; g.append(t);
  return g;
}
const TRUNK = { tree: .16, tree_small: .1 };   // 树干半宽（米）
function walkCur() {
  if (!walkNow) walkNow = { polys: K.walk.polys, walls: [...K.walk.walls, ...K.doors.filter(d => !isOpen(d.id)).map(d => [d.x[0], d.y, d.x[1], d.y + .2]),
    ...RM().items.filter(o => TRUNK[o.id]).map(o => { const t = TRUNK[o.id]; return [o.x - t, o.y - .12, o.x + t, o.y]; })] };   // 树根像墙一样挡路，只能绕过去
  return walkNow;
}
function roomAt(x, y) { const i = K.walk.polys.findIndex(p => { let c = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if ((p[a][1] > y) !== (p[b][1] > y) && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) c = !c; return c; }); return i < 0 ? null : K.ids[i]; }
function shut(r) { const ds = K.doors.filter(d => d.room === r); return ds.length > 0 && ds.every(d => !isOpen(d.id)); }
function apart(p) { if ((p.fl | 0) !== FL) return true; if (p.tx == null) return false; const me = ME.pos(), a = roomAt(me.x, me.y), b = roomAt(p.tx, p.ty); return a !== b && (shut(a) || shut(b)); }
function setDoor(id, open, t, from) {
  if (!K.doors.some(d => d.id === id) || (doors[id] && doors[id][1] >= t)) return false;
  doors[id] = [!!open, t]; walkNow = null; draw(); NET.revoice?.();
  if (from && open === false && roomAt(ME.pos().x, ME.pos().y) === K.doors.find(d => d.id === id).room) toast(from + '把门关上了');
  return true;
}
function toggleDoor(id) {
  const o = !isOpen(id), t = Date.now(); setDoor(id, o, t); NET.sync({ k: 'door', id, o, t }); NET.stateSoon();
  toast(o ? '门开了' : '门关上了，屋里屋外听不到彼此');
}
let myRoom = null; setInterval(() => { const p = ME.pos(), r = roomAt(p.x, p.y); if (r !== myRoom) { myRoom = r; NET.revoice?.(); } edges(p); floorPill(); }, 400);
/* 小洋房的边界：邻居空地、马路先不开放；点过去或走到边上提示。楼梯：二楼装修中 */
const inBox = (b, x, y, m = 0) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m;
let edgeAt = 0, hotIn = null;
function limitMsg(x, y, m = 0) { return view === 'room' ? (K.limits || []).find(q => inBox(q.box, x, y, m))?.msg : null; }
function edges(p) {
  if (view !== 'room') return;
  const h = (K.hot || []).find(q => inBox(q.box, p.x, p.y)); if ((h?.id || null) !== hotIn) { hotIn = h?.id || null; if (h) toast(h.msg); }
  const g = (K.floorGo || []).find(q => inBox(q.box, p.x, p.y)); if (g) return setFloor(g.to, g.at);
  const m = limitMsg(p.x, p.y, .45); if (m && Date.now() - edgeAt > 9000) { edgeAt = Date.now(); toast(m); }
}
/* 上下楼：走到一楼楼梯顶 / 二楼楼梯口自动换层，也能点右下角按钮。不同楼层互相看不见、听不见 */
function setFloor(to, at) {
  if (mapOf(room) !== 'small' || to === FL) return;
  at ||= MAPS[to ? 'small' : 'up'].floorGo[0].at; FL = to; hoverU(null); sel = null; $('menu').hidden = true;
  draw(); if (view === 'edit') { lib(); panel(); } ME.jump(at[0], at[1]); NET.place(); NET.revoice?.(); floorUI();
  if (view === 'room') toast(to ? '到二楼了' : '回到一楼了');
}
function floorUI() { const b = $('flBtn'); b.hidden = mapOf(room) !== 'small'; b.textContent = FL ? '下楼' : '上楼'; }
$('flBtn').onclick = () => setFloor(FL ? 0 : 1);
let pillN = -1;
function floorPill(force) {   // 楼梯边的小牌子：另一层有几个人
  const n = mapOf(room) === 'small' && window.NET?.peers ? [...NET.peers.values()].filter(p => p.x != null && (p.fl | 0) !== FL).length : 0;
  let g = layer.querySelector('#flpill'); if (!force && g && n === pillN) return; g?.remove(); pillN = n; if (!n || view !== 'room') return;
  const t = (FL ? '楼下 ' : '楼上 ') + n + ' 人', w = 104, x = (10.6 + MX) * S, y = ((FL ? 5.35 - K.dy : 5.0) + MY) * S - 30; g = document.createElementNS(NS, 'g'); g.id = 'flpill'; g.style.pointerEvents = 'none';
  g.innerHTML = `<rect x="${x - w / 2}" y="${y - 20}" width="${w}" height="34" rx="6" fill="#FFFDF6" stroke="#3A2415" stroke-width="2.6"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="20" font-weight="700" fill="#3A2415">${t}</text>`; layer.append(g);
}
/* 夜晚：房间按墙上开关分别亮灯。开灯的房间整屋暖亮（接近白天，偏暖），关灯的房间和院子压暗；
   落地灯、台灯、电视、灯笼在暗处亮一圈暖光，光只留在自己房间里，不穿墙 */
const GLOW = { floorlamp: [2.6, .12], desklamp: [1.4, .2], tv: [1.6, .3], lantern: [1.3, .3] };
/* 墙上的开关：[x, y, 在北墙正面]；北屋开关挂在屋里北墙上，客厅/餐厅/玄关的挂在北边矮墙朝南那一面 */
const LSW = { flat: { washitsu: [5.38, -.42, 1], tea: [7.85, -.42, 1], study: [12.1, -.42, 1], music: [16.25, -.42, 1], bath: [19.6, -.42, 1], living: [3.72, 4.17], dining: [14.6, 4.17], entry: [17.85, 4.17] } };
function isLit(r) { return !lights[r] || lights[r][0]; }
function setLight(r, on, t, from) {
  if (!(r in (LSW[curMap] || {})) || (lights[r] && lights[r][1] >= t)) return false;
  lights[r] = [!!on, t]; draw();
  if (from && night && roomAt(ME.pos().x, ME.pos().y) === r) toast(from + (on ? '开了灯' : '把灯关了'));
  return true;
}
function toggleLight(r) {
  const o = !isLit(r), t = Date.now(); setLight(r, o, t); NET.sync({ k: 'light', id: r, o, t }); NET.stateSoon();
  toast((K.rooms[r] || '') + (o ? '开灯了' : '关灯了') + (night ? '' : '（晚上才看得出来）'));
}
function switchEl(r, p) {   // 小开关面板：奶油色底、深棕手绘线；开着时翘板在上、亮一点黄
  const g = document.createElementNS(NS, 'g'), on = isLit(r), X = (p[0] + MX) * S, Y = (p[1] + MY) * S, el = (t, a) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); g.append(e); return e; };
  g.setAttribute('transform', `translate(${X} ${Y}) rotate(-2)`);
  el('path', { d: 'M-7.5 -10.2 L7.2 -9.8 L7.6 10.1 L-7.2 10.3 Z', fill: '#FFFDF6', stroke: '#3A2415', 'stroke-width': 2, 'stroke-linejoin': 'round' });
  el('rect', { x: -3.4, y: on ? -6.5 : -.5, width: 6.8, height: 7, rx: 1.2, fill: on ? '#F5BE34' : '#C98F45', stroke: '#3A2415', 'stroke-width': 1.6 });
  el('rect', { x: -12, y: -14, width: 24, height: 28, fill: 'transparent' });   // 好点一点
  g.setAttribute('class', 'lsw it bound'); g.dataset.light = r; const t = document.createElementNS(NS, 'title'); t.textContent = (K.rooms[r] || '') + (on ? '：关灯' : '：开灯'); g.append(t);
  return g;
}
function litPts(r) {   // 这个房间在画面上占的范围：整体抬高一个矮墙高度（东西都是往上画的），贴北墙的连墙面一起
  const i = K.ids.indexOf(r); if (i < 0) return null;
  const top = svg.querySelector('#walls')?.getBBox().y ?? (MY - 3) * S;   // 北墙墙顶，不往房子外面亮
  return K.walk.polys[i].map(([x, y]) => [(x + MX) * S, y <= 0 ? top : (y - K.lo + MY) * S].join(',')).join(' ');
}
function nightLayer() {
  const g = document.createElementNS(NS, 'g'), el = (t, a, p = g) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); p.append(e); return e; };
  g.style.pointerEvents = 'none';
  const sw = LSW[curMap] || {}, lit = Object.keys(sw).filter(isLit), big = { x: -10 * FW, y: -10 * FH, width: 21 * FW, height: 21 * FH };
  /* 不割裂：开灯的屋里也留一点夜色，亮暗交界用模糊过渡（光会从门口、墙头淡淡漫出去）；屋里中间最亮、往墙角慢慢变暗 */
  const bl = el('filter', { id: 'nblur', filterUnits: 'userSpaceOnUse', ...big }); el('feGaussianBlur', { stdDeviation: .45 * S }, bl);
  const hc = el('clipPath', { id: 'hclip' }); el('rect', { x: (MX - .25) * S, y: svg.querySelector('#walls')?.getBBox().y ?? 0, width: (K.size[0] + .5) * S, height: 10 * FH }, hc);   // 光晕不漫到外墙外面（院子那边可以）
  const m = el('mask', { id: 'nmask', maskUnits: 'userSpaceOnUse', ...big }); el('rect', { ...big, fill: '#fff' }, m);
  lit.forEach(r => { const q = litPts(r); if (q) el('polygon', { points: q, fill: '#5a5a5a', filter: 'url(#nblur)', 'clip-path': 'url(#hclip)' }, m); });
  const d = el('rect', { ...big, fill: '#262c5a', opacity: .58, mask: 'url(#nmask)' }); d.style.mixBlendMode = 'multiply';
  if (!$('rglow')) svg.querySelector('defs').insertAdjacentHTML('beforeend', '<radialGradient id="rglow"><stop offset="0" stop-color="#FFD798" stop-opacity=".42"/><stop offset=".55" stop-color="#FFC977" stop-opacity=".2"/><stop offset="1" stop-color="#FFC266" stop-opacity="0"/></radialGradient>');
  lit.forEach(r => { const q = litPts(r); if (!q) return; const w = el('polygon', { points: q, fill: '#FFE3B5', opacity: .32, filter: 'url(#nblur)', 'clip-path': 'url(#hclip)' }); w.style.mixBlendMode = 'multiply';
    const xs = q.split(' ').map(p => p.split(',').map(Number)), x0 = Math.min(...xs.map(p => p[0])), x1 = Math.max(...xs.map(p => p[0])), y0 = Math.max(Math.min(...xs.map(p => p[1])), (MY - .5) * S), y1 = Math.max(...xs.map(p => p[1]));
    const e = el('ellipse', { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) * .6, ry: (y1 - y0) * .62, fill: 'url(#rglow)', 'clip-path': 'url(#hclip)' }); e.style.mixBlendMode = 'screen'; });
  RM().items.forEach(o => { const q = GLOW[o.id]; if (!q || !q[0]) return; const r = roomAt(o.x, o.y), on = r && lit.includes(r);
    const { h } = size(o), pts = r && litPts(r); let clip = '';
    if (pts) { const id = 'gc-' + o.uid, c = el('clipPath', { id }); el('polygon', { points: pts }, c); clip = `url(#${id})`; }
    const c = el('circle', { cx: (o.x + MX) * S, cy: (o.y + MY) * S - h * (1 - q[1]), r: q[0] * S, fill: 'url(#glow)', opacity: on ? .45 : 1 }); if (clip) c.setAttribute('clip-path', clip); c.style.mixBlendMode = 'screen'; });
  return g;
}
function paintNight() {
  document.body.classList.toggle('night', night);
  svg.querySelectorAll('#walls path').forEach(p => { const f = p.getAttribute('fill'); if (f === '#DCECEC' || f === '#2E3A6B') p.setAttribute('fill', night ? '#2E3A6B' : '#DCECEC'); else if (f === '#A9C069' || f === '#3F5A3A') p.setAttribute('fill', night ? '#3F5A3A' : '#A9C069'); });
  const b = $('dn'); if (b) { b.textContent = night ? '白天' : '夜晚'; b.setAttribute('aria-pressed', night); b.title = night ? '切回白天（房间里的人会一起切换）' : '切到夜晚（房间里的人会一起切换）'; }
}
function setNight(on, from) {
  if (night === !!on) return; night = !!on; store('kairos-night', night ? '1' : '0'); paintNight(); draw();
  if (from) toast(from + (night ? '把房间调成了夜晚' : '把房间调成了白天')); else NET.sync({ k: 'night', on: night });
}
function grip(o) {   // 私人家具右上角的缩放点
  const { w, h } = size(o), g = document.createElementNS(NS, 'rect'), k = 1 / (svg.getScreenCTM()?.a || 1), r = 8 * k;
  for (const [n, v] of Object.entries({ x: (o.x + MX) * S + w / 2 - r, y: (o.y + MY) * S - h - r, width: 2 * r, height: 2 * r, rx: 3 * k, class: 'grip', 'stroke-width': 2 * k })) g.setAttribute(n, v);
  return g;
}
const byId = u => room.items.find(o => o.uid === u) || (mapOf(room) === 'small' && room.up?.items.find(o => o.uid === u)) || undefined;

/* ---------- 视角：最远整个户型，最近一个玄关 ---------- */
function look() {
  V.z = Math.min(ZMAX, Math.max(1, V.z)); const w = FW / V.z, h = FH / V.z;
  V.x = Math.min(FW - w, Math.max(0, V.x)); V.y = Math.min(FH - h, Math.max(0, V.y));
  svg.setAttribute('viewBox', `${V.x} ${V.y} ${w} ${h}`); occlude();
  $('zv').textContent = Math.round(V.z * 100) + '%'; $('zo').disabled = V.z <= 1.001; $('zi').disabled = V.z >= ZMAX - .001;
  place();
}
function zoomAt(f, px, py) { const z = Math.min(ZMAX, Math.max(1, V.z * f)), r = V.z / z; V.x = px - (px - V.x) * r; V.y = py - (py - V.y) * r; V.z = z; look(); }
const pt = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
const mid = f => zoomAt(f, V.x + FW / V.z / 2, V.y + FH / V.z / 2);
wrap.addEventListener('wheel', e => { if (view === 'home') return; const sc = e.target.closest?.('.rtable'); if (sc && sc.scrollHeight > sc.clientHeight + 2) return; e.preventDefault(); const p = pt(e); zoomAt(Math.exp(-e.deltaY * .0015), p.x, p.y); }, { passive: false });
$('zi').onclick = () => mid(1.3); $('zo').onclick = () => mid(1 / 1.3); $('zf').onclick = () => { V.z = 1; look(); };
new ResizeObserver(() => look()).observe(wrap);

/* 物件在屏幕上的矩形 */
function rectOf(o, part) {
  const { w, h } = size(o); let x0 = (o.x + MX) * S - w / 2, y0 = (o.y + MY) * S - h, x1 = x0 + w, y1 = y0 + h;
  const sc = DEF[o.id].screen; if (part === 'screen' && sc) { const l = o.f === -1 ? 1 - sc[2] : sc[0], r = o.f === -1 ? 1 - sc[0] : sc[2]; [x0, x1, y0, y1] = [x0 + w * l, x0 + w * r, y0 + h * sc[1], y0 + h * sc[3]]; }
  const m = svg.getScreenCTM(), a = new DOMPoint(x0, y0).matrixTransform(m), b = new DOMPoint(x1, y1).matrixTransform(m);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}

/* ---------- 标签 ---------- */
const DOING = { screen: '共享屏幕', video: '放视频', photo: '放照片' };
function drawTags() {
  $('tags').replaceChildren(...RM().items.filter(o => o.url || o.open === 'cards' || o.id === 'fireworks' || isMail(o) || isPiano(o) || isMic(o) || shareOn(o.uid)).map(o => {
    const sh = shareOn(o.uid), card = o.open === 'cards' && (window.TABLE?.live(o.uid) || 0), ktv = isMic(o) && KTV.label(), b = mk('button', 'tag' + (sh || card || ktv ? ' live' : ''), ktv ? ktv : sh ? `${sh.who}正在${DOING[sh.kind]}` : card ? `${title(o)} · ${card} 人在打牌` : title(o)); b.dataset.u = o.uid;
    b.setAttribute('aria-label', '打开' + title(o));
    if (view === 'edit') b.tabIndex = -1;
    b.onclick = () => tap(o.uid);
    b.onmouseenter = () => hot(o.uid, true); b.onmouseleave = () => hot(o.uid, false);
    return b;
  }));
  place();
}
function hot(u, on) {
  layer.querySelector(`[data-u="${u}"]`)?.classList.toggle('hot', on);
  $('tags').querySelector(`[data-u="${u}"]`)?.classList.toggle('hot', on);
}
function place() {
  const b = wrap.getBoundingClientRect();
  $('tags').querySelectorAll('.tag').forEach(t => {
    const o = byId(t.dataset.u); if (!o) return; const r = rectOf(o);
    t.style.left = r.x - b.left + r.w / 2 + 'px'; t.style.top = r.y - b.top - 7 + 'px';
    t.hidden = view === 'room' && !t.classList.contains('live') && [...wins.values()].some(w => w.u === o.uid && w.mode === 'mini');
  });
  wins.forEach(w => w.mode === 'mini' && fitMini(w));
  window.ME?.place(); window.NET?.place();
}


/* ---------- 网页窗口：展开 / 家具模式 / 隐藏 ---------- */
const wins = new Map(); let ztop = 1, cur = null;
/* 常见网站的普通链接换成官方允许嵌入的播放器地址 */
function embedOf(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const h = u.hostname.replace(/^www\./, ''), p = u.pathname; let m;
  if (h === 'open.spotify.com' && (m = p.match(/^\/(?:intl-[\w-]+\/)?(?:embed\/)?(playlist|album|track|artist|show|episode)\/(\w+)/))) return { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, by: 'Spotify' };
  if ((m = (h === 'youtu.be' && p.match(/^\/([\w-]{11})/)) || (/^(m\.)?youtube\.com$/.test(h) && (p === '/watch' ? [0, u.searchParams.get('v')] : p.match(/^\/(?:shorts|embed)\/([\w-]{11})/)))) && m[1]) return { src: 'https://www.youtube.com/embed/' + encodeURIComponent(m[1]) + '?enablejsapi=1&origin=' + encodeURIComponent(location.origin), by: 'YouTube' };
  if (/(^|\.)bilibili\.com$/.test(h) && (m = p.match(/\/video\/(BV\w+)/))) return { src: `https://player.bilibili.com/player.html?bvid=${m[1]}&autoplay=0&p=${+u.searchParams.get('p') || 1}`, by: '哔哩哔哩' };
  if (/(^|\.)bilibili\.com$/.test(h) && (m = p.match(/\/bangumi\/play\/ep(\d+)/))) return { src: `https://player.bilibili.com/player.html?episodeId=${m[1]}&autoplay=0`, by: '哔哩哔哩' };
  if (h === 'music.163.com' && (m = (p + u.hash).match(/(playlist|album|song)\?id=(\d+)/) || (u.search && (p + u.search).match(/(playlist|album|song)\?id=(\d+)/)))) return { src: `https://music.163.com/outchain/player?type=${{ playlist: 0, album: 1, song: 2 }[m[1]]}&id=${m[2]}&auto=0&height=430`, by: '网易云音乐' };
  return null;
}
const isLocal = u => /^content\/[\w.-]+\.html$/.test(u);
function normUrl(raw) {
  const s = raw.trim(); if (!s) return { url: '' };
  if (isLocal(s)) return { url: s };
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:/i.test(s) && !/^[\w.-]+:\d+(\/|$)/.test(s)) return { err: '只支持 http 或 https 网页链接' };
  try {
    const u = new URL(/^https?:/i.test(s) ? s : 'https://' + s);
    if (!/^https?:$/.test(u.protocol) || !(u.hostname.includes('.') || u.hostname === 'localhost') || /\s/.test(s)) throw 0;
    return { url: u.href };
  } catch { return { err: '这个链接不完整，例如 example.com' }; }
}
const showUrl = u => isLocal(u) ? '本地演示内容' : u.replace(/^https?:\/\//, '').replace(/\/$/, '');
function openItem(u, at) {
  if (view !== 'room') return;
  const o = byId(u), url = at || o?.url; if (!o || !o.url) return;
  if (o.open === 'tab' && !at) { window.open(o.url, '_blank', 'noopener'); return; }
  const w = wins.get(u); if (w) { setMode(w, 'full'); return; }
  const fr = mk('iframe'), em = embedOf(url);
  if (!isLocal(url)) fr.sandbox = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';
  if (em) { fr.allow = 'autoplay; encrypted-media; fullscreen; clipboard-write'; fr.sandbox.add('allow-presentation'); fr.referrerPolicy = 'strict-origin-when-cross-origin'; } else { fr.allow = 'fullscreen'; fr.referrerPolicy = 'no-referrer'; }
  fr.title = title(o); fr.src = em ? em.src : url;
  const tip = mk('div', 'tip');
  if (!isLocal(url)) { const a = mk('a', '', '在新标签页打开'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; tip.append(em ? `${em.by} 官方播放器` : '页面空白？这个网站可能不允许嵌入。', a); }
  const n = makeWin({ key: u, u, url, home: o.url, fr, name: title(o), sub: showUrl(url), tip, by: em?.by, wide: /^https:\/\/www\.bilibili\.com\/(?!video)/.test(url) && !em ? 1100 : 0 });
  if (volMem.has(u)) SYNC.volume(n, volMem.get(u));
  const B = (t, f) => { const b = mk('button', 'btn', t); b.onclick = f; return b; };
  tip.append(mk('span', 'grow'), B('换网址', () => askUrl(n)));
  if (url !== o.url) { tip.append(B('返回', () => navTo(n, n.home))); if (!NET.isGuest() && !ACCT.guest()) tip.append(B('设为家具链接', async () => { const i = byId(n.u); if (!i) return; i.url = n.url; i.open = 'embed'; n.home = n.url; drawTags(); reopen(n, n.url); await save(); })); }
}
/* 牌桌：和其他家具一样是一扇窗口（展开 / 家具模式 / 隐藏），里面是 TABLE 画的牌桌 */
function openCards(u) {
  if (view !== 'room') return; const o = byId(u); if (!o) return;
  const w = wins.get(u); if (w) { setMode(w, 'full'); return; }
  const b = wrap.getBoundingClientRect(), W = Math.min(1040, b.width - 24), H = Math.min(700, b.height - 92);   // 下面留出摄像头、共享那一排按钮
  makeWin({ key: u, u, fr: TABLE.element(u), name: title(o), sub: '', cards: true, box: { x: b.left + (b.width - W) / 2, y: b.top + 10, w: W, h: H } });
}
/* 临时换网址：同一个窗口重新打开，一起看的人跟着换，不改家具绑定 */
function reopen(n, url) {
  const k = { with: n.with, box: n.box, mode: n.mode }; if (n.mode === 'full' && n.el.offsetWidth && document.fullscreenElement !== n.el && !pinned(n)) Object.assign(k.box, { w: n.el.offsetWidth, h: n.el.offsetHeight });
  closeWin(n); openItem(n.u, url); const w = wins.get(n.u); if (!w) return null;
  w.with = k.with; w.box = k.box; setMode(w, k.mode); badges(); return w;
}
function navTo(n, url, quiet) { if (!wins.has(n.key) || n.url === url) return; const g = n.with || NET.meId(), shared = n.with || fansOf(n).length; if (!quiet && shared) NET.sync({ k: 'nav', g, u: n.u, url: n.url, nu: url }); reopen(n, url); }
function askUrl(n) {
  const d = $('nav'); $('navU').value = ''; $('navE').textContent = ''; $('navH').textContent = n.with || fansOf(n).length ? '一起看的人会跟着换，家具绑定的链接不变。' : '只在这个窗口里换，家具绑定的链接不变。'; d.showModal(); $('navU').focus();
  const pick = t => (String(t || '').match(/https?:\/\/[^\s<>"'，。）】]+/) || [])[0] || '';
  navigator.clipboard?.readText?.().then(t => { if (d.open && !$('navU').value) { $('navU').value = pick(t); $('navU').select(); } }).catch(() => {});
  $('navNo').onclick = () => d.close();
  $('navF').onsubmit = e => {
    e.preventDefault(); const raw = $('navU').value, r = normUrl(pick(raw) || raw); let host = ''; try { host = new URL(r.url).hostname; } catch {}
    const bad = r.err || (!r.url || isLocal(r.url) ? '请粘贴一个网页地址' : host === 'b23.tv' ? '短链接打不开，请先在浏览器里打开它，再复制完整地址' : ''); if (bad) { $('navE').textContent = bad; return; }
    d.close(); if (r.url === n.url) return toast('已经是这个网页'); navTo(n, r.url);
  };
}
function onNav(m, n) { const r = typeof m.nu === 'string' && m.nu.length < 2000 ? normUrl(m.nu) : {}; if (!r.url || r.err || (isLocal(r.url) && r.url !== n.home)) return; navTo(n, r.url, true); toast(`${NET.peers.get(m.from)?.name || '朋友'}换了网页`); }
function makeWin(n) {
  const el = n.el = mk('section', 'win full'), hd = mk('header'), body = mk('div', 'body'); n.mode = 'full';
  el.setAttribute('aria-label', n.name);
  const B = (t, f) => { const b = mk('button', 'btn', t); b.onclick = e => { e.stopPropagation(); f(); }; return b; };
  new ResizeObserver(() => fitWide(n)).observe(body);
  n.badge = mk('span', 'badge'); n.badge.hidden = true;
  const fs = B('全屏', () => fullWin(n)); fs.hidden = !document.fullscreenEnabled && !(n.cards && !navigator.standalone); n.fsBtn = fs;   // iPhone 网页不能全屏：牌桌仍给按钮，点了告诉怎么藏起浏览器工具栏
  el.addEventListener('fullscreenchange', () => { const on = isFs(n); fs.textContent = on ? '退出全屏' : '全屏'; el.classList.remove('idle'); if (on) wake(n); });
  el.addEventListener('pointermove', () => wake(n)); hd.ondblclick = e => { if (!e.target.closest('button')) fullWin(n); };
  hd.append(mk('b', '', n.name), n.badge, mk('span', 'u', n.sub), ...(byId(n.u) ? [B(n.media ? '缩回屏幕' : '家具模式', () => setMode(n, 'mini'))] : []), fs, B('隐藏', () => setMode(n, 'hidden')), ...(n.from ? [] : [B(n.media ? (n.kind === 'video' ? '停止放映' : '停止共享') : '关闭', () => closeWin(n))]));
  const mc = mk('div', 'mc'); mc.append(B('放大', () => setMode(n, 'full')), B('隐藏', () => setMode(n, 'hidden')));
  mc.onclick = () => setMode(n, 'full'); body.append(n.fr, mc); el.append(hd, body); if (n.tip) el.append(n.tip); if (!n.media && !n.cards && !n.ktv) SYNC.attach(n);
  n.box = n.box || spot(n.u, n.by, n.wide);
  const b = wrap.getBoundingClientRect();
  el.addEventListener('pointerdown', () => focusWin(n));
  let d = null;
  hd.onpointerdown = e => { if (e.target.closest('button') || isFs(n)) return; d = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop }; hd.setPointerCapture(e.pointerId); document.body.classList.add('dragging'); };
  hd.onpointermove = e => { if (!d) return; n.box.x = Math.min(innerWidth - 140, Math.max(140 - el.offsetWidth, e.clientX - d.x)); n.box.y = Math.min(innerHeight - 50, Math.max(b.top, e.clientY - d.y)); el.style.left = n.box.x + 'px'; el.style.top = n.box.y + 'px'; };
  hd.onpointerup = hd.onpointercancel = () => { d = null; document.body.classList.remove('dragging'); };
  $('wins').append(el); wins.set(n.key, n); n.mode = ''; setMode(n, n.start || 'full'); return n;
}

/* ---------- 一起看 ---------- */
function joinUse(u, id, name) {
  const o = byId(u); if (o?.open === 'cards') { openCards(u); return; } if (!o?.url) return;
  const ps = NET.peers.get(id)?.using; if (ps?.u === u && ps.with && ps.with !== NET.meId()) { id = ps.with; name = NET.peers.get(id)?.name || name; }
  const rs = NET.peers.get(id)?.using, go2 = rs?.u === u && rs.url ? rs.url : o.url, had = wins.get(u);
  if (had && had.url !== go2) reopen(had, go2); else openItem(u, go2 !== o.url ? go2 : undefined);
  if (o.open === 'tab' && go2 === o.url) return toast(`已在新标签页打开${title(o)}`);
  const n = wins.get(u); if (n) { n.with = id; badges(); NET.stateSoon(); NET.repaint(); toast(`正在和${name}一起看`); }
}
function badges() {
  wins.forEach(n => {
    const p = n.with && NET.peers.get(n.with), fans = [...NET.peers.values()].filter(q => q.using?.with === NET.meId() && (n.media ? !n.from && q.using.m : !q.using.m && q.using.u === n.u)).map(q => q.name);
    n.badge.replaceChildren(); n.badge.hidden = !p && !fans.length;
    if (p) { const x = mk('button', 'btn', '退出一起看'); x.onclick = e => { e.stopPropagation(); if (n.media) { n.with = null; setMode(n, byId(n.u) ? 'mini' : 'hidden'); badges(); NET.stateSoon(); NET.repaint(); } else { n.with = null; badges(); NET.stateSoon(); NET.repaint(); toast('已退出，继续自己看'); } }; n.badge.append(`和${p.name}一起看 `, x); }
    else if (fans.length) n.badge.append(`${fans.join('、')}和你一起看`);
    SYNC.changed(n);
  });
}
const active = () => [...wins.values()].filter(n => n.mode !== 'hidden' && !(n.media && !n.with)).sort((a, b) => (b.z || 0) - (a.z || 0));
function using() { const l = active(), n = l[0]; return n ? { u: n.u, url: !n.media && n.url !== n.home ? n.url : undefined, with: n.with || null, m: !!n.media, all: l.filter(x => !x.media).map(x => x.u) } : null; }
function endWith(id, name, all) { wins.forEach(n => { if (n.with === id && !n.media && !all.includes(n.u)) { n.with = null; toast(`${name}离开了，你可以继续自己看`); } }); badges(); }

const fansOf = n => [...NET.peers.values()].filter(q => q.using?.with === NET.meId() && !q.using.m && q.using.u === n.u);
function sharePage(n) {
  const o = byId(n.u), dev = [o, ...RM().items].find(x => isDev(x) && !shareOn(x.uid)); if (!dev) return toast('电视、电脑、平板、手机都在用');
  $('ptOpen').href = n.url; $('ptGo').onclick = () => { $('pageTip').close(); startScreen(dev.uid); }; $('ptNo').onclick = () => $('pageTip').close(); $('pageTip').showModal();
}
SYNC.init({ wins: () => wins, me: () => NET.meId(), fans: fansOf, send: (d, to) => NET.sync(d, to), toast, onNav, name: id => NET.peers.get(id)?.name || '朋友', get canScreen() { return canScreen; }, sharePage });

/* ---------- 共享：自己的屏幕或视频，放到房间里的电子产品上 ---------- */
const mine = () => wins.get('m:me');
function shareOn(u) {
  const m = mine(); if (m && m.u === u) return { who: '你', kind: m.kind, n: m };
  for (const p of NET.peers.values()) if (p.media?.u === u) return { who: p.name, kind: p.media.kind, n: wins.get('m:' + p.id) };
  return null;
}
/* KTV：电视上的一个窗口。别人拿起话筒时，电视自动亮起来放歌词 */
function openKtv(mode = 'full') {
  const n = wins.get('ktv'); if (n) return setMode(n, mode); const tv = RM().items.find(o => o.id === 'tv') || RM().items.find(isMic), b = wrap.getBoundingClientRect(), W = Math.min(960, b.width - 24), H = Math.min(600, b.height - 24);
  makeWin({ key: 'ktv', ktv: true, u: tv?.uid, url: '', fr: KTV.element(), name: 'KTV', sub: '', start: mode, box: { x: b.left + (b.width - W) / 2, y: b.top + 12, w: W, h: H } });
}
function tap(u) {   // 点家具：电子产品弹菜单，其它直接打开
  const o = byId(u); if (!o || view !== 'room') return;
  const sh = shareOn(u); if (sh?.n) return setMode(sh.n, 'full');
  if (o.open === 'cards') return openCards(u);
  if (o.id === 'fireworks') return fire(o);
  if (o.id === 'veggie' && !o.url) return LIFE.tap(o);
  if (isMail(o)) return MAIL.open(o.id);
  if (isPiano(o)) return PIANO.open();
  if (isMic(o) || (o.id === 'tv' && KTV.active())) return openKtv();
  isDev(o) ? menu(o) : openItem(u);
}
/* 院子烟花：自己放，同时发给房间里的人（同一个种子，大家看到一样的） */
let fireAt = 0;
function fire(o) {
  if (Date.now() - fireAt < 2500 || window.FIRE?.busy()) return toast('烟花还在放，等一下再点');
  fireAt = Date.now(); const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  FIRE.launch(o.x, o.y - .25, seed); NET.sync({ k: 'fw', u: o.uid, seed });
}
function gotFire(m) {
  const o = byId(m.u); if (!o || o.id !== 'fireworks' || view === 'home') return;
  if (FIRE.launch(o.x, o.y - .25, (m.seed >>> 0) % 2147483647)) toast((NET.peers.get(m.from)?.name || '朋友') + '放了烟花');
}
function menu(o) {
  const M = $('menu'), b = wrap.getBoundingClientRect(), I = (t, f, sub) => { const x = mk('button', '', t); if (sub) x.append(mk('small', '', sub)); x.onclick = () => { M.hidden = true; f(x); }; return x; };
  M.replaceChildren(mk('b', '', title(o)));
  if (o.url) M.append(I('打开网页', () => openItem(o.uid), showUrl(o.url)));
  if (canScreen) M.append(I('共享屏幕 · 文字清楚', () => startScreen(o.uid), '网页、文档、设计稿'), I('共享屏幕 · 视频流畅', () => startScreen(o.uid, 'video'), '视频、动画、游戏'));
  else M.append(I('共享手机屏幕', () => $('phoneTip').showModal(), '浏览器不支持，看替代办法'));
  M.append(I('放照片', () => { pick.u = o.uid; $('showPics').click(); }, '可以一次选多张，不上传'), I('放我的视频', () => { pick.u = o.uid; $('showFile').click(); }, '从这台电脑选，不上传'));
  showMenu(o);
}
function showMenu(o) {   // 菜单放在这件家具旁边
  const M = $('menu'), b = wrap.getBoundingClientRect(); M.hidden = false; const r = rectOf(o), w = M.offsetWidth, h = M.offsetHeight;
  let x = r.x - b.left + r.w + 10; if (x + w > b.width - 8) x = r.x - b.left - w - 10;
  M.style.left = Math.max(8, Math.min(b.width - w - 8, x)) + 'px'; M.style.top = Math.max(8, Math.min(b.height - h - 76, r.y - b.top)) + 'px';
  M.querySelector('button').focus({ preventScroll: true });
}
function chooser() {
  const M = $('menu'), b = wrap.getBoundingClientRect(); M.replaceChildren(mk('b', '', '共享到哪件产品'));
  const list = RM().items.filter(isDev); if (!list.length) return toast('房间里还没有电视、电脑、平板或手机');
  list.forEach(o => { const sh = shareOn(o.uid), x = mk('button', '', title(o)); if (sh) { x.disabled = true; x.append(mk('small', '', `${sh.who}正在用`)); } x.onclick = () => menu(o); M.append(x); });
  M.hidden = false; M.style.left = Math.max(8, (b.width - M.offsetWidth) / 2) + 'px'; M.style.top = b.height - M.offsetHeight - 80 + 'px';
}
addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu,#showBtn')) $('menu').hidden = true; }, true);
const pick = { u: null }, isPhone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform), canScreen = !!navigator.mediaDevices?.getDisplayMedia && !isPhone;
/* 放照片：画到画布再直接推给朋友，手机平板也能用 */
async function startPhotos(files, u) {
  const list = files.filter(f => f.type.startsWith('image/')).slice(0, 30); if (!list.length) return toast('请选择图片'); if (!ready(u)) return;
  const c = mk('canvas'), g = c.getContext('2d'), v = mk('video'); let i = 0, bm = null, go = 0; c.width = 1280; c.height = 960;
  const paint = () => { g.fillStyle = '#2B1B10'; g.fillRect(0, 0, c.width, c.height); if (bm) g.drawImage(bm, 0, 0, c.width, c.height); };
  if (!c.captureStream) return toast('这个浏览器不能放照片，请更新浏览器');
  const open = async k => {
    const my = ++go; let b; try { b = await createImageBitmap(list[k]); } catch { return toast('这张图片打不开'); }
    if (my !== go || !c.isConnected && n && mine() !== n) return b.close();
    const s = Math.min(1, 1920 / Math.max(b.width, b.height)); c.width = Math.max(2, Math.round(b.width * s / 2) * 2); c.height = Math.max(2, Math.round(b.height * s / 2) * 2);
    bm?.close(); bm = b; i = k; paint(); const t = n?.el.querySelector('.u'); if (t) t.textContent = `${i + 1} / ${list.length}`;
  };
  let n = null; await open(0); if (!bm) return; if (view !== 'room' || !ready(u)) return;
  const s = c.captureStream(5), tr = s.getVideoTracks()[0]; tr.contentHint = 'detail'; const beat = setInterval(paint, 400);
  v.autoplay = v.playsInline = v.muted = true; v.srcObject = s;
  n = makeWin({ key: 'm:me', media: true, kind: 'photo', u, url: '', fr: v, name: '你的照片', sub: `1 / ${list.length}`, stream: s, end: () => { clearInterval(beat); go++; bm?.close(); bm = null; } });
  if (list.length > 1) { const B = (t, d) => { const b = mk('button', 'btn', t); b.onclick = e => { e.stopPropagation(); open((i + d + list.length) % list.length); }; return b; }; n.el.querySelector('.u').after(B('上一张', -1), B('下一张', 1)); }
  NET.startShow(v, '照片', u, s, '', 'photo'); drawTags(); shareUI();
}
/* Safari 没有 video.captureStream：用画布和音频节点转一道 */
function tapVideo(v) {
  if (v.captureStream || v.mozCaptureStream) return null;
  const c = mk('canvas'), g = c.getContext('2d'); if (!c.captureStream) return null;
  const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight, 1)); c.width = Math.max(2, Math.round(v.videoWidth * k / 2) * 2); c.height = Math.max(2, Math.round(v.videoHeight * k / 2) * 2);
  const paint = () => { try { g.drawImage(v, 0, 0, c.width, c.height); } catch {} }; paint();
  const s = c.captureStream(24), id = setInterval(paint, 42); let ac = null;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); const a = ac.createMediaElementSource(v), d = ac.createMediaStreamDestination(); a.connect(d); a.connect(ac.destination); const t = d.stream.getAudioTracks()[0]; if (t) s.addTrack(t); ac.resume().catch(() => {}); v.addEventListener('play', () => ac.resume().catch(() => {})); } catch {}
  return { s, end: () => { clearInterval(id); s.getTracks().forEach(t => t.stop()); ac?.close().catch(() => {}); } };
}
function ready(u) { const sh = shareOn(u); if (sh && sh.who !== '你') { toast(`${sh.who}正在用这件产品`); return false; } const m = mine(); if (m) closeWin(m); return true; }
async function startScreen(u, mode) {
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('这个浏览器不能共享屏幕，请用电脑上的 Chrome 或 Edge');
  const sh = shareOn(u); if (sh && sh.who !== '你') return toast(`${sh.who}正在用这件产品`);
  let s;
  try {
    s = await navigator.mediaDevices.getDisplayMedia({
      video: mode === 'video' ? { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 30, max: 30 } } : { width: { max: 2560 }, height: { max: 1440 }, frameRate: { max: 15 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true },   // 不收房间自己的声音，避免朋友听到回声
      systemAudio: 'include', windowAudio: 'window', selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include',
    });
  } catch (e) { if (e.name !== 'NotAllowedError') toast('屏幕共享没有打开'); return; }
  if (view !== 'room' || !ready(u)) return s.getTracks().forEach(t => t.stop());
  const t = s.getVideoTracks()[0]; t.contentHint = mode === 'video' ? 'motion' : 'detail';
  const v = mk('video'); v.autoplay = v.playsInline = v.muted = true; v.srcObject = s;
  const n = makeWin({ key: 'm:me', media: true, kind: 'screen', u, url: '', fr: v, name: '你的屏幕', sub: s.getAudioTracks().length ? '画面和声音' : '只有画面', start: 'mini', stream: s });
  t.onended = () => { if (mine() === n) { closeWin(n); toast('屏幕共享已停止'); } };
  NET.startShow(v, '屏幕', u, s, mode); drawTags(); shareUI();
  const a = s.getAudioTracks()[0]; toast(a ? '正在共享画面和声音' : '正在共享画面，没有声音。要声音请选标签页或整个屏幕，并勾选“共享音频”');
}
function startLocal(file, u) {
  if (!ready(u)) return;
  const v = mk('video'); v.controls = v.playsInline = true; v.src = URL.createObjectURL(file);
  const n = makeWin({ key: 'm:me', media: true, kind: 'video', u, url: '', fr: v, name: '放映', sub: file.name }); n.src = v.src;
  v.onerror = () => { if (mine() === n) { closeWin(n); toast('这个视频格式浏览器放不了，建议用 mp4'); } };
  v.onloadeddata = () => { v.onloadeddata = null; if (mine() !== n) return; const t = tapVideo(v); if (t) { n.end = t.end; NET.startShow(v, file.name, u, t.s, 'video', 'video'); } else NET.startShow(v, file.name, u); }; v.play().catch(() => {}); drawTags(); shareUI();
}
/* 朋友的共享：自动出现在对应产品的屏幕里，默认静音，点开才有声音 */
function mediaLive(p) {
  if (!p.media || view === 'home') return; const key = 'm:' + p.id, w = wins.get(key), kind = p.media.kind, u = byId(p.media.u) ? p.media.u : undefined;
  if (w && (w.u !== u || w.kind !== kind)) closeWin(w);
  let n = wins.get(key);
  if (!n) {
    const v = mk('video'); v.autoplay = v.playsInline = v.muted = true; v.srcObject = p.show;
    n = makeWin({ key, media: true, kind, from: p.id, u, url: '', fr: v, name: p.name + { screen: '的屏幕', video: '的放映', photo: '的照片' }[kind], sub: kind === 'video' ? p.media.name : '', start: u ? 'mini' : 'hidden' }); v.volume = volMem.get(key) ?? 1;
    toast(`${p.name}开始${DOING[kind]}`);
  } else n.fr.srcObject = p.show;
  n.fr.play().catch(() => {}); drawTags();
}
function watchMedia(p) { mediaLive(p); const n = wins.get('m:' + p.id); if (n) { setMode(n, 'full'); NET.stateSoon(); } }
setInterval(() => wins.forEach(async n => { const p = n.from && NET.peers.get(n.from); if (!p || n.mode !== 'full') return; const q = await NET.quality(p).catch(() => ''); const u = n.el.querySelector('.u'); if (q && u) u.textContent = q; }), 2000);
function shareUI() { const m = mine(); $('showBtn').textContent = m ? (m.kind === 'video' ? '停止放映' : '停止共享') : '共享'; $('showBtn').setAttribute('aria-pressed', !!m); }
$('showBtn').onclick = () => { const m = mine(); if (m) { closeWin(m); toast('已停止'); } else if ($('menu').hidden) chooser(); else $('menu').hidden = true; };
$('showPics').onchange = () => { const f = [...$('showPics').files]; $('showPics').value = ''; if (f.length && byId(pick.u)) startPhotos(f, pick.u); };
$('tipOk').onclick = () => $('phoneTip').close();
$('showFile').onchange = () => { const f = $('showFile').files[0]; $('showFile').value = ''; if (f && byId(pick.u)) startLocal(f, pick.u); };
/* 找一个最少遮挡可点家具、标签和已开窗口的位置 */
function spot(u, by, wide) {
  const b = wrap.getBoundingClientRect(), W = by === 'Spotify' ? 420 : Math.min(wide ? 720 : 560, b.width * (wide ? .5 : .42)), H = by === 'Spotify' ? Math.min(434, b.height - 80) : Math.min(W * .74, b.height - 80);
  const keep = RM().items.filter(o => o.url).map(o => { const r = rectOf(o); return { x: r.x - 8, y: r.y - 46, w: r.w + 16, h: r.h + 54, k: o.uid === u ? 6 : 4 }; });
  wins.forEach(w => w.mode === 'full' && keep.push({ x: w.el.offsetLeft, y: w.el.offsetTop, w: w.el.offsetWidth, h: w.el.offsetHeight, k: .8 }));
  keep.push({ x: b.right - 270, y: b.bottom - 66, w: 270, h: 66, k: 3 }, { x: b.left + b.width / 2 - 270, y: b.bottom - 66, w: 540, h: 66, k: 2 });
  const o = byId(u), r = o ? rectOf(o) : b, cx = r.x + (r.w ?? r.width) / 2, cy = r.y + (r.h ?? r.height) / 2; let best = null;
  for (let i = 0; i <= 16; i++) for (let k = 0; k <= 10; k++) {
    const x = b.left + 16 + (b.width - W - 32) * i / 16, y = b.top + 14 + (b.height - H - 28) * k / 10;
    const hit = keep.reduce((t, q) => t + q.k * Math.max(0, Math.min(x + W, q.x + q.w) - Math.max(x, q.x)) * Math.max(0, Math.min(y + H, q.y + q.h) - Math.max(y, q.y)), 0);
    const score = hit + Math.hypot(x + W / 2 - cx, y + H / 2 - cy) * 12;
    if (!best || score < best.score) best = { score, x, y };
  }
  return { x: best.x, y: best.y, w: W, h: H };
}
/* 全屏：整个窗口铺满显示器，保留标题栏；看画面时标题栏自动收起 */
const isFs = n => document.fullscreenElement === n.el;
function fullWin(n) { if (!document.fullscreenEnabled) { toast('iPhone 网页不能直接全屏：点地址栏里的「aA」或「…」选「隐藏工具栏」；或者「分享 → 添加到主屏幕」，从主屏幕图标打开就是全屏。', 7000); return; } if (isFs(n)) document.exitFullscreen(); else n.el.requestFullscreen?.().catch(() => toast('这个浏览器不支持全屏')); }
function wake(n) { if (!n.media || !isFs(n)) return; n.el.classList.remove('idle'); clearTimeout(n.idle); n.idle = setTimeout(() => isFs(n) && n.el.classList.add('idle'), 2500); }
/* 手机上牌桌窗口被样式钉满屏幕时，不把那个尺寸记成窗口大小（否则转回竖屏窗口比屏幕还宽） */
const pinned = n => getComputedStyle(n.el).position === 'fixed';
function boxIn(n) {
  const b = wrap.getBoundingClientRect(), q = n.box;
  q.w = Math.min(q.w, innerWidth - 16); q.h = Math.min(q.h, b.height - 8);
  q.x = Math.min(innerWidth - Math.min(q.w, 200), Math.max(q.x, 8 - q.w + 200)); q.y = Math.min(innerHeight - 60, Math.max(b.top, q.y));
  Object.assign(n.el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' });
}
let boxT; addEventListener('resize', () => { clearTimeout(boxT); boxT = setTimeout(() => wins.forEach(n => { if (n.mode === 'full' && !isFs(n) && n.el.offsetWidth) boxIn(n); }), 200); });   // 转屏、窗口变小后把窗口收回屏幕里
function setMode(n, m) {
  if (m !== 'full' && isFs(n)) document.exitFullscreen();
  else if (n.mode === 'full' && m !== 'full' && n.el.offsetWidth && !pinned(n)) { n.box.w = n.el.offsetWidth; n.box.h = n.el.offsetHeight; }
  n.mode = m; n.el.className = 'win ' + (m === 'hidden' ? 'gone' : m) + (n.media ? ' media' : '') + (n.cards ? ' cards' : '') + (n.ktv ? ' ktvw' : '');
  if (n.cards) TABLE.show(m === 'hidden' ? null : m, n.u);
  if (n.from) { if (m === 'full' && !n.with) { n.with = n.from; setTimeout(() => { badges(); NET.repaint(); }); } n.fr.muted = !n.with; }
  if (n.media && m === 'full') n.fr.play?.().catch(() => {});
  if (m === 'full') {
    boxIn(n);
    n.fr.style.cssText = ''; fitWide(n); focusWin(n);
  } else if (cur === n) cur = null;
  if (!n.media && isLocal(n.url)) try { n.fr.contentWindow.postMessage({ kairos: 'mode', mode: m }, '*'); } catch {}
  dock(); place(); NET.stateSoon();
}
/* 只有桌面版的网站：按桌面宽度排版再整体缩小，避免横向滚动 */
function fitWide(n) {
  if (!n.wide || n.mode !== 'full') return; const w = n.fr.parentNode.clientWidth, h = n.fr.parentNode.clientHeight; if (!w) return;
  const k = Math.min(1, w / n.wide); n.fr.style.cssText = `width:${w / k}px;height:${h / k}px;transform:scale(${k})`;
}
function fitMini(n) {
  const o = byId(n.u); if (!o) { if (n.media) setMode(n, 'full'); return; } let r;
  if (isDev(o)) r = rectOf(o, 'screen');
  else { const q = rectOf(o), w = Math.max(110, Math.min(260, q.w * 1.1)), h = w * .6; r = { x: q.x + q.w / 2 - w / 2, y: Math.max(wrap.getBoundingClientRect().top + 4, q.y - h - 4), w, h }; }
  const bw = n.wide || 640, bh = bw * r.h / r.w;
  Object.assign(n.el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  n.fr.style.cssText = n.media ? '' : `width:${bw}px;height:${bh}px;transform:scale(${r.w / bw})`;
}
function focusWin(n) { n.el.style.zIndex = n.z = ++ztop; if (cur !== n) { cur = n; NET.stateSoon(); } dock(); }
function closeWin(n) {
  SYNC.detach(n);
  if (n.media && !n.from) { NET.stopShow(); n.end?.(); n.fr.onerror = null; n.fr.pause(); n.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); n.fr.srcObject = null; if (n.src) { n.fr.removeAttribute('src'); n.fr.load(); URL.revokeObjectURL(n.src); } }
  if (n.from) n.fr.srcObject = null;
  if (n.cards) TABLE.show(null, n.u);
  if (n.ktv) KTV.put();
  n.el.remove(); wins.delete(n.key); if (n.media) { drawTags(); shareUI(); } NET.stateSoon(); setTimeout(NET.repaint); if (cur === n) cur = null; dock(); place(); }
/* 打开的网页列在左侧面板；YouTube、放映的视频、朋友共享的声音能单独调音量 */
const volMem = new Map();
function volOf(n) {
  const keep = (k, f) => ({ v: volMem.get(k) ?? 1, set: v => { volMem.set(k, v); f(v); } });
  if (n.media) {
    if (n.kind === 'photo' || (!n.from && n.kind === 'screen')) return null;
    const r = keep(n.key, v => { n.fr.volume = v; }); if (n.from && n.fr.muted) r.note = '缩小时静音，放大后有声音'; return r;
  }
  const k = n.sy?.kind;
  if (k === 'yt') return keep(n.u, v => SYNC.volume(n, v));
  if (k === 'sp') return { note: 'Spotify 播放器不能单独调音量，可以在播放器里暂停' };
  if (n.by) return { note: '音量在播放器里调' };
  return null;
}
function dock() {
  SIDE.wins([...wins.values()].map(n => {
    const o = byId(n.u), v = volOf(n);
    return { key: n.key, name: n.media || n.ktv ? n.name : o ? title(o) : n.name, state: { full: '', mini: n.media ? '在产品屏幕上' : '家具模式', hidden: '已隐藏' }[n.mode], cur: cur === n && n.mode === 'full', go: () => setMode(n, 'full'), vol: v?.set ? v : null, note: v?.note || '' };
  }));
}

/* ---------- 指针：拖视角 / 点家具 / 编辑拖家具 ---------- */
let act = null;
const fingers = new Map(); let two = false;   // 双指缩放
function pinch(e) {
  if (e.pointerType !== 'touch') return false; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size < 2) return two;
  if (act?.before && act.moved) { room = JSON.parse(act.before); draw(); } act = null; two = true; svg.setPointerCapture(e.pointerId); return true;
}
function pinchMove(e) {
  if (!two) { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); return false; }
  const a = fingers.get(e.pointerId), o = [...fingers].find(([k]) => k !== e.pointerId)?.[1]; if (!a || !o) return true;
  const d0 = Math.hypot(a.x - o.x, a.y - o.y), p = pt(e), q = pt({ clientX: a.x, clientY: a.y }), m = pt({ clientX: (e.clientX + o.x) / 2, clientY: (e.clientY + o.y) / 2 });
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); V.x -= (p.x - q.x) / 2; V.y -= (p.y - q.y) / 2; zoomAt(Math.hypot(e.clientX - o.x, e.clientY - o.y) / (d0 || 1), m.x, m.y); return true;
}
svg.addEventListener('pointerdown', e => {
  if (view === 'home' || e.button) return;
  if (pinch(e)) return;
  if (e.target.classList?.contains('grip')) { const o = byId(sel); act = { t: 'size', o, before: JSON.stringify(room), moved: false }; svg.setPointerCapture(e.pointerId); return; }
  const dr = e.target.closest?.('[data-door], [data-light]'); if (dr) { act = { t: 'pan', x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, door: dr.dataset.door, light: dr.dataset.light, moved: false }; svg.setPointerCapture(e.pointerId); return; }
  const t = e.target.closest?.('.it'), o = t && byId(t.dataset.u);
  if (view === 'edit' && o) {
    const p = pt(e); select(o.uid); act = { t: 'move', o, dx: o.x - p.x / S, dy: o.y - p.y / S, before: JSON.stringify(room), moved: false };
  } else act = { t: 'pan', x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, u: o && o.uid, moved: false };
  svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove', e => {
  if (pinchMove(e)) return;
  if (!act) { const t = e.target.closest?.('.it.bound'); hoverU(view === 'room' && t && t.dataset.u ? t.dataset.u : null); return; }
  if (act.t === 'size') { const d = DEF[act.o.id]; act.moved = true; act.o.w = +ACCT.clampW(2 * Math.abs(pt(e).x / S - MX - act.o.x), ...d.px).toFixed(3); draw(); sizeUI(); return; }
  if (act.t === 'pan') {
    if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) < 5) return;
    act.moved = true; const k = svg.getScreenCTM().a; V.x = act.vx - (e.clientX - act.x) / k; V.y = act.vy - (e.clientY - act.y) / k; look();
  } else {
    const p = pt(e), x = p.x / S + act.dx, y = p.y / S + act.dy;
    if (!act.moved && Math.hypot(x - act.o.x, y - act.o.y) < .04) return;
    act.moved = true; act.o.x = Math.min(K.size[0] + .6, Math.max(-.6, x)); act.o.y = Math.min(K.cropY, Math.max(-1.6, y)); draw();
  }
});
const up = e => {
  const a = act; act = null; if (!a) return;
  if (a.t === 'pan' && !a.moved && e.type === 'pointerup') { if (a.door || a.light) { if (view === 'room') a.door ? toggleDoor(a.door) : toggleLight(a.light); } else if (view === 'edit') select(null); else if (a.u) tap(a.u); else { const p = pt(e), tx = p.x / S - MX, ty = p.y / S - MY, lm = limitMsg(tx, ty); if (lm) { edgeAt = Date.now(); toast(lm); } ME.walkTo(tx, ty); } }
  if ((a.t === 'move' || a.t === 'size') && a.moved) { hist.push(a.before); state(); }
};
svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(t, e => { fingers.delete(e.pointerId); if (!fingers.size) two = false; });
let hv = null; function hoverU(u) { if (hv === u) return; if (hv) hot(hv, false); hv = u; if (u) hot(u, true); }
svg.addEventListener('pointerleave', () => hoverU(null));

/* ---------- 编辑 ---------- */
const dirty = () => JSON.stringify(room) !== JSON.stringify(saved);
function state() { const d = dirty(); $('dirty').textContent = d ? '有未保存的改动' : '已保存'; $('dirty').classList.toggle('on', d); $('undo').disabled = !hist.length; }
function change(f) { hist.push(JSON.stringify(room)); if (hist.length > 60) hist.shift(); f(); draw(); state(); }
function select(u) { sel = u; draw(); panel(); }
function panel() {
  document.body.classList.toggle('picked', !!sel);
  const o = sel && byId(sel); $('pObj').hidden = !o; $('pRoom').hidden = !!o;
  if (o) {
    $('pImg').src = art(DEF[o.id]); sizeUI(); $('pKind').textContent = DEF[o.id].name; $('pName').value = o.name || '';
    $('pName').placeholder = DEF[o.id].name; $('pUrl').value = o.url || ''; $('pOpen').value = o.open || 'embed'; $('pErr').textContent = ''; links();
  } else {
    $('rMap').value = mapOf(room); $('rPet').value = room.pet || 'cat';
    swatch('rFloor', RM().floors[$('rRoom').value] || skin(baseFill['f' + $('rRoom').value]), v => change(() => RM().floors[$('rRoom').value] = v));
    swatch('rPaper', RM().walls[$('rWall').value] || skin(baseFill['w' + $('rWall').value]), v => change(() => RM().walls[$('rWall').value] = v));
  }
}
function sizeUI() {
  const o = byId(sel), d = o && DEF[o.id]; $('pSizeBox').hidden = !d?.custom; if (!d?.custom) return;
  const w = o.w || d.w, m = ACCT.maxW(...d.px); $('pSize').value = ACCT.SLIDE.to(w, m); $('pSizeT').textContent = ACCT.meters(w, ...d.px) + (w >= m - .005 ? '（已到最大）' : ''); $('pSize0').disabled = !o.w || o.w === d.w;
}
let sizeB = null;
$('pSize').oninput = () => { const o = byId(sel), d = o && DEF[o.id]; if (!d) return; sizeB ||= JSON.stringify(room); o.w = +ACCT.clampW(ACCT.SLIDE.from(+$('pSize').value, ACCT.maxW(...d.px)), ...d.px).toFixed(3); draw(); sizeUI(); };
$('pSize').onchange = () => { if (sizeB) { hist.push(sizeB); sizeB = null; state(); } };
$('pSize0').onclick = () => { const o = byId(sel); change(() => { delete o.w; }); sizeUI(); };
const ssHint = v => /bilibili\.com\/.*bangumi\/play\/ss\d+/.test(v || '') ? '这是整部番剧的链接，不能一起播放。点开具体一集，复制带 ep 的链接更好。' : '';
function links() {
  $('pTipB').textContent = ssHint(byId(sel)?.url); const o = byId(sel); $('pTest').disabled = $('pUnlink').disabled = !o?.url; }
function swatch(id, now, f) {
  $(id).replaceChildren(...Object.entries(FLOORS).map(([k, n]) => {
    const b = mk('button', k === now ? 'on' : ''); b.innerHTML = `<svg viewBox="0 0 90 60" preserveAspectRatio="xMidYMid slice"><rect width="90" height="60" fill="url(#p-${k})"/></svg>`;
    b.append(n); b.setAttribute('aria-pressed', k === now); b.onclick = () => { f(k); panel(); }; return b;
  }));
}
Object.entries(MAPS).filter(([k]) => k !== 'up').forEach(([k, m]) => $('rMap').add(new Option(m.name, k)));
$('rMap').value = curMap;
$('rPet').onchange = () => change(() => room.pet = $('rPet').value);
$('rMap').onchange = () => { change(() => switchMap($('rMap').value)); floorUI(); select(null); toast('已换成' + MAPS[mapOf(room)].name + '，保存后朋友也会看到'); };
$('rRoom').onchange = $('rWall').onchange = panel;
$('pName').onchange = () => { const o = byId(sel); if (o) change(() => { const v = $('pName').value.trim(); if (v) o.name = v; else delete o.name; }); };
let badUrl = false;
$('pUrl').onchange = () => {
  const o = byId(sel); if (!o) return; const r = normUrl($('pUrl').value); $('pErr').textContent = r.err || ''; badUrl = !!r.err;
  if (!r.err && r.url !== (o.url || '')) { change(() => { if (r.url) { o.url = r.url; o.open ||= 'embed'; } else delete o.url; }); $('pUrl').value = r.url; }
  links();
};
$('pUrl').oninput = () => { $('pErr').textContent = ''; badUrl = false; };
[$('pUrl'), $('pName')].forEach(i => i.onkeydown = e => { if (e.key === 'Enter') i.blur(); });
$('pOpen').onchange = () => { const o = byId(sel); change(() => o.open = $('pOpen').value); drawTags(); };
$('pTest').onclick = () => { const o = byId(sel); if (o?.url) window.open(o.url, '_blank', 'noopener'); };
$('pUnlink').onclick = () => { const o = byId(sel); change(() => { delete o.url; }); panel(); };
$('pFlip').onclick = () => { const o = byId(sel); change(() => o.f = -(o.f || 1)); };
$('pCopy').onclick = () => { if (full()) return; const o = byId(sel), n = { ...copy(o), uid: uid(), x: o.x + .4, y: o.y + .3 }; delete n.url; delete n.name; change(() => RM().items.push(n)); select(n.uid); };
function del() { const u = sel; sel = null; change(() => { const r = RM(); r.items = r.items.filter(o => o.uid !== u); }); panel(); }
$('pDel').onclick = del;
let tab = 'all';
const full = () => { if (RM().items.length < 200) return false; toast('房间里最多放 200 件'); return true; };
function put(id) { if (full()) return; const n = { uid: uid(), id, x: (V.x + FW / V.z / 2) / S - MX, y: (V.y + FH / V.z / 2) / S - MY, f: 1 }; change(() => RM().items.push(n)); select(n.uid); }
function addDef(f, theirs) {
  const id = 'c' + f.id.replace(/-/g, ''); if (theirs && DEF[id] && !DEF[id].theirs) return id;
  DEF[id] = { id, name: f.name, w: +f.w, px: [f.px_w, f.px_h], layer: f.layer, src: ACCT.src(f.path), path: f.path, fid: f.id, custom: true, theirs: !!theirs }; return id;
}
function mineLib() {
  const me = ACCT.me, q = $('libQ').value.trim(), B = (t, l, f) => { const b = mk('button', 'mini', t); b.setAttribute('aria-label', l); b.onclick = f; return b; };
  $('libGrid').replaceChildren(...me.furniture.filter(f => f.name.includes(q)).map(f => {
    const c = mk('div', 'own'), b = mk('button'), m = mk('img'), id = addDef(f); m.src = ACCT.src(f.path); m.alt = ''; b.append(m, f.name); b.onclick = () => put(id);
    const r = mk('div', 'ops'); r.append(B('修改', '修改' + f.name, () => ACCT.openEdit(f)), B('删除', '删除' + f.name, () => dropMine(f))); c.append(b, r); return c;
  }));
  if (!me.furniture.length) { const p = mk('p', 'hint', '还没有自己的家具。上传一张透明背景的 PNG 试试。'); p.style.gridColumn = '1/-1'; $('libGrid').append(p); }
}
function tabs() {
  $('libTabs').hidden = !ACCT.me; if (!ACCT.me) { $('upBtn').hidden = true; return; } const n = ACCT.me.furniture.length, l = ACCT.me.limits.items;
  $('tabMine').textContent = ACCT.me.role === 'pro' ? `我的 ${n}` : `我的 ${n}/${l}`; $('tabAll').setAttribute('aria-selected', tab === 'all'); $('tabMine').setAttribute('aria-selected', tab === 'mine'); $('upBtn').hidden = tab !== 'mine';
}
$('tabAll').onclick = () => { tab = 'all'; lib(); }; $('tabMine').onclick = () => { tab = 'mine'; lib(); }; $('upBtn').onclick = () => ACCT.openUp();
async function dropMine(f) {
  const id = 'c' + f.id.replace(/-/g, ''), n = [...room.items, ...(room.up?.items || [])].filter(o => o.id === id).length;
  if (await ask(`删除“${f.name}”？${n ? `房间里的 ${n} 件也会一起移走。` : ''}删除后不能撤销。`, '删除') !== 'yes') return;
  try { await ACCT.remove(f); } catch (e) { return toast(ACCT.say(e)); }
  const cut = r => { r.items = r.items.filter(o => o.id !== id); Object.values(r.other || {}).forEach(m => m.items = m.items.filter(o => o.id !== id)); return r; };
  if (byId(sel)?.id === id) sel = null; const was = saved.items.length; cut(room); cut(saved); hist = hist.map(h => JSON.stringify(cut(JSON.parse(h)))); if (own) cut(own); delete DEF[id];
  draw(); panel(); state(); lib(); toast('已删除'); if (saved.items.length !== was) { NET.pushRoom(); cloud(saved); }
}
function lib() {
  tabs(); if (ACCT.me && tab === 'mine') return mineLib();
  const q = $('libQ').value.trim();
  $('libGrid').replaceChildren(...K.items.filter(i => i.name.includes(q)).map(i => {
    const b = mk('button'), m = mk('img'); m.src = art(i); m.alt = ''; m.loading = 'lazy'; b.append(m, i.name);
    b.onclick = () => put(i.id);
    return b;
  }));
}
$('libQ').oninput = lib;
$('undo').onclick = () => { if (!hist.length) return; room = JSON.parse(hist.pop()); if (!byId(sel)) sel = null; draw(); panel(); state(); };
$('resetRoom').onclick = async () => { if (await ask('把这套户型的家具、铺装和链接都恢复成默认？保存前可以撤销。', '恢复默认') === 'yes') { sel = null; change(() => { const o = room.other, p = room.pet; room = cardsDefault(fresh(mapOf(room))); if (o) room.other = o; if (p) room.pet = p; }); panel(); } };
/* 云端保存：先存本机，再传服务器；别的设备存过更新的就先问 */
let rev = 0, sync = Promise.resolve();
const CK = () => 'kairos-room-' + ACCT.me.id, cache = d => store(CK(), JSON.stringify({ room: saved, rev, dirty: d }));
function cloud(r, force) { return sync = sync.then(() => cloud1(r, force)); }
/* 菜地单独存：不算“改了布置”，也不该触发“另一台设备保存过”的询问。别的设备存过就把两边的菜地合起来再存一次 */
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v), sansFarm = r => { const { farm, ...o } = r || {}; return canon(o); };
let base = '';   // 账号里的布置（不含菜地）上次是什么样
function farmSave() {
  if (NET.isGuest()) return; if (!ACCT.me) { store('kairos-farm', JSON.stringify(LIFE.data())); return; }
  const id = ACCT.me.id; sync = sync.then(async () => {
    if (ACCT.me?.id !== id || NET.isGuest()) return; if (!base) return cloud1(copy(saved));
    try {
      const a = await ACCT.rpc('kairos_save', { p_room: { ...JSON.parse(base), farm: LIFE.data() }, p_rev: rev, p_force: false }); if (a.ok) { rev = a.rev; return cache(false); }
      if (!a.room) return; LIFE.merge(a.room.farm); const b = await ACCT.rpc('kairos_save', { p_room: { ...a.room, farm: LIFE.data() }, p_rev: a.rev, p_force: false }); if (b.ok && sansFarm(a.room) === base) { rev = b.rev; cache(false); }
    } catch {}
  });
}
async function cloud1(r, force) {
  r = { ...r, farm: LIFE.data() };
  if (!ACCT.me) return true; const id = ACCT.me.id; cache(true);
  try {
    const a = await ACCT.rpc('kairos_save', { p_room: r, p_rev: rev, p_force: !!force }); if (ACCT.me?.id !== id) return false;
    if (a.ok) { rev = a.rev; base = sansFarm(r); cache(false); return true; }
    if (base && a.room && sansFarm(a.room) === base) { LIFE.merge(a.room.farm); rev = a.rev; return cloud1(r, false); }   // 另一台只动过菜地
    const k = await ask('另一台设备保存过更新的布置。要用哪一份？', '用这台的', '用另一台的');
    if (ACCT.me?.id !== id) return false;
    if (k === 'yes') { rev = a.rev; return cloud1(r, true); }
    if (k === 'mid') { rev = a.rev; LIFE.merge(a.room.farm); base = sansFarm(a.room); swapRoom(safeRoom(a.room)); cache(false); return true; }
    toast('还没保存到账号'); return false;
  } catch (e) { toast('没存到账号：' + ACCT.say(e) + '。这台电脑上先留着'); return false; }
}
async function save() {
  document.activeElement?.blur?.();
  if (badUrl) { toast('链接有误，还没保存'); $('pUrl').focus(); return false; }
  if (ACCT.guest()) { store('kairos-tour', JSON.stringify(room)); toast('逛逛时不能保存，注册后会带上现在的布置'); return false; }
  if (ACCT.me) { saved = copy(room); hist = []; state(); NET.pushRoom(); if (!await cloud(copy(saved))) return false; toast('已保存到账号'); return true; }
  if (!store(KEY, JSON.stringify(room))) { toast('保存失败：浏览器不允许本地存储'); return false; }
  saved = copy(room); hist = []; state(); toast('已保存'); NET.pushRoom(); return true;
}
$('saveEdit').onclick = save;
async function quit() {
  document.activeElement?.blur?.();
  if (badUrl && !dirty()) badUrl = false;
  if (ACCT.guest()) { if (dirty()) { saved = copy(room); store('kairos-tour', JSON.stringify(room)); toast('布置先留着，注册后会带进账号'); } badUrl = false; return go('room'); }
  if (dirty()) {
    const a = await ask('有未保存的改动。', '保存并退出', '不保存');
    if (a === 'no') return; if (a === 'yes' && !await save() && (badUrl || !ACCT.me)) return; if (a === 'mid') room = copy(saved);
  }
  badUrl = false; go('room');
}
$('quitEdit').onclick = quit; $('setRoom').onclick = () => { select(null); document.body.classList.toggle('roomset'); }; $('pClose').onclick = () => { document.body.classList.remove('roomset'); select(null); };
$('toEdit').onclick = () => go('edit');
function ask(text, yes, midT) {
  $('askT').textContent = text; $('askYes').textContent = yes; $('askMid').textContent = midT || ''; $('askMid').hidden = !midT;
  const d = $('ask'); d.returnValue = 'no'; d.showModal();
  return new Promise(res => {
    $('askYes').onclick = () => d.close('yes'); $('askMid').onclick = () => d.close('mid'); $('askNo').onclick = () => d.close('no');
    d.oncancel = () => { d.returnValue = 'no'; }; d.onclose = () => res(d.returnValue || 'no');
  });
}
let tt; function toast(s, ms = 2200) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }
/* iPhone Safari：页面被浏览器顶偏（转屏、工具栏伸缩）时，固定定位的窗口画面和点击位置会错开，这里随时把页面拉回顶部，并记下真正可见的高度 */
const vv = window.visualViewport; function vfix() { if (scrollX || scrollY) scrollTo(0, 0); document.documentElement.style.setProperty('--vvh', Math.round(vv ? vv.height : innerHeight) + 'px'); }
vfix(); addEventListener('scroll', vfix, { passive: true }); addEventListener('resize', vfix); addEventListener('orientationchange', () => { vfix(); setTimeout(vfix, 350); setTimeout(vfix, 900); }); vv?.addEventListener('resize', vfix); vv?.addEventListener('scroll', vfix);

/* ---------- 页面切换 ---------- */
/* 在房间里刷新（比如网站更新后）：同一个标签页登录恢复后自动回到房间、重新连上联机 */
const IN = 'kairos-in', inMark = on => { try { on ? sessionStorage.setItem(IN, '1') : sessionStorage.removeItem(IN); } catch {} };
function go(v) {
  if (v === 'home') { if (FL) { FL = 0; draw(); ME.scatter(); } inMark(false); } else if (!ACCT.guest()) inMark(true);
  PIANO.close(); if (v === 'home') KTV.put(); view = v; document.body.dataset.view = v; sel = null; hoverU(null);
  $('menu').hidden = true;
  if (v === 'home') { V.z = 1; [...wins.values()].forEach(closeWin); TABLE.reset(); if (NET.inRoom()) NET.leave(); $('homeNote').textContent = NET.urlRoom() ? '你打开的是共享房间的链接，进入后会看到正在房间里的人。' : '演示版：房间改动只保存在这台电脑的浏览器里。'; homeNote(); }
  document.body.classList.remove('picked', 'roomset'); if (v === 'edit') { hist = []; lib(); panel(); state(); }
  if (v === 'room') {   // 绑定改过或删掉的，关掉旧窗口
    [...wins.values()].forEach(n => { if (n.media) { if (n.u && !byId(n.u)) setMode(n, 'full'); return; } const o = byId(n.u); if (o?.url && o.open !== 'tab' && n.url === o.url && n.home !== o.url) { n.home = o.url; reopen(n, o.url); }
    else if (o?.url && o.url !== n.home && o.open !== 'tab' && n.mode !== 'hidden') { if (reopen(n, o.url)) toast(`${title(o)}换成了新网页`); }   // 跟到新网址
    else if (!o || o.url !== n.home || (o.open === 'tab' && n.url === n.home)) closeWin(n); else { n.el.querySelector('header b').textContent = title(o); n.el.setAttribute('aria-label', title(o)); } });
    dock();
  }
  ME.view(v); floorUI(); draw(); requestAnimationFrame(look);
}
function homeNote() {
  if (!ACCT.on || view !== 'home') return; const r = NET.urlRoom();
  $('homeNote').textContent = !ACCT.me ? (r ? '朋友邀请你进房间，请先登录。联机需要高级账号。' : '逛逛可以试着布置，但不能保存、上传和联机。') : r && !ACCT.pro() ? '这是联机房间的邀请，需要高级账号。你可以先进自己的房间。' : r ? '你打开的是共享房间的链接，进入后会看到正在房间里的人。' : '房间保存在你的账号里。';
}
$('nick').value = load(NICK) || '';
addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'room' && document.body.classList.contains('spotting') && !document.fullscreenElement && !cur && $('menu').hidden) CAMS.show(null); });
$('enter').onsubmit = e => { e.preventDefault(); const n = $('nick').value.trim(); store(NICK, n); ME.setName(n || '访客'); nick = n || '访客'; if (ACCT.guest()) return; ACCT.profile(n, typeof ME.faceIdx() === 'number' ? ME.faceIdx() : 0); go('room'); NET.status(); const r = NET.urlRoom(); if (r && ACCT.pro()) { ME.scatter(); NET.join(r); } };
$('toHome').onclick = () => go('home');
addEventListener('keydown', e => {
  if ($('nav').open || $('ask').open || $('inv').open || /INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'Escape') { if (document.fullscreenElement) return; if (!$('menu').hidden) $('menu').hidden = true; else if (view === 'room' && cur) cur.media ? setMode(cur, byId(cur.u) ? 'mini' : 'hidden') : closeWin(cur); else if (view === 'edit') select(null); }
  if (view === 'edit') {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); del(); }
    const m = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.key], o = sel && byId(sel);
    if (m && o) { e.preventDefault(); change(() => { o.x += m[0]; o.y += m[1]; }); }
  }
});
addEventListener('beforeunload', e => { if (view === 'edit' && dirty()) e.preventDefault(); });
/* ---------- 联机时的房间数据 ---------- */
let nick = '访客', own = null;
const PAT = new Set(Object.keys(FLOORS)), num = (v, a, b) => Math.min(b, Math.max(a, +v || 0));
function safeRoom(d) {
  const pick = (o, ok) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => ok(k) && PAT.has(v)));
  if (ACCT.on && Array.isArray(d?.defs)) d.defs.slice(0, 200).forEach(f => {   // 房主的私人家具：只认格式正确的图片路径
    if (!f || !/^[0-9a-f-]{36}$/.test(f.id) || !/^[0-9a-f-]{36}\/[0-9a-f]{32}\.(png|webp)$/.test(f.path) || !['object', 'tabletop', 'wall', 'floor'].includes(f.layer)) return;
    const pw = Math.round(num(f.px_w, 1, 1024)), ph = Math.round(num(f.px_h, 1, 1024)); addDef({ id: f.id, path: f.path, layer: f.layer, name: String(f.name ?? '').slice(0, 16) || '家具', px_w: pw, px_h: ph, w: ACCT.clampW(f.w, pw, ph) }, true);
  });
  const clean = list => { const ids = new Set(); return (Array.isArray(list) ? list : []).slice(0, 200).filter(o => o && DEF[o.id] && /^[\w]{1,24}$/.test(o.uid) && !ids.has(o.uid) && ids.add(o.uid)).map(o => {
    const n = { uid: o.uid, id: o.id, x: num(o.x, -1, 31), y: num(o.y, -2, 19), f: o.f === -1 ? -1 : 1 };
    if (DEF[o.id].custom && o.w != null) n.w = ACCT.clampW(o.w, ...DEF[o.id].px);
    if (typeof o.name === 'string' && o.name) n.name = o.name.slice(0, 16);
    if (typeof o.url === 'string') { const u = normUrl(o.url.slice(0, 2000)); if (u.url) { n.url = u.url; n.open = o.open === 'tab' ? 'tab' : 'embed'; } }
    if (o.open === 'cards') n.open = 'cards';
    return n;
  }); };
  const map = MAPS[d?.map] && d.map !== 'up' ? d.map : 'small', fl = (o, m) => pick(o, k => k in MAPS[m].rooms), wl = (o, m) => pick(o, k => /^\d$/.test(k) && +k < MAPS[m].walls.length), other = {};
  Object.keys(MAPS).forEach(m => { const q = d?.other?.[m]; if (m !== map && m !== 'up' && q && typeof q === 'object') other[m] = { items: clean(q.items), floors: fl(q.floors, m), walls: wl(q.walls, m) }; });
  const r = { items: clean(d?.items), floors: fl(d?.floors, map), walls: wl(d?.walls, map), v: 2, r: Math.min(18, Math.max(2, d?.r | 0)) };
  if (d?.map) r.map = map; if (['cat', 'dog', 'none'].includes(d?.pet)) r.pet = d.pet; if (Object.keys(other).length) r.other = other;
  if (d?.up && typeof d.up === 'object' && Array.isArray(d.up.items)) r.up = { items: clean(d.up.items), floors: fl(d.up.floors, 'up'), walls: wl(d.up.walls, 'up') };
  return cardsDefault(r);
}
function swapRoom(r) { room = r; saved = copy(room); hist = []; if (view !== 'home') go('room'); else draw(); NET.repaint(); }
NET.init({
  name: () => nick, dock, using, toast, joinUse, watchMedia, peersChanged: () => { badges(); NET.status(); CAMS.refresh(); SIDE.refresh(); TABLE.peersChanged(); },
  ask: (t, y) => ask(t, y), screen: (x, y) => screenAt(x, y), occlude: () => occlude(), itemName: u => { const o = byId(u); return o?.url ? title(o) : ''; },
  alreadyWith: (id, p) => [...wins.values()].some(n => n.with === id && (p.media ? n.media && n.mode === 'full' : n.u === p.using?.u)),
  mediaLive, doors: () => ({ ...doors, ...Object.fromEntries(Object.entries(lights).map(([r, v]) => ['L:' + r, v])) }), gotDoors: d => { if (d && typeof d === 'object') Object.entries(d).slice(0, 40).forEach(([id, v]) => Array.isArray(v) && (id.startsWith('L:') ? setLight(id.slice(2), !!v[0], +v[1] || 0) : setDoor(id, !!v[0], +v[1] || 0))); },   apart,   // 灯的开关跟门一起放在状态里
  sync: m => m.k === 'door' ? setDoor(String(m.id), !!m.o, +m.t || 0, NET.peers.get(m.from)?.name || '朋友') : m.k === 'light' ? setLight(String(m.id), !!m.o, +m.t || 0, NET.peers.get(m.from)?.name || '朋友') : m.k === 'fw' ? gotFire(m) : m.k === 'farm' ? LIFE.got(m, NET.peers.get(m.from)?.name || '朋友') : m.k === 'night' ? setNight(m.on, NET.peers.get(m.from)?.name || '朋友') : SYNC.onMsg(m), game: (d, from) => d?.kt ? KTV.got(d, from) : d?.pn ? PIANO.got(d, from) : TABLE.got(d, from), safeUrl: u => { if (typeof u !== 'string' || u.length > 2000) return ''; const r = normUrl(u); return r.err || isLocal(r.url) ? '' : r.url; },
  roomData: () => ({ map: mapOf(saved), other: saved.other, up: saved.up, pet: saved.pet, farm: LIFE.data(), items: saved.items, floors: saved.floors, walls: saved.walls, r: saved.r, defs: [...new Set([...saved.items, ...Object.values(saved.other || {}).concat(saved.up || []).flatMap(m => m.items)].map(o => o.id))].map(i => DEF[i]).filter(d => d?.custom).map(d => ({ id: d.fid, path: d.path, layer: d.layer, name: d.name, px_w: d.px[0], px_h: d.px[1], w: d.w })) }),
  canOnline: () => ACCT.pro(), fl: () => FL,
  applyRoom: d => { LIFE.merge(d.farm); swapRoom(safeRoom(d)); }, farm: () => LIFE.data(), gotFarm: d => { if (LIFE.merge(d)) { LIFE.refresh(); farmSave(); } },
  roleChanged: mine => { $('toEdit').hidden = !mine; if (mine) LIFE.home(); else LIFE.visit(); if (!mine && !own) { own = copy(room); swapRoom(freshRoom()); } else if (mine && own) { const o = own; own = null; swapRoom(o); } },
  mediaEnded: id => { const w = wins.get('m:' + id); if (w) { closeWin(w); toast(`${w.name}结束了`); } },
  partnerMoved: endWith,
  replaced: id => { const ref = TABLE.yieldTo(id); toast('你在另一台设备上打开了这个房间'); setTimeout(() => { go('home'); $('homeNote').textContent = '你在另一台设备上打开了这个房间，这里已退出' + (ref ? '，牌局和裁判已交给那台设备。' : '，牌桌座位已交给那台设备。') + '想回到这台设备，重新进入房间就行。'; }, 1200); },
  full: () => { go('home'); $('homeNote').textContent = '这个房间已经满 6 人了，稍后再试。'; toast('房间已满'); },
});
const screenAt = (x, y) => { const m = svg.getScreenCTM(), b = wrap.getBoundingClientRect(), q = new DOMPoint((x + MX) * S, (y + MY) * S).matrixTransform(m); return { x: q.x - b.left, y: q.y - b.top, m: m.a * S }; };
$('dn').onclick = () => setNight(!night); paintNight();
FIRE.init({ wrap, sound: () => true, night: () => night, screen: (x, y) => { const m = svg.getScreenCTM(), b = wrap.getBoundingClientRect(), q = new DOMPoint((x + MX) * S, (y + MY) * S).matrixTransform(m); return { x: q.x - b.left, y: q.y - b.top, m: m.a * S }; } });
window.ME.init({
  occlude: () => occlude(),
  get walk() { return walkCur(); }, spawn: () => K.spawn, view: () => view,
  screen: (x, y) => { const m = svg.getScreenCTM(), b = wrap.getBoundingClientRect(), q = new DOMPoint((x + MX) * S, (y + MY) * S).matrixTransform(m); return { x: q.x - b.left, y: q.y - b.top, m: m.a * S }; },
  follow: (x, y) => { if (V.z <= 1.01) return; const w = FW / V.z, h = FH / V.z, px = (x + MX) * S, py = (y + MY) * S, a = V.x, c = V.y;
    V.x = Math.min(px - w * .28, Math.max(px - w * .72, V.x)); V.y = Math.min(py - h * .3, Math.max(py - h * .7, V.y)); if (a !== V.x || c !== V.y) look(); },
});
KTV.init({
  me: () => NET.meId() || 'me', name: () => nick, toast, send: (d, to) => NET.game(d, to), sing: t => { NET.sing(t); CAMS.refresh(); SIDE.refresh(); }, micTrack: () => NET.micTrack(), peerName: id => NET.peers.get(id)?.name || '朋友', hasPeer: id => NET.peers.has(id),
  here: () => view !== 'home', canSing: () => view === 'room' && RM().items.some(isMic), changed: () => drawTags(), stand: () => { const o = RM().items.find(isMic); if (o) ME.jump(o.x + .1, o.y + .34); },
  show: on => { const n = wins.get('ktv'); if (on) { if (!n && view === 'room' && RM().items.some(o => o.id === 'tv')) openKtv('mini'); } else if (n && n.mode !== 'full') closeWin(n); },
});
PIANO.init({
  peers: () => NET.peers.size, send: d => NET.game(d), hears: id => { const p = NET.peers.get(id); return !!p && view !== 'home' && !NET.blocked(id) && !NET.deaf(id) && !apart(p); }, vol: id => { const p = NET.peers.get(id); return p ? Math.min(2, NET.voice.get(p)) : 1; },
  playing: (id, first) => { const p = NET.peers.get(id); if (p && first) toast(p.name + '在弹琴'); },
});
MAIL.init({ toast, art: art(DEF.mailbox) });
LIFE.init({
  wrap, layer, menu: $('menu'), toast, byId, view: () => view, draw: () => { if (view !== 'edit') draw(); }, openMenu: showMenu, send: d => NET.sync(d), save: farmSave,
  rect: o => { const r = rectOf(o), b = wrap.getBoundingClientRect(); return { ...r, x: r.x - b.left, y: r.y - b.top }; }, plots: () => room.items.filter(o => o.id === 'veggie').concat((room.up?.items || []).filter(o => o.id === 'veggie')),
  pet: () => room.pet || 'cat', px: (x, y) => [(x + MX) * S, (y + MY) * S], up: () => curMap === 'up' ? p => p.y > K.house[3] - .5 || p.x < K.house[0] || p.x > K.house[2] : null,   // 在二楼只看得到院子里的
  world: () => { const M = MAPS[mapOf(room)], its = room.items.filter(o => DEF[o.id] && DEF[o.id].layer === 'object'); return { key: mapOf(room) + its.map(o => o.id + o.x + ',' + o.y).join(';'), ids: M.ids, polys: M.walk.polys, walls: M.walk.walls, items: its.map(o => { const { w, h } = size(o); return [o.x - w / S / 2, o.y - Math.min(.6, h / S * .45), o.x + w / S / 2, o.y, o.y - h / S]; }) }; },
});
if (!ACCT.on || ACCT.guest()) { try { LIFE.load(JSON.parse(load('kairos-farm'))); } catch {} }
go('home');

CAMS.init({ name: () => nick, micOn: () => !!NET.micTrack(), micTrack: () => NET.micTrack() });
{ const c = ME.hooks.cam, f = ME.hooks.face; ME.hooks.cam = () => { c?.(); CAMS.refresh(); }; ME.hooks.face = () => { f?.(); CAMS.refresh(); }; }
$('micBtn').addEventListener('click', () => setTimeout(() => { CAMS.refresh(); SIDE.refresh(); }, 600));
SIDE.init({ name: () => nick, micOn: () => !!NET.micTrack() });
TABLE.init({ tables: () => [...room.items, ...(mapOf(room) === 'small' && room.up?.items || [])].filter(o => o.open === 'cards').map(o => o.uid), name: () => nick, toast, changed: drawTags, cam: id => { if (id === 'me') return ME.camTrack() || null; const p = NET.peers.get(id); return p && p.cam && !NET.blocked?.(id) && (p.on || NET.party()) && p.stream?.getVideoTracks().length ? p.stream : null; } });

/* ---------- 账号 ---------- */
const OWN = 'kairos-owner', MARK = 'kairos-uid', wipe = k => { try { localStorage.removeItem(k); } catch {} };
let toured = false, tour0 = '';
ACCT.init({
  toast, homeNote, browse() { nick = '访客'; ME.setName('先逛逛'); toured = true; tour0 ||= JSON.stringify(room); go('room'); NET.status(); $('meChip').textContent = '先逛逛 · 注册后可保存'; if (NET.urlRoom()) toast('这是联机房间的邀请，登录高级账号才能进；先带你看默认房间'); }, canLeave: async () => view !== 'edit' || !dirty() || await ask('有未保存的改动，退出登录会丢掉。', '退出登录') === 'yes',
  async login(me) {
    me.furniture.forEach(f => addDef(f)); const first = !load(MARK); let legacy = toured && JSON.stringify(room) !== tour0 ? copy(room) : null; toured = false; try { const t = JSON.parse(load('kairos-tour')); if (!legacy && t?.items) legacy = t; } catch {} wipe('kairos-tour');
    if (first && load(KEY)) legacy = copy(room);   // 这台电脑上没账号时布置过的房间，带进新账号
    rev = me.rev; let r = me.room ? safeRoom(me.room) : legacy ? safeRoom(legacy) : freshRoom();
    let c = null; try { c = JSON.parse(load('kairos-room-' + me.id)); } catch {}
    let push = !me.room && !!legacy;
    if (c?.dirty && c.room) {   // 上次断网没传上去的
      if (c.rev === me.rev) { r = safeRoom(c.room); push = true; }
      else { const k = await ask('这台电脑上有一份没传到账号的布置，另一台设备也保存过。要用哪一份？', '用这台的', '用另一台的'); if (k === 'yes') { r = safeRoom(c.room); push = true; } }
    }
    LIFE.load(me.room?.farm); base = me.room ? sansFarm(me.room) : '';
    room = r; saved = copy(r); hist = []; own = null; sel = null; tab = 'all'; draw();
    let key = me.owner_key; if (!key && first) { try { const k = JSON.parse(load(OWN)); if (k?.id && k.jwk) key = await ACCT.rpc('kairos_owner', { p_key: k }); } catch {} }
    if (key) store(OWN, JSON.stringify(key)); else wipe(OWN);
    store(MARK, me.id); $('nick').value = me.nick || load(NICK) || ''; if (me.nick || me.face) ME.setFace(me.face); ME.setAvatar(me.avatar);
    if (push) await cloud(copy(saved)); else cache(false);
    let back = false; try { back = !!sessionStorage.getItem(IN); } catch {}
    if (back && view === 'home') setTimeout(() => { if (view === 'home' && ACCT.me) $('enter').requestSubmit(); }, 0);
  },
  logout() { ME.setAvatar(null); wipe('kairos-tour'); if (view !== 'home') { saved = copy(room); go('home'); } wipe(OWN); wipe(NICK); $('nick').value = ''; K.items.length && Object.keys(DEF).forEach(k => DEF[k].custom && delete DEF[k]); room = freshRoom(); saved = copy(room); hist = []; own = null; tour0 = ''; LIFE.load(null); base = ''; draw(); },
  furniture(f, isNew) { const id = addDef(f); lib(); draw(); if (isNew) { tab = 'mine'; lib(); put(id); toast('已放进我的家具，拖动可换位置'); } else { panel(); toast('已修改'); if (saved.items.some(o => o.id === id)) NET.pushRoom(); } },
});
})();
