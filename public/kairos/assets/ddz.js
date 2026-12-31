/* 斗地主：一副牌 54 张，三人，每人 17 张，3 张底牌。叫地主＋抢地主（每抢一次 ×2），炸弹、王炸、春天、反春各 ×2。
   牌的编号沿用 cards.js（花色×13+点数，52 小王，53 大王）；这里只管规则、计分和机器人，画面在 table.js */
window.DDZ = (() => {
'use strict';
const C = CARDS, RK = C.RANKS;
/* 点数：3…K=3…13，A=14，2=15，小王 16，大王 17 */
const val = id => { const c = C.info(id); return c.joker ? 15 + c.joker : c.rank === 0 ? 15 : c.rank + 2; };
const VN = v => v === 16 ? '小王' : v === 17 ? '大王' : v === 15 ? '2' : v === 14 ? 'A' : RK[v - 2];
const NAMES = { 1: '单张', 2: '对子', 3: '三张', 31: '三带一', 32: '三带一对', S: '顺子', D: '连对', P: '飞机', P1: '飞机带翅膀', P2: '飞机带翅膀', 41: '四带二', 42: '四带两对', B: '炸弹', K: '王炸' };
const mkc = (type, key, n, bomb = 0) => ({ type, key, n, bomb, name: NAMES[type] });
/* 一手牌可能有几种理解（比如 33334444 既是四带两对也是飞机带翅膀），全部列出来 */
function analyze(ids) {
  const n = ids.length; if (!n) return [];
  const vs = ids.map(val), cnt = {}; vs.forEach(v => { cnt[v] = (cnt[v] || 0) + 1; });
  const keys = Object.keys(cnt).map(Number).sort((a, b) => a - b), out = [];
  const run = (lo, len, need) => { for (let v = lo; v < lo + len; v++) if ((cnt[v] || 0) < need) return false; return lo + len - 1 <= 14; };
  if (n === 2 && cnt[16] && cnt[17]) return [mkc('K', 17, 2, 2)];
  if (keys.length === 1) { const v = keys[0]; if (n === 1) out.push(mkc(1, v, 1)); if (n === 2) out.push(mkc(2, v, 2)); if (n === 3) out.push(mkc(3, v, 3)); if (n === 4) out.push(mkc('B', v, 4, 1)); }
  for (const v of keys) {
    if (cnt[v] === 3 && n === 4) out.push(mkc(31, v, 4));
    if (cnt[v] === 3 && n === 5 && keys.length === 2 && keys.some(k => k !== v && cnt[k] === 2)) out.push(mkc(32, v, 5));
    if (cnt[v] === 4 && n === 6) out.push(mkc(41, v, 6));
    if (cnt[v] === 4 && n === 8 && keys.every(k => k === v || cnt[k] % 2 === 0) && !(cnt[16] || cnt[17])) out.push(mkc(42, v, 8));
  }
  const lo = keys[0], len = keys.length;
  if (n >= 5 && keys.every(k => cnt[k] === 1) && keys[len - 1] - lo === len - 1 && run(lo, len, 1)) out.push(mkc('S', lo, n));
  if (n >= 6 && keys.every(k => cnt[k] === 2) && keys[len - 1] - lo === len - 1 && run(lo, len, 2)) out.push(mkc('D', lo, n));
  /* 飞机：两个以上连着的三张（2 和王不能连），可以带同样多的单张或对子 */
  for (let k = Math.floor(n / 3); k >= 2; k--) {
    for (let s = 3; s + k - 1 <= 14; s++) {
      if (!run(s, k, 3)) continue;
      const rest = { ...cnt }; for (let v = s; v < s + k; v++) rest[v] -= 3;
      const left = Object.values(rest).reduce((a, b) => a + b, 0);
      if (n === 3 * k) out.push(mkc('P', s, n));
      else if (n === 4 * k && left === k) out.push(mkc('P1', s, n));
      else if (n === 5 * k && Object.entries(rest).every(([v, c]) => c % 2 === 0 && (c === 0 || +v < 16))) out.push(mkc('P2', s, n));
    }
  }
  const best = {}; out.forEach(c => { if (!best[c.type] || best[c.type].key < c.key) best[c.type] = c; }); return Object.values(best);   // 每种牌型只留最大的理解
}
function beats(a, b) {
  if (!b) return true;
  if (a.type === 'K') return true; if (b.type === 'K') return false;
  if (a.bomb && !b.bomb) return true; if (!a.bomb && b.bomb) return false;
  if (a.bomb && b.bomb) return a.key > b.key;
  return a.type === b.type && a.n === b.n && a.key > b.key;
}

/* ================= 裁判 ================= */
const ACTS = ['bid'];
function deal(S, ctx, again) {
  const seated = S.seats.filter(Boolean).length; if (seated < 3) return '斗地主要三个人都坐下，空位可以加机器人';
  const cards = C.shuffle(C.deck(1, true));
  S.hands = [0, 1, 2].map(s => cards.slice(s * 17, s * 17 + 17));
  const first = ctx.pick(3);
  S.dz = { bottom: cards.slice(51), first, step: 0, caller: -1, cand: -1, robs: 0, mul: 1, lord: -1, n: [0, 0, 0], bombs: 0, win: '', extra: [] };
  Object.assign(S, { rest: [], gid: ctx.rid(), phase: 'bid', plays: [null, null, null], done: [], top: null, trib: null, hist: [], turn: first, note: (again ? '没人叫地主，重新发牌。' : '') + `从${S.seats[first].name}开始叫地主` });
}
function act(S, d, ctx) {
  const z = S.dz, s = S.seats.findIndex(x => x && x.id === ctx.from);
  if (d.t !== 'bid' || S.phase !== 'bid' || !z || s < 0 || s !== S.turn) return;
  ctx.snap(ctx.from);
  const yes = !!d.yes, fin = z.step >= 3;
  let w;
  if (z.caller < 0) { w = yes ? '叫地主' : '不叫'; if (yes) z.caller = z.cand = s; }
  else { w = yes ? '抢地主' : '不抢'; if (yes) { z.cand = s; z.robs++; z.mul *= 2; } }
  z.step++; S.plays[s] = { w }; S.note = '';
  if (fin) return lord(S, z.cand);
  if (z.step < 3) { S.turn = (s + 1) % 3; return true; }
  if (z.caller < 0) { deal(S, ctx, true); return true; }
  if (!z.robs) return lord(S, z.caller);
  S.turn = z.caller; S.note = `${S.seats[z.caller].name}最后决定抢不抢`; return true;
}
function lord(S, s) {
  const z = S.dz; z.lord = s; S.hands[s] = [...S.hands[s], ...z.bottom];
  Object.assign(S, { phase: 'play', turn: s, top: null, plays: [null, null, null], note: `${S.seats[s].name}当地主，拿走底牌先出` }); return true;
}
/* 出了一手：记张数、炸弹翻倍；出完了就结算 */
function played(S, s, combo) {
  const z = S.dz; z.n[s]++; if (combo?.bomb) { z.mul *= 2; z.bombs++; }
  if (S.hands[s].length) return false;
  const L = z.lord, lw = s === L, far = [0, 1, 2].filter(q => q !== L);
  if (lw && far.every(q => !z.n[q])) { z.mul *= 2; z.extra.push('春天'); }
  if (!lw && z.n[L] === 1) { z.mul *= 2; z.extra.push('反春'); }
  const u = z.mul, sc = S.match.score || (S.match.score = {}), nm = q => S.seats[q].name, add = (q, p) => { sc[nm(q)] = (sc[nm(q)] || 0) + p; };
  add(L, lw ? 2 * u : -2 * u); far.forEach(q => add(q, lw ? -u : u));
  z.win = lw ? 'lord' : 'farm'; window.KING?.add(S, [lw ? [nm(L)] : far.map(nm)]);   // 今晚游戏之王：赢的一方每人 3 分
  Object.assign(S, { phase: 'over', turn: -1, top: null, done: [] });
  const tag = [...(z.bombs ? [`炸弹 ${z.bombs} 个`] : []), ...z.extra].join('、');
  S.note = `${lw ? `地主${nm(L)}赢了` : `农民${far.map(nm).join('和')}赢了`}！${tag ? tag + '，' : ''}本局 ×${u}：${nm(L)} ${lw ? '+' : '−'}${2 * u}，${far.map(q => `${nm(q)} ${lw ? '−' : '+'}${u}`).join('，')}`;
  return true;
}
function view(S) {
  const z = S.dz; if (!z) return { lord: -1, bottom: null, mul: 1, caller: -1, final: false, score: score(S), win: '' };
  return { lord: z.lord, bottom: z.lord >= 0 || S.phase === 'over' ? z.bottom : null, mul: z.mul, caller: z.caller, final: z.step >= 3, score: score(S), win: z.win, n: z.n, bombs: z.bombs, extra: z.extra };
}
const score = S => Object.entries(S.match?.score || {}).sort((a, b) => b[1] - a[1]);

/* ================= 机器人 ================= */
const byV = h => { const m = new Map(); C.sortPower(h, '').slice().reverse().forEach(id => { const v = val(id); if (!m.has(v)) m.set(v, []); m.get(v).push(id); }); return m; };
/* 拆牌估算：这手牌最少大概要出几次（越少越好） */
function cost(h) {
  const cnt = {}; h.forEach(id => { const v = val(id); cnt[v] = (cnt[v] || 0) + 1; });
  let hands = 0, wings = 0;
  if (cnt[16] && cnt[17]) { hands++; cnt[16] = cnt[17] = 0; }
  for (let v = 3; v <= 15; v++) if (cnt[v] === 4) { hands++; cnt[v] = 0; }
  for (let s = 3; s <= 13; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] >= 3) k++; if (k >= 2) { hands++; wings += k; for (let v = s; v < s + k; v++) cnt[v] -= 3; s += k - 1; } }
  for (let guard = 0; guard < 4; guard++) {   // 顺子：拿掉后单张变少才拿
    let best = null;
    for (let s = 3; s <= 10; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] >= 1) k++; if (k >= 5) { const singles = Array.from({ length: k }, (_, i) => cnt[s + i] === 1).filter(Boolean).length; if (singles >= 3 && (!best || singles > best.sg)) best = { s, k, sg: singles }; } }
    if (!best) break; hands++; for (let v = best.s; v < best.s + best.k; v++) cnt[v]--;
  }
  for (let s = 3; s <= 12; s++) { let k = 0; while (s + k <= 14 && cnt[s + k] === 2) k++; if (k >= 3) { hands++; for (let v = s; v < s + k; v++) cnt[v] -= 2; s += k - 1; } }
  let p = 0, sg = 0;
  for (let v = 3; v <= 17; v++) { const c = cnt[v] || 0; if (c === 3) { hands++; wings++; } else if (c === 2) p++; else if (c === 1) sg++; }
  const big = (cnt[15] || 0) + (cnt[16] || 0) + (cnt[17] || 0);   // 2 和王单着出不算负担
  return hands + p + sg - Math.min(wings, p + sg) - Math.min(sg, big) * .5;
}
/* 手里能出的各种牌（每种点数组合只列一种：用最小的带牌） */
function cands(h) {
  const m = byV(h), vs = [...m.keys()].sort((a, b) => a - b), out = [], g = v => m.get(v) || [], c = v => g(v).length;
  const kick = (skip, k, pair) => {   // 挑 k 个带牌：先挑落单的小牌，不拆炸弹，不用王
    const pool = vs.filter(v => !skip.includes(v) && c(v) >= (pair ? 2 : 1) && c(v) < 4 && v < 16).sort((a, b) => ((c(a) === (pair ? 2 : 1)) ? 0 : 1) - ((c(b) === (pair ? 2 : 1)) ? 0 : 1) || a - b);
    if (pool.length < k) return null; return pool.slice(0, k).flatMap(v => g(v).slice(0, pair ? 2 : 1));
  };
  vs.forEach(v => {
    out.push(g(v).slice(0, 1)); if (c(v) >= 2) out.push(g(v).slice(0, 2));
    if (c(v) >= 3) { const t = g(v).slice(0, 3); out.push(t); const a = kick([v], 1), b = kick([v], 1, true); if (a) out.push([...t, ...a]); if (b) out.push([...t, ...b]); }
    if (c(v) === 4) { out.push(g(v)); const a = kick([v], 2), b = kick([v], 2, true); if (a) out.push([...g(v), ...a]); if (b) out.push([...g(v), ...b]); }
  });
  if (c(16) && c(17)) out.push([...g(16), ...g(17)]);
  for (let s = 3; s <= 14; s++) for (let k = 2; s + k - 1 <= 14; k++) {
    const r = Array.from({ length: k }, (_, i) => s + i);
    if (k >= 5 && r.every(v => c(v) >= 1)) out.push(r.map(v => g(v)[0]));
    if (k >= 3 && r.every(v => c(v) >= 2)) out.push(r.flatMap(v => g(v).slice(0, 2)));
    if (r.every(v => c(v) >= 3)) { const t = r.flatMap(v => g(v).slice(0, 3)); out.push(t); const a = kick(r, k), b = kick(r, k, true); if (a) out.push([...t, ...a]); if (b) out.push([...t, ...b]); }
    if (!r.every(v => c(v) >= 1)) break;
  }
  return out.map(ids => ({ ids, cs: analyze(ids) })).filter(x => x.cs.length);
}
const minus = (h, ids) => h.filter(x => !ids.includes(x));
function decide(v) {
  const me = v.you, z = v.ddz; if (me < 0 || !z) return null;
  const h = v.hand;
  if (v.phase === 'bid') {
    if (v.turn !== me) return null;
    const m = byV(h), c = x => (m.get(x) || []).length;
    let p = c(15) * 2 + c(16) * 3 + c(17) * 4 + (c(16) && c(17) ? 2 : 0) + c(14) * .5 + [...m.values()].filter(l => l.length === 4).length * 4 + (Math.random() * 2 - 1);
    return { t: 'bid', yes: z.caller < 0 ? p >= 6 : p >= 8.5 };
  }
  if (v.phase !== 'play' || v.turn !== me) return null;
  const L = z.lord, enemies = me === L ? [0, 1, 2].filter(q => q !== L) : [L], mate = me === L ? -1 : 3 - me - L;
  const en = Math.min(...enemies.map(q => v.seats[q]?.n ?? 20)), top = v.top && v.top.seat !== me ? v.topCombo : null;
  const all = analyze(h).filter(x => beats(x, top)); if (all.length) return { t: 'play', c: h, k: all[0].type };
  const base = cost(h), list = cands(h);
  if (!top) {   // 先出：出完以后剩下的牌最好出
    if (mate >= 0 && v.seats[mate]?.n === 1) { const s1 = list.find(x => x.ids.length === 1); if (s1) return { t: 'play', c: s1.ids, k: 1 }; }
    let best = null; const maxSingle = Math.max(...h.map(val));
    for (const x of list) {
      const c0 = x.cs.find(q => !q.bomb && q.type !== 41 && q.type !== 42); if (!c0) continue;
      const rest = minus(h, x.ids); let sc = cost(rest) * 10 + c0.key / 3 - x.ids.length * .4;
      if (c0.key >= 15 && rest.length > 4) sc += 6;
      if (en === 1 && c0.type === 1 && c0.key < maxSingle) sc += 25;
      if (en === 2 && c0.type === 2) sc += 12;
      if (!best || sc < best.sc) best = { sc, x, c0 };
    }
    if (best) return { t: 'play', c: best.x.ids, k: best.c0.type };
    const b = list.find(x => x.cs.some(q => q.bomb)); return b ? { t: 'play', c: b.ids, k: b.cs[0].type } : { t: 'play', c: [C.sortPower(h, '').pop()], k: 1 };
  }
  const fromMate = v.top.seat === mate;
  const block = fromMate && me === (L + 2) % 3 && (top.type === 1 || top.type === 2) && top.key < 12 && en <= 10;   // 下家是地主、队友出了小单张/对子：顶一手大的，别让地主轻松接
  if (fromMate && !block) return { t: 'pass' };   // 队友的牌一般不压
  let best = null;
  for (const x of list) for (const q of x.cs) {
    if (q.bomb || !beats(q, top)) continue;
    const rest = minus(h, x.ids), sc = cost(rest) * 10 + q.key / 3 - (en === 1 && q.type === 1 ? q.key : 0);
    if (!best || sc < best.sc) best = { sc, x, q };
  }
  if (block) { const big = best && list.flatMap(x => x.cs.filter(q => !q.bomb && beats(q, top) && q.key >= 13 && q.key <= 15).map(q => ({ x, q }))).sort((a, b) => a.q.key - b.q.key)[0]; return big ? { t: 'play', c: big.x.ids, k: big.q.type } : { t: 'pass' }; }
  if (best && !fromMate) {
    const worse = best.sc / 10 - base;
    if (me !== L || !(worse >= 2 && en > 5 && best.q.key >= 14)) return { t: 'play', c: best.x.ids, k: best.q.type };
  }
  if (!fromMate && (en <= (me === L ? 5 : 8) || top.bomb || top.key >= 15 || cost(h) <= 2)) {
    const bs = list.flatMap(x => x.cs.filter(q => q.bomb && q.n <= 4 && beats(q, top)).map(q => ({ x, q }))).sort((a, b) => a.q.key - b.q.key);
    if (bs.length) return { t: 'play', c: bs[0].x.ids, k: bs[0].q.type };
  }
  return { t: 'pass' };
}
/* 提示：能出的牌一种一种看，机器人会出的排第一 */
function hints(v) {
  const top = v.top && v.top.seat !== v.you ? v.topCombo : null, out = [], seen = new Set();
  const d = decide({ ...v, phase: 'play', turn: v.you }); if (d && d.t === 'play') out.push(d.c);
  const l = cands(v.hand).flatMap(x => x.cs.filter(q => beats(q, top) && q.type !== 41 && q.type !== 42).map(q => ({ ids: x.ids, q })));
  l.sort((a, b) => (a.q.bomb - b.q.bomb) || (top ? 0 : a.ids.length - b.ids.length) || a.q.key - b.q.key).forEach(x => out.push(x.ids));
  return out.filter(c => { const k = c.slice().sort((a, b) => a - b).join(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ================= 规则页 ================= */
const cd = (r, s = 0) => r === '小王' ? 52 : r === '大王' ? 53 : s * 13 + RK.indexOf(r);
const RULES = [
  { id: 'win', h: '怎么赢', body: [['p', '三个人一局：一人当地主，另外两人是农民，一伙对付地主。'], ['p', '地主先出完，地主赢；任何一个农民先出完，两个农民一起赢。']] },
  { id: 'bid', h: '叫地主', body: [['ol', ['每人 17 张，留 3 张底牌。', '从随机一人开始轮流叫：先有人「叫地主」，后面的人可以「抢地主」，每抢一次倍数 ×2。', '一圈过后，最先叫的人还有一次抢回来的机会。', '都不叫就重新发牌。', '当上地主的人拿走 3 张底牌（大家都看得到），先出牌。']]] },
  { id: 'rank', h: '牌的大小', body: [['p', '不分花色，从小到大：'], ['order', [cd('3'), cd('10', 1), cd('K', 2), cd('A', 3), cd('2'), cd('小王'), cd('大王')]]] },
  { id: 'combo', h: '牌型', body: [
    ['ex', [['单张', [cd('7')]], ['对子', [cd('9'), cd('9', 1)]], ['三张', [cd('5'), cd('5', 1), cd('5', 2)]], ['三带一', [cd('8'), cd('8', 1), cd('8', 2), cd('3', 3)]], ['三带一对', [cd('J'), cd('J', 1), cd('J', 2), cd('4'), cd('4', 3)]]]],
    ['ex', [['顺子：5 张以上连着', [cd('3'), cd('4', 1), cd('5', 2), cd('6', 3), cd('7')]], ['连对：3 对以上连着', [cd('5'), cd('5', 1), cd('6', 2), cd('6', 3), cd('7'), cd('7', 1)]]]],
    ['ex', [['飞机：两个以上连着的三张', [cd('9'), cd('9', 1), cd('9', 2), cd('10'), cd('10', 1), cd('10', 2)]], ['飞机带翅膀', [cd('Q'), cd('Q', 1), cd('Q', 2), cd('K'), cd('K', 1), cd('K', 2), cd('3'), cd('6', 1)]]]],
    ['ex', [['四带二', [cd('6'), cd('6', 1), cd('6', 2), cd('6', 3), cd('3'), cd('9', 1)]]]],
    ['p', '顺子、连对、飞机最大只能连到 A，2 和王不能连。压牌要出同一种牌型、同样张数、更大的牌。']] },
  { id: 'bomb', h: '炸弹', body: [['ex', [['炸弹：4 张一样', [cd('4'), cd('4', 1), cd('4', 2), cd('4', 3)]], ['王炸：大小王', [cd('小王'), cd('大王')]]]], ['p', '炸弹能压任何普通牌型，炸弹之间比点数；王炸最大，谁都压不了。']] },
  { id: 'play', h: '出牌', body: [['ol', ['地主先出，然后按顺序轮流。', '轮到你时，出一手能压过上一手的牌，或者点「不出」。', '另外两人都不要，最后出牌的人重新出，牌型随意。', '出错了可以点「撤回」。']]] },
  { id: 'score', h: '计分', body: [['p', '倍数从 1 开始：每抢一次地主、每个炸弹、王炸、春天、反春各 ×2。'], ['p', '地主赢：地主得 2×倍数分，两个农民各扣倍数分；农民赢反过来。'], ['p', '春天：地主出完时，两个农民一张都没出过。反春：农民出完时，地主只出过第一手。'], ['p', '分数多局累计，裁判可以在设置里清零。']] },
];

return { ACTS, val, VN, analyze, beats, deal, act, played, view, decide, hints, RULES };
})();
