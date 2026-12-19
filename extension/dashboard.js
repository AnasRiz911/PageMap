const api = typeof browser !== 'undefined' ? browser : chrome;
const $ = id => document.getElementById(id);
let host = '', stopping = false, crawling = false;
const SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|bmp|avif|mp[34]|webm|mov|avi|mkv|zip|rar|7z|gz|tar|pdf|docx?|xlsx?|pptx?|apk|exe|dmg|woff2?|ttf|eot|css|js|json|xml)(\?|$)/i;
const DANGER = /(log[-_]?out|sign[-_]?out|signoff|delete|remove|unsubscribe|destroy|cancel|deactivate|disconnect)/i;
// Builds an element without parsing HTML, so page titles and addresses can never run as code.
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); kids.forEach(k => e.append(k)); return e; };
const strip = u => u.split('#')[0];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const pathFor = Paths.pathFor;

// The site in the URL is used once, when the dashboard opens. After that, your choice wins.
let want = new URLSearchParams(location.search).get('host'), hostKey = null, busy = false, again = false, timer = 0;
const MAX_ROWS = 500;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const frames = new WeakMap();
/** Counts a number up or down instead of jumping. */
function tween(node, to, fmt = v => Math.round(v)) {
  const from = +node.dataset.v || 0; node.dataset.v = to; cancelAnimationFrame(frames.get(node));
  if (from === to || calm()) { node.textContent = fmt(to); return; }
  const start = performance.now();
  const step = now => { const t = Math.min(1, (now - start) / 450), e = 1 - Math.pow(1 - t, 3); node.textContent = fmt(from + (to - from) * e); if (t < 1) frames.set(node, requestAnimationFrame(step)); };
  frames.set(node, requestAnimationFrame(step));
}
let animateRows = true; // rows slide in when a site is first shown, not on every refresh

async function loadHosts() {
  const hs = await PM.hosts(), select = $('host');
  // The list is only rebuilt when sites were added or removed, and never while it is open.
  if (hs.join('|') !== hostKey && document.activeElement !== select) {
    hostKey = hs.join('|');
    select.replaceChildren(...(hs.length ? hs.map(h => el('option', { textContent: h })) : [el('option', { value: '', textContent: '(nothing saved yet)' })]));
    select.value = host;
  }
  if (!host || !hs.includes(host)) { host = want && hs.includes(want) ? want : (hs[0] || ''); select.value = host; }
  want = null;
}

async function render() {
  const mine = host;
  const pages = [], assets = { n: 0, bytes: 0 }; let edges = 0, bytes = 0;
  if (mine) {
    // Only the small details are kept; the saved page text is counted and dropped.
    await PM.scan('pages', mine, p => { bytes += (p.html || '').length; pages.push({ url: p.url, title: p.title, status: p.status, via: p.via }); });
    await PM.scan('assets', mine, a => { assets.n++; bytes += (a.body || '').length; });
    edges = await PM.count('edges', mine);
  }
  if (mine !== host) return; // another site was picked while this was loading
  const ok = pages.filter(p => p.status === 200).length;
  tween($('s-ok'), ok); tween($('s-fail'), pages.length - ok); tween($('s-clicks'), edges); tween($('s-files'), assets.n);
  tween($('s-size'), bytes / 1048576, v => v.toFixed(2));
  pages.sort((a, b) => a.url.localeCompare(b.url));
  const rows = pages.slice(0, MAX_ROWS).map((p, n) => {
    const depth = new URL(p.url).pathname.split('/').filter(Boolean).length;
    const link = el('a', { href: p.url, target: '_blank', rel: 'noreferrer', title: p.url, textContent: p.title || p.url });
    const row = el('div', { className: 'item' }, link, el('span', { className: 'tag' + (p.status === 200 ? '' : ' bad'), textContent: p.status === 200 ? p.via : 'HTTP ' + p.status }));
    row.style.paddingLeft = 14 + depth * 14 + 'px';
    if (animateRows && n < 24) { row.classList.add('in'); row.style.setProperty('--n', n); }
    return row;
  });
  if (pages.length > MAX_ROWS) rows.push(el('div', { className: 'sub', textContent: `…and ${pages.length - MAX_ROWS} more. They are all in the ZIP.` }));
  $('list').replaceChildren(...(rows.length ? rows : [el('div', { className: 'sub', textContent: 'Open a site, turn PageMap on in the toolbar popup, then click around.' })]));
  animateRows = false;
  $('zip').disabled = !pages.length; $('clear').disabled = !host;
}

