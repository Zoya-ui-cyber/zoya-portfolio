/* 牌桌：自由出牌 + 掼蛋等。每张牌桌各一份（mkTable），最先上这张桌的人的浏览器当裁判，负责洗牌、发牌、判牌、进贡、升级。
   裁判走了由还在的人重新开桌。第一张牌桌的消息不带桌号（和旧版兼容），其他桌带 tb = 家具编号。
   每个人只收到自己的手牌；桌上的牌、每人剩几张发给所有人。牌型规则在 cards.js */
const TB_VER = (document.currentScript?.src.match(/[?&]v=(\d+)/) || [])[1] || '';   // 发布时加的版本号
const mkTable = (TB, HUB) => (() => {
'use strict';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const B = (t, f, cls) => { const b = mk('button', 'btn' + (cls ? ' ' + cls : ''), t); b.type = 'button'; b.onclick = e => { e.stopPropagation(); f(); }; return b; };
const MAXN = 6, RANKN = ['头游', '二游', '三游', '末游'], LIVE = ['tribute', 'return', 'play', 'bid'];
const FELTS = [['浅绿', '#D7E4CC', '#E5EEDC'], ['浅蓝', '#D3E0EA', '#E2EBF2'], ['米白', '#EADFC6', '#F3EBD8'], ['浅粉', '#EFD9D0', '#F6E6DF'], ['浅灰', '#DFDBD2', '#EAE7E0'], ['浅黄', '#F0DFAE', '#F7EAC6'], ['草绿', '#86B24A', '#94BE58']];
let feltOpen = false, felt = (() => { try { return localStorage.getItem('kairos-felt2') || '浅绿'; } catch { return '浅绿'; } })();
let shown = null, talkF = null; const vids = new Map(), seatEls = new Map();
let api, el = null, S = null, V = null, refId = null, turnWas = false, meSeat = null, vmOpen = false, waitT = 0, order = [], sel = new Set(), gid = null, drag = null, lay = { x0: 0, step: 0, cw: 64 }, seenTurn = '', setOpen = false, choice = null;

const VER = TB_VER, NG = (d, to) => NET.game(TB ? { ...d, tb: TB } : d, to);
const myId = () => NET.meId() || 'local';
const KEYS = () => 'kairos-table-' + (NET.urlRoom() || 'local') + (TB ? '-' + TB : '');
const iAmRef = () => !!refId && refId === myId();
const present = () => new Set([myId(), ...NET.peers.keys()]);
const nameOf = id => id === myId() ? api.name() : NET.peers.get(id)?.name || '朋友';
const faceOf = id => id === myId() ? ME.faceIdx() : NET.peers.get(id)?.face ?? 0;
const rid = () => crypto.randomUUID().slice(0, 8);
const pick = n => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] % n; };
const rankName = (i, n) => n === 4 && i < 4 ? RANKN[i] : `第${i + 1}名`;
const canRef = () => true;   // 谁先上桌谁当裁判（不再等房主）
const R = CARDS.RANKS;
/* 今晚游戏之王：每局按名次给分（第 1 名 3 分、第 2 名 2 分、第 3 名 1 分；分队的游戏赢的一方每人 3 分），机器人也算。
   积分跟着房间走：房间里的人都走了（超过 10 分钟没人）再开桌就清零 */
