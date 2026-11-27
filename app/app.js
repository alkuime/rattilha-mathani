// رتّلها • المَثاني — منطق التطبيق
import { makeStore } from '../core/store.js';
import * as A from '../core/audio.js';
import { openSheet, closeSheet } from '../core/sheet.js';

const APP_VERSION = '1.0.0';
const store = makeStore('rf_');
const $ = id => document.getElementById(id);
const view = $('view');
let DATA = null;
const S = Object.assign({ size: 40, theme: 'auto', shadda: true }, store.get('settings', {}));
let done = new Set(store.get('progress', []));
const recordings = {};          // تسجيلات هذه الجلسة فقط، لا تُحفظ ولا تُرفع
let recorder = null;

const FAMILY = [
  { name: 'رتّلها • بَيان', d: 'النطق الصحيح لكل كلمة في المصحف', url: 'https://alkuime.github.io/rattilha-bayan/' },
  { name: 'رتّلها • مِيزان', d: 'أحكام التجويد حكماً حكماً', url: 'https://alkuime.github.io/rattilha-mizan/' }
];

/* ---------- أدوات ---------- */
function applySettings() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.style.setProperty('--q-size', S.size + 'px');
  document.body.classList.toggle('no-sh', !S.shadda);
  store.set('settings', S);
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2400); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const key = n => '1:' + n;
const reciter = () => DATA.reciter.id;

// يلوّن الحرف المشدّد (مع حركاته) بالذهبي
function wordHtml(t) {
  const groups = t.match(/.[ً-ٰٟ]*/gu) || [];
  return groups.map(g => g.includes('ّ') ? `<span class="sh">${g}</span>` : g).join('');
}
function markWord(n) { document.querySelectorAll('.w').forEach(b => b.classList.toggle('on', +b.dataset.w === n)); }
function markWordIn(ayah, n) { document.querySelectorAll('.w').forEach(b => b.classList.toggle('on', +b.dataset.a === ayah && +b.dataset.w === n)); }
async function safe(p) { try { return await p; } catch (e) { toast('تعذّر تشغيل الصوت. تحقّق من الاتصال بالإنترنت أول مرة.'); return false; } }

/* ---------- التنقّل ---------- */
function go(route) { A.stop(); location.hash = route; }
function render() {
  A.stop(); closeSheet(true);
  const h = location.hash.replace('#', '') || (store.get('started') ? 'map' : 'start');
  const [name, arg] = h.split('/');
  $('backBtn').hidden = name === 'start' || name === 'map';
  $('topTitle').textContent = name === 'ayah' ? `الآية ${arNum(arg)} من ٧` : name === 'full' ? 'الفاتحة كاملة' : 'المَثاني';
  ({ start: renderStart, map: renderMap, ayah: () => renderAyah(+arg || 1), full: renderFull }[name] || renderMap)();
  scrollTo(0, 0);
}
addEventListener('hashchange', render);
$('backBtn').onclick = () => go('map');
$('setBtn').onclick = openSettings;

/* ---------- البداية ---------- */
function renderStart() {
  view.innerHTML = `<div class="hero">
    <img src="assets/icons/icon-512.png" alt="">
    <h1>رتّلها • المَثاني</h1>
    <p>فاتحتك صحيحة، في سبع محطات</p>
    <div class="stack">
      <button class="btn" id="go">ابدأ تعلّم الفاتحة</button>
      <p class="muted" style="margin:6px 0 0;font-size:15px">تمشي آية آية: تسمعها، وتتعلّم كلماتها، وتفهم معناها، ثم تردّدها بصوتك.</p>
    </div></div>`;
  $('go').onclick = () => { store.set('started', true); go('ayah/1'); };
}

