// مولَّد من tools/profile.json بالسكربت tools/build.py
window.RATTILHA_APP = {"id": "mathani", "title": "رتّلها • المَثاني", "short": "المَثاني", "slogan": "تعلّم الفاتحة وأتقنها", "color": "#0369A1", "theme": "sky", "prefix": "rf_", "modes": ["train", "tajweed", "hifz"], "home": "train", "hideTabs": false, "lockPage": 1, "journey": true, "homeBtn": {"i": "🌿", "t": "رحلة الفاتحة", "a": "mtJourney()"}, "moreExtra": [{"i": "🌿", "t": "رحلة الفاتحة", "a": "mtJourney()"}], "about": "المَثاني لتعلّم سورة الفاتحة وإتقانها: رحلة الآيات السبع، ونطق كل كلمة بمقاطعها، وأحكام التجويد في الفاتحة ودروسها، والتسميع بإخفاء الكلمات، والتسجيل والمقارنة. معاني الآيات مخفية، وتظهر بطلبك من الإعدادات.", "nav": [{"i": "🎤", "t": "النطق", "mode": "train"}, {"i": "🎨", "t": "التجويد", "mode": "tajweed", "sec": "mushaf"}, {"i": "📚", "t": "الدروس", "mode": "tajweed", "sec": "learn"}, {"i": "🧠", "t": "التسميع", "mode": "hifz", "sec": "mushaf"}], "hideMore": ["openModeChooser", "suOpenIndex", "openKhatma"], "meanings": {"1:1": "أبدأ قراءتي باسم الله مستعيناً به، وهو «الرحمن» ذو الرحمة الواسعة لكل الخلق، «الرحيم» بالمؤمنين.", "1:2": "الثناء الكامل والشكر كله لله وحده، فهو ربّ الخلق جميعاً: خالقهم ومالكهم ومدبّر أمورهم.", "1:3": "رحمته وسعت كل شيء، وهو رحيم بعباده المؤمنين رحمة خاصة.", "1:4": "هو وحده المالك المتصرّف يوم القيامة، يوم الجزاء والحساب.", "1:5": "لا نعبد إلا إياك يا ربّ، ولا نطلب العون في أمورنا كلها إلا منك.", "1:6": "دُلّنا على الطريق المستقيم، طريق الإسلام، ووفّقنا لسلوكه وثبّتنا عليه.", "1:7": "طريق الذين أنعمت عليهم من النبيين والصدّيقين والشهداء والصالحين، لا طريق الذين عرفوا الحق ولم يعملوا به، ولا طريق الذين ضلّوا عنه."}, "data_base": "../Hamza_Quran/", "modeTweaks": {"hifz": {"n": "التسميع", "sections": ["mushaf", "progress"], "home": "mushaf", "tabs": [["mushaf", "🙈 سمّع"], ["progress", "📊 تقدّمي"]]}}};
// عزل التخزين: تطبيقات رتّلها كلها على النطاق نفسه (alkuime.github.io)، فيُسبق كل مفتاح في localStorage بحروف التطبيق
// حتى لا تختلط إعدادات تطبيق وكراساته وتقدّمه بغيره. يجب أن يُحمَّل هذا قبل أي سكربت آخر.
(function () {
  var A = window.RATTILHA_APP, P = A.prefix, S = Storage.prototype;
  var g = S.getItem, st = S.setItem, rm = S.removeItem;
  function mine(o) { try { return o === window.localStorage; } catch (e) { return false; } }
  S.getItem = function (k) { return g.call(this, mine(this) ? P + k : k); };
  S.setItem = function (k, v) { return st.call(this, mine(this) ? P + k : k, v); };
  S.removeItem = function (k) { return rm.call(this, mine(this) ? P + k : k); };
  try {
    // ألوان التطبيق وواجهته في أول تشغيل، ثم يبقى اختيار المستخدم
    if (window.localStorage.getItem('quranSuTheme') === null && A.theme) window.localStorage.setItem('quranSuTheme', A.theme);
    if (window.localStorage.getItem('quranAppModeRemember') === null) window.localStorage.setItem('quranAppModeRemember', '1');
    window.localStorage.setItem('quranAppMode', A.home);
  } catch (e) {}
})();