const KPTS = [3, 2, 1];
window.KING = { add(S, tiers) { const k = S.king || (S.king = { pts: {} }); tiers.forEach((g, i) => (g || []).forEach(nm => { if (nm && KPTS[i]) k.pts[nm] = (k.pts[nm] || 0) + KPTS[i]; })); } };
const isDZ = m => m === 'ddz' || m === 'mdz', DZ = m => m === 'mdz' ? window.MDZ : DDZ;   // 斗地主、明暗斗地主共用一套画面
const isU = () => V?.mode === 'uno', isR = () => V?.mode === 'rummy', isD = () => isDZ(V?.mode), isMD = () => V?.mode === 'mdz';
/* 派对游戏（谁是卧底、狼人杀、飞行棋）：各自一个模块，接口相同；座位跟着人走，和 Uno 一样 */
const GMS = { spy: 'SPY', wolf: 'WOLF', ludo: 'LUDO' }, GM = m => window[GMS[m === undefined ? V?.mode : m]] || null, isP = () => !!GM();
const cardEl = id => { if (isU()) return UNO.face(id); if (isR()) return RUMMY.face(id); const e = CARDS.face(id, V.cfg.lv); if (isMD() && V.ddz?.wild === id) { e.classList.add('mdwild'); e.append(Object.assign(document.createElement('b'), { className: 'lv', textContent: '万' })); } return e; };
let unoCall = false, colPick = false, unoSeen = '', hintI = 0;
/* 快捷语：只能选固定的话，发给房间里每个人，在说话人的座位上冒个气泡 */
const SAYS = ['快点快点，等得花都谢了', '好牌！', '这把稳了', '手滑了，不好意思', '我想想…', '别走，决战到天亮', '厉害厉害', '再来一局！', '哈哈哈哈', '你是机器人吗'];
/* 机器人专用的几句（故意挑衅），排在 SAYS 后面，面板里不显示 */
const BSAYS = ['就这？', '炸！服不服', '接好了～', 'Uno！就剩一张咯', '这把我赢定了', '你确定要出这张？', '我在等你哦'], SAYS2 = ['就这？你行不行啊', '这牌也敢出？', '炸弹留着过年吗？', '投降吧，给你留点面子', '下家，我盯着你呢', '队友，靠你了！', '让你三招都赢不了', '慢慢想，我不急（才怪）'], ALLSAY = [...SAYS, ...BSAYS, ...SAYS2], BS = k => SAYS.length + k, S2 = SAYS.length + BSAYS.length;
let sayOpen = false, lastSay = 0, botSaid = 0, idleT = 0; const says = new Map();
function sayShow(id, k) {
  const t = ALLSAY[k]; if (!t) return; says.set(id, { t, until: Date.now() + 3200 }); sfx('pick');
  if (!V?.seats.some(x => x && x.id === id)) api.toast(`${id === myId() ? '我' : nameOf(id)}：${t}`);
  render(); setTimeout(() => { const v = says.get(id); if (v && v.until <= Date.now()) { says.delete(id); render(); } }, 3300);
}
/* 扔番茄：点番茄按钮，再点一个人；大家都看到番茄飞过去砸在头像上。机器人被砸了有时会扔回来 */
const TH = window.THROW;   // 番茄、鸡蛋、花的画在 award.js
let aim = false, lastTom = 0, item = 'tom', tomPick = false;
function tomBtn() {
  const b = B('', () => { if (aim) aim = false; else tomPick = !tomPick; sayOpen = setOpen = feltOpen = false; render(); }, 'ktom' + (aim || tomPick ? ' on' : '')); b.innerHTML = TH[item].svg; b.title = '扔东西、献花'; b.setAttribute('aria-label', '扔东西、献花'); b.setAttribute('aria-expanded', tomPick); if (!tomPick) return b;
  const w = mk('span', 'ktomw'), p = mk('div', 'kpick'); Object.entries(TH).forEach(([k, x]) => { const q = B('', () => { item = k; tomPick = false; aim = true; render(); api.toast(k === 'flo' ? '点一个人，把花送过去' : '点一个人，扔过去'); }, 'kpi'); q.innerHTML = x.svg; q.append(mk('span', '', x.name)); p.append(q); }); w.append(b, p); return w;
}
function throwTom(to) { aim = false; if (Date.now() - lastTom < 1200) { render(); return api.toast('手酸了，歇一下'); } lastTom = Date.now(); NG({ t: 'tom', to, k: item }); tomFly(myId(), to, item); render(); }
function tomFly(from, to, k) {
  if (!TH[k]) k = 'tom';
  if (k !== 'flo' && iAmRef() && isBot(to) && !isBot(from) && Math.random() < .5) setTimeout(() => { if (!iAmRef() || !V?.seats.some(x => x && x.id === to)) return; NG({ t: 'tom', to: from, b: to }); tomFly(to, from); if (Math.random() < .5) botSay(to, [0, 1, 4].map(BS)); }, 900 + pick(900));   // 机器人有一半机会扔回来
  if (!shown || !el || !ui.fx) return; const dst = seatEls.get(to)?.querySelector('.av'); if (!dst || !el.contains(dst)) return;
  const src = seatEls.get(from)?.querySelector('.av'), b = rel(dst), a = src && el.contains(src) ? rel(src) : { x: el.offsetWidth / 2 - 20, y: el.offsetHeight - 60, w: 40, h: 40 };
  const x0 = a.x + a.w / 2 - 18, y0 = a.y + a.h / 2 - 18, x1 = b.x + b.w / 2 - 18, y1 = b.y + b.h / 2 - 18, up = Math.min(140, Math.hypot(x1 - x0, y1 - y0) * .35);
  const splat = () => { sfx(k === 'flo' ? 'pick' : 'splat'); const p = mk('div', 'ksplat ' + k); p.innerHTML = TH[k].splat; p.style.left = b.x + b.w / 2 - 40 + 'px'; p.style.top = b.y + b.h / 2 - 40 + 'px'; ui.fx.append(p); setTimeout(() => p.classList.add('go'), 2400); setTimeout(() => p.remove(), 3000); };
  if (calm()) return splat();
  const t = mk('div', 'ktomf'); t.innerHTML = TH[k].svg; t.style.left = x0 + 'px'; t.style.top = y0 + 'px'; ui.fx.append(t); sfx('whoosh');
  const mx = (x1 - x0) / 2, my = (y1 - y0) / 2 - up;
  t.animate([{ transform: 'translate(0,0) rotate(0) scale(.8)' }, { transform: `translate(${mx}px,${my}px) rotate(${k === 'flo' ? 10 : 300}deg) scale(1.15)`, offset: .5 }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) rotate(${k === 'flo' ? 0 : 620}deg) scale(1)` }], { duration: 620, easing: 'cubic-bezier(.3,.1,.7,1)' }).onfinish = () => { t.remove(); splat(); };
}
function say(k) { if (Date.now() - lastSay < 1500) return api.toast('说慢一点'); lastSay = Date.now(); sayOpen = false; NG({ t: 'say', k }); sayShow(myId(), k); }
function drawSay() {
  ui.sp.hidden = !sayOpen; if (!sayOpen) return;
  const g = mk('div', 'ksays'); SAYS.forEach((t, k) => g.append(B(t, () => say(k), 'ghost'))); SAYS2.forEach((t, k) => g.append(B(t, () => say(S2 + k), 'ghost hot')));
  ui.sp.replaceChildren(mk('p', 'kl2', '点一句发给大家'), g);
}

/* ================= 裁判 ================= */
const newMatch = () => ({ lv: [0, 0], fails: [0, 0], cur: 0, last: null, win: -1 });
function fresh() {
  const c = { decks: 2, jokers: true, n: 4, lv: '2' };
  return { gid: rid(), mode: 'guandan', cfg: c, seats: Array(4).fill(null), hands: Array.from({ length: 4 }, () => []), rest: [], phase: 'seat', turn: -1, top: null, plays: Array(4).fill(null), done: [], note: '', trib: null, match: newMatch(), hist: [] };
}
function valid(s) {
  return s && s.cfg && Array.isArray(s.seats) && s.seats.length === s.cfg.n && Array.isArray(s.hands) && s.hands.length === s.cfg.n && s.match && Array.isArray(s.hist)
    && ['seat', 'tribute', 'return', 'play', 'bid', 'over', 'match'].includes(s.phase) && Array.isArray(s.plays) && Array.isArray(s.done);
}
let refSince = 0;
function becomeRef() {
  refId = myId(); refSince = Date.now(); let s = null; try { s = JSON.parse(localStorage.getItem(KEYS())); } catch {}
  S = valid(s) ? s : fresh(); if (!S.king || (present().size <= 1 && Date.now() - (S.king.seen || 0) > 6e5)) S.king = { pts: {} }; S.seats.forEach(x => { if (x?.bot && /^机器人./.test(x.name) && !S.seats.some(y => y && y.name === x.name.slice(3))) x.name = x.name.slice(3); }); push();
}
/* 断线重进会换新编号：座位上的人不在了、又来了同名的人，就把座位还给他 */
function rebind() {
  const here = present(), seated = new Set(S.seats.filter(Boolean).map(x => x.id));
  S.seats.forEach(x => {
    if (!x || x.bot) return;
    if (here.has(x.id)) { x.name = nameOf(x.id); x.face = faceOf(x.id); return; }
    const id = [...here].find(k => !seated.has(k) && nameOf(k) === x.name); if (id) { seated.delete(x.id); if (S.u) UNO.rename(S, x.id, id); if (S.g) GM(S.mode)?.rename?.(S, x.id, id); x.id = id; seated.add(id); }
  });
}
const seatOf = id => S.seats.findIndex(x => x && x.id === id);
function need(s) {   // 这个座位现在要做什么（进贡、还贡）
  const t = S.trib; if (!t || s < 0) return null;
  if (S.phase === 'tribute') { const e = t.give.find(e => e.from === s && e.card < 0); if (e) return { t: 'trib', ok: CARDS.tributeOk(S.hands[s], S.cfg.lv), to: t.recv.length > 1 ? -1 : t.recv[0] }; }
  if (S.phase === 'return') { const e = t.back.find(e => e.from === s && e.card < 0); if (e) return { t: 'ret', ok: CARDS.returnOk(S.hands[s], S.cfg.lv), to: e.to }; }
  return null;
}
function viewFor(id) {
  const here = present(), you = seatOf(id), last = S.hist[S.hist.length - 1];
  return { ver: VER, gid: S.gid, ref: myId(), refName: api.name(), own: !!NET.isOwner(), since: refSince, mode: S.mode, cfg: S.cfg, phase: S.phase, turn: S.turn, done: S.done, rest: S.rest.length, note: S.note,
    top: S.top && { seat: S.top.seat, name: S.top.combo?.name || '' }, match: S.match,
    trib: S.trib && { give: S.trib.give, back: S.trib.back, recv: S.trib.recv },
    seats: S.seats.map((x, i) => x && { id: x.id, name: x.name, face: x.face, n: S.hands[i].length, on: !!x.bot || here.has(x.id), bot: !!x.bot, auto: !!x.auto }), plays: S.plays, you, hand: you >= 0 ? S.hands[you] : [],
    uno: S.mode === 'uno' ? UNO.view(S, you) : null, rummy: S.mode === 'rummy' ? RUMMY.view(S, you) : null, ddz: isDZ(S.mode) ? DZ(S.mode).view(S, you) : null, g: GM(S.mode) ? GM(S.mode).view(S, you) : null, left: ['over', 'match'].includes(S.phase) ? S.seats.map((x, i) => x && S.hands[i]?.length ? { s: i, c: S.hands[i].slice() } : null).filter(Boolean) : null, king: Object.entries(S.king?.pts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3), need: need(you), undo: !!last && (id === myId() || last.who === id), topCombo: S.top?.combo || null };
}
function push() {
  if (!iAmRef()) return; rebind(); pushN++; (S.king || (S.king = { pts: {} })).seen = Date.now();
  try { localStorage.setItem(KEYS(), JSON.stringify(S)); } catch {}
  NET.peers.forEach((p, id) => NG({ t: 'view', v: viewFor(id) }, id));
  apply(viewFor(myId()));
  botPlan();
}
const active = s => !!S.seats[s] && S.hands[s].length > 0;
const leadSeat = () => S.top ? S.top.seat : -1;
function advance(s) {
  const n = S.cfg.n;
  for (let k = 1; k <= n; k++) { const q = (s + k) % n; if (q === leadSeat()) return trick(q); if (active(q)) { S.turn = q; return; } }
}
/* 其他人都不出：最后出牌的人重新出；他已经出完了就由对家接风（四人时），否则下一位 */
function trick(l) {
  S.plays = S.plays.map(() => null); S.top = null; const n = S.cfg.n;
  if (active(l)) { S.turn = l; return; }
  if (n === 4 && active((l + 2) % 4)) { S.turn = (l + 2) % 4; if (S.mode === 'guandan') S.note = `没人要，${S.seats[S.turn].name}接风先出`; return; }
  for (let k = 1; k <= n; k++) if (active((l + k) % n)) { S.turn = (l + k) % n; return; }
}
const team = s => s % 2, teamName = t => [t, t + 2].map(s => S.seats[s]?.name).filter(Boolean).join('和');
/* 一局结束：头游那队升级（对家二游 +3、三游 +2、末游 +1）。打 A 要头游且对家不是末游才算过，三次不过回到 2 */
function endRound() {
  const order = [...S.done, ...[0, 1, 2, 3].filter(s => !S.done.includes(s))], w = team(order[0]), p = order.indexOf((order[0] + 2) % 4), up = [0, 3, 2, 1][p];
  const M = S.match, cur = M.cur, atA = M.lv[cur] === 12; let msg = '';
  S.done = order; S.turn = -1; S.top = null; M.last = order;
  if (atA && cur === w && p <= 2) { window.KING.add(S, [[w, w + 2].map(s => S.seats[s]?.name)]); M.win = w; S.phase = 'match'; S.note = `${teamName(w)}过 A，赢下这一场！`; return; }
  if (atA) { M.fails[cur]++; if (M.fails[cur] >= 3) { M.lv[cur] = 0; M.fails[cur] = 0; msg = `${teamName(cur)}打 A 三次没过，回到 2。`; } else msg = `${teamName(cur)}打 A 第 ${M.fails[cur]} 次没过。`; }
  if (!(atA && cur === w)) { const b = M.lv[w]; M.lv[w] = Math.min(12, b + up); msg += M.lv[w] > b ? `${teamName(w)}升 ${M.lv[w] - b} 级。` : ''; }
  window.KING.add(S, [[w, w + 2].map(s => S.seats[s]?.name)]);   // 今晚游戏之王：头游那队每人 3 分
  M.cur = w; S.phase = 'over'; S.note = msg + `下一局打 ${R[M.lv[w]]}`;
}
function finishFree() { S.seats.forEach((x, i) => { if (x && !S.done.includes(i)) S.done.push(i); }); window.KING.add(S, S.done.map(s => [S.seats[s]?.name])); S.phase = 'over'; S.turn = -1; S.top = null; S.note = ''; }
function deal() {
  if (isDZ(S.mode)) return DZ(S.mode).deal(S, { pick, rid });
  if (S.mode === 'rummy') return RUMMY.deal(S, pick);
  const seated = S.seats.map((x, i) => x ? i : -1).filter(i => i >= 0), G = S.mode === 'guandan';
  if (G && seated.length < 4) return '掼蛋要四个人都坐下，空位可以加机器人'; if (seated.length < 2) return '至少要两个人入座';
  if (G) { if (S.phase === 'match') S.match = newMatch(); S.cfg = { decks: 2, jokers: true, n: 4, lv: R[S.match.lv[S.match.cur]] }; }
  const cards = CARDS.shuffle(CARDS.deck(S.cfg.decks, S.cfg.jokers)), per = Math.floor(cards.length / seated.length);
  S.hands = S.seats.map(() => []); seated.forEach((s, k) => { S.hands[s] = cards.slice(k * per, (k + 1) * per); });
  Object.assign(S, { rest: cards.slice(per * seated.length), gid: rid(), phase: 'play', plays: S.seats.map(() => null), done: [], top: null, trib: null, note: '', hist: [] });
  S.turn = seated[pick(seated.length)];
  const o = S.match.last; if (!G || !o) return;
  const dbl = team(o[0]) === team(o[1]), givers = dbl ? [o[2], o[3]] : [o[3]], recv = dbl ? [o[0], o[1]] : [o[0]];
  if (givers.reduce((a, g) => a + CARDS.bigJokers(S.hands[g]), 0) >= 2) { S.turn = o[0]; S.note = `抗贡：${givers.map(g => S.seats[g].name).join('和')}有两张大王，不用进贡，${S.seats[o[0]].name}先出`; return; }
  S.trib = { dbl, o, givers, recv, give: givers.map(g => ({ from: g, to: -1, card: -1 })), back: [], lead: -1 };
  S.phase = 'tribute'; S.turn = -1; S.note = dbl ? '双下，两人各进贡一张' : '';
}
const move = (from, to, c) => { S.hands[from] = S.hands[from].filter(x => x !== c); S.hands[to].push(c); };
function snap(who) { const { hist, ...rest } = S; hist.push({ who, s: JSON.stringify(rest) }); if (hist.length > 300) hist.shift(); }
/* ================= 机器人 ================= */
const BOTN = ['小桌', '阿牌', '豆豆', '团子', '米粒', '花卷', '汤圆', '青团', '麻薯', '糖糕', '桂花', '年糕'];
const isBot = id => typeof id === 'string' && id.startsWith('bot-');
let botAnim = false, botT = 0, botGid = '', botWait = 0, botBad = false, pushN = 0;
function newBot() {
  const used = new Set(S.seats.filter(Boolean).map(x => x.name)), nm = BOTN.find(x => !used.has(x) && !used.has('机器人' + x)) || '牌友' + S.seats.length;
  return { id: 'bot-' + rid(), name: nm, face: pick(6), bot: 1 };
}
/* 轮到机器人（或要它进贡、还贡）就等一会儿替它出；新一局先等发牌动画放完 */
/* 机器人说话：裁判替它发；最多 6 秒一句 */
function botSay(id, list, p = 1) {
  if (!id || Date.now() - botSaid < 6000 || Math.random() > p) return; botSaid = Date.now();
  const k = list[pick(list.length)]; NG({ t: 'say', k, b: id }); sayShow(id, k);
}
function botReact(s, d, x) {
  const id = x.id, h = S.hands[s] || [];
  if (GM(S.mode)) { if (d.t === 'move' && S.g?.last?.cap?.length) botSay(id, [BS(0), BS(2), 8], .7); else if (S.g?.win === id) botSay(id, [BS(4), 8], .9); return; }
  if (S.mode === 'uno') {
    if (d.t !== 'play') return; const v = UNO.info(d.c).v;
    if (!h.length) return botSay(id, [BS(4), BS(0), 8]);
    if (h.length === 1) return botSay(id, [BS(3)], .8);
    if (v === 'd2' || v === 'w4') return botSay(id, [BS(2), BS(0), 8], .6);
  } else if (S.mode === 'rummy') {
    if (d.t !== 'rdone') return; if (!h.length) return botSay(id, [BS(4), BS(0), 8], .8); if (h.length <= 2) return botSay(id, [BS(4), BS(6)], .4);
  } else {
    if (d.t !== 'play') return;
    if (isDZ(S.mode) && !h.length) return botSay(id, [BS(4), BS(0), 2], .8);
    if (!h.length && S.done[0] === s) return botSay(id, [BS(4), BS(0), 2], .8);
    if (S.top && S.top.seat === s && S.top.combo?.bomb) return botSay(id, [BS(1), BS(0), 8], .6);
  }
  botSay(id, [BS(0), BS(5), 2, 8, 1], .07);
}
/* 真人想太久：随便一个机器人催一下 */
function idleWatch() {
  clearTimeout(idleT); if (!iAmRef() || !S || S.phase !== 'play' || S.turn < 0) return;
  const t = S.seats[S.turn]; if (!t || t.bot || t.auto) return; const key = S.gid + ':' + S.hist.length;
  idleT = setTimeout(() => { if (!iAmRef() || !S || S.gid + ':' + S.hist.length !== key) return; const bots = S.seats.filter(x => x && x.bot); if (bots.length) botSay(bots[pick(bots.length)].id, [0, BS(6)]); }, 15000 + pick(5000));
}
function botPlan() {
  if (botAnim) return;   /* 机器人正在一张张摆牌，摆完再说 */
  clearTimeout(botT); botT = 0; idleWatch(); if (!iAmRef() || !S || !window.BOT) return;
  if (S.gid !== botGid) { botGid = S.gid; botWait = LIVE.includes(S.phase) && !GM(S.mode) ? Date.now() + 4600 : 0; }
  if (GM(S.mode) && !GM(S.mode).decide) return;
  const dec = GM(S.mode) ? GM(S.mode).decide : S.mode === 'uno' ? UNO.decide : S.mode === 'rummy' ? RUMMY.decide : isDZ(S.mode) ? DZ(S.mode).decide : BOT.decide;
  const cand = S.seats.map((x, i) => x && (x.bot || x.auto) ? [i, dec(viewFor(x.id))] : null).filter(c => c && c[1]); if (!cand.length) return;
  const go = cand.find(c => !c[1].wait); if (!go) { botT = setTimeout(botPlan, Math.max(300, Math.min(...cand.map(c => c[1].wait)))); return; }
  const s = go[0];
  const t = Math.max(700 + pick(900) + (S.mode === 'rummy' ? 900 : 0) + (dec(viewFor(S.seats[s].id))?.t === 'catch' ? 1800 : 0), botWait - Date.now());
  botT = setTimeout(() => {
    botT = 0; const x = S && S.seats[s]; if (!iAmRef() || !x || !(x.bot || x.auto)) return;
    const d = dec(viewFor(x.id)); if (!d || d.wait) return botPlan();
    if (S.mode === 'rummy' && d.t === 'rdone') return botSlow(s, x, d);
    botDo(s, x, d);
  }, t);
}
function botDo(s, x, d) {
  botBad = false; const g = pushN; act(d, x.id); if (pushN !== g && !botBad && x.bot) botReact(s, d, x);   /* 托管的真人不替他说挑衅话 */
  if (botBad || pushN === g) {   // 万一出错：能不出就不出，否则出最小的一张
    botBad = false; if (S.mode === 'uno') act(S.u?.drawn != null ? { t: 'pass' } : { t: 'draw' }, x.id); else if (S.mode === 'rummy') act({ t: 'rdraw' }, x.id); else if (S.mode === 'ddz' && S.phase === 'bid') act({ t: 'bid', yes: false }, x.id); else act(S.top && S.top.seat !== s ? { t: 'pass' } : { t: 'play', c: [CARDS.sortPower(S.hands[s], S.cfg.lv)[0]] }, x.id);
    if (pushN === g) setTimeout(botPlan, 2500);
  }
}
/* 以色列麻将：机器人一张张把牌摆上桌，大家都看得到过程 */
function botSlow(s, x, d) {
  const fr = RUMMY.steps(S.r.table, d.table), gid = S.gid, gap = Math.min(700, Math.max(320, 5200 / (fr.length || 1))); let i = 0;
  const alive = () => iAmRef() && S && S.gid === gid && S.mode === 'rummy' && S.phase === 'play' && S.turn === s && S.seats[s] === x && (x.bot || x.auto);
  botAnim = true;
  const tick = () => {
    botT = 0; if (!alive()) { botAnim = false; return botPlan(); }
    if (i < fr.length) { act({ t: 'rwork', table: fr[i++] }, x.id); botT = setTimeout(tick, i === 1 ? gap + 300 : gap); return; }
    botAnim = false; botDo(s, x, d);
  };
  tick();
}
function act(d, from) {
  const me = from === myId(), seat = seatOf(from), n = S.cfg.n, G = S.mode === 'guandan', live = LIVE.includes(S.phase);
  const no = m => { if (!m) return; if (isBot(from)) botBad = true; else if (me) api.toast(m); else NG({ t: 'err', m }, from); };
  if (S.mode === 'uno' && UNO.ACTS.includes(d.t)) { const r = UNO.act(S, d, { from, me, here: present(), name: nameOf, face: faceOf, snap, newBot }); if (r === true) push(); else if (typeof r === 'string') no(r); return; }
  { const P = GM(S.mode); if (P && P.ACTS.includes(d.t)) { const r = P.act(S, d, { from, me, here: present(), name: nameOf, face: faceOf, snap, newBot }); if (r === true) push(); else if (typeof r === 'string') no(r); return; }
    if (P && !P.bots && ['bot', 'auto'].includes(d.t)) return; if (P && ['trib', 'ret', 'play', 'pass', 'undo'].includes(d.t)) return; }
  if (isDZ(S.mode) && DZ(S.mode).ACTS.includes(d.t)) { const r = DZ(S.mode).act(S, d, { from, snap, pick, rid }); if (r === true) push(); else if (typeof r === 'string') no(r); return; }
  if (S.mode === 'rummy' && RUMMY.ACTS.includes(d.t)) { const r = RUMMY.act(S, d, { from, snap }); if (r === true) push(); else if (typeof r === 'string') no(r); return; }
  switch (d.t) {
    case 'sit': { const s = d.s | 0; if (s < 0 || s >= n) return; const o = S.seats[s];
      if (o && seat < 0 && (o.bot || !present().has(o.id))) { S.seats[s] = { id: from, name: nameOf(from), face: faceOf(from) }; S.note = `${nameOf(from)}接手了${o.name}的座位`; break; }   // 旁观的人接手离线的座位（连同手牌）
      if (o || live) return; if (seat >= 0) S.seats[seat] = null; S.seats[s] = { id: from, name: nameOf(from), face: faceOf(from) }; break; }
    case 'give': { const to = String(d.to || ''), a = NET.peers.get(from)?.dev;   // 同一账号换设备：座位连手牌交给新设备
      if (seat < 0 || !a || NET.peers.get(to)?.dev !== a || seatOf(to) >= 0) return; remap(from, to); break; }
    case 'stand': if (seat < 0 || live) return; S.seats[seat] = null; break;
    case 'award': { if (live) return no('这一局打完再颁奖'); const l = kingList(); if (!l.length) return no('还没有积分，先玩一局'); NG({ t: 'aw', a: 'start', list: l }); AWARD.start(l, awCx(true)); return; }
    case 'kingclear': if (!me || live) return; S.king = { pts: {}, seen: Date.now() }; S.note = '今晚游戏之王的积分清零了'; break;
    case 'bot': {   // 裁判在空位加机器人；离线的人的座位也能换成机器人（连同手牌）
      if (!me) return; const ss = d.s === 'all' ? S.seats.map((x, i) => x ? -1 : i).filter(i => i >= 0) : [d.s | 0];
      for (const q of ss) { if (q < 0 || q >= n) continue; const o = S.seats[q]; if (o ? (o.bot || present().has(o.id)) : live) continue;
        S.seats[q] = newBot(); if (o) S.note = `${S.seats[q].name}接手了${o.name}的座位`; }
      break;
    }
    case 'auto': { const q = seatOf(from); if (q < 0 || !S.seats[q] || S.seats[q].bot) return; S.seats[q].auto = !!d.on; S.note = `${S.seats[q].name}${d.on ? '开了机器人托管' : '取消了托管'}`; break; }   // 机器人托管：自己的座位让机器人代打
    case 'kick': if (!me || live) return; if (S.seats[d.s | 0]) S.seats[d.s | 0] = null; break;
    case 'cfg': {
      if (!me) return; const c = { ...S.cfg };
      if (d.mode && !live && d.mode !== S.mode) {
        const was = S.mode; S.mode = ['free', 'uno', 'rummy', 'ddz', 'mdz', ...Object.keys(GMS).filter(k => GM(k))].includes(d.mode) ? d.mode : 'guandan'; S.r = null;
        if (S.mode === 'uno') { UNO.enter(S); S.note = '随时坐下，2 到 10 人都能玩'; break; }
        if (GM(S.mode)) { GM(S.mode).enter(S); break; }
        if (was === 'uno' || isDZ(was) || GMS[was]) { Object.assign(c, { decks: 2, jokers: true, n: Math.max(2, Math.min(MAXN, S.seats.length || 4)), lv: '2' }); S.u = null; S.g = null; S.turn = -1; }
        if (S.mode === 'guandan') Object.assign(c, { decks: 2, jokers: true, n: 4, lv: R[S.match.lv[S.match.cur]] }); S.dz = null; S.md = null; if (S.mode === 'ddz') Object.assign(c, { decks: 1, jokers: true, n: 3, lv: '' }); if (S.mode === 'mdz') Object.assign(c, { decks: 2, jokers: true, n: 5, lv: '' }); if (S.mode === 'rummy') Object.assign(c, { decks: 1, jokers: true, n: 4, lv: '2', open30: S.cfg.open30 !== false, hint: S.cfg.hint === true }); S.phase = 'seat'; S.done = []; S.note = ''; }
      if (GM(S.mode)) break;
      if (S.mode === 'uno') { if (!live) { if (typeof d.stack === 'boolean') S.cfg.stack = d.stack; if (typeof d.till === 'boolean') S.cfg.till = d.till; } break; }
      if (S.mode === 'rummy' && !live && typeof d.open30 === 'boolean') c.open30 = d.open30;
      if (S.mode === 'rummy' && typeof d.hint === 'boolean') c.hint = d.hint;   // 提示按钮开不开，打到一半也能改
      if (S.mode === 'free') {
        if (d.lv && CARDS.LEVELS.includes(d.lv)) c.lv = d.lv;
        if (!live) { if (d.decks) c.decks = Math.min(4, Math.max(1, d.decks | 0)); if (typeof d.jokers === 'boolean') c.jokers = d.jokers; if (d.n) c.n = Math.min(MAXN, Math.max(2, d.n | 0)); }
      }
      if (c.n !== S.seats.length) { const r = (a, v) => Array.from({ length: c.n }, (_, i) => i < a.length ? a[i] : v()); S.seats = r(S.seats, () => null); S.hands = r(S.hands, () => []); S.plays = r(S.plays, () => null); }
      S.cfg = c; break;
    }
    case 'deal': if (!me) return; { const m = deal(); if (m) return no(m); } break;
    case 'newmatch': if (!me || live) return; if (S.mode === 'uno' || S.mode === 'rummy' || isDZ(S.mode) || GM(S.mode)) { S.match.score = {}; S.note = '分数清零了'; break; } S.match = newMatch(); S.phase = 'seat'; S.done = []; S.note = '新的一场，从 2 打起'; if (G) S.cfg.lv = '2'; break;
    case 'end': if (!me) return; Object.assign(S, { phase: 'seat', hands: S.seats.map(() => []), rest: [], plays: S.seats.map(() => null), turn: -1, top: null, done: [], trib: null, note: '这一局取消了', hist: [], r: null, dz: null }); break;
    case 'undo': {
      const last = S.hist[S.hist.length - 1]; if (!last || !(me || last.who === from)) return;
      const h = S.hist; h.pop(); S = { ...JSON.parse(last.s), hist: h }; S.note = `${nameOf(from)}撤回了一步`; break;
    }
    case 'trib': case 'ret': {
      const t = S.trib, c = d.c | 0, nd = need(seat); if (!nd || nd.t !== d.t || !nd.ok.includes(c)) return no(d.t === 'trib' ? '要进贡最大的一张（红心级牌除外）' : '还贡要 10 以下的牌');
      snap(from);
      if (d.t === 'trib') {
        t.give.find(e => e.from === seat).card = c; if (t.give.some(e => e.card < 0)) break;
        if (!t.dbl) { t.give[0].to = t.recv[0]; t.lead = t.give[0].from; }
        else {
          const [a, b] = t.give, pa = CARDS.power(a.card, S.cfg.lv), pb = CARDS.power(b.card, S.cfg.lv), o = t.o;
          if (pa !== pb) { const big = pa > pb ? a : b; big.to = o[0]; (big === a ? b : a).to = o[1]; t.lead = big.from; }
          else { const g = t.give.find(e => e.from === (o[0] + 1) % 4) || a; g.to = o[0]; (g === a ? b : a).to = o[1]; t.lead = (o[0] + 1) % 4; }
        }
        t.give.forEach(e => move(e.from, e.to, e.card)); t.back = t.give.map(e => ({ from: e.to, to: e.from, card: -1 })); S.phase = 'return'; S.note = '';
      } else {
        t.back.find(e => e.from === seat).card = c; if (t.back.some(e => e.card < 0)) break;
        t.back.forEach(e => move(e.from, e.to, e.card)); S.phase = 'play'; S.turn = t.lead; S.note = `进贡完成，${S.seats[t.lead].name}先出`;
      }
      break;
    }
    case 'play': {
      if (S.phase !== 'play' || seat < 0 || seat !== S.turn || !Array.isArray(d.c) || !d.c.length) return;
      const h = S.hands[seat], c = [...new Set(d.c.map(x => x | 0))]; if (c.length !== d.c.length || !c.every(x => h.includes(x))) return;
      let combo = null;
      if (G) {
        const top = S.top && S.top.seat !== seat ? S.top.combo : null;
        let l = CARDS.analyze(c, S.cfg.lv).filter(x => CARDS.beats(x, top)); if (d.k != null) l = l.filter(x => String(x.type) === String(d.k));
        if (!l.length) return no(CARDS.analyze(c, S.cfg.lv).length ? '压不过上一手' : '这几张不成牌型');
        combo = l[0];
      } else if (isDZ(S.mode)) {
        const top = S.top && S.top.seat !== seat ? S.top.combo : null, Z = DZ(S.mode), w = Z.wildOf?.(S) ?? null;
        let l = Z.analyze(c, w).filter(x => Z.beats(x, top)); if (d.k != null) l = l.filter(x => String(x.type) === String(d.k));
        if (!l.length) return no(Z.analyze(c, w).length ? '压不过上一手' : '这几张不成牌型');
        combo = l[0];
      }
      snap(from);
      S.hands[seat] = h.filter(x => !c.includes(x)); S.plays[seat] = { c: CARDS.sortPower(c, S.cfg.lv), name: combo?.name || '' }; S.top = { seat, combo }; S.note = '';
      if (isDZ(S.mode)) { if (!DZ(S.mode).played(S, seat, combo)) advance(seat); break; }
      if (!S.hands[seat].length) S.done.push(seat);
      if (G && [0, 1].some(t => S.done.includes(t) && S.done.includes(t + 2))) endRound();
      else if (!G && S.seats.filter((x, i) => active(i)).length <= 1) finishFree();
      else { advance(seat); if (G && !S.hands[seat].length && S.top) { const P = S.seats[(seat + 2) % 4]; S.note = `${S.seats[seat].name}出完了，大家接着压这手${P && active((seat + 2) % 4) ? `；都不要就由${P.name}接风` : ''}`; } }
      break;
    }
    case 'pass': if (S.phase !== 'play' || seat < 0 || seat !== S.turn || leadSeat() < 0 || leadSeat() === seat) return; snap(from); S.plays[seat] = { p: 1 }; if (!(S.top && !active(S.top.seat))) S.note = ''; advance(seat); break;
    default: return;
  }
  push();
}

/* 派对游戏的计时（狼人杀夜里、发言、投票）：裁判这台每秒推一次 */
setInterval(() => { try { if (iAmRef() && S && GM(S.mode)?.tick?.(S, Date.now())) push(); } catch (e) { console.error(e); } }, 1000);
setInterval(() => { if (!el || !shown) return; el.querySelectorAll('.pgcd').forEach(e => { e.textContent = Math.max(0, Math.ceil((+e.dataset.end - Date.now()) / 1000)) + ' 秒'; }); }, 1000);
let voiceKey = null, speechKey = null;
/* ================= 消息 ================= */
const beatsV = (a, b, aid, bid) => (LIVE.includes(a.phase) - LIVE.includes(b.phase)) || ((b.since || 0) - (a.since || 0) > 0 ? 1 : (b.since || 0) - (a.since || 0) < 0 ? -1 : 0) || (aid < bid ? 1 : -1);   // 正在打的优先，再看谁先开的桌
function okView(v) {
  return v && typeof v.gid === 'string' && v.cfg && v.match && Array.isArray(v.seats) && v.seats.length >= (v.mode === 'uno' || GM(v.mode) ? 0 : 2) && v.seats.length <= (v.mode === 'uno' ? UNO.MAX : GM(v.mode)?.MAX || MAXN) && Array.isArray(v.hand) && v.hand.length <= 300 && v.hand.every(x => Number.isInteger(x) && x >= 0 && x < 216) && Array.isArray(v.plays);
}
function got(d, from) {
  if (!d || typeof d.t !== 'string' || !api) return;
  if (d.t === 'say') { if (!Number.isInteger(d.k) || from === myId()) return; if (d.b) { if (from === refId && isBot(d.b)) sayShow(d.b, d.k); } else if (d.k < SAYS.length || (d.k >= S2 && d.k < ALLSAY.length)) sayShow(from, d.k); return; }
  if (d.t === 'tom') { if (from === myId() || typeof d.to !== 'string') return; if (d.b) { if (from === refId && isBot(d.b)) tomFly(d.b, d.to); } else tomFly(from, d.to, d.k); return; }
  if (d.t === 'aw') { if (from === myId()) return; if (d.a === 'x') AWARD.got(d, from); else if (from === refId && d.a === 'end') AWARD.close(); else if (from === refId && d.a === 'start') { const l = AWARD.clean(d.list); if (l.length) AWARD.start(l, awCx(false)); } return; }
  if (d.t === 'view') {
    if (!okView(d.v) || from === myId()) return;
    if (iAmRef()) { if (beatsV(viewFor(myId()), d.v, myId(), from) > 0) { NG({ t: 'view', v: viewFor(from) }, from); return; } S = null; api.toast(`牌桌改由${d.v.refName || '朋友'}当裁判`); }
    else if (refId && refId !== from && present().has(refId) && V && beatsV(V, d.v, refId, from) > 0) return;
    refId = from; clearTimeout(waitT); apply(d.v); return;
  }
  if (d.t === 'err') { if (from === refId && typeof d.m === 'string') api.toast(d.m.slice(0, 60)); return; }
  if (d.t === 'ref') {   // 裁判换人：新裁判收到整桌状态接着当，其他人改认新裁判
    if (typeof d.id !== 'string' || (from !== refId && !(d.id === myId() && NET.sameDev(from)))) return;
    if (d.id === myId()) { if (!valid(d.s)) return; refId = myId(); S = { ...d.s, hist: [] }; api.toast('你现在是裁判'); push(); }
    else { refId = d.id; api.toast(`${nameOf(d.id)}现在是裁判`); render(); }
    return;
  }
  if (d.t === 'ask') { if (iAmRef()) NG({ t: 'view', v: (rebind(), viewFor(from)) }, from); return; }
  if (iAmRef()) act(d, from);
}
const ask = d => iAmRef() ? act(d, myId()) : refId && NG(d, refId);
/* 把裁判交给房间里的另一个人：整桌状态（不带撤回记录）发给他，自己不再保存这一桌 */
/* 同一账号在新设备进房间：这台把座位（是裁判的话连整桌）交过去，然后退出 */
function remap(a, b) { S = JSON.parse(JSON.stringify(S).split(JSON.stringify(a)).join(JSON.stringify(b))); }
function yieldTo(id) {
  if (iAmRef() && S) { remap(myId(), id); handoff(id); return true; }
  if (refId && V && V.you >= 0) NG({ t: 'give', to: id }, refId);
  return false;
}
function handoff(id) {
  if (!iAmRef() || !NET.peers.has(id)) return;
  NG({ t: 'ref', id, s: { ...S, hist: [] } }, id); NG({ t: 'ref', id });
  clearTimeout(botT); botT = 0; botAnim = false; try { localStorage.removeItem(KEYS()); } catch {}
  refId = id; S = null; api.toast(`${nameOf(id)}现在是裁判`); render();
}

/* ================= 自己这边 ================= */
function apply(v) {
  const lv = v.cfg.lv;
  const srt = v.mode === 'uno' ? UNO.sortColor : v.mode === 'rummy' ? RUMMY.sortColor : h => CARDS.sortPower(h, lv);
  if (v.gid !== gid || (V && V.mode !== v.mode)) { gid = v.gid; order = srt(v.hand); sel.clear(); unoCall = colPick = false; }
  else { const h = new Set(v.hand), keep = order.filter(x => h.has(x)), add = srt(v.hand.filter(x => !keep.includes(x))); order = [...keep, ...add]; const got = v.mode === 'rummy' && prevH && prevH.you === v.you ? v.hand.filter(x => !prevH.ids.has(x)) : []; if (got.length && got.length <= 3) { got.forEach(x => newIds.add(x)); clearTimeout(newTm); newTm = setTimeout(() => { newIds.clear(); if (shown && (isR() || isD())) drawHand(); }, 4500); } sel.forEach(x => h.has(x) || (v.mode === 'rummy' && W && W.table.some(t => t.includes(x))) || sel.delete(x)); }
  if (v.you >= 0 && v.phase === 'play' && v.ddz?.lord === v.you && ((v.mode === 'ddz' && V && V.gid === v.gid && V.phase === 'bid') || (v.mode === 'mdz' && (!V || V.gid !== v.gid)))) { order = srt(v.hand); (v.ddz.bottom || []).forEach(x => newIds.add(x)); clearTimeout(newTm); newTm = setTimeout(() => { newIds.clear(); if (shown && isD()) drawHand(); }, 4500); }   /* 当上地主：底牌插进手里，亮一会儿 */
  if (V && V.phase !== v.phase) choice = null;
  if (V && (V.turn !== v.turn || V.phase !== v.phase || V.hand.length !== v.hand.length)) hintI = 0;
  if (V && (V.turn !== v.turn || V.phase !== v.phase)) { colPick = false; if (v.hand.length !== 2) unoCall = false; }
  const was = V; V = v; verWarn(v.ver);
  if (W && (!(v.mode === 'rummy' && v.phase === 'play' && v.you >= 0 && v.turn === v.you && !v.seats[v.you]?.auto) || v.gid !== W.gid || JSON.stringify(v.rummy.table) !== W.base)) { W = null; sel.clear(); }
  prevH = { you: v.you, gid: v.gid, ids: new Set(v.hand) };
  if (v.mode === 'rummy') { syncOrder(); if (was?.rummy && was.gid === v.gid && JSON.stringify(was.rummy.table) !== JSON.stringify(v.rummy.table) && shown === 'full') sfx('play'); }
  const dealt = !GM(v.mode) && was && was.gid !== v.gid && v.phase !== 'seat' && shown === 'full' && !calm();
  if (D && D.gid !== v.gid) stopDeal();
  const gt = GM(v.mode)?.turnMsg?.(v) || '', mine = ((v.phase === 'play' || v.phase === 'bid') && v.you >= 0 && v.turn === v.you) || !!v.need || !!gt, key = v.gid + ':' + v.phase + ':' + v.turn + ':' + v.hand.length + ':' + gt + ':' + (v.g?.round || 0);
  if (!isOpen()) { if (mine && seenTurn !== key) api.toast(gt ? '牌桌：' + gt : v.need ? '牌桌：轮到你进贡/还贡' : v.phase === 'bid' ? '牌桌：轮到你叫地主' : '牌桌：轮到你出牌了'); else if (v.you >= 0 && was?.gid !== v.gid && v.phase !== 'seat') api.toast('牌桌发牌了'); }
  if (mine && !turnWas && was) sfx('turn'); turnWas = mine;
  if (mine) seenTurn = key;
  if (HUB.lead(self, v)) { const P = GM(v.mode), st = P?.stage?.(v); window.CAMS?.stage?.(st >= 0 ? v.seats[st]?.id || null : null); NET.hush?.(P?.hush?.(v) || null);
    const vc = P?.voice?.(v); if (P && !vc && voiceKey === null) voiceKey = '';   // 开局前就在：开局时要念
    const sp = P?.speech?.(v); if (sp && sp.key !== speechKey) { const fresh = speechKey === null || !was; speechKey = sp.key; const who = v.seats[sp.s]; if (!fresh && who) { const bid = who.id, tx = sp.text; PG.botSpeak?.(tx, who.name || String(sp.s), on => { const cur = says.get(bid); if (on) says.set(bid, { t: tx, until: Date.now() + 60000, long: true }); else if (cur && cur.t === tx) says.delete(bid); else return; render(); });   /* 气泡跟着声音：开口才冒，说完就收 */ } } else if (P && !sp && speechKey === null) speechKey = '';
    PG.listen?.(!!P?.listen?.(v), txt => { const items = GM()?.parse?.(V, txt); if (items?.length) ask({ t: 'claim', items }); });
    if (vc && vc.key !== voiceKey) { const fresh = voiceKey === null || !was || was.gid !== v.gid && vc.key.split(':')[1] !== 'night'; voiceKey = vc.key; if (!fresh && vc.text && (shown || v.you >= 0)) PG.say(vc); } }   // 法官语音：每台自己念；刚打开时不念
  if (dealt) dealShow(v); else render(); api.changed?.();
}
/* 和裁判的版本不一样：旧的那边看到一条提示，点一下刷新 */
let verMsg = '';
function verWarn(rv) {
  const m = !VER || !rv || rv === VER ? '' : +rv > +VER ? '牌桌有更新，刷新页面才能和大家一起玩' : '裁判的页面是旧版本，请裁判刷新一下';
  if (m === verMsg) return; verMsg = m; drawVer();
}
function drawVer() {
  if (!el) return; let b = el.querySelector('.kver'); if (!verMsg) { b?.remove(); return; }
  if (!b) { b = mk('div', 'kver'); el.prepend(b); }
  b.replaceChildren(mk('span', '', verMsg), ...(verMsg.startsWith('牌桌有更新') ? [B('刷新', () => location.reload(), 'primary')] : []));
}
function start() {
  if (!NET.inRoom()) return becomeRef();
  NG({ t: 'ask' }); clearTimeout(waitT);
  waitT = setTimeout(() => { if (!refId && canRef()) becomeRef(); else render(); }, 900);
}
/* 牌桌放在家具窗口里：app 把 element() 放进窗口，窗口展开/家具模式/隐藏时调用 show() */
const isOpen = () => shown === 'full';
function element() { build(); return el; }
/* 窗口很大（全屏）时整张牌桌按比例放大，和普通窗口里看到的比例一样；小屏不缩（手机有自己的布局） */
let fitObs = null, reT = 0;
function fit() {
  const p = el?.parentElement; if (!p || !p.clientWidth) return;
  const port = p.clientHeight > p.clientWidth * 1.15, z = Math.round(Math.max(1, Math.min(2, p.clientWidth / (port ? 720 : 1050), p.clientHeight / (port ? 960 : 700))) * 20) / 20;
  if ((+el.style.zoom || 1) !== z) { el.style.zoom = z === 1 ? '' : z; layoutHand(); }
  fitPlays(); fitCenter(); placeSlots(); placeSays();
}
const zoomOf = () => { const r = ui.hand.getBoundingClientRect(); return r.width / (ui.hand.offsetWidth || 1) || 1; };
function show(m) { shown = m || null; HUB.shown(); if (shown !== 'full') stopDeal(); if (!shown) { setOpen = feltOpen = false; return; } if (!refId) start(); if (!fitObs && el.parentElement) { fitObs = new ResizeObserver(() => { fit(); clearTimeout(reT); reT = setTimeout(() => { if (shown && V) render(); }, 160); });   /* 转屏、窗口变大小后座位重新排 */ fitObs.observe(el.parentElement); } fit(); render(); }
function peersChanged() {
  if (!api) return;
  if (refId && !iAmRef() && !NET.peers.has(refId)) { refId = null; V = null; gid = null; render(); if (shown) { api.toast('裁判离开了，正在重新开桌'); setTimeout(() => { if (!refId) start(); }, 1500); } return; }
  if (iAmRef()) push(); else render();
}
function reset() { NET.hush?.(false); window.PG?.listen?.(false); window.PG?.stop?.(); refId = null; S = null; V = null; gid = null; order = []; sel.clear(); clearTimeout(waitT); show(null); }

/* ================= 画面 ================= */
let ui = {}, curLY = null;
function build() {
  if (el) return;
  el = mk('section', 'ktab'); el.setAttribute('aria-label', '牌桌');
  ui.head = mk('div', 'kh'); ui.set = mk('div', 'kset'); ui.felt = mk('div', 'kf'); ui.foot = mk('div', 'kfoot');
  ui.fp = mk('div', 'kset kfp'); ui.fp.hidden = true; paintFelt(); ui.sp = mk('div', 'kset ksp'); ui.sp.hidden = true;
  ui.act = mk('div', 'kact'); ui.hand = mk('div', 'hand'); ui.tools = mk('div', 'ktools'); ui.me = mk('div', 'kme'); ui.main = mk('div', 'kmain');
  ui.dA = mk('div', 'ldock lda'); ui.dB = mk('div', 'ldock ldb'); ui.qs = mk('div', 'kqs'); ui.what = mk('p', 'kwhat2'); ui.main.append(ui.act, ui.qs, ui.hand, ui.tools, ui.what); ui.foot.append(ui.me, ui.main); ui.stage = mk('div', 'kstage'); ui.cap = mk('div', 'pgcap'); ui.cap.setAttribute('aria-live', 'polite'); ui.stage.append(ui.felt, ui.head, ui.set, ui.fp, ui.sp, ui.cap);
  if (window.PG) PG.onCap = s => { ui.cap.textContent = s || ''; ui.cap.classList.toggle('on', !!s); };   // 法官语音的字幕
  ui.park = mk('div', 'kpark'); ui.fx = mk('div', 'kfx'); ui.rules = mk('div', 'krules'); ui.rules.hidden = true; el.append(ui.stage, ui.foot, ui.rules, ui.fx, ui.park);
  el.addEventListener('pointerdown', () => { if (sfxOn) ac(); }, true);
  setInterval(() => { if (shown) vids.forEach((t, id) => feed(t, id)); }, 1500);
  new ResizeObserver(() => layoutHand()).observe(ui.hand);
  handInput(); feltInput();
  addEventListener('keydown', e => { if (shown !== 'full' || document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'Escape' && rulesOpen) { rulesOpen = false; drawRules(); render(); } else if (e.key === 'Escape' && (setOpen || feltOpen || sayOpen)) { setOpen = feltOpen = sayOpen = false; render(); } });
  el.addEventListener('pointerdown', e => { if ((setOpen || feltOpen || sayOpen) && !e.target.closest('.kset,.kgear,.kfbtn,.ksbtn')) { setOpen = feltOpen = sayOpen = false; render(); } if ((aim || tomPick) && !e.target.closest('.seat.aimable,.ktom,.kpick')) { aim = tomPick = false; render(); } });
}
/* 颁奖：积分榜上的名字对回座位和在场的人；在场没得分的人也排在后面 */
const awCx = host => ({ host, me: myId, cam: id => api.cam?.(id === myId() ? 'me' : id) || null, send: d => NG({ t: 'aw', ...d }), sfx, toast: api.toast });
function kingList() {
  const who = [...S.seats.filter(Boolean).map(x => ({ id: x.id, n: x.name, f: x.face })), ...[...present()].filter(id => !isBot(id) && seatOf(id) < 0).map(id => ({ id, n: nameOf(id), f: faceOf(id) }))], used = new Set();
  const l = Object.entries(S.king?.pts || {}).sort((a, b) => b[1] - a[1]).map(([n, p]) => { const w = who.find(x => x.n === n && !used.has(x.id)); if (w) used.add(w.id); return { id: w?.id || null, n, f: w?.f ?? 0, p }; });
  return l.length ? [...l, ...who.filter(x => !used.has(x.id) && !isBot(x.id)).map(x => ({ ...x, p: 0 }))].slice(0, 16) : [];
}
const chip = (t, cls) => mk('span', 'kchip' + (cls ? ' ' + cls : ''), t);
const CROWN = '<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M2.5 13.5 1.6 3.8l5.6 4.4L12 1.6l4.8 6.6 5.6-4.4-.9 9.7z" fill="#F5BE34" stroke="#3A2415" stroke-width="1.6" stroke-linejoin="round"/></svg>';
/* 顶栏的小榜：今晚游戏之王前三名，每局结束实时更新 */
function kingChip() {
  const c = mk('span', 'kchip kking'); c.title = '今晚游戏之王：每局第 1 名 3 分、第 2 名 2 分、第 3 名 1 分，分队的游戏赢的一方每人 3 分';
  const h = mk('span', 'kkh'); h.innerHTML = CROWN; h.append('今晚游戏之王'); c.append(h);
  V.king.forEach(([k, p], i) => { const e = mk('span', 'kke'); e.append(mk('b', 'kkn', String(i + 1)), mk('span', 'kknm', V.you >= 0 && k === V.seats[V.you]?.name ? '我' : k), mk('i', '', String(p))); c.append(e); });
  if (!LIVE.includes(V.phase)) c.append(B('颁奖', () => ask({ t: 'award' }), 'kaw'));
  return c;
}
function render() {
  if (vmOpen && !render.vmBound) { render.vmBound = true; document.addEventListener('click', e => { if (vmOpen && !e.target.closest?.('.kvmw')) { vmOpen = false; setTimeout(render); } }, true); }
  if (!shown || !el) return;
  drawVer();
  const Hd = [];
  if (!V) {
    ui.head.replaceChildren(); ui.set.hidden = ui.fp.hidden = true; ui.me.replaceChildren();
    ui.felt.replaceChildren(mk('p', 'kcenter', refId === null && !canRef() ? '等房主开桌…' : '正在开桌…')); ui.act.replaceChildren(); ui.hand.replaceChildren(); ui.tools.replaceChildren(); return;
  }
  el.classList.toggle('kend', ['over', 'match'].includes(V.phase) && !isP() && V.mode !== 'rummy');   // 一局结束：桌心排紧凑（桌面大小不变）
  el.classList.toggle('kwolf', V.mode === 'wolf'); el.classList.toggle('kdz', isD()); paintFelt();
  el.classList.toggle('klf', !!(isP() && GM().layout && V.g?.cols));
  const P = isP(), c = V.cfg, n = V.seats.length, me = V.you, ref = iAmRef(), G = V.mode === 'guandan', U = V.mode === 'uno' || P, U0 = V.mode === 'uno', Rm = V.mode === 'rummy', M = V.match, live = LIVE.includes(V.phase);
  /* 桌布左上：玩法、打几；右上：裁判、撤回、桌布、设置 */
  if (G) {
    const my = me >= 0 ? me % 2 : 0, lv = t => R[M.lv[t]] + (M.lv[t] === 12 && M.fails[t] ? `（第 ${M.fails[t] + 1} 次）` : '');
    Hd.push(chip('掼蛋', 'mode'), chip(`本局打 ${R[M.lv[M.cur]]}`, 'strong'), chip(me >= 0 ? `我方 ${lv(my)}　对方 ${lv(1 - my)}` : `${teamNameV(0)} ${lv(0)}　${teamNameV(1)} ${lv(1)}`));
  } else if (isD()) { Hd.push(chip(isMD() ? '明暗斗地主' : '斗地主', 'mode dzmode')); if (isMD() && V.phase !== 'seat' && V.ddz?.flip != null) Hd.push(chip('翻牌 ' + CARDS.info(V.ddz.flip).label, 'strong')); else if (!isMD() && V.phase !== 'seat' && V.ddz) Hd.push(chip(`倍数 ×${V.ddz.mul}`, 'strong')); const mine = me >= 0 && V.ddz.score.find(([k]) => k === V.seats[me]?.name), sc = V.ddz.score.slice(0, 3); if (mine) Hd.push(chip(`得分：${mine[1]}`, 'dzsc')); else if (sc.length) Hd.push(chip('得分　' + sc.map(([k, p]) => `${k} ${p}`).join('　'), 'dzsc')); }
  else if (Rm) { Hd.push(chip('以色列麻将', 'mode')); if (V.phase === 'play') Hd.push(chip(`牌堆 ${V.rummy.pool}`)); const sc = V.rummy.score.slice(0, 3); if (sc.length) Hd.push(chip('得分　' + sc.map(([k, p]) => `${k} ${p}`).join('　'))); }
  else if (U0) { Hd.push(chip('Uno', 'mode')); const sc = V.uno.score.slice(0, 3); if (sc.length) Hd.push(chip('得分　' + sc.map(([k, p]) => `${k} ${p}`).join('　'))); }
  else if (P) { Hd.push(chip(GM().title, 'mode')); const sc = V.g.score.slice(0, 3); if (sc.length) Hd.push(chip('得分　' + sc.map(([k, p]) => `${k} ${p}`).join('　'))); }
  else Hd.push(chip('自由出牌', 'mode'), chip(`级牌 ${c.lv}`, 'strong'), chip(`${c.decks} 副牌${c.jokers ? '' : '，不带王'}`));
  if (V.king?.length) Hd.push(kingChip());
  Hd.push(mk('span', 'grow'), mk('span', 'kref', ref ? '你是裁判' : `裁判 ${V.refName}`));
  if (V.undo) Hd.push(B('撤回', () => ask({ t: 'undo' })));
  { const q = B('规则', () => { rulesOpen = !rulesOpen; setOpen = feltOpen = false; drawRules(); render(); }, 'krbtn'); q.setAttribute('aria-expanded', rulesOpen); q.title = P ? GM().title + '规则' : U ? 'Uno 规则' : Rm ? '以色列麻将规则' : isD() ? (isMD() ? '明暗斗地主' : '斗地主') + '规则和牌型图示' : '掼蛋规则和牌型图示'; Hd.push(q); }
  { const m = B('音效', () => { sfxOn = !sfxOn; try { localStorage.setItem('kairos-sfx', sfxOn ? '1' : '0'); } catch {} if (sfxOn) sfx('pick'); render(); }, 'ksfx' + (sfxOn ? '' : ' off')); m.setAttribute('aria-pressed', sfxOn); m.title = sfxOn ? '音效已开（只影响你自己）' : '音效已关'; m.setAttribute('aria-label', '音效'); m.innerHTML = `<svg class="khi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="#FFFDF6" stroke="#3A2415" stroke-width="1.8" stroke-linejoin="round"/>${sfxOn ? '<path d="M16 9c1.3 1.6 1.3 4.4 0 6M18.6 6.6c2.6 3 2.6 7.8 0 10.8" fill="none" stroke="#3A2415" stroke-width="1.8" stroke-linecap="round"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5" stroke="#3A2415" stroke-width="1.8" stroke-linecap="round"/>'}</svg><span>音效</span>`; const vm = P && GM().voiceMenu?.(); if (!vm) Hd.push(m); else {   // 狼人杀：音效按钮带上法官语音，点开选
    m.onclick = e => { e.stopPropagation(); vmOpen = !vmOpen; render(); }; m.setAttribute('aria-expanded', vmOpen); m.classList.add('kvmb'); m.querySelector('span').textContent = '音效 · ' + vm.cur; m.insertAdjacentHTML('beforeend', '<svg class="kcar" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="#3A2415"/></svg>');
    const wrap = mk('span', 'kvmw'); wrap.append(m);
    if (vmOpen) { const box = mk('div', 'kvm'); box.addEventListener('click', e => e.stopPropagation());
      const sw = B(sfxOn ? '音效：开' : '音效：关', () => { sfxOn = !sfxOn; try { localStorage.setItem('kairos-sfx', sfxOn ? '1' : '0'); } catch {} if (sfxOn) sfx('pick'); render(); }, 'kvmi' + (sfxOn ? ' on' : ''));
      box.append(sw, mk('span', 'kvml', '法官语音'), ...vm.items.map(([id, nm]) => B(nm, () => { vm.pick(id); vmOpen = false; render(); }, 'kvmi' + (vm.now === id ? ' on' : ''))));
      wrap.append(box); }
    Hd.push(wrap); } }
  { const q = B('快捷语', () => { sayOpen = !sayOpen; aim = setOpen = feltOpen = false; render(); }, 'ksbtn'); q.setAttribute('aria-expanded', sayOpen); q.setAttribute('aria-label', '快捷语'); q.title = '快捷语'; q.innerHTML = '<svg class="ksi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H10l-4.5 3.8V15.5H4z" fill="#FFFDF6" stroke="#3A2415" stroke-width="1.8" stroke-linejoin="round"/></svg><span>快捷语</span>'; const others = V.seats.some((x, i) => x && i !== V.you), qs = others ? [q, tomBtn()] : [q];
    ui.qs.replaceChildren(...qs);   /* 快捷语和番茄放右下角、手牌上方（各玩法一样） */
    el.classList.add('kgd'); ui.sp.classList.add('low'); if (!others) aim = tomPick = false; }
  { const f = B('桌布', () => { feltOpen = !feltOpen; sayOpen = false; setOpen = false; render(); }, 'kfbtn'); f.setAttribute('aria-expanded', feltOpen); f.setAttribute('aria-label', '桌布'); f.innerHTML = '<svg class="khi" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="#7FA83A" stroke="#3A2415" stroke-width="1.8"/><rect x="6.5" y="8" width="11" height="8" rx="1" fill="none" stroke="#FFFDF6" stroke-width="1.3" stroke-dasharray="2 1.6"/></svg><span>桌布</span>'; Hd.push(f); }
  if (ref) { const g = B('设置', () => { setOpen = !setOpen; feltOpen = sayOpen = false; render(); }, 'kgear'); g.setAttribute('aria-expanded', setOpen); Hd.push(g); }
  ui.head.replaceChildren(...Hd);
  drawSettings(ref, G, live); drawFelt(); drawSay();
  /* 桌面：别人坐四周（自己的画面在手牌左边）；旁观时从 1 号位的角度看 */
  if (plGid !== V.gid) { plGid = V.gid; plSeen = null; }
  const plNow = [], view0 = me >= 0 ? me : 0, items = []; let plSound = ''; seatEls.clear(); const narrowFelt = ui.felt.clientWidth > 0 && ui.felt.clientWidth < 560, shortFelt = ui.felt.clientHeight > 0 && ui.felt.clientHeight < 300;
  const headB = ui.head.offsetTop + ui.head.offsetHeight - ui.felt.offsetTop;   // 按钮行在桌布上的下沿
  const midHit = (() => { const F = ui.felt.getBoundingClientRect(), m = F.left + F.width / 2, h = 48 * zoomOf(); return [...ui.head.children].some(e => { const r = e.getBoundingClientRect(); return r.width && r.right > m - h && r.left < m + h; }); })();   // 顶栏小榜伸到正中间：上方座位往下让
  const LY = el.classList.contains('klf') ? GM().layout({ w: ui.felt.clientWidth, h: ui.felt.clientHeight, top: headB }) : null; curLY = LY; if (LY) ui.felt.style.setProperty('--lav', LY.av + 'px');
  const rOth = Rm ? V.seats.map((x, s) => s).filter(s => s !== me).sort((a, b) => ((a - view0 + n) % n) - ((b - view0 + n) % n)) : [];   // 以色列麻将：别人都坐在上沿一排，下面整块桌面放牌
  ui.felt.classList.toggle('night', P && V.g?.ph === 'night'); ui.felt.classList.toggle('crowd', n - (me >= 0 ? 1 : 0) >= 8); ui.felt.classList.toggle('tiny', narrowFelt && ui.felt.clientHeight > 0 && ui.felt.clientHeight < 440 && !el.classList.contains('klf')); ui.felt.classList.toggle('crowd2', n - (me >= 0 ? 1 : 0) >= 10);   // 人多（派对模式）时头像缩小，排得下 ui.felt.classList.toggle('short', shortFelt && !narrowFelt); ui.felt.classList.toggle('rmf', Rm); el.classList.toggle('krm', Rm); ui.felt.classList.toggle('bigc', ui.felt.clientWidth >= 600 && ui.felt.clientHeight >= 360 && matchMedia('(pointer:coarse)').matches);   // iPad 这类大触屏：桌上出的牌放大   // 横屏手机桌面很矮
  /* Uno：别人沿桌子上沿排成一道弧（从右下经上方到左下），顺序一眼看得出；掼蛋仍是四周 */
  const FH = ui.felt.clientHeight, arc = U && n > 2 && ui.felt.clientWidth > FH * 1.2, cTop = Math.max(headB, (() => { const k = ui.head.querySelector('.kref'); return k && k.offsetParent ? (k.getBoundingClientRect().bottom - ui.felt.getBoundingClientRect().top) / zoomOf() : 0; })()) + 12, cEnd = Math.max(cTop + 12, FH * .36);   /* 座位上沿：中间几位贴着按钮行下面，两头沿两边往下 */
  const uPos = r => { const m = n - 1, u = Math.max(-1.08, Math.min(1.08, m === 1 ? 1 - r : 1 - 2 * (r - 1) / (m - 1))); return { u, x: 50 + u * 42, y: cTop + (cEnd - cTop) * Math.min(1, u ** 4) }; };   // 横向桌布上 Uno 的别人从右到左等距排成一道浅弧
  const ang = rr => Math.PI / 2 - rr * 2 * Math.PI / n;
  V.seats.forEach((x, s) => {
    const r = (s - view0 + n) % n, a = ang(r), cx = Math.cos(a), cy = Math.sin(a);
    if (s !== me || LY) {
      const st = seatEl(x, s, live, ref);
      st.style.left = 50 + cx * (narrowFelt ? 36 : 42) + '%';
      if (cy >= -.5) { if (cx > .35) st.classList.add('at-r'); else if (cx < -.35) st.classList.add('at-l'); }   // 气泡朝桌子中间冒
      if (cy < -.5) { st.classList.add('at-t'); if (cx > .12) st.classList.add('at-tr');   // 上方的人：不正中的或桌布窄/高时，排到按钮行下面
        st.style.top = narrowFelt || ui.felt.clientHeight > ui.felt.clientWidth || Math.abs(cx) > .12 || midHit ? Math.max(14, headB + 22) + 'px' : '14px'; } else if (cy > .5) { st.classList.add('at-b'); st.style.top = 'calc(100% - 14px)'; } else st.style.top = cy < 0 ? `max(${50 + cy * 34}%, ${headB + 40}px)` : 50 + cy * 34 + '%';   // 偏上的左右座位不顶到按钮行
      if (Rm) { st.classList.remove('at-tr', 'at-l', 'at-r', 'at-b'); st.classList.add('at-t'); const k = rOth.indexOf(s), m = rOth.length; st.style.left = (m === 1 ? 50 : 50 + (1 - 2 * k / (m - 1)) * 36) + '%'; st.style.top = Math.max(10, headB + 10) + 'px'; }
      { const q = P && GM().seatPos?.(V, s); if (q) { const [qx, qy] = q; st.classList.remove('at-t', 'at-tr', 'at-l', 'at-r', 'at-b', 'arc'); if (LY) { const p = LY.seat(q); st.classList.add(p.cls, qx < 0 ? 'at-l' : 'at-r'); st.style.left = p.x + 'px'; st.style.top = p.y + 'px'; items.push(st); return; } st.classList.add(qy < 0 ? 'at-t' : 'at-b', qx < 0 ? 'at-l' : 'at-r'); st.style.left = 50 + qx * (narrowFelt ? 37 : 42) + '%'; st.style.top = qy < 0 ? Math.max(14, headB + 14) + 'px' : 'calc(100% - 10px)'; items.push(st); return; } }   // 飞行棋：坐到自己机场那个角
      if (arc && r) { const q = uPos(r); st.classList.remove('at-t', 'at-tr', 'at-l', 'at-r', 'at-b'); st.classList.add('arc'); if (q.u > .5) st.classList.add('at-r'); else if (q.u < -.5) st.classList.add('at-l'); st.style.left = q.x + '%'; st.style.top = q.y + 'px'; }
      items.push(st);
    }
    const pl = U || (isD() && V.phase === 'over' && x && x.n > 0) ? null : V.plays[s]; if (pl) {   // 斗地主结算时桌上只留出完那个人的最后一手
      const z = mk('div', 'pl' + (V.top && V.top.seat === s ? ' top' : '')); const side = Math.abs(cx) > .35; if (side) z.classList.add(cx > 0 ? 'sr' : 'sl');   // 左右两家的牌朝桌心排开，张数多也不压头像
      z.style.left = 50 + cx * (side ? (narrowFelt ? 23 : 30) : 25) + '%'; z.style.top = 50 + cy * (shortFelt ? (cy > 0 ? 29 : 2) : (cy > 0 ? 13 : 10)) + '%';
      if (shortFelt && !narrowFelt && cy < -.5 && x && seatEls.get(x.id)) { const t = seatEls.get(x.id), r = cx > .12; z.classList.add(r ? 'sr' : 'sl'); z.style.left = `calc(${t.style.left} ${r ? '-' : '+'} 52px)`; z.style.top = `calc(${t.style.top} + 30px)`; }   // 矮桌布：上方的人出的牌放在头像旁边，不压头像
      const k = pl.p ? 'p' : pl.w ? 'w' + pl.w : pl.c.join(); plNow[s] = k;
      if (plSeen && plSeen[s] !== k && shown === 'full') { if (!calm()) { z.classList.add('land'); z.style.setProperty('--fx', cx * 140 + 'px'); z.style.setProperty('--fy', cy * 90 + 'px'); } plSound = pl.c ? 'play' : 'pass'; }
      if (pl.p || pl.w) z.append(mk('span', 'pass' + (pl.w && /[叫抢]地主/.test(pl.w) ? ' dzw' : ''), pl.w || (isD() ? '不要' : '不出'))); else { const g = mk('div', 'pc'); pl.c.forEach(id => g.append(CARDS.face(id, c.lv))); z.append(g); if (pl.name) z.append(mk('span', 'pn', pl.name)); }
      items.push(z);
    }
  });
  if (U && n < (P ? GM().MAX : UNO.MAX) && n > 0 && !(P && V.phase !== 'seat')) for (let k = 0; k <= n; k++) {   // 派对游戏开局后不能新坐下   // 座位之间的 +：坐下或换位置
    if (me >= 0 && (k === me || k === me + 1)) continue; if (k === n) continue;   // 第 n 个和第 0 个是同一个空档
    const r = ((k - .5 - view0) % n + n) % n, a = ang(r), b = B('+', () => ask({ t: 'sit', at: k }), 'uslot');
    b.title = me >= 0 ? '换到这里' : '坐这里'; b.setAttribute('aria-label', b.title);
    if (arc) { const q = uPos(r); b.dataset.cx = (q.x - 50) * .94; b.dataset.cy = (q.y + 40 - FH / 2) / FH * 100; } else { b.dataset.cx = Math.cos(a) * (narrowFelt ? 26 : 30); b.dataset.cy = Math.sin(a) * 27; } b.style.left = 50 + +b.dataset.cx + '%'; b.style.top = 50 + +b.dataset.cy + '%'; items.push(b);   // 放在座位圈里面一点，不压头像
  }
  plSeen = plNow; if (plSound) sfx(plSound);
  if (Rm && V.phase === 'play') items.push(rTable());
  items.push(...centerBox(ref, G));
  const meEl = me >= 0 && !LY ? seatEl(V.seats[me], me, live, ref) : null; vPark();
  if (LY) { const put = (d, r) => Object.assign(d.style, { left: r.x + 'px', top: r.y + 'px', width: Math.max(0, r.w) + 'px', height: Math.max(0, r.h) + 'px' }); put(ui.dA, LY.dockA); put(ui.dB, LY.dockB); ui.dA.append(ui.act, ui.hand, ui.what); ui.dB.append(ui.qs, ui.tools); items.push(ui.dA, ui.dB); }
  else if (ui.act.parentNode !== ui.main) ui.main.append(ui.act, ui.qs, ui.hand, ui.tools, ui.what);
  ui.felt.replaceChildren(...items);
  if (Rm) { const rt = ui.felt.querySelector('.rtable'); if (rt) rt.style.top = Math.max(headB, ...[...ui.felt.querySelectorAll('.seat')].map(e => e.offsetTop + e.offsetHeight)) + 6 + 'px'; }
  { const bx = ui.felt.querySelector('.dzbox'); if (bx) { const F = ui.felt.getBoundingClientRect(), z = zoomOf(), cx = F.left + F.width / 2, half = (bx.offsetWidth / 2 + 12) * z, hit = [...ui.head.children].some(e => { const r = e.getBoundingClientRect(); return r.width && r.right > cx - half && r.left < cx + half; }); bx.style.top = (hit ? headB + 8 : 12) + 'px'; } }
  meSeat = meEl; ui.me.replaceChildren(...(meEl ? [meEl] : [])); vPlace();
  [...vids.keys()].forEach(id => { if (!V.seats.some(x => x && x.id === id)) { vids.get(id).v.srcObject = null; vids.delete(id); } });
  if (talkF) talk(talkF);
  drawHand(); drawAct(); drawTools(live); fitPlays(); fitCenter(); placeSlots(); placeSays(); clearTimeout(spT); spT = setTimeout(placeSays, 320);   // 气泡冒出的动画结束后再挑一次位置
}
/* 桌子中间的提示和按钮：压到座位名字、按钮、出的牌就上下挪到空处；挪不开就缩小字号再找一次（手机竖屏桌面窄，最容易压住上方的人） */
/* 出的牌躲开头像和名字：上下两家的牌推离自己的座位；左右两家碰上了先收紧，再各自上下找空位 */
function fitPlays() {
  if (!ui.felt) return; const ps = [...ui.felt.querySelectorAll('.pl')]; if (!ps.length) return;
  ui.felt.classList.add('nofx'); const z = zoomOf(), F = ui.felt.getBoundingClientRect(), top0 = Math.max(F.top, ui.head.getBoundingClientRect().bottom) + 2, bot0 = F.bottom - 2;
  ps.forEach(p => { p.style.translate = ''; p.style.scale = ''; p.querySelectorAll('.pc .pk').forEach(k => k.style.marginLeft = ''); });
  const seats = [...ui.felt.querySelectorAll('.seat .av, .seat .nm, .seat .btn, .kleft, .kpill, .dzbox')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  const parts = p => [...p.querySelectorAll('.pc, .pass, .pn')].map(e => e.getBoundingClientRect()), hit = (r, o) => { const w = Math.min(r.right, o.right) - Math.max(r.left, o.left), h = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top); return w > 1 && h > 1 ? w * h : 0; };
  const done = [], cost = p => { let s = 0; for (const r of parts(p)) { s += (Math.max(0, top0 - r.top) + Math.max(0, r.bottom - bot0)) * r.width * 4; for (const o of seats) s += hit(r, o); for (const q of done) for (const o of parts(q)) s += hit(r, o) * 2; } return s; };
  const place = p => { const out = p.matches('.sl') ? -1 : p.matches('.sr') ? 1 : 0, at = (dy, dx = 0) => { p.style.translate = dy || dx ? `${dx / z}px ${dy / z}px` : ''; return cost(p); }; let best = { dy: 0, dx: 0, s: at(0), k: 1 };
    for (const k of [1, .8, .66]) for (const dx of out ? [0, 18 * out, 36 * out, 54 * out] : [0]) { if (!best.s) break; p.style.scale = k === 1 ? '' : k; if (k !== 1 || dx) { const s = at(0, dx); if (s < best.s) best = { dy: 0, dx, s, k }; }   // 矮桌面放不下：两侧的牌往外挪、缩小再找
      for (let d = 6; best.s && d <= F.height / 3; d += 6) for (const dy of [d, -d]) { const s = at(dy, dx); if (s < best.s) best = { dy, dx, s, k }; if (!s) break; } }
    p.style.scale = best.k === 1 ? '' : best.k; at(best.dy, best.dx); if (best.s > 40 && !LIVE.includes(V.phase)) p.style.display = 'none'; else done.push(p); };
  const side = ps.filter(p => p.matches('.sl, .sr')), mid = ps.filter(p => !side.includes(p)), l = side.find(p => p.matches('.sl')), r = side.find(p => p.matches('.sr'));
  if (l && r) { const box = e => (e.querySelector('.pc') || e).getBoundingClientRect(), a = box(l), b = box(r), w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (w > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) for (const p of [l, r]) { const ks = [...p.querySelectorAll('.pc .pk')]; if (ks.length < 2) continue;
      const cw = ks[0].getBoundingClientRect().width, step = ks[1].getBoundingClientRect().left - ks[0].getBoundingClientRect().left, want = Math.max(9 * z, step - (w / 2 + 6 * z) / (ks.length - 1));
      ks.slice(1).forEach(k => k.style.marginLeft = -(cw - want) / z + 'px'); } }
  mid.sort((p, q) => p.getBoundingClientRect().top - q.getBoundingClientRect().top).forEach(place); side.sort((p, q) => q.matches('.top') - p.matches('.top')).forEach(place);
  ui.felt.classList.remove('nofx');
}
function fitCenter() {
  const c = ui.felt.querySelector('.kcenter'); if (!c) return; c.style.translate = ''; c.classList.remove('tight');
  const kids = [...c.children].filter(e => e.offsetParent); if (!kids.length) return; ui.felt.classList.add('nofx');
  const z = zoomOf(), F = ui.felt.getBoundingClientRect(), top0 = Math.max(F.top, ui.head.getBoundingClientRect().bottom) + 4, bot0 = F.bottom - 4;
  const obs = [...ui.felt.querySelectorAll('.seat .av, .seat .nm, .seat .btn, .pl .pc, .pl .pass, .pl .pn, .kleft, .kpill, .uslot, .rtable, .dzbox')].filter(e => e.offsetParent && !c.contains(e)).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => ({ left: r.left - 6, right: r.right + 6, top: r.top - 6, bottom: r.bottom + 6 }));   // 留点间距，不贴着牌和名字
  const cost = (dy, dx = 0) => {
    c.style.translate = dy || dx ? `${dx / z}px ${dy / z}px` : ''; let s = 0;
    for (const k of kids) { const r = k.getBoundingClientRect(); s += Math.max(0, top0 - r.top) * r.width * 4 + Math.max(0, r.bottom - bot0) * r.width * 4 + (Math.max(0, F.left + 4 - r.left) + Math.max(0, r.right - F.right + 4)) * r.height * 4;
      for (const o of obs) { const w = Math.min(r.right, o.right) - Math.max(r.left, o.left), h = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top); if (w > 1 && h > 1) s += w * h; } }
    return s;
  };
  const search = () => { let best = { dy: 0, s: cost(0) }; if (!best.s) return best; const lim = F.height / 2;
    for (let d = 6; d <= lim; d += 6) for (const dy of [d, -d]) { const s = cost(dy); if (s < best.s) { best = { dy, s }; if (!s) return best; } }
    if (best.s) { const lx = F.width / 3, ly = F.height / 2;   // 宽而矮的桌布：上下没地方就往旁边挪
      for (let d = 24; d <= lx; d += 24) for (const dx of [d, -d]) for (let e = 0; e <= ly; e += 12) for (const dy of e ? [e, -e] : [0]) { const s = cost(dy, dx); if (s < best.s) { best = { dy, dx, s }; if (!s) return best; } } }
    return best; };
  let best = search(); if (best.s) { c.classList.add('tight'); const b2 = search(); if (b2.s < best.s) best = b2; else c.classList.remove('tight'); }
  cost(best.dy, best.dx || 0); ui.felt.classList.remove('nofx');
  if (best.s > 40 && !isP() && !LIVE.includes(V.phase) && !ui.act.children.length) { c.style.translate = ''; c.classList.remove('tight'); kids.forEach(k => { if (k.matches('.knote, .khint')) k.classList.add('kwhat'); }); ui.act.replaceChildren(...kids); ui.act.classList.add('on'); c.remove(); }
}
/* 快捷语气泡：上、左上、右上、右、左、下几个位置挨个试，挑压住头像、张数、按钮、出的牌最少的那个 */
/* 座位之间的 +：压到头像、名字就往桌心挪一点 */
function placeSlots() {
  const ss = el ? [...el.querySelectorAll('.uslot')] : []; if (!ss.length) return;
  const obs = [...el.querySelectorAll('.seat .av, .seat .cnt, .seat .nm, .seat .btn, .utable, .uinfo, .kcenter > *')].map(e => e.getBoundingClientRect()), pad = 3;
  const bad = r => obs.some(o => r.left < o.right + pad && r.right > o.left - pad && r.top < o.bottom + pad && r.bottom > o.top - pad);
  for (const b of ss) for (const k of [1, .9, .8, .7, .6, 1.1]) { b.style.left = 50 + b.dataset.cx * k + '%'; b.style.top = 50 + b.dataset.cy * k + '%'; if (!bad(b.getBoundingClientRect())) break; if (k === 1.1) { b.style.left = 50 + +b.dataset.cx + '%'; b.style.top = 50 + +b.dataset.cy + '%'; } }
}
let spT = 0; const SP = ['sp-up', 'sp-upl', 'sp-upr', 'sp-r', 'sp-l', 'sp-dn'];
function placeSays() {
  const bs = el ? [...el.querySelectorAll('.ksay')] : []; if (!bs.length) return;
  const R = el.getBoundingClientRect(), box = e => e.getBoundingClientRect();
  const obs = [...el.querySelectorAll('.seat .av, .seat .cnt, .seat .nm, .seat .btn, .uslot, .kh .btn, .kh .kchip, .kh .kref, .pl .pc, .pl .pass, .pl .pn, .rtable .pk, .kcenter > *, .uinfo > *, .hand, .kact .btn, .kwhat, .kpill, .dzbox')].map(box).filter(r => r.width && r.height);
  const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), placed = [];
  for (const b of bs) {
    const st = b.closest('.seat'), c = st?.classList;
    const order = !c ? SP : c.contains('at-t') ? (c.contains('at-tr') ? ['sp-l', 'sp-r', 'sp-dn', 'sp-upl', 'sp-upr'] : ['sp-r', 'sp-l', 'sp-dn', 'sp-upr', 'sp-upl'])
      : c.contains('at-l') ? ['sp-upl', 'sp-up', 'sp-r', 'sp-upr', 'sp-dn', 'sp-l'] : c.contains('at-r') ? ['sp-upr', 'sp-up', 'sp-l', 'sp-upl', 'sp-dn', 'sp-r'] : ['sp-upl', 'sp-up', 'sp-r', 'sp-upr', 'sp-l'];
    let best = null;
    for (const k of order) {
      b.classList.remove(...SP); b.style.translate = ''; b.classList.add(k); const r = box(b);
      let sc = (Math.max(0, R.left - r.left) + Math.max(0, r.right - R.right)) * r.height * 30 + (Math.max(0, R.top - r.top) + Math.max(0, r.bottom - R.bottom)) * r.width * 30;   // 出界比挡住头像更糟
      for (const o of obs) sc += hit(r, o); for (const o of placed) sc += hit(r, o) * 2;
      if (!best || sc < best.sc) best = { k, sc, r }; if (!sc) break;
    }
    b.classList.remove(...SP); b.classList.add(best.k);
    const r = best.r, dx = r.left < R.left + 4 ? R.left + 4 - r.left : r.right > R.right - 4 ? R.right - 4 - r.right : 0;   // 还出界就整体挪进来
    if (dx) b.style.translate = `${dx}px 0`; placed.push(dx ? new DOMRect(r.left + dx, r.top, r.width, r.height) : r);
  }
}
/* 一个座位：摄像头画面（没开就是头像）、剩几张、名字和名次 */
function seatEl(x, s, live, ref) {
  const me = V.you, G = V.mode === 'guandan';
  const P = isP(), pg = P ? GM().seat(V, s) : null;
  const st = mk('div', 'seat' + (V.mode === 'uno' || P ? ' su' : '') + (pg?.cls ? ' ' + pg.cls : '') + (pg?.click && !pg.click.fn ? ' pgvote' : '') + (s === me ? ' mine' : '') + (V.turn === s || (V.trib && pending(s)) ? ' turn' : '') + (x && !x.on ? ' off' : '') + (!x ? ' empty' : ''));
  if (!x) { st.append(live ? mk('span', 'nm dim', '空位') : B(me >= 0 ? '换到这里' : '坐这里', () => ask({ t: 'sit', s }), 'sitb')); if (ref) st.append(B('加机器人', () => ask({ t: 'bot', s }), 'link')); return st; }
  const av = mk('div', 'av'); putVid(av, tile(x.id, x.face)); if (V.phase !== 'seat' && !P) { const n = mk('span', 'cnt'); const cnt = D && D.got[s] != null ? D.got[s] : x.n; n.append(mk('b', '', cnt)); n.title = `剩 ${cnt} 张`; av.append(n); }
  if (V.mode === 'uno' && V.phase === 'play' && V.uno) { const n = V.seats.length, k = (((s - V.turn) * V.uno.dir) % n + n) % n; const o = mk('span', 'ord' + (k ? '' : ' now'), k + 1); o.title = k ? `再过 ${k} 个人轮到` : '正在出牌'; av.append(o); }   // 出牌顺序号：1 是正在出的人
  st.append(av, mk('span', 'nm', s === me ? '我' : x.name)); if (pg?.sub) st.append(mk('span', 'pgst', pg.sub)); seatEls.set(x.id, st);
  { const sy = says.get(x.id); if (sy && sy.until > Date.now()) st.append(mk('div', 'ksay' + (sy.long ? ' long' : ''), sy.t)); }
  if (pg?.votes) av.append(mk('span', 'pgvn', pg.votes + ' 票'));
  if (pg?.click?.fn && !aim) { st.classList.add('pgmkable'); st.title = pg.click.title || ''; st.addEventListener('click', e => { e.stopPropagation(); pg.click.fn(); render(); }); }
  else if (pg?.click && !aim) { st.title = '投给' + x.name; st.addEventListener('click', e => { e.stopPropagation(); ask({ t: pg.click.t, to: x.id }); }); }
  if (pg?.no) av.append(mk('span', 'pgno', String(pg.no)));
  if (pg?.mark) av.append(mk('span', 'pgmk ' + (pg.mark.cls || ''), pg.mark.text));
  if (isMD()) { av.append(mk('span', 'pgno', String(s + 1))); const z = V.ddz; if (z?.lord >= 0) { const t = s === z.lord ? (z.solo ? '明暗地主' : '明地主') : s === z.dark ? '暗地主' : V.phase === 'over' ? '农民' : ''; if (t) av.append(mk('span', 'pgmk dzm' + (s === z.lord || s === z.dark ? ' dzlord' : ''), t)); if (s === z.lord) { const k = mk('span', 'dzcrown'); k.innerHTML = CROWN; av.append(k); } } }
  else if (V.mode === 'ddz') { av.append(mk('span', 'pgno', String(s + 1))); if (V.ddz?.lord >= 0) { av.append(mk('span', 'pgmk dzm' + (V.ddz.lord === s ? ' dzlord' : ''), V.ddz.lord === s ? '地主' : '农民')); if (V.ddz.lord === s) { const k = mk('span', 'dzcrown'); k.innerHTML = CROWN; av.append(k); } } }
  if (pg?.menu) { const m = mk('div', 'pgmenu'); pg.menu.forEach(it => { if (it.sep) return m.append(mk('span', 'pgsep', it.sep)); const b = B(it.label, () => { it.fn(); render(); }, 'pgmi' + (it.on ? ' on' : '')); b.setAttribute('aria-pressed', !!it.on); m.append(b); }); m.addEventListener('click', e => e.stopPropagation()); st.append(m); }
  if (aim && s !== me) { st.classList.add('aimable'); st.addEventListener('click', e => { e.stopPropagation(); throwTom(x.id); }); }
  const d = V.done.indexOf(s); if (d >= 0) av.append(mk('span', 'rk tagb', V.mode === 'rummy' ? `第${d + 1}名` : rankName(d, V.cfg.n)));   // 头游/二游也贴在头像下沿，不压对面出的牌
  else if (pg?.tag) av.append(mk('span', 'tag2 tagb pgt', pg.tag));
  else if (x.auto) av.append(mk('span', 'tag2 tagb auto', '托管中'));
  else if (G && me >= 0 && s === (me + 2) % 4) av.append(mk('span', 'tag2 tagb', '对家'));   // 标签贴在头像下沿，不另占一行
  else if (V.mode === 'uno' && V.phase === 'play' && x.n === 1) av.append(mk('span', 'rk tagb uno1', 'Uno!'));
  else if (x.bot) av.append(mk('span', 'tag2 tagb', '机器人'));
  else if (!x.on) av.append(mk('span', 'tag2 tagb', '离线'));
  if ((!x.on || x.bot) && me < 0) st.append(B('接手', () => ask({ t: 'sit', s }), 'link'));
  if (ref && !x.on && !x.bot && (!P || GM().bots)) st.append(B('换机器人', () => ask({ t: 'bot', s }), 'link'));
  if (ref && (!live || V.mode === 'uno' || P) && s !== me) st.append(B('请离', () => ask({ t: 'kick', s }), 'link'));
  return st;
}
/* 摄像头画面换位置：支持 moveBefore 的浏览器整段搬过去不暂停；其他浏览器照常 append */
const canMove = typeof Element !== 'undefined' && 'moveBefore' in Element.prototype; let vPend = [];
function putVid(av, t) { if (canMove && t.el.isConnected && !t.v.hidden) { const ph = mk('div', 'vid vph'); av.append(ph); vPend.push([ph, t]); } else av.append(t.el); }
function vPark() { if (!vPend.length) return; vPend.forEach(([, t]) => { if (t.el.isConnected && ui.park.isConnected) try { ui.park.moveBefore(t.el, null); } catch {} }); }
function vPlace() { vPend.forEach(([ph, t]) => { const p = ph.parentNode; if (!p) return; if (p.isConnected && t.el.isConnected) { try { p.moveBefore(t.el, ph); } catch { p.insertBefore(t.el, ph); } } else p.insertBefore(t.el, ph); ph.remove(); if (t.v.paused && t.v.srcObject) t.v.play().catch(() => {}); }); vPend = []; }
function tile(id, face) {
  let t = vids.get(id);
  if (!t) { const e = mk('div', 'vid'), v = mk('video'), f = mk('div', 'vf'); v.muted = v.autoplay = v.playsInline = true; e.append(f, v); t = { el: e, v, f, face: -1 }; vids.set(id, t); }
  if (t.face !== face) { t.face = face; t.f.innerHTML = ME.faceSvg(face); }
  feed(t, id); return t;
}
function feed(t, id) {
  const src = api.cam?.(id === myId() ? 'me' : id) || null; let s = src;
  if (typeof MediaStreamTrack !== 'undefined' && src instanceof MediaStreamTrack) s = t.ms?.getVideoTracks()[0] === src ? t.ms : (t.ms = new MediaStream([src]));
  if (s) t.gone = 0;
  else if (t.v.srcObject) { if (!t.gone) { t.gone = Date.now(); setTimeout(() => { if (shown) render(); }, 1600); } if (Date.now() - t.gone < 1500) return; t.gone = 0; }   // 摄像头短暂断开：先停在最后一帧，别马上闪回头像
  if (t.v.srcObject !== s) t.v.srcObject = s;
  if (s && t.v.paused) t.v.play().catch(() => {});
  t.v.hidden = !s; t.f.hidden = !!s; t.el.classList.toggle('on', !!s); t.el.classList.toggle('mirror', !!s && id === myId());
}
function talk(f) { talkF = f; seatEls.forEach((e, id) => e.classList.toggle('talk', !!f(id === myId() ? 'me' : id))); }
const teamNameV = t => [t, t + 2].map(s => V.seats[s]?.name).filter(Boolean).join('和') || (t ? '东西' : '南北');
const pending = s => (V.phase === 'tribute' && V.trib.give.some(e => e.from === s && e.card < 0)) || (V.phase === 'return' && V.trib.back.some(e => e.from === s && e.card < 0));
/* 桌子中间：发牌、进贡、一局结束；出牌时的提示放在桌布下沿 */
function leftBox() {
  const U = V.mode === 'uno', R = V.mode === 'rummy', w = mk('div', 'kleft'); w.append(mk('p', 'kl2', '没出完的牌'));
  V.left.forEach(({ s, c }) => {
    const ids = U ? UNO.sortColor(c) : R ? RUMMY.sortColor(c) : CARDS.sortPower(c, V.cfg.lv), r = mk('div', 'klrow'), g = mk('div', 'pc' + (U ? ' upc' : R ? ' rpc' : ''));
    ids.forEach(id => g.append(U ? UNO.face(id) : R ? RUMMY.face(id) : CARDS.face(id, V.cfg.lv)));
    r.append(mk('span', 'kln', `${s === V.you ? '我' : V.seats[s]?.name || ''} ${c.length} 张`), g); w.append(r);
  });
  return w;
}
let pillNote = null, pillAt = 0;
function centerBox(ref, G) {
  const box = mk('div', 'kcenter'), seated = V.seats.filter(Boolean).length, nm = s => V.seats[s]?.name || '', out = [box];
  const idle = V.phase === 'seat' || V.phase === 'over' || V.phase === 'match';
  if (V.note) { if (idle) box.append(mk('p', 'knote', V.note)); else if (!isP()) { if (V.note !== pillNote) { pillNote = V.note; pillAt = Date.now(); } const age = Date.now() - pillAt; if (V.mode !== 'rummy') out.push(mk('p', 'kpill', V.note)); else if (age < 4400) { const p = mk('p', 'kpill kfade', V.note); p.style.animationDelay = Math.max(0, 4000 - age) + 'ms'; out.push(p); } } }   /* 以色列麻将：「某某出了几张」4 秒后淡出，不挡桌面 */   // 派对游戏开局后桌心自己会说现在在干什么
  if (V.trib && (V.phase === 'tribute' || V.phase === 'return')) {
    const l = mk('div', 'ktrib');
    V.trib.give.forEach(e => { const r = mk('div', 'tr'); r.append(`${nm(e.from)} 进贡`); if (e.card >= 0) r.append(CARDS.face(e.card, V.cfg.lv)); else r.append(mk('span', 'wait', '选牌中')); l.append(r); });
    V.trib.back.forEach(e => { const r = mk('div', 'tr'); r.append(`${nm(e.from)} 还给 ${nm(e.to)}`); if (e.card >= 0) r.append(CARDS.face(e.card, V.cfg.lv)); else r.append(mk('span', 'wait', '选牌中')); l.append(r); });
    box.append(l);
  }
  if (isD() && V.phase !== 'seat' && V.ddz) out.push(dzBottom());
  const dzEnd = isD() && V.phase === 'over' && V.ddz?.win; if (dzEnd) { box.querySelector('.knote')?.remove(); box.append(isMD() ? mdResult() : dzResult()); }
  if (idle && V.left?.length && !(dzEnd && ui.felt.clientWidth < 560)) out.push(leftBox());   // 手机竖屏斗地主放不下，只留结算牌   /* 一局结束：亮出没出完的人手里剩的牌 */
  if (V.mode === 'uno') return unoCenter(box, out, ref, idle, seated);
  if (isP()) return gmCenter(box, out, ref, idle, seated);
  if (idle) {
    if (V.phase === 'over' && !G && V.mode !== 'rummy' && !isD()) box.append(mk('p', 'knote', V.done.map((s, i) => `${rankName(i, V.cfg.n)} ${nm(s)}`).join('　')));
    const want = G ? 4 : isMD() ? 5 : V.mode === 'ddz' ? 3 : 2;
    if (ref) { const b = B(V.phase === 'seat' ? '发牌' : V.phase === 'match' ? '再来一场' : isD() ? '再来一局' : '下一局', () => ask({ t: 'deal' }), 'primary big'); b.disabled = seated < want; box.append(b); if (seated < want) { box.append(mk('p', 'khint', G ? `掼蛋要四个人都坐下（现在 ${seated} 人）` : isMD() ? `明暗斗地主要五个人都坐下（现在 ${seated} 人）` : V.mode === 'ddz' ? `斗地主要三个人都坐下（现在 ${seated} 人）` : '至少两个人坐下才能发牌')); if (G || V.mode === 'rummy' || isD()) box.append(B('空位补上机器人', () => ask({ t: 'bot', s: 'all' }), 'link')); } else if (V.mode === 'rummy' && seated < V.seats.length) box.append(B('空位补上机器人', () => ask({ t: 'bot', s: 'all' }), 'link')); }
    else box.append(mk('p', 'khint', V.you >= 0 ? '等裁判发牌' : '点一个空位坐下'));
  }
  return out;
}
/* 斗地主的底牌：叫地主时扣着，定了地主就翻开 */
function dzBottom() {
  const w = mk('div', isMD() ? 'dzbox md' : 'dzbox'), g = mk('div', 'pc'), b = V.ddz.bottom; w.append(mk('span', 'dzbl', '底牌'));
  if (b) b.forEach(id => g.append(cardEl(id))); else for (let i = 0; i < 3; i++) g.append(CARDS.back());
  w.append(g); return w;
}
/* 明暗斗地主一局结束：谁是明地主、暗地主，每人这局的得分 */
function mdResult() {
  const z = V.ddz, lw = z.win === 'lord', lords = z.solo ? [z.lord] : [z.lord, z.dark], lp = z.solo ? 2 : 1, w = mk('div', 'dzres mdres'), h = mk('p', 'dzrh'), g = mk('div', 'mdg');
  h.append(`${lw ? '地主' : '农民'}赢了`); if (lw) { const k = mk('span', 'dzrc'); k.innerHTML = CROWN; h.append(k); } w.append(h);
  w.append(mk('p', 'dzrt', `翻牌 ${CARDS.info(z.flip).label}${z.bombs ? `　炸弹 ${z.bombs} 个` : ''}`));
  [...lords, ...V.seats.map((x, s) => s).filter(s => !lords.includes(s))].forEach(s => { const L = lords.includes(s), d = L ? (lw ? lp : -lp) : (lw ? -1 : 1), r = mk('p', 'dzrr' + (s === V.you ? ' dzme' : ''));
    r.append(mk('span', '', `${s === V.you ? '我' : V.seats[s]?.name || ''}（${!L ? '农民' : z.solo ? '明暗地主' : s === z.lord ? '明地主' : '暗地主'}）`), mk('b', '', (d > 0 ? '+' : '−') + Math.abs(d))); g.append(r); });
  w.append(g); return w;
}
/* 斗地主一局结束：桌子中间一块结算牌，列出每个人这局的得分 */
function dzResult() {
  const z = V.ddz, L = z.lord, lw = z.win === 'lord', u = z.mul, w = mk('div', 'dzres'), h = mk('p', 'dzrh');
  h.append(`${lw ? '地主' : '农民'}赢了 ×${u}`); if (lw) { const k = mk('span', 'dzrc'); k.innerHTML = CROWN; h.append(k); } w.append(h);
  const tag = [...(z.bombs ? [`炸弹 ${z.bombs} 个`] : []), ...(z.extra || [])]; if (tag.length) w.append(mk('p', 'dzrt', tag.join('　')));
  const rows = [L, ...V.seats.map((x, s) => s).filter(s => s !== L)];
  rows.forEach(s => { const d = s === L ? (lw ? 2 : -2) * u : (lw ? -u : u), r = mk('p', 'dzrr' + (s === V.you ? ' dzme' : ''));
    r.append(mk('span', '', `${s === V.you ? '我' : V.seats[s]?.name || ''}（${s === L ? '地主' : '农民'}）`), mk('b', '', (d > 0 ? '+' : '−') + Math.abs(d))); w.append(r); });
  return w;
}
function unoCenter(box, out, ref, idle, seated) {
  const u = V.uno; box.classList.add('ku');
  if (u.top.length) {
    const t = mk('div', 'utable'), myTurn = V.phase === 'play' && V.you >= 0 && V.turn === V.you;
    const pile = mk('button', 'upile'); pile.type = 'button'; pile.append(UNO.back(), mk('span', 'un', u.pile)); pile.disabled = !myTurn || u.drawn >= 0; pile.title = u.pend ? `摸 ${u.pend.n} 张` : '摸一张';
    pile.onclick = e => { e.stopPropagation(); ask({ t: 'draw' }); };
    const disc = mk('div', 'udisc'); u.top.forEach((id, i) => { const e = UNO.face(id); e.style.setProperty('--r', ((id * 37) % 21 - 10) + 'deg'); if (i === u.top.length - 1) e.classList.add('utop'); disc.append(e); });
    const key = V.gid + ':' + u.top[u.top.length - 1] + ':' + u.pile;
    if (unoSeen && unoSeen !== key && unoSeen.split(':')[0] === V.gid && shown === 'full') {
      const [, ot, op] = unoSeen.split(':');
      if (+ot !== u.top[u.top.length - 1]) { sfx('play'); const by = u.lastBy, n = V.seats.length, v0 = V.you >= 0 ? V.you : 0; if (by >= 0 && !calm()) { const r = (by - v0 + n) % n, a = Math.PI / 2 - r * 2 * Math.PI / n; disc.lastChild.classList.add('land'); disc.lastChild.style.setProperty('--fx', Math.cos(a) * 160 + 'px'); disc.lastChild.style.setProperty('--fy', Math.sin(a) * 110 + 'px'); } }
      else if (+op > u.pile) sfx('deal');
    }
    unoSeen = key;
    const info = mk('div', 'uinfo'); if (u.color >= 0) { const c = mk('span', 'ucol'); c.append(UNO.swatch(u.color), UNO.COL[u.color] + '色'); info.append(c); }
    info.append(mk('span', 'udir', u.dir > 0 ? '↺ 逆时针' : '↻ 顺时针')); if (u.pend) info.append(mk('span', 'upend', `+${u.pend.n} 待摸`));
    t.append(pile, disc); box.append(t, info);
  }
  if (idle) {
    if (ref) {
      const b = B(V.phase === 'seat' ? '发牌' : '再来一局', () => ask({ t: 'deal' }), 'primary big'); b.disabled = seated < 2; box.append(b);
      if (seated < 2) box.append(mk('p', 'khint', `至少两个人坐下才能发牌（现在 ${seated} 人）`));
      if (seated < UNO.MAX) box.append(B('加机器人', () => ask({ t: 'bot' }), 'link'));
    } else box.append(mk('p', 'khint', V.you >= 0 ? '等裁判发牌' : '点座位旁边的 + 坐下'));
    if (!seated || (V.you < 0 && seated < UNO.MAX && seated <= 1)) box.append(B('坐下', () => ask({ t: 'sit', at: seated }), 'sitb'));
  }
  return out;
}
/* 派对游戏用的小工具：模块画面只拿到这些 */
const gmH = () => ({ sfx, mk, B, ask, ref: iAmRef(), nm: s => s === V.you ? '你' : V.seats[s]?.name || '有人', state: gmState, redraw: render,
  row: (lab, ...k) => { const r = mk('div', 'krow'); r.append(mk('span', 'kl', lab), ...k); return r; },
  sel: (opts, val, f, dis) => { const s = mk('select'); opts.forEach(([v, t]) => s.add(new Option(t, v))); s.value = val; s.disabled = !!dis; s.onchange = () => f(s.value); return s; },
  check: (on, t, f, dis) => { const cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!on; cb.disabled = !!dis; cb.onchange = () => f(cb.checked); const l = mk('label', 'kcheck'); l.append(cb, t); return l; } });
