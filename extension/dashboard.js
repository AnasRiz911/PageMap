const api = typeof browser !== 'undefined' ? browser : chrome;
const $ = id => document.getElementById(id);
let host = '', stopping = false, crawling = false;
const SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|bmp|avif|mp[34]|webm|mov|avi|mkv|zip|rar|7z|gz|tar|pdf|docx?|xlsx?|pptx?|apk|exe|dmg|woff2?|ttf|eot|css|js|json|xml)(\?|$)/i;
const DANGER = /(log[-_]?out|sign[-_]?out|signoff|delete|remove|unsubscribe|destroy|cancel|deactivate|disconnect)/i;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = u => u.split('#')[0];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function pathFor(url, asset) {
  const u = new URL(url); let p; try { p = decodeURIComponent(u.pathname); } catch (e) { p = u.pathname; }
  if (!asset) { if (p.endsWith('/')) p += 'index.html'; else if (!/\.[a-z0-9]{1,6}$/i.test(p.split('/').pop())) p += '/index.html'; }
  if (u.search) { let h = 5381; for (const c of u.search) h = ((h << 5) + h + c.charCodeAt(0)) | 0; const i = p.lastIndexOf('.'); const tag = '__q' + (h >>> 0).toString(16); p = i > p.lastIndexOf('/') ? p.slice(0, i) + tag + p.slice(i) : p + tag; }
  return (u.host.replace(/:/g, '_') + p).replace(/[<>:"|?*\\]/g, '_').replace(/\/+/g, '/');
}

async function hosts() { const all = await PM.byHost('pages'); return [...new Set(all.map(p => p.host))].sort(); }
async function loadHosts() {
  const hs = await hosts(); const want = new URLSearchParams(location.search).get('host') || host;
  $('host').innerHTML = hs.map(h => `<option>${esc(h)}</option>`).join('') || '<option value="">(nothing saved yet)</option>';
  host = hs.includes(want) ? want : (hs[0] || ''); $('host').value = host; await render();
}
async function render() {
  const pages = host ? await PM.byHost('pages', host) : [], edges = host ? await PM.byHost('edges', host) : [], assets = host ? await PM.byHost('assets', host) : [];
  const bytes = pages.reduce((n, p) => n + (p.html || '').length, 0) + assets.reduce((n, a) => n + (a.body || '').length, 0);
  const ok = pages.filter(p => p.status === 200).length;
  $('stats').innerHTML = [['Pages saved', ok], ['Failed', pages.length - ok], ['Clicks recorded', edges.length], ['Files', assets.length], ['Size', (bytes / 1048576).toFixed(2) + ' MB']].map(([a, b]) => `<div class="stat"><b>${b}</b><small>${a}</small></div>`).join('');
  pages.sort((a, b) => a.url.localeCompare(b.url));
  $('list').innerHTML = pages.map(p => { const d = (new URL(p.url).pathname.split('/').filter(Boolean).length); return `<div class="item" style="padding-left:${d * 14}px"><a href="${esc(p.url)}" target="_blank" rel="noreferrer" title="${esc(p.url)}">${esc(p.title || p.url)}</a><span class="tag ${p.status === 200 ? '' : 'bad'}">${p.status === 200 ? p.via : 'HTTP ' + p.status}</span></div>`; }).join('') || '<div class="sub">Open a site, turn PageMap on in the toolbar popup, then click around.</div>';
  $('zip').disabled = !pages.length; $('clear').disabled = !host;
}

async function crawl() {
  if (!host || crawling) return; crawling = true; stopping = false; $('crawl').disabled = true; $('stop').disabled = false;
  const max = +$('max').value || 200, maxDepth = +$('depth').value || 4, delay = +$('delay').value || 0, withAssets = $('assets').checked;
  const known = new Map((await PM.byHost('pages', host)).map(p => [p.url, p]));
  const origin = new URL([...known.keys()][0]).origin;
  const queue = []; const queued = new Set(known.keys());
  const push = (u, d) => { u = strip(u); let x; try { x = new URL(u); } catch (e) { return; }
    if (x.origin !== origin || queued.has(u) || SKIP_EXT.test(x.pathname) || DANGER.test(x.pathname + x.search)) return; queued.add(u); queue.push([u, d]); };
  known.forEach(p => (p.links || []).forEach(l => push(l.href, 1)));
  let done = 0, saved = 0;
  while (queue.length && saved < max && !stopping) {
    const [url, depth] = queue.shift(); $('cmsg').textContent = `Saving ${url}`; $('bar').style.width = Math.min(100, (saved / max) * 100) + '%';
    try {
      const r = await fetch(url, { credentials: 'include', redirect: 'follow' });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || !ct.includes('html')) { await PM.put('pages', { url, host, title: '', html: '', dom: '', links: [], via: 'crawl', savedAt: Date.now(), status: r.ok ? 415 : r.status }); }
      else {
        const html = await r.text(); const doc = new DOMParser().parseFromString(html, 'text/html');
        const links = []; doc.querySelectorAll('a[href]').forEach(a => { try { const h = strip(new URL(a.getAttribute('href'), url).href); if (/^https?:/.test(h)) links.push({ href: h, text: (a.textContent || '').trim().slice(0, 80) }); } catch (e) {} });
        await PM.put('pages', { url, host, title: (doc.title || '').trim(), html, dom: '', links, via: 'crawl', savedAt: Date.now(), status: 200 }); saved++;
        if (depth < maxDepth) links.forEach(l => push(l.href, depth + 1));
        if (withAssets) { const refs = new Set(); doc.querySelectorAll('link[rel~="stylesheet"][href],script[src]').forEach(e => { try { refs.add(new URL(e.getAttribute('href') || e.getAttribute('src'), url).href); } catch (e2) {} });
          for (const a of refs) { if (new URL(a).origin !== origin || await PM.get('assets', a)) continue; try { const ar = await fetch(a, { credentials: 'include' }); if (ar.ok) await PM.put('assets', { url: a, host, type: /\.css/i.test(a) ? 'css' : 'js', body: await ar.text() }); } catch (e3) {} } }
      }
    } catch (e) { await PM.put('pages', { url, host, title: '', html: '', dom: '', links: [], via: 'crawl', savedAt: Date.now(), status: 0 }); }
    done++; if (done % 3 === 0) await render(); if (delay) await sleep(delay);
  }
  $('bar').style.width = '100%'; $('cmsg').textContent = stopping ? `Stopped. ${saved} new pages saved.` : `Finished. ${saved} new pages saved.`;
  crawling = false; $('crawl').disabled = false; $('stop').disabled = true; await render();
}

async function makeZip() {
  $('zmsg').textContent = 'Building ZIP…';
  const pages = (await PM.byHost('pages', host)).sort((a, b) => a.url.localeCompare(b.url)), edges = await PM.byHost('edges', host), assets = await PM.byHost('assets', host);
  const keepDom = $('dom').checked, files = [], index = [];
  for (const p of pages) {
    const f = pathFor(p.url); const e = { url: p.url, title: p.title, file: p.status === 200 ? f : null, status: p.status, found: p.via, linksOut: (p.links || []).length };
    index.push(e); if (p.status !== 200) continue; files.push({ path: f, data: p.html || p.dom });
    if (keepDom && p.dom && p.dom !== p.html) files.push({ path: 'rendered/' + f, data: p.dom });
  }
  for (const a of assets) files.push({ path: pathFor(a.url, true), data: a.body });
  const graph = []; pages.forEach(p => (p.links || []).forEach(l => { try { if (new URL(l.href).host === host) graph.push({ from: p.url, to: l.href, type: 'link', text: l.text }); } catch (e) {} }));
  edges.forEach(e => e.to && graph.push({ from: e.from, to: e.to, type: 'click', text: e.text }));
  const tree = pages.map(p => '  '.repeat(Math.max(0, new URL(p.url).pathname.split('/').filter(Boolean).length)) + new URL(p.url).pathname + new URL(p.url).search + (p.status === 200 ? '' : '  [HTTP ' + p.status + ']') + '  ' + (p.title || '')).join('\n');
  files.push({ path: 'sitemap.json', data: JSON.stringify({ site: host, generated: new Date().toISOString(), pages: index, links: graph }, null, 2) });
  files.push({ path: 'sitemap.txt', data: tree + '\n' });
  files.push({ path: 'README.txt', data: `PageMap export for ${host}\nGenerated ${new Date().toISOString()}\n\n- <host>/...   page source as served (raw HTML), mirrored by URL path\n- rendered/    the page after scripts ran, when it differs from the raw HTML\n- sitemap.json pages, status codes and the link/click graph\n- sitemap.txt  readable tree\n\nMade with PageMap by Anas Rizwan (anasrizz@proton.me). Only save sites you own or have permission to copy.\n` });
  const blob = await Zip.build(files), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `pagemap-${host.replace(/[^a-z0-9.-]/gi, '_')}-${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove();
  $('zmsg').textContent = `ZIP ready: ${files.length} files, ${(blob.size / 1048576).toFixed(2)} MB.`;
}

$('host').onchange = async () => { host = $('host').value; await render(); };
$('crawl').onclick = crawl; $('stop').onclick = () => { stopping = true; };
$('zip').onclick = makeZip;
$('clear').onclick = async () => { if (host && confirm('Delete everything saved for ' + host + '?')) { await PM.clearHost(host); host = ''; await loadHosts(); } };
loadHosts(); setInterval(() => { if (!crawling) loadHosts(); }, 4000);