/** One refresh at a time; a request made during one runs right after it. */
async function refresh() {
  if (busy) { again = true; return; }
  busy = true;
  try { do { again = false; await loadHosts(); await render(); } while (again); } finally { busy = false; }
}
const soon = () => { clearTimeout(timer); timer = setTimeout(refresh, 500); };

async function crawl() {
  if (!host || crawling) return;
  const known0 = await PM.byHost('pages', host);
  if (!known0.length) { $('cmsg').textContent = 'Nothing saved for this site yet.'; return; }
  // Without access to the site, every page would fail, so say so instead.
  const site = new URL(known0[0].url).origin;
  if (!(await api.permissions.contains({ origins: [site + '/*'] }).catch(() => false))) {
    $('cmsg').textContent = 'PageMap no longer has access to ' + host + '. Turn it on again from the toolbar button, then map the site.'; return;
  }
  crawling = true; stopping = false; $('crawl').disabled = true; $('stop').disabled = false; $('wave').classList.remove('idle');
  const max = +$('max').value || 200, maxDepth = +$('depth').value || 4, delay = +$('delay').value || 0, withAssets = $('assets').checked;
  const known = new Map(known0.map(p => [p.url, p]));
  const origin = new URL([...known.keys()][0]).origin;
  let rules = []; try { const rr = await fetch(origin + '/robots.txt', { credentials: 'omit' }); if (rr.ok) rules = Paths.parseRobots(await rr.text()); } catch (e) {}
  const queue = []; const queued = new Set(known.keys()); let skipped = 0;
  const push = (u, d, text) => { u = strip(u); let x; try { x = new URL(u); } catch (e) { return; }
    if (x.origin !== origin || queued.has(u) || SKIP_EXT.test(x.pathname) || DANGER.test(x.pathname + x.search) || DANGER.test(text || '')) return;
    if (!Paths.allowed(rules, x.pathname + x.search)) { skipped++; return; } // the site asked crawlers to stay out
    queued.add(u); queue.push([u, d]); };
  known.forEach(p => (p.links || []).forEach(l => push(l.href, 1, l.text)));
  let done = 0, saved = 0;
  while (queue.length && saved < max && !stopping) {
    const [url, depth] = queue.shift(); $('cmsg').textContent = `Saving ${url}`; $('bar').style.width = Math.min(100, (saved / max) * 100) + '%';
    try {
      const r = await fetch(url, { credentials: 'include', redirect: 'follow' });
      const ct = r.headers.get('content-type') || '';
      if (new URL(r.url).origin !== origin) throw new Error('redirected to another site'); // never leave the site
      if (!r.ok || !ct.includes('html')) { await PM.put('pages', { url, host, title: '', html: '', dom: '', links: [], via: 'crawl', savedAt: Date.now(), status: r.ok ? 415 : r.status }); }
      else {
        const html = await r.text(); const doc = new DOMParser().parseFromString(html, 'text/html');
        const links = []; doc.querySelectorAll('a[href]').forEach(a => { try { const h = strip(new URL(a.getAttribute('href'), url).href); if (/^https?:/.test(h)) links.push({ href: h, text: (a.textContent || '').trim().slice(0, 80) }); } catch (e) {} });
        await PM.put('pages', { url, host, title: (doc.title || '').trim(), html, dom: '', links, via: 'crawl', savedAt: Date.now(), status: 200 }); saved++;
        if (depth < maxDepth) links.forEach(l => push(l.href, depth + 1, l.text));
        if (withAssets) { const refs = new Set(); doc.querySelectorAll('link[rel~="stylesheet"][href],script[src]').forEach(e => { try { refs.add(new URL(e.getAttribute('href') || e.getAttribute('src'), url).href); } catch (e2) {} });
          for (const a of refs) { if (new URL(a).origin !== origin || await PM.get('assets', a)) continue; try { const ar = await fetch(a, { credentials: 'include' }); if (ar.ok && new URL(ar.url).origin === origin) await PM.put('assets', { url: a, host, type: /\.css/i.test(a) ? 'css' : 'js', body: await ar.text() }); } catch (e3) {} } }
      }
    } catch (e) { await PM.put('pages', { url, host, title: '', html: '', dom: '', links: [], via: 'crawl', savedAt: Date.now(), status: 0 }); }
    done++; if (delay) await sleep(delay);
  }
  $('bar').style.width = '100%'; $('cmsg').textContent = (stopping ? `Stopped. ${saved} new pages saved.` : `Finished. ${saved} new pages saved.`) + (skipped ? ` ${skipped} skipped because robots.txt asks crawlers to stay out.` : '');
  crawling = false; $('crawl').disabled = false; $('stop').disabled = true; $('wave').classList.add('idle'); await refresh();
}

