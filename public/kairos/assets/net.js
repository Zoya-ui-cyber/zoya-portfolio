/* 2–6 人联机：Supabase Realtime 只做进房与牵线，画面、声音、位置走浏览器直连。
   派对模式（最多 12 人）：画面和声音改走 SFU（sfu.js），直连只传位置和牌桌消息 */
window.NET = (() => {
'use strict';
const $ = id => document.getElementById(id), OWN = 'kairos-owner';
let party = false; const max = () => party ? 12 : 6;
const cfg = window.KAIROS_NET || {};
let ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.miwifi.com:3478', 'stun:stun.l.google.com:19302'] }, ...(cfg.turn || [])];
const STUN = ICE; let iceEnd = 0;
/* 中转：向作品集后端要临时通行证；要不到就只用直连 */
async function ice() {
  if (Date.now() < iceEnd || location.protocol === 'file:') return;
  try {
    const r = await fetch('/api/kairos-turn', { method: 'POST', headers: ACCT.token ? { Authorization: 'Bearer ' + ACCT.token } : {}, signal: AbortSignal.timeout(5000) }); if (!r.ok) throw 0;
    const d = await r.json(); ICE = [...STUN, ...d.iceServers]; iceEnd = Date.now() + d.ttl * 500;
  } catch { iceEnd = Date.now() + 30e3; }
}
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const enc = s => new TextEncoder().encode(s), clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, n);
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };

let api, sb = null, ch = null, me = null, dev = null, hel = new Set(), rid = null, owner = null, admitted = false, rev = 0, token = 0, tries = 0;
const peers = new Map();
const urlRoom = () => { const r = new URLSearchParams(location.search).get('room'); return /^[\w-]{22}$/.test(r || '') ? r : null; };

/* ---------- 房主身份：房间号 = 公钥指纹 ---------- */
const fp = async k => b64(await crypto.subtle.digest('SHA-256', enc(k.x + '.' + k.y))).slice(0, 22);
async function loadOwner(id) {
  try {
    const s = JSON.parse(localStorage.getItem(OWN)); if (!s || (id && s.id !== id)) return null;
    return { id: s.id, pub: { x: s.jwk.x, y: s.jwk.y }, key: await crypto.subtle.importKey('jwk', s.jwk, ALG, false, ['sign']) };
  } catch { return null; }
}
async function makeOwner() {
  const p = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']), jwk = await crypto.subtle.exportKey('jwk', p.privateKey), id = await fp(jwk);
  if (ACCT.me) {   // 房主身份存进账号，换设备还是同一个房间号
    const k = await ACCT.rpc('kairos_owner', { p_key: { id, jwk } }); try { localStorage.setItem(OWN, JSON.stringify(k)); } catch {}
    return { id: k.id, pub: { x: k.jwk.x, y: k.jwk.y }, key: await crypto.subtle.importKey('jwk', k.jwk, ALG, false, ['sign']) };
  }
  try { localStorage.setItem(OWN, JSON.stringify({ id, jwk })); } catch {}
  return { id, pub: { x: jwk.x, y: jwk.y }, key: p.privateKey };
}

/* ---------- 消息 ---------- */
function send(type, data, to) { ch?.send({ type: 'broadcast', event: 'm', payload: { ...data, type, from: me, to } }); }
/* 牌桌消息：直连通道只发给对方本人；还没连上时退回服务器（带收件人） */
function game(d, to) {
  if (!ch || !admitted) return; const s = JSON.stringify(d);
  (to ? [peers.get(to)].filter(Boolean) : [...peers.values()]).forEach(p => { if (p.gc?.readyState === 'open') p.gc.send(s); else send('g', { d }, p.id); });
}
function fast(type, data) {   // 能走直连就不占用服务器
  const s = JSON.stringify({ ...data, type }); let rest = false;
  peers.forEach(p => { if (p.dc?.readyState === 'open') p.dc.send(s); else rest = true; });
  if (rest && Date.now() - (fast.t || 0) > 450) { fast.t = Date.now(); send(type, data); }
}
const myState = () => ({ party: owner ? party : undefined, sfu: party ? SFU.info() : null, name: api.name(), face: ME.faceIdx(), cam: !!ME.camTrack(), mic: !!mic, bc: bc && !!mic, using: api.using(), media: show ? { name: show.name, kind: show.kind, u: show.u } : null, own: !!owner, dev, doors: api.doors?.(), fl: api.fl?.() | 0, farm: api.farm?.(), ...ME.pos() });
function state(to) { if (ch && admitted) send('state', { s: myState() }, to); }
let st = 0; function stateSoon() { clearTimeout(st); st = setTimeout(() => state(), 120); }

