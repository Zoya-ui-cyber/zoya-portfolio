/* 成员画面：右侧固定显示每个人的摄像头；点一个人放大到房间区域（演讲者模式），可全屏，可跟随正在说话的人 */
window.CAMS = (() => {
'use strict';
const $ = id => document.getElementById(id), KEY = 'kairos-cams', mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let api = null, on = false, spot = null, auto = false, ac = null, stageId = null; const tiles = new Map(), level = new Map(), talk = new Map();
try { on = localStorage.getItem(KEY) === '1'; } catch {}

/* 每个人：id、名字、头像、画面、是否静音 */
function people() {
  const me = { id: 'me', name: api.name() + '（我）', face: ME.faceIdx(), track: ME.camTrack(), mic: api.micOn(), self: true };
  return [me, ...[...NET.peers.values()].filter(p => p.x != null || p.on).map(p => ({ id: p.id, name: p.name, face: p.face, stream: p.cam && !NET.blocked?.(p.id) && (p.on || NET.party()) && p.stream.getVideoTracks().length ? p.stream : null, mic: p.mic, link: p.on ? '' : p.link, audio: NET.blocked?.(p.id) ? null : p.a.srcObject }))];
}
function feed(v, src) { if (v.srcObject !== src) { v.srcObject = src; if (src) v.play().catch(() => {}); } }
function tile(q) {
  let t = tiles.get(q.id);
  if (!t) {
    const el = mk('div', 'ct'), v = mk('video'), f = mk('div', 'cf'), n = mk('span', 'cn'), b = mk('button', 'cb', '放大');
    v.muted = v.autoplay = v.playsInline = true; b.onclick = e => { e.stopPropagation(); show(spot === q.id ? null : q.id); };
    el.tabIndex = 0; el.onclick = () => show(spot === q.id ? null : q.id); el.ondblclick = () => { show(q.id); full(); }; el.onkeydown = e => { if (e.key === 'Enter') el.click(); };
    el.append(f, v, n, b); t = { el, v, f, n, b, face: -1 }; tiles.set(q.id, t);
  }
  const src = q.self ? (q.track ? (t.ms?.getVideoTracks()[0] === q.track ? t.ms : t.ms = new MediaStream([q.track])) : null) : q.stream;
  feed(t.v, src); t.v.hidden = !src; t.f.hidden = !!src; t.v.classList.toggle('mirror', !!q.self);
  if (t.face !== q.face) { t.face = q.face; t.f.innerHTML = ME.faceSvg(q.face); }
  t.n.textContent = q.name + (q.mic ? '' : ' · 静音') + (q.link ? ' · ' + q.link : ''); t.el.setAttribute('aria-label', q.name);
  t.el.classList.toggle('cur', spot === q.id); t.b.textContent = spot === q.id ? '收起' : '放大';
  return t;
}
function refresh() {
  if (!api) return; const list = people(), ids = new Set(list.map(q => q.id));
  [...tiles.keys()].forEach(k => { if (!ids.has(k)) { tiles.get(k).v.srcObject = null; tiles.delete(k); level.delete(k); } });
  if (spot && !ids.has(spot)) show(null);
  $('camList').replaceChildren(...list.map(q => tile(q).el)); $('camN').textContent = `${list.length} 人`;
  list.forEach(q => q.audio && listen(q.id, q.audio)); const m = api.micTrack(); if (m) listen('me', new MediaStream([m])); else level.delete('me');
  big();
}
/* 演讲者模式：大画面放在房间区域 */
function show(id) { spot = id; NET.sfuSoon(); if (!id && document.fullscreenElement === $('spot')) document.exitFullscreen(); $('spot').hidden = !id; document.body.classList.toggle('spotting', !!id); refresh(); }
function big() {
  if (!spot) return; const q = people().find(x => x.id === spot); if (!q) return show(null); const t = tiles.get(spot), v = $('spotV');
  feed(v, t.v.srcObject); v.hidden = !t.v.srcObject; v.classList.toggle('mirror', !!q.self); $('spotF').hidden = !!t.v.srcObject;
  if ($('spotF').dataset.f !== String(q.face)) { $('spotF').dataset.f = q.face; $('spotF').innerHTML = ME.faceSvg(q.face); }
  $('spotN').textContent = q.name + (t.v.srcObject ? '' : ' · 没开摄像头');
}
function full() { const s = $('spot'); if (document.fullscreenElement === s) document.exitFullscreen(); else s.requestFullscreen?.().catch(() => {}); }
/* 谁在说话：绿色描边；打开“跟随说话的人”时自动放大 */
function listen(id, stream) {
  const old = level.get(id); if (old?.s === stream) return;
  try { ac ||= new AudioContext(); const a = ac.createAnalyser(); a.fftSize = 512; ac.createMediaStreamSource(stream).connect(a); level.set(id, { s: stream, a, d: new Uint8Array(a.fftSize) }); } catch {}
}
setInterval(() => {
  if (!api || !(on || NET.party() || document.body.classList.contains('side') || document.body.classList.contains('carding'))) return; if (ac?.state === 'suspended') ac.resume().catch(() => {}); let loud = null, top = 0; const t = performance.now();
  level.forEach((x, id) => { if (id !== 'me' && (NET.blocked?.(id) || NET.deaf?.(id))) return; x.a.getByteTimeDomainData(x.d); let s = 0; for (const v of x.d) s += (v - 128) ** 2; const r = Math.sqrt(s / x.d.length); if (r > 4) { talk.set(id, t); if (r > top && id !== 'me') { top = r; loud = id; } } });
  tiles.forEach((x, id) => x.el.classList.toggle('talk', t - (talk.get(id) || 0) < 700)); window.SIDE?.talk(id => t - (talk.get(id) || 0) < 700); window.TABLE?.talk?.(id => t - (talk.get(id) || 0) < 700);
  if (auto && loud && loud !== spot && t - (auto.t || 0) > 2500) { auto.t = t; show(loud); }
}, 150);
function toggle(v) { on = v ?? !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} document.body.classList.toggle('cams', on); $('camsBtn').setAttribute('aria-pressed', on); if (!on) show(null); refresh(); }
function init(a) {
  api = a; $('camsBtn').onclick = () => toggle(); $('camClose').onclick = () => toggle(false); $('spotClose').onclick = () => show(null); $('spotFull').onclick = full; $('spot').ondblclick = full;
  $('spotAuto').onclick = () => { auto = auto ? false : { t: 0 }; $('spotAuto').setAttribute('aria-pressed', !!auto); $('spotAuto').textContent = auto ? '跟随说话的人：开' : '跟随说话的人'; };
  document.addEventListener('fullscreenchange', () => { $('spotFull').textContent = document.fullscreenElement === $('spot') ? '退出全屏' : '全屏'; });
  toggle(on);
}
/* 派对模式里给谁清楚画面：自己点了放大的人，或者游戏指定的发言人（谁是卧底、狼人杀轮到谁说话）。平时不自动放大 */
const bigId = () => spot || stageId;
function stage(id) { if (stageId === id) return; stageId = id || null; NET.sfuSoon(); }
return { init, refresh, show, toggle, bigId, stage, stageId: () => stageId };
})();
