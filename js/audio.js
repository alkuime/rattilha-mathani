// الصوت: تلاوة القارئ وتوقيت كلماتها من quran.com، وأصوات المقاطع المسجّلة، وتسجيل صوت المتعلم
'use strict';
const Audio3 = (() => {
  const RECITER = 7; // مشاري العفاسي في quran.com
  const meta = new Map();
  const el = new Audio();
  el.preload = 'auto';
  let stopAt = null, onWord = null, timer = null, playToken = 0;
  let sylIndex = null; // index.json لأصوات المقاطع في المستودع
  const local = new Map(); // تسجيلات أداة المعلم على هذا الجهاز (sid → objectURL)

  function seg(s) {
    if (!s) return null;
    if (s.length === 4) return { pos: s[1], start: s[2], end: s[3] };
    if (s.length === 3) return { pos: s[0], start: s[1], end: s[2] };
    return null;
  }
  async function ayahMeta(n) {
    if (meta.has(n)) return meta.get(n);
    const r = await fetch(`https://api.quran.com/api/v4/recitations/${RECITER}/by_ayah/1:${n}?fields=segments`);
    if (!r.ok) throw new Error('audio');
    const f = (await r.json()).audio_files[0];
    let url = f.url;
    if (url.startsWith('//')) url = 'https:' + url;
    if (!url.startsWith('http')) url = 'https://verses.quran.com/' + url;
    const m = { url, segs: (f.segments || []).map(seg).filter(Boolean) };
    meta.set(n, m);
    return m;
  }
  function stop() {
    playToken++;
    clearInterval(timer); timer = null; stopAt = null;
    if (onWord) { onWord(-1); onWord = null; }
    try { el.pause(); } catch (e) {}
  }
  function waitReady() {
    return new Promise((res, rej) => {
      if (el.readyState >= 1) return res();
      const ok = () => { cl(); res(); }, bad = () => { cl(); rej(new Error('load')); };
      const cl = () => { el.removeEventListener('loadedmetadata', ok); el.removeEventListener('error', bad); };
      el.addEventListener('loadedmetadata', ok); el.addEventListener('error', bad);
    });
  }
  // يشغّل آية أو جزءاً منها (كلمات from..to بالترقيم من 0) ويبلّغ عن الكلمة الجارية
  async function playAyah(n, opt = {}) {
    stop();
    const tok = playToken;
    const m = await ayahMeta(n);
    if (tok !== playToken) return;
    if (el.src !== m.url) { el.src = m.url; }
    el.playbackRate = opt.slow ? 0.75 : 1;
    await waitReady();
    const segs = m.segs;
    const first = opt.from != null ? segs.find(s => s.pos === opt.from + 1) : null;
    const last = opt.to != null ? segs.find(s => s.pos === opt.to + 1) : null;
    el.currentTime = first ? first.start / 1000 : 0;
    stopAt = last ? last.end / 1000 : null;
    onWord = opt.onWord || null;
    await el.play();
    return new Promise(res => {
      timer = setInterval(() => {
        if (tok !== playToken) { clearInterval(timer); return res(); }
        const t = el.currentTime * 1000;
        if (onWord) { const s = segs.find(s => t >= s.start && t < s.end); onWord(s ? s.pos - 1 : -1); }
        if ((stopAt && el.currentTime >= stopAt) || el.ended) { stop(); res(); }
      }, 60);
    });
  }
  const playWord = (n, w) => playAyah(n, { from: w, to: w });

  async function loadSylIndex() {
    if (sylIndex) return sylIndex;
    try { sylIndex = await (await fetch('audio/syllables/hamza/index.json')).json(); }
    catch (e) { sylIndex = { files: {} }; }
    return sylIndex;
  }
  async function hasSyl(sid) {
    if (local.has(sid)) return true;
    const ix = await loadSylIndex();
    return !!(ix.files && ix.files[sid]);
  }
  // صوت المقطع: تسجيل المعلم إن وُجد، وإلا يرجع false
  async function playSyl(sid, opt = {}) {
    stop();
    const tok = playToken;
    let url = local.get(sid);
    if (!url) { const ix = await loadSylIndex(); if (ix.files && ix.files[sid]) url = 'audio/syllables/hamza/' + ix.files[sid]; }
    if (!url) return false;
    el.src = url; el.playbackRate = 1;
    try { await el.play(); } catch (e) { return false; }
    // wait: ينتظر حتى ينتهي الصوت أو يُوقف
    if (opt.wait) await new Promise(res => { const t = setInterval(() => { if (tok !== playToken || el.ended || el.paused) { clearInterval(t); res(); } }, 80); });
    return true;
  }
  function setLocal(sid, blob) {
    if (local.has(sid)) URL.revokeObjectURL(local.get(sid));
    if (blob) local.set(sid, URL.createObjectURL(blob)); else local.delete(sid);
  }

  // تسجيل صوت المتعلم أو المعلم
  let rec = null, chunks = [], stream = null;
  async function startRec() {
    stop();
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.start();
  }
  function stopRec() {
    return new Promise(res => {
      if (!rec) return res(null);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const b = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        rec = null; res(b);
      };
      rec.stop();
    });
  }
  const recording = () => !!rec;
  async function playBlob(b) {
    stop();
    el.src = URL.createObjectURL(b); el.playbackRate = 1;
    await el.play();
    return new Promise(res => { el.onended = () => { el.onended = null; res(); }; });
  }
  return { playAyah, playWord, playSyl, hasSyl, setLocal, stop, startRec, stopRec, recording, playBlob, loadSylIndex };
})();
