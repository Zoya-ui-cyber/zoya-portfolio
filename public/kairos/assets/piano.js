/* 钢琴：点音乐角的电子琴打开。电脑用键盘两排字母弹；手机是可以左右挪的长琴键条（竖屏上下两排），多指、滑奏都行。
   跟弹：音符往下落，落到琴键上就弹；「等我」模式会停下来等你弹对。朋友在同一层、没隔着门就能听到。声音现场合成，曲子都是公有领域的老曲子 */
window.PIANO = (() => {
'use strict';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const btn = (t, f, c = 'btn') => { const b = mk('button', c, t); b.type = 'button'; b.onclick = e => { f(e); b.blur(); }; return b; };
const LO = 36, HI = 96, BLACK = new Set([1, 3, 6, 8, 10]), isB = m => BLACK.has(m % 12), WH = []; for (let m = LO; m <= HI; m++) if (!isB(m)) WH.push(m);
const wi = m => { let i = WH.indexOf(m); return i >= 0 ? i : WH.indexOf(m - 1) + 1; };   // 白键序号；黑键给右边那条缝
/* 电脑键盘：下排从 base 起，上排高一个八度 */
const ROW1 = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM'], ROW2 = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
const CODE = {}, LAB = {}; ROW1.forEach((c, i) => { CODE[c] = i; LAB[i] = c.slice(-1); }); ROW2.forEach((c, i) => { CODE[c] = 12 + i; LAB[12 + i] = c.slice(-1); });
/* 曲谱（简谱）：, 低八度  ' 高八度  _ 减半  . 加半  - 多一拍  0 休止 */
const SONGS = [
  ['小星星', 100, 0, "1 1 5 5 6 6 5- 4 4 3 3 2 2 1- 5 5 4 4 3 3 2- 5 5 4 4 3 3 2- 1 1 5 5 6 6 5- 4 4 3 3 2 2 1-"],
  ['两只老虎', 116, 12, "1 2 3 1 1 2 3 1 3 4 5- 3 4 5- 5_ 6_ 5_ 4_ 3 1 5_ 6_ 5_ 4_ 3 1 1 ,5 1- 1 ,5 1-"],
  ['欢乐颂', 116, 12, "3 3 4 5 5 4 3 2 1 1 2 3 3. 2_ 2- 3 3 4 5 5 4 3 2 1 1 2 3 2. 1_ 1- 2 2 3 1 2 3_ 4_ 3 1 2 3_ 4_ 3 2 1 2 ,5- 3 3 4 5 5 4 3 2 1 1 2 3 2. 1_ 1-"],
  ['生日快乐', 104, 12, ",5_ ,5_ ,6 ,5 1 ,7- ,5_ ,5_ ,6 ,5 2 1- ,5_ ,5_ 5 3 1 ,7 ,6- 4_ 4_ 3 1 2 1--"],
  ['铃儿响叮当', 168, 0, "3 3 3- 3 3 3- 3 5 1. 2_ 3--- 4 4 4. 4_ 4 3 3 3_ 3_ 3 2 2 3 2- 5- 3 3 3- 3 3 3- 3 5 1. 2_ 3--- 4 4 4. 4_ 4 3 3 3_ 3_ 5 5 4 2 1---"],
  ['茉莉花', 92, 12, "3 3_ 5_ 6_ 1'_ 1'_ 6_ 5 5_ 6_ 5- 3 3_ 5_ 6_ 1'_ 1'_ 6_ 5 5_ 6_ 5- 5 5 5 3_ 5_ 6 6 5- 3 2_ 3_ 5 3_ 2_ 1 1_ 2_ 1- 3_ 2_ 1_ 3_ 2. 3_ 5 6_ 1'_ 5- 2 3_ 5_ 2_ 3_ 1_ ,6_ ,5- ,6 1 2. 3_ 1_ 2_ 1_ ,6_ ,5--"],
  ['致爱丽丝', 132, 0, "3'_ #2'_ 3'_ #2'_ 3'_ 7_ 2'_ 1'_ 6 0_ 1_ 3_ 6_ 7 0_ 3_ #5_ 7_ 1' 0_ 3_ 3'_ #2'_ 3'_ #2'_ 3'_ 7_ 2'_ 1'_ 6 0_ 1_ 3_ 6_ 7 0_ 3_ 1'_ 7_ 6-"],
].map(([name, bpm, up, s]) => { let t = 0; const notes = []; s.split(' ').forEach(k => { const [, lo, sh, d, hi, half, dot, ext] = k.match(/^(,*)(#?)([0-7])('*)(_*)(\.?)(-*)$/); let b = Math.pow(.5, half.length); if (dot) b *= 1.5; b += ext.length; const len = b * 60 / bpm; if (+d) notes.push({ m: 60 + up + [0, 2, 4, 5, 7, 9, 11][d - 1] + (sh ? 1 : 0) + 12 * (hi.length - lo.length), t, len }); t += len; }); return { name, bpm, notes, end: t }; });

let api, box = null, ac = null, out = null, wave = null, strips = [], base = 60, size = 1, glide = true, sus = false, held = new Map(), voices = new Map(), game = null, wait = true, raf = 0, cv = null, sendQ = [], sendT = 0, heard = {};
const touch = () => matchMedia('(pointer: coarse)').matches, tall = () => touch() && innerHeight > innerWidth;

/* ---------- 声音 ---------- */
function audio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; out = ac.createGain(); out.gain.value = .8; out.connect(c).connect(ac.destination);
    wave = ac.createPeriodicWave(new Float32Array(10), new Float32Array([0, 1, .46, .26, .2, .11, .07, .035, .03, .012])); }
  if (ac.state !== 'running') ac.resume().catch(() => {}); return ac;
}
function tone(m, at, vol) {   // 一个音：两根微微走调的弦 + 琴槌那一下；高音衰减快
  const c = ac, f = 440 * 2 ** ((m - 69) / 12), g = c.createGain(), lp = c.createBiquadFilter(), d = Math.max(.9, 4.6 - (m - 36) * .055); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 9), at); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2.2), at + d * .7);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .004); g.gain.exponentialRampToValueAtTime(vol * .42, at + .16); g.gain.exponentialRampToValueAtTime(.0004, at + d); lp.connect(g).connect(out);
  const os = [-2.5, 2.5].map(k => { const o = c.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = k; o.connect(lp); o.start(at); o.stop(at + d + .05); return o; });
  const h = c.createOscillator(), hg = c.createGain(); h.type = 'triangle'; h.frequency.value = Math.min(3200, f * 3.1); hg.gain.setValueAtTime(vol * .22, at); hg.gain.exponentialRampToValueAtTime(.0003, at + .045); h.connect(hg).connect(out); h.start(at); h.stop(at + .05);
  return { stop(t = c.currentTime, r = .16) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(.0001, t, r / 3); os.forEach(o => o.stop(t + r * 2)); } catch {} } };
}
/* ---------- 弹 ---------- */
function press(m, who) {   // who：哪根手指 / 哪个按键
  if (m < LO || m > HI) return; audio(); voices.get(m)?.stop(ac.currentTime, .05); voices.set(m, tone(m, ac.currentTime, .3)); held.set(who, m); light(m, 'on', true); send(1, m); judge(m);
}
function lift(who) { const m = held.get(who); if (m == null) return; held.delete(who); if ([...held.values()].includes(m)) return; light(m, 'on', false); if (!sus) { voices.get(m)?.stop(); voices.delete(m); send(0, m); } }
function setSus(on) { if (sus === on) return; sus = on; box?.querySelector('.psus')?.setAttribute('aria-pressed', on); if (!on) { const h = new Set(held.values()); voices.forEach((v, m) => { if (!h.has(m)) { v.stop(); voices.delete(m); send(0, m); } }); } }
function light(m, c, on) { strips.forEach(s => s.keys.get(m)?.classList.toggle(c, on)); }
/* 朋友听得到：攒 120 毫秒一起发，带上相对时间，到那边按原来的间隔放 */
function send(k, m) { if (!api.peers()) return; const t = performance.now(); if (!sendQ.length) { sendQ.t = t; sendT = setTimeout(() => { api.send({ pn: sendQ.map(q => q) }); sendQ = []; }, 120); } sendQ.push([k, m, Math.round(t - sendQ.t)]); }
function got(d, from) {
  if (!Array.isArray(d.pn) || !api.hears(from)) return; const a = audio(); if (a.state !== 'running') return; const H = heard[from] ||= { v: new Map(), at: 0 }, t0 = a.currentTime + .05, vol = api.vol(from);
  d.pn.slice(0, 40).forEach(([k, m, dt]) => { m |= 0; if (m < LO || m > HI) return; const t = t0 + Math.min(300, Math.max(0, +dt || 0)) / 1000; H.v.get(m)?.stop(t, k ? .05 : .16); H.v.delete(m); if (k) H.v.set(m, tone(m, t, .2 * vol)); });
  if (d.pn.some(q => q[0])) { api.playing(from, Date.now() - H.at > 6e4); H.at = Date.now(); }
}

