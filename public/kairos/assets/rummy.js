/* 以色列麻将（数字牌拼组）：规则、牌面、机器人。裁判逻辑由 table.js 调用；座位和掼蛋一样是固定的 4 个，2–4 人能玩。
   一副 106 张：1–13 四种颜色各两张，加 2 张百搭。每人 14 张。
   轮到谁，谁在自己这边随便摆（桌上的组可以拆开重排），点「完成」时把整张桌面交给裁判检查；摆不出就摸一张。 */
window.RUMMY = (() => {
'use strict';
const HAND = 14, ACTS = ['rdone', 'rdraw', 'rwork'];
const COL = ['黑', '红', '蓝', '橙'];
const isJ = id => id >= 104;
function info(id) { return isJ(id) ? { id, j: true, n: 0, c: -1 } : { id, j: false, n: id % 13 + 1, c: (id / 13 | 0) % 4 }; }
const label = id => { const x = info(id); return x.j ? '百搭' : COL[x.c] + x.n; };
const pts = id => isJ(id) ? 30 : info(id).n;   // 剩在手里的牌：百搭算 30
const sortColor = h => h.slice().sort((a, b) => { const x = info(a), y = info(b); return (x.j - y.j) || (x.c - y.c) || (x.n - y.n) || a - b; });
const sortNum = h => h.slice().sort((a, b) => { const x = info(a), y = info(b); return (x.j - y.j) || (x.n - y.n) || (x.c - y.c) || a - b; });

/* ================= 牌面：奶油色小方块，彩色数字，下面一个同色圆点 ================= */
const JSVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="#F5BE34" stroke="#3A2415" stroke-width="3"/><circle cx="14.5" cy="17" r="2.4" fill="#3A2415"/><circle cx="25.5" cy="17" r="2.4" fill="#3A2415"/><path d="M12.5 24c2 4 5 5.5 7.5 5.5s5.5-1.5 7.5-5.5" fill="none" stroke="#3A2415" stroke-width="3" stroke-linecap="round"/></svg>';
function face(id) {
  const x = info(id), el = document.createElement('div');
  el.className = 'pk rt ' + (x.j ? 'rj' : 'rc' + x.c); el.dataset.id = id;
  el.innerHTML = x.j ? JSVG : `<b>${x.n}</b><i></i>`;
  el.setAttribute('aria-label', label(id));
  return el;
}
function back() { const el = document.createElement('div'); el.className = 'pk rt rback'; return el; }

/* ================= 一组牌成不成立 =================
   同数组：同一个数字、颜色各不相同，3 或 4 张。顺子组：同一颜色、数字连着，3–13 张。百搭可以顶替任意一张。
   成立就返回 { kind, value（这组按数字加起来的分）, order（摆的顺序）}，不成立返回 null */
function judge(ids) {
  if (!Array.isArray(ids) || ids.length < 3) return null;
  const J = ids.filter(isJ), N = ids.filter(id => !isJ(id)).map(info); if (!N.length) return null;
  let best = null;
  if (ids.length <= 4 && N.every(x => x.n === N[0].n) && new Set(N.map(x => x.c)).size === N.length) {
    best = { kind: 'g', value: N[0].n * ids.length, order: [...N.sort((a, b) => a.c - b.c).map(x => x.id), ...J] };
  }
  if (ids.length <= 13 && N.every(x => x.c === N[0].c) && new Set(N.map(x => x.n)).size === N.length) {
    N.sort((a, b) => a.n - b.n); const lo = N[0].n, hi = N[N.length - 1].n, gaps = hi - lo + 1 - N.length;
    if (gaps <= J.length) {
      const extra = J.length - gaps, up = Math.min(extra, 13 - hi), down = extra - up, a = lo - down, b = hi + up;
      if (a >= 1) {
        const at = new Map(N.map(x => [x.n, x.id])), js = J.slice(), order = []; let value = 0;
        for (let k = a; k <= b; k++) { order.push(at.has(k) ? at.get(k) : js.pop()); value += k; }
        if (!best || value > best.value) best = { kind: 'r', value, order };
      }
    }
  }
  return best;
}
const tidy = set => judge(set)?.order || sortNum(set);   // 摆好看：成立就按顺序排，不成立按数字排
const keyOf = set => set.slice().sort((a, b) => a - b).join();

/* 检查一张新桌面：返回 { err } 或 { extra（从手里出的牌）, value（新组的分）} */
function check(base, next, hand, opened, open30) {
  if (!Array.isArray(next) || next.length > 80 || !next.every(s => Array.isArray(s) && s.length && s.every(Number.isInteger))) return { err: '桌面数据不对' };
  const all = next.flat(); if (new Set(all).size !== all.length) return { err: '桌面数据不对' };
  const was = new Set(base.flat()), now = new Set(all), mine = new Set(hand);
  if ([...was].some(id => !now.has(id))) return { err: '桌上原有的牌不能拿走' };
  const extra = all.filter(id => !was.has(id));
  if (extra.some(id => !mine.has(id))) return { err: '桌面数据不对' };
  if (!extra.length) return { err: '至少要从手里出一张牌' };
  const bad = next.filter(s => !judge(s)).length; if (bad) return { err: `有 ${bad} 组不成立：一组至少 3 张，同数字不同色，或同色连着的数字` };
  let value = 0;
  if (!opened && open30) {   // 第一次出牌：桌上原来的组不能动，新组全用自己的牌，加起来满 30 分
    const left = new Map(); base.forEach(s => { const k = keyOf(s); left.set(k, (left.get(k) || 0) + 1); });
    const fresh = next.filter(s => { const k = keyOf(s); if (left.get(k)) { left.set(k, left.get(k) - 1); return false; } return true; });
    if ([...left.values()].some(v => v > 0) || fresh.some(s => s.some(id => was.has(id)))) return { err: '第一次出牌只能用自己的牌另组新组，不能动桌上的牌' };
    value = fresh.reduce((a, s) => a + judge(s).value, 0);
    if (value < 30) return { err: `第一次出牌要凑满 30 分（现在 ${value} 分）`, value };
  }
  return { extra, value };
}

/* ================= 裁判 ================= */
const active = (S, s) => !!S.seats[s] && S.hands[s].length > 0 && !S.done.includes(s);
function nextSeat(S, s) { const n = S.seats.length; for (let k = 1; k <= n; k++) { const q = (s + k) % n; if (active(S, q)) return q; } return -1; }
function deal(S, pick) {
  const seated = S.seats.map((x, i) => x ? i : -1).filter(i => i >= 0); if (seated.length < 2) return '至少要两个人入座';
  const ids = CARDS.shuffle(Array.from({ length: 106 }, (_, i) => i));
  S.hands = S.seats.map(() => []); seated.forEach((s, k) => { S.hands[s] = ids.slice(k * HAND, (k + 1) * HAND); });
  S.r = { pool: ids.slice(seated.length * HAND), table: [], opened: S.seats.map(() => false), work: null, fresh: [], stuck: 0 };
  Object.assign(S, { gid: crypto.randomUUID().slice(0, 8), phase: 'play', plays: S.seats.map(() => null), done: [], top: null, trib: null, hist: [], rest: [] });
  S.turn = seated[pick(seated.length)]; S.note = `${S.seats[S.turn].name}先出`;
}
/* 一局结束：还没出完的人按手里剩的分从少到多排在后面；按名次记分（第 1 名得 人数-1 分，最后一名 0 分） */
function finish(S) {
  const rest = S.seats.map((x, i) => i).filter(i => active(S, i)).sort((a, b) => S.hands[a].reduce((t, id) => t + pts(id), 0) - S.hands[b].reduce((t, id) => t + pts(id), 0));
  S.done.push(...rest); const m = S.done.length; if (!S.match.score) S.match.score = {};
  S.done.forEach((s, i) => { const nm = S.seats[s]?.name; if (nm) S.match.score[nm] = (S.match.score[nm] || 0) + (m - 1 - i); });
  window.KING?.add(S, S.done.map(s => [S.seats[s]?.name]));   // 今晚游戏之王：按名次
  S.r.work = null; S.phase = 'over'; S.turn = -1; S.note = S.done.map((s, i) => `第 ${i + 1} 名 ${S.seats[s]?.name || ''}`).join('　');
}
function act(S, d, X) {
  const from = X.from, seat = S.seats.findIndex(x => x && x.id === from), r = S.r;
  if (S.phase !== 'play' || !r || seat < 0 || seat !== S.turn) return;
  const nm = S.seats[seat].name;
  if (d.t === 'rwork') {   // 正在摆的样子，给其他人看；不检查成不成立
    const t = d.table; if (!Array.isArray(t) || t.length > 80 || !t.every(s => Array.isArray(s) && s.length <= 13 && s.every(Number.isInteger))) return;
    const ok = new Set([...r.table.flat(), ...S.hands[seat]]), all = t.flat(); if (new Set(all).size !== all.length || !all.every(id => ok.has(id))) return;
    r.work = JSON.stringify(t) === JSON.stringify(r.table) ? null : { seat, table: t }; return true;   // 摆回原样就不再显示「正在摆牌」
  }
  if (d.t === 'rdraw') {
    X.snap(from); r.work = null;
    if (r.pool.length) { S.hands[seat].push(r.pool.pop()); S.note = `${nm}摸了一张`; }
    else { r.stuck++; S.note = `${nm}没有出牌（牌堆摸完了）`; if (r.stuck >= S.seats.filter((x, i) => active(S, i)).length) { finish(S); S.note = '牌堆摸完了，大家都出不了。' + S.note; return true; } }
    S.turn = nextSeat(S, seat); return true;
  }
  if (d.t === 'rdone') {
    const res = check(r.table, d.table, S.hands[seat], r.opened[seat], S.cfg.open30 !== false); if (res.err) return res.err;
    X.snap(from); const out = new Set(res.extra), first = !r.opened[seat];
    S.hands[seat] = S.hands[seat].filter(id => !out.has(id)); r.table = d.table.map(tidy); r.fresh = res.extra; r.opened[seat] = true; r.work = null; r.stuck = 0;
    S.note = `${nm}出了 ${res.extra.length} 张` + (first && S.cfg.open30 !== false ? `，首次出牌 ${res.value} 分` : '');
    if (!S.hands[seat].length) {
      S.done.push(seat); S.note = `${nm}出完了，第 ${S.done.length} 名`;
      if (S.seats.filter((x, i) => active(S, i)).length <= 1) { finish(S); return true; }
    }
    S.turn = nextSeat(S, seat); return true;
  }
}
function view(S, you) {
  const r = S.r, score = Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12), open30 = S.cfg.open30 !== false;
  if (!r) return { table: [], pool: 0, opened: [], work: null, fresh: [], score, open30 };
  return { table: r.table, pool: r.pool.length, opened: S.seats.map((x, i) => !!r.opened[i]), work: r.work && r.work.seat !== you ? r.work : null, fresh: r.fresh, score, open30 };
}

/* ================= 机器人：先把手里能组的组出去，再把单张接到桌上的组里；第一次出牌凑不够 30 分就摸 ================= */
/* 从一把牌里挑出不重叠的组：每次挑「张数多、少用百搭」的一组，挑到挑不出为止 */
function findSets(tiles) {
  let left = tiles.slice(); const out = [];
  for (;;) {
    const J = left.filter(isJ), N = left.filter(id => !isJ(id)).map(info), byCN = new Map();
    N.forEach(x => { const k = x.c * 100 + x.n; if (!byCN.has(k)) byCN.set(k, x.id); });
    const cands = [];
    for (let n = 1; n <= 13; n++) {   // 同数组
      const ids = [0, 1, 2, 3].map(c => byCN.get(c * 100 + n)).filter(v => v != null);
      if (ids.length >= 3) cands.push({ ids, j: 0 }); else if (ids.length + J.length >= 3 && ids.length >= 1) cands.push({ ids: [...ids, ...J.slice(0, 3 - ids.length)], j: 3 - ids.length });
    }
    for (let c = 0; c < 4; c++) for (let a = 1; a <= 11; a++) {   // 顺子组
      const ids = []; let j = 0;
      for (let b = a; b <= 13; b++) {
        const id = byCN.get(c * 100 + b); if (id != null) ids.push(id); else if (j < J.length) { ids.push(J[j]); j++; } else break;
        if (ids.length >= 3 && ids.length - j >= 2 && judge(ids)) cands.push({ ids: ids.slice(), j });
      }
    }
    if (!cands.length) break;
    cands.sort((x, y) => (x.j - y.j) || (y.ids.length - x.ids.length) || (judge(y.ids).value - judge(x.ids).value));
    const pickd = cands[0]; out.push(tidy(pickd.ids)); const used = new Set(pickd.ids); left = left.filter(id => !used.has(id));
  }
  return { sets: out, left };
}
function plan(hand, table, opened, open30) {
  const { sets, left } = findSets(hand);
  if (!opened && open30) { const v = sets.reduce((a, s) => a + judge(s).value, 0); return v >= 30 ? table.concat(sets) : null; }
  const t = table.map(s => s.slice()).concat(sets); let rest = left.slice(), moved = true;
  for (let guard = 0; guard < 30 && rest.length; guard++) {   // 借牌：桌上某组拿掉一张还成立（长顺子的两头、4 张的同数组），就借来和手里的牌凑新组
    let hit = null;
    for (let k = 0; k < t.length && !hit; k++) for (const id of t[k]) {
      const less = t[k].filter(x => x !== id); if (!judge(less)) continue;
      const f = findSets([...rest, id]), g = f.sets.find(s => s.includes(id)); if (g) { hit = { k, less, g }; break; }
    }
    if (!hit) break; t[hit.k] = tidy(hit.less); t.push(hit.g); const used = new Set(hit.g); rest = rest.filter(x => !used.has(x));
  }
  while (moved) {   // 单张接到桌上已有的组（百搭只在能出完时才放）
    moved = false;
    for (const id of rest.slice()) {
      if (isJ(id) && rest.length > 1) continue;
      const k = t.findIndex(s => judge([...s, id])); if (k >= 0) { t[k] = tidy([...t[k], id]); rest = rest.filter(x => x !== id); moved = true; }
    }
  }
  return rest.length < hand.length ? t : null;
}
/* 重新拼整张桌子：桌上所有牌必须用上，手里的牌尽量多放。
   任何一种摆法都能拆成「3–4 张的同数组」和「3–5 张的顺子组」（长顺子可以切开），所以只在这些小组里找。
   先保证桌上每张牌都有组（最难放的先放），再把手里剩下的牌自己组组；限时，找到的最好结果就用。 */
const CANDS = (() => {
  const out = [];
  for (let n = 1; n <= 13; n++) for (let m = 1; m < 16; m++) {   // 同数组：颜色组合 + 百搭补齐到 3 或 4 张
    const cs = [0, 1, 2, 3].filter(c => m >> c & 1), tl = cs.map(c => [c, n]);
    for (let size = 3; size <= 4; size++) { const j = size - cs.length; if (j >= 0 && j <= 2 && cs.length >= 1) out.push({ tl, j }); }
  }
  for (let c = 0; c < 4; c++) for (let a = 1; a <= 11; a++) for (let len = 3; len <= 5 && a + len - 1 <= 13; len++) {   // 顺子组：中间可以有百搭
    const pos = Array.from({ length: len }, (_, i) => a + i);
    for (let jm = 0; jm < 1 << len; jm++) { const j = pos.filter((_, i) => jm >> i & 1).length; if (j > 2 || j === len) continue; out.push({ tl: pos.filter((_, i) => !(jm >> i & 1)).map(n => [c, n]), j }); }
  }
  const by = new Map(); out.forEach(x => x.tl.forEach(([c, n]) => { const k = c * 14 + n; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }));
  return { all: out, by, jk: out.filter(x => x.j > 0) };
})();
function solve(table, hand, budget = 200) {
  const t0 = Date.now(), M = new Int8Array(56), O = new Int8Array(56), ids = new Map(); let mJ = 0, oJ = 0; const tJ = [], hJ = [];
  const add = (id, mine) => { if (isJ(id)) { (mine ? hJ : tJ).push(id); mine ? oJ++ : mJ++; return; } const x = info(id), k = x.c * 14 + x.n; (mine ? O : M)[k]++; if (!ids.has(k)) ids.set(k, { t: [], h: [] }); ids.get(k)[mine ? 'h' : 't'].push(id); };
  table.flat().forEach(id => add(id, false)); hand.forEach(id => add(id, true));
  let best = null, nodes = 0; const pick = [];
  const fits = x => x.j <= mJ + oJ && x.tl.every(([c, n]) => M[c * 14 + n] + O[c * 14 + n] > 0);
  /* 把选好的小组换成具体的牌（同一种牌先用桌上的），手里剩下的牌再自己组组，算这一种摆法能放几张手牌 */
  function finish() {
    const pool = new Map([...ids].map(([k, v]) => [k, [...v.t, ...v.h]])), js = [...tJ, ...hJ], sets = pick.map(x => [...x.tl.map(([c, n]) => pool.get(c * 14 + n).shift()), ...js.splice(0, x.j)]);
    const left = hand.filter(id => !sets.some(s => s.includes(id))), more = findSets(left).sets, all = sets.concat(more), used = hand.length - findSets(left).left.length;
    const pts = all.flat().filter(id => hand.includes(id)).reduce((a, id) => a + (isJ(id) ? 30 : info(id).n), 0);
    if (!best || used > best.used || (used === best.used && pts > best.pts)) best = { used, pts, table: all.map(tidy) };
  }
  function dfs() {
    if (++nodes > 60000 || Date.now() - t0 > budget || (best && best.used === hand.length)) return;
    let k = -1, ck = null, cn = 1e9;
    for (let i = 0; i < 56; i++) if (M[i] > 0) { const l = CANDS.by.get(i) || [], f = l.filter(fits); if (f.length < cn) { cn = f.length; ck = f; k = i; if (!cn) return; } }
    if (k < 0) { if (mJ > 0) { ck = CANDS.jk.filter(fits); if (!ck.length) return; } else return finish(); }
    ck = ck.slice().sort((a, b) => score(b) - score(a));
    for (const x of ck) {
      const took = []; x.tl.forEach(([c, n]) => { const q = c * 14 + n; if (M[q] > 0) { M[q]--; took.push([q, 'm']); } else { O[q]--; took.push([q, 'o']); } });
      const jm = Math.min(x.j, mJ), jo = x.j - jm; mJ -= jm; oJ -= jo; pick.push(x);
      dfs();
      pick.pop(); mJ += jm; oJ += jo; took.forEach(([q, w]) => w === 'm' ? M[q]++ : O[q]++);
      if (Date.now() - t0 > budget) return;
    }
  }
  /* 先试用得上手牌的小组，少用百搭 */
  const score = x => x.tl.reduce((a, [c, n]) => a + (M[c * 14 + n] > 0 ? 2 : O[c * 14 + n] > 0 ? 3 : 0), 0) - x.j * 2 + Math.random() * .5;
  dfs();
  return best;
}
function decide(v) {
  const me = v.you, R = v.rummy; if (!R || me < 0 || v.phase !== 'play' || v.turn !== me) return null;
  const opened = !!R.opened[me] || !R.open30, left = t => t ? v.hand.filter(id => !t.some(s => s.includes(id))).length : v.hand.length;
  let t = plan(v.hand, R.table, !!R.opened[me], R.open30);
  if (opened) { const s = solve(R.table, v.hand); if (s && s.used > 0 && v.hand.length - s.used < left(t) && !check(R.table, s.table, v.hand, true, false).err) t = s.table; }   // 拆桌上的组重拼，能多放就用
  else { const s = solve([], v.hand, 120); if (s && s.used > 0) { const val = s.table.reduce((a, g) => a + judge(g).value, 0); if (val >= 30 && (!t || s.used > v.hand.length - left(t))) t = R.table.concat(s.table); } }
  return t ? { t: 'rdone', table: t } : { t: 'rdraw' };
}

/* 机器人一张张摆牌的过程：从 base 变到 target 的中间桌面（每一步动一张，最多 cap 步） */
function steps(base, target, cap = 24) {
  const cur = base.map(x => x.slice()), slot = [], used = new Set(), pairs = [];
  target.forEach((t, j) => cur.forEach((c, i) => { const o = t.filter(id => c.includes(id)).length; if (o) pairs.push([o, j, i]); }));
  pairs.sort((a, b) => b[0] - a[0]).forEach(([, j, i]) => { if (slot[j] == null && !used.has(i)) { slot[j] = i; used.add(i); } });
  target.forEach((t, j) => { if (slot[j] == null) { slot[j] = cur.length; cur.push([]); } });
  const moves = []; target.forEach((t, j) => t.forEach(id => { if (!cur[slot[j]].includes(id)) moves.push([id, slot[j]]); }));
  const per = Math.max(1, Math.ceil(moves.length / cap)), out = [];
  moves.forEach(([id, k], m) => {
    cur.forEach(c => { const p = c.indexOf(id); if (p >= 0) c.splice(p, 1); }); cur[k].push(id);
    if ((m + 1) % per === 0 || m === moves.length - 1) out.push(cur.filter(c => c.length).map(tidy));
  });
  return out;
}

/* ================= 规则教学（例子里的牌：编号 = 颜色×13 + 数字-1；104、105 是百搭） ================= */
const T = (c, n) => c * 13 + n - 1;
const RULES = [
  { id: 'win', h: '怎么赢', body: [['p', '一副 106 张：1 到 13 四种颜色各两张，再加 2 张百搭。2 到 4 人，每人 14 张。'], ['p', '轮流出牌，把手里的牌全部摆到桌上就出完了。有人出完后其他人接着打，直到只剩一个人，按出完的先后排名。']] },
  { id: 'set', h: '两种组', body: [['ex', [['同数字、不同颜色，3 或 4 张', [T(0, 7), T(1, 7), T(2, 7)]], ['同颜色、数字连着，至少 3 张', [T(2, 3), T(2, 4), T(2, 5), T(2, 6)]]]], ['ex', [['百搭可以顶替任意一张', [T(1, 9), 104, T(1, 11)]]]], ['p', '1 不能接在 13 后面。']] },
  { id: 'open', h: '第一次出牌', body: [['p', '第一次出牌要用自己手里的牌组成新组，数字加起来至少 30 分（百搭按它顶替的数字算）。凑够之前不能动桌上的牌。'], ['ex', [['10+10+10 = 30 分，可以', [T(0, 10), T(1, 10), T(3, 10)]]]], ['p', '裁判可以在「设置」里关掉这条，也可以打开「提示」按钮（默认关）。']] },
  { id: 'turn', h: '轮到你时', body: [['ol', ['从手里拿牌组成新组，或者接到桌上已有的组里。', '桌上的组可以随便拆开重新拼，只要你点「完成」时桌上每一组都成立，并且至少出了一张自己的牌。', '桌上的牌不能拿回手里，百搭被换下来也要留在桌上用掉。', '摆不出来或者不想出，点「摸一张」，这一轮就结束了（摆了一半的牌会退回手里）。']]] },
  { id: 'how', h: '怎么摆', body: [['ol', ['点一下牌选中（可以选好几张，手里的和桌上的都行），再点要放进去的组、「新的一组」，或者点手牌区放回手里。', '也可以直接按住一张牌拖过去。', '摆乱了点「撤回本轮」，桌面回到这一轮开始的样子。', '红框的组还不成立，要改好才能完成。']]] },
  { id: 'score', h: '排名和计分', body: [['p', '每局按名次记分：第 1 名得（人数 − 1）分，往后每名少 1 分，最后一名 0 分，多局累加。'], ['p', '牌堆摸完、大家都出不了时，这一局结束，没出完的人按手里剩的分从少到多排名（百搭算 30 分）。']] },
];

return { steps, solve, HAND, COL, ACTS, info, label, isJ, sortColor, sortNum, face, back, judge, tidy, check, deal, act, view, decide, plan, RULES };
})();
