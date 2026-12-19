// Minimal ZIP writer (deflate via CompressionStream, stored as a fallback).
const Zip = (() => {
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function deflate(b) {
    if (typeof CompressionStream === 'undefined') return null;
    const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  const enc = new TextEncoder();
  async function build(files) { // files: [{path, data:Uint8Array|string}]
    if (files.length > 65000) throw new Error("Too many files for one ZIP (limit 65,000).");
    const parts = [], central = []; let off = 0; const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, name = enc.encode(f.path);
      let comp = data.length > 64 ? await deflate(data) : null, method = 8; if (!comp || comp.length >= data.length) { comp = data; method = 0; }
      const c = crc(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, c, true); h.setUint32(18, comp.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, comp);
      const e = new DataView(new ArrayBuffer(46));
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(10, method, true); e.setUint16(12, time, true); e.setUint16(14, date, true);
      e.setUint32(16, c, true); e.setUint32(20, comp.length, true); e.setUint32(24, data.length, true); e.setUint16(28, name.length, true); e.setUint32(42, off, true);
      central.push(e.buffer, name); off += 30 + name.length + comp.length;
    }
    if (off > 4e9) throw new Error("The ZIP would be bigger than 4 GB. Save fewer pages or turn off CSS and JS files.");
    let csize = 0; central.forEach(x => csize += x.byteLength);
    const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  return { build };
})();
if (typeof module !== 'undefined') module.exports = Zip;
