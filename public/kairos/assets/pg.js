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
let Q = [], qRun = false, qRes = null;   // 法官和机器人说的话排成一队，一句说完再说下一句；最多排 3 句，多了丢最早的
const hold = fn => new Promise(res => { qRes = res; fn(res); });
function stopAll() { seq++; Q = []; try { playing?.pause(); } catch {} playing = null; try { speechSynthesis.cancel(); } catch {} const r = qRes; qRes = null; r?.(false); }
function enqueue(job) { Q.push(job); if (Q.length > 3) Q.splice(0, Q.length - 3).forEach(j => j.drop?.()); pump(); }
async function pump() { if (qRun) return; qRun = true; while (Q.length) { const j = Q.shift(), my = seq; try { await j(my); } catch {} } qRun = false; }
/* 一句话：ids 是语音包里的编号（按顺序接着放），text 是电脑朗读用的整句 */
function say(v) { if (v) enqueue(my => sayNow(v, my)); }
async function sayNow(v, my) {
  if (pack === 'off') return cap(v.text, readMs(v.text || ''));
  if (!packList) { await loadPacks(); if (my !== seq) return; }
  const pid = pack === 'std' ? (packList || []).find(p => p.std)?.id : pack;   // 普通话：有录好的（微软自然人声生成）就放录音，没有就电脑朗读
  if (!pid || !v.ids?.length) { cap(v.text, 30000); await hold(res => { const t = setTimeout(() => res(true), readMs(v.text || '') + 2000); if (!speak(v.text, () => { clearTimeout(t); res(true); })) { clearTimeout(t); setTimeout(() => res(true), readMs(v.text || '')); } }); if (my === seq) cap(v.text, 900); return; }
  const P = (packList || []).find(p => p.id === pid), ext = P?.ext || 'mp3';
  for (const [id, t] of v.ids) {
    if (my !== seq) return;
    const sub = P?.subs?.[String(id).padStart(2, '0')] || t; cap(sub, 30000);
    const ok = await hold(res => { const a = new Audio(`${VBASE}${pid}/${String(id).padStart(2, '0')}.${ext}`); playing = a; a.onended = () => res(true); a.onerror = () => res(false); a.play().catch(() => res(false)); });
    if (!ok && my === seq && t) await hold(res => { setTimeout(res, 1200 + t.length * 260); try { const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; u.onend = u.onerror = res; speechSynthesis.speak(u); } catch { res(); } });   // 缺的句子用电脑朗读补，最多等这么久
  }
  if (my === seq) cap(null);
}
/* 声音：挑浏览器里最好的中文声音（Edge 的微软自然人声、苹果的增强版等）。法官一种，机器人各用别的，和法官分开 */
let VO = []; const loadV = () => { try { VO = speechSynthesis.getVoices().filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang + v.name)); } catch {} };
if (window.speechSynthesis) { loadV(); try { speechSynthesis.addEventListener('voiceschanged', loadV); } catch {} }
const rankV = v => (/Natural|Neural|Online/i.test(v.name) ? 10 : 0) + (/Premium|Enhanced|增强|优化/i.test(v.name) ? 6 : 0) + (/CN/i.test(v.lang) ? 3 : 0) + (v.localService ? 0 : 1);
const byRank = () => [...VO].sort((a, b) => rankV(b) - rankV(a));
const judgeV = () => { const l = byRank(); return l.find(v => /Yunyang|Yunjian|Yunze|Kangkang/i.test(v.name)) || l[0] || null; };
const VSTYLE = [[1.12, 1.05], [.96, .9], [1.2, 1.15], [1.04, .97], [.92, 1.08], [1.15, .88]];   // [语速, 音调]：急的、沉的、尖的、平的、慢悠悠的、闷的
/* 机器人提前录好的语音（work/botvoice.py 生成）：每个机器人名字固定一种声音；台词按片段拼着放，号码单独一段。没录到的句子再用电脑朗读 */
let BV = null, bvLoad = null;
const loadBV = () => bvLoad ||= fetch(VBASE + 'bots/index.json').then(r => r.ok ? r.json() : null).catch(() => null).then(j => { if (j && Array.isArray(j.frags)) { BV = j; BV.map = new Map(j.frags); BV.list = j.frags.map(x => x[0]).sort((x, y) => y.length - x.length); } return BV; });
const PAUSE = c => /[。？！?!…]/.test(c) ? 300 : /[，、,；;：:]/.test(c) ? 160 : 0;
function segBV(t) {   // 把整句拆成录好的片段，片段数最少；标点跳过、变成停顿
  const n = t.length, best = Array(n + 1).fill(null); best[0] = [];
  const up = (j, v) => { if (!best[j] || best[j].length > v.length) best[j] = v; };
  for (let i = 0; i < n; i++) { const b = best[i]; if (!b) continue;
    if (/[\s，。？！、,.!?…“”"'：:；;—]/.test(t[i])) { const v = b.slice(); if (v.length) { const l = v[v.length - 1]; v[v.length - 1] = { ...l, gap: Math.max(l.gap, PAUSE(t[i])) }; } up(i + 1, v); }
    for (const f of BV.list) if (t.startsWith(f, i)) up(i + f.length, [...b, { id: BV.map.get(f), gap: PAUSE(f[f.length - 1]) }]);
  }
  return best[n];
}
const vdir = k => { if (BV.names?.[k]) return BV.names[k]; let h = 7; for (const ch of String(k)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return BV.voices[h % BV.voices.length]; };
async function botClips(dir, cl, my, on) {
  const as = cl.map(c => { const a = new Audio(`${VBASE}bots/${dir}/${c.id}.mp3`); a.preload = 'auto'; return a; });   // 先全部开始下载，放起来不卡
  await Promise.race([Promise.all(as.slice(0, 3).map(a => new Promise(r => { if (a.readyState >= 3) r(); a.oncanplaythrough = a.onerror = r; }))), new Promise(r => setTimeout(r, 2500))]);
  let started = false;
  for (let i = 0; i < as.length; i++) {
    if (my !== seq) break;
    const ok = await hold(res => { const a = as[i]; playing = a; a.onended = () => res(true); a.onerror = () => res(false); a.play().then(() => { if (!started) { started = true; on(true); } }).catch(() => res(false)); });
    if (!ok && !started) return false;   // 第一段就放不出来：改用电脑朗读
    if (cl[i].gap && i < as.length - 1 && my === seq) await hold(res => setTimeout(() => res(true), cl[i].gap));
  }
  on(false); return true;
}
function botSpeak(t, k = 0, on = () => {}) {
  const est = 1600 + String(t || "").length * 300, t0 = Date.now();
  if (pack === 'off' || !t) { on(true); setTimeout(() => on(false), est); return; }
  const job = async my => { if (Date.now() - t0 > 20000) { on(false); return; }
    if (typeof k === 'string') { await loadBV(); const cl = BV && my === seq ? segBV(String(t)) : null; if (cl?.length && await botClips(vdir(k), cl, my, on)) return; if (my !== seq) { on(false); return; } }
    if (!window.speechSynthesis) { on(true); setTimeout(() => on(false), est); return; }
    return hold(res => { let go = false, over = false; const fin = () => { if (over) return; over = true; on(false); res(true); }; const start = () => { if (!go) { go = true; on(true); } };
    const u = mkBot(t, k); if (!u) { start(); setTimeout(fin, est); return; }
    u.onstart = start; u.onend = u.onerror = fin; setTimeout(start, 1500); setTimeout(fin, est * 1.6 + 3000); try { speechSynthesis.speak(u); } catch { fin(); } }); };
  job.drop = () => on(false); enqueue(job);
}
function mkBot(t, k) {
  if (typeof k === 'string') { let h = 7; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0; k = h; }   // 用名字算，同一个机器人每次都是同一个声音
  const j = judgeV(), all = byRank().filter(v => v !== j), lively = all.filter(v => /Xiaoxiao|Yunxi|Xiaoyi|Yunxia|Xiaobei|Xiaoni|Xiaochen|Xiaohan|Xiaomeng|Xiaomo|Xiaorui|Xiaoxuan|Xiaoyan|Xiaoyou|Yunfeng|Yunhao|Yunye|Tingting|Meijia|Lili|Lilian/i.test(v.name)), l = lively.length ? lively : all;
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; const [rt, pt] = VSTYLE[Math.floor(k / 7) % VSTYLE.length]; u.rate = rt; u.pitch = pt; if (l.length) { u.voice = l[k % l.length]; if (l.length < 3) u.pitch = [1.3, .82, 1.12, .92][k % 4]; } else u.pitch = [1.35, .8, 1.15, .9][k % 4]; return u; } catch { return null; }
}
/* 语音转文字（浏览器自带）：只在真人自己发言时开，转出来的话交给 cb。iPhone/iPad 上会和通话抢麦克风，先不开 */
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let rec = null;
function listen(on, cb) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!on || !SR || iOS) { if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} } return; }
  if (rec) { rec.cb = cb; return; }
  const r = new SR(); rec = r; r.cb = cb; r.lang = 'zh-CN'; r.continuous = true; r.interimResults = false;
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) try { r.cb(e.results[i][0].transcript); } catch {} };
  r.onerror = () => {}; r.onend = () => { if (rec === r) try { r.start(); } catch { rec = null; } };
  try { r.start(); } catch { rec = null; }
}
function speak(t, done) {
  if (!voiceOn || !t || !window.speechSynthesis) return false;
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-CN'; u.rate = 1.02; const jv = judgeV(); if (jv) u.voice = jv; if (done) u.onend = u.onerror = done; speechSynthesis.speak(u); return true; } catch { return false; }
}
const setPack = p => { pack = p; voiceOn = p !== 'off'; stopAll(); try { localStorage.setItem('kairos-pgpack', p); } catch {} };
return { stop: stopAll, botSpeak, listen, at, align, rnd, shuffle, enter, sit, leave, tally, speak, say, loadPacks, packs: () => packList && packList.filter(p => !p.std), pack: p => { if (p == null) return pack; setPack(p); }, voice: v => { if (v == null) return voiceOn; setPack(v ? 'std' : 'off'); } };
})();