async function onMsg(m) {
  if (!m || m.from === me || (m.to && m.to !== me) || !admitted) return;
  if (m.type === 'room') return gotRoom(m);
  if (m.type === 'hello') { hel.add(m.from); state(m.from); if (owner) pushRoom(m.from); return; }
  const p = peers.get(m.from); if (!p) return;
  if (m.type === 'sync') return api.sync(m);
  if (m.type === 'g') return api.game?.(m.d, m.from);
  if (m.type === 'state') gotState(p, m.s || {});
  else if (m.type === 'pos') gotPos(p, m);
  else if (m.type === 'rtc') p.q = (p.q || Promise.resolve()).then(() => gotRtc(p, m)).catch(e => console.warn('rtc', e));
}
function gotPos(p, m) { const x = +m.x, y = +m.y; if (isFinite(x) && isFinite(y)) { const f = m.fl === 1 ? 1 : 0, sw = (p.fl | 0) !== f; p.fl = f; p.tx = Math.min(31, Math.max(-1, x)); p.ty = Math.min(17, Math.max(-2, y)); if (p.x == null || sw) { p.x = p.tx; p.y = p.ty; } glide(); voice(p); } }
function gotState(p, s) {
  const was = p.media?.name;
  const nm = p.name; p.name = clean(s.name, 10) || '访客'; if (nm !== p.name) voice(p); p.face = AV.isU(s.face) ? s.face : s.face | 0; p.cam = !!s.cam; p.mic = !!s.mic; { const ob = !!p.bc; p.bc = !!s.bc; if (ob !== p.bc) { voice(p); bcUI(); } } p.own = !!s.own; p.dev = typeof s.dev === 'string' ? s.dev.slice(0, 16) : null;
  if (dev && p.dev === dev && hel.has(p.id) && !p.took) { p.took = 1; api.replaced?.(p.id); }   // 同一账号在新设备进来：这台让位
  p.using = s.using && typeof s.using.u === 'string' ? { u: s.using.u.slice(0, 40), url: api.safeUrl(s.using.url), with: typeof s.using.with === 'string' ? s.using.with.slice(0, 40) : null, m: !!s.using.m, all: Array.isArray(s.using.all) ? s.using.all.slice(0, 20).map(String) : [] } : null;
  const sf = s.sfu, nm2 = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : null;
  p.sfu = sf && nm2(sf.s) ? { s: sf.s, a: nm2(sf.a), v: nm2(sf.v) } : null;
  if (p.own && !owner && typeof s.party === 'boolean' && s.party !== party) setParty(s.party);
  p.media = s.media ? { name: clean(s.media.name, 60), kind: ['screen', 'photo'].includes(s.media.kind) ? s.media.kind : 'video', u: clean(s.media.u, 24) } : null;
  api.gotDoors?.(s.doors); api.gotFarm?.(s.farm); gotPos(p, s); paint(p); api.peersChanged(); sfuSoon();
  if (was && !p.media) api.mediaEnded(p.id); else if (p.media) api.mediaLive(p); api.partnerMoved(p.id, p.name, p.using?.all || []);
}

/* ---------- 房间内容（只认房主签名） ---------- */
async function pushRoom(to) {
  if (!owner || !ch) return;
  const p = JSON.stringify(api.roomData()), r = Date.now();
  const sig = b64(await crypto.subtle.sign(SIG, owner.key, enc(rid + '.' + r + '.' + p)));
  send('room', { p, r, sig, pub: owner.pub }, to);
}
async function gotRoom(m) {
  if (owner || typeof m.p !== 'string' || m.p.length > 120000 || !(m.r >= rev)) return;
  try {
    const pub = { x: String(m.pub.x), y: String(m.pub.y) }; if (await fp(pub) !== rid) return;
    const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', ...pub, ext: true }, ALG, false, ['verify']);
    if (!await crypto.subtle.verify(SIG, k, un64(m.sig), enc(rid + '.' + m.r + '.' + m.p)) || !(m.r >= rev)) return;
    const first = !rev; rev = m.r; api.applyRoom(JSON.parse(m.p)); if (!first) api.toast('房主更新了房间');
  } catch (e) { console.warn('room', e); }
}

