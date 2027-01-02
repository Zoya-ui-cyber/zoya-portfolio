/* 写信：路边的邮筒（写信、寄信）和院门口的邮箱（收信）。邮编 = 对方的房间号。
   现在只有界面；房间号和寄信系统接上以后，把 soon() 换成真正的寄出 / 查收 */
window.MAIL = (() => {
'use strict';
let dlg = null, toast = () => {};
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const soon = () => {   // 提示就写在信封里（窗口会盖住房间里的提示条）
  const f = dlg?.querySelector('.mfoot'); if (!f) return toast('写信功能正待上线'); dlg.querySelector('.mnote')?.remove(); const n = mk('p', 'mnote', '写信功能正待上线'); n.setAttribute('role', 'status'); f.before(n); clearTimeout(soon.t); soon.t = setTimeout(() => n.remove(), 3000);
};
const btn = (t, f, c = 'btn') => { const b = mk('button', c, t); b.type = 'button'; b.onclick = f; return b; };
function zip(ro) {   // 邮编：一格一个数字，照信封的样子
  const w = mk('div', 'zip'); for (let i = 0; i < 6; i++) { const q = mk('input'); q.inputMode = 'numeric'; q.maxLength = 1; q.setAttribute('aria-label', `邮编第 ${i + 1} 位`); if (ro) { q.disabled = true; q.value = '·'; }
    q.oninput = () => { q.value = q.value.replace(/\D/g, ''); if (q.value) q.nextElementSibling?.focus(); }; q.onkeydown = e => { if (e.key === 'Backspace' && !q.value) q.previousElementSibling?.focus(); };
    q.onpaste = e => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (d.length < 2) return; e.preventDefault(); [...w.children].forEach((c, k) => c.value = d[k] || ''); }; w.append(q); }
  return w;
}
function shell(title, tab) {
  if (!dlg) { dlg = mk('dialog', 'mail'); dlg.onclick = e => { if (e.target === dlg) dlg.close(); }; document.body.append(dlg); }
  const h = mk('header'), T = [['write', '写信'], ['in', '收到的信'], ['out', '寄出的信']], n = mk('nav'); T.forEach(([k, t]) => { const b = btn(t, () => show(k), 'mtab'); b.setAttribute('aria-pressed', k === tab); n.append(b); });
  const x = btn('×', () => dlg.close(), 'mx'); x.setAttribute('aria-label', '关闭'); h.append(mk('b', '', title), x); return [h, n];
}
function show(tab) {
  const [h, n] = shell(tab === 'write' ? '邮筒' : '我的邮箱', tab), body = mk('div', 'mbody');
  if (tab === 'write') {
    const top = mk('div', 'mtop'), l = mk('div', 'mzip'), s = mk('div', 'stamp'); l.append(mk('span', '', '邮编'), zip(), mk('small', '', '填对方的房间号')); s.append(Object.assign(new Image(), { src: 'assets/life/cat_sit.webp', alt: '' })); top.append(l, s);
    const to = mk('input', 'mto'); to.maxLength = 16; to.placeholder = '收信人'; to.setAttribute('aria-label', '收信人'); const t = mk('textarea', 'mtext'); t.maxLength = 500; t.placeholder = '写点什么…'; t.setAttribute('aria-label', '信的内容');
    const f = mk('div', 'mfoot'); f.append(btn('附上收成', soon), btn('存草稿', soon), btn('寄出', soon, 'btn primary')); body.append(top, to, t, f);
  } else {
    const l = mk('div', 'mzip'); l.append(mk('span', '', '我的邮编'), zip(true), mk('small', '', '开通后会分给每个房间')); const e = mk('div', 'mempty'); e.append(Object.assign(new Image(), { src: window.KAIROS && MAIL.art || '', alt: '' }), mk('p', '', tab === 'in' ? '信箱还是空的' : '还没有寄出过信'));
    const f = mk('div', 'mfoot'); f.append(btn('复制邮编', soon), btn(tab === 'in' ? '查收新信' : '刷新', soon), btn('去写信', () => show('write'), 'btn primary')); body.append(l, e, f);
  }
  dlg.replaceChildren(h, n, body); if (!dlg.open) dlg.showModal();
}
return { init: a => { toast = a.toast; MAIL.art = a.art; }, open: id => show(id === 'postbox' ? 'write' : 'in') };
})();
