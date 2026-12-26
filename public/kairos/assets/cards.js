/* 扑克牌：牌的编号、洗牌、按掼蛋大小排序、画牌面。不碰网络和页面状态，规则以后也写在这里 */
window.CARDS = (() => {
'use strict';
const SUITS = ['♠', '♥', '♣', '♦'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const LEVELS = RANKS.slice();   // 级牌可选 2…A
/* 一张牌 = 一个整数：第几副 × 54 + 副内序号。副内 0–51 是 花色×13+点数，52 小王，53 大王 */
const info = id => {
  const k = id % 54, deck = (id / 54) | 0;
  if (k === 52) return { id, deck, joker: 1, suit: -1, rank: -1, label: '小王' };
  if (k === 53) return { id, deck, joker: 2, suit: -1, rank: -1, label: '大王' };
  const suit = (k / 13) | 0, rank = k % 13; return { id, deck, joker: 0, suit, rank, label: SUITS[suit] + RANKS[rank] };
};
function deck(n, jokers) {
  const l = []; for (let d = 0; d < n; d++) for (let k = 0; k < 54; k++) if (k < 52 || jokers) l.push(d * 54 + k);
  return l;
}
/* 用浏览器的安全随机数洗牌（Fisher–Yates），每种排列机会相同 */
function shuffle(l) {
  const a = l.slice(), r = new Uint32Array(1);
  for (let i = a.length - 1; i > 0; i--) {
    const lim = 2 ** 32 - (2 ** 32 % (i + 1)); let x; do { crypto.getRandomValues(r); x = r[0]; } while (x >= lim);
    const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* 掼蛋大小：2 < … < A < 级牌 < 小王 < 大王。级牌里红心排最前（逢人配） */
const lvIdx = lv => Math.max(0, RANKS.indexOf(lv));
function power(id, lv) {
  const c = info(id); if (c.joker) return 100 + c.joker;
  return c.rank === lvIdx(lv) ? 50 : c.rank + 2;
}
const SUIT_ORDER = [0, 1, 2, 3];   // ♠ ♥ ♣ ♦
function byPower(lv) {
  return (a, b) => {
    const d = power(b, lv) - power(a, lv); if (d) return d;
    const x = info(a), y = info(b), L = lvIdx(lv);
    if (x.rank === L && !x.joker) { const h = (y.suit === 1) - (x.suit === 1); if (h) return h; }   // 红心级牌在前
    return SUIT_ORDER[x.suit] - SUIT_ORDER[y.suit] || a - b;
  };
}
function bySuit(lv) {
  const p = byPower(lv);
  return (a, b) => { const x = info(a), y = info(b); if (x.joker || y.joker) return p(a, b); return x.suit - y.suit || p(a, b); };
}
const sortPower = (l, lv) => l.slice().sort(byPower(lv));
const sortSuit = (l, lv) => l.slice().sort(bySuit(lv));
const isWild = (id, lv) => { const c = info(id); return !c.joker && c.suit === 1 && c.rank === lvIdx(lv); };
const isLevel = (id, lv) => { const c = info(id); return !c.joker && c.rank === lvIdx(lv); };

/* 牌面：纯 HTML，红黑两色；级牌右下角标“级”，红心级牌标“配” */
function face(id, lv) {
  const c = info(id), el = document.createElement('div');
  const fc = c.rank >= 9 && c.rank <= 11 ? ' fc f' + RANKS[c.rank].toLowerCase() : '';   // J Q K 人头牌
  el.className = 'pk' + (c.joker ? ' joker' + (c.joker === 2 ? ' big' : '') : '') + fc + (c.suit === 1 || c.suit === 3 || c.joker === 2 ? ' red' : '');
  el.dataset.id = id;
  if (c.joker) el.innerHTML = `<span class="cj">JOKER</span><i class="art"></i>`;
  else el.innerHTML = `<span class="cr">${RANKS[c.rank]}<i>${SUITS[c.suit]}</i></span>${fc ? '<i class="art"></i>' : ''}<span class="cs">${SUITS[c.suit]}</span>`;
  if (lv && isLevel(id, lv)) el.append(Object.assign(document.createElement('b'), { className: 'lv', textContent: isWild(id, lv) ? '配' : '级' }));
  el.setAttribute('aria-label', c.label);
  return el;
}
function back() { const el = document.createElement('div'); el.className = 'pk back'; return el; }

/* ================= 掼蛋牌型 =================
   出牌可能有几种理解（比如带逢人配时既是 5 张炸又是三带二），analyze 全部列出来，每种牌型只留最大的一种。
   key：同牌型比大小用；bomb：炸弹等级（4–10 张炸，同花顺 5.5，天王炸 11），普通牌型为 0 */
const NAMES = { 1: '单张', 2: '对子', 3: '三张', 32: '三带二', S: '顺子', T: '三连对', P: '钢板', SF: '同花顺', K: '天王炸' };
const nameOf = c => c.type === 'B' ? `${c.bomb} 张炸弹` : NAMES[c.type];
const rpow = (r, L) => r === L ? 15 : r + 2;   // 点数 → 大小
const posRank = p => p === 1 ? 12 : p - 2;     // 顺子里的位置 → 点数（A 可当 1）
function analyze(ids, lv) {
  const L = lvIdx(lv), n = ids.length, out = {}; if (!n) return [];
  let js = 0, jb = 0, w = 0; const nat = [];
  ids.forEach(id => { const c = info(id); if (c.joker === 1) js++; else if (c.joker === 2) jb++; else if (c.suit === 1 && c.rank === L) w++; else nat.push(c); });
  const J = js + jb, cnt = Array(13).fill(0); nat.forEach(c => cnt[c.rank]++);
  const ranks = [...new Set(nat.map(c => c.rank))];
  const put = (type, key, bomb = 0) => { if (!out[type] || out[type].key < key) out[type] = { type, key, bomb, n }; };
  const same = () => ranks.length <= 1 ? (ranks.length ? ranks[0] : L) : -1;   // 全是同一点（逢人配补齐）
  if (n === 1) put(1, J ? 15 + (jb ? 2 : 1) : rpow(nat[0]?.rank ?? L, L));
  if (n === 2) { if (J === 2 && (js === 2 || jb === 2)) put(2, js ? 16 : 17); else if (!J && same() >= 0) put(2, rpow(same(), L)); }
  if (n === 3 && !J && same() >= 0) put(3, rpow(same(), L));
  if (n === 4 && js === 2 && jb === 2) put('K', 0, 11);
  if (n >= 4 && !J && same() >= 0) put('B', rpow(same(), L), n);
  if (n === 5) {   // 三带二：对子可以是一对王
    for (let r = 0; r < 13; r++) {
      if (cnt[r] > 3) continue;
      if (J === 2 && (js === 2 || jb === 2)) { if (ranks.every(x => x === r) && cnt[r] + w === 3) put(32, rpow(r, L)); continue; }
      if (J) continue;
      for (let p = 0; p < 13; p++) if (p !== r && cnt[p] <= 2 && ranks.every(x => x === r || x === p) && (3 - cnt[r]) + (2 - cnt[p]) === w) put(32, rpow(r, L));
    }
  }
  /* 连牌：顺子 5 张、三连对 6 张、钢板 6 张。级牌按本来的点数排；A 可接 2 也可接 K */
  const run = (len, each, type) => {
    if (J || n !== len * each) return;
    for (let s = 1; s + len - 1 <= 14; s++) {
      const win = Array.from({ length: len }, (_, i) => posRank(s + i)); if (new Set(win).size < len) continue;
      if (!ranks.every(r => win.includes(r)) || win.some(r => cnt[r] > each)) continue;
      if (win.reduce((a, r) => a + each - cnt[r], 0) !== w) continue;
      put(type, s);
      if (type === 'S' && new Set(nat.map(c => c.suit)).size <= 1) put('SF', s, 5.5);
    }
  };
  run(5, 1, 'S'); run(3, 2, 'T'); run(2, 3, 'P');
  if (out.SF) delete out.S;   // 同花顺只能当同花顺（炸弹）出，不能当普通顺子
  return Object.values(out).map(c => ({ ...c, name: nameOf(c) }));
}
function beats(a, b) {
  if (!b) return true;
  if (a.bomb || b.bomb) return a.bomb !== b.bomb ? a.bomb > b.bomb : a.key > b.key;
  return a.type === b.type && a.n === b.n && a.key > b.key;
}
/* 进贡：最大的一张（红心级牌不算）；还贡：10 以下（含 10），不能是王和红心级牌 */
function tributeOk(hand, lv) {
  const l = hand.filter(id => !isWild(id, lv)); if (!l.length) return [];
  const m = Math.max(...l.map(id => power(id, lv))); return l.filter(id => power(id, lv) === m);
}
const returnOk = (hand, lv) => hand.filter(id => { const c = info(id); return !c.joker && !isWild(id, lv) && c.rank <= 8; });
const bigJokers = hand => hand.filter(id => id % 54 === 53).length;

return { SUITS, RANKS, LEVELS, info, deck, shuffle, power, byPower, sortPower, sortSuit, isWild, isLevel, face, back, analyze, beats, tributeOk, returnOk, bigJokers };
})();
