const api = typeof browser !== 'undefined' ? browser : chrome;
const $ = id => document.getElementById(id);
let origin = null, host = null, tabId = null;
const hashId = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'pm' + (h >>> 0).toString(16); };

async function sites() { return (await api.storage.local.get('sites')).sites || []; }
async function refresh() {
  const on = (await sites()).includes(origin);
  $('sw').classList.toggle('on', on); $('state').textContent = on ? 'On. Every click and tap is saved.' : 'Off. Nothing is read on this site.';
  $('snap').disabled = !on;
  if (on) { const r = await api.runtime.sendMessage({ type: 'count', host }); $('msg').textContent = (r && r.count || 0) + ' pages saved for this site'; } else $('msg').textContent = '';
}
async function enable() {
  const ok = await api.permissions.request({ origins: [origin + '/*'] });
  if (!ok) { $('msg').textContent = 'Permission was not granted.'; return; }
  const id = hashId(origin);
  try { await api.scripting.unregisterContentScripts({ ids: [id] }); } catch (e) {}
  await api.scripting.registerContentScripts([{ id, matches: [origin + '/*'], js: ['cs.js'], runAt: 'document_idle', persistAcrossSessions: true }]);
  const s = await sites(); if (!s.includes(origin)) s.push(origin); await api.storage.local.set({ sites: s });
  if (tabId != null) { try { await api.scripting.executeScript({ target: { tabId }, files: ['cs.js'] }); } catch (e) {} }
}
async function disable() {
  try { await api.scripting.unregisterContentScripts({ ids: [hashId(origin)] }); } catch (e) {}
  await api.storage.local.set({ sites: (await sites()).filter(x => x !== origin) });
  try { await api.permissions.remove({ origins: [origin + '/*'] }); } catch (e) {}
}
(async () => {
  const q = new URLSearchParams(location.search); let url = q.get('url');
  if (!url) { const [t] = await api.tabs.query({ active: true, currentWindow: true }); if (t) { url = t.url; tabId = t.id; } }
  let u; try { u = new URL(url); } catch (e) {}
  if (!u || !/^https?:$/.test(u.protocol)) { $('site').textContent = 'Open a normal website (http or https) first.'; $('sw').disabled = true; $('snap').disabled = true; }
  else { origin = u.origin; host = u.host; $('site').textContent = host; await refresh(); }
  $('sw').onclick = async () => { if (!origin) return; ((await sites()).includes(origin)) ? await disable() : await enable(); await refresh(); };
  $('snap').onclick = async () => { try { await api.tabs.sendMessage(tabId, { type: 'snap' }); $('msg').textContent = 'Saved.'; setTimeout(refresh, 400); } catch (e) { $('msg').textContent = 'Reload the page, then try again.'; } };
  $('dash').onclick = async () => { await api.runtime.sendMessage({ type: 'open', host }); window.close(); };
})();