/* ---------- 进出房间 ---------- */
let libP = null;
const lib = () => window.supabase ? Promise.resolve() : libP ||= new Promise((ok, no) => { const s = mk('script'); s.src = 'assets/supabase.js?v=2701020220'; s.onload = ok; s.onerror = () => { libP = null; no(); }; document.head.append(s); });
async function join(id) {
  if (!api.canOnline()) return api.toast('联机需要高级账号');
  const my = ++token; rid = id; rev = 0; tries = 0; status('正在连接…');
  try { await lib(); } catch { status('联机组件没加载出来，刷新重试'); return; }
  party = new URLSearchParams(location.search).get('party') === '1';
  await ice(); owner = await loadOwner(id); if (my !== token) return;
  document.body.classList.toggle('guest', !owner); api.roleChanged(!!owner);
  const priv = !!cfg.account?.private; if (priv) { sb = ACCT.client; await sb.realtime.setAuth(ACCT.token); if (my !== token) return; }
  me = crypto.randomUUID(); hel.clear(); dev = null;
  if (ACCT.me?.id) { try { dev = b64(await crypto.subtle.digest('SHA-256', enc(ACCT.me.id + '.' + id))).slice(0, 16); } catch {} if (my !== token) return; }   // 账号+房间的指纹，不外传账号本身
  sb ||= window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const c = ch = sb.channel('kairos-' + id, { config: { private: priv, broadcast: { self: false }, presence: { key: me } } });
  let first = true;
  const sync = () => {
    if (c !== ch) return;
    const ids = Object.keys(c.presenceState()).filter(k => k !== me);
    if (first) { first = false; if (ids.length >= max()) { leave(); api.full(); return; } admitted = true; if (party) setParty(true, true); }
    ids.forEach(k => { if (!peers.has(k) && peers.size < max() - 1) addPeer(k); });
    [...peers.keys()].forEach(k => { if (!ids.includes(k)) dropSoon(k); else if (peers.get(k).bye) { clearTimeout(peers.get(k).bye); peers.get(k).bye = 0; } });
    status();
  };
  c.on('presence', { event: 'sync' }, sync).on('broadcast', { event: 'm' }, e => onMsg(e.payload));
  c.subscribe(async s => {
    if (c !== ch) return;
    if (s === 'SUBSCRIBED') { tries = 0; await c.track({ t: Date.now() }); setTimeout(() => { if (c === ch && admitted) { send('hello', {}); state(); if (owner) pushRoom(); } }, 600); if (!owner) setTimeout(() => { if (c === ch && !rev) api.toast('房主还没来，先看到的是默认房间'); }, 5000); }
    else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { if (++tries >= 2) status('连不上房间服务器，正在重试…'); }
  });
}
function dropSoon(id) { const p = peers.get(id); if (p && !p.bye) p.bye = setTimeout(() => drop(id), 4000); }
function leave() {
  token++; const c = ch; ch = null; admitted = false; [...peers.keys()].forEach(drop); SFU.stop(); party = false; document.body.classList.remove('party'); if (c) { c.untrack().catch(() => {}); sb.removeChannel(c); }
  bc = false; micOff(); rid = null; owner = null; document.body.classList.remove('guest'); api?.roleChanged(true); status();
}
async function invite() {
  if (location.protocol === 'file:') return api.toast('联机要从线上网址打开');
  if (!cfg.url) return api.toast('还没有配置联机服务');
  if (!api.canOnline()) return api.toast('联机需要高级账号，普通账号可以布置自己的房间');
  if (rid && !owner) {   // 正在别人房间里做客：先离开，回到自己的房间再开
    if (await api.ask('离开现在这个房间，打开你自己的房间？之后把邀请链接发给朋友就行。', '开我的房间') !== 'yes') return;
    leave(); const u = new URL(location.href); u.searchParams.delete('room'); u.searchParams.delete('party'); history.replaceState(null, '', u);
  }
  if (!rid) {
    try { owner = await loadOwner() || await makeOwner(); } catch (e) { return api.toast(ACCT.say(e)); }
    const u = new URL(location.href); u.searchParams.set('room', owner.id); history.replaceState(null, '', u); join(owner.id);
  }
  $('invLink').value = location.href.split('#')[0]; $('inv').showModal(); $('invLink').select();
}
function status(msg) {
  const n = peers.size + 1, t = $('meChip'); if (!api) return;
  t.textContent = msg || (rid ? `${api.name()} · ${n} 人在线` : `${api.name()} · 在线`);
  t.classList.toggle('warn', !!msg); $('invN').textContent = msg || `现在 ${n} 人，最多 ${max()} 人`;
  $('micBtn').hidden = !rid; $('bcBtn').hidden = !rid; bcUI(); $('inviteBtn').hidden = false; $('inviteBtn').textContent = !rid ? '邀请朋友' : owner ? '邀请链接' : '开我的房间';   // 在别人房间里：同一个位置换成开自己的房间
}

/* ---------- 成员头像 ---------- */
function addPeer(id) {
  const el = mk('div', 'peer'), f = mk('div', 'pf'), v = mk('video', 'pv'), n = mk('span', 'pn'), a = mk('audio'), b = mk('button', 'pj btn');
  v.autoplay = v.playsInline = v.muted = true; v.hidden = true; a.autoplay = true; b.hidden = true;
  el.append(f, v, n, b, a); $('peers').append(el);
  const p = { id, el, f, v, n, a, b, face: 0, name: '…', link: '连接中' }; peers.set(id, p);
  b.onclick = () => p.media ? api.watchMedia(p) : p.using && api.joinUse(p.using.u, p.id, p.name);
  rtc(p); paint(p); api.peersChanged(); setTimeout(() => { if (peers.get(id) === p) { state(id); if (owner) pushRoom(id); } }, 900);
}
function drop(id) { const p = peers.get(id); if (!p) return; sfuSoon(); clearTimeout(p.bye); clearTimeout(p.retry); clearTimeout(p.dog); peers.delete(id); bcUI(); p.pc?.close(); try { p.gsrc?.disconnect(); p.gn?.disconnect(); } catch {} p.el.remove(); api.dock(); api.mediaEnded(id); api.partnerMoved(id, p.name, []); api.peersChanged(); status(); fixUI(); }
function paint(p) {
  if (p.fface !== p.face) { p.fface = p.face; p.f.innerHTML = ME.faceSvg(p.face); } const live = p.cam && !blocked(p.id) && (party ? p.stream.getVideoTracks().length > 0 : p.on); p.v.hidden = !live; p.f.hidden = live;
  const it = p.using && api.itemName(p.using.u);
  p.n.textContent = p.name + (p.mic ? '' : ' · 静音') + (p.on ? '' : ` · ${p.link}`);
  const same = p.using?.with === me; let t = '';
  if (p.media) t = { screen: '看屏幕', photo: '看照片' }[p.media.kind] || '看放映'; else if (it && !same) t = '一起看 ' + it;
  p.b.textContent = t; p.b.hidden = !t || api.alreadyWith(p.id, p); p.offer = p.b.hidden ? '' : `${p.name}：${t}`; api.dock();
  place(); window.CAMS?.refresh(); window.SIDE?.refresh();
}
function place() { peers.forEach(p => { if (p.x == null || (p.fl | 0) !== (api.fl?.() | 0)) { p.el.hidden = true; return; } p.el.hidden = false; const q = api.screen(p.x, p.y), d = Math.max(54, Math.min(190, q.m * .85)); p.el.style.left = q.x + 'px'; p.el.style.top = q.y + 'px'; p.el.dataset.wy = p.y; p.el.style.setProperty('--d', d + 'px'); }); api?.occlude?.(); }
let gl = 0, gt = 0;
function glide() {
  if (gl) return; gt = performance.now();
  const f = n => { const k = 1 - Math.exp(-(n - gt) / 110); gt = n; let go = false; peers.forEach(p => { if (p.x == null) return; const dx = p.tx - p.x, dy = p.ty - p.y; if (Math.abs(dx) + Math.abs(dy) > .004) { p.x += dx * k; p.y += dy * k; go = true; } else { p.x = p.tx; p.y = p.ty; } }); place(); gl = go ? requestAnimationFrame(f) : 0; };
  gl = requestAnimationFrame(f);
}