const gmState = {};
function gmCenter(box, out, ref, idle, seated) {
  const P = GM(); box.classList.add('pgbox'); box.append(P.center(V, gmH()));
  if (P.board) out.unshift(P.board(V, { ...gmH(), felt: { w: ui.felt.clientWidth, h: ui.felt.clientHeight, top: ui.head.offsetTop + ui.head.offsetHeight - ui.felt.offsetTop, ly: curLY } }));   // 飞行棋：棋盘铺在桌面中间
  if (idle) {
    if (ref) { const b = B(V.phase === 'seat' ? P.startLabel : '再来一局', () => ask({ t: 'deal' }), 'primary big'); b.disabled = seated < P.MIN; box.append(b); if (seated < P.MIN) box.append(mk('p', 'khint', `${P.minText}（现在 ${seated} 人）`)); if (P.bots && seated < P.MAX) box.append(B('加机器人', () => ask({ t: 'bot' }), 'link')); }
    else box.append(mk('p', 'khint', V.you >= 0 ? '等裁判开始' : '点座位旁边的 + 坐下'));
    if (V.you < 0 && seated < P.MAX && (seated <= 1 || V.phase !== 'seat')) box.append(B('坐下', () => ask({ t: 'sit', at: seated }), 'sitb'));
  }
  return out;
}
const feltNow = () => { let saved = null; try { saved = localStorage.getItem('kairos-felt2'); } catch {} return isD() && !saved ? '草绿' : felt; };   // 斗地主没自己选过桌布时用草绿（照设计图）
function paintFelt() { if (!el) return; const f = FELTS.find(x => x[0] === feltNow()) || FELTS[0]; el.style.setProperty('--felt', f[1]); el.style.setProperty('--felt2', f[2]); }
function drawFelt() {
  ui.fp.hidden = !feltOpen; if (!feltOpen) return;
  const row = mk('div', 'kswatch'); FELTS.forEach(([n, a, b]) => { const s = B('', () => { felt = n; try { localStorage.setItem('kairos-felt2', n); } catch {} paintFelt(); render(); }, 'sw' + (n === feltNow() ? ' on' : '')); s.style.background = `radial-gradient(circle at 50% 40%, ${b}, ${a})`; s.title = n; s.setAttribute('aria-label', '桌布：' + n); s.setAttribute('aria-pressed', n === feltNow()); const w = mk('label', 'swl'); w.append(s, mk('span', '', n)); row.append(w); });
  ui.fp.replaceChildren(mk('p', 'kl2', '桌布只改你自己看到的'), row);
}
function drawSettings(ref, G, live) {
  ui.set.hidden = !(ref && setOpen); if (ui.set.hidden) return;
  const c = V.cfg, row = (lab, ...k) => { const r = mk('div', 'krow'); r.append(mk('span', 'kl', lab), ...k); return r; };
  const seg = mk('div', 'kseg'); [['guandan', '掼蛋'], ['ddz', '斗地主'], ['mdz', '明暗斗地主'], ['uno', 'Uno'], ['rummy', '以色列麻将'], ['free', '自由出牌'], ...Object.keys(GMS).filter(k => GM(k)).map(k => [k, GM(k).title])].forEach(([m, t]) => { const b = B(t, () => ask({ t: 'cfg', mode: m }), V.mode === m ? 'on' : ''); b.disabled = live; seg.append(b); });
  const sel_ = (opts, val, f, dis) => { const s = mk('select'); opts.forEach(([v, t]) => s.add(new Option(t, v))); s.value = val; s.disabled = !!dis; s.onchange = () => f(s.value); return s; };
  const out = [row('玩法', seg)];
  const ppl = [...NET.peers.entries()].filter(([id]) => !isBot(id));
  if (ppl.length) { const who = sel_(ppl.map(([id, p]) => [id, p.name || '朋友']), ppl[0][0], () => {}); out.push(row('裁判', who, B('交给他', () => { setOpen = false; handoff(who.value); }, 'ghost'))); }
  if (isP()) { out.push(...GM().cfgUI(V, gmH())); if (!live && V.g.score.length) out.push(row('', B('分数清零', () => ask({ t: 'newmatch' }), 'ghost'))); }
  else if (V.mode === 'uno') {
    const ck = (k, t) => { const cb = mk('input'); cb.type = 'checkbox'; cb.checked = !!c[k]; cb.disabled = live; cb.onchange = () => ask({ t: 'cfg', [k]: cb.checked }); const l = mk('label', 'kcheck'); l.append(cb, t); return l; };
    out.push(mk('p', 'kl2', '2 到 10 人，随时坐下、离开、换位置；9 人以上自动用两副牌。'), row('玩法', ck('stack', '可以叠加 +2 / +4')), row('', ck('till', '摸到能出为止')));
    if (V.seats.length < UNO.MAX) out.push(row('机器人', B('加一个机器人', () => ask({ t: 'bot' }), 'ghost')));
    if (!live && V.uno.score.length) out.push(row('', B('分数清零', () => ask({ t: 'newmatch' }), 'ghost')));
  } else if (V.mode === 'rummy') {
    const cb = mk('input'); cb.type = 'checkbox'; cb.checked = c.open30 !== false; cb.disabled = live; cb.onchange = () => ask({ t: 'cfg', open30: cb.checked }); const l = mk('label', 'kcheck'); l.append(cb, '第一次出牌要满 30 分');
    const hb = mk('input'); hb.type = 'checkbox'; hb.checked = c.hint === true; hb.onchange = () => ask({ t: 'cfg', hint: hb.checked }); const hl = mk('label', 'kcheck'); hl.append(hb, '可以用「提示」按钮');
    out.push(mk('p', 'kl2', '一副 106 张（1–13 四种颜色各两张，加 2 张百搭），2 到 4 人，每人 14 张。有人出完后其他人接着打，按名次记分，多局累加。'), row('规则', l), row('', hl));
    if (!live && V.rummy.score.length) out.push(row('', B('分数清零', () => ask({ t: 'newmatch' }), 'ghost')));
  } else if (isMD()) {
    out.push(mk('p', 'kl2', '两副牌带王，五人，每人 21 张，留 3 张底牌。翻一张牌：第一副这张在谁手里谁是明地主（拿底牌先出），第二副这张在谁手里谁是暗地主（这张是万能牌）。两个地主对三个农民，简单输赢，分数多局累计。'));
    if (!live && V.ddz.score.length) out.push(row('', B('分数清零', () => ask({ t: 'newmatch' }), 'ghost')));
  } else if (V.mode === 'ddz') {
    out.push(mk('p', 'kl2', '一副牌带王，三人，每人 17 张，留 3 张底牌。叫地主后别人可以抢，抢地主、炸弹、王炸、春天各 ×2，分数多局累计。'));
    if (!live && V.ddz.score.length) out.push(row('', B('分数清零', () => ask({ t: 'newmatch' }), 'ghost')));
  } else if (G) {
    out.push(mk('p', 'kl2', '两副牌带王，四人，对面坐的是一队。从 2 打到 A，打 A 要头游且对家不是末游，三次不过回到 2。'));
    if (!live) out.push(row('', B('重新开始一场（回到 2）', () => ask({ t: 'newmatch' }), 'ghost')));
  } else {
    const cb = mk('input'); cb.type = 'checkbox'; cb.checked = c.jokers; cb.disabled = live; cb.onchange = () => ask({ t: 'cfg', jokers: cb.checked });
    const jl = mk('label', 'kcheck'); jl.append(cb, '带大小王');
    out.push(row('副数', sel_([1, 2, 3, 4].map(x => [x, x + ' 副']), c.decks, v => ask({ t: 'cfg', decks: +v }), live), jl),
      row('人数', sel_([2, 3, 4, 5, 6].map(x => [x, x + ' 人']), c.n, v => ask({ t: 'cfg', n: +v }), live)),
      row('级牌', sel_(CARDS.LEVELS.map(x => [x, x]), c.lv, v => ask({ t: 'cfg', lv: v }))));
  }
  if (!live && V.king?.length) out.push(row('今晚', B('今晚游戏之王积分清零', () => ask({ t: 'kingclear' }), 'ghost')));
  if (live) out.push(row('', B(isP() ? '重新开始' : '重新发牌', () => { setOpen = false; ask({ t: 'deal' }); }, 'ghost'), B('取消这一局', () => { setOpen = false; ask({ t: 'end' }); }, 'ghost')));
  ui.set.replaceChildren(...out);
}
function drawHand() {
  ui.hand.classList.toggle('pgh', isP());
  if (isP()) { ui.hand.classList.remove('two', 'dealing'); ui.hand.replaceChildren(GM().panel(V, gmH())); const slot = ui.hand.querySelector('.pgmeslot'); if (slot && meSeat) slot.append(meSeat); return; }   // 狼人杀：自己的头像放进身份卡里
  const live = LIVE.includes(V.phase), uok = isU() && V.turn === V.you && V.you >= 0 ? new Set(UNO.playable(V)) : null, ok = V.need ? new Set(V.need.ok) : uok;
  ui.hand.replaceChildren(...order.map((id, i) => { const e = cardEl(id); if (sel.has(id)) e.classList.add('on'); if (ok && !ok.has(id)) e.classList.add('dim'); if (D && i >= D.mine) e.classList.add('hid'); if (newIds.has(id)) e.classList.add('fresh'); return e; }));
  ui.hand.classList.toggle('dealing', !!D);
  if (V.you < 0) ui.hand.append(mk('p', 'knote2', isU() ? (V.seats.length >= UNO.MAX ? '座位满了，你在旁观' : live ? '点座位旁边的 + 加入，会发 7 张牌' : '点座位旁边的 + 坐下') : V.phase === 'seat' ? '点桌上的空位坐下' : !live ? (V.seats.some(x => !x) ? '点桌上的空位坐下' : '你在旁观，座位满了') : '你在旁观，这一局打完、有空位就能坐下' + (iAmRef() ? '；也可以在设置里取消这一局' : '')));
  layoutHand();
}
function layoutHand() {
  if (!shown || !ui.hand) return;
  const cs = [...ui.hand.querySelectorAll('.pk')]; if (!cs.length) return;
  const W = ui.hand.clientWidth, cw = cs[0].offsetWidth || 64, ch = cs[0].offsetHeight || 94, L = cs.length;
  /* 牌太挤（多半是手机上打掼蛋）就分两行：前一半在上排，露出上半截的点数 */
  const rm = isR(), two = rm ? L > 1 && (W - cw - 8) / (L - 1) < cw * .8 : L >= 12 && (W - cw - 8) / (L - 1) < cw * .36, per = two ? Math.ceil(L / 2) : L, up = Math.round(rm ? ch + 8 : ch * .52);   /* 以色列麻将的牌数字在中间，不叠着放，放不下就分两行、两行都整张露出来 */
  ui.hand.classList.toggle('two', two); ui.hand.style.setProperty('--up', up + 'px');
  const step = per > 1 ? Math.min(cw * (rm ? 1.1 : .6), (W - cw - 8) / (per - 1)) : 0, x0 = Math.max(4, (W - cw - step * (per - 1)) / 2);
  lay = { x0, step, cw, ch, per, two, up }; const pos = new Map(order.map((id, i) => [id, i]));
  const last = drag?.moved ? Math.max(...drag.g.map(id => pos.get(id) ?? -1)) : Infinity;   // 拖动时右边的牌让开一点，像 hover 一样
  cs.forEach((e, k) => { const i = pos.get(+e.dataset.id) ?? k, top = two && i < per, j = two && !top ? i - per : i; e.style.left = x0 + j * step + 'px'; e.style.bottom = top ? 4 + up + 'px' : ''; e.style.zIndex = i + 1; e.classList.toggle('pushr', i > last && (!two || (i < per) === (last < per))); });
}
const picked = () => order.filter(x => sel.has(x));
/* 提示：选中一手能出的牌，再点换下一种；没有能出的就说一声 */
function hintBtn() {
  return B('提示', () => {
    let l;
    if (isU()) { const ok = UNO.playable(V), best = UNO.decide(V); l = (best && best.t === 'play' ? [best.c, ...ok.filter(x => x !== best.c)] : ok).map(x => [x]); }
    else l = isD() ? DZ(V.mode).hints(V) : window.BOT ? BOT.hints(V) : [];
    if (!l.length) { api.toast(isU() ? '没有能出的牌，点「摸一张」' : '没有能压过的牌，点「不出」'); return; }
    const c = l[hintI++ % l.length]; sel.clear(); c.forEach(x => sel.add(x)); choice = null; colPick = false;
    ui.hand.querySelectorAll('.pk').forEach(e => e.classList.toggle('on', sel.has(+e.dataset.id))); sfx('pick');
    drawAct(); drawTools(LIVE.includes(V.phase));
  }, 'ghost');
}
/* 出牌区：只在轮到自己时出现；掼蛋里实时显示选中的是什么牌型 */
function drawAct() {
  ui.what.textContent = ''; ui.what.className = 'kwhat2';
  const G = V.mode === 'guandan', myTurn = V.phase === 'play' && V.you >= 0 && V.turn === V.you, out = [];
  const ts = V.phase === 'play' || V.phase === 'bid' ? V.seats[V.turn] : null;
  if (ts && !ts.on && !ts.bot) {   // 轮到的人离线了：裁判可以换机器人（Uno 里也能请离），其他人知道在等谁
    out.push(mk('span', 'kwhat bad', iAmRef() ? `轮到${ts.name}，但他离线了` : `轮到${ts.name}，他离线了，等他回来或裁判换机器人`));
    if (iAmRef()) { out.push(B('换机器人', () => ask({ t: 'bot', s: V.turn }), 'primary')); if (isU()) out.push(B('请离', () => ask({ t: 'kick', s: V.turn }), 'ghost')); }
    ui.act.replaceChildren(...out); ui.act.classList.add('on'); return;
  }
  if (V.you >= 0 && V.seats[V.you]?.auto && LIVE.includes(V.phase)) {   // 托管中：只留「取消托管」
    out.push(mk('span', 'kwhat', '机器人正在帮你出牌'), B('取消托管', () => ask({ t: 'auto', on: false }), 'primary'));
    ui.act.replaceChildren(...out); ui.act.classList.add('on'); return;
  }
  if (isP()) { out.push(...GM().actions(V, gmH())); ui.act.replaceChildren(...out); ui.act.classList.toggle('on', out.length > 0); return; }
  if (isU()) return unoAct(myTurn, out);
  if (isR()) return rAct(out);
  if (isD() && V.phase === 'bid') {   // 叫地主、抢地主
    const z = V.ddz, rob = z.caller >= 0;
    if (V.you >= 0 && V.turn === V.you) out.push(mk('span', 'kwhat', rob ? (z.final ? '最后一次机会：抢不抢？' : '有人叫地主了，抢不抢？') : '叫不叫地主？'), B(rob ? '不抢' : '不叫', () => ask({ t: 'bid', yes: false })), B(rob ? '抢地主' : '叫地主', () => ask({ t: 'bid', yes: true }), 'primary'));
    else if (V.seats[V.turn]) ui.what.textContent = `等${V.seats[V.turn].name}${rob ? '抢' : '叫'}地主`;
    ui.act.replaceChildren(...out); ui.act.classList.toggle('on', out.length > 0); return;
  }
  if (V.need) {
    const one = picked(), okc = one.length === 1 && V.need.ok.includes(one[0]), to = V.need.to >= 0 ? V.seats[V.need.to]?.name : '';
    out.push(mk('span', 'kwhat', V.need.t === 'trib' ? `选一张最大的牌进贡${to ? '给 ' + to : ''}` : `选一张 10 以下的牌还给 ${to}`));
    const b = B(V.need.t === 'trib' ? '进贡' : '还贡', () => ask({ t: V.need.t, c: one[0] }), 'primary'); b.disabled = !okc; out.push(b);
  } else if (myTurn) {
    if (choice) {
      out.push(mk('span', 'kwhat', '按哪种牌型出？'), ...choice.map(x => B(x.name, () => { ask({ t: 'play', c: picked(), k: x.type }); choice = null; }, 'primary')), B('取消', () => { choice = null; drawAct(); }, 'ghost'));
    } else {
      let what = '', can = sel.size > 0, list = [];
      if ((G || isD()) && sel.size) {
        const all = isD() ? DZ(V.mode).analyze(picked(), V.ddz?.iDark ? V.ddz.wild : null) : CARDS.analyze(picked(), V.cfg.lv), top = V.top && V.top.seat !== V.you ? V.topCombo : null; list = all.filter(x => (isD() ? DZ(V.mode).beats : CARDS.beats)(x, top));
        what = !all.length ? '不成牌型' : !list.length ? `压不过${V.top?.name ? '上一手' + V.top.name : ''}` : list.map(x => x.name).join(' 或 '); can = list.length > 0;
      }
      const pass = B(isD() ? '不要' : '不出', () => ask({ t: 'pass' })); pass.disabled = !V.top || V.top.seat === V.you;
      const play = B('出牌', () => { if (list.length > 1) { choice = list; drawAct(); } else ask({ t: 'play', c: picked(), k: list[0]?.type }); }, 'primary'); play.disabled = !can;
      out.push(mk('span', 'kwhat' + ((G || isD()) && sel.size && !can ? ' bad' : ''), what)); if (isD()) out.push(pass, hintBtn(), play); else { if (G) out.push(hintBtn()); out.push(pass, play); }
    }
  }
  ui.act.replaceChildren(...out); ui.act.classList.toggle('on', out.length > 0);
}
function unoAct(myTurn, out) {
  const u = V.uno, due = u.due, me = V.you;
  if (V.phase === 'play' && due && !due.called && due.s >= 0) {
    if (due.s === me) out.push(B('Uno!', () => ask({ t: 'uno' }), 'primary uno'));
    else if (me >= 0) out.push(B(`抓 ${V.seats[due.s]?.name} 没喊 Uno`, () => ask({ t: 'catch' }), 'ghost'));
  }
  if (myTurn) {
    const one = picked(), ok = UNO.playable(V), c = one.length === 1 && ok.includes(one[0]) ? one[0] : -1, wild = c >= 0 && UNO.info(c).c < 0;
    const send = col => { ask({ t: 'play', c, col, uno: unoCall }); sel.clear(); colPick = false; unoCall = false; };
    if (colPick && wild) {
      out.push(mk('span', 'kwhat', '换成什么颜色？'), ...UNO.COL.map((n, i) => { const b = B(n, () => send(i), 'ucolb'); b.prepend(UNO.swatch(i)); return b; }), B('取消', () => { colPick = false; drawAct(); }, 'ghost'));
    } else {
      out.push(mk('span', 'kwhat' + (one.length && c < 0 ? ' bad' : ''), u.drawn >= 0 ? '刚摸到的这张能出' : u.pend ? (ok.length ? `要摸 ${u.pend.n} 张，或者接着压` : `要摸 ${u.pend.n} 张`) : !one.length ? (ok.length ? '轮到你了，选一张牌' : '没有能出的牌，摸一张') : c < 0 ? '这张出不了' : ''));
      if (V.hand.length === 2) { const k = B('喊 Uno', () => { unoCall = !unoCall; drawAct(); }, unoCall ? 'uno on' : 'uno'); k.setAttribute('aria-pressed', unoCall); out.splice(out.length - 1, 0, k); }
      out.push(hintBtn());
      if (u.drawn >= 0) out.push(B('不出', () => ask({ t: 'pass' })));
      else out.push(B(u.pend ? `摸 ${u.pend.n} 张` : '摸一张', () => ask({ t: 'draw' })));
      const p = B('出牌', () => { if (wild) { colPick = true; drawAct(); } else send(); }, 'primary'); p.disabled = c < 0; out.push(p);
    }
  }
  ui.act.replaceChildren(...out); ui.act.classList.toggle('on', out.length > 0);
}
function drawTools(live) {
  const lv = V.cfg.lv, has = order.length > 0, b = [];
  if (has && isU()) b.push(B('按颜色', () => { order = UNO.sortColor(order); drawHand(); }, 'link'), B('按数字', () => { order = UNO.sortNum(order); drawHand(); }, 'link'));
  else if (has && isR()) b.push(B('按颜色', () => { order = RUMMY.sortColor(order); drawHand(); }, 'link'), B('按数字', () => { order = RUMMY.sortNum(order); drawHand(); }, 'link'));
  else if (has) {
    b.push(B('按大小', () => { order = CARDS.sortPower(order, lv); drawHand(); }, 'link'), B('按花色', () => { order = CARDS.sortSuit(order, lv); drawHand(); }, 'link'));
    const g = B('理成一组', () => { const p = picked(); order = [...p, ...order.filter(x => !sel.has(x))]; sel.clear(); drawHand(); drawAct(); drawTools(live); }, 'link'); g.disabled = !sel.size; g.title = '把选中的牌放到最左边'; b.push(g);
    if (sel.size) b.push(B(`取消选择（${sel.size}）`, () => { sel.clear(); drawHand(); drawAct(); drawTools(live); }, 'link'));
  }
  b.push(mk('span', 'grow'));
  if (V.you >= 0 && (!live || isU() || isP())) b.push(B(live ? '离开牌局' : '离座', () => ask({ t: 'stand' }), 'link kleave'));
  if (V.you >= 0 && !live && V.seats[V.you]?.auto) b.push(B('取消托管', () => ask({ t: 'auto', on: false }), 'link'));   // 托管放最右下角，离「取消选择」远一点
  if (V.you >= 0 && live && !V.seats[V.you]?.auto && (!isP() || GM().bots)) { const a = B('托管', () => ask({ t: 'auto', on: true }), 'link'); a.title = '让机器人替你出牌，随时可以取消'; b.push(a); }
  ui.tools.replaceChildren(...b);
}
/* 点牌选中；按住左右拖动换位置（选中的几张一起拖） */
function handInput() {
  const h = ui.hand;
  h.addEventListener('click', e => { if (!isR() || !myRTurn() || !W || document.elementFromPoint(e.clientX, e.clientY)?.closest('.pk')) return; if ([...sel].some(id => W.table.some(t => t.includes(id)))) rMove('hand'); });   // 点手牌区空白：选中的牌放回手里
  h.onpointerdown = e => { const c = e.target.closest('.pk'); if (!c || e.button > 0) return; drag = { id: +c.dataset.id, x: e.clientX, moved: false }; h.setPointerCapture(e.pointerId); };
  h.onpointermove = e => {
    if (!drag) return;
    if (isR() && myRTurn() && !drag.ext && e.clientY < h.getBoundingClientRect().top - 12) { drag.ext = true; drag.moved = true; drag.g = sel.has(drag.id) ? [...sel] : [drag.id]; h.classList.remove('dragging'); ghostStart(drag.g, e.clientX, e.clientY); }   // 以色列麻将：拖出手牌区就是往桌上放
    if (drag.ext) { ghostMove(e.clientX, e.clientY); return; }
    if (!drag.moved) { if (Math.abs(e.clientX - drag.x) < 10) return; drag.moved = true; drag.g = sel.has(drag.id) ? picked() : [drag.id]; h.classList.add('dragging'); h.querySelectorAll('.pk').forEach(e => e.classList.toggle('drag', drag.g.includes(+e.dataset.id))); layoutHand(); }
    const rest = order.filter(x => !drag.g.includes(x)), r = h.getBoundingClientRect(), zk = zoomOf();
    const col = Math.round(((e.clientX - r.left) / zk - lay.x0 - lay.cw / 2) / (lay.step || 1)) - (drag.g.length - 1) / 2 | 0, row = lay.two && (e.clientY - r.top) / zk < r.height / zk - 4 - lay.ch ? 0 : 1;
    const k = Math.max(0, Math.min(rest.length, lay.two ? (row ? lay.per + col : Math.min(col, lay.per - 1)) : col));
    const next = [...rest.slice(0, k), ...drag.g, ...rest.slice(k)]; if (next.join() !== order.join()) { order = next; layoutHand(); }   // 只挪位置，牌会滑过去，不重画
  };
  h.onpointerup = h.onpointercancel = e => {
    if (!drag) return; const d = drag; drag = null; h.classList.remove('dragging'); if (d.ext) { ghostDrop(d.g, e.clientX, e.clientY); return; } if (d.moved) drawHand();
    if (!d.moved && e.type === 'pointerup') {
      if (V?.need || isU()) { const had = sel.has(d.id); sel.clear(); if (!had) sel.add(d.id); colPick = false; } else sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id);
      sfx(sel.has(d.id) ? 'pick' : 'drop');
      choice = null; ui.hand.querySelectorAll('.pk').forEach(e => e.classList.toggle('on', sel.has(+e.dataset.id)));   // 只改选中状态，不重画手牌，右边的牌不会抖
      drawAct(); drawTools(LIVE.includes(V.phase));
    }
  };
}

