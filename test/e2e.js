// End to end: real Chrome, the real extension, a small local website.
// Needs: npm i puppeteer-core, and CHROME_PATH pointing at Chrome. Run with: node test/e2e.js
const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');

const PORT = 8765, HOST = `127.0.0.1:${PORT}`;
const hits = {};
const site = {
  '/': '<title>Home</title><a href="/a">Page A</a> <a href="/b?x=1">B</a> <a href="/logout">Log out</a> <a href="/private/secret">Secret</a> <a href="/gone">Delete account</a> <a href="/out">Elsewhere</a>',
  '/a': '<title>A</title><a href="/c/">C</a> <a href="/a/../d">D</a> <link rel="stylesheet" href="/s.css">',
  '/b': '<title>B</title><p>b page</p>',
  '/c/': '<title>C</title><p>c page</p>',
  '/d': '<title>D</title><p>d page</p>',
  '/logout': '<title>Logged out</title>', '/private/secret': '<title>Secret</title>', '/gone': '<title>Gone</title>',
  '/robots.txt': 'User-agent: *\nDisallow: /private\n',
  '/s.css': 'body{color:red}',
};
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  hits[p] = (hits[p] || 0) + 1;
  if (p === '/out') { res.writeHead(302, { location: 'http://localhost:' + PORT + '/d' }); return res.end(); } // leaves the site
  const body = site[p];
  if (body === undefined) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': p === '/robots.txt' ? 'text/plain' : p.endsWith('.css') ? 'text/css' : 'text/html' });
  res.end(body);
});