/* ---------- WebRTC：四条轨固定顺序（麦、摄像头、放映声、放映画面），开关只换轨不重新协商 ---------- */
function rtc(p) {
  p.pc?.close(); const pc = p.pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' }); p.offerer = me > p.id; p.cand = []; p.on = false;
  p.stream = new MediaStream(); p.show = new MediaStream(); p.dc = pc.createDataChannel('d', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
  p.dc.onmessage = e => { try { const m = JSON.parse(e.data); if (m.type === 'pos') gotPos(p, m); } catch {} };
  p.gc = pc.createDataChannel('g', { negotiated: true, id: 1 });   // 牌桌：不丢、按顺序
  p.gc.onmessage = e => { try { api.game?.(JSON.parse(e.data), p.id); } catch {} };
  pc.onicecandidate = e => e.candidate && send('rtc', { c: e.candidate.toJSON() }, p.id);
  pc.ontrack = e => {
    const i = pc.getTransceivers().indexOf(e.transceiver);
    if (i === 0) { p.a.srcObject = new MediaStream([e.track]); hear(p); voice(p); }
    else if (i === 1) { p.stream.addTrack(e.track); p.v.srcObject = p.stream; p.v.play().catch(() => {}); }
    else { p.show.addTrack(e.track); if (p.media) api.mediaLive(p); }
  };
  pc.onconnectionstatechange = () => {
    if (pc !== p.pc) return; const s = pc.connectionState; p.on = s === 'connected';
    if (s === 'connected') { p.fails = 0; kind(p); setTimeout(() => peers.get(p.id) === p && kind(p), 3000); feed(p); api.peersChanged(); stateSoon(); }
    if (s === 'disconnected') { p.link = '重连中'; again(p, 5000); }
    if (s === 'failed') { p.link = '视频连不通，重试中'; again(p); }
    paint(p); fixUI();
  };
  again(p, 15000);
  if (p.offerer) { ['audio', 'video', 'audio', 'video'].forEach(k => pc.addTransceiver(k, { direction: 'sendrecv' })); codecs(pc.getTransceivers()[3]); feed(p); p.retry = setTimeout(() => offer(p), 700); }
}
/* 没连上就一直重试，间隔逐渐拉长到 15 秒 */
function again(p, ms) {
  const pc = p.pc; clearTimeout(p.dog);
  p.dog = setTimeout(async () => {
    if (pc !== p.pc || !peers.has(p.id) || p.on) return;
    p.fails = (p.fails || 0) + 1; p.link = '视频连不通，重试中'; paint(p); fixUI(); await ice(); await redo(p).catch(e => console.warn('rtc', e)); if (peers.has(p.id) && !p.on) again(p, 15000);
  }, ms ?? Math.min(15000, 1500 * ((p.fails || 0) + 1)));
}
async function redo(p) {
  if (p.pc.signalingState === 'closed') return; p.pc.setConfiguration({ iceServers: ICE, bundlePolicy: 'max-bundle' });
  if (p.offerer) await offer(p, true); else send('rtc', { again: 1 }, p.id);
}
/* 浏览器拦住声音或连不上时，给一个能点的恢复按钮 */
function hear(p) { p.a.play().then(() => { p.mute = false; fixUI(); }, e => { if (e.name === 'NotAllowedError') { p.mute = true; fixUI(); } }); }
function fixUI() { const l = [...peers.values()], b = $('fixBtn'), m = l.some(p => p.mute), f = l.some(p => !p.on && p.fails); b.hidden = !m && !f; b.textContent = m ? '没有声音，点这里恢复' : '重新连接'; }
async function fix() { $('fixBtn').disabled = true; for (const p of [...peers.values()]) { if (p.mute) hear(p); if (!p.on) await ice().then(() => redo(p)).catch(() => {}); } setTimeout(() => { $('fixBtn').disabled = false; fixUI(); }, 2500); }
async function offer(p, restart) {
  const pc = p.pc; if (pc.signalingState !== 'stable' && !(restart && pc.signalingState === 'have-local-offer')) return;
  await setLocal(pc, await pc.createOffer({ iceRestart: !!restart })); p.seq = (p.seq || 0) + 1; send('rtc', { d: pc.localDescription.toJSON(), n: p.seq }, p.id);
  clearTimeout(p.retry); p.retry = setTimeout(() => { if (!p.on && pc === p.pc && pc.signalingState === 'have-local-offer') send('rtc', { d: pc.localDescription.toJSON(), n: p.seq }, p.id); }, 4000);
}
async function gotRtc(p, m) {
  const pc = p.pc;
  if (m.again) { if (p.offerer && !p.on) await redo(p); return; }
  if (m.d) {
    if (m.d.type === 'offer') {
      if (p.offerer) return;
      await pc.setRemoteDescription(m.d); pc.getTransceivers().forEach(t => { t.direction = 'sendrecv'; }); codecs(pc.getTransceivers()[3]); feed(p);
      await setLocal(pc, await pc.createAnswer()); send('rtc', { d: pc.localDescription.toJSON(), n: m.n }, p.id);
    } else { if (pc.signalingState !== 'have-local-offer' || (m.n != null && m.n !== p.seq)) return; await pc.setRemoteDescription(m.d); feed(p); }
    for (const c of p.cand.splice(0)) await pc.addIceCandidate(c).catch(() => {});
  } else if (m.c) { if (pc.remoteDescription) await pc.addIceCandidate(m.c).catch(() => {}); else p.cand.push(m.c); }
}
async function kind(p) {
  try { const s = await p.pc.getStats(); let r = ''; s.forEach(x => { if (x.type === 'candidate-pair' && x.state === 'succeeded' && x.nominated) { const l = s.get(x.localCandidateId); r = l?.candidateType === 'relay' ? '中转' : '直连'; } }); p.el.title = r ? `${p.name}：${r}` : ''; } catch {}
}
/* 共享画面用哪种编码：显卡能硬件编码的优先（AV1 > VP9 > H.264），都不行就用 H.264，CPU 压力最小。
   以前固定 AV1/VP9，很多电脑只能用 CPU 硬算，开着 Adobe 之类的软件就会卡 */
let hw = null, down = 1, busy = 0, calm = 0, told = false, info = {};
(async () => {
  const mc = navigator.mediaCapabilities, ok = async m => { try { const r = await mc.encodingInfo({ type: 'webrtc', video: { contentType: m, width: 1920, height: 1080, bitrate: 4e6, framerate: 30 } }); return r.supported && r.powerEfficient; } catch { return false; } };
  let h = 'video/H264'; if (mc?.encodingInfo) for (const m of ['video/AV1', 'video/VP9', 'video/H264']) if (await ok(m)) { h = m; break; }
  hw = h; peers.forEach(feed);
})();
function pickCodec(l) {
  if (!hw || !l?.length) return null;
  for (const m of [hw, 'video/H264', 'video/VP8']) { const c = l.find(c => c.mimeType === m && (m !== 'video/H264' || /packetization-mode=1/.test(c.sdpFmtpLine || ''))) || l.find(c => c.mimeType === m); if (c) return c; }
  return null;
}
/* 电脑忙（编码受 CPU 限制）就先降分辨率，缓过来再升回去 */
setInterval(async () => {
  if (!show?.v || !peers.size) { busy = calm = 0; return; }
  let cpu = false;
  for (const p of peers.values()) {
    const t = p.on && p.pc?.getTransceivers()[3]; if (!t) continue;
    try { const r = await t.sender.getStats(); r.forEach(x => { if (x.type === 'outbound-rtp' && x.kind === 'video') { if (x.qualityLimitationReason === 'cpu') cpu = true; info = { codec: r.get(x.codecId)?.mimeType, enc: x.encoderImplementation, hw: x.powerEfficientEncoder, w: x.frameWidth, h: x.frameHeight, fps: x.framesPerSecond, why: x.qualityLimitationReason }; } }); } catch {}
  }
  if (cpu) { calm = 0; if (++busy >= 2 && down < 2) { down = down < 1.5 ? 1.5 : 2; busy = 0; feedAll(); if (!told) { told = true; api.toast('电脑有点忙，共享画面先降低一点清晰度'); } } }
  else { busy = 0; if (down > 1 && ++calm >= 15) { down = down > 1.5 ? 1.5 : 1; calm = 0; feedAll(); } }
}, 2000);
/* 各种编码都要协商进去，实际用哪种由发送方按自己的显卡决定 */
function codecs(t) {
  try {
    const l = RTCRtpReceiver.getCapabilities('video').codecs, w = c => ['video/AV1', 'video/VP9', 'video/VP8', 'video/H264'].indexOf(c.mimeType);
    t?.setCodecPreferences([...l.filter(c => w(c) >= 0).sort((a, b) => w(a) - w(b)), ...l.filter(c => w(c) < 0)]);
  } catch {}
}
/* 看到的共享实际多清楚：分辨率、码率、线路 */
async function quality(p) {
  const st = await p.pc.getStats(), o = {}; st.forEach(x => {
    if (x.type === 'inbound-rtp' && x.kind === 'video' && x.mid === '3') { const l = p.qs; p.qs = { b: x.bytesReceived, t: x.timestamp }; o.w = x.frameWidth; o.h = x.frameHeight; o.fps = x.framesPerSecond | 0; if (l && x.timestamp > l.t) o.mbps = (x.bytesReceived - l.b) * 8 / (x.timestamp - l.t) / 1000; }
    if (x.type === 'candidate-pair' && x.state === 'succeeded' && x.nominated) o.via = [st.get(x.localCandidateId), st.get(x.remoteCandidateId)].some(c => c?.candidateType === 'relay') ? '中转' : '直连';
  });
  return o.w && o.mbps != null ? `${o.w}×${o.h} · ${o.fps} 帧 · ${o.mbps.toFixed(1)} Mbps · ${o.via || ''}` : '';
}
/* 声音允许双声道：平时说话还是单声道，唱 KTV 时才有左右回声 */
async function setLocal(pc, d) {
  const pt = [...d.sdp.matchAll(/a=rtpmap:(\d+) opus\/48000\/2/gi)].map(m => m[1]); let sdp = d.sdp; new Set(pt).forEach(n => { sdp = sdp.replace(new RegExp(`(a=fmtp:${n} )(?!.*stereo=1)`, 'g'), '$1stereo=1;sprop-stereo=1;'); });
  try { await pc.setLocalDescription({ type: d.type, sdp }); } catch { await pc.setLocalDescription(d); }
}
function feed(p) {
  const t = p.pc.getTransceivers(); if (t.length < 4) return;
  const put = (i, track, rate) => { const s = t[i].sender; s.replaceTrack(track || null).catch(() => {}); if (rate) try { const q = s.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = rate; s.setParameters(q).catch(() => {}); } } catch {} };
  if (party) { [0, 1, 2, 3].forEach(i => put(i, null)); return; }
  put(0, mic, sung ? singing ? 128e3 : 40e3 : 0); put(1, ME.camTrack(), 350e3); put(2, show?.a); put(3, show?.v);
  try {
    const s = t[3].sender, q = s.getParameters(), clear = show?.kind === 'photo' || show?.kind === 'screen' && show.mode !== 'video';
    if (q.encodings?.length) {
      const e = q.encodings[0], c = show?.v ? pickCodec(q.codecs) : null, set = { maxBitrate: Math.min(8e6, 16e6 / Math.max(1, peers.size)), maxFramerate: clear ? 15 : 30, scaleResolutionDownBy: show?.v ? down : 1 };
      q.degradationPreference = 'maintain-resolution'; Object.assign(e, set); if (c) e.codec = c; else delete e.codec;
      s.setParameters(q).catch(() => { try { const r = s.getParameters(); if (!r.encodings?.length) return; r.degradationPreference = 'maintain-resolution'; Object.assign(r.encodings[0], set); delete r.encodings[0].codec; s.setParameters(r).catch(() => {}); } catch {} });
    }
  } catch {}
}
const feedAll = () => peers.forEach(feed);