/* ================= 以色列麻将：自己这一轮在本地随便摆（W），点「完成」才交给裁判检查 ================= */
let prevH = null, newIds = new Set(), newTm = 0, W = null, wkT = 0, wkLast = 0, rdrag = null, gh = null;
const myRTurn = () => isR() && V.phase === 'play' && V.you >= 0 && V.turn === V.you && !V.seats[V.you]?.auto;
function ensureW() { if (!W) W = { gid: V.gid, base: JSON.stringify(V.rummy.table), table: V.rummy.table.map(t => t.slice()) }; }
/* 手牌顺序去掉已经摆到桌上的，新回来的排在后面 */
function syncOrder() {
  const placed = W ? new Set(W.table.flat()) : new Set(), h = V.hand.filter(x => !placed.has(x)), hs = new Set(h), keep = order.filter(x => hs.has(x));
  order = [...keep, ...RUMMY.sortColor(h.filter(x => !keep.includes(x)))];
}
/* 把牌放到某一组（序号）、新的一组（'new'）或放回手里（'hand'，只有这一轮从手里拿出来的才能放回） */
function rMove(to, ids) {
  if (!myRTurn()) return; ids = (ids || [...sel]).filter(Number.isInteger); if (!ids.length) return;
  ensureW(); const base = new Set(V.rummy.table.flat()), hand = new Set(V.hand);
  if (to === 'hand') { const back = ids.filter(id => !base.has(id)); if (back.length < ids.length) api.toast('桌上原有的牌不能拿回手里'); ids = back; if (!ids.length) { sel.clear(); render(); return; } }
  ids = ids.filter(id => hand.has(id) || base.has(id)); const mv = new Set(ids);
  W.table = W.table.map(t => t.filter(id => !mv.has(id)));
  if (to === 'new') W.table.push(ids.slice()); else if (to !== 'hand' && W.table[+to]) W.table[+to].push(...ids);
  W.table = W.table.filter(t => t.length).map(RUMMY.tidy);
  sel.clear(); syncOrder(); sfx('drop'); sendWork(); render();
}
/* 摆的过程发给裁判，其他人能看到（最多 0.35 秒一次） */
function sendWork() {
  clearTimeout(wkT); const go = () => { wkLast = Date.now(); if (W && myRTurn()) ask({ t: 'rwork', table: W.table }); }, w = 350 - (Date.now() - wkLast);
  if (w > 0) wkT = setTimeout(go, w); else go();
}
function rReset() { const had = !!W; W = null; sel.clear(); syncOrder(); if (had && myRTurn()) ask({ t: 'rwork', table: V.rummy.table }); render(); }
function rHint() {
  const d = RUMMY.decide(V);
  if (!d || d.t !== 'rdone') { api.toast(V.rummy.opened[V.you] || !V.rummy.open30 ? '没找到能直接出的牌，可以试试拆桌上的组，或者摸一张' : '手里凑不够 30 分，摸一张吧'); return; }
  W = { gid: V.gid, base: JSON.stringify(V.rummy.table), table: d.table.map(t => t.slice()) }; sel.clear(); syncOrder(); sfx('pick'); sendWork(); render();
}
/* 桌面：一组一行小方块；轮到自己时多一个「新的一组」；红框是还不成立的组 */
function rTable() {
  const R = V.rummy, mine = myRTurn(), t = mine && W ? W.table : R.work ? R.work.table : R.table, box = mk('div', 'rtable' + (mine ? ' mine' : ''));
  if (R.work && !mine) box.append(mk('p', 'rcap', `${V.seats[R.work.seat]?.name || ''}正在摆牌…`));
  const base = new Set(R.table.flat()), fresh = new Set(mine && W ? [] : R.work ? R.work.table.flat().filter(id => !base.has(id)) : R.fresh);
  t.forEach((g, i) => {
    const row = mk('div', 'rset' + (RUMMY.judge(g) ? '' : ' bad')); row.dataset.k = i;
    g.forEach(id => { const e = RUMMY.face(id); if (sel.has(id)) e.classList.add('on'); if (fresh.has(id) || (mine && W && !base.has(id))) e.classList.add('new'); row.append(e); });
    box.append(row);
  });
  const old = el.querySelector('.rtable'), st = old ? old.scrollTop : 0; if (st) queueMicrotask(() => { box.scrollTop = st; });   /* 重画时保持滚动位置 */
  box.addEventListener('scroll', () => box.classList.toggle('more', box.scrollTop + box.clientHeight < box.scrollHeight - 4), { passive: true }); queueMicrotask(() => box.classList.toggle('more', box.scrollTop + box.clientHeight < box.scrollHeight - 4));
  if (mine) { const nw = mk('div', 'rset rnew', '＋ 新的一组'); nw.dataset.k = 'new'; box.append(nw); }
  else if (!t.length) box.append(mk('p', 'rcap', '桌上还没有牌'));
  return box;
}
function rAct(out) {
  const R = V.rummy, me = V.you, done = () => { ui.act.replaceChildren(...out); ui.act.classList.toggle('on', out.length > 0); };
  if (!myRTurn()) { if (V.phase === 'play' && me >= 0 && V.seats[V.turn]) ui.what.textContent = `等${V.seats[V.turn].name}出牌`; return done(); }
  const res = W ? RUMMY.check(R.table, W.table, V.hand, R.opened[me], R.open30) : null, first = !R.opened[me] && R.open30;
  const what = !W ? (first ? '第一次出牌要凑满 30 分' : '摆好后点「完成」') : res.err || `出 ${res.extra.length} 张` + (first ? `，${res.value} 分` : '') + '，可以完成了';
  ui.what.textContent = el.clientWidth < 640 && res?.err ? what.split('：')[0] : what; ui.what.classList.toggle('bad', !!res?.err);   /* 说明文字放在最下面一排的空位里 */
  const base = new Set(R.table.flat()); if (sel.size && [...sel].some(id => W && !base.has(id) && W.table.some(t => t.includes(id)))) out.push(B('放回手里', () => rMove('hand'), 'ghost'));
  else if (V.cfg.hint === true) out.push(B('提示', rHint, 'ghost'));   // 裁判在设置里打开才有
  if (sel.size) out.push(B('新的一组', () => rMove('new'), 'ghost'));
  if (W) out.push(B('撤回本轮', rReset, 'ghost'));
  out.push(B(R.pool ? '摸一张' : '不出', () => { W = null; sel.clear(); ask({ t: 'rdraw' }); }));
  const ok = B('完成', () => ask({ t: 'rdone', table: W.table }), 'primary'); ok.disabled = !W || !!res?.err; out.push(ok);
  done();
}
/* 桌上的牌：点选、拖动；手里有选中的牌时点某一组就放进去，点空白处或「新的一组」也行 */
function feltInput() {
  const f = ui.felt;
  f.addEventListener('pointerdown', e => { if (!isR() || !myRTurn()) return; const t = e.target.closest('.rtable .pk'); if (!t || e.button > 0) return; rdrag = { id: +t.dataset.id, x: e.clientX, y: e.clientY, moved: false }; f.setPointerCapture(e.pointerId); });
  f.addEventListener('pointermove', e => {
    if (!rdrag) return;
    if (!rdrag.moved) { if (Math.hypot(e.clientX - rdrag.x, e.clientY - rdrag.y) < 8) return; rdrag.moved = true; rdrag.g = sel.has(rdrag.id) ? [...sel] : [rdrag.id]; ghostStart(rdrag.g, e.clientX, e.clientY); }
    ghostMove(e.clientX, e.clientY);
  });
  const up = e => {
    if (!rdrag) return; const d = rdrag; rdrag = null;
    if (d.moved) { if (e.type === 'pointerup') ghostDrop(d.g, e.clientX, e.clientY); else { gh?.remove(); gh = null; render(); drawHand(); } return; }
    if (e.type !== 'pointerup') return;
    const hand = new Set(V.hand), base = new Set(V.rummy.table.flat()), row = e.target.closest?.('.rset') || document.elementFromPoint(e.clientX, e.clientY)?.closest('.rset');
    const fromHand = [...sel].some(id => hand.has(id) && !base.has(id) && !(W && W.table.some(t => t.includes(id))));
    if (fromHand && row && !row.querySelector(`.pk[data-id="${d.id}"]`)?.classList.contains('on')) { rMove(row.dataset.k); return; }   // 手里选了牌，点桌上的组 = 放进去
    ensureW(); sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); sfx(sel.has(d.id) ? 'pick' : 'drop'); render();
  };
  f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
  f.addEventListener('click', e => {
    if (e.target.closest('.pk, button, a, input, select, label, .seat, .kset, .pc, .kh, .ksay')) return;
    const row = e.target.closest('.rset'); if (isR() && myRTurn() && row && sel.size) return rMove(row.dataset.k);
    if (!row && sel.size) { sel.clear(); sfx('drop'); render(); }   /* 点桌面空白处：取消选择（各种玩法都一样） */
  });
}
function ghostStart(ids, x, y) {
  gh?.remove(); gh = mk('div', 'rghost'); ids.forEach(id => { gh.append(RUMMY.face(id)); el.querySelectorAll(`.hand .pk[data-id="${id}"], .rtable .pk[data-id="${id}"]`).forEach(e => e.classList.add('lift')); });
  ui.fx.append(gh); ghostMove(x, y);
}
/* 松手的位置放到哪：手牌区 → 手里；离某一组 28px 内 → 那一组；桌面其他地方 → 新的一组 */
function dropAt(x, y) {
  const t = document.elementFromPoint(x, y); if (!t || !el.contains(t)) return null;
  if (t.closest('.hand, .kfoot')) return 'hand';
  let best = null, bd = 28;
  el.querySelectorAll('.rtable .rset:not(.rnew)').forEach(r => { const b = r.getBoundingClientRect(), d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)); if (d < bd) { bd = d; best = r; } });
  if (best) return best.dataset.k;
  return ui.felt.contains(t) && !t.closest('.seat, button, .kpill') ? 'new' : null;
}
function ghostMove(x, y) {
  if (!gh) return; const a = el.getBoundingClientRect(), k = a.width / (el.offsetWidth || 1) || 1; gh.style.left = (x - a.left) / k - 17 + 'px'; gh.style.top = (y - a.top) / k - 30 + 'px';
  const tb = el.querySelector('.rtable'), r = tb?.getBoundingClientRect(); if (r && x > r.left && x < r.right) { if (y > r.bottom - 34 && y < r.bottom + 10) tb.scrollTop += 14; else if (y < r.top + 30 && y > r.top - 10) tb.scrollTop -= 14; }   /* 拖到桌面上下边缘自动滚 */
  const to = dropAt(x, y); el.querySelectorAll('.rset.hov, .rtable.hov').forEach(e => e.classList.remove('hov'));
  if (to === 'new') el.querySelector('.rtable .rnew')?.classList.add('hov'); else if (to != null && to !== 'hand') el.querySelector(`.rtable .rset[data-k="${to}"]`)?.classList.add('hov');
}
function ghostDrop(ids, x, y) {
  gh?.remove(); gh = null; const to = dropAt(x, y);
  if (to != null) return rMove(to, ids);
  render(); drawHand();
}

