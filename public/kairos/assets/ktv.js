/* 客厅 KTV：茶几右边的话筒。拿起话筒的人：麦克风换成「人声 + 混响 + 左右回声 + 伴奏」混好的立体声一路，发给朋友（所以歌声和伴奏永远对得上）。
   电视窗口放歌词；点歌、切歌大家都能按，由唱歌的人那台电脑执行。默认曲库是公有领域的歌，伴奏是自己合成的；自己上传的伴唱只存在自己的浏览器里（IndexedDB），不传服务器 */
window.KTV = (() => {
'use strict';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const B = (t, f, c = 'btn') => { const b = mk('button', c, t); b.type = 'button'; b.onclick = e => { e.stopPropagation(); f(e); }; return b; };
/* 曲谱同 piano.js；歌词每个音一个字，~ 是拖长，末尾带 - 的和下一个音是同一个词。c：和弦 + 拍数。pick：弱起拍数 */
const LIB = [
 { id: 'songbie', name: '送别', by: '李叔同词', bpm: 78, up: 0, bar: 4, rep: 2, l: [
  ["5 3_ 5_ 1'- 6 1' 5-", '长 亭 ~ 外_ 古 道 边'], ['5 1_ 2_ 3 2_ 1_ 2---', '芳 草 ~ 碧 连 ~ 天'],
  ["5 3_ 5_ 1'. 7_ 6 1' 5-", '晚 风 ~ 拂 柳 笛 声 残'], ['5 2_ 3_ 4. ,7_ 1---', '夕 阳 ~ 山 外 山'],
  ["6 1' 1'- 7 6_ 7_ 1'-", '天 之 涯_ 地 之 ~ 角'], ["6_ 7_ 1'_ 6_ 6_ 5_ 3_ 1_ 2---", '知 ~ 交 ~ 半 ~ 零 ~ 落'],
  ["5 3_ 5_ 1'. 7_ 6 1' 5-", '一 壶 ~ 浊 酒 尽 余 欢'], ['5 2_ 3_ 4. ,7_ 1---', '今 宵 ~ 别 梦 寒']],
  c: 'C4 F2 C2 C4 G4 C4 F2 C2 G4 C4 F4 G2 C2 F2 C2 G4 C4 F2 C2 G4 C4' },
 { id: 'tigers', name: '两只老虎', by: '传统儿歌', bpm: 112, up: 5, bar: 4, rep: 2, l: [
  ['1 2 3 1 1 2 3 1', '两 只 老 虎_ 两 只 老 虎'], ['3 4 5- 3 4 5-', '跑 得 快_ 跑 得 快'], ['5_ 6_ 5_ 4_ 3 1 5_ 6_ 5_ 4_ 3 1', '一 只 没 有 眼 睛_ 一 只 没 有 尾 巴'], ['1 ,5 1- 1 ,5 1-', '真 奇 怪_ 真 奇 怪']],
  c: 'C2 G2 C2 G2 C4 C4 C4 C4 C2 G2 C2 G2' },
 { id: 'birthday', name: '生日快乐', by: 'Hill 姐妹曲', bpm: 104, up: 5, bar: 3, pick: 1, rep: 2, l: [
  [',5_ ,5_ ,6 ,5 1 ,7-', '祝 你 生 日 快 乐'], [',5_ ,5_ ,6 ,5 2 1-', '祝 你 生 日 快 乐'], [',5_ ,5_ 5 3 1 ,7 ,6', '祝 你 生 日 快 ~ 乐'], ['4_ 4_ 3 1 2 1-', '祝 你 生 日 快 乐']],
  c: 'C1 C3 G3 G3 C3 C3 F3 C2 G1 C2' },
 { id: 'auld', name: '友谊地久天长', by: 'Robert Burns', bpm: 84, up: 5, bar: 4, pick: 1, rep: 2, l: [
  [',5 1. 1_ 1 3 2. 1_ 2', 'Should auld ac- quain- tance be for- got'], ['3 1. 1_ 3 5 6--', 'and nev- er brought to mind'], ['6 5. 3_ 3 1 2. 1_ 2', 'Should auld ac- quain- tance be for- got'], ['3 1. ,6_ ,6 ,5 1--', 'and auld ~ lang ~ syne'],
  ['6 5. 3_ 3 1 2. 1_ 2', 'For auld ~ lang ~ syne my dear'], ["6 5. 3_ 3 5 6--", 'for auld ~ lang ~ syne'], ["1' 5. 3_ 3 1 2. 1_ 2", 'We’ll take a cup of kind- ness yet'], ['3 1. ,6_ ,6 ,5 1--', 'for auld ~ lang ~ syne']],
  c: 'C1 C4 G4 C4 F4 C4 G4 F2 G2 C4 C4 G4 C4 F4 C4 G4 F2 G2 C3' },
 { id: 'twinkle', name: '小星星', by: 'Jane Taylor 词', bpm: 100, up: 0, bar: 4, rep: 2, l: [
  ['1 1 5 5 6 6 5-', 'Twin- kle twin- kle lit- tle star'], ['4 4 3 3 2 2 1-', 'how I won- der what you are'], ['5 5 4 4 3 3 2-', 'Up a- bove the world so high'], ['5 5 4 4 3 3 2-', 'like a dia- mond in the sky'], ['1 1 5 5 6 6 5-', 'Twin- kle twin- kle lit- tle star'], ['4 4 3 3 2 2 1-', 'how I won- der what you are']],
  c: 'C4 F2 C2 F2 C2 G2 C2 C2 F2 C2 G2 C2 F2 C2 G2 C4 F2 C2 F2 C2 G2 C2' },
 { id: 'jingle', name: '铃儿响叮当', by: 'J. Pierpont', bpm: 172, up: 0, bar: 4, rep: 2, l: [
  ['3 3 3- 3 3 3-', 'Jin- gle bells jin- gle bells'], ['3 5 1. 2_ 3---', 'jin- gle all the way'], ['4 4 4. 4_ 4 3 3 3_ 3_', 'Oh what fun it is to ride in a'], ['3 2 2 3 2- 5-', 'one horse o- pen sleigh hey'], ['3 3 3- 3 3 3-', 'Jin- gle bells jin- gle bells'], ['3 5 1. 2_ 3---', 'jin- gle all the way'], ['4 4 4. 4_ 4 3 3 3_ 3_', 'Oh what fun it is to ride in a'], ['5 5 4 2 1---', 'one horse o- pen sleigh']],
  c: 'C4 C4 C4 C4 F4 C4 G4 G4 C4 C4 C4 C4 F4 C4 G4 C4' },
 { id: 'amazing', name: '奇异恩典', by: 'John Newton', bpm: 88, up: 5, bar: 3, pick: 1, rep: 1, l: [
  [',5 1- 3_ 1_ 3- 2 1- ,6 ,5-', 'A- ma- zing ~ grace how sweet the sound'], [',5 1- 3_ 1_ 3- 2 5----', 'that saved a ~ wretch like me'], ['3 5- 3_ 1_ 3- 2 1- ,6 ,5-', 'I once was ~ lost but now am found'], [',5 1- 3_ 1_ 3- 2 1----', 'was blind but ~ now I see'],
  [',5 1- 3_ 1_ 3- 2 1- ,6 ,5-', '’Twas grace that ~ taught my heart to fear'], [',5 1- 3_ 1_ 3- 2 5----', 'and grace my ~ fears re- lieved'], ['3 5- 3_ 1_ 3- 2 1- ,6 ,5-', 'how pre- cious ~ did that grace ap- pear'], [',5 1- 3_ 1_ 3- 2 1----', 'the hour I ~ first be- lieved']],
  c: 'C1 C6 F3 C3 C6 G6 C6 F3 C3 C3 G3 C6 C6 F3 C3 C6 G6 C6 F3 C3 C3 G3 C5' },
 { id: 'silent', name: '平安夜', by: 'Franz Gruber', bpm: 92, up: -2, bar: 3, rep: 1, l: [
  ['5. 6_ 5 3-- 5. 6_ 5 3--', 'Si- ~ lent night ho- ~ ly night'], ["2'- 2' 7-- 1'- 1' 5--", 'All is calm all is bright'], ["6- 6 1'. 7_ 6 5. 6_ 5 3--", 'Round yon vir- ~ gin Mo- ther and child'], ["6- 6 1'. 7_ 6 5. 6_ 5 3--", 'Ho- ly in- fant so ten- der and mild'], ["2'- 2' 4'. 2'_ 7 1'-- 3'--", 'Sleep in hea- ven- ly peace ~'], ["1' 5 3 5. 4_ 2 1-----", 'Sleep ~ in hea- ven- ly peace']],
  c: 'C6 C6 G6 C6 F6 C6 F6 C6 G6 C6 C3 G3 C6' },
 { id: 'joy', name: '欢乐颂', by: '贝多芬曲 · Van Dyke 词', bpm: 112, up: 0, bar: 4, rep: 1, l: [
  ['3 3 4 5 5 4 3 2', 'Joy- ful joy- ful we a- dore thee'], ['1 1 2 3 3. 2_ 2-', 'God of glo- ry Lord of love'], ['3 3 4 5 5 4 3 2', 'Hearts un- fold like flowers be- fore thee'], ['1 1 2 3 2. 1_ 1-', 'o- p’ning to the sun a- bove'],
  ['2 2 3 1 2 3_ 4_ 3 1', 'Melt the clouds of sin and ~ sad- ness'], ['2 3_ 4_ 3 2 1 2 ,5-', 'drive the ~ dark of doubt a- way'], ['3 3 4 5 5 4 3 2', 'Gi- ver of im- mor- tal glad- ness'], ['1 1 2 3 2. 1_ 1-', 'fill us with the light of day']],
  c: 'C4 G4 C4 G4 C4 G4 C4 G2 C2 G4 G4 G4 G4 C4 G4 C4 G2 C2' },
];
const beat = k => { const m = k.match(/^(,*)([0-7])('*)(_*)(\.?)(-*)$/); if (!m) return null; let b = Math.pow(.5, m[4].length); if (m[5]) b *= 1.5; return { d: +m[2], o: m[3].length - m[1].length, b: b + m[6].length }; };
/* 谱 → 音符和歌词时间。前奏两小节，段落之间一小节 */
LIB.forEach(s => {
  const sp = 60 / s.bpm, pick = s.pick || 0, intro = s.bar * 2 - pick; let t = intro; s.notes = []; s.lines = []; s.ch = [];
  const seg = []; for (const x of s.c.split(' ')) { const m = x.match(/^([A-G])(\d+)$/); seg.push([m[1], +m[2]]); } s.cb = seg.reduce((a, x) => a + x[1], 0); s.nb = 0;
  s.ch.push(['C', 0, s.bar], ['G', s.bar, s.bar - pick]);
  for (let r = 0; r < s.rep; r++) {
    let c = t; seg.forEach(([n, b]) => { s.ch.push([n, c, b]); c += b; });
    s.l.forEach(([ns, ly]) => { const w = ly.split(' '), L = { s: [] }; ns.split(' ').forEach((k, i) => { const q = beat(k), a = t * sp, z = (t + q.b) * sp; if (q.d) s.notes.push({ m: 60 + s.up + [0, 2, 4, 5, 7, 9, 11][q.d - 1] + 12 * q.o, t: a, len: q.b * sp }); const x = w[i]; if (x === '~' || x == null) { const l = L.s[L.s.length - 1]; if (l) l[2] = z; } else L.s.push([/[\u4e00-\u9fff]/.test(x) ? x.replace('_', '　') : x.endsWith('-') ? x.slice(0, -1) : x + ' ', a, z]); t += q.b; if (!r) s.nb += q.b; }); L.t = L.s[0][1]; L.e = L.s[L.s.length - 1][2]; if (w.length !== ns.split(' ').length) console.warn('KTV 歌词和音符对不上', s.name, ly); s.lines.push(L); });
    if (r < s.rep - 1) { const g = Math.max(0, Math.ceil(t / s.bar) * s.bar - t) + s.bar; s.ch.push(['C', t, g - pick]); t += g - pick + (pick && g - pick < 1 ? s.bar : 0); }
  }
  s.ch.push(['C', t, s.bar]); s.end = (t + s.bar) * sp + 1.2; s.sp = sp;
});
const byId = id => LIB.find(s => s.id === id);

let api, A = null, W = null, el = null, ui = {}, me = null, bank = [], lineMem = new Map(), view = null, gotAt = 0, tab = 'lib', timing = null, opt = { bk: .7, vox: 1, fx: .5, hp: false, guide: true };
try { Object.assign(opt, JSON.parse(localStorage.getItem('kairos-ktv') || '{}')); } catch {}
const saveOpt = () => { try { localStorage.setItem('kairos-ktv', JSON.stringify(opt)); } catch {} };
/* me = 我在唱：{ since, q:[{id,name}], now, el(audio), track … }；view = 别人在唱时收到的状态 */
const st = () => me ? { who: api.me(), name: api.name(), since: me.since, now: me.now && { id: me.now.id, name: me.now.name, by: me.now.by }, pos: me.au && me.now ? me.au.currentTime : 0, len: me.au?.duration || 0, play: !!me.au && !me.au.paused, q: me.q.map(x => ({ id: x.id, name: x.name })) } : view;
const posOf = s => s ? me ? s.pos : s.play ? Math.max(0, s.pos + (performance.now() - gotAt) / 1000 - .12) : s.pos : 0;
const linesOf = id => byId(id)?.lines || lineMem.get(id) || null;

/* ---------- 伴奏：work/ktv-render.js 合成好的 mp3，-g 带导唱旋律 ---------- */
const render = async (s, guide) => `assets/ktv/${s.id}${guide ? '-g' : ''}.mp3`;
function impulse(ac, sec, decay) { const n = ac.sampleRate * sec | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += (Math.random() * 2 - 1 - lp) * (.75 - .55 * k); d[i] = lp * Math.pow(1 - k, decay) * (i < ac.sampleRate * .004 ? i / (ac.sampleRate * .004) : 1); } } return b; }

/* ---------- 自己上传的伴唱：只存在这台设备 ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('kairos-ktv', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('songs', m), r = f(t.objectStore('songs')); t.oncomplete = () => { ok(r.result); d.close(); }; t.onerror = () => { no(t.error); d.close(); }; }); };
async function loadBank() { try { bank = (await tx('readonly', s => s.getAll())).sort((a, b) => b.at - a.at); } catch { bank = []; } draw(); }
function parse(txt, len) {   // .lrc 带时间；没有时间的按整首歌平均滚动
  const out = []; let plain = []; String(txt || '').split(/\r?\n/).slice(0, 400).forEach(l => { const ts = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)], t = l.replace(/\[[^\]]*\]/g, '').trim().slice(0, 80); if (ts.length) ts.forEach(m => t && out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), x: t })); else if (t && !/^\[/.test(l)) plain.push(t); });
  let L = out.sort((a, b) => a.t - b.t), even = false; if (!L.length && plain.length) { even = true; const a = Math.min(12, len * .08), g = (len - a * 2) / plain.length; L = plain.map((x, i) => ({ t: a + i * g, x })); }
  return { even, lines: L.map((l, i) => { const e = Math.min(L[i + 1]?.t ?? l.t + 6, l.t + Math.max(2.5, l.x.length * .6)); return { t: l.t, e, s: [[l.x, l.t, e]] }; }) };
}
const lrc = L => L.map(l => `[${String(l.t / 60 | 0).padStart(2, '0')}:${(l.t % 60).toFixed(2).padStart(5, '0')}]${l.s.map(x => x[0]).join('')}`).join('\n');
function addSong() {
  const d = mk('dialog', 'kvup'), f = mk('input'), n = mk('input'), ly = mk('textarea'), ck = mk('input'), er = mk('p', 'kverr'); f.type = 'file'; f.accept = 'audio/*,video/mp4,.mp3,.m4a,.wav,.flac,.ogg'; n.maxLength = 30; n.placeholder = '歌名'; ly.placeholder = '歌词，一行一句。有 .lrc 歌词就整段贴进来，字幕会跟着时间走'; ly.rows = 7; ck.type = 'checkbox';
  const row = (t, x) => { const l = mk('label', 'kvl'); l.append(mk('span', '', t), x); return l; }, cl = mk('label', 'kvck'); cl.append(ck, mk('span', '', '我有权使用这首歌')); f.onchange = () => { if (f.files[0] && !n.value) n.value = f.files[0].name.replace(/\.[^.]+$/, '').slice(0, 30); };
  const ok = B('加到我的歌', async () => { const x = f.files[0]; er.textContent = ''; if (!x) return er.textContent = '先选一个音频文件'; if (x.size > 60e6) return er.textContent = '文件太大，最多 60 MB'; if (!ck.checked) return er.textContent = '请先确认你有权使用这首歌'; ok.disabled = true;
    try { const u = URL.createObjectURL(x), len = await new Promise((g, b) => { const a = new Audio(); a.onloadedmetadata = () => g(isFinite(a.duration) ? a.duration : 240); a.onerror = () => b(new Error('bad')); a.src = u; }); URL.revokeObjectURL(u); await tx('readwrite', s => s.put({ id: 'u-' + crypto.randomUUID().slice(0, 8), name: n.value.trim() || '没写歌名', blob: x, txt: ly.value.slice(0, 20000), len, at: Date.now() })); d.close(); tab = 'mine'; await loadBank(); api.toast('加好了，只存在你这台设备上'); }
    catch (e) { er.textContent = e.message === 'bad' ? '这个文件浏览器放不了，换成 mp3 试试' : '存不下，浏览器空间可能满了'; } ok.disabled = false; }, 'btn primary');
  const a = mk('div', 'acts'); a.append(B('取消', () => d.close(), 'btn ghost'), ok); d.append(mk('h2', '', '上传伴唱'), row('音频文件', f), row('歌名', n), row('歌词', ly), cl, mk('p', 'kvhint', '歌只存在你这台设备的浏览器里。唱的时候，朋友会听到伴奏和你的声音。'), er, a); (document.fullscreenElement || document.body).append(d); d.onclose = () => d.remove(); d.showModal();
}

/* ---------- 唱歌的人：声音 ---------- */
async function take() {
  const s = st(); if (me) return; if (s) return api.toast(`话筒在${s.name}手里，等唱完再拿`);
  if (!api.canSing()) return api.toast('走到话筒这一层再唱');
  let src; try { src = await navigator.mediaDevices.getUserMedia({ audio: mics() }); } catch (e) { return api.toast(e.name === 'NotAllowedError' ? '没有麦克风权限，可在地址栏左侧允许' : '麦克风打不开'); }
  if (me || view) return src.getTracks().forEach(t => t.stop());
  A ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); A.resume().catch(() => {});
  const g = v => { const x = A.createGain(); x.gain.value = v; return x; }, fq = (t, f, q, k) => { const x = A.createBiquadFilter(); x.type = t; x.frequency.value = f; if (q) x.Q.value = q; if (k) x.gain.value = k; return x; }, dl = s => { const x = A.createDelay(1); x.delayTime.value = s; return x; }, pan = p => { const x = A.createStereoPanner(); x.pan.value = p; return x; };
  const inp = g(1), cp = A.createDynamicsCompressor(); cp.threshold.value = -24; cp.ratio.value = 3.5; cp.attack.value = .005; cp.release.value = .16; const vox = g(opt.vox * 1.5), bus = g(1), fx = g(opt.fx * 2);
  inp.connect(fq('highpass', 95)).connect(fq('peaking', 260, 1, -2)).connect(cp).connect(fq('peaking', 3200, .9, 3)).connect(fq('highshelf', 8500, 0, 2.5)).connect(vox); vox.connect(bus);
  [[.013, -.85], [.021, .85]].forEach(([t, p]) => { const o = g(.24); vox.connect(dl(t)).connect(o).connect(pan(p)).connect(fx); });   // 左右各一份微微错开的声音：更宽
  { const l = dl(.19), r = dl(.19), f = fq('lowpass', 3400), fb = g(.34), s0 = g(.26); vox.connect(s0).connect(l); l.connect(r); r.connect(f).connect(fb).connect(l); l.connect(pan(-.7)).connect(fx); r.connect(pan(.7)).connect(fx); }   // 左右来回的回声
  { const pd = dl(.028), cv = A.createConvolver(), s0 = g(.5), lc = fq('highpass', 240); cv.buffer = impulse(A, 2.3, 3); vox.connect(s0).connect(pd).connect(lc).connect(cv).connect(fx); }   // 大厅混响
  fx.connect(bus); const dest = A.createMediaStreamDestination(); dest.channelCount = 2; const lim = A.createDynamicsCompressor(); lim.threshold.value = -5; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .12; lim.connect(dest);
  const mon = g(opt.hp ? .9 : 0), bk = g(opt.bk), au = new Audio(); au.preload = 'auto'; A.createMediaElementSource(au).connect(bk); bk.connect(lim); bk.connect(A.destination); bus.connect(lim); bus.connect(mon).connect(A.destination);
  const node = A.createMediaStreamSource(src); node.connect(inp); const track = dest.stream.getAudioTracks()[0]; track.contentHint = 'music';
  me = { since: Date.now(), q: [], now: null, au, src, node, inp, vox, fx, bk, mon, track, dest }; view = null;
  au.onended = () => next(); au.onplay = au.onpause = () => { send(); draw(); }; api.sing(track); api.stand(); send(); draw(); api.changed(); api.toast('拿到话筒了，戴耳机唱效果最好');
}
const mics = () => ({ echoCancellation: !opt.hp, noiseSuppression: !opt.hp, autoGainControl: false });
async function remic() { if (!me) return; try { const s = await navigator.mediaDevices.getUserMedia({ audio: mics() }); if (!me) return s.getTracks().forEach(t => t.stop()); me.node.disconnect(); me.src.getTracks().forEach(t => t.stop()); me.src = s; me.node = A.createMediaStreamSource(s); me.node.connect(me.inp); } catch {} }
function put(quiet) { if (!me) return; const m = me; me = null; timing = null; m.au.onended = m.au.onplay = m.au.onpause = null; m.au.pause(); m.au.removeAttribute('src'); if (m.url) URL.revokeObjectURL(m.url); m.src.getTracks().forEach(t => t.stop()); try { m.node.disconnect(); m.vox.disconnect(); m.bk.disconnect(); m.mon.disconnect(); m.fx.disconnect(); } catch {} api.sing(null); m.track.stop(); if (!quiet) api.send({ kt: { a: 'off' } }); draw(); api.changed(); }
let loading = 0;
async function start(x) {   // x：曲库或自己的歌
  if (!me) return; const my = ++loading, m = me; timing = null; m.now = { id: x.id, name: x.name, by: x.by }; m.au.pause(); draw(); let u; if (m.url) { URL.revokeObjectURL(m.url); m.url = null; }
  if (byId(x.id)) u = await render(byId(x.id), opt.guide); else { const b = bank.find(q => q.id === x.id); if (!b) return next(); u = m.url = URL.createObjectURL(b.blob); const p = parse(b.txt, b.len); lineMem.set(x.id, p.lines); }
  if (my !== loading || me !== m) return; m.au.src = u; if (!byId(x.id)) api.send({ kt: { a: 'ly', id: x.id, l: lineMem.get(x.id) } }); await m.au.play().catch(() => api.toast('点一下「继续」开始放')); send(); draw();
}
function next() { if (!me) return; const x = me.q.shift(); if (x) return start(x); me.au.pause(); me.now = null; send(); draw(); }
/* 点歌：没在放就直接放，在放就排队。别人点的只能是默认曲库里的（自己的歌在自己电脑上） */
function pickSong(x) { if (me) { if (!me.now) start(x); else if (me.q.length < 20) { me.q.push({ id: x.id, name: x.name, by: x.by }); send(); draw(); api.toast(`已点《${x.name}》`); } } else if (view) { api.send({ kt: { a: 'add', id: x.id } }, view.who); api.toast(`已点《${x.name}》`); } else api.toast('先拿起话筒'); }
function act(a) { if (me) { if (a === 'next') next(); else if (a === 'tog') { if (!me.now) return; me.au.paused ? me.au.play().catch(() => {}) : me.au.pause(); } else if (a === 'again') { me.au.currentTime = 0; me.au.play().catch(() => {}); send(); } } else if (view) api.send({ kt: { a } }, view.who); }
function send(to) { if (me) { const s = st(); delete s.who; api.send({ kt: { a: 'st', s } }, to); } }

/* ---------- 消息 ---------- */
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', num = x => Number.isFinite(x) ? Math.max(0, Math.min(36000, x)) : 0, song = x => x && typeof x === 'object' && str(x.id, 20) ? { id: str(x.id, 20), name: byId(x.id)?.name || str(x.name, 30), by: byId(x.id)?.by || '' } : null;
function got(d, from) {
  const k = d.kt; if (!k || typeof k !== 'object') return;
  if (k.a === 'st' && k.s) {
    const s = k.s, v = { who: from, name: api.peerName(from), since: +s.since || 0, now: song(s.now), pos: num(s.pos), len: num(s.len), play: !!s.play, q: (Array.isArray(s.q) ? s.q : []).slice(0, 20).map(song).filter(Boolean) };
    if (me) { if (v.since < me.since || (v.since === me.since && from < api.me())) { put(true); api.toast(`${v.name}先拿到了话筒`); } else return send(from); }
    else if (view && view.who !== from && view.since < v.since) return;
    const first = !view || view.who !== from; view = v; gotAt = performance.now(); if (v.now && !linesOf(v.now.id)) { const t = Date.now(); if (t - (got.ask || 0) > 2000) { got.ask = t; api.send({ kt: { a: 'ask', id: v.now.id } }, from); } }
    if (first) { api.toast(`${v.name}拿起了话筒`); api.changed(); api.show(true); } draw(); return;
  }
  if (k.a === 'off') { if (view?.who === from) gone(); return; }
  if (k.a === 'ly' && view?.who === from && Array.isArray(k.l)) { lineMem.set(str(k.id, 20), k.l.slice(0, 400).filter(l => l && Array.isArray(l.s)).map(l => ({ t: num(l.t), e: num(l.e), s: l.s.slice(0, 60).map(x => [str(x?.[0], 80), num(x?.[1]), num(x?.[2])]) }))); if (lineMem.size > 40) lineMem.delete(lineMem.keys().next().value); return; }
  if (!me) return;
  if (k.a === 'ask' && lineMem.has(k.id)) api.send({ kt: { a: 'ly', id: k.id, l: lineMem.get(k.id) } }, from);
  else if (k.a === 'add') { const x = byId(k.id); if (x) pickSong(x); } else if (['next', 'tog', 'again'].includes(k.a)) act(k.a);
}
function gone() { view = null; draw(); api.changed(); api.show(false); }
setInterval(() => { if (me) { send(); if (!api.here() || api.micTrack() !== me.track) put(); } else if (view && !api.hasPeer(view.who)) gone(); }, 2500);

/* ---------- 电视画面 ---------- */
function element() {
  if (el) return el; el = mk('div', 'ktv'); const tv = mk('div', 'kvtv'), side = mk('div', 'kvside');
  ui = { tv, side, top: mk('div', 'kvtop'), a: mk('div', 'kvline'), b: mk('div', 'kvline'), pr: mk('i'), tm: mk('span', 'kvtm'), dots: mk('div', 'kvdots') }; const bar = mk('div', 'kvbar'), p = mk('div', 'kvpr'), ly = mk('div', 'kvly'); p.append(ui.pr); bar.append(p, ui.tm); ly.append(ui.dots, ui.a, ui.b); tv.append(ui.top, ly, bar); el.append(tv, side); loadBank(); draw(); loop(); return el;
}
const fmt = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`;
function setLine(e, L) { if (e._l === L) return; e._l = L; e.replaceChildren(...(L ? L.s.map(x => { const q = mk('span', 'kvs'), i = mk('span', 'kvf', x[0]); i.setAttribute('aria-hidden', 'true'); q.append(mk('span', '', x[0]), i); q._f = i; return q; }) : [])); }
let raf = 0;
function loop() {
  raf = requestAnimationFrame(loop); if (!el?.isConnected) return; const s = st(); if (!s?.now) return; const t = posOf(s), L = linesOf(s.now.id);
  ui.pr.style.width = (s.len ? Math.min(100, t / s.len * 100) : 0) + '%'; ui.tm.textContent = s.len ? fmt(t) + ' / ' + fmt(s.len) : ''; if (timing) return;
  if (!L?.length) { setLine(ui.a, null); setLine(ui.b, null); ui.a.textContent = L ? '这首歌没有歌词' : ''; ui.a._l = undefined; ui.dots.textContent = ''; return; }
  let i = L.findIndex(l => l.e > t); if (i < 0) i = L.length - 1; const cur = L[i], other = L[i + 1], up = i % 2 === 0; setLine(up ? ui.a : ui.b, cur); setLine(up ? ui.b : ui.a, other || null);
  [[up ? ui.a : ui.b, cur, 1], [up ? ui.b : ui.a, other, 0]].forEach(([e, l, on]) => { e.classList.toggle('on', !!on); if (l) [...e.children].forEach((q, k) => { const x = l.s[k]; if (x) q._f.style.clipPath = `inset(-10% ${100 - Math.max(0, Math.min(1, (t - x[1]) / Math.max(.05, x[2] - x[1]))) * 100}% -10% 0)`; }); });
  const w = cur.t - t; ui.dots.textContent = w > .1 && w < 3.2 && (!i || cur.t - L[i - 1].e > 2.5) ? '● '.repeat(Math.ceil(w)) : '';
}
function draw() {
  if (!el) return; const s = st(), mine = !!me; el.classList.toggle('idle', !s?.now);
  ui.top.replaceChildren(mk('b', '', s?.now ? s.now.name : 'KTV'), mk('span', '', s ? (mine ? '你在唱' : `${s.name}在唱`) : '')); if (!s?.now) { ui.a._l = ui.b._l = undefined; ui.a.textContent = s ? '点一首歌开始' : '拿起话筒，开唱'; ui.b.textContent = ''; ui.a.classList.remove('on'); ui.dots.textContent = ''; ui.pr.style.width = 0; ui.tm.textContent = ''; }
  const sl = (t, k, f) => { const l = mk('label', 'kvsl'), i = mk('input'); i.type = 'range'; i.min = 0; i.max = k === 'vox' ? 1.6 : 1; i.step = .02; i.value = opt[k]; i.oninput = () => { opt[k] = +i.value; saveOpt(); f(opt[k]); }; l.append(mk('span', '', t), i); return l; }, ck = (t, k, f, tip) => { const l = mk('label', 'kvck'), i = mk('input'); i.type = 'checkbox'; i.checked = opt[k]; i.onchange = () => { opt[k] = i.checked; saveOpt(); f(); }; l.append(i, mk('span', '', t)); if (tip) l.title = tip; return l; };
  const scr = ui.side.querySelector('.kvlist')?.scrollTop || 0, out = [], r1 = mk('div', 'kvrow');
  r1.append(mine ? B('放回话筒', () => put(), 'btn') : B('拿起话筒', take, 'btn primary')); if (!mine && s) r1.firstChild.disabled = true; if (s?.now) r1.append(B(s.play ? '暂停' : '继续', () => act('tog')), B('重唱', () => act('again')), B('下一首', () => act('next'))); out.push(r1);
  if (timing && me) { const d = mk('div', 'kvtime'), L = timing.x; d.append(mk('b', '', L[timing.i] || '都对好了'), mk('span', '', `第 ${Math.min(timing.i + 1, L.length)} / ${L.length} 句`), B('唱到这句了', stamp, 'btn primary'), B('不对了', () => { timing = null; draw(); }, 'btn ghost')); out.push(mk('p', 'kvhint', '听着歌，每一句开口的时候按一下（空格键也行）'), d); ui.side.replaceChildren(...out); ui.a._l = ui.b._l = undefined; ui.a.textContent = L[timing.i] || ''; ui.b.textContent = L[timing.i + 1] || ''; return; }
  if (mine) { const m = mk('div', 'kvmix'); m.append(sl('人声', 'vox', v => me && (me.vox.gain.value = v * 1.5)), sl('伴奏', 'bk', v => me && (me.bk.gain.value = v)), sl('混响', 'fx', v => me && (me.fx.gain.value = v * 2)), ck('我戴着耳机', 'hp', () => { if (me) { me.mon.gain.value = opt.hp ? .9 : 0; remic(); } }, '戴耳机时能听到自己的声音，音质也更好；没戴请别勾，会啸叫'), ck('导唱旋律', 'guide', () => { if (me?.now && byId(me.now.id)) { const t = me.au.currentTime, p = !me.au.paused, m0 = me; render(byId(me.now.id), opt.guide).then(u => { if (me !== m0) return; me.au.src = u; me.au.currentTime = t; if (p) me.au.play().catch(() => {}); }); } })); out.push(m); }
  const tb = mk('div', 'kvtabs'); [['lib', '曲库'], ['mine', '我的伴唱'], ['q', `已点 ${s?.q.length || 0}`]].forEach(([k, t]) => { const b = B(t, () => { tab = k; draw(); }, 'btn'); b.setAttribute('aria-pressed', tab === k); tb.append(b); }); out.push(tb);
  const ul = mk('div', 'kvlist'), row = (x, sub, ...bs) => { const r = mk('div', 'kvsong' + (s?.now?.id === x.id ? ' cur' : '')), t = mk('div', 'kvt'); t.append(mk('b', '', x.name), mk('span', '', sub)); r.append(t, ...bs); return r; }, go = x => B(s?.now ? '点歌' : '唱', () => pickSong(x), 'btn');
  if (tab === 'lib') LIB.forEach(x => ul.append(row(x, x.by, go(x))));
  else if (tab === 'mine') { ul.append(B('上传伴唱', addSong, 'btn kvadd')); bank.forEach(x => { const L = x.txt?.trim(), p = L && parse(x.txt, x.len), b = [go(x)]; if (!mine) b[0].disabled = true; if (mine && L) b.push(B('对歌词', () => retime(x), 'btn ghost')); b.push(B('删除', async () => { if (!confirm(`删掉《${x.name}》？`)) return; await tx('readwrite', t => t.delete(x.id)); loadBank(); }, 'btn ghost')); ul.append(row(x, fmt(x.len) + (L ? p.even ? ' · 歌词没有时间' : '' : ' · 没有歌词'), ...b)); }); if (!bank.length) ul.append(mk('p', 'kvhint', '把伴奏文件传上来就能唱，歌词可以一起贴')); else if (!mine) ul.append(mk('p', 'kvhint', '拿起话筒后，才能放自己的伴唱')); }
  else { s?.q.forEach((x, i) => ul.append(row(x, `第 ${i + 1} 首`, ...(mine ? [B('先唱', () => { me.q.unshift(...me.q.splice(i, 1)); send(); draw(); }, 'btn ghost'), B('移除', () => { me.q.splice(i, 1); send(); draw(); }, 'btn ghost')] : [])))); if (!s?.q.length) ul.append(mk('p', 'kvhint', '还没有人点歌')); }
  out.push(ul); ui.side.replaceChildren(...out); ul.scrollTop = scr;
}
/* 对歌词：放歌，每唱一句按一下，记下时间存成 lrc */
async function retime(x) { await start(x); if (!me) return; const L = parse(x.txt, x.len).lines.map(l => l.s.map(q => q[0]).join('')); timing = { song: x, x: L, i: 0, t: [] }; draw(); }
async function stamp() { if (!timing || !me) return; const T = timing; T.t.push(me.au.currentTime); T.i++; if (T.i < T.x.length) return draw(); timing = null; T.song.txt = T.x.map((l, i) => `[${String(T.t[i] / 60 | 0).padStart(2, '0')}:${(T.t[i] % 60).toFixed(2).padStart(5, '0')}]${l}`).join('\n'); await tx('readwrite', s => s.put(T.song)); lineMem.set(T.song.id, parse(T.song.txt, T.song.len).lines); api.send({ kt: { a: 'ly', id: T.song.id, l: lineMem.get(T.song.id) } }); await loadBank(); api.toast('歌词对好了'); }
addEventListener('keydown', e => { if (timing && e.code === 'Space' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.stopPropagation(); stamp(); } }, true);

return { init: a => { api = a; }, element, got, put, active: () => !!(me || view), singing: () => !!me, label: () => { const s = st(); return s ? (me ? '你在唱歌' : `${s.name}在唱歌`) : ''; }, hello: id => send(id), LIB, _: () => ({ me, st: st(), pos: posOf(st()) }), _act: act, _pick: pickSong };
})();
