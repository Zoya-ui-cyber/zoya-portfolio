/* 机器人牌友：看到自己的视图就决定下一步。裁判的浏览器替空位上的机器人出牌（work/table-bot.html 本机测试也用它）。
   打法很朴素：能一次出完就出完；先出时出最小的一组（不拆炸弹）；跟牌时用同牌型最小能压过的；
   对家的牌不压；对手剩 10 张以内或对方出了炸弹才用炸弹。 */
window.BOT = (() => {
const C = CARDS;
function groups(hand, lv) {   // 不含逢人配，按大小分组，从小到大
  const m = new Map();
  hand.forEach(id => { if (C.isWild(id, lv)) return; const p = C.power(id, lv); if (!m.has(p)) m.set(p, []); m.get(p).push(id); });
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
}
function decide(v) {
  const lv = v.cfg.lv, h = v.hand, me = v.you, G = v.mode === 'guandan';
  if (me < 0) { const s = v.seats.findIndex(x => !x); return (v.phase === 'seat' && s >= 0) ? { t: 'sit', s } : null; }
  if (v.need) { const ok = C.sortPower(v.need.ok, lv); return { t: v.need.t, c: v.need.t === 'trib' ? ok[0] : ok[ok.length - 1] }; }
  if (v.phase !== 'play' || v.turn !== me) return null;
  const top = v.top && v.top.seat !== me ? v.topCombo : null;
  const fit = c => { const l = C.analyze(c, lv).filter(x => C.beats(x, top)); return l.find(x => !x.bomb) || l[0] || null; };
  const gs = groups(h, lv), wild = h.filter(id => C.isWild(id, lv));
  if (!G) { if (top) return { t: 'pass' }; const c = [C.sortPower(h, lv).pop()]; return { t: 'play', c }; }
  const all = fit(h); if (all) return { t: 'play', c: h, k: all.type };
  if (!top) {   // 先出：最小的一组，三张能带对子就带
    const normal = gs.filter(g => g.length < 4), g = normal[0] || gs[0] || wild;
    if (g.length === 3) { const pr = normal.find(x => x.length === 2); if (pr) { const c = [...g, ...pr], f = fit(c); if (f) return { t: 'play', c, k: f.type }; } }
    const c = g.length > 8 ? g.slice(0, 8) : g, f = fit(c); if (f) return { t: 'play', c, k: f.type };
    const c1 = [C.sortPower(h, lv).pop()]; return { t: 'play', c: c1, k: fit(c1).type };
  }
  if (v.top.seat === (me + 2) % 4) return { t: 'pass' };   // 对家的牌不压
  const T = top.type, n = { 1: 1, 2: 2, 3: 3 }[T];
  const tryC = c => { const x = C.analyze(c, lv).find(x => x.type === T && C.beats(x, top)); return x ? { t: 'play', c, k: T } : null; };
  if (n) for (const exact of [true, false]) for (const g of gs) {
    if (exact ? g.length !== n : (g.length <= n || g.length >= 4)) continue;
    const r = tryC(g.slice(0, n)); if (r) return r;
  }
  if (T === 32) for (const g of gs) {
    if (g.length !== 3) continue; const pr = gs.find(x => x !== g && x.length === 2); if (!pr) break;
    const r = tryC([...g, ...pr]); if (r) return r;
  }
  if (top.bomb || v.seats[v.top.seat].n <= 10) {
    const bombs = gs.filter(g => g.length >= 4).sort((a, b) => a.length - b.length);
    for (const g of bombs) { const x = C.analyze(g, lv).find(x => x.bomb && C.beats(x, top)); if (x) return { t: 'play', c: g, k: x.type }; }
    const jk = h.filter(id => C.info(id).joker); if (jk.length === 4) { const x = C.analyze(jk, lv).find(x => C.beats(x, top)); if (x) return { t: 'play', c: jk, k: x.type }; }
  }
  return { t: 'pass' };
}
/* 提示：列出现在能出的几种牌（机器人会出的排第一），给玩家一种一种地看 */
function hints(v) {
  const lv = v.cfg.lv, h = v.hand, top = v.top && v.top.seat !== v.you ? v.topCombo : null, gs = groups(h, lv), cand = [];
  const d = decide(v); if (d && d.t === 'play') cand.push(d.c);
  gs.forEach(g => { for (let k = 1; k <= Math.min(3, g.length); k++) cand.push(g.slice(0, k)); });
  gs.filter(g => g.length >= 3).forEach(g => { const pr = gs.find(x => x !== g && x.length >= 2); if (pr) cand.push([...g.slice(0, 3), ...pr.slice(0, 2)]); });
  gs.filter(g => g.length >= 4).forEach(g => cand.push(g));
  const jk = h.filter(id => C.info(id).joker); if (jk.length === 4) cand.push(jk);
  const seen = new Set(), out = [];
  cand.forEach(c => { const k = c.slice().sort((a, b) => a - b).join(); if (seen.has(k)) return; seen.add(k); if (C.analyze(c, lv).some(x => C.beats(x, top))) out.push(c); });
  return out;
}
return { decide, hints };
})();