/* ---------- الخريطة ---------- */
function nextAyah() { for (let i = 1; i <= 7; i++) if (!done.has(i)) return i; return 0; }
function renderMap() {
  const n = done.size, r = 30, c = 2 * Math.PI * r, nx = nextAyah();
  const cards = DATA.ayat.map(a => {
    const first = a.words.slice(0, 3).map(w => w.t).join(' ');
    return `<button class="card station ${done.has(a.n) ? 'done' : ''}" data-a="${a.n}">
      <span class="num">${done.has(a.n) ? '✓' : arNum(a.n)}</span><span class="q">${esc(first)}…</span></button>`;
  }).join('');
  view.innerHTML = `<div class="stack">
    <div class="card ring">
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${r}" stroke="var(--line)" stroke-width="8" fill="none"/>
      <circle cx="38" cy="38" r="${r}" stroke="var(--gold)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - n / 7)}" transform="rotate(-90 38 38)"/>
      <text x="38" y="45" text-anchor="middle" font-size="20" font-weight="800" fill="currentColor">${arNum(n)}/٧</text></svg>
      <div><b>${n === 7 ? 'أتممت الآيات السبع' : `أتممت ${arNum(n)} من ٧ آيات`}</b><div class="muted">${n === 7 ? 'اقرأ الفاتحة كاملة وسجّلها' : 'كل آية محطة، وتُكمل من حيث توقفت'}</div></div>
    </div>
    ${nx ? `<button class="btn" id="cont">${n ? `أكمل من الآية ${arNum(nx)}` : 'ابدأ من الآية الأولى'}</button>` : ''}
    <div class="stations">${cards}</div>
    <button class="btn ${n === 7 ? 'gold' : 'ghost'}" id="full">اقرأ الفاتحة كاملة</button>
  </div>`;
  view.querySelectorAll('.station').forEach(b => b.onclick = () => go('ayah/' + b.dataset.a));
  if (nx) $('cont').onclick = () => go('ayah/' + nx);
  $('full').onclick = () => go('full');
}

/* ---------- شاشة الآية ---------- */
async function tafsir(n) {
  const cache = store.get('tafsir', {});
  if (cache[n]) return cache[n];
  const r = await fetch(`https://api.alquran.cloud/v1/ayah/1:${n}/ar.muyassar`);
  if (!r.ok) throw new Error();
  const j = await r.json(); const t = j && j.data && j.data.text;
  if (!t) throw new Error();
  cache[n] = t; store.set('tafsir', cache); return t;
}

function renderAyah(n) {
  const a = DATA.ayat[n - 1];
  const words = a.words.map((w, i) => `<button class="w" data-a="${n}" data-w="${i + 1}" aria-label="${esc(w.t)}">${wordHtml(w.t)}</button>`).join('');
  const alerts = a.words.filter(w => w.key).map(w => `<div class="alert"><div class="k">${esc(w.t)}</div><div class="t">${esc(w.tip)}</div></div>`).join('');
  view.innerHTML = `<div class="stack">
    <div class="card ayah">
      <div class="words">${words}<span class="anum">﴿${arNum(n)}﴾</span></div>
      <div class="player">
        <button class="btn" id="pNormal">▶ استمع</button>
        <button class="btn ghost" id="pSlow">ببطء</button>
        <button class="btn ghost" id="pWords">كلمة كلمة</button>
      </div>
      <p class="muted" style="margin:12px 0 0;font-size:14px">اضغط أي كلمة لتسمعها وترى نطقها ومعناها.</p>
    </div>
    <div class="card sec"><h3>المعنى</h3><div class="tafsir" id="tf">…</div><div class="ref">التفسير الميسّر</div></div>
    ${alerts ? `<div class="card sec"><h3>انتبه هنا</h3>${alerts}</div>` : ''}
    <div class="card sec"><h3>ردّد وسجّل</h3>
      <p class="muted" style="margin:0 0 10px">استمع للقارئ، ثم سجّل الآية بصوتك، ثم قارن بين الصوتين.</p>
      <div class="rec">
        <button class="btn ghost" id="rRec">⏺ سجّل صوتي</button>
        <button class="btn ghost" id="rCmp" ${recordings[n] ? '' : 'disabled'}>⇆ قارن</button>
      </div>
    </div>
    <div class="row">
      <button class="btn ${done.has(n) ? 'ghost' : 'gold'}" id="mDone">${done.has(n) ? '✓ أتقنتها' : 'أتقنتها'}</button>
    </div>
    <div class="navrow">
      ${n > 1 ? `<button class="btn ghost" id="prev">→ السابقة</button>` : ''}
      ${n < 7 ? `<button class="btn ghost" id="next">التالية ←</button>` : `<button class="btn ghost" id="next">الفاتحة كاملة ←</button>`}
    </div>
  </div>`;

  const k = key(n);
  view.querySelectorAll('.w').forEach(b => b.onclick = () => openWord(n, +b.dataset.w));
  $('pNormal').onclick = () => safe(A.playAyah(reciter(), k, { onWord: markWord }));
  $('pSlow').onclick = () => safe(A.playAyah(reciter(), k, { rate: 0.7, onWord: markWord }));
  $('pWords').onclick = async () => {
    for (let i = 1; i <= a.words.length; i++) {
      const ok = await safe(A.playWord(reciter(), k, i, 0.8, markWord));
      if (!ok) return;
      await new Promise(r => setTimeout(r, 1100));   // مهلة لتردّد بعد القارئ
    }
  };
  $('rRec').onclick = async () => {
    const btn = $('rRec');
    if (recorder) { recordings[n] = await recorder.stop(); recorder = null; btn.classList.remove('recording'); btn.textContent = '⏺ سجّل من جديد'; $('rCmp').disabled = false; toast('حُفظ تسجيلك. اضغط «قارن»'); return; }
    try { A.stop(); recorder = await A.startRecording(); btn.classList.add('recording'); btn.textContent = '■ أوقف التسجيل'; }
    catch (e) { toast('اسمح للتطبيق باستخدام الميكروفون من إعدادات المتصفح'); }
  };
  $('rCmp').onclick = async () => {
    if (!recordings[n]) return;
    toast('القارئ أولاً، ثم صوتك');
    if (await safe(A.playAyah(reciter(), k, { onWord: markWord }))) await A.playBlob(recordings[n]);
  };
  $('mDone').onclick = () => {
    if (done.has(n)) done.delete(n); else { done.add(n); toast(done.size === 7 ? 'أحسنت! أتممت الآيات السبع' : n < 7 ? 'أحسنت! انتقل إلى الآية التالية' : 'أحسنت! بقيت آيات لم تُتمّها بعد'); }
    store.set('progress', [...done]); renderAyah(n);
  };
  if ($('prev')) $('prev').onclick = () => go('ayah/' + (n - 1));
  $('next').onclick = () => go(n < 7 ? 'ayah/' + (n + 1) : 'full');
  tafsir(n).then(t => { if ($('tf')) $('tf').textContent = t; })
    .catch(() => { if ($('tf')) $('tf').textContent = 'يظهر المعنى عند الاتصال بالإنترنت أول مرة، ثم يبقى على جهازك.'; });
}

