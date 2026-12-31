/* 明暗斗地主：两副牌带王 108 张，五人，每人 20 张，8 张底牌。不叫地主：发完牌翻一张牌（不翻王），
   第一副的这张在谁手里，谁就是明地主（拿底牌、先出）；第二副的这张在谁手里，谁就是暗地主，这张牌是他的万能牌（除了王什么都能当）。
   明地主 + 暗地主一伙，另外三人是农民；谁先出完，他那一伙就赢。两张都在同一人手里：他一个人打四个。
   炸弹 4 张起，张数多的大，同张数比点数；四张王是天王炸，最大。计分简单输赢：赢的每人 +1、输的每人 −1，一个人打四个时他 ±2。
   接口和 DDZ 一样（deal / act / played / view / decide / hints / analyze / beats / RULES），画面在 table.js */
window.MDZ = (() => {
'use strict';
const C = CARDS, RK = C.RANKS, N = 5;
const val = id => { const c = C.info(id); return c.joker ? 15 + c.joker : c.rank === 0 ? 15 : c.rank + 2; };
const VN = v => v === 16 ? '小王' : v === 17 ? '大王' : v === 15 ? '2' : v === 14 ? 'A' : RK[v - 2];
const NAMES = { 1: '单张', 2: '对子', 3: '三张', 31: '三带一', 32: '三带一对', S: '顺子', D: '连对', P: '飞机', P1: '飞机带翅膀', P2: '飞机带翅膀', B: '炸弹', K: '天王炸' };
const mkc = (type, key, n, bomb = 0) => ({ type, key, n, bomb, name: type === 'B' ? `${n} 张炸弹` : NAMES[type] });
/* 按点数列表判断牌型（两副牌：同点数最多 8 张，王各 2 张） */
function byVals(vs) {
  const n = vs.length; if (!n) return [];
  const cnt = {}; vs.forEach(v => { cnt[v] = (cnt[v] || 0) + 1; });
  const keys = Object.keys(cnt).map(Number).sort((a, b) => a - b), out = [];
  if (n === 4 && cnt[16] === 2 && cnt[17] === 2) return [mkc('K', 17, 4, 99)];
  const run = (lo, len, need) => { for (let v = lo; v < lo + len; v++) if ((cnt[v] || 0) < need) return false; return lo + len - 1 <= 14; };
  if (keys.length === 1) { const v = keys[0]; if (n === 1) out.push(mkc(1, v, 1)); if (n === 2) out.push(mkc(2, v, 2)); if (n === 3) out.push(mkc(3, v, 3)); if (n >= 4 && v < 16) out.push(mkc('B', v, n, n)); }
  for (const v of keys) {
    if (cnt[v] === 3 && n === 4 && v < 16) out.push(mkc(31, v, 4));
    if (cnt[v] === 3 && n === 5 && keys.length === 2 && keys.some(k => k !== v && cnt[k] === 2)) out.push(mkc(32, v, 5));
  }
  const lo = keys[0], len = keys.length;
  if (n >= 5 && keys.every(k => cnt[k] === 1) && keys[len - 1] - lo === len - 1 && run(lo, len, 1)) out.push(mkc('S', lo, n));
  if (n >= 6 && keys.every(k => cnt[k] === 2) && keys[len - 1] - lo === len - 1 && run(lo, len, 2)) out.push(mkc('D', lo, n));
  for (let k = Math.floor(n / 3); k >= 2; k--) for (let s = 3; s + k - 1 <= 14; s++) {
    if (!run(s, k, 3)) continue;
    const rest = { ...cnt }; for (let v = s; v < s + k; v++) rest[v] -= 3;
    const left = Object.values(rest).reduce((a, b) => a + b, 0);
    if (n === 3 * k && keys.every(v => v >= s && v < s + k && cnt[v] === 3)) out.push(mkc('P', s, n));
    else if (n === 4 * k && left === k) out.push(mkc('P1', s, n));
    else if (n === 5 * k && Object.entries(rest).every(([v, c]) => c % 2 === 0 && (c === 0 || +v < 16))) out.push(mkc('P2', s, n));
  }
  return out;
}
/* wild：暗地主的万能牌编号。牌里有它就试着当成 3…2 里的每一种（不当王），每种牌型留最大的理解 */
function analyze(ids, wild) {
  const vs = ids.map(val), wi = wild != null ? ids.indexOf(wild) : -1, all = [];
  if (wi < 0) all.push(...byVals(vs));
  else for (let v = 3; v <= 15; v++) { const t = vs.slice(); t[wi] = v; byVals(t).forEach(c => all.push({ ...c, wv: v })); }
  const best = {}; all.forEach(c => { const k = c.type === 'B' ? 'B' : c.type; const b = best[k]; if (!b || (c.type === 'B' ? (c.n > b.n || (c.n === b.n && c.key > b.key)) : c.key > b.key)) best[k] = c; });
  return Object.values(best).map(c => wi >= 0 ? { ...c, name: c.name + `（万能牌当 ${VN(c.wv)}）` } : c);
}
function beats(a, b) {
  if (!b) return true;
  if (a.type === 'K') return true; if (b.type === 'K') return false;
  if (a.bomb && !b.bomb) return true; if (!a.bomb && b.bomb) return false;
  if (a.bomb && b.bomb) return a.n > b.n || (a.n === b.n && a.key > b.key);
  return a.type === b.type && a.n === b.n && a.key > b.key;
}

/* ================= 裁判 ================= */
const ACTS = [];
const wildOf = S => S.md?.wild ?? null;
function deal(S, ctx) {
  const seated = S.seats.filter(Boolean).length; if (seated < N) return '明暗斗地主要五个人都坐下，空位可以加机器人';
  let cards, hands, k, a, d;
  for (let t = 0; t < 50; t++) {
    cards = C.shuffle(C.deck(2, true)); hands = Array.from({ length: N }, (_, s) => cards.slice(s * 20, s * 20 + 20));
    const faces = Array.from({ length: 52 }, (_, i) => i).filter(i => hands.some(h => h.includes(i)) && hands.some(h => h.includes(i + 54)));
    if (!faces.length) continue; k = faces[ctx.pick(faces.length)];
    a = hands.findIndex(h => h.includes(k)); d = hands.findIndex(h => h.includes(k + 54)); break;
  }
  S.hands = hands; S.hands[a] = [...S.hands[a], ...cards.slice(100)];
  S.md = { flip: k, lord: a, dark: d, wild: k + 54, shown: false, bottom: cards.slice(100), n: Array(N).fill(0), bombs: 0, win: '', solo: a === d };
  S.dz = S.md;   // table.js 里斗地主的通用代码看 S.dz
  Object.assign(S, { rest: [], gid: ctx.rid(), phase: 'play', plays: Array(N).fill(null), done: [], top: null, trib: null, hist: [], turn: a,
    note: `翻到 ${C.info(k).label}：${S.seats[a].name}是明地主，拿走底牌先出。另一副的 ${C.info(k).label} 在谁手里，谁就是暗地主` });
}
function act() { }
function played(S, s, combo) {
  const z = S.md; z.n[s]++; if (combo?.bomb) z.bombs++;
  if (S.plays[s]?.c?.includes(z.wild) && !z.shown) { z.shown = true; S.note = `${S.seats[z.dark].name}打出了万能牌，是暗地主！`; }
  if (S.hands[s].length) return false;
  const lords = z.solo ? [z.lord] : [z.lord, z.dark], lw = lords.includes(s), far = S.seats.map((x, q) => q).filter(q => !lords.includes(q));
  const sc = S.match.score || (S.match.score = {}), nm = q => S.seats[q].name, add = (q, p) => { sc[nm(q)] = (sc[nm(q)] || 0) + p; };
  const lp = z.solo ? 2 : 1; lords.forEach(q => add(q, lw ? lp : -lp)); far.forEach(q => add(q, lw ? -1 : 1));
  z.win = lw ? 'lord' : 'farm'; z.shown = true; window.KING?.add(S, [lw ? lords.map(nm) : far.map(nm)]);   // 今晚游戏之王：赢的一方每人 3 分
  Object.assign(S, { phase: 'over', turn: -1, top: null, done: [] });
  const who = z.solo ? `${nm(z.lord)}一个人当明暗地主` : `明地主${nm(z.lord)}、暗地主${nm(z.dark)}`;
  S.note = `${lw ? '地主' : '农民'}赢了！${who}。${lords.map(q => `${nm(q)} ${lw ? '+' : '−'}${lp}`).concat(far.map(q => `${nm(q)} ${lw ? '−' : '+'}1`)).join('，')}`;
  return true;
}
/* 每个人看到的不一样：暗地主是谁、万能牌是哪张，只有暗地主自己知道；打出万能牌或者结束后大家都知道 */
function view(S, you) {
  const z = S.md; if (!z || !S.dz) return { lord: -1, dark: -1, bottom: null, mul: 1, score: score(S), win: '', md: true };
  const open = z.shown || S.phase === 'over', mine = you >= 0 && you === z.dark;
  return { md: true, lord: z.lord, dark: open || mine ? z.dark : -1, iDark: mine, solo: open || mine ? z.solo : false, wild: open || mine ? z.wild : null, flip: z.flip,
    bottom: z.bottom, mul: 1, score: score(S), win: z.win, n: z.n, bombs: z.bombs, extra: [] };
}
const score = S => Object.entries(S.match?.score || {}).sort((a, b) => b[1] - a[1]);

/* ================= 机器人 ================= */
const byV = h => { const m = new Map(); C.sortPower(h, '').slice().reverse().forEach(id => { const v = val(id); if (!m.has(v)) m.set(v, []); m.get(v).push(id); }); return m; };
function cost(h) {   // 这手牌大概要出几次（越少越好）
  const cnt = {}; h.forEach(id => { const v = val(id); cnt[v] = (cnt[v] || 0) + 1; });
  let hands = 0, wings = 0;
  if (cnt[16] === 2 && cnt[17] === 2) { hands++; cnt[16] = cnt[17] = 0; }
  for (let v = 3; v <= 15; v++) if (cnt[v] >= 4) { hands++; cnt[v] = 0; }
  for (let s = 3; s <= 13; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] === 3) k++; if (k >= 2) { hands++; wings += k; for (let v = s; v < s + k; v++) cnt[v] -= 3; s += k - 1; } }
  for (let guard = 0; guard < 4; guard++) {
    let best = null;
    for (let s = 3; s <= 10; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] >= 1) k++; if (k >= 5) { const sg = Array.from({ length: k }, (_, i) => cnt[s + i] === 1).filter(Boolean).length; if (sg >= 3 && (!best || sg > best.sg)) best = { s, k, sg }; } }
    if (!best) break; hands++; for (let v = best.s; v < best.s + best.k; v++) cnt[v]--;
  }
  for (let s = 3; s <= 12; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] === 2) k++; if (k >= 3) { hands++; for (let v = s; v < s + k; v++) cnt[v] -= 2; s += k - 1; } }
  let p = 0, sg = 0;
  for (let v = 3; v <= 17; v++) { const c = cnt[v] || 0; if (c === 3) { hands++; wings++; } else if (c === 2) p++; else if (c === 1) sg++; }
  const big = (cnt[15] || 0) + (cnt[16] || 0) + (cnt[17] || 0);
  return hands + p + sg - Math.min(wings, p + sg) - Math.min(sg, big) * .5;
}
function cands(h, wild) {   // 能出的各种牌；万能牌只按本来的点数拆（整手出完时 analyze 会用上它）
  const m = byV(h), vs = [...m.keys()].sort((a, b) => a - b), out = [], g = v => m.get(v) || [], c = v => g(v).length;
  const kick = (skip, k, pair) => { const pool = vs.filter(v => !skip.includes(v) && c(v) >= (pair ? 2 : 1) && c(v) < 4 && v < 16).sort((a, b) => ((c(a) === (pair ? 2 : 1)) ? 0 : 1) - ((c(b) === (pair ? 2 : 1)) ? 0 : 1) || a - b);
    if (pool.length < k) return null; return pool.slice(0, k).flatMap(v => g(v).slice(0, pair ? 2 : 1)); };
  vs.forEach(v => {
    out.push(g(v).slice(0, 1)); if (c(v) >= 2) out.push(g(v).slice(0, 2));
    if (c(v) >= 3 && c(v) < 4) { const t = g(v).slice(0, 3); out.push(t); const a = kick([v], 1), b = kick([v], 1, true); if (a) out.push([...t, ...a]); if (b) out.push([...t, ...b]); }
    if (c(v) >= 4 && v < 16) out.push(g(v));
  });
  if (c(16) === 2 && c(17) === 2) out.push([...g(16), ...g(17)]);
  for (let s = 3; s <= 14; s++) for (let k = 2; s + k - 1 <= 14; k++) {
    const r = Array.from({ length: k }, (_, i) => s + i);
    if (k >= 5 && r.every(v => c(v) >= 1)) out.push(r.map(v => g(v)[0]));
    if (k >= 3 && r.every(v => c(v) >= 2)) out.push(r.flatMap(v => g(v).slice(0, 2)));
    if (r.every(v => c(v) === 3)) { const t = r.flatMap(v => g(v).slice(0, 3)); out.push(t); const a = kick(r, k), b = kick(r, k, true); if (a) out.push([...t, ...a]); if (b) out.push([...t, ...b]); }
    if (!r.every(v => c(v) >= 1)) break;
  }
  return out.map(ids => ({ ids, cs: analyze(ids, ids.includes(wild) ? wild : null) })).filter(x => x.cs.length);
}
const minus = (h, ids) => h.filter(x => !ids.includes(x));
function decide(v) {
  const me = v.you, z = v.ddz; if (me < 0 || !z || v.phase !== 'play' || v.turn !== me) return null;
  const h = v.hand, wild = z.iDark ? z.wild : null, L = z.lord, D = z.dark;
  const lordSide = me === L || me === D, mates = lordSide ? [L, D].filter(q => q >= 0 && q !== me) : v.seats.map((x, q) => q).filter(q => q !== me && q !== L && q !== D && D >= 0);
  const enemies = v.seats.map((x, q) => q).filter(q => q !== me && !mates.includes(q) && (lordSide || q === L || q === D));
  const en = Math.min(...enemies.map(q => v.seats[q]?.n ?? 20), 20), top = v.top && v.top.seat !== me ? v.topCombo : null;
  const all = analyze(h, wild).filter(x => beats(x, top)); if (all.length) return { t: 'play', c: h, k: all[0].type };
  const list = cands(h, wild);
  if (!top) {
    let best = null; const maxSingle = Math.max(...h.map(val));
    for (const x of list) {
      const c0 = x.cs.find(q => !q.bomb); if (!c0) continue;
      const rest = minus(h, x.ids); let sc = cost(rest) * 10 + c0.key / 3 - x.ids.length * .4;
      if (c0.key >= 15 && rest.length > 4) sc += 6; if (en === 1 && c0.type === 1 && c0.key < maxSingle) sc += 25; if (en === 2 && c0.type === 2) sc += 12;
      if (!best || sc < best.sc) best = { sc, x, c0 };
    }
    if (best) return { t: 'play', c: best.x.ids, k: best.c0.type };
    const b = list.find(x => x.cs.some(q => q.bomb)); return b ? { t: 'play', c: b.ids, k: b.cs[0].type } : { t: 'play', c: [C.sortPower(h, '').pop()], k: 1 };
  }
  if (mates.includes(v.top.seat)) return { t: 'pass' };   // 知道是自己人出的，不压
  let best = null;
  for (const x of list) for (const q of x.cs) {
    if (q.bomb || !beats(q, top)) continue;
    const sc = cost(minus(h, x.ids)) * 10 + q.key / 3 - (en === 1 && q.type === 1 ? q.key : 0);
    if (!best || sc < best.sc) best = { sc, x, q };
  }
  const enemyTop = lordSide ? !mates.includes(v.top.seat) : v.top.seat === L || v.top.seat === D;
  if (best && (enemyTop || best.q.key < 13 || en <= 4)) return { t: 'play', c: best.x.ids, k: best.q.type };
  if (enemyTop && (en <= 6 || top.bomb || cost(h) <= 2)) {
    const bs = list.flatMap(x => x.cs.filter(q => q.bomb && beats(q, top)).map(q => ({ x, q }))).sort((a, b) => a.q.n - b.q.n || a.q.key - b.q.key);
    if (bs.length) return { t: 'play', c: bs[0].x.ids, k: bs[0].q.type };
  }
  return { t: 'pass' };
}
function hints(v) {
  const top = v.top && v.top.seat !== v.you ? v.topCombo : null, out = [], seen = new Set(), wild = v.ddz?.iDark ? v.ddz.wild : null;
  const d = decide({ ...v, phase: 'play', turn: v.you }); if (d && d.t === 'play') out.push(d.c);
  const l = cands(v.hand, wild).flatMap(x => x.cs.filter(q => beats(q, top)).map(q => ({ ids: x.ids, q })));
  l.sort((a, b) => (a.q.bomb - b.q.bomb) || (top ? 0 : a.ids.length - b.ids.length) || a.q.key - b.q.key).forEach(x => out.push(x.ids));
  return out.filter(c => { const k = c.slice().sort((a, b) => a - b).join(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ================= 规则页 ================= */
const cd = (r, s = 0) => r === '小王' ? 52 : r === '大王' ? 53 : s * 13 + RK.indexOf(r);
const RULES = [
  { id: 'win', h: '怎么赢', body: [['p', '五个人，两副牌带王。明地主和暗地主一伙，另外三个人是农民。'], ['p', '谁先出完，他那一伙就赢。'], ['p', '暗地主是谁一开始只有他自己知道，打出万能牌就暴露了。']] },
  { id: 'lord', h: '明地主和暗地主', body: [['ol', ['每人 20 张，留 8 张底牌。不叫地主。', '发完牌翻一张牌（不会翻到王）。第一副的这张在谁手里，谁就是明地主，拿走 8 张底牌先出。', '第二副的这张在谁手里，谁就是暗地主。这张牌是他的万能牌，除了大小王，当什么牌都行。', '两张都在同一个人手里：他一个人打四个。']]] },
  { id: 'rank', h: '牌的大小', body: [['p', '不分花色，从小到大：'], ['order', [cd('3'), cd('10', 1), cd('K', 2), cd('A', 3), cd('2'), cd('小王'), cd('大王')]]] },
  { id: 'combo', h: '牌型', body: [
    ['ex', [['单张', [cd('7')]], ['对子', [cd('9'), cd('9', 1)]], ['三张', [cd('5'), cd('5', 1), cd('5', 2)]], ['三带一', [cd('8'), cd('8', 1), cd('8', 2), cd('3', 3)]], ['三带一对', [cd('J'), cd('J', 1), cd('J', 2), cd('4'), cd('4', 3)]]]],
    ['ex', [['顺子：5 张以上连着', [cd('3'), cd('4', 1), cd('5', 2), cd('6', 3), cd('7')]], ['连对：3 对以上连着', [cd('5'), cd('5', 1), cd('6', 2), cd('6', 3), cd('7'), cd('7', 1)]]]],
    ['ex', [['飞机：两个以上连着的三张', [cd('9'), cd('9', 1), cd('9', 2), cd('10'), cd('10', 1), cd('10', 2)]], ['飞机带翅膀', [cd('Q'), cd('Q', 1), cd('Q', 2), cd('K'), cd('K', 1), cd('K', 2), cd('3'), cd('6', 1)]]]],
    ['p', '顺子、连对、飞机最大只能连到 A，2 和王不能连。压牌要出同一种牌型、同样张数、更大的牌。没有四带二。']] },
  { id: 'bomb', h: '炸弹', body: [['ex', [['炸弹：4 张以上一样', [cd('4'), cd('4', 1), cd('4', 2), cd('4', 3), cd('4') + 54]], ['天王炸：四张王', [cd('小王'), cd('小王') + 54, cd('大王'), cd('大王') + 54]]]], ['p', '炸弹能压任何普通牌型。张数多的炸弹大，张数一样比点数。天王炸最大。']] },
  { id: 'play', h: '出牌', body: [['ol', ['明地主先出，然后按座位顺序轮流。', '轮到你时，出一手能压过上一手的牌，或者点「不要」。', '其他人都不要，最后出牌的人重新出，牌型随意。', '万能牌会标「万」，只有暗地主自己看得到。']]] },
  { id: 'score', h: '计分', body: [['p', '简单输赢：赢的一方每人 +1，输的一方每人 −1。一个人打四个时，他赢 +2、输 −2。分数多局累计。']] },
];

return { ACTS, val, VN, analyze, beats, deal, act, played, view, decide, hints, RULES, wildOf, N };
})();
