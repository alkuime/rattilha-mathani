// المثاني 3.3 — تعلّم الفاتحة في سبعة مستويات: الكلمات ثم الآية، والمقاطع عند الصعوبة
'use strict';
{
const VERSION = '3.3.0';
const KEY = 'mt3_state';
const $ = s => document.querySelector(s);
const app = $('#app');
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع'];
let D = null; // data/fatiha.json

// ===== الحفظ =====
const S = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  s.lv = s.lv || {}; s.seen = s.seen || {}; s.heard = s.heard || {};
  s.set = Object.assign({ font: 1, tafsir: false, theme: 'light', rec: false, meaning: false, auto: true }, s.set || {});
  return s;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const lvState = n => (S.lv[n] = S.lv[n] || {});
const lvDone = n => !!lvState(n).ayah;
const unlocked = () => true; // لا أقفال: كل المستويات مفتوحة
const current = () => { for (let n = 1; n <= 7; n++) if (!lvDone(n)) return n; return 7; };
const nextStation = n => { const l = lvState(n); return !l.words ? 'words' : !l.ayah ? 'ayah' : null; };
const STN = { syl: 'المقاطع', words: 'الكلمات', ayah: 'الآية' };
function applySettings() {
  document.documentElement.dataset.font = S.set.font;
  document.documentElement.dataset.theme = S.set.theme;
}

// ===== أدوات العرض =====
const syl = id => D.syllables[+id.slice(1) - 1];
function top(title, sub, back) {
  return `<header class="top">${back !== false ? `<button class="back" data-go="${back || '#'}" aria-label="رجوع">→</button>` : ''}
  <h1>${title}${sub ? `<small>${sub}</small>` : ''}</h1>
  <button class="help" data-act="help" aria-label="مساعدة">؟</button></header>`;
}
function dock(...btns) { return `<div class="dock"><div class="in">${btns.join('')}</div></div>`; }
const btn = (label, attrs, cls = '') => `<button class="btn ${cls}" ${attrs}>${label}</button>`;
let toastT;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
// مقاطع كلمة واحدة كأزرار
function chipsOf(L, wi, hl) {
  return `<div class="chips">${L.words[wi].syl.map(k => { const x = L.seq[k];
    return `<button class="chip ${x.w.length > 1 ? 'join' : ''} ${hl === x.s ? 'hl' : ''}" data-syl="${x.s}" data-a="${L.n}" data-w="${x.w[0]}">${esc(syl(x.s).t)}</button>`; }).join('')}</div>`;
}
function ayahHTML(L, opt = {}) {
  return `<div class="ayah q">${L.words.map((w, i) => opt.only && !opt.only.includes(i) ? '' : `<span class="wd ${opt.hide && opt.hide.has(i) ? 'hid' : ''}" data-wi="${i}" data-a="${L.n}">${esc(w.t)}</span>`).join(' ')} ${!opt.only || opt.only.includes(L.words.length - 1) ? `<span class="end">﴿${AR(L.n)}﴾</span>` : ''}</div>`;
}
const HELP = {
  home: 'اضغط «تابع» لتكمل من حيث توقفت. وفي «المزيد» تجد المستويات والمسارات والإعدادات.',
  level: 'في كل مستوى تتعلّم كلمات الآية كلمة كلمة، ثم تقرأ الآية كاملة.',
  word: 'اسمع الكلمة وردّدها بصوتك. إن صعبت عليك فاضغط «صعبة عليّ» لتتعلّمها مقطعاً مقطعاً.',
  syl: 'اسمع المقطع وردّده بصوتك، ثم اضغط «المقطع التالي».',
  ayah: 'اسمع الآية، ثم اقرأها بصوتك، ثم اضغط «قرأتها».',
  default: 'اضغط الزر الكبير في أسفل الشاشة للمتابعة، وزر السهم للرجوع.',
};
// تعليمات بصوت المعلم: تُسجَّل في أداة التسجيل بالمفاتيح i_home ... i_default
const INS = [['home', 'الشاشة الرئيسية'], ['level', 'شاشة المستوى'], ['word', 'شاشة الكلمة'], ['syl', 'شاشة المقاطع'], ['ayah', 'شاشة الآية'], ['default', 'عامة']];
let autoPlay = null; // ما يُشغَّل تلقائياً بعد عرض الشاشة
let helpKey = 'default';

// ===== الشاشات =====
const V = {};

V.welcome = () => {
  helpKey = 'home';
  return `<main><div class="cele"><img src="assets/icons/icon-192.png" alt="" width="120" height="120" style="border-radius:28px">
  <h2 style="font-size:1.5em">أهلاً بك في المثاني</h2>
  <p class="lead">تتعلّم هنا قراءة سورة الفاتحة قراءة صحيحة، آيةً آية.</p></div>
  <div class="card"><p style="margin:0">لكل آية مستوى، وفي كل مستوى خطوتان:</p>
  <ol style="margin:8px 0 0; padding-inline-start:1.4em"><li>تتعلّم <b>كلمات</b> الآية كلمة كلمة.</li><li>تقرأ <b>الآية</b> كاملة.</li></ol>
  <p style="margin:8px 0 0" class="muted">إن صعبت عليك كلمة، تتعلّمها مقطعاً مقطعاً.</p></div>
  <p class="center muted">زر «؟» في أعلى كل شاشة يشرح لك ما تفعل.</p></main>
  ${dock(btn('ابدأ', 'data-act="welcomed"', 'main'))}`;
};

V.home = () => {
  if (!S.welcomed) return V.welcome();
  helpKey = 'home';
  const c = current(), allDone = lvDone(7), ns = nextStation(c), L = D.levels[c - 1];
  return `${top('المَثاني', 'تعلّم الفاتحة وأتقنها', false)}<main>
  <p class="lead center" style="margin-top:8px">${allDone ? 'أتممت الفاتحة كلها. بارك الله فيك.' : `أنت في المستوى ${ORD[c - 1]}: ${STN[ns]}`}</p>
  <div class="card">${ayahHTML(L)}</div>
  ${btn(allDone ? '<span class="ic">★</span> راجع الفاتحة' : '<span class="ic">▶</span> تابع', `data-go="#${allDone ? 'ayat' : 'st/' + c + '/' + ns}"`, 'main')}
  <div style="height:14px"></div>
  <div class="row">${btn('المزيد', 'data-go="#more"')}</div>
  <p class="foot">المثاني ${AR(VERSION)} • المرجع في النطق: «المنير في أحكام التجويد»</p></main>`;
};
V.more = () => {
  helpKey = 'default';
  const c = current(), allDone = lvDone(7);
  return `${top('المزيد', 'المستويات والمسارات والإعدادات', '#')}<main>
  <h2>المستويات السبعة</h2>
  <ol class="ladder">${D.levels.map(L => { const n = L.n, d = lvDone(n), now = n === c && !allDone;
    const st = lvState(n), k = (st.words ? 1 : 0) + (st.ayah ? 1 : 0);
    return `<li><button class="lv ${d ? 'done' : ''} ${now ? 'now' : ''} " data-go="#lv/${n}">
      <span class="num">${d ? '✓' : AR(n)}</span><span><span class="t">${esc(L.text)}</span><span class="s">${d ? 'أتممته' : k ? 'بدأته' : 'لم تبدأه'}</span></span>
      <span class="st" aria-hidden="true">‹</span></button></li>`; }).join('')}</ol>
  <h2>المسارات</h2>
  <div class="row">${btn('المقاطع', 'data-go="#syls"', 'soft')}${btn('الكلمات', 'data-go="#words"', 'soft')}${btn('الآيات', 'data-go="#ayat"', 'soft')}</div>
  <h2>الإعدادات</h2>
  <div class="row">${btn('⚙ الإعدادات', 'data-go="#settings"')}</div></main>`;
};

V.lv = n => {
  n = +n; helpKey = 'level';
  const L = D.levels[n - 1], st = lvState(n), ns = nextStation(n);
  const items = [['words', 'الكلمات', `${AR(L.words.length)} كلمات، كلمة كلمة`], ['ayah', 'الآية', 'اسمعها واقرأها']];
  return `${top(`المستوى ${ORD[n - 1]}`, `الآية ${AR(n)} من ٧`, '#more')}<main>
  <div class="card">${ayahHTML(L)}</div>
  <div class="stations">${items.map(([k, t, sub], i) => `<button class="stn ${st[k] ? 'done' : ''} ${k === ns ? 'now' : ''}" data-go="#st/${n}/${k}">
    <span class="n">${st[k] ? '✓' : AR(i + 1)}</span><span><b>${t}</b><span>${sub}</span></span><span aria-hidden="true">‹</span></button>`).join('')}</div>
  <p class="muted center" style="font-size:.9em">إن صعبت عليك كلمة، اضغط «صعبة عليّ» لتتعلّمها مقطعاً مقطعاً.</p></main>
  ${dock(ns ? btn(`ابدأ: ${STN[ns]}`, `data-go="#st/${n}/${ns}"`, 'main') : btn(n < 7 ? 'المستوى التالي' : 'إلى البداية', `data-go="${n < 7 ? '#lv/' + (n + 1) : '#'}"`, 'main'))}`;
};
function uniq(L) { return [...new Set(L.seq.map(x => x.s))]; }

// --- محطة المقاطع ---
function sylList(L) { return L.new.length ? L.new : uniq(L); }
function sylCard(id, ctx) {
  const s = syl(id); S.seen[id] = 1; save();
  const where = s.at.map(p => { const L = D.levels[p.a - 1];
    return `<div class="w"><span class="q">${p.w.map(i => esc(L.words[i].t)).join(' ')}</span><span class="a">الآية ${AR(p.a)}</span></div>`; });
  const seenWords = [...new Set(where)];
  return `<div class="card center"><div class="big">${esc(s.t)}</div>
    ${s.madd ? `<p class="muted" style="margin:0">${s.madd === 6 ? 'مدّ ٦ حركات' : s.madd === 2 ? 'مدّ حركتين' : 'وقف: مدّ ٢ أو ٤ أو ٦'}</p>` : ''}
    <div class="row">${btn('<span class="ic">🔊</span> اسمع المقطع', `data-act="psyl" data-id="${id}"`, 'soft')}</div></div>
  <div class="tip"><b>انتبه:</b> ${esc(s.note)}</div>
  <h2>أين يأتي في الفاتحة</h2><div class="where">${seenWords.join('')}</div>
  ${s.at.some(p => p.w.length > 1) ? '<p class="muted" style="font-size:.85em">هذا المقطع يصل كلمتين ببعضهما عند القراءة الموصولة.</p>' : ''}`;
}

V.st = (n, kind, i, extra) => {
  n = +n; const L = D.levels[n - 1];
  if (kind === 'help') return stHelp(L, +(i || 0), +(extra || 0));
  if (kind === 'ayah') return stAyah(L);
  return stWords(L, kind === 'words' ? +(i || 0) : 0);
};
// «صعبة عليّ»: مقاطع الكلمة واحداً واحداً ثم الرجوع إليها
function stHelp(L, wi, k) {
  helpKey = 'syl';
  const list = [...new Set(L.words[wi].syl.map(x => L.seq[x].s))], back = `#st/${L.n}/words/${wi}`;
  if (k >= list.length) { location.replace(back); return ''; }
  autoPlay = () => Audio3.playSyl(list[k]);
  return `${top(`مقاطع «${esc(L.words[wi].t)}»`, `المقطع ${AR(k + 1)} من ${AR(list.length)}`, back)}<main>
  <div class="bar"><i style="width:${(k + 1) / list.length * 100}%"></i></div>
  <div class="card center"><div class="q" style="font-size:calc(var(--q)*1.1)">${esc(L.words[wi].t)}</div>${chipsOf(L, wi, list[k])}</div>
  ${sylCard(list[k])}</main>
  ${dock(k > 0 ? btn('السابق', `data-go="#st/${L.n}/help/${wi}/${k - 1}"`) : '', btn(k + 1 < list.length ? 'المقطع التالي' : 'رجوع إلى الكلمة', `data-go="${k + 1 < list.length ? `#st/${L.n}/help/${wi}/${k + 1}` : back}"`, 'main'))}`;
}
function stSyl(L, i) {
  helpKey = 'syl';
  const list = sylList(L);
  if (i >= list.length) {
    lvState(L.n).syl = true; save();
    return `${top('أحسنت', '', `#lv/${L.n}`)}<main><div class="cele"><div class="badge">✓</div><h2>أتممت مقاطع المستوى ${ORD[L.n - 1]}</h2>
    <p class="lead">الخطوة التالية: الكلمات.</p></div></main>${dock(btn('إلى الكلمات', `data-go="#st/${L.n}/words/0"`, 'main'))}`;
  }
  const part = L.parts ? (L.words.findIndex((_, wi) => syl(list[i]).at.find(p => p.a === L.n && p.w.includes(wi))) >= L.parts[1][0] ? 2 : 1) : 0;
  return `${top(`المقاطع • المستوى ${ORD[L.n - 1]}`, part ? `الجزء ${part === 1 ? 'الأول' : 'الثاني'} من الآية` : '', `#lv/${L.n}`)}<main>
  <p class="step">المقطع ${AR(i + 1)} من ${AR(list.length)}</p><div class="bar"><i style="width:${(i + 1) / list.length * 100}%"></i></div>
  ${sylCard(list[i])}</main>
  ${dock(i > 0 ? btn('السابق', `data-go="#st/${L.n}/syl/${i - 1}"`) : '', btn(i + 1 < list.length ? 'التالي' : 'أنهيت المقاطع', `data-go="#st/${L.n}/syl/${i + 1}"`, 'main'))}`;
}
// اختبار قصير: مكان مقطع في كلمة، واختيار المقطع الصحيح من ثلاثة
let quiz = null;
function stQuiz(L, q) {
  helpKey = 'quiz';
  const list = sylList(L), total = Math.min(3, list.length);
  if (!quiz || quiz.n !== L.n || q === 0 && quiz.q !== 0) quiz = { n: L.n, q: 0, items: shuffle(list.slice()).slice(0, total), right: 0 };
  quiz.q = q;
  if (q >= total) {
    lvState(L.n).syl = true; save();
    return `${top('أحسنت', '', `#lv/${L.n}`)}<main><div class="cele"><div class="badge">✓</div><h2>أتممت مقاطع المستوى ${ORD[L.n - 1]}</h2>
    <p class="lead">الخطوة التالية: الكلمات.</p></div></main>${dock(btn('إلى الكلمات', `data-go="#st/${L.n}/words/0"`, 'main'))}`;
  }
  const target = quiz.items[q], p = syl(target).at.find(x => x.a === L.n) || syl(target).at[0];
  const AL = D.levels[p.a - 1], wi = p.w[0];
  const pool = shuffle(D.syllables.filter(s => s.id !== target && s.level <= L.n).map(s => s.id)).slice(0, 2);
  const opts = shuffle([target, ...pool]);
  return `${top('اختبر نفسك', `السؤال ${AR(q + 1)} من ${AR(total)}`, `#lv/${L.n}`)}<main>
  <p class="lead center">أيّ مقطع مكان المربع الأزرق؟</p>
  <div class="card center"><div class="q" style="font-size:calc(var(--q)*1.1)">${p.w.map(i => esc(AL.words[i].t)).join(' ')}</div>
  <div class="chips">${p.w.flatMap(w => AL.words[w].syl).filter((v, k, a) => a.indexOf(v) === k).map(k => { const x = AL.seq[k];
    return `<span class="chip ${k === p.i ? 'q' : ''}">${k === p.i ? '؟' : esc(syl(x.s).t)}</span>`; }).join('')}</div></div>
  <div class="row">${opts.map(o => btn(`<span class="q" style="font-size:calc(var(--q)*.85)">${esc(syl(o).t)}</span>`, `data-act="ans" data-id="${o}" data-ok="${o === target}"`)).join('')}</div></main>`;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// --- محطة الكلمات ---
const myRec = new Map();
function wordCard(L, wi) {
  const w = L.words[wi], key = L.n + ':' + wi;
  return `<div class="card center"><div class="big">${esc(w.t)}</div>
    <p class="muted" style="margin:0">اضغط أي مقطع لتسمعه</p>${chipsOf(L, wi)}
    <div class="row">${btn('<span class="ic">🔊</span> اسمع الكلمة', `data-act="pword" data-a="${L.n}" data-w="${wi}"`, 'soft')}
    ${btn('🔁 اسمع وردّد ٣ مرات', `data-act="rep" data-a="${L.n}" data-w="${wi}"`)}</div>
    <div class="row">${btn('صعبة عليّ؟ تعلّمها مقطعاً مقطعاً', `data-go="#st/${L.n}/help/${wi}/0"`)}</div></div>
  ${w.tip ? `<div class="tip"><b>انتبه:</b> ${esc(w.tip)}</div>` : ''}
  ${S.set.meaning ? `<button class="toggle" data-act="reveal" data-t="m${key}" aria-pressed="false"><span>المعنى</span><span class="muted">اضغط لإظهاره</span></button>
  <div class="reveal card" id="m${key}">${esc(w.meaning)}</div>` : ''}
  ${S.set.rec ? `<h2>سجّل صوتك</h2>
  <div class="row">${btn(myRec.has(key) ? '🎙 سجّل من جديد' : '🎙 سجّل صوتك', `data-act="rec" data-k="${key}"`)}
  ${myRec.has(key) ? btn('▶ اسمع تسجيلك ثم القارئ', `data-act="cmp" data-k="${key}" data-a="${L.n}" data-w="${wi}"`) : ''}</div>` : ''}`;
}
function stWords(L, i) {
  helpKey = 'word';
  if (i >= L.words.length) { lvState(L.n).words = true; save(); location.replace(`#st/${L.n}/ayah`); return ''; }
  autoPlay = () => playWordUI(L.n, i);
  return `${top(`الكلمات • المستوى ${ORD[L.n - 1]}`, '', `#lv/${L.n}`)}<main>
  <p class="step">الكلمة ${AR(i + 1)} من ${AR(L.words.length)}</p><div class="bar"><i style="width:${(i + 1) / L.words.length * 100}%"></i></div>
  ${wordCard(L, i)}</main>
  ${dock(i > 0 ? btn('السابق', `data-go="#st/${L.n}/words/${i - 1}"`) : '', btn(i + 1 < L.words.length ? 'الكلمة التالية' : 'إلى الآية', `data-go="#st/${L.n}/words/${i + 1}"`, 'main'))}`;
}
// تمرين: رتّب المقاطع لتكوّن الكلمة
let order = null;
function stOrder(L, q) {
  helpKey = 'order';
  const cand = L.words.map((w, i) => i).filter(i => L.words[i].syl.filter(k => L.seq[k].w[0] === i).length >= 2);
  const total = Math.min(2, cand.length);
  if (q >= total) {
    lvState(L.n).words = true; save();
    return `${top('أحسنت', '', `#lv/${L.n}`)}<main><div class="cele"><div class="badge">✓</div><h2>أتممت كلمات المستوى ${ORD[L.n - 1]}</h2>
    <p class="lead">الخطوة الأخيرة: الآية كاملة.</p></div></main>${dock(btn('إلى الآية', `data-go="#st/${L.n}/ayah"`, 'main'))}`;
  }
  if (!order || order.n !== L.n || order.q !== q) {
    const wi = shuffle(cand.slice())[0], parts = L.words[wi].syl.filter(k => L.seq[k].w[0] === wi).map(k => L.seq[k].s);
    order = { n: L.n, q, wi, parts, picked: [], opts: shuffle(parts.map((s, k) => ({ s, k }))) };
  }
  const w = L.words[order.wi];
  return `${top('رتّب المقاطع', `التمرين ${AR(q + 1)} من ${AR(total)}`, `#lv/${L.n}`)}<main>
  <p class="lead center">اضغط المقاطع بالترتيب لتكوّن الكلمة</p>
  <div class="card center"><div class="big" style="font-size:calc(var(--q)*1.3)">${esc(w.t)}</div>
  <div class="chips">${order.parts.map((s, k) => `<span class="chip ${k < order.picked.length ? 'picked' : 'q'}">${k < order.picked.length ? esc(syl(s).t) : '؟'}</span>`).join('')}</div></div>
  <div class="chips">${order.opts.map((o, k) => `<button class="chip" data-act="pick" data-k="${k}" ${order.picked.includes(k) ? 'disabled style="opacity:.3"' : ''}>${esc(syl(o.s).t)}</button>`).join('')}</div>
  </main>${order.picked.length === order.parts.length ? dock(btn('التالي', `data-act="ordnext"`, 'main')) : ''}`;
}

// --- محطة الآية ---
let ay = null;
function stAyah(L) {
  helpKey = 'ayah';
  if (lvState(L.n).ayah && location.hash.endsWith('/done')) return '';
  return `${top(`الآية • المستوى ${ORD[L.n - 1]}`, '', `#lv/${L.n}`)}<main>
  <div class="card">${ayahHTML(L)}</div>
  <div class="row">${btn('<span class="ic">🔊</span> اسمع الآية', `data-act="payah" data-a="${L.n}"`, 'soft')}${btn('🐢 اسمعها ببطء', `data-act="payah" data-a="${L.n}" data-slow="1"`)}</div>
  <p class="muted center" style="font-size:.85em">اضغط أي كلمة في الآية لتسمعها وحدها.</p>
  ${S.set.rec ? `<div class="row">${btn(myRec.has('a' + L.n) ? '🎙 سجّل من جديد' : '🎙 سجّل قراءتك', `data-act="rec" data-k="a${L.n}"`)}
  ${myRec.has('a' + L.n) ? btn('▶ اسمع قراءتك ثم القارئ', `data-act="cmpa" data-k="a${L.n}" data-a="${L.n}"`) : ''}</div>` : ''}
  ${tafsirBlock(L)}</main>
  ${dock(btn('قرأتها ✓', `data-act="lvdone" data-n="${L.n}"`, 'ok'))}`;
}
V.done = n => { n = +n; const L = D.levels[n - 1];
  return `${top('بارك الله فيك', '', '#')}<main><div class="cele"><div class="badge">★</div>
  <h2>أتممت المستوى ${ORD[n - 1]}</h2><div class="card">${ayahHTML(L)}</div>
  <p class="lead">${n < 7 ? `ننتقل إلى الآية ${AR(n + 1)}.` : 'أتممت سورة الفاتحة كلها.'}</p></div></main>
  ${dock(btn(n < 7 ? 'المستوى التالي' : 'إلى البداية', `data-go="${n < 7 ? '#lv/' + (n + 1) : '#'}"`, 'main'))}`; };
function tafsirBlock(L) {
  if (!S.set.tafsir) return '';
  return `<button class="toggle" data-act="reveal" data-t="taf${L.n}" aria-pressed="false"><span>التفسير الميسّر</span><span class="muted">اضغط لإظهاره</span></button>
  <div class="reveal card" id="taf${L.n}">${esc(L.tafsir)}<p class="muted" style="font-size:.8em;margin:.6em 0 0">التفسير الميسّر، مجمع الملك فهد لطباعة المصحف الشريف</p></div>`;
}

// ===== المسارات =====
V.syls = () => {
  helpKey = 'default';
  return `${top('مسار المقاطع', `${AR(D.syllables.length)} مقطعاً في الفاتحة`, '#more')}<main>
  <p class="lead">كل مقطع يظهر في أول آية يأتي فيها. اضغط أي مقطع لتتعلّمه.</p>
  ${D.levels.map(L => L.new.length ? `<h2>الآية ${AR(L.n)}</h2><div class="grid">${L.new.map(id => `<button class="tile ${S.seen[id] ? 'seen' : ''}" data-go="#syl/${id}">${esc(syl(id).t)}</button>`).join('')}</div>`
    : `<h2>الآية ${AR(L.n)}</h2><p class="muted">مقاطعها كلها من الآية الأولى.</p>`).join('')}</main>`;
};
V.syl = id => `${top('المقطع', '', '#syls')}<main>${sylCard(id)}</main>${dock(btn('رجوع إلى المقاطع', 'data-go="#syls"', 'main'))}`;
V.words = () => `${top('مسار الكلمات', `${AR(29)} كلمة`, '#more')}<main>
  ${D.levels.map(L => `<h2>الآية ${AR(L.n)}</h2><div class="wlist">${L.words.map((w, i) => btn(`<span class="q">${esc(w.t)}</span>${S.set.meaning ? `<span class="muted" style="font-size:.8em">${esc(w.meaning)}</span>` : ''}`, `data-go="#word/${L.n}/${i}"`)).join('')}</div>`).join('')}</main>`;
V.word = (n, w) => { helpKey = 'word'; const L = D.levels[n - 1]; w = +w; autoPlay = () => playWordUI(+n, w);
  const nx = w + 1 < L.words.length ? `#word/${n}/${w + 1}` : n < 7 ? `#word/${+n + 1}/0` : '#words';
  return `${top('الكلمة', `الآية ${AR(n)}`, '#words')}<main>${wordCard(L, w)}</main>${dock(btn('الكلمة التالية', `data-go="${nx}"`, 'main'))}`; };
V.ayat = () => `${top('مسار الآيات', 'الآيات السبع', '#more')}<main>
  <div class="wlist">${D.levels.map(L => btn(`<span class="q">${esc(L.text)}</span><span class="muted">﴿${AR(L.n)}﴾</span>`, `data-go="#ayah/${L.n}"`)).join('')}</div>
  <div class="row">${btn('🔊 اسمع الفاتحة كاملة', 'data-act="pall"', 'soft')}</div></main>`;
V.ayah = n => { helpKey = 'ayah'; const L = D.levels[n - 1];
  return `${top(`الآية ${AR(n)}`, '', '#ayat')}<main><div class="card">${ayahHTML(L)}</div>
  <div class="row">${btn('<span class="ic">🔊</span> اسمع الآية', `data-act="payah" data-a="${n}"`, 'soft')}${btn('🐢 ببطء', `data-act="payah" data-a="${n}" data-slow="1"`)}</div>
  ${S.set.rec ? `<div class="row">${btn(myRec.has('a' + n) ? '🎙 سجّل من جديد' : '🎙 سجّل قراءتك', `data-act="rec" data-k="a${n}"`)}
  ${myRec.has('a' + n) ? btn('▶ اسمع قراءتك ثم القارئ', `data-act="cmpa" data-k="a${n}" data-a="${n}"`) : ''}</div>` : ''}
  ${tafsirBlock(L)}</main>${dock(btn(n < 7 ? 'الآية التالية' : 'رجوع', `data-go="${n < 7 ? '#ayah/' + (+n + 1) : '#ayat'}"`, 'main'))}`; };

// ===== الإعدادات =====
V.settings = () => `${top('الإعدادات', '', '#more')}<main>
  <h2>حجم الخط</h2><div class="seg">${[1, 2, 3].map(f => `<button data-act="font" data-f="${f}" aria-pressed="${S.set.font == f}" style="font-size:${16 + f * 4}px">${['', 'عادي', 'كبير', 'أكبر'][f]}</button>`).join('')}</div>
  <h2>العرض</h2>
  <button class="toggle" data-act="set" data-k="auto" aria-pressed="${S.set.auto}"><span>تشغيل الكلمة تلقائياً<br><small class="muted">تُسمع الكلمة عند فتحها</small></span><span class="sw"></span></button>
  <div style="height:12px"></div>
  <button class="toggle" data-act="set" data-k="meaning" aria-pressed="${S.set.meaning}"><span>إظهار معنى الكلمة</span><span class="sw"></span></button>
  <div style="height:12px"></div>
  <button class="toggle" data-act="set" data-k="rec" aria-pressed="${S.set.rec}"><span>إظهار تسجيل صوت المتعلم<br><small class="muted">زر لتسجيل قراءتك ومقارنتها بالقارئ</small></span><span class="sw"></span></button>
  <div style="height:12px"></div>
  <button class="toggle" data-act="tafsir" aria-pressed="${S.set.tafsir}"><span>إظهار زر التفسير<br><small class="muted">التفسير الميسّر تحت كل آية</small></span><span class="sw"></span></button>
  <div style="height:12px"></div>
  <button class="toggle" data-act="theme" aria-pressed="${S.set.theme === 'dark'}"><span>الوضع الليلي</span><span class="sw"></span></button>
  <h2>التقدّم</h2>
  <div class="row">${btn('ابدأ من جديد', 'data-act="reset"')}</div>
  <h2>للمعلّم</h2>
  <div class="row">${btn('🎙 أداة التسجيل: المقاطع والكلمات والتعليمات', 'data-go="#studio"')}</div>
  <p class="foot">المثاني ${AR(VERSION)} • النطق مراجع على «المنير في أحكام التجويد» • التفسير: التفسير الميسّر • التلاوة: مشاري العفاسي عبر quran.com</p></main>`;

// ===== أداة التسجيل =====
let studioRecs = {}, studioMode = 'syl';
// عناصر التسجيل: المقاطع (sNN) والكلمات (wآية_رقم)
function studioItems() {
  const ws = D.levels.flatMap(L => L.words.map((w, i) => ({ id: `w${L.n}_${i}`, t: w.t, a: L.n, i })));
  return [...D.syllables.map(s => ({ id: s.id, t: s.t })), ...ws, ...INS.map(([k, label]) => ({ id: 'i_' + k, t: HELP[k], label }))];
}
const kindOf = id => id[0] === 'w' ? 'word' : id[0] === 'i' ? 'ins' : 'syl';
const isWord = id => kindOf(id) === 'word';
V.studio = (id) => {
  helpKey = 'default';
  if (id) return studioOne(id);
  const items = studioItems().filter(x => kindOf(x.id) === studioMode);
  const done = items.filter(x => studioRecs[x.id]).length, kind = { word: 'كلمة', syl: 'مقطع', ins: 'جملة' }[studioMode];
  const groups = studioMode === 'ins'
    ? `<h2>التعليمات</h2><p class="muted">جملة قصيرة لكل شاشة، تُسمع أول مرة يفتح فيها المتعلم الشاشة، وعند الضغط على «؟».</p><div class="wlist">${items.map(x =>
        btn(`<span><b>${esc(x.label)}</b><br><span style="font-size:.85em">${esc(x.t)}</span></span><span class="${studioRecs[x.id] ? '' : 'muted'}" style="font-size:.8em">${studioRecs[x.id] ? '✓ مسجّلة' : 'لم تُسجّل'}</span>`, `data-go="#studio/${x.id}"`)).join('')}</div>`
    : studioMode === 'word'
    ? D.levels.map(L => `<h2>الآية ${AR(L.n)}</h2><div class="wlist">${L.words.map((w, i) => { const k = `w${L.n}_${i}`;
        return btn(`<span class="q">${esc(w.t)}</span><span class="${studioRecs[k] ? '' : 'muted'}" style="font-size:.8em">${studioRecs[k] ? '✓ مسجّلة' : 'لم تُسجّل'}</span>`, `data-go="#studio/${k}"`); }).join('')}</div>`).join('')
    : D.levels.map(L => L.new.length ? `<h2>الآية ${AR(L.n)}</h2><div class="grid">${L.new.map(i => `<button class="tile ${studioRecs[i] ? 'rec seen' : ''}" data-go="#studio/${i}">${esc(syl(i).t)}</button>`).join('')}</div>` : '').join('');
  return `${top('أداة التسجيل', 'للمعلّم', '#settings')}<main>
  <p class="lead">سجّل نطقك لكل مقطع ولكل كلمة، وجملة تعليمات لكل شاشة، فيصبح صوتك هو المرجع في التطبيق. التسجيلات تُحفظ على هذا الجهاز حتى تصدّرها.</p>
  <div class="seg" style="grid-template-columns:1fr 1fr 1fr"><button data-act="smode" data-m="syl" aria-pressed="${studioMode === 'syl'}">المقاطع</button><button data-act="smode" data-m="word" aria-pressed="${studioMode === 'word'}">الكلمات</button><button data-act="smode" data-m="ins" aria-pressed="${studioMode === 'ins'}">التعليمات</button></div>
  <p class="step" style="margin-top:14px">سجّلت ${AR(done)} من ${AR(items.length)}</p><div class="bar"><i style="width:${done / items.length * 100}%"></i></div>
  <div class="row">${btn(`ابدأ من أول ${kind} لم يُسجّل`, `data-go="#studio/${(items.find(x => !studioRecs[x.id]) || items[0]).id}"`, 'main')}</div>
  ${groups}
  <h2>التصدير</h2><p class="muted">ملف مضغوط واحد فيه كل تسجيلاتك من المقاطع والكلمات والتعليمات بأسماء ثابتة. أرسله ليُرفع إلى التطبيق.</p>
  <div class="row">${btn('⬇ صدّر التسجيلات', 'data-act="export"' + (Object.keys(studioRecs).length ? '' : ' disabled'))}</div><div id="dl"></div></main>`;
};
function studioOne(id) {
  const kd = kindOf(id), all = studioItems().filter(x => kindOf(x.id) === kd), k = all.findIndex(x => x.id === id);
  if (k < 0) return V.studio();
  const it = all[k], has = !!studioRecs[id], prev = all[k - 1], next = all[k + 1], word = kd === 'word', ins = kd === 'ins';
  let from = '', madd = null;
  if (ins) from = it.label;
  else if (word) from = `الآية ${AR(it.a)}`;
  else { const s = syl(id), p = s.at[0], L = D.levels[p.a - 1]; madd = s.madd;
    from = `من: <span class="q" style="font-size:calc(var(--q)*.7)">${p.w.map(i => esc(L.words[i].t)).join(' ')}</span>`; }
  return `${top(`تسجيل ${ins ? 'التعليمات' : word ? 'الكلمة' : 'المقطع'} ${AR(k + 1)} من ${AR(all.length)}`, has ? 'مسجّل ✓' : 'لم يُسجّل', '#studio')}<main>
  <div class="card center">${ins ? `<p class="lead" style="margin:0 0 8px">${esc(it.t)}</p>` : `<div class="big">${esc(it.t)}</div>`}<p class="muted" style="margin:0">${from}</p>
  ${madd ? `<p class="muted" style="margin:0">${madd === 6 ? 'مدّ ٦ حركات' : madd === 2 ? 'مدّ حركتين' : 'وقف: مدّ ٢ أو ٤ أو ٦'}</p>` : ''}</div>
  <div class="row">${btn(Audio3.recording() ? '<span class="rec-dot"></span> أوقف التسجيل' : '🎙 سجّل', 'data-act="srec" data-id="' + id + '"', Audio3.recording() ? 'ok' : '')}
  ${has ? btn('▶ اسمع', `data-act="psyl" data-id="${id}"`, 'soft') : ''}</div>
  ${studioRecs[id] === 1 ? `<div class="row">${btn('حذف التسجيل', `data-act="sdel" data-id="${id}"`)}</div>` : has ? '<p class="muted center">هذا التسجيل مرفوع في التطبيق. سجّل من جديد لتستبدله.</p>' : ''}
  <p class="muted center" style="font-size:.85em">انطق ${ins ? 'الجملة بهدوء ووضوح' : word ? 'الكلمة وحدها كما تُقرأ موقوفاً عليها' : 'المقطع وحده'} بوضوح بعد الضغط، ثم أوقف. يُقصّ الصمت في أوله وآخره تلقائياً.</p></main>
  ${dock(prev ? btn('السابق', `data-go="#studio/${prev.id}"`) : '', btn(next ? 'التالي' : 'إلى القائمة', `data-go="${next ? '#studio/' + next.id : '#studio'}"`, 'main'))}`;
}

// ===== الأحداث =====
async function onAct(el) {
  const a = el.dataset.act, d = el.dataset;
  try {
    if (a === 'help') { toast(HELP[helpKey] || HELP.default); await Audio3.playSyl('i_' + helpKey); return; }
    if (a === 'rep') {
      const tok = routeTok, label = el.innerHTML;
      for (let k = 0; k < 3; k++) {
        if (tok !== routeTok) return;
        el.innerHTML = `🔁 ردّد بعده: ${AR(k + 1)} من ٣`;
        await playWordUI(+d.a, +d.w);
        if (tok !== routeTok) return;
        await new Promise(r => setTimeout(r, 2500));
      }
      if (tok === routeTok) el.innerHTML = label; return;
    }
    if (a === 'set') { S.set[d.k] = !S.set[d.k]; save(); return render(); }
    if (a === 'welcomed') { S.welcomed = 1; save(); return render(); }
    if (a === 'psyl') { const ok = await Audio3.playSyl(d.id); if (!ok && d.id[0] === 'i') return toast('لم تُسجَّل بعد.'); if (!ok && d.id[0] === 'w') { const [x, y] = d.id.slice(1).split('_'); return Audio3.playWord(+x, +y); } if (!ok) { const p = syl(d.id).at[0]; toast('صوت المقطع بصوت المعلم يُضاف قريباً. تسمع الآن الكلمة من القارئ.'); await Audio3.playWord(p.a, p.w[0]); } return; }
    if (a === 'pword') return playWordUI(+d.a, +d.w);
    if (a === 'payah') return playAyahUI(+d.a, { slow: !!d.slow, from: d.from != null ? +d.from : undefined, to: d.to != null ? +d.to : undefined });
    if (a === 'pall') { for (let n = 1; n <= 7; n++) { if (location.hash !== '#ayat') break; await Audio3.playAyah(n); } return; }
    if (a === 'reveal') { const t = document.getElementById(d.t), o = !t.classList.contains('open'); t.classList.toggle('open', o); el.setAttribute('aria-pressed', o); el.lastElementChild.textContent = o ? 'اضغط لإخفائه' : 'اضغط لإظهاره'; return; }
    if (a === 'ans') {
      if (d.ok === 'true') el.classList.add('ok');
      if (d.ok === 'true') { toast('أحسنت ✓'); setTimeout(() => { location.hash = `#st/${quiz.n}/quiz/${quiz.q + 1}`; }, 700); }
      else { el.disabled = true; toast('ليس هذا. انظر إلى الكلمة وحاول مرة أخرى.'); }
      return;
    }
    if (a === 'pick') {
      const k = +d.k, want = order.parts[order.picked.length];
      if (order.opts[k].s === want) { order.picked.push(k); render(); Audio3.playSyl(want).catch(() => {}); }
      else toast('ليس هذا المقطع الآن. ابدأ من أول الكلمة.');
      return;
    }
    if (a === 'ordnext') { const q = order.q + 1, n = order.n; order = null; location.hash = `#st/${n}/order/${q}`; return; }
    if (a === 'lvdone') { const st = lvState(+d.n); st.words = true; st.ayah = true; save(); location.hash = `#done/${d.n}`; return; }
    if (a === 'test0') { ay.round = 0; return render(); }
    if (a === 'testnext') { ay.round++; window.scrollTo(0, 0); return render(); }
    if (a === 'again') { toast('لا بأس. اسمع الآية ثم حاول مرة أخرى.'); return; }
    if (a === 'rec') {
      if (Audio3.recording()) { myRec.set(d.k, await Audio3.stopRec()); toast('حُفظ تسجيلك. اضغط «اسمع تسجيلك» للمقارنة.'); return render(); }
      await Audio3.startRec(); el.innerHTML = '<span class="rec-dot"></span> أوقف التسجيل'; el.classList.add('ok'); return;
    }
    if (a === 'cmp') { await Audio3.playBlob(myRec.get(d.k)); await playWordUI(+d.a, +d.w); return; }
    if (a === 'cmpa') { await Audio3.playBlob(myRec.get(d.k)); await playAyahUI(+d.a, {}); return; }
    if (a === 'font') { S.set.font = +d.f; save(); applySettings(); return render(); }
    if (a === 'tafsir') { S.set.tafsir = !S.set.tafsir; save(); return render(); }
    if (a === 'theme') { S.set.theme = S.set.theme === 'dark' ? 'light' : 'dark'; save(); applySettings(); return render(); }
    if (a === 'reset') { if (el.dataset.sure) { S.lv = {}; S.seen = {}; S.heard = {}; save(); toast('بدأت من جديد'); location.hash = '#'; } else { el.dataset.sure = 1; el.textContent = 'اضغط مرة ثانية للتأكيد'; } return; }
    if (a === 'srec') {
      if (Audio3.recording()) {
        const raw = await Audio3.stopRec(), wav = await Studio.toWav(raw);
        await Studio.put(d.id, wav); studioRecs[d.id] = 1; Audio3.setLocal(d.id, wav);
        render(); await Audio3.playSyl(d.id); return;
      }
      await Audio3.startRec(); return render();
    }
    if (a === 'smode') { studioMode = d.m; return render(); }
    if (a === 'sdel') { await Studio.del(d.id); delete studioRecs[d.id]; Audio3.setLocal(d.id, null); return render(); }
    if (a === 'export') {
      const { blob, count } = await Studio.exportZip(studioItems());
      const url = URL.createObjectURL(blob), box = $('#dl');
      box.innerHTML = `<a class="btn ok" href="${url}" download="mathani_hamza_recordings.zip">⬇ حمّل الملف (${AR(count)} تسجيلاً)</a>`;
      box.firstElementChild.click(); return;
    }
  } catch (e) {
    console.error(e);
    toast(a === 'rec' || a === 'srec' ? 'تعذّر الوصول إلى الميكروفون. اسمح للتطبيق باستعماله من إعدادات المتصفح.' : 'تعذّر تشغيل الصوت. تأكد من الاتصال بالإنترنت أول مرة.');
  }
}
// الكلمة: تسجيل المعلم إن وُجد، وإلا من القارئ
async function playWordUI(a, w) { if (!(await Audio3.playSyl(`w${a}_${w}`, { wait: true }))) await Audio3.playWord(a, w); }
async function playAyahUI(n, opt) {
  const words = [...document.querySelectorAll(`.ayah .wd[data-a="${n}"]`)];
  await Audio3.playAyah(n, Object.assign({}, opt, { onWord: i => words.forEach(w => w.classList.toggle('on', +w.dataset.wi === i)) }));
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-act],[data-syl],.wd');
  if (!t || t.disabled) return;
  if (t.dataset.go) { if (t.getAttribute('aria-disabled') === 'true') return toast('يُفتح بعد إتمام ما قبله'); location.hash = t.dataset.go; return; }
  if (t.dataset.act) return onAct(t);
  if (t.dataset.syl) { return Audio3.playSyl(t.dataset.syl).then(ok => ok || Audio3.playWord(+t.dataset.a, +t.dataset.w)).catch(() => toast('تعذّر تشغيل الصوت.')); }
  if (t.classList.contains('wd')) { if (t.classList.contains('hid')) { t.classList.remove('hid'); return; } Audio3.playWord(+t.dataset.a, +t.dataset.wi).catch(() => toast('تعذّر تشغيل الصوت.')); }
});