/* ---------- 琴键条 ---------- */
function strip(oct) {   // oct：这一排从哪个音开始
  const el = mk('div', 'kstrip'), bar = mk('div', 'kover'), view = mk('div', 'kview'), run = mk('div', 'krun'), thumb = mk('i'), s = { el, view, run, thumb, keys: new Map(), x: 0, w: 50, start: oct };
  for (let m = LO; m <= HI; m++) { const k = mk('div', isB(m) ? 'pk b' : 'pk w'); k.dataset.m = m; if (m % 12 === 0) k.append(mk('small', '', 'C' + (m / 12 - 1))); const l = mk('span'); k.append(l); s.keys.set(m, k); run.append(k); }
  view.append(run); bar.append(mk('div', 'kmini'), thumb); const prev = btn('◀', () => { s.start = Math.max(LO, s.start - 12); lay(s); }, 'btn kar'), next = btn('▶', () => { s.start = Math.min(HI - 12, s.start + 12); lay(s); }, 'btn kar'); prev.setAttribute('aria-label', '低八度'); next.setAttribute('aria-label', '高八度');
  const top = mk('div', 'ktop'); top.append(prev, bar, next); el.append(top, view);
  /* 手指：按下发声；滑奏模式划过去一路响，挪动模式拖着琴键走 */
  const at = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pk'); return k && run.contains(k) ? +k.dataset.m : null; }, pan = new Map();
  view.onpointerdown = e => { if (e.button) return; e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch {} if (!glide && touch()) pan.set(e.pointerId, { x: e.clientX, x0: s.x }); const m = at(e); if (m != null) press(m, 'p' + e.pointerId); };
  view.onpointermove = e => { const p = pan.get(e.pointerId); if (p) { if (Math.abs(e.clientX - p.x) > 8) { lift('p' + e.pointerId); setX(s, p.x0 - (e.clientX - p.x)); } return; } if (!held.has('p' + e.pointerId) && !(e.buttons & 1)) return; const m = at(e); if (m == null) return lift('p' + e.pointerId); if (m !== held.get('p' + e.pointerId)) { lift('p' + e.pointerId); press(m, 'p' + e.pointerId); } };
  view.onpointerup = view.onpointercancel = e => { pan.delete(e.pointerId); lift('p' + e.pointerId); }; view.oncontextmenu = e => e.preventDefault();
  let dr = false; const jump = e => { const r = bar.getBoundingClientRect(); setX(s, (e.clientX - r.left) / r.width * s.w * WH.length - view.clientWidth / 2); }; bar.onpointerdown = e => { dr = true; bar.setPointerCapture(e.pointerId); jump(e); }; bar.onpointermove = e => dr && jump(e); bar.onpointerup = bar.onpointercancel = () => dr = false;
  return s;
}
function setX(s, x) { const full = s.w * WH.length, v = s.view.clientWidth; s.x = Math.max(0, Math.min(full - v, x)); s.run.style.transform = `translateX(${-s.x}px)`; s.thumb.style.left = s.x / full * 100 + '%'; s.thumb.style.width = v / full * 100 + '%'; s.start = WH[Math.min(WH.length - 1, Math.round(s.x / s.w))]; }
function lay(s, lo, hi) {
  const v = s.view.clientWidth; if (!v) return;
  if (!touch()) { lo = base; hi = base + 28; }   // 电脑：正好是键盘两排能弹到的
  if (lo != null) { const a = wi(lo), n = wi(hi) - a + 1; s.w = Math.min(touch() ? 90 : 78, v / n); const pad = Math.max(0, (v - s.w * n) / 2); place(s); setX(s, a * s.w - pad); } else { const st = s.start; s.w = [40, 54, 72][size]; place(s); setX(s, wi(st) * s.w); }
  s.keys.forEach((k, m) => k.querySelector('span').textContent = touch() ? '' : LAB[m - base] || '');
}
function place(s) { s.run.style.width = s.w * WH.length + 'px'; s.keys.forEach((k, m) => { const b = isB(m), w = b ? s.w * .62 : s.w; k.style.left = (b ? wi(m) * s.w - w / 2 : wi(m) * s.w) + 'px'; k.style.width = w + 'px'; }); }
const keyX = (s, m) => (isB(m) ? wi(m) * s.w : (wi(m) + .5) * s.w) - s.x;
function relay() {
  if (!box) return; const two = tall() && !game; box.classList.toggle('two', two); box.classList.toggle('touch', touch()); if (strips.length !== (two ? 2 : 1)) { held.clear(); strips = two ? [strip(72), strip(60)] : [strip(60)]; box.querySelector('.kbs').replaceChildren(...strips.map(s => s.el)); }
  strips.forEach(s => game ? lay(s, game.lo, game.hi) : lay(s)); if (cv) { const d = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; } if (game) draw();
}

