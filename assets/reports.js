/* Teacher reports. Teachers (signed in through /account/?teacher) open the Report pop-up with Alt+T (Option+T on a Mac)
   on any page, or with "Report a bug or idea" in the settings gear. (It was a floating gold button until 2026-12-09:
   Zack found it got in the way.) The pop-up records a bug, or an idea for something to add, on that page.
   Saved with each report: the full page address, highlighted text, the part of the page, a small screenshot of what
   was on screen (html2canvas-pro, assets/vendor, loaded only when the pop-up opens; the browser's "share your screen"
   picker is the fallback) and "where": exactly what was showing, from window.mbzReportInfo. Any page script can push a
   function onto window.mbzReportInfo that returns a line (or lines) such as "Game: Bug Hunt, question 3 of 10"
   (game.js, lesson.js, learn.js, codebot.js do). "Pick an area" (2026-12-12): drag a box over the page; the picture
   becomes just that box and "area" records where it is (screen and whole-page pixels, scroll, sizes, element under it). Reports are saved by the sign-in API (backend/api/reports.mjs) and
   listed at /reports/, where they can be ticked off. */
(function () {
  var me = document.currentScript, API = String((me && me.getAttribute("data-api")) || "").replace(/\/+$/, "");
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  var u = load("mbz-user");
  var real = !!(API && u && u.role === "teacher" && load("mbz-session"));
  if (!real && !window.mbzPreview) return;
  var I = {
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 11v9M7 12H3M21 12h-4M7 17l-3 2M17 17l3 2M7.5 9L5 6.5M16.5 9L19 6.5M9 7a3 3 0 0 1 6 0"/>',
    idea: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3M16 7l3 3M14 9l2 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    list: '<path d="M10 6h11M10 12h11M10 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    box: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
    bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'
  };
  function ico(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + I[n] + "</svg>"; }
  window.mbzReportIcon = ico;
  function call(path, body) {
    return fetch(API + path, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + load("mbz-session") }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  // Open preview (not a signed-in teacher): sample answers, nothing is sent or saved
  if (!real) call = function (path) {
    var now = Date.now(), d = 86400000, j = { _status: 200 };
    if (path === "/reports/list") j.reports = [
      { id: "s1", kind: "bug", text: "Sample: the Next button jumps when the slide changes.", page: "/teach/", title: "Teach", section: "Lessons", at: now - d, view: "1366x768" },
      { id: "s2", kind: "idea", text: "Sample: add a timer to Rapid Recall.", page: "/teach/rapid-recall/", title: "Rapid Recall", at: now - 2 * d },
      { id: "s3", kind: "bug", text: "Sample: a typo on the CPU page.", page: "/gcse/1.1.1/", title: "The CPU", quote: "proccessor", at: now - 5 * d, done: 1 }];
    else if (path === "/coins/summary") { j.summary = { students: 120, active30: 64, unspent: 18400, before: 5000,
      earned: { daily: 9000, page: 7200, streak: 2100, "prize:bughunt": 4300, "prize:climb": 2600, code: 1500, gift: 500 },
      spentOn: { hat: 3200, pet: 2900, top: 1400, glasses: 800 },
      recent: [[now - d, "daily", 300], [now - d, "prize:bughunt", 900], [now - 3 * d, "page", 600], [now - 4 * d, "prize:climb", 400]] };
      j.catalog = { prizeTop: 100, prizeLow: 10, prizeDay: 300, page: 10, daily: 5, streak3: 15, codeStar: 5, codeDay: 50 }; }
    else if (path === "/reports/claudelink") j.link = "https://example.com/sample-claude-link";
    else if (path === "/reports/sheetlink") j.link = "https://example.com/sample-sheet.csv";
    else if (path === "/reports/shot") j._status = 404;
    j.preview = true;
    return Promise.resolve(j);
  };
  window.mbzReports = call;
  if (location.pathname.indexOf("/admin/reports/") === 0) return;   // the list page has no Report button

  if (window.top !== window.self) return;   // not inside embedded slides
  function start() {
    var s = window.getSelection(), quote = "", node = null;
    if (document.querySelector(".rp-wrap")) return;
    if (s && !s.isCollapsed && !(s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest(".rp-box"))) {
      quote = s.toString().trim().slice(0, 1500); node = s.anchorNode;
    }
    open(quote, sectionAt(node));
  }
  window.mbzReportOpen = start;
  // Alt+T (Option+T on a Mac): e.code, because Option types a symbol on a Mac. Not Alt+R (NVIDIA overlay) or Alt+Shift (Windows swaps keyboard language)
  document.addEventListener("keydown", function (e) {
    if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyT") { e.preventDefault(); e.stopPropagation(); start(); }
  }, true);
  // a quiet way in for touch screens: an item at the bottom of the settings gear
  var form = document.getElementById("setform");
  if (form) {
    var gi = document.createElement("button");
    gi.type = "button"; gi.className = "rp-gear";
    gi.innerHTML = ico("flag") + "<span>Report a bug or idea <small>Teacher only. Shortcut: Alt+T</small></span>";
    gi.addEventListener("mousedown", function (e) { e.preventDefault(); });   // keep any highlighted text
    gi.addEventListener("click", function () { var b = document.getElementById("setbtn"); if (b && b.getAttribute("aria-expanded") === "true") b.click(); start(); });
    form.appendChild(gi);
  }

  // exactly what was on screen: lines from the page's own scripts (window.mbzReportInfo), plus open pop-ups
  function whereNow() {
    var out = [];
    (window.mbzReportInfo || []).forEach(function (f) {
      try { var v = f(); if (v) out = out.concat(v); } catch (e) {}
    });
    var dlg = document.querySelector("[role=dialog]:not([hidden]):not(.rp-box):not(#setpanel) h2, .present:not([hidden]) h2");
    if (dlg && dlg.offsetParent !== null) out.push("Pop-up open: " + dlg.textContent.trim().slice(0, 120));
    return out.filter(Boolean).map(function (x) { return String(x).replace(/\s+/g, " ").trim(); }).join("\n").slice(0, 1200);
  }

  // ---- screenshot ----------------------------------------------------------------------------------------
  var MAXW = 1000, MAXLEN = 300000;   // picture at most 1000 px wide, about 220 KB
  function squash(canvas) {
    var w = canvas.width, h = canvas.height, k = Math.min(1, MAXW / w), c = document.createElement("canvas");
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0, c.width, c.height);
    var q = 0.62, url = c.toDataURL("image/jpeg", q);
    while (url.length > MAXLEN && q > 0.25) { q -= 0.12; url = c.toDataURL("image/jpeg", q); }
    if (url.length > MAXLEN) { c.width = Math.round(c.width / 2); c.height = Math.round(c.height / 2); c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height); url = c.toDataURL("image/jpeg", 0.5); }
    return url.length <= MAXLEN && url.indexOf("data:image/jpeg") === 0 ? url : "";
  }
  var libP = null;
  function lib() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (!libP) libP = new Promise(function (ok, no) {
      var sc = document.createElement("script");
      sc.src = "/assets/vendor/html2canvas-pro.min.js";
      sc.onload = function () { window.html2canvas ? ok(window.html2canvas) : no(); };
      sc.onerror = function () { libP = null; no(); };
      document.head.appendChild(sc);
    });
    return libP;
  }
  // the part of the page in view, drawn from the page itself (no prompt). The pop-up is left out of the picture.
  function snapPage() {
    return lib().then(function (h2c) {
      var bg = getComputedStyle(document.body).backgroundColor;
      return h2c(document.body, {
        x: window.scrollX, y: window.scrollY, width: window.innerWidth, height: window.innerHeight,
        windowWidth: document.documentElement.clientWidth, windowHeight: window.innerHeight,
        scale: Math.min(1, MAXW / window.innerWidth), useCORS: true, logging: false,
        backgroundColor: bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#ffffff",
        ignoreElements: function (el) { return el.classList && (el.classList.contains("rp-wrap") || el.classList.contains("rp-gear")); }
      });
    }).then(squash);
  }
  // fallback: the browser asks which tab or screen to share, then one frame is kept
  function snapScreen(wrap) {
    var md = navigator.mediaDevices;
    if (!md || !md.getDisplayMedia) return Promise.reject();
    wrap.style.visibility = "hidden";
    return md.getDisplayMedia({ video: { displaySurface: "browser" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" }).then(function (stream) {
      var v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = stream;
      return v.play().then(function () { return new Promise(function (ok) { setTimeout(ok, 350); }); }).then(function () {
        var c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext("2d").drawImage(v, 0, 0);
        stream.getTracks().forEach(function (t) { t.stop(); });
        return squash(c);
      }, function (e) { stream.getTracks().forEach(function (t) { t.stop(); }); throw e; });
    }).then(function (u) { wrap.style.visibility = ""; return u; }, function (e) { wrap.style.visibility = ""; throw e; });
  }

  // ---- pick an area: drag a box over the page; the picture is just that box, and its place is written down ----
  // so Claude can find it later: where it is on screen and on the whole page, the scroll, the screen and page size,
  // and what is under the middle of the box (the element, its nearest id and section heading).
  function describeEl(el) {
    if (!el || el === document.body || el === document.documentElement) return "";
    var bits = [], n = el, steps = 0;
    while (n && n !== document.body && steps < 4) {
      var t = n.tagName.toLowerCase() + (n.id ? "#" + n.id : "") +
        (typeof n.className === "string" && n.className.trim() ? "." + n.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
      bits.unshift(t); if (n.id) break; n = n.parentElement; steps++;
    }
    var txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
    return bits.join(" > ") + (txt ? ' ("' + txt + '")' : "");
  }
  function areaInfo(r) {
    var x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    var sx = Math.round(window.scrollX), sy = Math.round(window.scrollY), de = document.documentElement;
    var mid = document.elementFromPoint(x + w / 2, y + h / 2), sec = sectionAt(mid);
    return ["Picked area on screen: left " + x + ", top " + y + ", " + w + " wide x " + h + " high (CSS pixels)",
      "Picked area on the whole page: left " + (x + sx) + ", top " + (y + sy) + " (page scrolled down " + sy + (sx ? ", right " + sx : "") + ")",
      "Window " + window.innerWidth + "x" + window.innerHeight + ", whole page " + de.scrollWidth + "x" + de.scrollHeight +
        ", zoom " + (Math.round((window.devicePixelRatio || 1) * 100) / 100),
      mid ? "Under the middle: " + describeEl(mid) : "", sec ? "Section: " + sec : ""].filter(Boolean).join("\n").slice(0, 800);
  }
  function pickArea(wrap) {
    return new Promise(function (ok, no) {
      wrap.style.display = "none";
      var ov = document.createElement("div"); ov.className = "rp-pick";
      ov.innerHTML = '<p class="rp-pickhelp">Drag a box around the part you mean. <button type="button" class="stepbtn rp-pickx">Cancel</button></p><div class="rp-sel" hidden></div>';
      document.body.appendChild(ov);
      var sel = ov.querySelector(".rp-sel"), a = null, box = null;
      function end(v) { ov.remove(); document.removeEventListener("keydown", esc, true); wrap.style.display = ""; v ? ok(v) : no(); }
      function esc(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(null); } }
      document.addEventListener("keydown", esc, true);
      ov.querySelector(".rp-pickx").addEventListener("click", function () { end(null); });
      ov.addEventListener("pointerdown", function (e) {
        if (e.target.closest(".rp-pickhelp")) return;
        e.preventDefault(); a = { x: e.clientX, y: e.clientY }; ov.setPointerCapture(e.pointerId);
        box = { x: a.x, y: a.y, w: 0, h: 0 }; sel.hidden = false; draw();
      });
      ov.addEventListener("pointermove", function (e) {
        if (!a) return;
        box = { x: Math.min(a.x, e.clientX), y: Math.min(a.y, e.clientY), w: Math.abs(e.clientX - a.x), h: Math.abs(e.clientY - a.y) }; draw();
      });
      ov.addEventListener("pointerup", function () {
        if (!a) return; a = null;
        if (box.w < 12 || box.h < 12) { sel.hidden = true; return; }   // a tap, not a box: try again
        var r = box; ov.remove(); document.removeEventListener("keydown", esc, true);
        var info = areaInfo(r);
        snapArea(r).then(function (u) { wrap.style.display = ""; ok({ shot: u, area: info }); },
          function () { wrap.style.display = ""; ok({ shot: "", area: info }); });
      });
      function draw() { sel.style.left = box.x + "px"; sel.style.top = box.y + "px"; sel.style.width = box.w + "px"; sel.style.height = box.h + "px"; }
    });
  }
  function snapArea(r) {
    return lib().then(function (h2c) {
      var bg = getComputedStyle(document.body).backgroundColor;
      return h2c(document.body, {
        x: window.scrollX + r.x, y: window.scrollY + r.y, width: r.w, height: r.h,
        windowWidth: document.documentElement.clientWidth, windowHeight: window.innerHeight,
        scale: Math.min(2, MAXW / r.w), useCORS: true, logging: false,
        backgroundColor: bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#ffffff",
        ignoreElements: function (el) { return el.classList && (el.classList.contains("rp-wrap") || el.classList.contains("rp-pick") || el.classList.contains("rp-gear")); }
      });
    }).then(squash);
  }

  // the heading of the part of the page in view (or around the highlighted text)
  function sectionAt(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    var sec = el && el.closest("section[id]");
    if (!sec) {
      var all = document.querySelectorAll("main section[id]"), best = null;
      for (var i = 0; i < all.length; i++) { if (all[i].getBoundingClientRect().top < window.innerHeight * 0.4) best = all[i]; }
      sec = best;
    }
    var h = sec && sec.querySelector("h2,h3");
    return h ? (h.innerText || h.textContent).replace(/\s+/g, " ").trim() : "";
  }

  var last = null;

  function open(quote, section) {
    last = document.activeElement;
    var h1 = document.querySelector("main h1");
    var pageName = (h1 ? h1.textContent : document.title.split(" · ")[0]).trim();
    var kind = "";
    var wrap = document.createElement("div");
    wrap.className = "rp-wrap";
    wrap.innerHTML =
      '<div class="rp-box" role="dialog" aria-modal="true" aria-labelledby="rp-h">' +
      '<div class="rp-top"><span class="tonly">' + ico("key") + 'Teacher only</span>' +
      '<button type="button" class="rp-x" aria-label="Close">' + ico("close") + "</button></div>" +
      '<h2 id="rp-h">Report on this page</h2>' +
      '<p class="rp-page"></p>' +
      '<div class="rp-cols"><div class="rp-left">' +
      '<fieldset class="rp-kinds"><legend>What is it?</legend>' +
      '<button type="button" class="rp-kind" data-kind="bug" aria-pressed="false">' + ico("bug") + "<b>A bug</b><span>Something is wrong or broken</span></button>" +
      '<button type="button" class="rp-kind" data-kind="idea" aria-pressed="false">' + ico("idea") + "<b>An addition</b><span>Something to add or improve</span></button></fieldset>" +
      '<p class="rp-sec" hidden><span>Part of the page:</span> <b></b> <button type="button" class="rp-unsec">Remove</button></p>' +
      '<blockquote class="rp-q" hidden></blockquote>' +
      '<div class="rp-shot"><div class="rp-pic"><span class="rp-wait">Taking a picture of the page...</span></div>' +
      '<div class="rp-shotside"><b>Saved with it</b><p class="rp-where"></p>' +
      '<button type="button" class="rp-area">' + ico("crop") + '<span>Pick an area</span></button>' +
      '<button type="button" class="rp-unsec rp-whole" hidden>Use the whole screen</button>' +
      '<button type="button" class="rp-unsec rp-noshot" hidden>Remove picture</button>' +
      '<button type="button" class="rp-unsec rp-grab" hidden>Take the picture another way</button></div></div>' +
      '</div><div class="rp-right"><label for="rp-text" class="rp-lbl">Describe it</label>' +
      '<textarea id="rp-text" rows="5" placeholder="What did you spot, or what should be added?"></textarea>' +
      '<p class="rp-msg" role="status" aria-live="polite"></p></div></div>' +
      '<div class="rp-row"><a class="rp-all" href="/admin/reports/">' + ico("list") + "<span>See all reports</span></a>" +
      '<button type="button" class="stepbtn rp-cancel">Cancel</button>' +
      '<button type="button" class="stepbtn rp-save">Save report</button></div></div>';
    wrap.querySelector(".rp-page").textContent = pageName;
    if (section && section !== pageName) { var sp = wrap.querySelector(".rp-sec"); sp.hidden = false; sp.querySelector("b").textContent = section; }
    if (quote) { var q = wrap.querySelector(".rp-q"); q.hidden = false; q.textContent = quote; q.title = quote; }
    var where = whereNow(), shot = "", view = window.innerWidth + "x" + window.innerHeight;
    var page = (location.pathname + location.search + location.hash).slice(0, 300);
    wrap.querySelector(".rp-where").textContent = (where ? where + "\n" : "") + "Address: " + page;
    wrap.querySelector(".rp-where").title = wrap.querySelector(".rp-where").textContent;
    document.body.appendChild(wrap);
    // always fits the screen with no scroll bar: if the content is too tall, the pop-up's text shrinks a little
    var fit = function () { if (window.mbzFit) window.mbzFit(wrap.querySelector(".rp-box")); };
    fit(); window.addEventListener("resize", fit);
    var pic = wrap.querySelector(".rp-pic"), noshot = wrap.querySelector(".rp-noshot"), grab = wrap.querySelector(".rp-grab");
    var areaBtn = wrap.querySelector(".rp-area"), whole = wrap.querySelector(".rp-whole"), whereP = wrap.querySelector(".rp-where");
    var area = "", wholeShot = null, baseWhere = whereP.textContent;
    function showWhere() { whereP.textContent = baseWhere + (area ? "\n" + area.split("\n")[0] : ""); whereP.title = baseWhere + (area ? "\n" + area : ""); }
    areaBtn.addEventListener("click", function () {
      if (wholeShot === null) wholeShot = shot;
      pickArea(wrap).then(function (v) {
        area = v.area; gotShot(v.shot); areaBtn.querySelector("span").textContent = "Pick again"; whole.hidden = false; showWhere(); fit();
      }, function () { areaBtn.focus(); });
    });
    whole.addEventListener("click", function () {
      area = ""; whole.hidden = true; areaBtn.querySelector("span").textContent = "Pick an area"; showWhere();
      if (wholeShot !== null) gotShot(wholeShot); else snapPage().then(gotShot, function () { gotShot(""); });
    });
    function gotShot(u) {
      if (!wrap.isConnected) return;
      shot = u || "";
      pic.innerHTML = shot ? '<img alt="Picture of the page as it was">' : '<span class="rp-wait">No picture</span>';
      if (shot) pic.querySelector("img").src = shot;
      noshot.hidden = !shot; grab.hidden = !!shot || !(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    }
    snapPage().then(gotShot, function () { gotShot(""); });
    noshot.addEventListener("click", function () { gotShot(""); area = ""; whole.hidden = true; showWhere(); });
    grab.addEventListener("click", function () { snapScreen(wrap).then(gotShot, function () { gotShot(""); }); });
    var ta = wrap.querySelector("textarea"), msg = wrap.querySelector(".rp-msg"), save = wrap.querySelector(".rp-save");
    var kinds = wrap.querySelectorAll(".rp-kind");
    kinds[0].focus();
    Array.prototype.forEach.call(kinds, function (b) {
      b.addEventListener("click", function () {
        kind = b.getAttribute("data-kind");
        Array.prototype.forEach.call(kinds, function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        msg.textContent = ""; ta.focus();
      });
    });
    wrap.querySelector(".rp-unsec").addEventListener("click", function () { section = ""; wrap.querySelector(".rp-sec").hidden = true; });
    function close() { wrap.remove(); window.removeEventListener("resize", fit); document.removeEventListener("keydown", onKey, true); if (last && last.focus) last.focus(); }
    function onKey(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key === "Tab") {   // keep the keyboard inside the pop-up
        var f = wrap.querySelectorAll("button:not([hidden]),textarea,a[href]"), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    }
    document.addEventListener("keydown", onKey, true);
    wrap.querySelector(".rp-x").addEventListener("click", close);
    wrap.querySelector(".rp-cancel").addEventListener("click", close);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    save.addEventListener("click", function () {
      var text = ta.value.trim();
      if (!kind) { msg.textContent = "Pick A bug or An addition first."; kinds[0].focus(); return; }
      if (!text) { msg.textContent = "Type a few words about it first."; ta.focus(); return; }
      save.disabled = true; msg.textContent = "Saving...";
      call("/reports/add", { kind: kind, text: text, page: page, title: pageName, section: section, quote: quote, where: where, view: view, shot: shot, area: area })
        .then(function (j) {
          if (j._status === 200) {
            wrap.querySelector(".rp-box").innerHTML =
              '<div class="rp-done">' + ico("tick") + (j.preview ? "<h2>Preview only</h2><p>This is a test, so the report was not saved.</p>" : "<h2>Report saved</h2><p>You can see it, and tick it off, on the reports list.</p>") +
              '<div class="rp-row"><a class="rp-all" href="/admin/reports/">' + ico("list") + '<span>See all reports</span></a><button type="button" class="stepbtn rp-ok">Close</button></div></div>';
            fit(); var ok = wrap.querySelector(".rp-ok"); ok.addEventListener("click", close); ok.focus();
          } else {
            save.disabled = false;
            msg.textContent = j._status === 413 ? "The picture was too big to save. Press Remove picture, then save again." : j._status === 401 ? "You've been signed out. Sign in again as a teacher, then try again." :
              j._status === 403 ? "Only teachers can save reports." : "That didn't save. Please try again.";
          }
        }, function () { save.disabled = false; msg.textContent = "That didn't save. Check the internet connection and try again."; });
    });
  }
})();
