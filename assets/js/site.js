/* ==========================================================================
   site.js — مشترك بين كل الصفحات
   تحميل البيانات (data/site.json) · الوضع الفاتح/الداكن · الترويسة ·
   شاشات كلمة المرور (للموقع كاملًا ولكل قسم) · أدوات مساعدة
   كل المحتوى يُعدَّل من لوحة التحكم (admin/) — لا حاجة لتعديل هذا الملف.
   ========================================================================== */
(function () {
  "use strict";
  // من يدخل من رابط قديم ينتهي بـ index.html يظهر له الرابط الأساسي
  if (/\/index\.html$/.test(location.pathname) && location.protocol !== "file:") history.replaceState(history.state, "", location.origin + location.pathname.replace(/index\.html$/, "") + location.search + location.hash);

  var root = document.documentElement;
  var THEME_KEY = "ta-theme";
  var DEFAULT_THEME_KEY = "ta-default-theme";
  var IMG_ROOT = "assets/images/";
  var DEFAULT_WIDTHS = [800, 1600, 2400];

  function store(kind) { try { return kind === "local" ? localStorage : sessionStorage; } catch (e) { return null; } }
  function get(kind, key) { var s = store(kind); try { return s ? s.getItem(key) : null; } catch (e) { return null; } }
  function set(kind, key, val) { var s = store(kind); try { if (s) s.setItem(key, val); } catch (e) {} }

  /* ── أرقام عربية ───────────────────────────────────────────────────────── */
  function ar(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); }
  function pad(n) { return ar(n < 10 ? "0" + n : n); }
  function photoWord(n) { return n === 1 ? t("photoOne", "صورة واحدة") : n === 2 ? t("photoTwo", "صورتان") : ar(n) + " " + (n >= 3 && n <= 10 ? t("photoFew", "صور") : t("photoMany", "صورة")); }

  /* ── مصادر الصور ───────────────────────────────────────────────────────── */
  function sources(p, prefix) {
    prefix = prefix || "";
    if (p.src) return { src: prefix + p.src, srcset: "", largest: prefix + p.src };
    var widths = p.widths || DEFAULT_WIDTHS;
    var fmt = p.fmt || "webp";
    var base = prefix + IMG_ROOT + p.file + "-";
    var srcset = widths.map(function (w) { return base + w + "." + fmt + " " + w + "w"; }).join(", ");
    var jpgW = widths.indexOf(1600) > -1 ? 1600 : widths[widths.length - 1];
    return { src: base + jpgW + ".jpg", srcset: srcset, largest: base + widths[widths.length - 1] + "." + fmt };
  }

  /* ── الوضع الفاتح / الداكن ─────────────────────────────────────────────── */
  function currentTheme() { return root.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  function paintToggles() {
    var next = currentTheme() === "dark" ? "light" : "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-label", next === "light" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن");
      var l = btn.querySelector(".label");
      if (l) l.textContent = next === "light" ? t("themeLight", "فاتح") : t("themeDark", "داكن");
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", currentTheme() === "dark" ? "#121211" : "#f3efe7");
  }
  function setTheme(theme, remember) {
    if (remember) set("local", THEME_KEY, theme);
    var apply = function () { root.setAttribute("data-theme", theme); paintToggles(); };
    if (!remember) return apply();
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply);
    else { root.classList.add("theme-anim"); apply(); setTimeout(function () { root.classList.remove("theme-anim"); }, 750); }
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-theme-toggle]")) setTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });

  /* ── الترويسة المصغّرة عند التمرير ─────────────────────────────────────── */
  var header = document.querySelector(".site-header");
  if (header) {
    var ticking = false;
    var onScroll = function () { header.classList.toggle("is-compact", scrollY > 24); ticking = false; };
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }

  /* ── تشفير SHA-256 (لمقارنة كلمة المرور بدون تخزينها) ───────────────────── */
  function sha256(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    }
    return Promise.resolve(sha256Fallback(text));
  }
  function sha256Fallback(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var bytes = unescape(encodeURIComponent(ascii)), i, j, result = "", words = [];
    var bitLen = bytes.length * 8, hash = [], k = [], pc = 0, comp = {};
    for (var c = 2; pc < 64; c++) {
      if (!comp[c]) {
        for (i = 0; i < 313; i += c) comp[i] = c;
        hash[pc] = (Math.pow(c, .5) * 4294967296) | 0;
        k[pc++] = (Math.pow(c, 1 / 3) * 4294967296) | 0;
      }
    }
    hash = hash.slice(0, 8);
    bytes += "\x80";
    while (bytes.length % 64 - 56) bytes += "\x00";
    for (i = 0; i < bytes.length; i++) words[i >> 2] |= bytes.charCodeAt(i) << ((3 - i) % 4) * 8;
    words[words.length] = (bitLen / 4294967296) | 0;
    words[words.length] = bitLen;
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), old = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        var t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        var t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { var b = (hash[i] >> (j * 8)) & 255; result += (b < 16 ? "0" : "") + b.toString(16); }
    return result;
  }

  /* ── صور القسم خافتة خلف شاشة القسم المقفل ───────────────────────────────
     مموّهة دائمًا حتى لا تُعرف وجوه الأشخاص.                                 */
  function gateBackdrop(gate, photos) {
    if (!photos || !photos.length) return;
    // أعمدة تنزلق ببطء، كل عمود عكس جاره. محتوى العمود مكرر مرتين لتدور الحركة بلا انقطاع
    var phone = matchMedia("(max-width: 760px)").matches, cols = phone ? 3 : 5;
    var tall = Math.max(innerHeight, screen.height || 0) + 80, cell = (innerWidth / cols) * 1.25;
    var per = Math.max(3, Math.min(8, Math.ceil(tall / cell)));
    var box = document.createElement("div");
    box.className = "gate-photos"; box.setAttribute("aria-hidden", "true");
    for (var c = 0; c < cols; c++) {
      var col = document.createElement("div"), track = document.createElement("div");
      col.className = "gate-col"; track.className = "gate-track";
      track.style.animationDuration = (per * (phone ? 9 : 13) + c * 4) + "s";
      for (var r = 0; r < per * 2; r++) {
        var tile = document.createElement("div"), im = new Image(), s = sources(photos[(c * per + r % per) % photos.length]);
        tile.className = "gate-tile"; im.alt = ""; im.decoding = "async";
        if (s.srcset) { im.sizes = "200px"; im.srcset = s.srcset; }
        im.src = s.src; tile.appendChild(im); track.appendChild(tile);
      }
      col.appendChild(track); box.appendChild(col);
    }
    gate.classList.add("has-photos");
    gate.insertBefore(box, gate.firstChild);
  }

  /* ── الشعار التفاعلي: يميل مع المؤشر، وتتبعه لمعة ذهبية، وحلقة عند الضغط ── */
  function liveLogo(a) {
    var mark = a && a.querySelector(".logo-mark");
    if (!mark || a.classList.contains("logo-live")) return;
    var glint = document.createElement("span");
    glint.className = "logo-mark logo-glint"; glint.setAttribute("aria-hidden", "true");
    a.classList.add("logo-live"); mark.parentNode.appendChild(glint);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var ownTilt = a.classList.contains("seal-tilt");      // شعار الرئيسية يميل مع الصفحة كلها
    function move(e) {
      var r = mark.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      a.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); a.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      if (!ownTilt) { a.style.setProperty("--ry", ((x - .5) * 26).toFixed(1) + "deg"); a.style.setProperty("--rx", ((.5 - y) * 22).toFixed(1) + "deg"); }
      a.classList.add("is-lit");
    }
    function rest() { a.classList.remove("is-lit", "is-down"); a.style.setProperty("--rx", "0deg"); a.style.setProperty("--ry", "0deg"); }
    a.addEventListener("pointermove", move, { passive: true });
    a.addEventListener("pointerdown", function (e) {
      move(e); a.classList.add("is-down");
      a.classList.remove("is-ring"); void a.offsetWidth; a.classList.add("is-ring");
    }, { passive: true });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (n) { a.addEventListener(n, rest, { passive: true }); });
  }
  document.querySelectorAll(".brand, .footer-logo, a.seal-tilt").forEach(liveLogo);

  /* ── شاشة كلمة المرور ────────────────────────────────────────────────────
     تنبيه: هذه حماية "ردع" فقط وليست أمانًا حقيقيًا — ملفات GitHub Pages عامة.
     key: مفتاح الحفظ · hash: بصمة كلمة المرور · title/text: نص الشاشة      */
  function requirePassword(opts) {
    var expected = String(opts.hash || "").toLowerCase().trim();
    var remember = opts.remember === "device" ? "local" : "session";
    var saved = get("session", opts.key) || get("local", opts.key);
    if (!expected || saved === expected) return Promise.resolve();

    return new Promise(function (resolve) {
      root.classList.add("is-locked");
      var gate = document.createElement("section");
      gate.className = "gate";
      gate.setAttribute("aria-labelledby", "gate-title");
      gate.innerHTML =
        (opts.homeLink ? '<a class="gate-home" href="./"></a>' : "") +
        '<button class="theme-toggle" type="button" data-theme-toggle><span class="dot" aria-hidden="true"></span><span class="label"></span></button>' +
        '<a class="gate-logo" href="./" aria-label="ثامر الحربي — الرئيسية"><span class="logo-mark"></span></a>' +
        '<p class="eyebrow"></p><h1 id="gate-title"></h1><p class="gate-text"></p>' +
        '<form class="gate-form" novalidate>' +
        '<label class="sr-only" for="gate-password">كلمة المرور</label>' +
        '<input class="gate-input" id="gate-password" type="password" autocomplete="current-password" required>' +
        '<button class="btn" type="submit"></button>' +
        '<p class="gate-error" role="alert" aria-live="assertive"></p></form>';
      gate.querySelector(".eyebrow").textContent = opts.eyebrow || "محتوى خاص";
      gate.querySelector(".gate-input").placeholder = t("gatePlaceholder", "كلمة المرور");
      gate.querySelector("button[type=submit]").textContent = t("gateButton", "دخول");
      var gh = gate.querySelector(".gate-home"); if (gh) gh.textContent = t("gateHome", "→ الرئيسية");
      gate.querySelector("h1").textContent = opts.title || "ثامر الحربي";
      gate.querySelector(".gate-text").textContent = opts.text || "هذا المحتوى خاص. أدخل كلمة المرور التي وصلتك.";
      gateBackdrop(gate, opts.photos);
      document.body.appendChild(gate);
    liveLogo(gate.querySelector(".gate-logo"));
      paintToggles();

      var form = gate.querySelector("form"), input = gate.querySelector("input"),
          btn = gate.querySelector("button[type=submit]"), err = gate.querySelector(".gate-error");
      setTimeout(function () { input.focus(); }, 350);

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!input.value) { err.textContent = t("gateEmpty", "الرجاء إدخال كلمة المرور."); return; }
        btn.disabled = true;
        sha256(input.value).then(function (h) {
          btn.disabled = false;
          if (h === expected) {
            set(remember, opts.key, h);
            gate.remove();
            if (!document.querySelector(".gate")) root.classList.remove("is-locked");
            scrollTo(0, 0);
            resolve();
          } else {
            err.textContent = t("gateWrong", "كلمة المرور غير صحيحة، حاول مرة أخرى.");
            input.select();
            gate.classList.remove("shake"); void gate.offsetWidth; gate.classList.add("shake");
          }
        });
      });
    });
  }

  /* ── شاشة الصيانة ──────────────────────────────────────────────────────
     تُعرض مكان الصفحة، ولا تمس كلمة المرور: عند إيقاف الصيانة يرجع كل شيء كما كان.
     الوعد لا يكتمل عمدًا حتى لا يُحمَّل محتوى الصفحة خلفها.                  */
  function maintenance(data, opts) {
    root.classList.add("is-locked");
    var gate = document.createElement("section");
    gate.className = "gate gate-maint";
    gate.setAttribute("aria-labelledby", "gate-title");
    gate.innerHTML =
      (opts.homeLink ? '<a class="gate-home" href="./"></a>' : "") +
      '<button class="theme-toggle" type="button" data-theme-toggle><span class="dot" aria-hidden="true"></span><span class="label"></span></button>' +
      '<a class="gate-logo" href="./" aria-label="ثامر الحربي — الرئيسية"><span class="logo-mark"></span></a>' +
      '<h1 id="gate-title"></h1><p class="gate-text"></p><a class="btn"></a>';
    function put(sel, v) { var el = gate.querySelector(sel); if (!el) return; if (v) el.textContent = v; else el.remove(); }
    put(".gate-home", t("gateHome", "→ الرئيسية"));
    var h = gate.querySelector("h1"); h.textContent = kashida(opts.title); h.setAttribute("aria-label", opts.title);
    put(".gate-text", t("maintText", "جالسين نحدّث الأعمال عشان نطلع بأحلى جودة"));
    // زر التواصل: صفحة الحجز، وإن كانت هي نفسها مغلقة فواتساب مباشرة
    var wa = String(data.contact.whatsapp || "").replace(/\D/g, "");
    var closed = data.settings.siteMaintenance || data.settings.contactMaintenance;
    var btn = gate.querySelector(".btn"), label = t("maintButton", "للحجز والتواصل");
    if (!label || (closed && !wa)) btn.remove();
    else { btn.textContent = label; btn.href = closed ? "https://wa.me/" + wa : "contact.html"; }
    gateBackdrop(gate, opts.photos);
    document.body.appendChild(gate);
    liveLogo(gate.querySelector(".gate-logo"));
    paintToggles();
    show();
    return new Promise(function () {});
  }

  /* ── تحميل البيانات ────────────────────────────────────────────────────── */
  var dataPromise = fetch("data/site.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });

  var ready = dataPromise.then(function (data) {
    data.settings = data.settings || {};
    data.texts = data.texts || {};
    data.contact = data.contact || {};
    data.sections = data.sections || [];
    data.photos = (data.photos || []).filter(function (p) { return p && (p.file || p.src) && p.w && p.h; });

    // الوضع الافتراضي لأول زيارة
    var def = data.settings.defaultTheme || "dark";
    set("local", DEFAULT_THEME_KEY, def);
    if (!get("local", THEME_KEY)) {
      var th = def === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : def;
      if (th !== currentTheme()) setTheme(th, false);
    }

    // المظهر: خط الاسم + الشعار
    var st = data.settings;
    root.setAttribute("data-name-font", st.nameFont || "sans");
    if (st.logoRatio) root.style.setProperty("--logo-ratio", st.logoRatio);
    // أحجام العناوين الكبيرة (من الإعدادات، نسبة مئوية)
    [["sizeHome", "--fs-home"], ["sizeChoices", "--fs-choices"], ["sizeHero", "--fs-hero"], ["sizeContact", "--fs-contact"], ["sizeCta", "--fs-cta"]].forEach(function (k) {
      var v = +st[k[0]]; if (v && v !== 100) root.style.setProperty(k[1], v / 100);
    });
    if (st.logoVersion) root.style.setProperty("--logo-url", 'url("' + new URL("assets/logo/logo-600.png?v=" + st.logoVersion, document.baseURI).href + '")');

    // نصوص مشتركة ثم الكشيدة في العناوين
    fillTexts(data);
    KASHIDA = st.kashida === false ? 0 : (+st.kashidaLength || 2);
    document.querySelectorAll("[data-kashida]").forEach(applyKashida);

    // صيانة الموقع كاملًا (اختياري)
    if (data.settings.siteMaintenance) return maintenance(data, { title: data.texts.homeTitle || "ثامر الحربي" });

    // حماية الموقع كاملًا (اختياري)
    if (data.settings.passwordProtection) {
      return requirePassword({
        key: "ta-unlock-site", hash: data.settings.passwordHash, remember: data.settings.rememberUnlock,
        eyebrow: t("siteGateEyebrow", "معرض خاص"), title: data.texts.homeTitle || "ثامر الحربي",
        text: t("siteGateText", "هذا المعرض خاص. أدخل كلمة المرور التي وصلتك.")
      }).then(function () { return data; });
    }
    return data;
  });

  ready.catch(function () {
    root.classList.remove("is-loading");
    var m = document.querySelector("main");
    if (m) m.innerHTML = '<p class="empty-note">تعذّر تحميل المحتوى. حاول تحديث الصفحة.</p>';
  });

  // أي نص في الموقع: القيمة من لوحة التحكم إن وُجدت، والنص الفارغ يُخفي العنصر
  var TEXTS = {};
  function t(key, def) { return Object.prototype.hasOwnProperty.call(TEXTS, key) && TEXTS[key] != null ? String(TEXTS[key]) : def; }
  function fillTexts(data) {
    TEXTS = data.texts || {};
    document.querySelectorAll("[data-text]").forEach(function (el) {
      var k = el.getAttribute("data-text");
      if (!Object.prototype.hasOwnProperty.call(TEXTS, k)) return;
      var v = String(TEXTS[k] == null ? "" : TEXTS[k]);
      if (v.trim() === "") { el.hidden = true; el.setAttribute("aria-hidden", "true"); }
      else if (el.hasAttribute("data-lines")) {                 // كل سطر عنصر مستقل ليتوازن التفافه على الجوال
        el.textContent = ""; el.hidden = false;
        v.split(/\n+/).forEach(function (line) { var s = document.createElement("span"); s.textContent = line; el.appendChild(s); });
      }
      else { el.textContent = v; el.hidden = false; }
    });
    document.querySelectorAll("[data-ph]").forEach(function (el) {
      var k = el.getAttribute("data-ph");
      if (Object.prototype.hasOwnProperty.call(TEXTS, k)) el.placeholder = TEXTS[k] || "";
    });
    paintToggles();
  }

  /* ── الكشيدة (التطويل) في العناوين ────────────────────────────────────
     تُضاف بين حرفين متصلين في آخر موضع مناسب من كل كلمة: ثامـــر الحربـــي.
     النص الأصلي يبقى لقارئات الشاشة ومحركات البحث.                         */
  var KASHIDA = 2;
  var DUAL = "بتثجحخسشصضطظعغفقكلمنهيئ";
  function kashida(text, n) {
    if (n == null) n = KASHIDA;
    if (!n || !text) return text;
    if (String(text).indexOf("ـ") > -1) return text;          // كشيدة مكتوبة يدويًا: نحترم مواضعها
    var t = new Array(n + 1).join("ـ");
    return String(text).split(/(\s+)/).map(function (w) {
      if (/\s/.test(w) || w.indexOf("ـ") > -1) return w;
      for (var i = w.length - 2; i >= 1; i--) {
        var c = w[i], next = w[i + 1];
        if (DUAL.indexOf(c) < 0 || !/[\u0621-\u064A]/.test(next)) continue;
        if (c === "ل" && /[اأإآ]/.test(next)) continue;          // لا نكسر «لا»
        return w.slice(0, i + 1) + t + w.slice(i + 1);
      }
      return w;
    }).join("");
  }
  function applyKashida(el) {
    if (!el || el.getAttribute("data-split-done")) return;
    var orig = el.getAttribute("data-orig") || el.textContent.trim();
    el.setAttribute("data-orig", orig);
    el.setAttribute("aria-label", orig.replace(/ـ/g, ""));
    el.textContent = kashida(orig);
  }

  function show() {
    root.classList.remove("is-loading");
  }

  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = ar(Math.max(2027, new Date().getFullYear())); });
  paintToggles();

  window.Site = {
    ready: ready, loaded: dataPromise, show: show, kashida: kashida, applyKashida: applyKashida, requirePassword: requirePassword, maintenance: maintenance, sha256: sha256,
    sources: sources, ar: ar, pad: pad, photoWord: photoWord, t: t
  };
})();