/* ---------- 每个人的语音音量（0–200%，按名字记在这台电脑上）。超过 100% 用音频节点放大 ---------- */
const VK = 'kairos-vol'; let vols = {}, vac = null;
try { vols = JSON.parse(localStorage.getItem(VK)) || {}; } catch {}
const volOf = p => p ? (typeof vols[p.name] === 'number' ? vols[p.name] : 1) : 1;
/* 广播：说话所有房间都听得到（关着门也行），广播的声音单独一个音量，显示在左上角 */
const BK = n => '📢' + n, bcOf = p => typeof vols[BK(p.name)] === 'number' ? vols[BK(p.name)] : 1;
function setBc(p, v) { vols[BK(p.name)] = Math.max(0, Math.min(2, v)); try { localStorage.setItem(VK, JSON.stringify(vols)); } catch {} voice(p); }
let bc = false; const bcRows = new Map();
async function toggleBc() {
  if (!bc) { if (!mic) await micOn(); if (!mic) return; bc = true; api.toast('开始广播，所有房间都听得到你'); } else bc = false;
  bcUI(); stateSoon();
}
function bcUI() {
  const b = $('bcBtn'); if (b) { b.textContent = bc && mic ? '停止广播' : '广播'; b.setAttribute('aria-pressed', !!(bc && mic)); }
  const box = $('bc'); if (!box) return; const on = [...peers.values()].filter(p => p.bc);
  if (bc && mic) on.unshift({ id: 'me' });
  [...bcRows.keys()].forEach(k => { if (!on.some(p => p.id === k)) { bcRows.get(k).el.remove(); bcRows.delete(k); } });
  on.forEach(p => {
    let r = bcRows.get(p.id);
    if (!r) {
      const el = mk('div', 'bcr'), t = mk('b'); el.append(t); r = { el, t };
      if (p.id === 'me') { const x = mk('button', 'btn'); x.textContent = '停止'; x.onclick = toggleBc; el.append(x); }
      else { r.vol = window.SIDE.slider(bcOf(p), 200, v => { const q = peers.get(p.id); if (q) setBc(q, v); }); el.append(r.vol.el); }
      bcRows.set(p.id, r); box.append(r.el);
    }
    r.t.textContent = p.id === 'me' ? '📢 你正在广播' : `📢 ${p.name} 在广播`; r.vol?.sync(bcOf(p));
  });
  box.hidden = !on.length || !rid;
}
function setVol(p, v) { vols[p.name] = Math.max(0, Math.min(2, v)); try { localStorage.setItem(VK, JSON.stringify(vols)); } catch {} voice(p); }
function voice(p) {
  if (blocked(p.id) || deafTo(p.id) || (!p.bc && api.apart?.(p))) { if (p.gn) p.gn.gain.value = 0; p.a.muted = true; return; }   // 天黑等、或者隔着关上的门：这个人的声音不放   // 天黑等：这个人的声音不放
  const v = p.bc ? bcOf(p) : volOf(p), s = p.a.srcObject;
  if (v > 1 && s) try {
    vac ||= new AudioContext(); if (vac.state === 'suspended') vac.resume().catch(() => {});
    if (p.gs !== s) { try { p.gsrc?.disconnect(); p.gn?.disconnect(); } catch {} p.gsrc = vac.createMediaStreamSource(s); p.gn = vac.createGain(); p.gsrc.connect(p.gn).connect(vac.destination); p.gs = s; }
    p.gn.gain.value = v; if (vac.state === 'running') { p.a.muted = true; return; }
  } catch {}
  if (p.gn) p.gn.gain.value = 0; p.a.muted = false; p.a.volume = Math.min(1, v);
}