async function makeZip() {
  $('zmsg').textContent = 'Building ZIP…';
  try {
  const pages = (await PM.byHost('pages', host)).sort((a, b) => a.url.localeCompare(b.url)), edges = await PM.byHost('edges', host), assets = await PM.byHost('assets', host);
  const keepDom = $('dom').checked, files = [], index = [], used = new Set();
  for (const p of pages) {
    const f = Paths.unique(used, pathFor(p.url)); const e = { url: p.url, title: p.title, file: p.status === 200 ? f : null, status: p.status, found: p.via, linksOut: (p.links || []).length };
    index.push(e); if (p.status !== 200) continue; files.push({ path: f, data: p.html || p.dom });
    if (keepDom && p.dom && p.dom !== p.html) files.push({ path: 'rendered/' + f, data: p.dom });
  }
  for (const a of assets) files.push({ path: Paths.unique(used, pathFor(a.url, true)), data: a.body });
  const graph = []; pages.forEach(p => (p.links || []).forEach(l => { try { if (new URL(l.href).host === host) graph.push({ from: p.url, to: l.href, type: 'link', text: l.text }); } catch (e) {} }));
  edges.forEach(e => e.to && graph.push({ from: e.from, to: e.to, type: 'click', text: e.text }));
  const tree = pages.map(p => '  '.repeat(Math.max(0, new URL(p.url).pathname.split('/').filter(Boolean).length)) + new URL(p.url).pathname + new URL(p.url).search + (p.status === 200 ? '' : '  [HTTP ' + p.status + ']') + '  ' + (p.title || '')).join('\n');
  files.push({ path: 'sitemap.json', data: JSON.stringify({ site: host, generated: new Date().toISOString(), pages: index, links: graph }, null, 2) });
  files.push({ path: 'sitemap.txt', data: tree + '\n' });
  files.push({ path: 'README.txt', data: `PageMap export for ${host}\nGenerated ${new Date().toISOString()}\n\n- <host>/...   page source as served (raw HTML), mirrored by URL path\n- rendered/    the page after scripts ran, when it differs from the raw HTML\n- sitemap.json pages, status codes and the link/click graph\n- sitemap.txt  readable tree\n\nMade with PageMap by Anas Rizwan (anasrizz@proton.me). Only save sites you own or have permission to copy.\n` });
  const blob = await Zip.build(files), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `pagemap-${host.replace(/[^a-z0-9.-]/gi, '_')}-${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove();
  $('zmsg').textContent = `ZIP ready: ${files.length} files, ${(blob.size / 1048576).toFixed(2)} MB.`;
  } catch (e) { $('zmsg').textContent = 'Could not build the ZIP: ' + e.message; }
}

$('host').onchange = () => { host = $('host').value; animateRows = true; history.replaceState(null, '', '?host=' + encodeURIComponent(host)); refresh(); };
$('crawl').onclick = crawl; $('stop').onclick = () => { stopping = true; };
$('zip').onclick = makeZip;
$('clear').onclick = async () => { if (host && confirm('Delete everything saved for ' + host + '?')) { await PM.clearHost(host); host = ''; hostKey = null; await refresh(); } };
// The dashboard updates when something is saved, not on a timer.
if (typeof BroadcastChannel === 'function') new BroadcastChannel('pagemap').onmessage = soon;
else setInterval(() => { if (!crawling) refresh(); }, 4000);
refresh();
