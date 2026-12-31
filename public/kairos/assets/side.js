/* 左侧面板：在场的人（每人单独调语音音量）、打开的网页（能调的就调音量）、我的头像。手机上是从下面拉起的面板 */
window.SIDE = (() => {
'use strict';
const $ = id => document.getElementById(id), KEY = 'kairos-side', mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path class="w" d="M15.5 8.5a4.5 4.5 0 0 1 0 7M18 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="x" d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
let api = null, pref = null, phoneOpen = false; const rows = new Map(), wrows = new Map();
const narrow = () => matchMedia('(max-width:820px)').matches;
try { const v = localStorage.getItem(KEY); if (v != null) pref = v === '1'; } catch {}
const isOpen = () => narrow() ? phoneOpen : pref ?? true;

/* 音量条：左边喇叭一点就静音/恢复，右边显示百分比 */
function slider(v, max, set) {
  const w = mk('div', 'vol'), b = mk('button', 'vb'), i = mk('input'), o = mk('output'); let last = v || 1;
  i.type = 'range'; i.min = 0; i.max = max; i.step = 5; i.value = Math.round(v * 100); i.setAttribute('aria-label', '音量'); b.innerHTML = SPK; b.type = 'button';
  const show = () => { const x = +i.value; o.textContent = x + '%'; w.classList.toggle('off', !x); b.setAttribute('aria-label', x ? '静音' : '恢复声音'); };
  i.oninput = () => { const x = +i.value / 100; if (x) last = x; set(x); show(); };
  b.onclick = () => { i.value = +i.value ? 0 : Math.round(last * 100); i.oninput(); };
  w.append(b, i, o); show();
  return { el: w, sync: x => { if (document.activeElement !== i) { i.value = Math.round(x * 100); show(); } } };
}

/* ---------- 在场的人 ---------- */
function row(k) {
  const el = mk('div', 'pr'), f = mk('span', 'pa'), t = mk('div', 'pt'), n = mk('b'), s = mk('small'), act = mk('button', 'btn pj2');
  el.dataset.id = k; t.append(n, s); el.append(f, t, act); act.hidden = true;
  const r = { el, f, n, s, act, face: -1 };
  if (k !== 'me') {
    const p = () => NET.peers.get(k); r.vol = slider(NET.voice.get(p()), 200, v => { const q = p(); if (q) NET.voice.set(q, v); }); el.append(r.vol.el);
    act.onclick = () => p()?.b.click();
  }
  rows.set(k, r); return r;
}
function fill(r, k) {
  let face, name, sub;
  if (k === 'me') { face = ME.faceIdx(); name = api.name() + '（我）'; sub = !NET.inRoom() ? '只有你' : api.micOn() ? '麦克风开着' : '麦克风关着'; }
  else {
    const p = NET.peers.get(k); face = p.face; name = p.name; sub = !p.on ? p.link : p.mic ? '麦克风开着' : '静音';
    r.act.textContent = p.b.textContent; r.act.hidden = p.b.hidden; r.vol.sync(NET.voice.get(p));
  }
  if (r.face !== face) { r.face = face; r.f.innerHTML = ME.faceSvg(face); }
  if (r.n.textContent !== name) r.n.textContent = name; if (r.s.textContent !== sub) r.s.textContent = sub;
}
function refresh() {
  if (!api) return; const box = $('ppl'), order = ['me', ...NET.peers.keys()], ids = new Set(order);
  rows.forEach((r, k) => { if (!ids.has(k)) { r.el.remove(); rows.delete(k); } });
  order.forEach((k, i) => { const r = rows.get(k) || row(k); fill(r, k); if (box.children[i] !== r.el) box.insertBefore(r.el, box.children[i] || null); });
  const n = order.length + ''; if ($('sideN').textContent !== n) $('sideN').textContent = n;
}
function talk(f) { rows.forEach((r, k) => r.el.classList.toggle('talk', f(k))); }

/* ---------- 打开的网页：[{key, name, state, cur, go, vol:{v,set}, note}] ---------- */
function wrow(x) {
  const el = mk('div', 'wr'), h = mk('button', 'wh'), n = mk('b'), s = mk('small'), note = mk('small', 'note'), r = { el, n, s, note, has: !!x.vol };
  h.append(n, s); el.append(h, note); h.onclick = () => r.go?.();
  if (x.vol) { r.vol = slider(x.vol.v, 100, v => r.set?.(v)); el.append(r.vol.el); }
  return r;
}
function wins(list) {
  const box = $('playing'), keys = new Set(list.map(x => x.key));
  wrows.forEach((r, k) => { if (!keys.has(k)) { r.el.remove(); wrows.delete(k); } });
  list.forEach((x, i) => {
    let r = wrows.get(x.key); if (!r || r.has !== !!x.vol) { r?.el.remove(); r = wrow(x); wrows.set(x.key, r); }
    r.go = x.go; r.set = x.vol?.set; r.n.textContent = x.name; r.s.textContent = x.state || ''; r.s.hidden = !x.state; r.note.textContent = x.note || ''; r.note.hidden = !x.note;
    r.el.classList.toggle('cur', !!x.cur); if (x.vol) r.vol.sync(x.vol.v);
    if (box.children[i] !== r.el) box.insertBefore(r.el, box.children[i] || null);
  });
  $('playEmpty').hidden = list.length > 0;
}

/* ---------- 开关 ---------- */
function apply() { const o = isOpen(); document.body.classList.toggle('side', o); $('sideOpen').hidden = o || narrow(); $('sideBtn').setAttribute('aria-pressed', o); }
function toggle(v) {
  const o = v ?? !isOpen();
  if (narrow()) phoneOpen = o; else { pref = o; try { localStorage.setItem(KEY, o ? '1' : '0'); } catch {} }
  apply(); if (o) refresh();
}
function init(a) {
  api = a; $('sideClose').onclick = () => toggle(false); $('sideOpen').onclick = () => toggle(true); $('sideBtn').onclick = () => toggle();
  matchMedia('(max-width:820px)').addEventListener('change', apply); apply(); refresh(); setInterval(refresh, 1000);
}
return { init, refresh, wins, talk, toggle, slider };
})();