/* ================= 音效：浏览器现场合成，不用音频文件 ================= */
let sfxOn = (() => { try { return localStorage.getItem('kairos-sfx') !== '0'; } catch { return true; } })(), AC = null, NOISE = null, lastDeal = 0;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate * .6 | 0; NOISE = AC.createBuffer(1, n, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } catch { AC = null; return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
/* 一小段噪声：纸牌摩擦、拍桌都是噪声，只是频率和长短不同 */
function hiss(t, dur, f, q, vol, type = 'bandpass') {
  const a = AC, n = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
  n.buffer = NOISE; n.playbackRate.value = .9 + Math.random() * .2; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  n.connect(fl).connect(g).connect(a.destination); n.start(t, Math.random() * .4, dur + .02);
}
function knock(t, f, dur, vol) {
  const a = AC, o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
function tone(t, f, dur, vol, f2) {
  const a = AC, o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
const SFX = {
  pick: t => { hiss(t, .03, 3400, 1.4, .2); knock(t, 900, .025, .05); },                 // 选中：清脆一下
  drop: t => hiss(t, .03, 2200, 1.4, .13),
  whoosh: t => hiss(t, .32, 2400, .6, .1),
  splat: t => { hiss(t, .18, 700, .5, .55, 'lowpass'); knock(t, 80, .14, .35); hiss(t + .02, .08, 2600, 1, .12); },                                                  // 放下：低一点
  play: t => { hiss(t, .09, 1500, .7, .38, 'lowpass'); hiss(t, .04, 3800, 1, .12); knock(t, 140, .09, .22); },   // 出牌拍在桌上
  pass: t => { knock(t, 210, .07, .16); knock(t + .11, 190, .07, .12); },                  // 不出：敲两下桌子
  deal: t => hiss(t, .045, 3600 + Math.random() * 1600, 1.6, .11),                          // 发一张
  riffle: (t, span = .42) => { for (let i = 0; i < 24; i++) hiss(t + i * span / 24 + Math.random() * .008, .022, 2400 + Math.random() * 1800, 1.5, .07 + Math.random() * .06); },
  dice: t => { for (let i = 0; i < 7; i++) { const u = t + i * .07 + Math.random() * .02; knock(u, 480 + Math.random() * 420, .03, .12); hiss(u, .025, 3000, 1.5, .08); } knock(t + .56, 250, .09, .26); hiss(t + .56, .05, 1700, 1, .16); },   // 骰子在桌上滚几下再停住
  hop: (t, n = 1) => { for (let i = 0; i < Math.min(n, 8); i++) knock(t + i * .16, 620 + i * 30, .045, .14); },   // 飞机一格一格走
  jump: t => { knock(t, 520, .05, .15); knock(t + .12, 820, .06, .15); },
  fly: t => { hiss(t, .75, 1900, .5, .15); tone(t, 320, .65, .05, 980); },   // 飞过去：呼的一声往上扬
  turn: t => { [[1047, 0], [1319, .09], [1568, .18]].forEach(([f, d]) => { tone(t + d, f, .22, .1); tone(t + d, f * 4, .06, .025); knock(t + d, f * .5, .03, .03); }); },   // 轮到你：木琴三连音，轻快不刺耳
  square: t => { hiss(t, .06, 900, .8, .2, 'lowpass'); knock(t, 120, .06, .14); },          // 理齐牌堆
};
function sfx(name, ...a) { if (!sfxOn || !ac() || AC.state !== 'running') return; try { SFX[name](AC.currentTime + .005, ...a); } catch {} }

/* ================= 动效：洗牌、发牌（只在窗口展开时播放） ================= */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let D = null, dealSeq = 0, plSeen = null, plGid = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
function rel(node) { const a = el.getBoundingClientRect(), b = node.getBoundingClientRect(), k = a.width / (el.offsetWidth || 1) || 1; return { x: (b.left - a.left) / k, y: (b.top - a.top) / k, w: b.width / k, h: b.height / k }; }
function backAt(x, y, host = ui.fx) { const b = isU() ? UNO.back() : isR() ? RUMMY.back() : CARDS.back(); b.style.left = x + 'px'; b.style.top = y + 'px'; host.append(b); return b; }
function pile(x, y, n) { const p = mk('div', 'kpile'); p.style.left = x + 'px'; p.style.top = y + 'px'; for (let i = 0; i < n; i++) backAt(-i * .7, -i * 1.1, p); ui.fx.append(p); return p; }
function stopDeal() { if (!D && !ui.fx?.childElementCount) return; dealSeq++; D = null; ui.fx?.replaceChildren(); if (V) render(); }
async function dealShow(v) {
  const my = ++dealSeq, alive = () => my === dealSeq && D;
  ui.fx.replaceChildren();
  const seats = v.seats.map((x, i) => x ? i : -1).filter(i => i >= 0);
  D = { gid: v.gid, got: {}, mine: 0 }; seats.forEach(i => { D.got[i] = 0; });
  render();
  const f = rel(ui.felt), probe = backAt(0, 0), cw = probe.offsetWidth, ch = probe.offsetHeight; probe.remove();
  const cx = f.x + f.w / 2 - cw / 2, cy = f.y + f.h / 2 - ch / 2 - 6, sp = cw * .66;
  /* 洗牌：牌堆分成两半向两边掀开，再一张张交错落回中间，洗两遍后理齐 */
  const mid = pile(cx, cy, 1); mid.style.opacity = 0;
  for (let round = 0; round < 2; round++) {
    const L = pile(cx, cy, 4), Rr = pile(cx, cy, 4), o = { duration: 230, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' };
    L.animate([{ transform: 'none' }, { transform: `translate(${-sp}px,4px) rotate(-8deg)` }], o);
    Rr.animate([{ transform: 'none' }, { transform: `translate(${sp}px,4px) rotate(8deg)` }], o);
    await wait(240); if (!alive()) return;
    sfx('riffle');
    for (let i = 0; i < 12; i++) {
      const l = i % 2 === 0, c = backAt(cx + (l ? -sp : sp), cy + 4);
      c.animate([{ transform: `rotate(${l ? -8 : 8}deg)` }, { transform: `translate(${l ? sp : -sp}px,-4px) rotate(0deg)` }], { duration: 120, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { c.remove(); mid.style.opacity = 1; };
      await wait(34); if (!alive()) return;
    }
    const back = { duration: 160, easing: 'ease-in', fill: 'forwards' };
    L.animate([{ transform: `translate(${-sp}px,4px) rotate(-8deg)` }, { transform: 'none', opacity: 0 }], back);
    Rr.animate([{ transform: `translate(${sp}px,4px) rotate(8deg)` }, { transform: 'none', opacity: 0 }], back);
    await wait(170); L.remove(); Rr.remove(); if (!alive()) return;
  }
  mid.replaceChildren(); for (let i = 0; i < 4; i++) backAt(-i * .7, -i * 1.1, mid);
  sfx('square'); mid.animate([{ transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
  await wait(260); if (!alive()) return;
  /* 发牌：从自己左手边开始一圈一圈发；自己的牌落进手牌的位置再翻开 */
  const n = v.seats.length, view0 = v.you >= 0 ? v.you : 0, ring = seats.slice().sort((a, b) => ((a - view0 + n - 1) % n) - ((b - view0 + n - 1) % n));
  const need = {}; seats.forEach(i => { need[i] = i === v.you ? v.hand.length : v.seats[i].n; });
  const seq = []; for (let k = 0; seq.length < seats.reduce((a, i) => a + need[i], 0); k++) ring.forEach(i => { if (k < need[i]) seq.push(i); });
  const gap = Math.max(14, Math.min(60, 1900 / seq.length)); let mineSent = 0;
  for (const st of seq) {
    if (!alive()) return;
    let tx, ty, sc = .42, idx = -1;
    if (st === v.you) {
      idx = mineSent++; const he = ui.hand.querySelectorAll('.pk')[idx]; if (he) { const q = rel(he); tx = q.x; ty = q.y; } else { const h = rel(ui.hand); tx = h.x + lay.x0 + idx * lay.step; ty = h.y + h.h - 4 - ch; } sc = 1;
    } else {
      const a = seatEls.get(V.seats[st]?.id)?.querySelector('.av'); if (!a) { D.got[st]++; continue; }
      const r2 = rel(a); tx = r2.x + r2.w / 2 - cw / 2; ty = r2.y + r2.h / 2 - ch / 2;
    }
    const c = backAt(cx, cy), rot = (Math.random() - .5) * 30;
    const an = c.animate([{ transform: 'none' }, { transform: `translate(${tx - cx}px,${ty - cy}px) rotate(${st === v.you ? 0 : rot}deg) scale(${sc})`, opacity: st === v.you ? 1 : .2 }], { duration: 300, easing: 'cubic-bezier(.25,.7,.35,1)', fill: 'forwards' });
    an.onfinish = () => {
      c.remove(); if (!alive()) return; D.got[st]++;
      const b = seatEls.get(V.seats[st]?.id)?.querySelector('.cnt b'); if (b) b.textContent = D.got[st];
      if (idx >= 0) { D.mine = idx + 1; const e = ui.hand.querySelectorAll('.pk')[idx]; if (e) { e.classList.remove('hid'); e.classList.add('flip'); } }
    };
    const now = performance.now(); if (now - lastDeal > 42) { lastDeal = now; sfx('deal'); }
    await wait(gap);
  }
  await wait(340); if (!alive()) return;
  mid.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.8)' }], { duration: 200, fill: 'forwards' });
  await wait(210); if (my !== dealSeq) return;
  D = null; ui.fx.replaceChildren(); render();
}

/* ================= 规则教学：静态内容，第一次打开时才生成；图示用游戏里的牌面（以打 2 为例） ================= */
let rulesOpen = false;
const RULES = [{"id":"win","h":"怎么赢","body":[["p","四个人两两一队，坐对面的是队友（对家）。每局先把 27 张牌出完的是头游，然后是二游、三游、末游。"],["p","按名次升级，从 2 一路打到 A，先过 A 的队赢下整场。"]]},{"id":"rank","h":"牌的大小","body":[["p","两副牌共 108 张。单张从小到大："],["order",[1,46,37,25,0,52,53]],["p","级牌就是本局打的点数（这里以打 2 为例），比 A 还大，牌上标「级」。"],["p","红心级牌叫「逢人配」，标「配」，可以当成除大小王以外的任意一张牌来凑牌型。"],["ex",[["三张 8（红心 2 当 8）",[13,6,32]]]]]},{"id":"combo","h":"牌型","body":[["ex",[["单张",[11]],["对子",[20,33]],["三张",[5,18,44]],["三带二",[6,19,32,42,3]]]],["ex",[["顺子：5 张连着",[40,2,16,30,5]],["三连对",[2,15,29,42,4,17]],["钢板：两个连着的三张",[7,20,33,47,8,21]]]],["p","压牌要出同一种牌型、同样张数、更大的牌。顺子里 A 可以接 K，也可以当 1 接 2。"]]},{"id":"bomb","h":"炸弹","body":[["ex",[["4 张炸弹",[4,17,30,43]],["5 张炸弹",[10,23,36,49,64]],["同花顺",[16,17,18,19,20]],["天王炸：四张王",[52,106,53,107]]]],["p","炸弹能压任何普通牌型。炸弹之间先比大小等级，同一等级再比点数："],["ladder",["4 张炸","5 张炸","同花顺","6 张炸","…","10 张炸","天王炸"]]]},{"id":"play","h":"出牌","body":[["ol",["第一局随机一人先出；之后由进贡的人先出。","轮到你时，出一手能压过上一手的牌，或者点「不出」。","其他人都不要，最后出牌的人重新出，牌型随意。","有人出完了，其他人可以接着压他最后那手；都不要就由他的对家接着出，叫「接风」。","出错了可以点「撤回」，按出牌顺序退回。"]]]},{"id":"level","h":"升级","body":[["lv",[["头游","二游","升 3 级"],["头游","三游","升 2 级"],["头游","末游","升 1 级"]]],["p","看头游的队友排第几，头游这队升级，下一局打他们的级。"],["p","打 A 时，要拿头游并且队友不是末游才算过 A，赢下整场；连续三次没过会回到 2。"]]},{"id":"trib","h":"进贡","body":[["tr",[["末游",12,"头游","最大的一张"],["头游",30,"末游","10 或更小"]]],["p","从第二局开始，上一局的末游要把手里最大的一张给头游（红心级牌不算），头游再还一张 10 或更小的牌（不能是王和红心级牌）。进贡的人先出。"],["p","双下：头游和二游是同一队，另外两人各进贡一张，大的给头游、小的给二游，进贡大牌的人先出。"],["p","抗贡：要进贡的人手里加起来有两张大王，就不用进贡，头游先出。"]]}];
function drawRules() {
  ui.rules.hidden = !rulesOpen; if (!rulesOpen) return;
  const um = isP() ? V.mode : isU() ? 'uno' : isR() ? 'rm' : isD() ? 'dz' : 'gd';
  if (ui.rules.childElementCount && ui.rules.dataset.m === um) { ui.rules.querySelector('.krb').scrollTop = 0; return; }
  ui.rules.replaceChildren(); ui.rules.dataset.m = um;
  const fc = id => um === 'uno' ? UNO.face(id) : um === 'rm' ? RUMMY.face(id) : CARDS.face(id, um === 'dz' ? '' : '2'), cards = ids => { const g = mk('div', 'pc' + (um === 'uno' ? ' upc' : um === 'rm' ? ' rpc' : '')); ids.forEach(id => g.append(fc(id))); return g; };
  const nav = mk('nav', 'krnav'), body = mk('div', 'krb'), inner = mk('div', 'krin');
  (isP() ? GM().RULES.map((r, i) => ({ id: 'g' + i, h: r.h, body: r.p.map(t => ['p', t]) })) : um === 'uno' ? UNO.RULES : um === 'rm' ? RUMMY.RULES : um === 'dz' ? DZ(V.mode).RULES : RULES).forEach(sec => {
    const box = mk('section', 'krs'); box.id = 'kr-' + sec.id; box.append(mk('h3', '', sec.h));
    const go = B(sec.h, () => body.scrollTo({ top: box.offsetTop - 8, behavior: calm() ? 'auto' : 'smooth' }), 'link'); nav.append(go);
    sec.body.forEach(([k, v]) => {
      if (k === 'p') box.append(mk('p', '', v));
      else if (k === 'ex') { const set = mk('div', 'krset'); v.forEach(([lab, ids]) => { const x = mk('figure', 'krx'); x.append(cards(ids), mk('figcaption', '', lab)); set.append(x); }); box.append(set); }
      else if (k === 'order') { const set = mk('div', 'krset krorder'); v.forEach((id, i) => { if (i) set.append(mk('span', 'krlt', '<')); set.append(fc(id)); }); box.append(set); }
      else if (k === 'ladder') { const l = mk('div', 'krladder'); v.forEach((x, i) => { if (i) l.append(mk('span', 'krlt', '<')); l.append(mk('span', x === '…' ? 'krdot' : 'kchip', x)); }); box.append(l); }
      else if (k === 'ol') { const o = mk('ol', 'krol'); v.forEach(x => o.append(mk('li', '', x))); box.append(o); }
      else if (k === 'lv') { const l = mk('div', 'krlv'); v.forEach(([a, b2, up]) => { const row = mk('div', 'krrow'); row.append(mk('span', 'kchip us', a), mk('span', 'krplus', '+'), mk('span', 'kchip us', b2), mk('span', 'krarr', '→'), mk('b', '', up)); l.append(row); }); box.append(l); }
      else if (k === 'tr') { const l = mk('div', 'krset krtr'); v.forEach(([a, id, b2, note]) => { const row = mk('div', 'krrow'); row.append(mk('span', 'kchip', a), mk('span', 'krarr', '→'), CARDS.face(id, '2'), mk('span', 'krarr', '→'), mk('span', 'kchip', b2), mk('span', 'krnote', note)); l.append(row); }); box.append(l); }
    });
    inner.append(box);
  });
  body.append(inner);
  const head = mk('div', 'krh'); head.append(mk('h2', '', um === 'uno' ? 'Uno 规则' : um === 'rm' ? '以色列麻将规则' : um === 'dz' ? '斗地主规则' : '掼蛋规则'), nav, B('返回牌桌', () => { rulesOpen = false; drawRules(); render(); }, 'primary'));
  ui.rules.append(head, body);
}

function init(a) { api = a; }
const self = { init, element, show, talk, got, peersChanged, reset, yieldTo, live: () => V && LIVE.includes(V.phase) ? V.seats.filter(Boolean).length : 0, isOpen, isShown: () => !!shown, seated: () => !!V && V.you >= 0 };
return self;
})();
/* 房间里的几张牌桌：按家具编号各开一份。房间家具里第一张牌桌用空桌号 */
window.TABLE = (() => {
  let api = null, lead = null, talkF = null; const T = new Map();
  const first = () => api?.tables?.()[0] || '';
  const keyOf = u => !u || u === first() ? '' : String(u);
  const HUB = {
    shown: () => document.body.classList.toggle('carding', [...T.values()].some(t => t.isShown())),
    lead: (t, v) => { if (v.you >= 0 || !lead || !T.has(lead.k) || !(lead.t.seated() || lead.t.isShown())) lead = { t, k: [...T].find(([, x]) => x === t)?.[0] }; return lead.t === t; }   // 狼人杀闭眼、发言放大这些全局效果只听自己坐的那桌
  };
  const of = u => { const k = keyOf(u); let t = T.get(k); if (!t) { t = mkTable(k, HUB); T.set(k, t); if (api) t.init(api); if (talkF) t.talk(talkF); } return t; };
  const all = f => T.forEach(f);
  return {
    init: a => { api = a; all(t => t.init(a)); of(''); }, of,
    element: u => of(u).element(), show: (m, u) => of(u).show(m),
    got: (d, from) => { if (!d) return; const k = typeof d.tb === 'string' ? d.tb.slice(0, 40) : ''; if (k && !(api?.tables?.() || []).includes(k)) return; of(k).got(d, from); },
    talk: f => { talkF = f; all(t => t.talk(f)); }, peersChanged: () => all(t => t.peersChanged()), reset: () => all(t => t.reset()),
    yieldTo: id => { let r = false; all(t => { if (t.yieldTo(id)) r = true; }); return r; },
    live: u => u === undefined ? [...T.values()].reduce((n, t) => n + t.live(), 0) : (T.has(keyOf(u)) ? T.get(keyOf(u)).live() : 0),
    isOpen: () => [...T.values()].some(t => t.isOpen())
  };
})();