/* ---------- بطاقة الكلمة ---------- */
function openWord(n, i) {
  const w = DATA.ayat[n - 1].words[i - 1], k = key(n);
  const syl = w.syl.split(/\s*-\s*/).map(s => `<span>${esc(s)}</span>`).join('');
  openSheet(`<div class="bigword">${wordHtml(w.t)}</div>
    <div class="syl" aria-label="النطق مقطّعاً">${syl}</div>
    <div class="row"><button class="btn" id="wN">▶ استمع</button><button class="btn ghost" id="wS">ببطء</button></div>
    <div class="kv"><b>المعنى</b>${esc(w.mean)}</div>
    ${w.tip ? `<div class="kv"><b>انتبه</b>${esc(w.tip)}${w.munir ? `<div class="ref">المنير في أحكام التجويد، ص ${esc(w.munir)}</div>` : ''}</div>` : ''}`,
    { onClose: () => A.stop() });
  $('wN').onclick = () => safe(A.playWord(reciter(), k, i, 1, x => markWord(x)));
  $('wS').onclick = () => safe(A.playWord(reciter(), k, i, 0.6, x => markWord(x)));
  safe(A.playWord(reciter(), k, i, 1, x => markWord(x)));
}

/* ---------- الفاتحة كاملة ---------- */
let fullRec = null;
function renderFull() {
  const all = DATA.ayat.map(a => a.words.map((w, i) => `<button class="w" data-a="${a.n}" data-w="${i + 1}">${wordHtml(w.t)}</button>`).join('') + `<span class="anum">﴿${arNum(a.n)}﴾</span>`).join('');
  const allDone = done.size === 7;
  view.innerHTML = `<div class="stack">
    ${allDone ? `<div class="card celebrate"><div class="big">🌟</div><h2>أتممت الفاتحة</h2><p class="muted">اقرأها الآن كاملة، وسجّلها، وأرسلها لمعلّمك ليسمعها.</p></div>` : ''}
    <div class="card ayah"><div class="words">${all}</div>
      <div class="player" style="grid-template-columns:1fr 1fr"><button class="btn" id="fPlay">▶ استمع للفاتحة</button><button class="btn ghost" id="fStop">■ إيقاف</button></div>
    </div>
    <div class="card sec"><h3>سمّع الفاتحة بصوتك</h3>
      <p class="muted" style="margin:0 0 10px">سجّلها كاملة، ثم اسمع نفسك وراجع: هل شدّدت «إيّاك»؟ هل مددت «الضّالّين» ستّ حركات؟ هل الحاء في «الحمد» حاء لا هاء؟</p>
      <div class="rec" style="grid-template-columns:1fr 1fr 1fr">
        <button class="btn ghost" id="fRec">⏺ سجّل</button>
        <button class="btn ghost" id="fListen" ${fullRec ? '' : 'disabled'}>▶ اسمعني</button>
        <button class="btn ghost" id="fShare" ${fullRec ? '' : 'disabled'}>↗ أرسل</button>
      </div>
      <p class="ref" style="margin-top:8px">التسجيل يبقى على جهازك، ولا يُرسل إلا إذا ضغطت «أرسل».</p>
    </div>
  </div>`;
  view.querySelectorAll('.w').forEach(b => b.onclick = () => openWord(+b.dataset.a, +b.dataset.w));
  $('fPlay').onclick = async () => {
    for (let n = 1; n <= 7; n++) { const ok = await safe(A.playAyah(reciter(), key(n), { onWord: w => markWordIn(n, w) })); if (!ok) return; }
  };
  $('fStop').onclick = () => { A.stop(); markWord(0); };
  $('fRec').onclick = async () => {
    const btn = $('fRec');
    if (recorder) { fullRec = await recorder.stop(); recorder = null; btn.classList.remove('recording'); btn.textContent = '⏺ من جديد'; $('fListen').disabled = false; $('fShare').disabled = false; return; }
    try { A.stop(); recorder = await A.startRecording(); btn.classList.add('recording'); btn.textContent = '■ أوقف'; }
    catch (e) { toast('اسمح للتطبيق باستخدام الميكروفون من إعدادات المتصفح'); }
  };
  $('fListen').onclick = () => fullRec && A.playBlob(fullRec);
  $('fShare').onclick = async () => {
    if (!fullRec) return;
    const ext = fullRec.type.includes('mp4') ? 'm4a' : 'webm';
    const file = new File([fullRec], `الفاتحة-تسميعي.${ext}`, { type: fullRec.type });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'تسميع الفاتحة', text: 'هذه قراءتي لسورة الفاتحة، أرجو أن تسمعها وتصحّح لي.' }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    toast('حُفظ الملف، أرسله لمعلّمك من الواتساب');
  };
}

