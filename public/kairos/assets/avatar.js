/* 自定义头像：上传后要管理员审核，通过后别人才能看到。图片桶不公开，用临时签名地址显示。
   头像值：0–5 是插画头像，'u:<路径>' 是自己上传的 */
window.AV = (() => {
'use strict';
const BUCKET = 'kairos-avatar', RE = /^u:[0-9a-f-]{36}\/[0-9a-f]{32}\.webp$/, SIZE = 256;
const urls = new Map(), wait = new Map();
let info = { ok: null, pending: null, rejected: false }, busy = false;
function tell(s) { const t = document.getElementById('toast'); if (!t) return; t.textContent = s; t.classList.add('on'); clearTimeout(tell.t); tell.t = setTimeout(() => t.classList.remove('on'), 4000); }

const isU = v => typeof v === 'string' && RE.test(v);
const esc = s => s.replace(/[^\w./-]/g, '');
/* 取签名地址；拿到后把页面上同一张头像都换上 */
function url(path) {
  const c = urls.get(path); if (c && c.exp > Date.now()) return c.u;
  if (!wait.has(path) && ACCT.client) wait.set(path, ACCT.client.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data, error }) => {
    wait.delete(path); if (error || !data?.signedUrl) { urls.set(path, { u: '', exp: Date.now() + 60e3 }); return; }
    urls.set(path, { u: data.signedUrl, exp: Date.now() + 3300e3 });
    document.querySelectorAll(`image[data-av="${esc(path)}"]`).forEach(i => i.setAttribute('href', data.signedUrl));
  }, () => wait.delete(path)));
  return c?.u || '';
}
/* 和插画头像一样是 svg，现有样式都能用；图片没拿到前是奶油色底 */
function svg(v) {
  const p = esc(v.slice(2)), u = url(p);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#FBE6BF"/><circle cx="50" cy="40" r="15" fill="#E9C99A"/><path d="M18 100c2-22 15-32 32-32s30 10 32 32z" fill="#E9C99A"/><image data-av="${p}" href="${u}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></svg>`;
}

/* 裁成正方形、缩到 256、压成 webp，控制在 200 KB 内 */
async function shrink(file) {
  if (!/^image\//.test(file.type)) throw new Error('bad_image'); if (file.size > 15e6) throw new Error('file_too_big');
  const bm = await createImageBitmap(file), s = Math.min(bm.width, bm.height), c = document.createElement('canvas'); c.width = c.height = SIZE;
  c.getContext('2d').drawImage(bm, (bm.width - s) / 2, (bm.height - s) / 2, s, s, 0, 0, SIZE, SIZE); bm.close?.();
  for (const q of [.86, .72, .55]) { const b = await new Promise(ok => c.toBlob(ok, 'image/webp', q)); if (b && b.type === 'image/webp' && b.size <= 200e3) return b; }
  throw new Error('file_too_big');
}
async function upload(file) {
  if (busy) return; busy = true;
  try {
    const blob = await shrink(file), r = await ACCT.rpc('kairos_avatar_reserve', { p_bytes: blob.size });
    const { error } = await ACCT.client.storage.from(BUCKET).upload(r.path, await blob.arrayBuffer(), { contentType: 'image/webp', upsert: false }); if (error) throw error;
    info = await ACCT.rpc('kairos_avatar_commit', { p_id: r.id }); tell('已提交，管理员审核通过后别人就能看到');
  } catch (e) { tell(e?.message === 'bad_image' ? '这个文件不是图片' : String(e?.message || e).includes('avatar_pending') ? '上一张还在审核，先撤回再传新的' : ACCT.say(e)); }
  finally { busy = false; changed(); }
}
async function cancel() {
  const p = info.pending; if (!p || busy) return; busy = true;
  try { await ACCT.client.storage.from(BUCKET).remove([p]); info = await ACCT.rpc('kairos_avatar_forget', { p_path: p }); tell('已撤回'); }
  catch (e) { tell(ACCT.say(e)); } finally { busy = false; changed(); }
}
let onChange = null; const changed = () => onChange?.(info);

/* 头像选择框里额外的几格：已通过的头像、审核中的、上传按钮 */
function tiles(cur, pick) {
  if (!ACCT.me) return [];
  const out = [], mk = (cls, html, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.setAttribute('aria-label', label); return b; };
  if (info.ok) { const v = 'u:' + info.ok, b = mk('avu', svg(v), '我上传的头像'); b.setAttribute('aria-pressed', cur === v); b.onclick = () => pick(v); out.push(b); }
  if (info.pending) {
    const b = mk('avu avwait', svg('u:' + info.pending) + '<span class="avtag">审核中</span>', '审核中的头像，点一下撤回');
    b.title = '审核中，通过后别人才能看到。点一下撤回'; b.onclick = () => { if (confirm('撤回这张审核中的头像？')) cancel(); }; out.push(b);
  } else {
    const b = mk('avu avadd', '<span>＋</span><small>上传</small>', '上传自己的头像'); b.title = info.rejected ? '上次上传的没有通过审核，可以换一张' : '上传自己的头像，管理员审核通过后别人才能看到';
    b.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && upload(i.files[0]); i.click(); }; out.push(b);
  }
  return out;
}

return { isU, svg, tiles, set: a => { info = a || { ok: null, pending: null, rejected: false }; changed(); }, get: () => info, on: f => { onChange = f; } };
})();
