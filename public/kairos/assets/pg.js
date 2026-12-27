/* 牌桌里的派对游戏（谁是卧底、狼人杀、飞行棋）共用：入座、换位置、离开。
   座位和 Uno 一样跟着人走，人数就是坐下的人数；S.hands / S.plays 只为和牌桌其他部分对齐，始终是空的 */
window.PG = (() => {
'use strict';
const at = (S, id) => S.seats.findIndex(x => x && x.id === id);
const align = S => { S.seats = S.seats.filter(Boolean); S.hands = S.seats.map(() => []); S.plays = S.seats.map(() => null); S.cfg.n = S.seats.length; };
const rnd = n => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] % n; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* 进入这个玩法：去掉空座位，回到等人状态 */
function enter(S, max, cfg) {
  S.seats = S.seats.filter(Boolean).slice(0, max); align(S);
  S.cfg = { ...cfg, n: S.seats.length, lv: '2' };
  Object.assign(S, { phase: 'seat', turn: -1, top: null, done: [], trib: null, note: '', rest: [], u: null, r: null, g: null });
  if (!S.match.score) S.match.score = {};
}
/* 坐下 / 换位置 / 接手离线的人。live 时不能新坐下（游戏中途加入不公平），只能接手 */
function sit(S, d, X, max, live, rename) {
  const from = X.from, me = at(S, from);
  if (Number.isInteger(d.s)) {
    const o = S.seats[d.s]; if (!o || me >= 0 || !(o.bot || !X.here.has(o.id))) return;
    S.seats[d.s] = { id: from, name: X.name(from), face: X.face(from) }; rename?.(o.id, from); S.note = `${X.name(from)}接手了${o.name}的座位`; return true;
  }
  if (live) return '这一局开始了，等下一局再坐下';
  let k = Math.max(0, Math.min(S.seats.length, d.at | 0));
  if (me >= 0) { if (k === me || k === me + 1) return; const p = S.seats.splice(me, 1)[0]; if (k > me) k--; S.seats.splice(k, 0, p); align(S); return true; }
  if (S.seats.length >= max) return '座位满了';
  S.seats.splice(k, 0, { id: from, name: X.name(from), face: X.face(from) }); align(S); return true;
}
/* 离开：返回离开的人，玩法自己决定游戏里怎么处理 */
function leave(S, s) { const x = S.seats[s]; if (!x) return null; S.seats.splice(s, 1); align(S); return x; }
/* 统计票数：votes = { 投票人: 被投的人 }，返回 { 人: 票数 } 和最多票的人（并列时多个） */
function tally(votes) {
  const n = {}; Object.values(votes).forEach(t => { if (t) n[t] = (n[t] || 0) + 1; });
  const m = Math.max(0, ...Object.values(n)); return { n, top: m ? Object.keys(n).filter(k => n[k] === m) : [] };
}
/* 法官语音（每台设备自己念）：std = 电脑朗读普通话（能念名字）；off = 关；其他 = 方言语音包 assets/voice/<包>/<编号>.mp3。
   语音包列表在 assets/voice/packs.json：[{ "id": "sichuan", "name": "四川话" }]，缺的句子用电脑朗读补上 */
const VBASE = (document.currentScript?.src || '').replace(/pg\.js.*$/, 'voice/');
let packList = null, packLoad = null, pack = (() => { try { return localStorage.getItem('kairos-pgpack') || (localStorage.getItem('kairos-pgvoice') === '0' ? 'off' : 'std'); } catch { return 'std'; } })();
let voiceOn = pack !== 'off';
function loadPacks() { return packLoad ||= fetch(VBASE + 'packs.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []).then(l => { packList = Array.isArray(l) ? l.filter(p => p && /^[a-z0-9_-]+$/i.test(p.id) && p.name) : []; return packList; }); }
let playing = null, seq = 0;
/* 字幕：法官说的每一句都在桌面下方显示（关了语音也显示）；table.js 设置 PG.onCap 来画 */
let capT = 0; const cap = (s, ms) => { clearTimeout(capT); try { PG.onCap?.(s || null); } catch {} if (s && ms) capT = setTimeout(() => cap(null), ms); };
const readMs = s => 1600 + s.length * 300;
function stopAll() { seq++; try { playing?.pause(); } catch {} playing = null; try { speechSynthesis.cancel(); } catch {} }
/* 一句话：ids 是语音包里的编号（按顺序接着放），text 是电脑朗读用的整句 */
async function say(v) {
  if (!v) return; stopAll();
  if (pack === 'off') return cap(v.text, readMs(v.text || ''));
  if (pack === 'std' || !v.ids?.length) { cap(v.text, readMs(v.text || '') + 2000); return speak(v.text, () => cap(v.text, 900)); }
  const my = seq, P = (packList || []).find(p => p.id === pack), ext = P?.ext || 'mp3';
  for (const [id, t] of v.ids) {
    if (my !== seq) return;
    const sub = P?.subs?.[String(id).padStart(2, '0')] || t; cap(sub, 30000);
    const ok = await new Promise(res => { const a = new Audio(`${VBASE}${pack}/${String(id).padStart(2, '0')}.${ext}`); playing = a; a.onended = () => res(true); a.onerror = () => res(false); a.play().catch(() => res(false)); });
    if (!ok && my === seq && t) await new Promise(res => { setTimeout(res, 1200 + t.length * 260); try { const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; u.onend = u.onerror = res; speechSynthesis.speak(u); } catch { res(); } });   // 缺的句子用电脑朗读补，最多等这么久
  }
  if (my === seq) cap(null);
}
function speak(t, done) {
  if (!voiceOn || !t || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; u.rate = 1.02; if (done) u.onend = done; speechSynthesis.speak(u); } catch {}
}
const setPack = p => { pack = p; voiceOn = p !== 'off'; stopAll(); try { localStorage.setItem('kairos-pgpack', p); } catch {} };
return { at, align, rnd, shuffle, enter, sit, leave, tally, speak, say, loadPacks, packs: () => packList, pack: p => { if (p == null) return pack; setPack(p); }, voice: v => { if (v == null) return voiceOn; setPack(v ? 'std' : 'off'); } };
})();