/* ---------- الإعدادات ---------- */
function openSettings() {
  const seg = (name, opts) => `<div class="seg" data-k="${name}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(S[name]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const sh = openSheet(`<h2>الإعدادات</h2>
    <div class="set"><span>حجم الخط</span>${seg('size', [[32, 'صغير'], [40, 'متوسط'], [52, 'كبير']])}</div>
    <div class="set"><span>المظهر</span>${seg('theme', [['auto', 'تلقائي'], ['light', 'فاتح'], ['paper', 'ورقي'], ['dark', 'داكن']])}</div>
    <div class="set"><span>تلوين الشدّات الأربع عشرة</span>${seg('shadda', [[true, 'نعم'], [false, 'لا']])}</div>
    <div class="set"><span>العمل دون إنترنت</span><button class="btn ghost" id="dl" style="min-height:40px;padding:8px 14px">نزّل الصوت والمعنى</button></div>
    <div class="set"><span>البدء من جديد</span><button class="btn ghost" id="reset" style="min-height:40px;padding:8px 14px">صفّر التقدّم</button></div>
    <h3 style="margin:18px 0 4px">تطبيقات رتّلها الأخرى</h3>
    <div class="family">${FAMILY.map(f => `<a href="${f.url}" target="_blank" rel="noopener"><div><b>${f.name}</b><div class="muted" style="font-size:14px">${f.d}</div></div></a>`).join('')}</div>
    <p class="ref" style="margin-top:14px">المرجع في النطق: المنير في أحكام التجويد. القارئ: ${esc(DATA.reciter.name)}. التفسير: التفسير الميسّر. الإصدار ${APP_VERSION}</p>`);
  sh.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = g.dataset.k; let v = b.dataset.v; v = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    S[k] = v; applySettings(); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  }));
  $('dl').onclick = async () => {
    const btn = $('dl'); btn.disabled = true;
    const ok = await A.preload(reciter(), DATA.ayat.map(a => key(a.n)), (i, t) => btn.textContent = `${arNum(i)} من ${arNum(t)}`);
    let tf = 0; for (let n = 1; n <= 7; n++) { try { await tafsir(n); tf++; } catch (e) {} }
    btn.textContent = ok === 7 && tf === 7 ? '✓ جاهز دون إنترنت' : 'تعذّر بعضها، حاول لاحقاً'; btn.disabled = false;
  };
  $('reset').onclick = () => { if (confirm('هل تريد مسح تقدّمك والبدء من الآية الأولى؟')) { done = new Set(); store.set('progress', []); closeSheet(); render(); } };
}

/* ---------- التشغيل ---------- */
applySettings();
fetch('data/fatiha.json').then(r => r.json()).then(d => { DATA = d; render(); })
  .catch(() => { view.innerHTML = '<p class="muted" style="text-align:center">تعذّر فتح بيانات السورة. أعد فتح التطبيق.</p>'; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