let stage = 'starting';
// A second site, so the dashboard has something to switch to.
const other = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<title>Other site</title><p>hello</p>'); });
const until = async (fn, what, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch (e) { /* try again */ }
    if (Date.now() > end) throw new Error('Timed out waiting for ' + what);
    await new Promise(r => setTimeout(r, 300));
  }
};

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  await new Promise(r => other.listen(PORT + 1, '127.0.0.1', r));
  // The test copy may use this one local address without the permission prompt, which cannot be clicked in a script.
  const ext = '/tmp/pagemap-ext';
  fs.rmSync(ext, { recursive: true, force: true });
  fs.cpSync(path.join(__dirname, '../extension'), ext, { recursive: true });
  const manifest = JSON.parse(fs.readFileSync(ext + '/manifest.json'));
  manifest.host_permissions = ['http://127.0.0.1/*'];
  fs.writeFileSync(ext + '/manifest.json', JSON.stringify(manifest));

  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, protocolTimeout: 30000, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--no-sandbox', '--disable-features=DisableLoadExtensionCommandLineSwitch', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let sw;
  try { sw = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().endsWith('bg.js'), { timeout: 20000 }); }
  catch (e) {
    const note = m => console.log('::warning::' + m.replace(/\n/g, ' '));
    note('Chrome version: ' + await browser.version());
    note('Targets: ' + browser.targets().map(t => t.type() + ' ' + t.url()).join(' | '));
    const probe = await browser.newPage();
    await probe.goto('chrome://extensions');
    note('Extensions page: ' + (await probe.evaluate(() => document.body.innerText)).slice(0, 400));
    throw new Error('The extension did not start. See the log above.');
  }
  const id = new URL(sw.url()).host;
  stage = 'opening the dashboard';
  const dash = await browser.newPage();
  const note = m => console.log('::warning::' + String(m).replace(/\n/g, ' ').slice(0, 300));
  dash.on('pageerror', e => note('dashboard error: ' + e.message));
  dash.on('console', m => m.type() === 'error' && note('dashboard console: ' + m.text()));
  await dash.goto(`chrome-extension://${id}/dashboard.html?host=${HOST}`);
  stage = 'registering the content script';
  // From an extension page, which always has the extension APIs.
  await dash.evaluate(async () => {
    await chrome.scripting.registerContentScripts([{ id: 'pmtest', matches: ['http://127.0.0.1/*'], js: ['cs.js'], runAt: 'document_idle' }]);
    await chrome.storage.local.set({ sites: ['http://127.0.0.1:8765', 'http://127.0.0.1:8766'] });
  });
  const pagesSaved = () => dash.evaluate(h => PM.count('pages', h), HOST);
  const clicks = () => dash.evaluate(h => PM.count('edges', h), HOST);

  stage = 'browsing the test site';
  // 1. Browsing saves pages and records clicks.
  const page = await browser.newPage();
  await page.goto(`http://${HOST}/`);
  await until(async () => (await pagesSaved()) >= 1, 'the first page to be saved');
  await page.click('a[href="/a"]');
  await until(async () => (await pagesSaved()) >= 2 && (await clicks()) >= 1, 'the clicked page and click to be saved');
  console.log('ok: pages are saved as you browse and clicks are recorded');

  stage = 'mapping the site';
  // 1b. The dropdown keeps your choice. (This used to snap back to the first site every few seconds.)
  stage = 'saving a page from a second site';
  const OTHER = '127.0.0.1:8766';
  await page.goto(`http://${OTHER}/`);
  await until(async () => (await dash.evaluate(h => PM.count('pages', h), OTHER)) >= 1, 'the second site to be saved');
  stage = 'switching sites in the dropdown';
  await dash.goto(`chrome-extension://${id}/dashboard.html?host=${HOST}`);
  await dash.bringToFront();
  await until(() => dash.$$eval('#host option', o => o.length === 2), 'both sites in the dropdown');
  await dash.evaluate(() => { window.__option = document.querySelector('#host option'); });
  await dash.select('#host', OTHER);
  await new Promise(r => setTimeout(r, 6500)); // longer than the old 4 second refresh
  assert.strictEqual(await dash.$eval('#host', e => e.value), OTHER, 'the dropdown jumped back to another site');
  assert(await dash.evaluate(() => window.__option === document.querySelector('#host option')), 'the dropdown was rebuilt');
  assert(/1/.test(await dash.$eval('.stats', e => e.textContent)), 'the stats do not show the chosen site');
  console.log('ok: the dropdown keeps the chosen site and is not rebuilt');
  await dash.select('#host', HOST);

  // Screenshots of the look, in dark and light.
  stage = 'taking screenshots';
  fs.mkdirSync('docs/screens', { recursive: true });
  await new Promise(r => setTimeout(r, 1500));
  await dash.setViewport({ width: 900, height: 1100, deviceScaleFactor: 1 });
  await dash.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  // Show the wavy progress line mid-way, as it looks during mapping.
  await dash.evaluate(() => { document.getElementById('wave').classList.remove('idle'); document.getElementById('bar').style.width = '62%'; });
  await new Promise(r => setTimeout(r, 700));
  await dash.screenshot({ path: 'docs/screens/dashboard-dark.png' });
  await dash.evaluate(() => { document.getElementById('wave').classList.add('idle'); document.getElementById('bar').style.width = '0'; });
  await dash.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await new Promise(r => setTimeout(r, 500));
  await dash.screenshot({ path: 'docs/screens/dashboard-light.png' });
  await dash.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  const pop = await browser.newPage();
  await pop.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await pop.setViewport({ width: 340, height: 330, deviceScaleFactor: 2 });
  await pop.goto(`chrome-extension://${id}/popup.html?url=${encodeURIComponent('http://' + HOST + '/')}`);
  await new Promise(r => setTimeout(r, 1500));
  await pop.screenshot({ path: 'docs/screens/popup-dark.png' });
  await pop.close();
  await dash.bringToFront();

  // 2. Mapping the whole site follows links but never logout, delete, robots.txt rules or other sites.
  stage = 'reloading the dashboard'; await dash.bringToFront(); await dash.reload();
  stage = 'waiting for the Map site button'; await dash.waitForSelector('#crawl'); await new Promise(r => setTimeout(r, 1200)); // entrance animation
  stage = 'setting the delay'; await dash.$eval('#delay', e => { e.value = '0'; });
  stage = 'pressing Map site'; await dash.click('#crawl');
  stage = 'waiting for the crawl to finish';
  await until(async () => { const t = await dash.$eval('#cmsg', e => e.textContent); note('crawl: ' + t); return /Finished/.test(t); }, 'the crawl to finish', 60000);
  assert(!hits['/logout'] && !hits['/gone'], 'a log out or delete link was opened');
  assert(!hits['/private/secret'], 'robots.txt was ignored');
  assert((await pagesSaved()) >= 5, 'the crawl should have saved /, /a, /b, /c/ and /d');
  console.log('ok: crawl stays on the site and avoids logout, delete and robots.txt paths');

  stage = 'building the ZIP';
  // 3. The ZIP is valid and safe.
  const dir = '/tmp/pagemap-dl';
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await browser.target().createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  await dash.bringToFront();
  await new Promise(r => setTimeout(r, 800));
  await dash.click('#zip');
  const file = await until(() => fs.readdirSync(dir).find(f => f.endsWith('.zip')), 'the ZIP download');
  await new Promise(r => setTimeout(r, 1500));
  const zipPath = path.join(dir, file);
  execFileSync('unzip', ['-tq', zipPath]);
  const names = execFileSync('unzip', ['-Z1', zipPath]).toString().split('\n').filter(Boolean);
  for (const must of ['sitemap.json', 'sitemap.txt', 'README.txt', `${HOST.replace(':', '_')}/index.html`, `${HOST.replace(':', '_')}/a/index.html`, `${HOST.replace(':', '_')}/c/index.html`])
    assert(names.includes(must), 'missing in ZIP: ' + must + '\n' + names.join('\n'));
  assert(names.every(n => !n.split('/').includes('..') && !n.startsWith('/')), 'unsafe name in ZIP');
  assert(new Set(names).size === names.length, 'duplicate names in ZIP');
  assert(!names.some(n => n.includes('private')), 'a robots.txt path is in the ZIP');
  assert(execFileSync('unzip', ['-p', zipPath, `${HOST.replace(':', '_')}/a/index.html`]).toString().includes('Page A') === false, 'sanity');
  console.log('ok: ZIP is valid, safe and complete (' + names.length + ' files)');

  await browser.close();
  server.close(); other.close();
  console.log('e2e passed');
})().catch(e => { console.error('E2E FAILED:', e.message); console.log('::error::while ' + stage + ': ' + String(e.message).split('\n')[0]); process.exit(1); });
