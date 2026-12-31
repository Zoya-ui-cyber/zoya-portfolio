/* Uno 玩法（按钮叫 Uno，牌面是我们自己画的拼贴风）：规则、牌面、机器人。裁判逻辑由 table.js 调用。
   人数不限（最多 10 人，9 人以上用两副牌），随时加入、离开、换位置：手牌跟着人走，出牌顺序跟着座位走。
   轮到谁记在 S.u.turnId（人的编号），座位怎么变都不会乱；S.turn 只是它现在的座位号。 */
window.UNO = (() => {
'use strict';
const MAX = 10, HAND = 7;
const COL = ['橙', '黄', '绿', '蓝'], HEX = ['#E8662A', '#F5BE34', '#7FA83A', '#3E63A8'];
const ACTS = ['sit', 'stand', 'kick', 'bot', 'deal', 'end', 'play', 'draw', 'pass', 'uno', 'catch'];
/* 一副 108 张：每种颜色 0 一张，1–9、跳过、反转、+2 各两张；万能、万能 +4 各四张 */
function info(id) {
  const k = id % 108;
  if (k >= 100) return { id, c: -1, v: k < 104 ? 'wild' : 'w4' };
  const c = k / 25 | 0, j = k % 25;
  return { id, c, v: j === 0 ? 0 : j <= 18 ? (j + 1) >> 1 : j <= 20 ? 'skip' : j <= 22 ? 'rev' : 'd2' };
}
const NAME = { skip: '跳过', rev: '反转', d2: '+2', wild: '万能', w4: '万能 +4' };
const label = id => { const x = info(id); return (x.c >= 0 ? COL[x.c] : '') + (typeof x.v === 'number' ? x.v : NAME[x.v]); };
const pts = v => typeof v === 'number' ? v : (v === 'wild' || v === 'w4') ? 50 : 20;
const VORD = { skip: 10, rev: 11, d2: 12, wild: 13, w4: 14 }, vo = v => typeof v === 'number' ? v : VORD[v];
const sortColor = h => h.slice().sort((a, b) => { const x = info(a), y = info(b); return ((x.c < 0 ? 9 : x.c) - (y.c < 0 ? 9 : y.c)) || (vo(x.v) - vo(y.v)) || a - b; });
const sortNum = h => h.slice().sort((a, b) => { const x = info(a), y = info(b); return (vo(x.v) - vo(y.v)) || ((x.c < 0 ? 9 : x.c) - (y.c < 0 ? 9 : y.c)) || a - b; });
/* 能不能出：有要摸的牌（+2/+4）时只有开了叠加才能接着压 */
function legal(id, top, color, pend, cfg) {
  const x = info(id), t = info(top);
  if (pend) return !!cfg.stack && (x.v === 'w4' || (pend.t === 'd2' && x.v === 'd2'));
  return x.c < 0 || x.c === color || x.v === t.v;
}

/* ================= 牌面 ================= */
const SVG = {
  skip: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="5"/><path d="M11 29 29 11" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  rev: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17c1-6 6-9 12-9h7"/><path d="m24 3 5 5-5 5"/><path d="M31 23c-1 6-6 9-12 9h-7"/><path d="m16 37-5-5 5-5"/></svg>',
};
const sym = (v, big) => typeof v === 'number' ? String(v) : v === 'd2' ? '+2' : v === 'w4' ? '+4' : v === 'wild' ? (big ? '' : '★') : SVG[v];
function face(id) {
  const x = info(id), el = document.createElement('div');
  el.className = 'pk uk ' + (x.c < 0 ? 'uw' : 'u' + x.c) + (typeof x.v === 'number' ? '' : ' ua'); el.dataset.id = id;
  const s = sym(x.v), b = sym(x.v, true);
  el.innerHTML = `<span class="uc">${s}</span><i class="ub"><b>${b}</b></i><span class="uc ur">${s}</span>`;
  el.setAttribute('aria-label', label(id));
  return el;
}
function back() { const el = document.createElement('div'); el.className = 'pk uk uback'; el.innerHTML = '<i></i><i></i><i></i><i></i>'; return el; }
const swatch = c => { const e = document.createElement('span'); e.className = 'udot'; e.style.background = HEX[c]; return e; };

/* ================= 裁判 ================= */
const sync = S => { S.turn = S.u && S.u.turnId ? S.seats.findIndex(x => x && x.id === S.u.turnId) : -1; S.cfg.n = S.seats.length; };
const nextIdx = (S, from, k = 1) => { const n = S.seats.length; return ((from + S.u.dir * k) % n + n * 2) % n; };
function setTurn(S, idx) { S.u.turnId = S.seats[idx]?.id || null; S.u.drawn = null; sync(S); }
/* 摸 k 张：牌堆空了就把弃牌堆（留最上面一张）洗回去 */
function take(S, s, k) {
  const got = [];
  for (let i = 0; i < k; i++) {
    if (!S.u.pile.length) { const top = S.u.disc.pop(); S.u.pile = CARDS.shuffle(S.u.disc); S.u.disc = top == null ? [] : [top]; }
    const c = S.u.pile.pop(); if (c == null) break; S.hands[s].push(c); got.push(c);
  }
  return got;
}
/* 进入 Uno：去掉空座位，人数跟着坐下的人走 */
function enter(S) {
  const keep = S.seats.map((x, i) => x ? i : -1).filter(i => i >= 0).slice(0, MAX);
  S.seats = keep.map(i => S.seats[i]); S.hands = S.seats.map(() => []); S.plays = S.seats.map(() => null);
  S.cfg = { n: S.seats.length, stack: !!S.cfg.stack, till: !!S.cfg.till, lv: '2' };
  Object.assign(S, { phase: 'seat', turn: -1, top: null, done: [], trib: null, note: '', u: null, rest: [] });
  if (!S.match.score) S.match.score = {};
}
function deal(S) {
  const n = S.seats.length; if (n < 2) return '至少两个人才能开始';
  const ids = CARDS.shuffle(Array.from({ length: 108 * (n > 8 ? 2 : 1) }, (_, i) => i));
  S.hands = S.seats.map((_, s) => ids.slice(s * HAND, (s + 1) * HAND));
  const pile = ids.slice(n * HAND); let i = pile.length - 1; while (i > 0 && typeof info(pile[i]).v !== 'number') i--;   // 第一张翻一张数字牌
  const first = pile.splice(i, 1)[0];
  S.u = { pile, disc: [first], color: info(first).c, dir: 1, pend: null, drawn: null, due: null, turnId: null, lastBy: null };
  Object.assign(S, { gid: crypto.randomUUID().slice(0, 8), phase: 'play', plays: S.seats.map(() => null), done: [], top: null, trib: null, hist: [], rest: [] });
  setTurn(S, crypto.getRandomValues(new Uint32Array(1))[0] % n);
  S.note = `${S.seats[S.turn].name}先出`;
}
/* 有人离开：手牌洗回牌堆；轮到他时交给下一位；人不够就停下 */
function remove(S, s, X) {
  const x = S.seats[s], live = S.phase === 'play';
  if (live) {
    let nextId = S.u.turnId;
    if (S.turn === s) { const n = S.seats.length; nextId = n > 1 ? S.seats[nextIdx(S, s)].id : null; S.u.pend = null; }
    S.u.pile = CARDS.shuffle([...S.u.pile, ...S.hands[s]]);
    if (S.u.due && S.u.due.id === x.id) S.u.due = null;
    S.seats.splice(s, 1); S.hands.splice(s, 1); S.plays.splice(s, 1); if (S.turn === s) S.u.drawn = null; S.u.turnId = nextId; sync(S);
    if (S.seats.length < 2) { Object.assign(S, { phase: 'over', turn: -1, done: [] }); S.u.turnId = null; S.note = '人不够了，这一局先停下'; return; }
  } else { S.seats.splice(s, 1); S.hands.splice(s, 1); S.plays.splice(s, 1); sync(S); }
}
function insert(S, at, p, hand) {
  at = Math.max(0, Math.min(S.seats.length, at | 0));
  S.seats.splice(at, 0, p); S.hands.splice(at, 0, hand || []); S.plays.splice(at, 0, null); sync(S); return at;
}
/* 出牌后的效果。+2/+4：开了叠加就把要摸的张数留给下一位，否则下一位直接摸并跳过 */
function after(S, s, x) {
  const n = S.seats.length, u = S.u, nm = i => S.seats[i].name;
  if (x.v === 'rev') { if (n === 2) { setTurn(S, s); S.note = `${nm(s)}反转，两个人时等于跳过，再出一张`; return; } u.dir *= -1; setTurn(S, nextIdx(S, s)); S.note = `${nm(s)}反转了方向`; return; }
  if (x.v === 'skip') { const v = nextIdx(S, s); setTurn(S, nextIdx(S, s, 2)); S.note = `${nm(v)}被跳过`; return; }
  if (x.v === 'd2' || x.v === 'w4') {
    const add = x.v === 'd2' ? 2 : 4; u.pend = { t: x.v, n: (u.pend ? u.pend.n : 0) + add }; const v = nextIdx(S, s);
    if (S.cfg.stack) { setTurn(S, v); S.note = `${nm(v)}要摸 ${u.pend.n} 张，或者接着压`; return; }
    take(S, v, u.pend.n); S.note = `${nm(v)}摸 ${u.pend.n} 张，跳过`; u.pend = null; setTurn(S, nextIdx(S, v)); return;
  }
  setTurn(S, nextIdx(S, s)); S.note = '';
}
/* 返回 true：状态变了要广播；字符串：告诉这个人为什么不行；其他：忽略 */
function act(S, d, X) {
  const from = X.from, seat = S.seats.findIndex(x => x && x.id === from), live = S.phase === 'play', u = S.u;
  const me = X.me, n = S.seats.length;
  switch (d.t) {
    case 'sit': {
      if (Number.isInteger(d.s)) {   // 接手机器人或离线的人（连同手牌）
        const o = S.seats[d.s]; if (!o || seat >= 0 || !(o.bot || !X.here.has(o.id))) return;
        S.seats[d.s] = { id: from, name: X.name(from), face: X.face(from) }; if (u && u.turnId === o.id) u.turnId = from; if (u && u.due && u.due.id === o.id) u.due.id = from;
        S.note = `${X.name(from)}接手了${o.name}的座位`; sync(S); return true;
      }
      let at = d.at | 0;
      if (seat >= 0) {   // 换位置：手牌一起带过去
        if (at === seat || at === seat + 1) return; const p = S.seats[seat], h = S.hands[seat], pl = S.plays[seat];
        S.seats.splice(seat, 1); S.hands.splice(seat, 1); S.plays.splice(seat, 1); if (at > seat) at--;
        insert(S, at, p, h); S.plays[at] = pl; S.note = `${p.name}换了位置`; return true;
      }
      if (n >= MAX) return '座位满了';
      const p = { id: from, name: X.name(from), face: X.face(from) }, s = insert(S, at, p, []);
      if (live) { take(S, s, HAND); S.note = `${p.name}加入了，发 ${HAND} 张牌`; }
      return true;
    }
    case 'stand': if (seat < 0) return; { const nm = S.seats[seat].name; remove(S, seat, X); if (S.phase === 'play') S.note = `${nm}离开了牌局`; } return true;
    case 'kick': { if (!me) return; const s = d.s | 0, x = S.seats[s]; if (!x) return; remove(S, s, X); if (S.phase === 'play') S.note = `${x.name}离开了牌局`; return true; }
    case 'bot': {
      if (!me) return;
      if (Number.isInteger(d.s) && S.seats[d.s]) {   // 离线的人换成机器人
        const o = S.seats[d.s]; if (o.bot || X.here.has(o.id)) return; const b = X.newBot(); S.seats[d.s] = b;
        if (u && u.turnId === o.id) u.turnId = b.id; if (u && u.due && u.due.id === o.id) u.due.id = b.id; S.note = `${b.name}接手了${o.name}的座位`; sync(S); return true;
      }
      if (n >= MAX) return '座位满了';
      const b = X.newBot(), s = insert(S, Number.isInteger(d.at) ? d.at : n, b, []);
      if (live) { take(S, s, HAND); S.note = `${b.name}加入了`; }
      return true;
    }
    case 'deal': if (!me) return; return deal(S) || true;
    case 'end': if (!me) return; Object.assign(S, { phase: 'seat', hands: S.seats.map(() => []), plays: S.seats.map(() => null), turn: -1, top: null, done: [], trib: null, note: '这一局取消了', hist: [], u: null }); return true;
    case 'uno': {   // 剩一张时喊 Uno
      if (!live || !u.due || u.due.id !== from || u.due.called) return; u.due.called = true; S.note = `${S.seats[seat].name}喊了 Uno！`; return true;
    }
    case 'catch': {   // 抓到别人剩一张没喊：罚摸两张
      if (!live || seat < 0 || !u.due || u.due.called || u.due.id === from) return;
      const v = S.seats.findIndex(x => x.id === u.due.id); if (v < 0) return;
      X.snap(from); u.due = null; take(S, v, 2); S.note = `${S.seats[seat].name}抓到${S.seats[v].name}没喊 Uno，罚摸 2 张`; return true;
    }
  }
  if (!live || seat < 0 || seat !== S.turn) return;
  const clearDue = () => { if (u.due && u.due.id !== from) u.due = null; };
  if (d.t === 'play') {
    const c = d.c | 0, h = S.hands[seat]; if (!h.includes(c)) return;
    if (u.drawn != null && u.drawn !== c) return '只能出刚摸到的这张，或者不出';
    if (!legal(c, u.disc[u.disc.length - 1], u.color, u.pend, S.cfg)) return u.pend ? '先摸牌' : '颜色和数字都对不上';
    const x = info(c); if (x.c < 0 && !(d.col >= 0 && d.col < 4)) return '先选一个颜色';
    X.snap(from); clearDue();
    S.hands[seat] = h.filter(k => k !== c); u.disc.push(c); if (u.disc.length > 60) u.pile = [...CARDS.shuffle(u.disc.splice(0, 20)), ...u.pile];
    u.color = x.c < 0 ? d.col | 0 : x.c; u.lastBy = from; u.drawn = null;
    if (!S.hands[seat].length) {   // 出完：其他人手里的牌算分给赢家
      const p = S.hands.reduce((a, hh) => a + hh.reduce((b, k) => b + pts(info(k).v), 0), 0), nm = S.seats[seat].name;
      S.match.score[nm] = (S.match.score[nm] || 0) + p; u.due = null; u.pend = null;
      Object.assign(S, { phase: 'over', done: [seat], turn: -1 }); u.turnId = null;
      { const hp = i => S.hands[i].reduce((b, k) => b + pts(info(k).v), 0), rest = S.seats.map((x, i) => x && i !== seat ? i : -1).filter(i => i >= 0).sort((a, b) => hp(a) - hp(b)); window.KING?.add(S, [[nm], ...rest.map(i => [S.seats[i].name])]); }   // 今晚游戏之王：赢家第 1，其他人按手里剩的分排
      S.note = `${nm}出完了，赢下这一局，得 ${p} 分`; return true;
    }
    u.due = S.hands[seat].length === 1 ? { id: from, called: !!d.uno } : null;
    after(S, seat, x);
    if (u.due && u.due.called) S.note = `${S.seats[seat].name}喊了 Uno！` + (S.note ? '　' + S.note : '');
    return true;
  }
  if (d.t === 'draw') {
    if (u.drawn != null) return; X.snap(from); clearDue();
    if (u.pend) { const k = u.pend.n; take(S, seat, k); u.pend = null; S.note = `${S.seats[seat].name}摸了 ${k} 张`; setTurn(S, nextIdx(S, seat)); return true; }
    const top = u.disc[u.disc.length - 1]; let got = [], ok = false;
    for (let i = 0; i < (S.cfg.till ? 40 : 1); i++) { const g = take(S, seat, 1); if (!g.length) break; got.push(g[0]); if (legal(g[0], top, u.color, null, S.cfg)) { ok = true; break; } }
    S.note = `${S.seats[seat].name}摸了 ${got.length} 张`;
    if (ok) u.drawn = got[got.length - 1]; else setTurn(S, nextIdx(S, seat));
    return true;
  }
  if (d.t === 'pass') { if (u.drawn == null) return; X.snap(from); u.drawn = null; S.note = `${S.seats[seat].name}不出`; setTurn(S, nextIdx(S, seat)); return true; }
}
function rename(S, a, b) { const u = S.u; if (!u) return; if (u.turnId === a) u.turnId = b; if (u.due && u.due.id === a) u.due.id = b; if (u.lastBy === a) u.lastBy = b; }
function view(S, you) {
  const u = S.u, sc = Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (!u) return { top: [], color: -1, dir: 1, pend: null, pile: 0, drawn: -1, due: null, lastBy: -1, score: sc, stack: !!S.cfg.stack, till: !!S.cfg.till };
  const at = id => S.seats.findIndex(x => x && x.id === id);
  return { top: u.disc.slice(-4), color: u.color, dir: u.dir, pend: u.pend, pile: u.pile.length, drawn: you >= 0 && you === S.turn && u.drawn != null ? u.drawn : -1,
    due: u.due && { s: at(u.due.id), called: u.due.called }, lastBy: at(u.lastBy), score: sc, stack: !!S.cfg.stack, till: !!S.cfg.till };
}
/* 自己这边：哪几张现在能出 */
function playable(v) {
  const u = v.uno; if (!u || v.phase !== 'play' || v.you < 0 || v.turn !== v.you || !u.top.length) return [];
  if (u.drawn >= 0) return [u.drawn];
  return v.hand.filter(id => legal(id, u.top[u.top.length - 1], u.color, u.pend, { stack: u.stack }));
}
/* ================= 机器人：能出就出，下家牌少时先出功能牌；万能牌留到最后；颜色选手里最多的 ================= */
function bestColor(h, skip) { const k = [0, 0, 0, 0]; h.forEach(id => { if (id === skip) return; const c = info(id).c; if (c >= 0) k[c]++; }); const m = Math.max(...k); return m ? k.indexOf(m) : Math.random() * 4 | 0; }
function decide(v) {
  const u = v.uno, me = v.you; if (!u || me < 0 || v.phase !== 'play') return null;
  if (u.due && !u.due.called && u.due.s >= 0 && u.due.s !== me) return { t: 'catch' };
  if (v.turn !== me) return null;
  const ok = playable(v), h = v.hand, uno = h.length === 2;
  const go = id => ({ t: 'play', c: id, col: info(id).c < 0 ? bestColor(h, id) : undefined, uno });
  if (u.drawn >= 0) return ok.length ? go(u.drawn) : { t: 'pass' };
  if (!ok.length) return { t: 'draw' };
  const n = v.seats.length, nx = v.seats[((me + u.dir) % n + n) % n], mine = bestColor(h);
  const rank = id => { const x = info(id), act = typeof x.v !== 'number', wild = x.c < 0;
    if (nx && nx.n <= 2 && act) return wild ? 1 : 0;   // 下家快出完了：先压他
    return wild ? (x.v === 'w4' ? 9 : 8) : act ? 4 : (x.c === mine ? 2 : 3) - x.v / 20; };
  return go(ok.slice().sort((a, b) => rank(a) - rank(b))[0]);
}

/* ================= 规则教学 ================= */
const RULES = [
  { id: 'win', h: '怎么赢', body: [['p', '每人发 7 张。轮流出牌，谁先把手里的牌出完，谁赢下这一局。'], ['p', '赢的人拿到其他人手里剩下的牌的分：数字牌按数字，功能牌 20 分，万能牌 50 分。']] },
  { id: 'match', h: '怎么出', body: [['p', '出一张和弃牌堆最上面那张颜色相同，或者数字/图案相同的牌。'], ['ex', [['橙色配橙色', [10, 3]], ['同样是 7', [13, 63]], ['万能牌随时能出', [100]]]], ['p', '出不了（或者不想出）就摸一张。摸到能出的，可以马上出这一张，也可以不出。']] },
  { id: 'act', h: '功能牌', body: [['ex', [['跳过：下一位停一轮', [19]], ['反转：出牌方向倒过来', [46]], ['+2：下一位摸 2 张并停一轮', [73]]]], ['ex', [['万能：选一个颜色', [101]], ['万能 +4：选颜色，下一位摸 4 张并停一轮', [105]]]], ['p', '两个人玩时，反转等于跳过。']] },
  { id: 'uno', h: '喊 Uno', body: [['p', '出完倒数第二张、手里只剩一张时要喊「Uno」：轮到你剩两张时先点「喊 Uno」再出牌，忘了也可以出完马上补喊。'], ['p', '在下一个人出牌前被别人抓到没喊，罚摸 2 张。']] },
  { id: 'seat', h: '人数和座位', body: [['ol', ['2 到 10 个人都能玩，9 人以上自动用两副牌。', '打到一半也能坐下，会发 7 张牌；离开时手里的牌洗回牌堆。', '点座位之间的「+」随时换位置，手牌跟着你走，出牌顺序跟着座位走。', '裁判可以加机器人凑人数。']]] },
  { id: 'house', h: '可选玩法', body: [['p', '裁判在「设置」里可以打开：'], ['ol', ['叠加：被 +2 时可以接着出 +2 或 +4，被 +4 时可以接着出 +4，最后没接上的人一起摸。', '摸到能出为止：出不了时一直摸，直到摸到能出的牌。']], ['p', '为了简单，这里出万能 +4 不需要手里没有同色牌，也没有质疑环节。']] },
];

return { MAX, HAND, COL, HEX, ACTS, info, label, legal, sortColor, sortNum, face, back, swatch, enter, deal, act, rename, view, playable, decide, RULES };
})();
