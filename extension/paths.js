// File names for the ZIP and the robots.txt check. Kept separate so they can be tested.
const Paths = (() => {
  const hash = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return (h >>> 0).toString(16); };
  // One safe path segment: no "..", and no characters that break unpacking on any system.
  const seg = s => { const x = s.replace(/[\u0000-\u001f<>:"|?*\\/]/g, '_').replace(/[. ]+$/, ''); return x === '' ? '_' : x.slice(0, 100); };

  function pathFor(url, asset) {
    const u = new URL(url);
    // An encoded slash (%2f) must not create folders, so every decoded piece is split and cleaned again.
    const parts = u.pathname.split('/').flatMap(p => { try { p = decodeURIComponent(p); } catch (e) { /* keep as is */ } return p.split(/[\\/]/); })
      .filter(Boolean).map(seg);
    const folder = u.pathname.endsWith('/') || !parts.length;
    let name = folder ? 'index.html' : parts.pop();
    if (!asset && !folder && !/\.[a-z0-9]{1,6}$/i.test(name)) { parts.push(name); name = 'index.html'; }
    if (u.search) { const i = name.lastIndexOf('.'), tag = '__q' + hash(u.search); name = i > 0 ? name.slice(0, i) + tag + name.slice(i) : name + tag; }
    return [seg(u.host.replace(/:/g, '_')), ...parts, name].join('/').slice(0, 240);
  }

  /** Two addresses can map to the same path (for example /a and /a/), so later ones get a suffix. */
  function unique(used, path) {
    let out = path, n = 2;
    while (used.has(out)) { const i = path.lastIndexOf('.'); out = i > path.lastIndexOf('/') ? path.slice(0, i) + '__' + n + path.slice(i) : path + '__' + n; n++; }
    used.add(out);
    return out;
  }

  /** Rules for "User-agent: *" from a robots.txt file. */
  function parseRobots(text) {
    const rules = []; let collecting = false, star = false;
    for (const raw of String(text).split(/\r?\n/)) {
      const m = raw.replace(/#.*/, '').trim().match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
      const key = m[1].toLowerCase(), value = m[2].trim();
      if (key === 'user-agent') { if (!collecting) star = false; collecting = true; if (value === '*') star = true; continue; }
      collecting = false;
      if (star && (key === 'disallow' || key === 'allow') && value) rules.push({ allow: key === 'allow', path: value });
    }
    return rules;
  }
  function allowed(rules, path) {
    let best = null;
    for (const r of rules) {
      const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
      if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
    }
    return !best || best.allow;
  }
  return { pathFor, unique, parseRobots, allowed };
})();
if (typeof module !== 'undefined') module.exports = Paths;
