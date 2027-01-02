/* 派对模式：声音和摄像头走 Cloudflare SFU，每人只上传一份，由 SFU 分发给其他人。
   位置、牌桌消息仍走原来的通道。画面分两层：a 清楚，b 小画面。
   换层要等关键帧（实测 8–12 秒），所以小画面一直订阅，放大的人另外再订一路清楚的（约 0.2 秒出画面） */
window.SFU = (() => {
'use strict';
let pc = null, sid = null, gen = 0, q = Promise.resolve(), api = null, want = [], retry = 0, ice = [];
const pub = { a: null, v: null };        // 我发布的：{ tr, name }
const subs = new Map();                  // key -> { mid, s, name, rid, peer, kind, tr }
const byMid = new Map();                 // mid -> { peer, kind }
const bad = new Map();                   // key -> 下次可以重试的时间
const rnd = () => Math.random().toString(36).slice(2, 10);

async function call(op, body, s = sid) {
  const r = await fetch('/api/kairos-sfu', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(window.ACCT?.token ? { Authorization: 'Bearer ' + ACCT.token } : {}) }, body: JSON.stringify({ op, sid: s, body }), signal: AbortSignal.timeout(12000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errorCode) { const e = new Error(d.errorDescription || d.error || 'sfu ' + r.status); e.code = d.error || d.errorCode; throw e; }
  return d;
}
/* 同一个会话的操作必须一个接一个 */
const run = f => (q = q.then(() => f()).catch(e => { console.warn('sfu', e); if (e.code === 'quota') api?.toast('本月免费流量快用完了，派对模式的画面先停一下'); }));
const gathered = () => pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise(ok => {
  const t = setTimeout(ok, 1500), h = () => { if (pc?.iceGatheringState === 'complete') { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', h); ok(); } };
  pc.addEventListener('icegatheringstatechange', h);
});

async function open() {
  if (pc) return; const my = ++gen;
  const p = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' });
  p.ontrack = e => { const m = byMid.get(e.transceiver.mid); if (m) api.track(m.peer, m.kind, e.track); };
  p.onconnectionstatechange = () => {
    if (p !== pc) return; const s = p.connectionState;
    if (s === 'connected') retry = 0;
    if (s === 'failed') { console.warn('sfu failed'); restart(); }
    if (s === 'disconnected') setTimeout(() => { if (p === pc && p.connectionState === 'disconnected') restart(); }, 6000);
  };
  const d = await call('new', null, null); if (my !== gen) { p.close(); return; }
  pc = p; sid = d.sessionId;
}
/* 断了：整个重建，重新发布、重新订阅 */
function restart() {
  const keep = { a: pub.a?.tr.sender.track || null, v: pub.v?.tr.sender.track || null };
  close(); setTimeout(() => { if (!api?.on()) return; run(open); setTrack('a', keep.a); setTrack('v', keep.v); api.changed(); sync(); }, Math.min(15000, 1000 * 2 ** retry++));
}
function close() {
  gen++; try { pc?.close(); } catch {} pc = null; sid = null; pub.a = pub.v = null;
  subs.forEach(x => api.untrack(x.peer, x.kind)); subs.clear(); byMid.clear(); bad.clear(); q = Promise.resolve();
}

/* 发布：麦克风 a，摄像头 v（两层） */
function setTrack(kind, track) {
  return run(async () => {
    if (!api.on()) return; await open(); const cur = pub[kind];
    if (track && cur) { if (cur.tr.sender.track !== track) await cur.tr.sender.replaceTrack(track); if (kind === 'a') try { const s = cur.tr.sender, q = s.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = track.contentHint === 'music' ? 96e3 : 40e3; await s.setParameters(q); } } catch {} return; }
    if (track) {
      const tr = pc.addTransceiver(track, { direction: 'sendonly', sendEncodings: kind === 'v' ? [{ rid: 'a', maxBitrate: 500e3, maxFramerate: 24 }, { rid: 'b', maxBitrate: 110e3, scaleResolutionDownBy: 3, maxFramerate: 15 }] : [{ maxBitrate: track.contentHint === 'music' ? 96e3 : 40e3 }] });
      await pc.setLocalDescription(await pc.createOffer()); await gathered();
      const name = kind + '-' + rnd(), d = await call('tracks', { sessionDescription: pc.localDescription, tracks: [{ location: 'local', mid: tr.mid, trackName: name }] });
      await pc.setRemoteDescription(d.sessionDescription); pub[kind] = { tr, name }; api.changed();
    } else if (cur) {
      pub[kind] = null; api.changed(); const mid = cur.tr.mid;
      cur.tr.sender.replaceTrack(null).catch(() => {}); cur.tr.stop();
      await pc.setLocalDescription(await pc.createOffer()); await gathered();
      const d = await call('close', { tracks: [{ mid }], sessionDescription: pc.localDescription, force: false });
      if (d.sessionDescription) await pc.setRemoteDescription(d.sessionDescription);
    }
  });
}

/* 订阅：want = [{ peer, kind, s, name, rid }]，对比现有的，增、删、换层 */
function sync(list) {
  if (list) want = list; if (!api?.on()) return;
  run(async () => {
    if (!pc) await open();
    const now = Date.now(), need = new Map(want.map(w => [w.peer + ':' + w.kind, w]));
    const gone = [...subs.entries()].filter(([k, x]) => { const w = need.get(k); return !w || w.s !== x.s || w.name !== x.name; });
    if (gone.length) {
      gone.forEach(([k, x]) => { subs.delete(k); byMid.delete(x.mid); api.untrack(x.peer, x.kind); });
      await call('close', { tracks: gone.map(([, x]) => ({ mid: x.mid })), force: true }).catch(() => {});
    }
    const ups = [...subs.entries()].filter(([k, x]) => x.rid && need.get(k).rid !== x.rid);
    if (ups.length) { await call('update', { tracks: ups.map(([k]) => ({ mid: subs.get(k).mid, simulcast: { preferredRid: need.get(k).rid } })) }); ups.forEach(([k, x]) => { x.rid = need.get(k).rid; }); }
    const add = [...need.entries()].filter(([k]) => !subs.has(k) && !(bad.get(k) > now));
    if (!add.length) return;
    const d = await call('tracks', { tracks: add.map(([, w]) => ({ location: 'remote', sessionId: w.s, trackName: w.name, ...(w.rid ? { simulcast: { preferredRid: w.rid, priorityOrdering: 'asciibetical', ridNotAvailable: 'asciibetical' } } : {}) })) });
    let miss = false;
    (d.tracks || []).forEach((t, i) => {
      const [k, w] = add[i] || []; if (!k) return;
      if (t.errorCode || !t.mid) { bad.set(k, now + 3000); miss = true; return; }
      subs.set(k, { mid: t.mid, s: w.s, name: w.name, rid: w.rid, peer: w.peer, kind: w.kind }); byMid.set(t.mid, { peer: w.peer, kind: w.kind });
    });
    if (d.requiresImmediateRenegotiation && d.sessionDescription) {
      await pc.setRemoteDescription(d.sessionDescription); await pc.setLocalDescription(await pc.createAnswer()); await gathered();
      await call('renegotiate', { sessionDescription: pc.localDescription });
    }
    if (miss) setTimeout(() => sync(), 3200);   // 对方还没发布好，过一会再拿
  });
}

function stop() { want = []; close(); }
function init(a) { api = a; }
return { init, setTrack, sync, stop, setIce: l => { ice = l; }, info: () => sid ? { s: sid, a: pub.a?.name || null, v: pub.v?.name || null } : null, stats: () => pc?.getStats() };
})();