/* ---------- 麦克风 ---------- */
let mic = null, hushed = false;
/* 狼人杀天黑：麦克风暂时不出声（轨道不断，天亮恢复） */
let veil = null, veilK = 'null', deaf = null;   // 游戏里的看/听限制：veil 是允许的人（Set），null 不限制
const blocked = id => !!veil && !veil.has(id), deafTo = id => !!deaf?.has(id);   // deaf：只是听不到（狼人杀出局的人），画面照常
function hush(o) { if (typeof o === 'boolean') o = o ? { mic: false, only: [] } : null; const k = JSON.stringify(o); if (k === veilK) return; const was = veilK; veilK = k;
  hushed = !!o && o.mic === false; if (mic) mic.enabled = !hushed; veil = o?.only ? new Set(o.only) : null; deaf = o?.deaf?.length ? new Set(o.deaf) : null;
  peers.forEach(p => { voice(p); paint(p); }); api.peersChanged?.(); if (o?.msg && JSON.parse(was || 'null')?.msg !== o.msg) api.toast(o.msg); }
async function micOn() {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); if (!rid) return s.getTracks().forEach(t => t.stop()); mic = s.getAudioTracks()[0]; mic.enabled = !hushed; mic.onended = micOff; }
  catch (e) { api.toast(e.name === 'NotAllowedError' ? '没有麦克风权限，可在地址栏左侧允许' : '麦克风打不开'); }
  micUI();
}
function micOff() { if (singing) wasMic = false; mic?.stop(); mic = null; bc = false; micUI(); }
/* KTV：话筒那一路（人声＋混响＋伴奏）顶替麦克风；放回话筒后恢复原来的麦克风状态 */
let singing = false, sung = false, wasMic = false;
function sing(t) { if (t) { wasMic = !!mic; if (mic) { mic.onended = null; mic.stop(); } singing = sung = true; mic = t; mic.enabled = !hushed; micUI(); } else if (singing) { singing = false; mic = null; micUI(); if (wasMic && rid) micOn(); } }
function micUI() { bcUI(); const b = $('micBtn'); b.textContent = mic ? '关闭麦克风' : '打开麦克风'; b.setAttribute('aria-pressed', !!mic); feedAll(); if (party) SFU.setTrack('a', mic); stateSoon(); }

