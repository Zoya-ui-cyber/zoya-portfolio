/* 狼人杀（自动法官）：板子按人数自动配，默认预言家、女巫、猎人、守卫。
   夜里依次：守卫 → 狼人 → 女巫 → 预言家；角色已死也照样等一会儿，别人猜不出谁死了。
   白天：公布昨晚死讯 → 猎人开枪 → 遗言（首夜）→ 轮流发言 → 投票放逐 → 天黑。屠边：神或民死光狼赢，狼死光好人赢。
   裁判那台按时间推进（tick），每个人只收到自己该知道的信息 */
window.WOLF = (() => {
'use strict';
const MIN = 6, MAX = 12;
const ACTS = ['sit', 'stand', 'kick', 'deal', 'end', 'wcfg', 'guard', 'wolf', 'witch', 'seer', 'shoot', 'said', 'skip', 'vote', 'tally'];
const RN = { wolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', guard: '守卫', vil: '村民' };
const GOD = ['seer', 'witch', 'hunter', 'guard'];
/* 不限时：夜里的角色、猎人想多久都行，超过 URGE 法官催一句（之后每隔 URGE 再催）。dawn、dusk 只是过场 */
const T = { dawn: 6, dusk: 5 }, URGE = 40000;
/* 板子：6–7 人 2 狼，8–10 人 3 狼，11–12 人 4 狼；7 人起加猎人，10 人起加守卫 */
function board(n) {
  const w = n <= 7 ? 2 : n <= 10 ? 3 : 4, r = Array(w).fill('wolf').concat(['seer', 'witch']);
  if (n >= 7) r.push('hunter'); if (n >= 10) r.push('guard');
  while (r.length < n) r.push('vil'); return r;
}
const boardText = n => { if (n < MIN) return `${MIN} 到 ${MAX} 人`; const b = board(n), c = k => b.filter(x => x === k).length; return `${n} 人：${c('wolf')} 狼、${GOD.filter(k => c(k)).map(k => RN[k]).join('、')}、${c('vil')} 村民`; };

const name = (S, id) => S.seats.find(x => x.id === id)?.name || '有人';
const live = S => S.phase === 'play';
function enter(S) { PG.enter(S, MAX, { talk: S.cfg.talk ?? 0 }); S.note = `${MIN} 到 ${MAX} 人，坐下后裁判点「开始」`; }

function deal(S, now) {
  const n = S.seats.length; if (n < MIN) return `至少 ${MIN} 个人才能开始（现在 ${n} 人）`;
  const roles = {}, rs = PG.shuffle(board(n)); S.seats.forEach((x, i) => { roles[x.id] = rs[i]; });
  S.g = { ph: 'night', step: '', night: 0, roles, alive: S.seats.map(x => x.id), steps: ['guard', 'wolf', 'witch', 'seer'].filter(k => rs.includes(k)), si: -1,
    until: 0, dl: 0, guardLast: null, guardPick: null, picks: {}, kill: null, saved: false, poisoned: null, pot: { save: true, poison: true }, seerLog: [],
    dead: [], cause: {}, queue: [], actor: null, order: [], cur: 0, votes: {}, last: null, log: [], win: null };
  S.gid = crypto.randomUUID().slice(0, 8); S.phase = 'play'; S.turn = -1; S.hist = [];
  night(S, now);
}
const alive = (S, id) => S.g.alive.includes(id);
const holder = (S, r) => S.g.alive.filter(id => S.g.roles[id] === r);
function able(S, k) {
  const g = S.g;
  if (k === 'wolf') return holder(S, 'wolf').length > 0;
  if (k === 'witch') return holder(S, 'witch').length > 0 && (g.pot.save || g.pot.poison);
  return holder(S, k).length > 0;
}
function night(S, now) {
  const g = S.g; g.ph = 'night'; g.night++; g.si = -1; g.guardPick = null; g.picks = {}; g.kill = null; g.saved = false; g.poisoned = null; g.actor = null; g.votes = {};
  S.note = `第 ${g.night} 夜`; step(S, now);
}
/* 下一个夜间角色。角色死了（或女巫没药了）也等一段差不多的时间 */
function step(S, now) {
  const g = S.g; g.si++;
  if (g.si >= g.steps.length) return dawn(S, now);
  const k = g.steps[g.si], ok = able(S, k); g.step = k; g.dl = 0; g.un = 0;
  if (ok) { g.until = 0; g.urgeAt = now + URGE; }
  else if (PG.rnd(4) === 0) { g.until = now + URGE + 6000 + PG.rnd(14000); g.urgeAt = now + URGE; }   // 角色死了也偶尔拖到被催，别人听不出来
  else { g.until = now + 8000 + PG.rnd(7000); g.urgeAt = 0; }
}
function kill(S, id, why) { const g = S.g; if (!alive(S, id)) return; g.alive = g.alive.filter(x => x !== id); g.cause[id] = why; }
function dawn(S, now) {
  const g = S.g, dead = [];
  if (g.kill) { const gd = g.guardPick === g.kill; if (gd === g.saved) dead.push(g.kill); }   // 同守同救（奶穿）也会死
  if (g.poisoned && !dead.includes(g.poisoned)) dead.push(g.poisoned);
  g.guardLast = g.guardPick; dead.forEach(id => kill(S, id, id === g.poisoned && id !== g.kill ? 'poison' : id === g.poisoned ? 'poison' : 'wolf'));
  g.dead = dead; g.ph = 'day'; g.step = 'dawn'; g.actor = null; g.urgeAt = 0; g.un = 0; g.dl = g.until = now + T.dawn * 1000;
  g.log.push(dead.length ? `第 ${g.night} 夜：${dead.map(id => name(S, id)).join('、')}死了` : `第 ${g.night} 夜：平安夜`);
  S.note = dead.length ? `天亮了，昨晚${dead.map(id => name(S, id)).join('、')}死了` : '天亮了，昨晚是平安夜';
  if (over(S)) return;
  g.queue = [];
  dead.forEach(id => { if (g.roles[id] === 'hunter' && g.cause[id] !== 'poison') g.queue.push({ k: 'hunter', id }); });
  if (g.night === 1) dead.forEach(id => g.queue.push({ k: 'last', id }));
  g.queue.push({ k: 'speak' }, { k: 'vote' });
}
function next(S, now) {
  const g = S.g, q = g.queue.shift(); g.actor = null; g.urgeAt = 0; g.un = 0;
  if (!q) return night(S, now);
  if (q.k === 'hunter') { if (!g.cause[q.id]) return next(S, now); g.step = 'hunter'; g.actor = q.id; g.dl = g.until = 0; g.urgeAt = now + URGE; S.note = `${name(S, q.id)}是猎人，可以开枪带走一个人`; return; }
  if (q.k === 'last') { g.step = 'last'; g.actor = q.id; talkT(S, now); S.note = `${name(S, q.id)}的遗言`; return; }
  if (q.k === 'speak') {
    const n = S.seats.length, d = g.dead[0], from = d ? S.seats.findIndex(x => x.id === d) + 1 : PG.rnd(n); g.order = [];
    for (let k = 0; k < n; k++) { const x = S.seats[(from + k) % n]; if (x && alive(S, x.id)) g.order.push(x.id); }
    g.cur = 0; g.step = 'speak'; g.actor = g.order[0]; talkT(S, now); S.note = `从${name(S, g.actor)}开始发言`; return;
  }
  if (q.k === 'vote') { g.step = 'vote'; g.votes = {}; g.dl = g.until = 0; S.note = '发言结束，投票放逐一个人'; return; }
  if (q.k === 'dusk') { g.step = 'dusk'; g.dl = g.until = now + T.dusk * 1000; return; }
}
function talkT(S, now) { const t = (S.cfg.talk | 0) * 1000; S.g.dl = S.g.until = t ? now + t : 0; }
function said(S, now) {
  const g = S.g;
  if (g.step === 'speak') { g.cur++; while (g.cur < g.order.length && !alive(S, g.order[g.cur])) g.cur++; if (g.cur < g.order.length) { g.actor = g.order[g.cur]; talkT(S, now); S.note = `轮到${name(S, g.actor)}发言`; return; } }
  next(S, now);
}
function result(S) {
  const g = S.g, a = g.alive.map(id => g.roles[id]), b = Object.values(g.roles);
  if (!a.includes('wolf')) return 'good';
  if ((b.includes('vil') && !a.includes('vil')) || !a.some(r => GOD.includes(r))) return 'wolf';
  return null;
}
function over(S) {
  const w = result(S); if (!w) return false; const g = S.g;
  g.ph = 'end'; g.step = ''; g.win = w; g.actor = null; g.until = g.dl = 0; S.phase = 'over';
  const sc = S.match.score; S.seats.forEach(x => { if ((g.roles[x.id] === 'wolf') === (w === 'wolf') && g.roles[x.id]) sc[x.name] = (sc[x.name] || 0) + 1; });
  S.note = w === 'good' ? '狼人全部出局，好人赢！' : '狼人屠边成功，狼人赢！'; return true;
}
function count(S, now) {
  const g = S.g, { n, top } = PG.tally(g.votes); g.last = { n, out: null };
  if (top.length !== 1) { S.note = top.length ? '平票，今天没有人被放逐' : '没人投票，今天没有人被放逐'; g.log.push(`第 ${g.night} 天：没有人被放逐`); g.queue = [{ k: 'dusk' }]; return next(S, now); }
  const id = top[0]; g.last.out = id; kill(S, id, 'vote'); g.log.push(`第 ${g.night} 天：${name(S, id)}被放逐`); S.note = `${name(S, id)}被放逐`;
  if (over(S)) return;
  g.queue = []; if (g.roles[id] === 'hunter') g.queue.push({ k: 'hunter', id }); g.queue.push({ k: 'last', id }, { k: 'dusk' }); next(S, now);
}
/* 狼人的刀：大家选的一样就定；时间到按多数（平票随机） */
function wolfDone(S, final) {
  const g = S.g, ws = holder(S, 'wolf'), vs = ws.map(id => g.picks[id]);
  if (!final) { if (vs.some(v => v === undefined) || new Set(vs).size !== 1) return false; g.kill = vs[0] || null; return true; }
  const n = {}; vs.forEach(v => { if (v) n[v] = (n[v] || 0) + 1; }); const m = Math.max(0, ...Object.values(n)), top = Object.keys(n).filter(k => n[k] === m);
  g.kill = top.length ? top[PG.rnd(top.length)] : null; return true;
}
function tick(S, now) {
  const g = S.g; if (!live(S) || !g) return false;
  if (g.urgeAt && now >= g.urgeAt && (!g.until || now < g.until)) { g.un = (g.un || 0) + 1; g.urgeAt = now + URGE; return true; }   // 法官催一句
  if (!g.until || now < g.until) return false;
  if (g.ph === 'night') { if (g.step === 'wolf') wolfDone(S, true); step(S, now); return true; }
  if (g.step === 'dawn' || g.step === 'hunter' || g.step === 'dusk') { next(S, now); return true; }
  if (g.step === 'last' || g.step === 'speak') { said(S, now); return true; }
  if (g.step === 'vote') { count(S, now); return true; }
  return false;
}
function act(S, d, X) {
  const from = X.from, s = PG.at(S, from), g = S.g, L = live(S), now = Date.now(), me = g && g.roles[from], up = g && alive(S, from), to = String(d.to || '');
  const okT = id => id && alive(S, id);
  switch (d.t) {
    case 'sit': return PG.sit(S, d, X, MAX, L, (a, b) => rename(S, a, b));
    case 'stand': case 'kick': {
      const k = d.t === 'stand' ? s : d.s | 0; if (k < 0 || (d.t === 'kick' && !X.me)) return; const x = PG.leave(S, k); if (!x) return;
      if (L && alive(S, x.id)) { kill(S, x.id, 'left'); S.note = `${x.name}离开了`; if (!over(S)) { if (g.actor === x.id && (g.step === 'speak' || g.step === 'last')) said(S, now); else if (g.actor === x.id) next(S, now); else if (g.step === 'vote' && g.alive.every(id => id in g.votes)) count(S, now); } }
      return true;
    }
    case 'deal': if (!X.me) return; return deal(S, now) || true;
    case 'end': if (!X.me) return; Object.assign(S, { phase: 'seat', g: null, note: '这一局取消了' }); return true;
    case 'wcfg': if (!X.me || L) return; if ([0, 60, 90, 120, 180].includes(d.talk | 0)) S.cfg.talk = d.talk | 0; return true;
    case 'guard': if (!L || g.step !== 'guard' || me !== 'guard' || !up) return; if (to && (!okT(to) || to === g.guardLast)) return '不能连续两晚守同一个人'; g.guardPick = to || null; step(S, now); return true;
    case 'wolf': if (!L || g.step !== 'wolf' || me !== 'wolf' || !up) return; if (to && !okT(to)) return; g.picks[from] = to; if (wolfDone(S, false)) step(S, now); return true;
    case 'witch': {
      if (!L || g.step !== 'witch' || me !== 'witch' || !up) return;
      if (d.save) { if (!g.pot.save || !g.kill) return; if (g.kill === from) return '女巫不能救自己'; g.saved = true; g.pot.save = false; }
      else if (to) { if (!g.pot.poison || !okT(to) || to === from) return; g.poisoned = to; g.pot.poison = false; }
      step(S, now); return true;
    }
    case 'seer': if (!L || g.step !== 'seer' || me !== 'seer' || !up || !okT(to) || to === from) return; g.seerLog.push({ id: to, wolf: g.roles[to] === 'wolf' }); step(S, now); return true;
    case 'shoot': {
      if (!L || g.step !== 'hunter' || g.actor !== from) return; if (to && (!okT(to) || to === from)) return;
      if (to) { kill(S, to, 'shot'); g.log.push(`${name(S, from)}开枪带走了${name(S, to)}`); S.note = `${name(S, from)}开枪带走了${name(S, to)}`; if (over(S)) return true; g.queue.unshift({ k: 'last', id: to }); }
      else S.note = `${name(S, from)}没有开枪`;
      next(S, now); return true;
    }
    case 'said': if (!L || !['speak', 'last'].includes(g.step) || g.actor !== from) return; said(S, now); return true;
    case 'skip': if (!L || !X.me) return; if (['speak', 'last'].includes(g.step)) said(S, now); else if (g.step === 'vote') count(S, now); else if (g.ph === 'night') { if (g.step === 'wolf') wolfDone(S, true); step(S, now); } else next(S, now); return true;
    case 'vote': if (!L || g.step !== 'vote' || !up) return; if (to && (!okT(to) || to === from)) return '不能投这个人'; g.votes[from] = to || null; if (g.alive.every(id => id in g.votes)) count(S, now); return true;
    case 'tally': if (!L || !X.me || g.step !== 'vote') return; count(S, now); return true;
  }
}
function rename(S, a, b) {
  const g = S.g; if (!g) return; const r = x => x === a ? b : x;
  ['alive', 'order', 'dead'].forEach(k => { g[k] = g[k].map(r); }); ['guardLast', 'guardPick', 'kill', 'poisoned', 'actor'].forEach(k => { g[k] = r(g[k]); });
  if (a in g.roles) { g.roles[b] = g.roles[a]; delete g.roles[a]; } if (a in g.cause) { g.cause[b] = g.cause[a]; delete g.cause[a]; }
  const m = o => { const v = {}; Object.entries(o).forEach(([k, t]) => { v[r(k)] = t && r(t); }); return v; }; g.picks = m(g.picks); g.votes = m(g.votes);
  g.seerLog.forEach(e => { e.id = r(e.id); }); g.queue.forEach(q => { if (q.id) q.id = r(q.id); });
}
function view(S, you) {
  const g = S.g, me = S.seats[you]?.id, idx = id => S.seats.findIndex(x => x.id === id), now = Date.now();
  const base = { cfg: { talk: S.cfg.talk ?? 0 }, board: boardText(S.seats.length), score: Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12) };
  if (!g) return base;
  const role = me ? g.roles[me] : null, up = me && alive(S, me), end = g.ph === 'end', st = g.step;
  const v = { ...base, ph: g.ph, step: st, night: g.night, role, up: !!up, alive: g.alive.map(idx), dead: g.dead.map(idx), out: Object.keys(g.cause).map(idx).filter(i => i >= 0),
    actor: g.actor ? idx(g.actor) : -1, left: g.dl ? Math.max(0, g.dl - now) : 0, voted: st === 'vote' ? Object.keys(g.votes).map(idx) : [], myVote: me && st === 'vote' && me in g.votes ? (g.votes[me] ? idx(g.votes[me]) : -1) : null,
    next: st === 'speak' ? g.order.slice(g.cur + 1).filter(id => alive(S, id)).map(idx) : [], last: g.last && { out: g.last.out ? idx(g.last.out) : -1, n: Object.fromEntries(Object.entries(g.last.n).map(([k, x]) => [idx(k), x])) },
    log: g.log.slice(-4), win: g.win, un: g.un || 0, first: g.ph === 'night' && g.si === 0, prev: g.ph === 'night' ? g.steps[g.si - 1] || '' : st === 'dawn' ? g.steps[g.steps.length - 1] || '' : '', cur: g.cur, shot: g.step === 'last' && g.cause[g.actor] === 'shot', round1: g.night === 1 && g.si === 0, roles: end ? Object.fromEntries(S.seats.map((x, i) => [i, g.roles[x.id] || null])) : {} };
  if (role === 'wolf') { v.mates = g.alive.concat(Object.keys(g.cause)).filter(id => g.roles[id] === 'wolf' && id !== me).map(idx); if (st === 'wolf') v.picks = Object.fromEntries(Object.entries(g.picks).map(([k, t]) => [idx(k), t ? idx(t) : -1])); }
  if (role === 'seer') v.checks = g.seerLog.map(e => ({ s: idx(e.id), wolf: e.wolf }));
  if (role === 'witch') { v.pot = { ...g.pot }; if (st === 'witch' && up) v.kill = g.pot.save && g.kill ? idx(g.kill) : -1; }
  if (role === 'guard') v.guardLast = g.guardLast ? idx(g.guardLast) : -1;
  return v;
}

/* ================= 画面 ================= */
const DESC = { wolf: '每晚和狼队友一起选一个人杀掉。白天装成好人。', seer: '每晚查验一个人是好人还是狼人。', witch: '有一瓶解药、一瓶毒药，各用一次。同一晚只能用一瓶，不能救自己。',
  hunter: '被狼杀死或被放逐时，可以开枪带走一个人（被毒死不能开枪）。', guard: '每晚守护一个人不被狼杀，不能连续两晚守同一个人。', vil: '没有技能，靠发言和投票找出狼人。' };
const STEP = { guard: '守卫请睁眼', wolf: '狼人请睁眼', witch: '女巫请睁眼', seer: '预言家请睁眼' };
const myStep = V => { const g = V.g; return g.ph === 'night' && g.up && g.role === g.step; };
const cd = (V, h) => { if (!V.g.left) return null; const e = h.mk('span', 'pgcd'); e.dataset.end = Date.now() + V.g.left; e.textContent = Math.ceil(V.g.left / 1000) + ' 秒'; return e; };
function center(V, h) {
  const g = V.g, box = h.mk('div', 'pgc' + (g.ph === 'night' ? ' wnight' : '')); if (!g.ph) { box.append(h.mk('p', 'pgsub', g.board)); return box; }
  const sub = (t, c) => { const p = h.mk('p', 'pgsub', t); const e = c && cd(V, h); if (e) p.append(' · ', e); return p; };
  if (g.ph === 'night') box.append(h.mk('p', 'pgbig', `第 ${g.night} 夜 · 天黑请闭眼`), sub(STEP[g.step] || '', true));
  else if (g.ph === 'end') {
    box.append(h.mk('p', 'pgbig ' + (g.win === 'good' ? 'good' : 'bad'), g.win === 'good' ? '好人赢了' : '狼人赢了'));
    if (g.log.length) box.append(h.mk('p', 'pgsub', g.log.join('；')));
  } else {
    const st = g.step;
    if (st === 'dawn') box.append(h.mk('p', 'pgbig', '天亮了'), h.mk('p', 'pgsub', g.dead.length ? `昨晚死了：${g.dead.map(h.nm).join('、')}` : '昨晚是平安夜'));
    else if (st === 'hunter') box.append(h.mk('p', 'pgbig', `${h.nm(g.actor)}是猎人`), sub('正在选择要不要开枪', true));
    else if (st === 'last') box.append(h.mk('p', 'pgbig', `${h.nm(g.actor)}的遗言`), sub(g.actor === V.you ? '说完点「说完了」' : '', true));
    else if (st === 'speak') box.append(h.mk('p', 'pgbig', g.actor === V.you ? '轮到你发言了' : `${h.nm(g.actor)} 正在发言`), sub(g.next.length ? `接下来：${g.next.slice(0, 3).map(h.nm).join('、')}${g.next.length > 3 ? '…' : ''}` : '最后一个发言', true));
    else if (st === 'vote') box.append(h.mk('p', 'pgbig', '投票放逐'), sub(`已投 ${g.voted.length} / ${g.alive.length}${g.up ? ' · 点头像投票' : ''}`, true));
    else if (st === 'dusk') box.append(h.mk('p', 'pgbig', '天快黑了'), h.mk('p', 'pgsub', g.last?.out >= 0 ? `${h.nm(g.last.out)}被放逐` : '今天没有人被放逐'));
  }
  return box;
}
function panel(V, h) {
  const g = V.g, w = h.mk('div', 'pgcard wolf');
  if (!PG.packs()) PG.loadPacks().then(() => h.redraw());
  const vb = h.mk('label', 'pgvoice'), vs = h.sel([['std', '普通话'], ...(PG.packs() || []).map(p => [p.id, p.name]), ['off', '关']], PG.pack(), v => { PG.pack(v); h.redraw(); });
  vs.setAttribute('aria-label', '法官语音'); vb.append('法官语音 ', vs); vb.title = '只影响你这台设备';
  if (!g.ph) { w.append(h.mk('p', 'pgsub', V.you >= 0 ? '等裁判开始，开始后这里会显示你的身份' : '点座位旁边的 + 坐下'), vb); return w; }
  if (V.you < 0 || !g.role) { w.append(h.mk('p', 'pgsub', '你在旁观'), vb); return w; }
  const hide = h.state.hide, b = h.mk('button', 'pgword' + (hide ? ' hid' : '') + (g.role === 'wolf' && !hide ? ' wolfc' : ''), hide ? '点一下看身份' : RN[g.role]); b.type = 'button';
  b.title = '点一下遮住 / 显示'; b.onclick = e => { e.stopPropagation(); h.state.hide = !hide; h.redraw(); };
  w.append(h.mk('span', 'pgl', '你的身份'), b);
  if (!hide) {
    const info = [DESC[g.role]];
    if (g.mates?.length) info.push('狼队友：' + g.mates.map(h.nm).join('、'));
    if (g.checks?.length) info.push('查验：' + g.checks.map(c => `${h.nm(c.s)}${c.wolf ? '是狼人' : '是好人'}`).join('，'));
    if (g.pot) info.push(`解药${g.pot.save ? '还在' : '已用'}，毒药${g.pot.poison ? '还在' : '已用'}`);
    if (g.role === 'guard' && g.guardLast >= 0) info.push(`昨晚守了${h.nm(g.guardLast)}`);
    info.forEach(x => w.append(h.mk('p', 'pgsub', x)));
  }
  if (!g.up && g.ph !== 'end') w.append(h.mk('p', 'pgsub', '你已出局，可以继续看，请不要说话'));
  w.append(vb); return w;
}
function actions(V, h) {
  const g = V.g, out = []; if (!g.ph || g.ph === 'end') return out; const st = g.step, t = (x, c) => out.push(h.mk('span', 'kwhat' + (c ? ' ' + c : ''), x));
  if (myStep(V)) {
    if (st === 'guard') { t('点一个人守护他（可以守自己）'); out.push(h.B('今晚不守', () => h.ask({ t: 'guard', to: '' }), 'ghost')); }
    if (st === 'wolf') { const ps = Object.entries(g.picks || {}).filter(([s]) => +s !== V.you).map(([s, x]) => `${h.nm(+s)}选了${x >= 0 ? h.nm(x) : '空刀'}`); t('点一个人，今晚杀掉他' + (ps.length ? `（${ps.join('，')}）` : '') + '，狼队友选得一样就定了'); out.push(h.B('空刀', () => h.ask({ t: 'wolf', to: '' }), 'ghost')); }
    if (st === 'witch') {
      t(g.kill >= 0 ? `今晚${h.nm(g.kill)}被杀了` : g.pot.save ? '今晚没人被杀' : '解药已用，看不到今晚谁被杀');
      if (g.kill >= 0 && g.kill !== V.you) out.push(h.B(`用解药救 ${h.nm(g.kill)}`, () => h.ask({ t: 'witch', save: true }), 'primary'));
      if (g.pot.poison) t('点一个人可以毒死他');
      out.push(h.B('不用药', () => h.ask({ t: 'witch' }), 'ghost'));
    }
    if (st === 'seer') t('点一个人查验他的身份');
  }
  if (st === 'hunter' && g.actor === V.you) { t('点一个人开枪带走他'); out.push(h.B('不开枪', () => h.ask({ t: 'shoot', to: '' }), 'ghost')); }
  if ((st === 'speak' || st === 'last') && g.actor === V.you) out.push(h.mk('span', 'kwhat', '说完就点'), h.B('说完了', () => h.ask({ t: 'said' }), 'primary'));
  if (st === 'vote' && g.up) { t(g.myVote != null ? (g.myVote >= 0 ? `已投给 ${h.nm(g.myVote)}，可以改` : '已弃票') : '点一个人的头像投票'); out.push(h.B('弃票', () => h.ask({ t: 'vote', to: '' }), 'ghost')); }
  if (h.ref) { if (st === 'vote') out.push(h.B('现在计票', () => h.ask({ t: 'tally' }), 'ghost')); else if ((st === 'speak' || st === 'last' || st === 'hunter') && g.actor !== V.you) out.push(h.B('跳过', () => h.ask({ t: 'skip' }), 'ghost')); }
  return out;
}
function seat(V, s) {
  const g = V.g; if (!g.ph) return null; const r = { tag: null, cls: '', click: null }, st = g.step, up = g.alive.includes(s);
  if (g.ph === 'end') { r.tag = RN[g.roles[s]] || ''; if (!up) r.cls = 'pgout'; return r; }
  if (!up) { r.tag = '出局'; r.cls = 'pgout'; }
  else if ((st === 'speak' || st === 'last' || st === 'hunter') && g.actor === s) { r.tag = st === 'hunter' ? '猎人' : '发言中'; r.cls = 'pgnow'; }
  else if (g.mates?.includes(s)) r.tag = '狼队友';
  else { const c = g.checks?.findLast?.(c => c.s === s) || [...(g.checks || [])].reverse().find(c => c.s === s); if (c) r.tag = c.wolf ? '查验：狼' : '查验：好人'; }
  if (st === 'vote' && g.voted.includes(s) && !r.tag) r.tag = '已投';
  if (g.actor === s && st === 'last') { r.tag = '遗言'; r.cls = 'pgnow'; }
  const pick = (t, ok, on) => { if (ok) { r.click = { t }; if (on) r.cls += ' pgpick'; } };
  if (myStep(V) && up) {
    if (st === 'guard') pick('guard', s !== g.guardLast);
    if (st === 'wolf') { pick('wolf', true, g.picks?.[V.you] === s); const n = Object.entries(g.picks || {}).filter(([, x]) => x === s).length; if (n) r.votes = n; }
    if (st === 'witch' && g.pot.poison) pick('witch', s !== V.you);
    if (st === 'seer') pick('seer', s !== V.you && !g.checks.some(c => c.s === s));
  }
  if (st === 'hunter' && g.actor === V.you && up) pick('shoot', s !== V.you);
  if (st === 'vote' && g.up && up) pick('vote', s !== V.you, g.myVote === s);
  if (st === 'dusk' && g.last?.n[s]) r.votes = g.last.n[s];
  return r;
}
const stage = V => V.g?.ph === 'day' && ['speak', 'last'].includes(V.g.step) ? V.g.actor : -1;
const hush = V => V.g?.ph === 'night';
function turnMsg(V) {
  const g = V.g; if (!g?.ph || V.you < 0) return '';
  if (myStep(V)) return { guard: '守卫请行动', wolf: '狼人请行动', witch: '女巫请行动', seer: '预言家请行动' }[g.step];
  if (g.actor === V.you && g.step === 'hunter') return '你可以开枪了';
  if (g.actor === V.you && (g.step === 'speak' || g.step === 'last')) return '轮到你发言了';
  if (g.step === 'vote' && g.up && g.myVote == null) return '该投票了';
  return '';
}
/* 法官念的话：每台设备自己念。ids 是方言语音包里的录音编号（见 狼人杀法官念稿），text 是电脑朗读用的整句（带名字） */
const LINES = ['', '游戏开始，请大家看一下自己的身份。', '天黑请闭眼。', '守卫请睁眼，请选择你今晚要守护的人。', '守卫请闭眼。', '狼人请睁眼，请选择今晚要杀的人。', '狼人请闭眼。',
  '女巫请睁眼。今晚有人倒下了，你要用解药，还是用毒药？', '女巫请闭眼。', '预言家请睁眼，请选择你要查验的人。', '预言家请闭眼。', '天亮了，请大家睁眼。', '昨天晚上，有人死了。', '昨天晚上是平安夜，没有人死。',
  '猎人请发动技能，选择要不要开枪。', '砰！猎人开枪了。', '请发表遗言。', '现在开始发言。', '下一位，请发言。', '发言结束，请大家投票。', '投票结果出来了，有人被放逐了。', '平票了，今天没有人出局。', '游戏结束，好人胜利！', '游戏结束，狼人胜利！', '朋友，请快一点，大家都在等你。'];
const OPEN = { guard: 3, wolf: 5, witch: 7, seer: 9 }, CLOSE = { guard: 4, wolf: 6, witch: 8, seer: 10 };
function voice(V) {
  const g = V.g; if (!g?.ph) return null; const k = `${V.gid}:${g.ph}:${g.step}:${g.night}:${g.actor}`, nm = s => V.seats[s]?.name || '';
  let ids = [], x = '';
  if (g.un && (g.ph === 'night' || g.step === 'hunter')) return { key: k + ':u' + g.un, text: LINES[24], ids: [[24, LINES[24]]] };
  if (g.ph === 'night') { ids = g.first ? [...(g.round1 ? [1] : []), 2, OPEN[g.step]] : [CLOSE[g.prev], OPEN[g.step]]; x = (g.first ? (g.round1 ? '游戏开始。' : '') + '天黑请闭眼。' : '') + LINES[OPEN[g.step]]; }
  else if (g.ph === 'end') { ids = [g.win === 'good' ? 22 : 23]; x = LINES[ids[0]]; }
  else if (g.step === 'dawn') { ids = [CLOSE[g.prev], 11, g.dead.length ? 12 : 13]; x = '天亮了。' + (g.dead.length ? `昨晚，${g.dead.map(nm).join('、')}死了` : '昨晚是平安夜'); }
  else if (g.step === 'hunter') { ids = [14]; x = `${nm(g.actor)}是猎人，请选择是否开枪`; }
  else if (g.step === 'last') { ids = g.shot ? [15, 16] : [16]; x = (g.shot ? '猎人开枪了。' : '') + `请${nm(g.actor)}发表遗言`; }
  else if (g.step === 'speak') { ids = [g.cur === 0 ? 17 : 18]; x = `请${nm(g.actor)}发言`; }
  else if (g.step === 'vote') { ids = [19]; x = LINES[19]; }
  else if (g.step === 'dusk') { ids = [g.last?.out >= 0 ? 20 : 21]; x = g.last?.out >= 0 ? `${nm(g.last.out)}被放逐` : '今天没有人被放逐'; }
  return { key: k, text: x, ids: ids.filter(Boolean).map(i => [i, LINES[i]]) };
}
function cfgUI(V, h) {
  const g = V.g, L = V.phase === 'play';
  return [h.mk('p', 'kl2', `${MIN} 到 ${MAX} 人，自动法官。板子按人数配：${g.board}。`),
    h.row('发言时间', h.sel([[60, '60 秒'], [90, '90 秒'], [120, '2 分钟'], [180, '3 分钟'], [0, '不限时']], g.cfg.talk, v => h.ask({ t: 'wcfg', talk: +v }), L)), h.mk('p', 'kl2', '夜里和猎人开枪不限时，想太久法官会催一句。')];
}
const RULES = [
  { h: '怎么玩', p: ['大家分成好人和狼人两边。狼人知道彼此，好人不知道谁是狼。法官由网页自动当，会念提示（可以在身份卡下面关掉语音）。', '板子按人数自动配：6–7 人 2 狼，8–10 人 3 狼，11–12 人 4 狼；7 人起有猎人，10 人起有守卫，其余是村民。'] },
  { h: '夜里', p: ['天黑后所有人的麦克风暂时静音。依次是守卫、狼人、女巫、预言家行动，各自在自己的画面上点头像选择。不限时，想太久法官会催。', '守卫：守护一个人不被狼杀，不能连续两晚守同一个人。被守护的人同时被女巫救，反而会死。', '狼人：一起选一个人，选得一样就定了；意见不一样就继续商量。可以空刀。', '女巫：看到今晚谁被杀，可以用解药救（不能救自己），或者用毒药毒一个人；同一晚只能用一瓶。', '预言家：查验一个人是好人还是狼人。'] },
  { h: '白天', p: ['公布昨晚谁死了（不公布身份）。第一晚死的人有遗言。', '按顺序发言，说完点「说完了」（裁判可以在设置里给发言限时，默认不限时）。发言的人在派对模式下画面会变清楚。', '大家投票，票最多的人被放逐，有遗言；平票就没人出局。', '猎人被狼杀死或被放逐时可以开枪带走一个人，被毒死不能开枪。'] },
  { h: '谁赢', p: ['狼人全部出局：好人赢。', '神（预言家、女巫、猎人、守卫）全部出局，或村民全部出局：狼人赢（屠边）。'] },
];
return { MIN, MAX, ACTS, title: '狼人杀', bots: false, enter, act, rename, view, tick, center, panel, actions, seat, stage, hush, turnMsg, voice, cfgUI, RULES, boardOf: board, startLabel: '开始', minText: `至少 ${MIN} 人` };
})();
