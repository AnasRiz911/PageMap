// Runs only on sites the user enabled. Saves the page on load, after every click or tap, and on in-page navigation.
(() => {
  if (window.__pagemap) return; window.__pagemap = 1;
  const api = typeof browser !== 'undefined' ? browser : chrome;
  const strip = u => u.split('#')[0];
  const rawDone = new Set(); let last = '', cur = strip(location.href), badge, label, busy = false, again = null, off = false;
  const send = (m) => { try { return api.runtime.sendMessage(m); } catch (e) { return Promise.resolve(null); } };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + ':' + s.length; };

  function showBadge(n) {
    if (!badge) {
      badge = document.createElement('div'); badge.style.cssText = 'all:initial;position:fixed;left:12px;bottom:12px;z-index:2147483647;pointer-events:none';
      const sh = badge.attachShadow({ mode: 'closed' }); label = document.createElement('div');
      label.style.cssText = 'font:600 12px system-ui,sans-serif;background:#2B2830;color:#FFB4AB;padding:6px 12px;border-radius:999px;box-shadow:0 4px 16px #0006;transition:opacity .4s,transform .3s';
      sh.appendChild(label); (document.documentElement).appendChild(badge);
    }
    label.textContent = typeof n === 'string' ? n : '● PageMap · ' + n + ' pages'; label.style.opacity = '1'; label.style.transform = 'scale(1.06)';
    setTimeout(() => { label.style.transform = 'scale(1)'; }, 200);
    clearTimeout(showBadge.t); showBadge.t = setTimeout(() => { label.style.opacity = '.35'; }, 2500);
  }

  async function snap(via) {
    if (off) return;
    if (busy) { again = via; return; } busy = true;
    try {
      const url = strip(location.href); let html = '';
      if (!rawDone.has(url)) { rawDone.add(url);
        try { const r = await fetch(url, { credentials: 'include', cache: 'force-cache' }); if (r.ok && (r.headers.get('content-type') || '').includes('html')) html = await r.text(); } catch (e) {} }
      const dom = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
      const sig = url + hash(dom); if (sig === last && !html) return; last = sig;
      const seen = new Set(), links = [];
      document.querySelectorAll('a[href]').forEach(a => { if (/^https?:/.test(a.href) && !seen.has(a.href)) { seen.add(a.href); links.push({ href: strip(a.href), text: (a.innerText || a.title || '').trim().slice(0, 80) }); } });
      const r = await send({ type: 'snapshot', url, title: document.title, html, dom, links, via });
      if (r && r.off) { off = true; if (badge) badge.remove(); return; } // turned off while this tab was open
      if (r && r.error && /quota/i.test(r.error)) showBadge('PageMap · storage is full');
      else if (r && r.count !== undefined) showBadge(r.count);
    } finally { busy = false; if (again) { const v = again; again = null; setTimeout(() => snap(v), 300); } }
  }

  addEventListener('click', e => {
    if (off) return;
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    send({ type: 'click', from: strip(location.href), to: a ? strip(a.href) : null, text: ((a || e.target).innerText || '').trim().slice(0, 80), t: Date.now() });
    setTimeout(() => snap('click'), 700);
  }, true);
  setInterval(() => { const u = strip(location.href); if (u !== cur) { cur = u; setTimeout(() => snap('nav'), 500); } }, 500);
  api.runtime.onMessage.addListener((m, s, send2) => { if (m && m.type === 'snap') { rawDone.delete(strip(location.href)); snap('manual').then(() => send2({ ok: true })); return true; } });
  if (document.readyState === 'complete') snap('load'); else addEventListener('load', () => snap('load'));
})();