/* ---------- 放映自己的视频（不上传，直接推给朋友） ---------- */
let show = null;
function startShow(video, name, u, screen, mode, kind) {
  if (party) { api.toast('派对模式下不能共享屏幕或放视频，人多时容易卡'); return; }
  const s = screen || (video.captureStream ? video.captureStream() : video.mozCaptureStream?.()); if (!s) { if (rid) api.toast('这个浏览器不能把视频放给朋友，请用 Chrome 或 Edge'); return; }
  down = 1; busy = calm = 0; told = false; show = { name, s, u, mode, kind: kind || (screen ? 'screen' : 'video') }; const grab = () => { if (!show || show.s !== s) return; show.v = s.getVideoTracks()[0]; show.a = s.getAudioTracks()[0]; feedAll(); };
  s.addEventListener('addtrack', grab); s.addEventListener('removetrack', grab); grab(); stateSoon();
}
function stopShow() { if (!show) return; show = null; feedAll(); stateSoon(); }

/* ---------- 派对模式 ---------- */
function setParty(v, quiet) {
  v = !!v; const was = party; party = v; document.body.classList.toggle('party', v); $('invParty').checked = v; SFU.setIce(ICE);
  if (v) { if (show) { api.toast('派对模式下停止了共享'); stopShow(); } SFU.setTrack('a', mic); SFU.setTrack('v', ME.camTrack()); }
  else { SFU.stop(); peers.forEach(p => { p.bigT = p.smallT = null; const tr = p.pc?.getTransceivers() || []; const ra = tr[0]?.receiver.track, rv = tr[1]?.receiver.track; p.a.srcObject = ra ? new MediaStream([ra]) : null; if (ra) { hear(p); voice(p); } p.stream = rv ? new MediaStream([rv]) : new MediaStream(); p.v.srcObject = rv ? p.stream : null; paint(p); }); }   // 回到直连：换回直连收到的轨
  feedAll(); stateSoon(); status(); sfuSoon(); if (was !== v && !quiet) api.toast(v ? '已切到派对模式：最多 12 人，只保留语音和小画面' : '已退出派对模式');
}
let sfuT = 0; function sfuSoon() { clearTimeout(sfuT); sfuT = setTimeout(sfuSync, 150); }
function sfuSync() {
  if (!party) return; const big = window.CAMS?.bigId?.(), list = [];
  peers.forEach(p => { const f = p.sfu; if (!f) return; if (f.a) list.push({ peer: p.id, kind: 'a', s: f.s, name: f.a }); if (f.v && p.cam) { list.push({ peer: p.id, kind: 'v', s: f.s, name: f.v, rid: 'b' }); if (big === p.id) list.push({ peer: p.id, kind: 'V', s: f.s, name: f.v, rid: 'a' }); } });
  SFU.sync(list);
}
function sfuTrack(id, kind, t) {
  const p = peers.get(id); if (!p) return;
  if (kind === 'a') { p.a.srcObject = new MediaStream([t]); hear(p); voice(p); }
  else { if (kind === 'V') p.bigT = t; else p.smallT = t; t.onunmute = t.onmute = () => useVid(p); useVid(p); }
}
/* 清楚的那路有画面了就用它，否则用小画面 */
function useVid(p) {
  const t = p.bigT && !p.bigT.muted && p.bigT.readyState === 'live' ? p.bigT : p.smallT?.readyState === 'live' ? p.smallT : null;
  if ((p.stream.getVideoTracks()[0] || null) === t) return;
  p.stream = t ? new MediaStream([t]) : new MediaStream(); p.v.srcObject = t ? p.stream : null; if (t) p.v.play().catch(() => {}); paint(p);
}
function sfuUntrack(id, kind) {
  const p = peers.get(id); if (!p) return;
  if (kind === 'a') { if (party || p.a.srcObject) p.a.srcObject = null; paint(p); } else { if (kind === 'V') p.bigT = null; else p.smallT = null; useVid(p); }
}

