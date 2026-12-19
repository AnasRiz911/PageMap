if (typeof importScripts === 'function') importScripts('db.js');
const api = typeof browser !== 'undefined' ? browser : chrome;

// A tab that was open when a site was turned off keeps its content script until it reloads, so every save is checked.
async function isOn(url) { try { return ((await api.storage.local.get('sites')).sites || []).includes(new URL(url).origin); } catch (e) { return false; } }

api.runtime.onMessage.addListener((m, sender, send) => {
  (async () => {
    try {
      if ((m.type === 'snapshot' || m.type === 'click') && !(await isOn(m.type === 'snapshot' ? m.url : m.from))) { send({ ok: false, off: true }); return; }
      if (m.type === 'snapshot') {
        const host = new URL(m.url).host;
        const old = await PM.get('pages', m.url);
        await PM.put('pages', { url: m.url, host, title: m.title, html: m.html || (old && old.html) || '', dom: m.dom || '', links: m.links || [],
          via: (old && old.via === 'click') ? 'click' : m.via, savedAt: Date.now(), status: 200 });
        send({ ok: true, count: await PM.count('pages', host) });
      } else if (m.type === 'click') {
        await PM.put('edges', { host: new URL(m.from).host, from: m.from, to: m.to, text: m.text, type: 'click', t: m.t });
        send({ ok: true });
      } else if (m.type === 'count') {
        send({ ok: true, count: await PM.count('pages', m.host) });
      } else if (m.type === 'open') {
        await api.tabs.create({ url: api.runtime.getURL('dashboard.html' + (m.host ? '?host=' + encodeURIComponent(m.host) : '')) });
        send({ ok: true });
      } else send({ ok: false });
    } catch (e) { send({ ok: false, error: String(e) }); }
  })();
  return true;
});
