/* 狼人杀（自动法官）：板子按人数自动配，默认预言家、女巫、猎人、守卫。
   夜里依次：守卫 → 狼人 → 女巫 → 预言家；角色已死也照样等一会儿，别人猜不出谁死了。
   白天：公布昨晚死讯 → 猎人开枪 → 遗言（首夜）→ 轮流发言 → 投票放逐 → 天黑。屠边：神或民死光狼赢，狼死光好人赢。
   裁判那台按时间推进（tick），每个人只收到自己该知道的信息 */
window.WOLF = (() => {
'use strict';
const MIN = 6, MAX = 12;
const ACTS = ['sit', 'stand', 'kick', 'deal', 'end', 'wcfg', 'guard', 'wolf', 'witch', 'seer', 'shoot', 'said', 'skip', 'vote', 'tally', 'bot', 'talk', 'claim'];
const RN = { wolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', guard: '守卫', vil: '村民' };
const GOD = ['seer', 'witch', 'hunter', 'guard'];
/* 不限时：夜里的角色、猎人想多久都行，超过 URGE 法官催一句（之后每隔 URGE 再催）。dawn、dusk 只是过场 */
const T = { dawn: 6, dusk: 5 }, URGE = 40000, SEEN = 5000, BOTMAX = 30000;   // SEEN：预言家看结果的时间；BOTMAX：机器人夜里最多想这么久
/* 板子：6–7 人 2 狼，8–10 人 3 狼，11–12 人 4 狼；7 人起加猎人，10 人起加守卫 */
function board(n) {
  const w = n <= 7 ? 2 : n <= 10 ? 3 : 4, r = Array(w).fill('wolf').concat(['seer', 'witch']);
  if (n >= 7) r.push('hunter'); if (n >= 10) r.push('guard');
  while (r.length < n) r.push('vil'); return r;
}
const boardText = n => { if (n < MIN) return `${MIN} 到 ${MAX} 人`; const b = board(n), c = k => b.filter(x => x === k).length; return `${n} 人：${c('wolf')} 狼、${GOD.filter(k => c(k)).map(k => RN[k]).join('、')}、${c('vil')} 村民`; };

const name = (S, id) => { const i = S.seats.findIndex(x => x.id === id); return i >= 0 ? `${i + 1}号` : '有人'; };   // 狼人杀里一律用座位号称呼
const num = (h, s) => s === undefined || s === null || s < 0 ? h.nm(s) : h.nm(s) === '你' ? '你' : `${s + 1}号`;
const live = S => S.phase === 'play';
const DT = 9, dtOn = (c, n) => c?.dtalk !== false && n >= DT, dsOn = (c, n) => c?.dsee !== false && n >= DT;   // 9 人及以上的局：出局的人互相说话、出局的人看所有人身份，裁判各自可以关
function enter(S) { PG.enter(S, MAX, { talk: S.cfg.talk ?? 0, dtalk: S.cfg.dtalk !== false, dsee: S.cfg.dsee !== false }); S.note = `${MIN} 到 ${MAX} 人，坐下后裁判点「开始」`; }

function deal(S, now) {
  const n = S.seats.length; if (n < MIN) return `至少 ${MIN} 个人才能开始（现在 ${n} 人）`;
  const roles = {}, rs = PG.shuffle(board(n)); S.seats.forEach((x, i) => { roles[x.id] = rs[i]; });
  S.g = { ph: 'night', step: '', night: 0, roles, alive: S.seats.map(x => x.id), steps: ['guard', 'wolf', 'witch', 'seer'].filter(k => rs.includes(k)), si: -1,
    until: 0, dl: 0, guardLast: null, guardPick: null, picks: {}, kill: null, saved: false, poisoned: null, pot: { save: true, poison: true }, seerLog: [],
    dead: [], cause: {}, queue: [], actor: null, order: [], cur: 0, votes: {}, last: null, log: [], win: null, claims: [], talk: [], voteLog: [], at: now };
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
  const k = g.steps[g.si], ok = able(S, k); g.step = k; g.dl = 0; g.un = 0; g.at = now; g.seen = false;
  if (ok) { g.until = 0; g.urgeAt = now + URGE; }
  else { g.until = now + 6000 + PG.rnd(7000) + (k === 'seer' ? SEEN : 0); g.urgeAt = 0; }   // 角色死了（或女巫没药）也等一段和机器人差不多的时间，别人听不出来
}
function kill(S, id, why) { const g = S.g; if (!alive(S, id)) return; g.alive = g.alive.filter(x => x !== id); g.cause[id] = why; }
function dawn(S, now) {
  const g = S.g, dead = [];
  if (g.kill) { const gd = g.guardPick === g.kill; if (gd === g.saved) dead.push(g.kill); }   // 同守同救（奶穿）也会死
  if (g.poisoned && !dead.includes(g.poisoned)) dead.push(g.poisoned);
  g.guardLast = g.guardPick; dead.forEach(id => kill(S, id, id === g.poisoned && id !== g.kill ? 'poison' : id === g.poisoned ? 'poison' : 'wolf'));
  g.dead = dead; g.spoke = []; g.ph = 'day'; g.step = 'dawn'; g.actor = null; g.urgeAt = 0; g.un = 0; g.dl = g.until = now + T.dawn * 1000;
  g.log.push(dead.length ? `第 ${g.night} 夜：${dead.map(id => name(S, id)).join('、')}死了` : `第 ${g.night} 夜：平安夜`);
  S.note = dead.length ? `天亮了，昨晚${dead.map(id => name(S, id)).join('、')}死了` : '天亮了，昨晚是平安夜';
  if (over(S)) return;
  g.queue = [];
  dead.forEach(id => { if (g.roles[id] === 'hunter' && g.cause[id] !== 'poison') g.queue.push({ k: 'hunter', id }); });
  if (g.night === 1) dead.forEach(id => g.queue.push({ k: 'last', id }));
  g.queue.push({ k: 'speak' }, { k: 'vote' });
}
function next(S, now) {
  const g = S.g, q = g.queue.shift(); g.actor = null; g.urgeAt = 0; g.un = 0; g.at = now;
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
  const g = S.g; if (g.actor && (g.step === 'speak' || g.step === 'last')) { g.spoke ||= []; if (!g.spoke.includes(g.actor)) g.spoke.push(g.actor); }
  if (g.step === 'speak') { g.cur++; while (g.cur < g.order.length && !alive(S, g.order[g.cur])) g.cur++; if (g.cur < g.order.length) { g.actor = g.order[g.cur]; g.at = now; talkT(S, now); S.note = `轮到${name(S, g.actor)}发言`; return; } }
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
  window.KING?.add(S, [S.seats.filter(x => g.roles[x.id] && (g.roles[x.id] === 'wolf') === (w === 'wolf')).map(x => x.name)]);   // 今晚游戏之王：赢的一方每人 3 分
  S.note = w === 'good' ? '狼人全部出局，好人赢！' : '狼人屠边成功，狼人赢！'; return true;
}
function count(S, now) {
  const g = S.g, { n, top } = PG.tally(g.votes); g.last = { n, out: null }; g.voteLog.push({ day: g.night, v: { ...g.votes } });   // 谁投了谁是公开的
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
  if (g.ph === 'night' && g.step === 'seer' && !g.seen && g.until && now >= g.until - SEEN && !able(S, 'seer')) { g.seen = true; return true; }
  if (g.ph === 'night' && !g.until && g.step && now - (g.at || now) > BOTMAX && holder(S, g.step).every(id => { const x = S.seats.find(y => y.id === id); return x && (x.bot || x.auto); })) { if (g.step === 'wolf') wolfDone(S, true); step(S, now); return true; }   // 全是机器人还没动：别卡住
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
      if (L && alive(S, x.id)) { kill(S, x.id, 'left'); S.note = `${name(S, x.id)}离开了`; if (!over(S)) { if (g.actor === x.id && (g.step === 'speak' || g.step === 'last')) said(S, now); else if (g.actor === x.id) next(S, now); else if (g.step === 'vote' && g.alive.every(id => id in g.votes)) count(S, now); } }
      return true;
    }
    case 'deal': if (!X.me) return; return deal(S, now) || true;
    case 'bot': {
      if (!X.me) return;
      if (Number.isInteger(d.s)) { const o = S.seats[d.s]; if (!o || o.bot || X.here.has(o.id)) return; const b = X.newBot(); S.seats[d.s] = b; rename(S, o.id, b.id); S.note = `${b.name}接手了${o.name}的座位`; return true; }
      if (L) return '这一局开始了'; if (S.seats.length >= MAX) return '座位满了'; S.seats.push(X.newBot()); PG.align(S); return true;
    }
    case 'talk': {   // 机器人发言：文字 + 要点；说完自动下一个
      if (!L || !['speak', 'last'].includes(g.step) || g.actor !== from || !(S.seats[s]?.bot || S.seats[s]?.auto)) return; const text = String(d.text || '').slice(0, 140); if (!text) return;
      g.talk.push({ id: from, text, turn: turnKey(g), n: g.talk.length + 1 }); if (g.talk.length > 60) g.talk.shift(); addClaims(S, from, d.items);
      g.dl = 0; g.until = now + Math.min(40000, Math.max(4500, 2500 + text.length * 320)); return true;   // 留出法官念完「请N号发言」再开口的时间
    }
    case 'claim': if (!L || g.ph !== 'day' || !(g.alive.includes(from) || g.actor === from)) return; addClaims(S, from, d.items); return true;   // 真人发言转写出来的要点：只存给机器人看
    case 'end': if (!X.me) return; Object.assign(S, { phase: 'seat', g: null, note: '这一局取消了' }); return true;
    case 'wcfg': if (!X.me || L) return; if (d.talk != null && [0, 60, 90, 120, 180].includes(d.talk | 0)) S.cfg.talk = d.talk | 0; if (typeof d.dtalk === 'boolean') S.cfg.dtalk = d.dtalk; if (typeof d.dsee === 'boolean') S.cfg.dsee = d.dsee; return true;
    case 'guard': if (!L || g.step !== 'guard' || me !== 'guard' || !up) return; if (to && (!okT(to) || to === g.guardLast)) return '不能连续两晚守同一个人'; g.guardPick = to || null; step(S, now); return true;
    case 'wolf': if (!L || g.step !== 'wolf' || me !== 'wolf' || !up) return; if (to && !okT(to)) return; g.picks[from] = to; if (wolfDone(S, false)) step(S, now); return true;
    case 'witch': {
      if (!L || g.step !== 'witch' || me !== 'witch' || !up) return;
      if (d.save) { if (!g.pot.save || !g.kill) return; if (g.kill === from) return '女巫不能救自己'; g.saved = true; g.pot.save = false; }
      else if (to) { if (!g.pot.poison || !okT(to) || to === from) return; g.poisoned = to; g.pot.poison = false; }
      step(S, now); return true;
    }
    case 'seer': if (!L || g.step !== 'seer' || g.seen || me !== 'seer' || !up || !okT(to) || to === from) return; g.seerLog.push({ id: to, wolf: g.roles[to] === 'wolf' }); g.seen = true; g.until = now + SEEN; g.urgeAt = 0; return true;   // 法官：「他的身份是……这个」，停一会儿让预言家看清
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
const turnKey = g => `${g.night}:${g.step}:${g.cur}:${g.actor}`;
function addClaims(S, from, items) {
  const g = S.g; if (!Array.isArray(items)) return; const ok = id => S.seats.some(x => x.id === id);
  items.slice(0, 8).forEach(x => { if (!x || !['sus', 'trust', 'seer', 'chk'].includes(x.k)) return; if (x.k !== 'seer' && (!ok(x.to) || x.to === from)) return; g.claims.push({ from, to: x.k === 'seer' ? null : x.to, k: x.k, wolf: !!x.wolf, day: g.night }); });
  if (g.claims.length > 200) g.claims.splice(0, g.claims.length - 200);
}
function rename(S, a, b) {
  const g = S.g; if (!g) return; const r = x => x === a ? b : x;
  ['alive', 'order', 'dead'].forEach(k => { g[k] = g[k].map(r); }); ['guardLast', 'guardPick', 'kill', 'poisoned', 'actor'].forEach(k => { g[k] = r(g[k]); });
  if (a in g.roles) { g.roles[b] = g.roles[a]; delete g.roles[a]; } if (a in g.cause) { g.cause[b] = g.cause[a]; delete g.cause[a]; }
  const m = o => { const v = {}; Object.entries(o).forEach(([k, t]) => { v[r(k)] = t && r(t); }); return v; }; g.picks = m(g.picks); g.votes = m(g.votes);
  g.seerLog.forEach(e => { e.id = r(e.id); }); g.queue.forEach(q => { if (q.id) q.id = r(q.id); });
  (g.claims || []).forEach(c => { c.from = r(c.from); c.to = r(c.to); }); (g.talk || []).forEach(c => { c.id = r(c.id); }); (g.voteLog || []).forEach(e => { e.v = m(e.v); });
}
function view(S, you) {
  const g = S.g, me = S.seats[you]?.id, idx = id => S.seats.findIndex(x => x.id === id), now = Date.now();
  const base = { cfg: { talk: S.cfg.talk ?? 0, dtalk: S.cfg.dtalk !== false, dsee: S.cfg.dsee !== false }, board: boardText(S.seats.length), score: Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12) };
  if (!g) return base;
  const role = me ? g.roles[me] : null, up = me && alive(S, me), end = g.ph === 'end', st = g.step;
  const v = { ...base, ph: g.ph, step: st, night: g.night, role, up: !!up, alive: g.alive.map(idx), dead: g.dead.map(idx), out: Object.keys(g.cause).map(idx).filter(i => i >= 0),
    actor: g.actor ? idx(g.actor) : -1, left: g.dl ? Math.max(0, g.dl - now) : 0, voted: st === 'vote' ? Object.keys(g.votes).map(idx) : [], myVote: me && st === 'vote' && me in g.votes ? (g.votes[me] ? idx(g.votes[me]) : -1) : null,
    next: st === 'speak' ? g.order.slice(g.cur + 1).filter(id => alive(S, id)).map(idx) : [], last: g.last && { out: g.last.out ? idx(g.last.out) : -1, n: Object.fromEntries(Object.entries(g.last.n).map(([k, x]) => [idx(k), x])) },
    log: g.log.slice(-4), spoke: (g.ph === 'day' ? g.spoke || [] : []).map(idx), nk: Object.keys(g.cause).filter(id => g.cause[id] === 'wolf' || g.cause[id] === 'poison').map(idx), win: g.win, un: g.un || 0, seen: !!g.seen, at: g.at || 0, turnKey: turnKey(g),
    talk: (() => { const x = g.talk?.[g.talk.length - 1]; return x ? { s: idx(x.id), text: x.text, turn: x.turn, n: x.n } : null; })(), first: g.ph === 'night' && g.si === 0, prev: g.ph === 'night' ? g.steps[g.si - 1] || '' : st === 'dawn' ? g.steps[g.steps.length - 1] || '' : '', cur: g.cur, shot: g.step === 'last' && g.cause[g.actor] === 'shot', round1: g.night === 1 && g.si === 0, peek: !end && !!me && !up && dsOn(S.cfg, S.seats.length), roles: end || (me && !up && dsOn(S.cfg, S.seats.length)) ? Object.fromEntries(S.seats.map((x, i) => [i, g.roles[x.id] || null])) : {} };
  if (role === 'wolf') { v.mates = g.alive.concat(Object.keys(g.cause)).filter(id => g.roles[id] === 'wolf' && id !== me).map(idx); if (st === 'wolf') v.picks = Object.fromEntries(Object.entries(g.picks).map(([k, t]) => [idx(k), t ? idx(t) : -1])); }
  if (role === 'seer') v.checks = g.seerLog.map(e => ({ s: idx(e.id), wolf: e.wolf }));
  if (role === 'witch') { v.pot = { ...g.pot }; if (st === 'witch' && up) v.kill = g.pot.save && g.kill ? idx(g.kill) : -1; }
  if (role === 'guard') v.guardLast = g.guardLast ? idx(g.guardLast) : -1;
  if (S.seats[you]?.bot || S.seats[you]?.auto) { v.claims = (g.claims || []).map(c => ({ from: idx(c.from), to: c.to ? idx(c.to) : -1, k: c.k, wolf: c.wolf, day: c.day })); v.voteLog = (g.voteLog || []).map(e => ({ day: e.day, v: Object.fromEntries(Object.entries(e.v).map(([k, x]) => [idx(k), x ? idx(x) : -1])) })); }   // 发言要点只给机器人（和托管）用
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
    else if (st === 'hunter') box.append(h.mk('p', 'pgbig', `${num(h, g.actor)}是猎人`), sub('正在选择要不要开枪', true));
    else if (st === 'last') box.append(h.mk('p', 'pgbig', `${num(h, g.actor)}的遗言`), sub(g.actor === V.you ? '说完点「说完了」' : '', true));
    else if (st === 'speak') box.append(h.mk('p', 'pgbig', g.actor === V.you ? '轮到你发言了' : `${num(h, g.actor)} 正在发言`), sub(g.next.length ? `接下来：${g.next.slice(0, 3).map(s => num(h, s)).join('、')}${g.next.length > 3 ? '…' : ''}` : '最后一个发言', true));
    else if (st === 'vote') box.append(h.mk('p', 'pgbig', '投票放逐'), sub(`已投 ${g.voted.length} / ${g.alive.length}${g.up ? ' · 点头像投票' : ''}`, true));
    else if (st === 'dusk') box.append(h.mk('p', 'pgbig', '天快黑了'), h.mk('p', 'pgsub', g.last?.out >= 0 ? `${num(h, g.last.out)}被放逐` : '今天没有人被放逐'));
  }
  return box;
}
/* 小图标：深棕线、少量色块，和桌面手绘风一致 */
const ICON = {
  eye: '<path d="M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3.4" fill="#E8662A"/><circle cx="12" cy="12" r="1.2" fill="#3A2415" stroke="none"/><path d="M12 2v1.5M5 4.5l1 1.2M19 4.5l-1 1.2"/>',
  shield: '<path d="M12 3l7 3v5.5c0 4.6-3 8-7 9.5-4-1.5-7-4.9-7-9.5V6z" fill="#B9D58A"/><path d="M12 8.5v7M8.5 12h7"/>',
  wolf: '<path d="M5 3.5l3.6 5h6.8L19 3.5l1 8.5-3 5-5 3-5-3-3-5z" fill="#AEB7C2"/><path d="M9.3 12.3h.01M14.7 12.3h.01" stroke-width="2.6"/><path d="M10.4 15.8l1.6 1.3 1.6-1.3"/>',
  potion: '<path d="M7.3 14h9.4l1.2 2.2A3.6 3.6 0 0 1 14.6 21H9.4A3.6 3.6 0 0 1 6.1 16.2z" fill="#C9A6E0" stroke="none"/><path d="M9.5 3h5M10.5 3v5.2L6 15.5A4 4 0 0 0 9.5 21h5a4 4 0 0 0 3.5-5.5L13.5 8.2V3M7.3 14h9.4"/><circle cx="11" cy="17.3" r=".9" fill="#3A2415" stroke="none"/><circle cx="13.6" cy="16" r=".6" fill="#3A2415" stroke="none"/>',
  aim: '<circle cx="12" cy="12" r="7"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/><circle cx="12" cy="12" r="1.6" fill="#E8662A"/>',
  wheat: '<path d="M12 21.5V7"/><path d="M12 8.5C10 7.5 9 5.6 9 3.5c2 0 3 2 3 5zM12 8.5c2-1 3-2.9 3-5-2 0-3 2-3 5zM12 12.8c-2-1-3.5-2.6-3.5-4.6 2 .2 3.5 2 3.5 4.6zM12 12.8c2-1 3.5-2.6 3.5-4.6-2 .2-3.5 2-3.5 4.6zM12 17c-2-1-3.5-2.6-3.5-4.6 2 .2 3.5 2 3.5 4.6zM12 17c2-1 3.5-2.6 3.5-4.6-2 .2-3.5 2-3.5 4.6z" fill="#F5BE34"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="#F5BE34"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
  chat: '<path d="M4 5.5h16v10H10l-4.5 3.8V15.5H4z" fill="#FFFDF6"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.6"/>',
  ballot: '<path d="M4 11h16v9.5H4z" fill="#FFFDF6"/><path d="M8 11V3.5h8V11"/><path d="M10 7.3l1.5 1.5 3-3" stroke="#E8662A"/>',
  moon: '<path d="M19 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 9.5 10z" fill="#F5BE34"/><path d="M18 4v3M16.5 5.5h3"/>',
  sun: '<circle cx="12" cy="12" r="4.5" fill="#F5BE34"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.2 5.2 7 7M17 17l1.8 1.8M5.2 18.8 7 17M17 7l1.8-1.8"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="#F5BE34"/>',
  ask: '<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5h.01"/>'
};
const RICON = { seer: 'eye', wolf: 'wolf', witch: 'potion', hunter: 'aim', guard: 'shield', vil: 'wheat' };
const svgI = (k, cls = 'wic') => { const e = document.createElement('span'); e.className = cls; e.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#3A2415" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`; return e; };
/* 身份牌：奶油色卡片 + 橙色虚线内框 + 四角小点，中间是身份图标 */
function roleCard(role) {
  const e = document.createElement('span'); e.className = 'wrc' + (role === 'wolf' ? ' w' : '');
  e.innerHTML = `<svg viewBox="0 0 44 60" aria-hidden="true"><rect x="2.5" y="2" width="39" height="56" rx="5" fill="${role === 'wolf' ? '#E9D3C8' : '#F6E4C2'}" stroke="#3A2415" stroke-width="2"/><rect x="6.5" y="6" width="31" height="48" rx="3" fill="none" stroke="#C98F45" stroke-width="1.2" stroke-dasharray="2.6 2"/>${[[9, 8.5], [35, 8.5], [9, 51.5], [35, 51.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#E8662A"/>`).join('')}<g transform="translate(7.6 15.6) scale(1.2)" fill="none" stroke="#3A2415" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[RICON[role]] || ICON.ask}</g></svg>`;
  return e;
}
/* 下方中间的提示条：图标 + 一句话 + 小字，要点的按钮也放在这里 */
function banner(V, h) {
  const g = V.g, st = g.step, w = h.mk('div', 'wban'), bt = [];
  let icon = 'moon', big = '', small = '';
  const B = (t, d, c) => bt.push(h.B(t, () => h.ask(d), c));
  if (!g.ph) { icon = 'star'; big = V.you >= 0 ? '等裁判开始' : '点「坐下」加入'; small = g.board || ''; }
  else if (g.ph === 'end') { icon = 'star'; big = g.win === 'good' ? '好人赢了' : '狼人赢了'; small = '身份都亮在头像上了'; }
  else if (myStep(V)) {
    icon = RICON[st];
    if (st === 'guard') { big = '点一位玩家守护他'; small = '可以守自己，不能连续两晚守同一个人'; B('今晚不守', { t: 'guard', to: '' }, 'ghost'); }
    if (st === 'wolf') { const ps = Object.entries(g.picks || {}).filter(([s]) => +s !== V.you).map(([s, x]) => `${num(h, +s)}选了${x >= 0 ? num(h, x) : '空刀'}`); big = '选一位玩家今晚杀掉'; small = ps.length ? ps.join('，') : '狼队友选得一样就定了'; B('空刀', { t: 'wolf', to: '' }, 'ghost'); }
    if (st === 'witch') { big = g.kill >= 0 ? `今晚 ${num(h, g.kill)} 被杀了` : g.pot.save ? '今晚没人被杀' : '解药已用，看不到今晚谁被杀'; small = g.pot.poison ? '可以用解药，或点一位玩家毒死他' : '毒药已用'; if (g.kill >= 0 && g.kill !== V.you) B(`用解药救 ${num(h, g.kill)}`, { t: 'witch', save: true }, 'primary'); B('不用药', { t: 'witch' }, 'ghost'); }
    if (st === 'seer') { const c = g.seen && g.checks?.[g.checks.length - 1]; if (c) { big = `${num(h, c.s)}是${c.wolf ? '狼人' : '好人'}`; small = c.wolf ? '他是狼！记住结果，等天亮' : '记住结果，等天亮'; } else { big = '点一位玩家查验他的身份'; small = '请点击上方玩家头像进行查验'; } }
  } else if (g.ph === 'night') { icon = 'moon'; big = '天黑了，请闭眼'; small = g.up ? '等其他人行动，轮到你会提醒' : dtOn(g.cfg, V.seats.filter(Boolean).length) ? '你已出局，可以和其他出局的人说话' : '你已出局，可以继续看，请不要说话'; }
  else if (st === 'hunter') { icon = 'aim'; if (g.actor === V.you) { big = '点一位玩家开枪带走他'; small = '也可以不开枪'; B('不开枪', { t: 'shoot', to: '' }, 'ghost'); } else { big = `${num(h, g.actor)}是猎人`; small = '正在选择要不要开枪'; } }
  else if (st === 'speak' || st === 'last') {
    if (g.actor === V.you) { icon = 'mic'; big = st === 'last' ? '请发表遗言' : '轮到你发言了'; small = '说完点「说完了」'; B('说完了', { t: 'said' }, 'primary'); }
    else { icon = 'chat'; big = `${num(h, g.actor)} ${st === 'last' ? '的遗言' : '正在发言'}`; small = g.next.length ? `接下来：${g.next.slice(0, 3).map(s => num(h, s)).join('、')}${g.next.length > 3 ? '…' : ''}` : '最后一个发言'; }
  } else if (st === 'vote') { icon = 'ballot'; if (g.up) { big = g.myVote != null ? (g.myVote >= 0 ? `已投给 ${num(h, g.myVote)}` : '已弃票') : '点一位玩家投票放逐'; small = g.myVote != null ? '投票结束前可以改' : `已投 ${g.voted.length} / ${g.alive.length}`; B('弃票', { t: 'vote', to: '' }, 'ghost'); } else { big = '大家在投票'; small = `已投 ${g.voted.length} / ${g.alive.length}`; } }
  else if (st === 'dawn') { icon = 'sun'; big = '天亮了'; small = g.dead.length ? `昨晚死了：${g.dead.map(s => num(h, s)).join('、')}` : '昨晚是平安夜'; }
  else if (st === 'dusk') { icon = 'moon'; big = '天快黑了'; small = g.last?.out >= 0 ? `${num(h, g.last.out)}被放逐` : '今天没有人被放逐'; }
  if (h.ref && g.ph === 'day') { if (st === 'vote') B('现在计票', { t: 'tally' }, 'ghost'); else if ((st === 'speak' || st === 'last' || st === 'hunter') && g.actor !== V.you) B('跳过', { t: 'skip' }, 'ghost'); }
  const tx = h.mk('div', 'wbt'), sm = h.mk('p', 'wsub', small); const e = cd(V, h); if (e) sm.append(' · ', e);
  tx.append(h.mk('p', 'wbig', big), sm); w.append(svgI(icon), tx); if (bt.length) { const r = h.mk('div', 'wbb'); r.append(...bt); w.append(r); }
  return w;
}
function panel(V, h) {
  const g = V.g, w = h.mk('div', 'wpanel'), card = h.mk('div', 'wcard'), info = h.mk('div', 'winfo');
  if (V.you >= 0) card.append(h.mk('div', 'pgmeslot'), h.mk('span', 'wdiv'));
  const role = g.ph && V.you >= 0 ? g.role : null, hide = h.state.hide;
  if (!g.ph || !role) { card.append(roleCard(null)); info.append(h.mk('span', 'pgl', '你的身份'), h.mk('p', 'wdesc', V.you < 0 ? '你在旁观' : '开始后这里会显示你的身份')); }
  else {
    const b = h.mk('button', 'wrole' + (hide ? ' hid' : '') + (role === 'wolf' ? ' w' : ''), hide ? '点一下看' : RN[role]); b.type = 'button';
    b.title = '点一下遮住 / 显示'; b.onclick = e => { e.stopPropagation(); h.state.hide = !hide; h.redraw(); };
    card.append(roleCard(hide ? null : role)); info.append(h.mk('span', 'pgl', '你的身份'), b);
    if (!hide) {
      const more = [DESC[role]];
      if (g.mates?.length) more.push('狼队友：' + g.mates.map(s => num(h, s)).join('、'));
      if (g.checks?.length) more.push('查验：' + g.checks.map(c => `${num(h, c.s)}${c.wolf ? '是狼人' : '是好人'}`).join('，'));
      if (g.pot) more.push(`解药${g.pot.save ? '还在' : '已用'}，毒药${g.pot.poison ? '还在' : '已用'}`);
      if (role === 'guard' && g.guardLast >= 0) more.push(`昨晚守了${num(h, g.guardLast)}`);
      more.forEach((x, i) => info.append(h.mk('p', i ? 'wdesc wmore' : 'wdesc', x)));
    }
  }
  card.append(info); w.append(card, banner(V, h)); return w;
}
function actions() { return []; }   // 要点的按钮都在提示条里
/* 法官语音并进顶上的「音效」按钮 */
function voiceMenu() {
  if (!PG.packs()) PG.loadPacks();
  const items = [['std', '普通话'], ...(PG.packs() || []).map(p => [p.id, p.name]), ['off', '关']], now = PG.pack();
  return { cur: (items.find(x => x[0] === now) || items[0])[1], now, items, pick: v => PG.pack(v) };
}
const RG = { wolf: '狼', seer: '预', witch: '女', hunter: '猎', guard: '守', vil: '民' };
let markOpen = '';
const mkKey = V => 'kairos-wmark:' + V.gid;
const marks = V => { try { return JSON.parse(localStorage.getItem(mkKey(V)) || '{}'); } catch { return {}; } };
const setMark = (V, id, k, v) => { const m = marks(V), o = { ...(m[id] || {}) }; if (o[k] === v) delete o[k]; else o[k] = v; m[id] = o; try { localStorage.setItem(mkKey(V), JSON.stringify(m)); } catch {} };
function markOf(V, s) {
  const x = V.seats[s]; if (!x || s === V.you || V.you < 0 || V.g.ph === 'end') return {}; const id = x.id, m = marks(V)[id] || {}, r = {};
  const txt = [m.st === 'sus' ? '疑' : m.st === 'trust' ? '信' : '', m.role ? RG[m.role] + '?' : ''].filter(Boolean).join(' ');
  if (txt) r.mark = { text: txt, cls: m.st === 'sus' ? 'sus' : m.st === 'trust' ? 'trust' : '' };
  if (markOpen === id) r.menu = [
    { label: '怀疑', on: m.st === 'sus', fn: () => setMark(V, id, 'st', 'sus') }, { label: '信任', on: m.st === 'trust', fn: () => setMark(V, id, 'st', 'trust') }, { sep: '我猜他是' },
    ...Object.keys(RG).map(k => ({ label: RN[k], on: m.role === k, fn: () => setMark(V, id, 'role', k) })), { label: '好了', fn: () => { markOpen = ''; } }];
  r.open = () => { markOpen = markOpen === id ? '' : id; };
  return r;
}
function seat(V, s) {
  const g = V.g; if (!g.ph) return null; const r = { tag: null, cls: '', click: null, no: s + 1 }, st = g.step, up = g.alive.includes(s);
  if (g.ph === 'end') { r.tag = RN[g.roles[s]] || ''; r.sub = up ? '' : '出局'; if (!up) r.cls = 'pgout'; return r; }
  r.sub = up ? '' : '出局'; if (up) r.cls += ' wok';
  if (!up) r.cls = 'pgout';
  else if ((st === 'speak' || st === 'last' || st === 'hunter') && g.actor === s) { r.sub = st === 'hunter' ? '猎人开枪' : st === 'last' ? '遗言' : '发言中'; r.cls = 'pgnow'; }
  if (g.peek && g.roles[s]) r.tag = RN[g.roles[s]];   // 出局后看得到所有人身份
  else if (up && g.mates?.includes(s)) r.tag = '狼队友';
  else { const c = g.checks?.findLast?.(c => c.s === s) || [...(g.checks || [])].reverse().find(c => c.s === s); if (c) r.tag = c.wolf ? '查验：狼' : '查验：好人'; }
  if (st === 'vote' && g.voted.includes(s) && up) { r.sub = '已投票'; r.cls = r.cls.replace(' wok', ''); }
  if (g.actor === s && st === 'last') { r.sub = '遗言'; r.cls = 'pgnow'; }
  const pick = (t, ok, on) => { if (ok) { r.click = { t }; if (on) r.cls += ' pgpick'; } };
  if (myStep(V) && up) {
    if (st === 'guard') pick('guard', s !== g.guardLast);
    if (st === 'wolf') { pick('wolf', true, g.picks?.[V.you] === s); const n = Object.entries(g.picks || {}).filter(([, x]) => x === s).length; if (n) r.votes = n; }
    if (st === 'witch' && g.pot.poison) pick('witch', s !== V.you);
    if (st === 'seer' && !g.seen) pick('seer', s !== V.you && !g.checks.some(c => c.s === s));
  }
  if (st === 'hunter' && g.actor === V.you && up) pick('shoot', s !== V.you);
  if (st === 'vote' && g.up && up) pick('vote', s !== V.you, g.myVote === s);
  if (st === 'dusk' && g.last?.n[s]) r.votes = g.last.n[s];
  const mk = markOf(V, s); if (mk.mark) r.mark = mk.mark; if (mk.menu) r.menu = mk.menu; if (!r.click && mk.open) r.click = { fn: mk.open, title: '标记（只有你看得到）' };
  return r;
}
const stage = V => V.g?.ph === 'day' && ['speak', 'last'].includes(V.g.step) ? V.g.actor : -1;
/* 通话规则（9 人及以上、裁判没关「出局的人互相说话」时）：白天大家都能说；出局的人之间可以互相说话，活着的人（和旁观的人）听不到出局的人，画面照常；留遗言时大家都听得到。
   天黑每个人只看得到、听得到自己；狼人行动时狼队友之间能互相看到、听到；出局的人天黑也只和出局的人互相看、互相听。
   其他局：出局的人闭麦，画面照常（遗言时可以说）。
   返回 null = 不限制；{ mic: 自己能不能出声, only: 只看/听这些人（[] = 谁都不看不听）, deaf: 听不到这些人（画面照常）, msg: 提示 } */
const hush = V => { const g = V.g; if (!g?.ph || g.ph === 'end') return null; const me = V.you, id = s => V.seats[s]?.id;
  if (!dtOn(g.cfg, V.seats.filter(Boolean).length)) {
    if (g.ph === 'night') { if (me >= 0 && g.up && g.role === 'wolf' && g.step === 'wolf') return { mic: true, only: (g.mates || []).filter(s => g.alive.includes(s)).map(id).filter(Boolean), msg: '狼人行动：只有狼队友看得到、听得到你' }; return { mic: false, only: [], msg: '天黑了：麦克风已静音，也看不到、听不到别人' }; }
    if (me >= 0 && !g.up && !(g.actor === me && g.step === 'last')) return { mic: false, only: null, msg: '你已出局：麦克风已静音，画面照常' };
    return null;
  }
  const dead = V.seats.map((x, s) => x && !x.bot && !g.alive.includes(s) ? s : -1).filter(s => s >= 0 && s !== me), deadIds = dead.map(id).filter(Boolean), out = me >= 0 && !g.up;
  if (g.ph === 'night') { if (out) return { mic: true, only: deadIds, msg: '天黑了：只有出局的人之间看得到、听得到彼此' }; if (me >= 0 && g.up && g.role === 'wolf' && g.step === 'wolf') return { mic: true, only: (g.mates || []).filter(s => g.alive.includes(s)).map(id).filter(Boolean), msg: '狼人行动：只有狼队友看得到、听得到你' }; return { mic: false, only: [], msg: '天黑了：麦克风已静音，也看不到、听不到别人' }; }
  if (out && !(g.actor === me && g.step === 'last')) return { mic: true, only: null, msg: '你已出局：只有出局的人听得到你说话' };
  const mute = deadIds.filter((x, i) => !(g.step === 'last' && dead[i] === g.actor));   // 留遗言的人大家都听得到
  return mute.length ? { mic: true, only: null, deaf: mute } : null; };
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
  '猎人请发动技能，选择要不要开枪。', '砰！猎人开枪了。', '请发表遗言。', '现在开始发言。', '下一位，请发言。', '发言结束，请大家投票。', '投票结果出来了，有人被放逐了。', '平票了，今天没有人出局。', '游戏结束，好人胜利！', '游戏结束，狼人胜利！', '朋友，请快一点，大家都在等你。', '他的身份是……这个。'];
const OPEN = { guard: 3, wolf: 5, witch: 7, seer: 9 }, CLOSE = { guard: 4, wolf: 6, witch: 8, seer: 10 };
function voice(V) {
  const g = V.g; if (!g?.ph) return null; const k = `${V.gid}:${g.ph}:${g.step}:${g.night}:${g.actor}`, nm = s => V.seats[s] ? `${s + 1}号` : '';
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
/* 机器人发言：每台设备冒气泡、用机器人的声音念 */
const speech = V => { const x = V.g?.talk; return x && x.s >= 0 ? { key: V.gid + ':' + x.n, s: x.s, text: x.text } : null; };
/* 真人发言时把自己这段话转成文字（浏览器自带），只有房间里有机器人才开；转出来的只是要点，发给裁判那台给机器人用，不显示 */
const listen = V => { const g = V.g; return !!g?.ph && (g.step === 'speak' || g.step === 'last') && g.actor === V.you && V.you >= 0 && V.seats.some(x => x && x.bot); };
function parse(V, text) {
  const me = V.you, ppl = V.seats.map((x, s) => x && s !== me ? { s, keys: [x.name, x.name.replace(/^机器人/, ''), `${s + 1}号`, `${'一二三四五六七八九十'[s] || ''}号`, s >= 10 ? `十${'一二'[s - 10]}号` : ''].filter(k => k && k.length >= 2) } : null).filter(Boolean);
  const out = [], seen = new Set(), add = (s, k, wolf) => { const key = s + k; if (seen.has(key)) return; seen.add(key); out.push({ to: V.seats[s].id, k, ...(wolf != null ? { wolf } : {}) }); };
  const claimSeer = /我是预言家|我是真预言家|我才是预言家|我跳预言家/.test(text); if (claimSeer) out.push({ k: 'seer' });
  for (const cl of String(text).split(/[，。！？、,.!?；;\n]+/)) {
    const who = ppl.filter(p => p.keys.some(k => cl.includes(k))); if (!who.length) continue;
    const neg = /不是狼|不像狼|没问题|是好人|是金水|金水|清白|信他|信她|保他|保她|站边/.test(cl), bad = /狼|查杀|怀疑|可疑|有问题|不对劲|心虚|投他|投她|出他|出她|踩|悍跳|骗|假的|装/.test(cl);
    who.forEach(p => { if (claimSeer && /查杀|验.*狼|是狼/.test(cl) && !/不是狼/.test(cl)) add(p.s, 'chk', true); else if (claimSeer && /金水|验.*好人/.test(cl)) add(p.s, 'chk', false); else if (neg && !/不是好人/.test(cl)) add(p.s, 'trust'); else if (bad || /不是好人/.test(cl)) add(p.s, 'sus'); });
  }
  return out;
}
function cfgUI(V, h) {
  const g = V.g, L = V.phase === 'play';
  return [h.mk('p', 'kl2', `${MIN} 到 ${MAX} 人，自动法官。板子按人数配：${g.board}。`),
    h.row('发言时间', h.sel([[60, '60 秒'], [90, '90 秒'], [120, '2 分钟'], [180, '3 分钟'], [0, '不限时']], g.cfg.talk, v => h.ask({ t: 'wcfg', talk: +v }), L)), h.mk('p', 'kl2', '夜里和猎人开枪不限时，想太久法官会催一句。'),
    h.mk('p', 'kl2', `${DT} 人及以上的局，出局的人：`),
    h.row('', h.check(g.cfg.dtalk !== false, '可以互相说话（活着的人听不到）', v => h.ask({ t: 'wcfg', dtalk: v }), L)),
    h.row('', h.check(g.cfg.dsee !== false, '看得到所有人的身份', v => h.ask({ t: 'wcfg', dsee: v }), L)), h.mk('p', 'kl2', `不到 ${DT} 人时出局就闭麦，也看不到别人的身份。`)];
}
const RULES = [
  { h: '怎么玩', p: ['大家分成好人和狼人两边。狼人知道彼此，好人不知道谁是狼。法官由网页自动当，会念提示（可以在身份卡下面关掉语音）。', '板子按人数自动配：6–7 人 2 狼，8–10 人 3 狼，11–12 人 4 狼；7 人起有猎人，10 人起有守卫，其余是村民。'] },
  { h: '夜里', p: ['天黑后所有人的麦克风暂时静音。依次是守卫、狼人、女巫、预言家行动，各自在自己的画面上点头像选择。不限时，想太久法官会催。', '守卫：守护一个人不被狼杀，不能连续两晚守同一个人。被守护的人同时被女巫救，反而会死。', '狼人：一起选一个人，选得一样就定了；意见不一样就继续商量。可以空刀。', '女巫：看到今晚谁被杀，可以用解药救（不能救自己），或者用毒药毒一个人；同一晚只能用一瓶。', '预言家：查验一个人是好人还是狼人。'] },
  { h: '白天', p: ['公布昨晚谁死了（不公布身份）。第一晚死的人有遗言。', '按顺序发言，说完点「说完了」（裁判可以在设置里给发言限时，默认不限时）。发言的人在派对模式下画面会变清楚。', '大家投票，票最多的人被放逐，有遗言；平票就没人出局。', '猎人被狼杀死或被放逐时可以开枪带走一个人，被毒死不能开枪。'] },
  { h: '谁赢', p: ['狼人全部出局：好人赢。', '神（预言家、女巫、猎人、守卫）全部出局，或村民全部出局：狼人赢（屠边）。'] },
  { h: '标记和机器人', p: ['点别人的头像可以标记「怀疑 / 信任」和你猜的身份，只有你自己看得到。', '可以加机器人凑人数。机器人只知道自己身份能看到的信息，会撒谎、会悍跳。有机器人时，你发言会被转成文字给机器人参考，不会显示给其他人。'] },
];
return { MIN, MAX, ACTS, title: '狼人杀', bots: true, decide: V => window.WOLFBOT ? WOLFBOT.decide(V) : null, speech, listen, parse, enter, act, rename, view, tick, center, panel, actions, seat, stage, hush, turnMsg, voice, voiceMenu, cfgUI, RULES, boardOf: board, startLabel: '开始', minText: `至少 ${MIN} 人` };
})();
