// أداة المعلم لتسجيل المقاطع: تسجيل، قصّ الصمت، حفظ على الجهاز، وتصدير ملف مضغوط واحد
'use strict';
const Studio = (() => {
  const DB = 'mt3-studio', ST = 'rec';
  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(ST, mode), s = t.objectStore(ST);
      const out = fn(s);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  const put = (sid, blob) => tx('readwrite', s => s.put({ blob, at: Date.now() }, sid));
  const del = sid => tx('readwrite', s => s.delete(sid));
  async function all() {
    const d = await db();
    return new Promise((res, rej) => {
      const out = {}, t = d.transaction(ST), c = t.objectStore(ST).openCursor();
      c.onsuccess = () => { const k = c.result; if (k) { out[k.key] = k.value; k.continue(); } };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
    });
  }
  // يحمّل تسجيلات هذا الجهاز ليسمعها التطبيق فوراً
  async function loadIntoPlayer() {
    try { const a = await all(); for (const k in a) Audio3.setLocal(k, a[k].blob); return Object.keys(a).length; }
    catch (e) { return 0; }
  }

  // من التسجيل الخام إلى WAV أحادي 24 كيلوهرتز، مقصوص الصمت ومُطبَّع الارتفاع
  async function toWav(raw) {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const buf = await ac.decodeAudioData(await raw.arrayBuffer());
    ac.close && ac.close();
    const rate = 24000, len = Math.ceil(buf.duration * rate);
    const off = new OfflineAudioContext(1, len, rate);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
    const mono = (await off.startRendering()).getChannelData(0);
    // قصّ الصمت: نوافذ 10 ملّي ثانية
    const win = rate / 100; let peak = 0;
    for (let i = 0; i < mono.length; i++) peak = Math.max(peak, Math.abs(mono[i]));
    const thr = Math.max(0.02, peak * 0.08);
    let a = 0, b = mono.length;
    for (let i = 0; i < mono.length; i += win) { if (rms(mono, i, win) > thr) { a = i; break; } }
    for (let i = mono.length - win; i > 0; i -= win) { if (rms(mono, i, win) > thr) { b = i + win; break; } }
    const pad = Math.round(rate * 0.06);
    a = Math.max(0, a - pad); b = Math.min(mono.length, b + pad);
    const cut = mono.subarray(a, b), g = peak > 0 ? 0.9 / peak : 1;
    const out = new DataView(new ArrayBuffer(44 + cut.length * 2));
    const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + cut.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
    w(36, 'data'); out.setUint32(40, cut.length * 2, true);
    for (let i = 0; i < cut.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, cut[i] * g)) * 0x7fff, true);
    return new Blob([out], { type: 'audio/wav' });
  }
  function rms(x, i, n) { let s = 0, e = Math.min(x.length, i + n); for (let k = i; k < e; k++) s += x[k] * x[k]; return Math.sqrt(s / Math.max(1, e - i)); }

  // ملف zip بلا ضغط (store): يكفي لملفات WAV ويُفتح في كل الأجهزة
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function zip(files) {
    const parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = new TextEncoder().encode(f.name);
      const data = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : new TextEncoder().encode(f.data);
      const crc = crc32(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(h, name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(c, name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, p) => s + p.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, e], { type: 'application/zip' });
  }
  async function exportZip(syllables) {
    const a = await all(), files = [], ix = { voice: 'hamza', name: 'د. حمزة', made: new Date().toISOString().slice(0, 10), files: {}, text: {} };
    for (const s of syllables) if (a[s.id]) { files.push({ name: s.id + '.wav', data: a[s.id].blob }); ix.files[s.id] = s.id + '.wav'; ix.text[s.id] = s.t; }
    files.push({ name: 'index.json', data: JSON.stringify(ix, null, 1) });
    return { blob: await zip(files), count: Object.keys(ix.files).length };
  }
  return { put, del, all, toWav, exportZip, loadIntoPlayer };
})();
