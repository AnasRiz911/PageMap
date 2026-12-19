const api = typeof browser !== 'undefined' ? browser : chrome;
const $ = id => document.getElementById(id);
let host = '', stopping = false, crawling = false, shown = '';
const SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|bmp|avif|mp[34]|webm|mov|avi|mkv|zip|rar|7z|gz|tar|pdf|docx?|xlsx?|pptx?|apk|exe|dmg|woff2?|ttf|eot|css|js|json|xml)(\?|$)/i;
const DANGER = /(log[-_]?out|sign[-_]?out|signoff|delete|remove|unsubscribe|destroy|cancel|deactivate|disconnect)/i;
// Builds an element without parsing HTML, so page titles and addresses can never run as code.
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); kids.forEach(k => e.append(k)); return e; };
const strip = u => u.split('#')[0];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const pathFor = Paths.pathFor;

async function hosts() { const all = await PM.byHost('pages'); return [...new Set(all.map(p => p.host))].sort(); }
async function loadHosts() {
  const hs = await hosts(); const want = new URLSearchParams(location.search).get('host') || host;
  $('host').replaceChildren(...(hs.length ? hs.map(h => el('option', { textContent: h })) : [el('option', { value: '', textContent: '(nothing saved yet)' })]));
  host = hs.includes(want) ? want : (hs[0] || ''); $('host').value = host; await render();
}
async function render(force) {
  const pages = host ? await PM.byHost('pages', host) : [], edges = host ? await PM.byHost('edges', host) : [], assets = host ? await PM.byHost('assets', host) : [];
  // Only redraw when something changed, so the list does not jump while scrolling.
  const sig = host + '|' + pages.length + '|' + edges.length + '|' + assets.length + '|' + pages.reduce((n, p) => n + (p.savedAt || 0), 0);
  if (!force && sig === shown) return; shown = sig;
  const bytes = pages.reduce((n, p) => n + (p.html || '').length, 0) + assets.reduce((n, a) => n + (a.body || '').length, 0);
  const ok = pages.filter(p => p.status === 200).length;
  $('stats').replaceChildren(...[['Pages saved', ok], ['Failed', pages.length - ok], ['Clicks recorded', edges.length], ['Files', assets.length], ['Size', (bytes / 1048576).toFixed(2) + ' MB']].map(([a, b]) => el('div', { className: 'stat' }, el('b', { textContent: b }), el('small', { textContent: a }))));
  pages.sort((a, b) => a.url.localeCompare(b.url));
  $('list').replaceChildren(...(pages.length ? pages.map(p => {
    const depth = new URL(p.url).pathname.split('/').filter(Boolean).length;
    const link = el('a', { href: p.url, target: '_blank', rel: 'noreferrer', title: p.url, textContent: p.title || p.url });
    return el('div', { className: 'item' }, link, el('span', { className: 'tag' + (p.status === 200 ? '' : ' bad'), textContent: p.status === 200 ? p.via : 'HTTP ' + p.status }));
  }).map((row, i) => { row.style.paddingLeft = new URL(pages[i].url).pathname.split('/').filter(Boolean).length * 14 + 'px'; return row; })
    : [el('div', { className: 'sub', textContent: 'Open a site, turn PageMap on in the toolbar popup, then click around.' })]));
  $('zip').disabled = !pages.length; $('clear').disabled = !host;
}

async function crawl() {
  if (!host || crawling) return; crawling = true; stopping = false; $('crawl').disabled = true; $('stop').disabled = false;
  const max = +$('max').value || 200, maxDepth = +$('depth').value || 4, delay = +$('delay').value || 0, withAssets = $('assets').checked;
  const known = new Map((await PM.byHost('pages', host)).map(p => [p.url, p]));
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
    done++; if (done % 3 === 0) await render(); if (delay) await sleep(delay);
  }
  $('bar').style.width = '100%'; $('cmsg').textContent = (stopping ? `Stopped. ${saved} new pages saved.` : `Finished. ${saved} new pages saved.`) + (skipped ? ` ${skipped} skipped because robots.txt asks crawlers to stay out.` : '');
  crawling = false; $('crawl').disabled = false; $('stop').disabled = true; await render();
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

$('host').onchange = async () => { host = $('host').value; await render(true); };
$('crawl').onclick = crawl; $('stop').onclick = () => { stopping = true; };
$('zip').onclick = makeZip;
$('clear').onclick = async () => { if (host && confirm('Delete everything saved for ' + host + '?')) { await PM.clearHost(host); host = ''; await loadHosts(); await render(true); } };
loadHosts(); setInterval(() => { if (!crawling) loadHosts(); }, 4000);
