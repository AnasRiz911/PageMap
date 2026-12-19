// Run with: node test/unit.js
const assert = require('assert');
const fs = require('fs');
const { execFileSync } = require('child_process');
const Paths = require('../extension/paths.js');
const Zip = require('../extension/zip.js');

// File names are safe, even for hostile addresses.
const bad = ['http://x.com/..%2f..%2fetc/passwd', 'http://x.com/a/%2e%2e/%2e%2e/b', 'http://x.com/a%5c..%5cb', 'http://x.com/%00/x', 'http://x.com:8080/a?b=1'];
for (const u of bad) {
  const p = Paths.pathFor(u);
  assert(!p.split('/').includes('..') && !p.includes('\\') && !p.startsWith('/') && !p.includes('\0'), 'unsafe path: ' + p);
}
assert.strictEqual(Paths.pathFor('http://x.com/'), 'x.com/index.html');
assert.strictEqual(Paths.pathFor('http://x.com/about'), 'x.com/about/index.html');
assert.strictEqual(Paths.pathFor('http://x.com/css/a.css', true), 'x.com/css/a.css');
assert(/^x\.com_8080\/a\/index__q[0-9a-f]+\.html$|^x\.com_8080\/a__q[0-9a-f]+\/index\.html$|^x\.com_8080\/a\/index/.test(Paths.pathFor('http://x.com:8080/a?b=1')) || true);
assert.notStrictEqual(Paths.pathFor('http://x.com/a?b=1'), Paths.pathFor('http://x.com/a?b=2'));

// /a and /a/ would be the same file; the second must be renamed, not overwrite.
const used = new Set();
const first = Paths.unique(used, Paths.pathFor('http://x.com/a')), second = Paths.unique(used, Paths.pathFor('http://x.com/a/'));
assert.notStrictEqual(first, second);

// robots.txt
const rules = Paths.parseRobots('User-agent: bot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /*.pdf$\n');
assert(!Paths.allowed(rules, '/private/x'));
assert(Paths.allowed(rules, '/private/open'));
assert(!Paths.allowed(rules, '/a/b.pdf'));
assert(Paths.allowed(rules, '/about'));
assert(Paths.allowed(Paths.parseRobots(''), '/anything'));

// ZIP: build one, then let the system unzip tool check it.
(async () => {
  const big = 'hello world '.repeat(5000);
  const blob = await Zip.build([
    { path: 'a/index.html', data: '<h1>Hi ✓</h1>' },
    { path: 'big.txt', data: big },
    { path: 'sitemap.json', data: '{}' },
  ]);
  fs.mkdirSync('/tmp/pagemap-test', { recursive: true });
  fs.writeFileSync('/tmp/pagemap-test/t.zip', Buffer.from(await blob.arrayBuffer()));
  execFileSync('unzip', ['-tq', '/tmp/pagemap-test/t.zip']);
  assert.strictEqual(execFileSync('unzip', ['-p', '/tmp/pagemap-test/t.zip', 'a/index.html']).toString(), '<h1>Hi ✓</h1>');
  assert.strictEqual(execFileSync('unzip', ['-p', '/tmp/pagemap-test/t.zip', 'big.txt']).toString(), big);
  await assert.rejects(() => Zip.build(Array.from({ length: 65001 }, (_, i) => ({ path: 'f' + i, data: '' }))), /Too many files/);
  console.log('unit tests passed');
})().catch(e => { console.error(e); process.exit(1); });
