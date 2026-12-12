/* Ready-made lessons (/lessons/<slug>/): slides of exam-style questions, built from content/lessons/<slug>.html.
   On the page: each question has answer lines, a "Show it" button (opens the animation) and a "Mark scheme" button.
   Teachers (html.is-teacher) also get Present (full screen, one slide at a time) and Download PowerPoint.
   Present MOVES each slide into the full screen view and back again, so the live animations keep working.
   Keys in Present: left/right or space to move, S show it, M mark scheme, Esc to close. */
(function () {
  // Teach lessons (/teach/lesson/): teach-view.js puts the slides together first, then hands over here.
  if (window.mbzLessonReady) window.mbzLessonReady.then(start); else start();
  function start() {
  var root = document.getElementById("ls");
  if (!root) return;
  var slides = Array.prototype.slice.call(root.querySelectorAll(".ls-s"));
  var PLAY = '<path d="M8 5l11 7-11 7z"/>', TICK = '<path d="M20 6L9 17l-5-5"/>';
  var SCREEN = '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>';
  var CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  var MOON = '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>';
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';

  // Answer lines, question numbers, total marks
  root.querySelectorAll(".ls-lines").forEach(function (l) {
    var n = +(l.getAttribute("data-n") || 2), h = "";
    for (var i = 0; i < n; i++) h += "<span></span>";
    l.innerHTML = h;
    l.setAttribute("aria-hidden", "true");
  });
  var qn = 0;
  slides.forEach(function (s) {
    if (!s.classList.contains("ls-q")) return;
    qn++;
    var tot = 0;
    s.querySelectorAll(".ls-qq .ls-mk").forEach(function (m) { tot += +(m.textContent.replace(/\D/g, "") || 0); });
    s.setAttribute("data-marks", tot);
    s.setAttribute("data-n", qn);
    var head = document.createElement("p");
    head.className = "ls-head";
    head.innerHTML = '<span class="ls-qn">Question ' + qn + '</span><span class="ls-part-name">' + (s.getAttribute("data-part") || "") + '</span><span class="ls-tot">' + tot + (tot === 1 ? " mark" : " marks") + "</span>";
    s.insertBefore(head, s.firstChild);
    // Buttons that only change colour when pressed, so nothing moves
    var bar = document.createElement("div");
    bar.className = "ls-btns";
    if (s.querySelector(".ls-show")) bar.innerHTML += '<button type="button" class="stepbtn ls-bshow" aria-pressed="false">' + mbzIcon(PLAY) + "<span>" + (s.getAttribute("data-show") || "Show it") + "</span></button>";
    bar.innerHTML += '<button type="button" class="stepbtn ls-bms" aria-pressed="false">' + mbzIcon(TICK) + "<span>Mark scheme</span></button>";
    s.insertBefore(bar, s.querySelector(".ls-show") || s.querySelector(".ls-ms"));
    var bs = bar.querySelector(".ls-bshow"), bm = bar.querySelector(".ls-bms");
    if (bs) bs.addEventListener("click", function () { toggle(s, "show"); });
    bm.addEventListener("click", function () { toggle(s, "ms"); });
  });
  function toggle(s, which, force) {
    var box = s.querySelector(which === "show" ? ".ls-show" : ".ls-ms"), btn = s.querySelector(which === "show" ? ".ls-bshow" : ".ls-bms");
    if (!box || !btn) return;
    var open = force === undefined ? box.hidden : force;
    box.hidden = !open;
    btn.setAttribute("aria-pressed", open ? "true" : "false");
    if (which === "show") s.classList.toggle("showing", open);
    if (open && !force) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    // the logic circuits and CPU race size themselves when they first become visible
    if (open) window.dispatchEvent(new Event("resize"));
  }

  if (!document.documentElement.classList.contains("is-teacher")) return;

  // ---- Teachers: Present and Download PowerPoint ----
  var tbar = document.querySelector(".ls-bar");
  var go = document.createElement("button");
  go.type = "button"; go.className = "stepbtn main";
  go.innerHTML = mbzIcon(SCREEN) + "<span>Present</span>";
  go.addEventListener("click", function () { open(0); });
  // Full lessons (data-nopptx) bring their own ready-made PowerPoints: Present goes first, no slide maker
  var full = root.hasAttribute("data-nopptx");
  tbar.insertBefore(go, tbar.firstChild);   // Present is always the first button on the teacher toolbar
  if (window.mbzDlMenu && !full) tbar.appendChild(window.mbzDlMenu("prdl", "Downloads", function (k) { pptx(k); }));

  var box = null, cur = 0, ph = null, last = null, setp = null;
  // Present frame (Zack 2026-12-12, lesson consistency round): the same frame on every slide.
  // Top: where we are (kind + name) on the left, the task timer in the middle, the icon corner (Full screen, Settings,
  // Exit) on the right. Bottom: Back on the left, Next on the right; nothing moves when a button is pressed.
  // Next first reveals a slide's [data-rv] parts one at a time (in reserved space); hold Next to skip to the next slide.
  function build() {
    box = document.createElement("div");
    box.className = "present ls-pres";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Lesson slides, full screen");
    box.innerHTML =
      '<div class="pr-top"><div class="pr-where"><span class="pr-kind" hidden></span><span class="pr-grp"></span></div><div class="pr-mid"></div><div class="pr-end"></div></div>' +
      '<div class="pr-body ls-stage"></div>' +
      '<div class="pr-bar"><button type="button" class="stepbtn pr-prev has-tip tip-up" data-tip="Back (Left arrow)">' + mbzIcon(MBZ_LEFT) + "<span>Back</span></button>" +
      '<div class="pr-midb"><button type="button" class="stepbtn ls-pshow has-tip tip-up" data-tip="Show it (S)" aria-pressed="false">' + mbzIcon(PLAY) + "<span>Show it</span></button>" +
      '<button type="button" class="stepbtn ls-pms has-tip tip-up" data-tip="Mark scheme (M)" aria-pressed="false">' + mbzIcon(TICK) + "<span>Mark scheme</span></button>" +
      '<span class="stepcount pr-count" aria-live="polite"></span></div>' +
      '<button type="button" class="stepbtn main pr-next has-tip tip-up tip-end" data-tip="Next (Right arrow). Hold to skip"><span>Next</span>' + mbzIcon(MBZ_RIGHT) +
      '<svg class="pr-hold" aria-hidden="true"><rect x="1.5" y="1.5" rx="8" pathLength="100"/></svg></button></div>';
    document.body.appendChild(box);
    var corner = window.mbzCorner({ fs: box, settings: settings, exit: close });
    box.querySelector(".pr-end").appendChild(corner);
    box._corner = corner;
    box.querySelector(".pr-prev").addEventListener("click", function () { show(cur - 1, -1); });
    var nx = box.querySelector(".pr-next"), holdT = 0, held = false;
    function holdStart() { held = false; clearTimeout(holdT); nx.classList.add("holding"); holdT = setTimeout(function () { held = true; nx.classList.remove("holding"); show(cur + 1); }, 900); }
    function holdEnd(go) { clearTimeout(holdT); nx.classList.remove("holding"); if (go && !held) next(); held = false; }
    nx.addEventListener("pointerdown", function (ev) { if (ev.button === 0 && !nx.disabled) holdStart(); });
    nx.addEventListener("pointerup", function () { holdEnd(true); });
    nx.addEventListener("pointerleave", function () { if (nx.classList.contains("holding")) holdEnd(false); });
    nx.addEventListener("pointercancel", function () { holdEnd(false); });
    nx.addEventListener("click", function (ev) { if (ev.detail === 0) next(); });   // keyboard Enter only; mouse and touch use the hold above
    box.querySelector(".ls-pshow").addEventListener("click", function () { ptoggle("show"); });
    box.querySelector(".ls-pms").addEventListener("click", function () { ptoggle("ms"); });
    var saved = null; try { saved = localStorage.getItem("mbz-present-theme"); } catch (e) {}
    theme(saved);
    var keyHold = false;
    document.addEventListener("keydown", function (ev) {
      if (!box || box.hidden) return;
      if (ev.target.closest && ev.target.closest("input,textarea,select")) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var k = ev.key, onBtn = ev.target.closest && ev.target.closest("button") && ev.target !== nx;
      if (k === "Escape") { if (setp && !setp.hidden) { settings(); return; } if (!document.fullscreenElement) close(); return; }
      if (k === "ArrowRight" || k === "PageDown" || (k === " " && !onBtn)) { ev.preventDefault(); if (!ev.repeat && !keyHold) { keyHold = true; holdStart(); } }
      else if (k === "ArrowLeft" || k === "PageUp") { ev.preventDefault(); show(cur - 1, -1); }
      else if (k.toLowerCase() === "s" && !box.querySelector(".ls-pshow").disabled) ptoggle("show");
      else if (k.toLowerCase() === "m") ptoggle("ms");
      else if (k.toLowerCase() === "f") corner.toggleFs();
      else if (k === "?") settings();
    });
    document.addEventListener("keyup", function (ev) {
      if (!keyHold) return;
      if (ev.key === "ArrowRight" || ev.key === "PageDown" || ev.key === " ") { ev.preventDefault(); keyHold = false; holdEnd(true); }
    });
  }
  function theme(t) {
    if (t) box.setAttribute("data-theme", t); else box.removeAttribute("data-theme");
    if (setp) setp.querySelectorAll("[data-th]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-th") === dk() ? "true" : "false"); });
  }
  function dk() { var t = box.getAttribute("data-theme"); return (t ? t === "dark" : document.documentElement.getAttribute("data-mode") === "dark") ? "dark" : "light"; }
  // Settings (the gear): display options and the keyboard keys, in a small pop-up under the corner
  var KEYS = [["Right / Space", "Next (hold to skip a slide)"], ["Left", "Back"], ["F", "Full screen"], ["P", "Pause the timer"], ["+ / -", "Add or take off a minute"], ["Q", "Quiet meter"], ["N / A", "Next answer / Show all answers"], ["C", "Check"], ["H", "Hint"], ["B / S / G", "Bronze / Silver / Gold"], ["Esc", "Exit"]];
  function settings() {
    if (!setp) {
      setp = document.createElement("div");
      setp.className = "pr-set"; setp.setAttribute("role", "dialog"); setp.setAttribute("aria-label", "Settings"); setp.hidden = true;
      setp.innerHTML = '<p class="pr-seth">Colours</p><div class="pr-seg"><button type="button" class="stepbtn" data-th="light" aria-pressed="false">' + mbzIcon(SUN) + '<span>Light</span></button><button type="button" class="stepbtn" data-th="dark" aria-pressed="false">' + mbzIcon(MOON) + "<span>Dark</span></button></div>" +
        '<p class="pr-seth">Keys</p><dl class="pr-keys">' + KEYS.map(function (k) { return "<dt><kbd>" + k[0] + "</kbd></dt><dd>" + k[1] + "</dd>"; }).join("") + "</dl>";
      box.appendChild(setp);
      setp.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-th]"); if (!b) return;
        var t = b.getAttribute("data-th");
        try { localStorage.setItem("mbz-present-theme", t); } catch (e) {}
        theme(t);
      });
      box.addEventListener("click", function (ev) { if (!setp.hidden && !setp.contains(ev.target) && !ev.target.closest(".mbz-cset")) settings(); });
    }
    setp.hidden = !setp.hidden;
    var g = box.querySelector(".mbz-cset"); if (g) g.setAttribute("aria-expanded", setp.hidden ? "false" : "true");
    theme(box.getAttribute("data-theme"));
  }
  // Next: reveal the next hidden part of this slide, or go to the next slide
  function rvList(s) { return Array.prototype.slice.call(s.querySelectorAll("[data-rv]")).sort(function (a, b) { return (+a.getAttribute("data-rv")) - (+b.getAttribute("data-rv")); }); }
  function rvLeft(s) { return rvList(s).filter(function (e) { return !e.classList.contains("rv-on"); }); }
  function next() {
    var h = rvLeft(slides[cur]);
    if (h.length) { h[0].classList.add("rv-on"); nextState(); return; }
    show(cur + 1);
  }
  function nextState() { box.querySelector(".pr-next").disabled = cur === slides.length - 1 && !rvLeft(slides[cur]).length; }
  function ptoggle(which) {
    var s = slides[cur], b = box.querySelector(which === "show" ? ".ls-pshow" : ".ls-pms");
    if (b.disabled) return;
    toggle(s, which);
    var on = s.querySelector(which === "show" ? ".ls-show" : ".ls-ms").hidden === false;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    fitSoon();
    if (on) s.querySelector(which === "show" ? ".ls-show" : ".ls-ms").scrollIntoView({ block: "nearest" });
  }
  // Present: shrink a slide that is taller than the screen so nothing needs scrolling (Zack, 2026-12-09).
  // On wide screens a question and its animation sit side by side first (CSS .ls-pres .showing).
  function fit() {
    if (!box || box.hidden) return;
    var s = slides[cur], st = box.querySelector(".ls-stage"), ex = s.classList.contains("ls-ex");
    s.style.zoom = ""; s.style.transform = ""; s.style.marginBottom = ""; s.style.width = ""; s.style.minHeight = "";
    // Full lessons (Zack 2026-12-12): every slide fills the screen. The slide is laid out narrower or wider and
    // zoomed so it always spans the full width, at the biggest size that fits with no scrolling (up to 2x).
    if (box.classList.contains("fl-pres") && !ex) {
      var cs = getComputedStyle(st), W = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
          H = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var ok = function (z) { s.style.setProperty("--z", z); s.style.setProperty("--ph", Math.floor(H * 0.5 / z) + "px"); s.style.zoom = z; s.style.width = (W / z) + "px"; return st.scrollHeight <= st.clientHeight + 1 && st.scrollWidth <= st.clientWidth + 1; };
      var lo = 0.3, hi = 2, z = hi;
      if (!ok(hi)) { for (var i = 0; i < 7; i++) { z = (lo + hi) / 2; if (ok(z)) lo = z; else hi = z; } z = Math.floor(lo * 50) / 50; ok(z); }
      // so the answer buttons can sit at the bottom of every slide
      var mh = Math.floor(H / z) - 2, tries = 0;
      do { s.style.minHeight = mh + "px"; mh -= 8; } while (st.scrollHeight > st.clientHeight + 1 && ++tries < 6);
      if (st.scrollHeight > st.clientHeight + 1) s.style.minHeight = "";
      return;
    }
    if (box.classList.contains("fl-pres") && ex) {   // Try it frames: a fixed layout width (CSS), then scaled up or down to fill
      var c2 = getComputedStyle(st), W2 = st.clientWidth - parseFloat(c2.paddingLeft) - parseFloat(c2.paddingRight),
          H2 = st.clientHeight - parseFloat(c2.paddingTop) - parseFloat(c2.paddingBottom);
      var z2 = Math.max(0.5, Math.min(H2 / s.offsetHeight, W2 / s.offsetWidth, 2.2));
      s.style.transformOrigin = "top center"; s.style.transform = "scale(" + z2 + ")";
      if (z2 < 1) s.style.marginBottom = -Math.ceil(s.offsetHeight * (1 - z2)) + "px";
      return;
    }
    var need = st.scrollHeight, have = st.clientHeight;
    if (need <= have + 2) return;
    var z = Math.max(0.5, Math.floor(have / need * 100) / 100);
    // explanation slides hold a frame: zoom would change the page inside it, so scale the picture instead
    if (ex) { s.style.transformOrigin = "top center"; s.style.transform = "scale(" + z + ")"; s.style.marginBottom = -Math.ceil(s.offsetHeight * (1 - z)) + "px"; }
    else s.style.zoom = z;
  }
  function fitSoon() { fit(); setTimeout(fit, 80); setTimeout(fit, 450); }
  window.addEventListener("resize", function () { if (box && !box.hidden) fitSoon(); });
  window.addEventListener("mbz-fit", function () { if (box && !box.hidden) fitSoon(); });
  function putBack() {
    if (!ph) return;
    var s = slides[cur];
    s.style.zoom = ""; s.style.transform = ""; s.style.marginBottom = ""; s.style.width = ""; s.style.minHeight = "";
    ph.parentNode.replaceChild(s, ph);
    ph = null;
  }
  (window.mbzReportInfo = window.mbzReportInfo || []).push(function () {   // for the gold Report pop-up (assets/reports.js)
    var open = !!(ph && box && !box.hidden), s = open ? slides[cur] : null, at = cur;
    if (!s) {   // not presenting: the slide nearest the top of the screen
      for (var i = 0; i < slides.length; i++) if (slides[i].getBoundingClientRect().top < innerHeight * 0.4) { s = slides[i]; at = i; }
    }
    if (!s) return "";
    var h = s.querySelector("h2,h3,.ls-qt,p");
    return "Lesson slide " + (at + 1) + " of " + slides.length + (open ? " (Present mode)" : "") + (h ? ": " + (h.innerText || h.textContent).trim().replace(/\s+/g, " ").slice(0, 200) : "");
  });
  function show(i, dir) {
    if (i < 0 || i >= slides.length) return;
    putBack();
    cur = i;
    var s = slides[i];
    ph = document.createComment("slide");
    s.parentNode.replaceChild(ph, s);
    var stage = box.querySelector(".ls-stage");
    stage.appendChild(s);
    toggle(s, "show", false); toggle(s, "ms", false);
    var isQ = s.classList.contains("ls-q");
    var bs = box.querySelector(".ls-pshow"), bm = box.querySelector(".ls-pms");
    bs.disabled = !s.querySelector(".ls-show"); bm.disabled = !isQ;
    bs.classList.toggle("pr-none", bs.disabled); bm.classList.toggle("pr-none", bm.disabled);
    bs.setAttribute("aria-pressed", "false"); bm.setAttribute("aria-pressed", "false");
    bs.lastChild.textContent = s.getAttribute("data-show") || "Show it";
    box.querySelector(".pr-grp").textContent = s.getAttribute("data-part") || "";
    box.querySelector(".pr-count").textContent = (i + 1) + " / " + slides.length;
    rvList(s).forEach(function (e) { e.classList.toggle("rv-on", dir < 0); });   // going Back shows the slide whole
    box.querySelector(".pr-prev").disabled = i === 0;
    nextState();
    stage.scrollTop = 0;
    box.dispatchEvent(new CustomEvent("mbz-slide", { detail: { i: i, s: s } }));   // fullesson.js: kind, timer
    fitSoon();
  }
  function open(i) {
    last = document.activeElement;
    if (!box) build();
    box.hidden = false;
    document.documentElement.classList.add("presenting");
    show(i);
    if (!document.fullscreenElement) box._corner.toggleFs();   // leaving full screen keeps Present open (Zack 2026-12-12)
    box.querySelector(".pr-next").focus();
  }
  function close() {
    if (!box || box.hidden) return;
    var s = slides[cur];
    putBack();
    box.hidden = true;
    if (setp && !setp.hidden) settings();
    document.documentElement.classList.remove("presenting");
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) {} }
    s.scrollIntoView({ block: "start" });
    if (last && last.focus) last.focus();
  }

  // PowerPoint (assets/slides.js): each question, its worked steps (build-up or click animations), then the mark scheme.
  function pptx(kind) {
    var title = root.getAttribute("data-title") || "Lesson";
    var items = slides.filter(function (s) { return s.classList.contains("ls-q"); }).map(function (s) {
      var q = s.querySelector(".ls-qq").cloneNode(true);
      q.querySelectorAll(".ls-lines,.ls-box").forEach(function (x) { x.remove(); });
      q.querySelectorAll(".ls-part-q").forEach(function (d) {
        var p = document.createElement("p"), l = d.querySelector(".ls-l"), t = d.querySelector(".ls-qt") || d.querySelector("p"), m = d.querySelector(".ls-mk");
        p.innerHTML = (l && l.textContent ? "<b>" + l.textContent + "</b> " : "") + t.innerHTML + " <b>" + m.textContent + "</b>";
        d.parentNode.replaceChild(p, d);
      });
      var steps = Array.prototype.map.call(s.querySelectorAll(".ls-bd .bd-step"), function (li) {
        var c = li.cloneNode(true), h = c.querySelector(".bd-h"), ht = h ? h.textContent : "";
        if (h) h.remove();
        return { h: ht, el: c };
      });
      var m = +s.getAttribute("data-marks");
      return { n: +s.getAttribute("data-n"), top: s.getAttribute("data-part") || "", marks: m + (m === 1 ? " mark" : " marks"), q: q, steps: steps, ms: msFlat(s.querySelector(".ls-ms")) };
    });
    // OCR style tables squash onto a slide, so the PowerPoint gets each part as a heading, its points and its guidance
    function msFlat(ms) {
      var out = document.createElement("div");
      Array.prototype.forEach.call(ms.querySelectorAll(".ls-mst > tbody > tr, .ls-mst > tr"), function (tr) {
        var td = tr.children;
        if (td[0].tagName === "TH") return;
        var mk = td[2].textContent.trim(), h = document.createElement("p");
        h.innerHTML = "<b>" + (td[0].textContent.trim() || "Answer") + "</b> (" + mk + (mk === "1" ? " mark)" : " marks)");
        out.appendChild(h);
        var tbl = td[1].querySelector("table");
        if (tbl) out.appendChild(tbl.cloneNode(true));
        else {
          var ul = document.createElement("ul");
          td[1].innerHTML.split(/<br\s*\/?>/i).forEach(function (line) { var li = document.createElement("li"); li.innerHTML = line; if (li.textContent.trim()) ul.appendChild(li); });
          out.appendChild(ul);
        }
        if (td[3] && td[3].textContent.trim()) { var g = document.createElement("p"); g.innerHTML = "<i>" + td[3].innerHTML + "</i>"; out.appendChild(g); }
      });
      return out;
    }
    var run = function () { window.mbzPptx(title, items, title, kind); };
    if (window.mbzPptx) return run();
    var sc = document.createElement("script"), b = document.querySelector("script[data-build]");
    sc.src = "/assets/slides.js?v=" + (b ? b.getAttribute("data-build") : ""); sc.onload = run;
    document.head.appendChild(sc);
  }
  }
})();