// ===== التوجيه =====
let routeTok = 0;
function render() {
  Audio3.stop(); routeTok++; autoPlay = null;
  const h = location.hash.replace(/^#\/?/, ''), [r, ...args] = h.split('/');
  let html;
  if (!D) return;
  if (!r) html = V.home();
  else if (V[r]) html = V[r](...args);
  else html = V.home();
  if (html) { app.innerHTML = html; afterRender(); }
}
// بعد العرض: تعليمات الشاشة بصوت المعلم أول مرة، ثم التشغيل التلقائي
async function afterRender() {
  const tok = routeTok, auto = S.set.auto ? autoPlay : null, hk = helpKey;
  try {
    if (!S.heard[hk] && await Audio3.hasSyl('i_' + hk)) { S.heard[hk] = 1; save(); await Audio3.playSyl('i_' + hk, { wait: true }); }
    if (tok !== routeTok || !auto) return;
    await new Promise(r => setTimeout(r, 350));
    if (tok === routeTok) await auto();
  } catch (e) {}
}
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });

(async () => {
  applySettings();
  try { D = await (await fetch('data/fatiha.json')).json(); }
  catch (e) { app.innerHTML = '<main><p class="lead">تعذّر تحميل البيانات. أعد فتح التطبيق.</p></main>'; return; }
  try { const a = await Studio.all(); for (const k in a) { studioRecs[k] = 1; Audio3.setLocal(k, a[k].blob); } } catch (e) {}
  try { const ix = await Audio3.loadSylIndex(); for (const k in ix.files || {}) studioRecs[k] = studioRecs[k] || 2; } catch (e) {}
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
    let done = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } }); }
})();
}