function init(a) {
  api = a; ME.hooks.move = p => { if (admitted && peers.size && performance.now() - (init.t || 0) > 90) { init.t = performance.now(); fast('pos', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), fl: api.fl?.() | 0 }); } };
  ME.hooks.stop = p => { if (admitted && peers.size) { p = { ...p, fl: api.fl?.() | 0 }; fast('pos', p); send('pos', p); } };
  ME.hooks.cam = () => { feedAll(); if (party) SFU.setTrack('v', ME.camTrack()); stateSoon(); };
  SFU.init({ on: () => party && !!rid && admitted, toast: m => api.toast(m), changed: stateSoon, track: sfuTrack, untrack: sfuUntrack });
  $('invParty').onchange = e => { setParty(e.target.checked); const u = new URL(location.href); if (party) u.searchParams.set('party', '1'); else u.searchParams.delete('party'); history.replaceState(null, '', u); $('invLink').value = location.href.split('#')[0]; }; ME.hooks.face = stateSoon;
  $('micBtn').onclick = () => mic ? micOff() : micOn(); $('bcBtn').onclick = toggleBc; $('inviteBtn').onclick = invite; $('fixBtn').onclick = fix;
  $('invCopy').onclick = async () => { try { await navigator.clipboard.writeText($('invLink').value); } catch { $('invLink').select(); document.execCommand('copy'); } $('invCopy').textContent = '已复制'; setTimeout(() => $('invCopy').textContent = '复制链接', 1800); };
  $('invClose').onclick = () => $('inv').close(); addEventListener('pagehide', () => { if (ch) leave(); });
}
return { sing, revoice: () => peers.forEach(voice), hush, blocked, deaf: deafTo, party: () => party, sfuSoon, game, isOwner: () => !!owner, voice: { get: volOf, set: setVol }, shareInfo: () => ({ ...info, down, pick: hw }), micTrack: () => mic, sync: (d, to) => { if (ch && admitted && peers.size) send('sync', d, to); }, quality, init, join, leave, invite, place, urlRoom, status, pushRoom, stateSoon, startShow, stopShow, peers, isGuest: () => !!rid && !owner, inRoom: () => !!rid, sameDev: id => !!dev && peers.get(id)?.dev === dev, meId: () => me, repaint: () => peers.forEach(paint) };
})();