/* ---------- 跟弹 ---------- */
const LEAD = 2.4, COL = ['#E8662A', '#F5BE34', '#7FA83A', '#3E63A8'];
function start(i) {
  const s = SONGS[i]; stop(); const ms = s.notes.map(n => n.m), lo0 = Math.min(...ms), hi0 = Math.max(...ms), lo = lo0 - (isB(lo0) ? 1 : 0), hi = hi0 + (isB(hi0) ? 1 : 0); audio(); base = 60;
  game = { i, s, lo, hi: Math.max(hi, lo + 12 + (isB(lo + 12) ? 1 : 0)), t: -LEAD, last: performance.now(), notes: s.notes.map(n => ({ ...n, st: 0 })), perfect: 0, good: 0, miss: 0, wrong: 0, combo: 0, best: 0, fx: [] }; ui(); relay(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(raf); raf = 0; strips.forEach(s => s.keys.forEach(k => k.classList.remove('next'))); game = null; }
function judge(m) {
  const g = game; if (!g || g.over) return; const n = g.notes.filter(n => !n.st && n.m === m && Math.abs(n.t - g.t) < (wait ? .6 : .38)).sort((a, b) => a.t - b.t)[0];
  if (!n) { g.wrong++; if (!wait) g.combo = 0; return; } const d = Math.abs(n.t - g.t); n.st = 1; const ok = d < .17 || g.hold; ok ? g.perfect++ : g.good++; g.combo++; g.best = Math.max(g.best, g.combo); g.fx.push({ m, t: performance.now(), x: ok ? '好听' : '不错', c: ok ? '#E8662A' : '#3E63A8' });
}
function tick(now) {
  const g = game; if (!g) return; const dt = Math.min(.05, (now - g.last) / 1000); g.last = now; let t = g.t + dt; g.hold = false; const nx = g.notes.find(n => !n.st);
  if (wait && nx && t >= nx.t) { t = nx.t; g.hold = true; } else if (!wait) g.notes.forEach(n => { if (!n.st && g.t - n.t > .38) { n.st = 2; g.miss++; g.combo = 0; } });
  g.t = t; strips.forEach(s => s.keys.forEach((k, m) => k.classList.toggle('next', !!nx && nx.m === m && nx.t - g.t < .7))); draw(); if (g.t > g.s.end + .6) return finish(); raf = requestAnimationFrame(tick);
}
function draw() {
  const g = game, s = strips[0]; if (!cv || !g || !s) return; const c = cv.getContext('2d'), d = cv.width / (cv.clientWidth || 1), W = cv.clientWidth, Hh = cv.clientHeight, now = performance.now(); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, Hh);
  c.strokeStyle = '#EBDDBB'; c.lineWidth = 1.5; for (let i = wi(g.lo); i <= wi(g.hi) + 1; i++) { const x = i * s.w - s.x; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); }
  const v = Hh / LEAD; g.notes.forEach(n => { const y = Hh - (n.t - g.t) * v, h = Math.max(16, n.len * v - 6); if (y < 0 || y - h > Hh || n.st === 1 && n.t < g.t - .05) return; const w = (isB(n.m) ? .6 : .84) * s.w, x = keyX(s, n.m) - w / 2; c.globalAlpha = n.st === 2 ? .3 : 1; c.fillStyle = COL[n.m % 12 % 4]; c.strokeStyle = '#3A2415'; c.lineWidth = 2.4; c.beginPath(); c.roundRect(x, y - h, w, h, [7, 9, 6, 8]); c.fill(); c.stroke(); c.globalAlpha = 1;
    if (!touch() && LAB[n.m - base] && s.w > 24) { c.fillStyle = '#FFFDF6'; c.font = '700 17px system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeText(LAB[n.m - base], x + w / 2, y - 7); c.fillText(LAB[n.m - base], x + w / 2, y - 7); } });
  g.fx = g.fx.filter(f => now - f.t < 650); c.textAlign = 'center'; c.font = '700 19px KaiTi, system-ui'; g.fx.forEach(f => { const k = (now - f.t) / 650, x = keyX(s, f.m); c.globalAlpha = 1 - k; c.fillStyle = f.c; c.strokeStyle = '#FFFDF6'; c.lineWidth = 4; const L = window.I18N?.tr?.(f.x) || f.x; c.strokeText(L, x, Hh - 22 - k * 34); c.fillText(L, x, Hh - 22 - k * 34); }); c.globalAlpha = 1;
  const q = box.querySelector('.pscore'); if (q) q.textContent = g.combo > 2 ? `连着弹对 ${g.combo} 个` : g.hold ? '等你弹亮着的那个键' : '';
  const b = box.querySelector('.pprog i'); if (b) b.style.width = Math.max(0, Math.min(100, g.t / g.s.end * 100)) + '%';
}
function finish() {
  const g = game, n = g.notes.length, r = (g.perfect + g.good * .6 - (wait ? g.wrong * .3 : 0)) / n, star = r > .88 ? 3 : r > .6 ? 2 : 1; g.over = true; strips.forEach(s => s.keys.forEach(k => k.classList.remove('next'))); const e = mk('div', 'pend');
  e.append(mk('b', '', g.s.name), mk('div', 'pstars', '★'.repeat(star) + '☆'.repeat(3 - star)), mk('p', '', `弹对 ${g.perfect + g.good} / ${n} 个音`), mk('p', '', `最多连着弹对 ${g.best} 个`)); const f = mk('div', 'prow'); f.append(btn('再来一次', () => start(g.i), 'btn primary'), btn('换一首', () => { stop(); ui(); relay(); })); e.append(f); box.querySelector('.pstage').append(e);
}

/* ---------- 界面 ---------- */
function ui() {
  const h = mk('header'), st = mk('div', 'pstage'), x = btn('×', close, 'px'); x.setAttribute('aria-label', '关上琴'); cv = null; h.append(mk('b', '', game ? game.s.name : '钢琴'));
  if (game) { const p = mk('div', 'pprog'); p.append(mk('i')); h.append(p, btn('自由弹', () => { stop(); ui(); relay(); })); cv = mk('canvas'); cv.setAttribute('aria-hidden', 'true'); st.append(cv); h.append(mk('span', 'pscore')); }
  else { const l = mk('div', 'psongs'); SONGS.forEach((s, i) => l.append(btn(s.name, () => start(i), 'psong'))); const m = mk('div', 'pmode'); [['等我', true, '弹对了才往下走'], ['跟节奏', false, '不停，踩准拍子']].forEach(([t, v, tip]) => { const b = btn(t, () => { wait = v; ui(); relay(); }, 'pm'); b.title = tip; b.setAttribute('aria-pressed', wait === v); m.append(b); });
    const row = mk('div', 'plead'); row.append(mk('span', '', '跟着弹一首'), m); st.append(row, l, mk('p', 'ptip', touch() ? '直接弹就行。按住滑过去是滑奏，切到「挪琴键」可以拖着琴键走' : '直接用键盘弹：下排 Z–M，上排 Q–P，数字和中间一排是黑键。左右方向键换八度，空格是延音踏板')); }
  const t = mk('div', 'ptools'), su = btn('延音', () => setSus(!sus), 'btn psus'); su.setAttribute('aria-pressed', sus); t.append(su);
  if (touch() && !game) { const g = btn(glide ? '滑奏' : '挪琴键', () => { glide = !glide; g.textContent = glide ? '滑奏' : '挪琴键'; }), z = btn('琴键宽窄', () => { size = (size + 1) % 3; relay(); }); t.append(g, z); }
  if (!touch() && !game) { const o = d => { base = Math.max(LO, Math.min(HI - 28, base + d)); held.clear(); relay(); }; t.append(btn('低八度', () => o(-12)), btn('高八度', () => o(12))); }
  h.append(t, x); box.replaceChildren(h, st, box.kb); box.classList.toggle('play', !!game);
}
function open() {
  if (box) return; audio(); document.activeElement?.blur?.(); box = mk('section', 'piano'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '钢琴'); box.kb = mk('div', 'kbs'); strips = []; document.body.append(box); document.body.classList.add('pianoon'); ui(); relay();
}
function close() { stop(); setSus(false); voices.forEach(v => v.stop()); voices.clear(); held.clear(); box?.remove(); box = null; cv = null; strips = []; document.body.classList.remove('pianoon'); }
function init(a) {
  api = a; addEventListener('resize', () => requestAnimationFrame(relay));
  /* 琴开着时键盘归琴用，不再控制走路 */
  addEventListener('keydown', e => {
    if (!box || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const c = e.code;
    if (c === 'Escape') { e.stopImmediatePropagation(); return close(); } if (c === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); return setSus(true); }
    if ((c === 'ArrowLeft' || c === 'ArrowRight') && !game) { e.preventDefault(); e.stopImmediatePropagation(); base = Math.max(LO, Math.min(HI - 28, base + (c === 'ArrowLeft' ? -12 : 12))); return relay(); }
    if (c.startsWith('Arrow')) { e.preventDefault(); e.stopImmediatePropagation(); return; } if (!(c in CODE)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press(base + CODE[c], c);
  }, true);
  addEventListener('keyup', e => { if (!box) return; if (e.code === 'Space') setSus(false); else lift(e.code); }, true); addEventListener('blur', () => { [...held.keys()].forEach(lift); setSus(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) [...held.keys()].forEach(lift); });
}
return { init, open, close, got, isOpen: () => !!box, songs: SONGS, _g: () => game };
})();
