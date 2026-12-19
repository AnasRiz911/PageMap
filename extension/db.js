// Shared IndexedDB helper used by the background script and the dashboard.
const PM = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('pagemap', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('pages', { keyPath: 'url' }).createIndex('host', 'host');
      d.createObjectStore('assets', { keyPath: 'url' }).createIndex('host', 'host');
      d.createObjectStore('edges', { autoIncrement: true }).createIndex('host', 'host');
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => { const d = await open(); return new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store); const out = fn(s);
    t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  // Tells open pages (the dashboard) that something was saved, so they refresh without polling.
  const signal = typeof BroadcastChannel === 'function' ? new BroadcastChannel('pagemap') : null;
  return {
    put: async (store, obj) => { await tx(store, 'readwrite', s => { s.put(obj); }); if (signal) signal.postMessage(obj && obj.host || 1); },
    // Site names only: never loads the saved pages themselves.
    hosts: async () => { const d = await open(); return new Promise((res, rej) => { const out = [];
      const c = d.transaction('pages').objectStore('pages').index('host').openKeyCursor(null, 'nextunique');
      c.onsuccess = () => { const cur = c.result; if (cur) { out.push(cur.key); cur.continue(); } else res(out); }; c.onerror = () => rej(c.error); }); },
    // Visits each saved record of a site without keeping them all in memory.
    scan: async (store, host, fn) => { const d = await open(); return new Promise((res, rej) => {
      const c = d.transaction(store).objectStore(store).index('host').openCursor(IDBKeyRange.only(host));
      c.onsuccess = () => { const cur = c.result; if (cur) { fn(cur.value); cur.continue(); } else res(); }; c.onerror = () => rej(c.error); }); },
    get: async (store, key) => { const d = await open(); return req(d.transaction(store).objectStore(store).get(key)); },
    byHost: async (store, host) => { const d = await open(); const s = d.transaction(store).objectStore(store); return req(host ? s.index('host').getAll(host) : s.getAll()); },
    count: async (store, host) => { const d = await open(); const s = d.transaction(store).objectStore(store); return req(host ? s.index('host').count(host) : s.count()); },
    clearHost: async (host) => { const d = await open(); for (const st of ['pages', 'assets', 'edges']) {
      await new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'), s = t.objectStore(st);
        const c = s.index('host').openKeyCursor(IDBKeyRange.only(host)); c.onsuccess = () => { const cur = c.result; if (cur) { s.delete(cur.primaryKey); cur.continue(); } };
        t.oncomplete = res; t.onerror = () => rej(t.error); }); } },
  };
})();
