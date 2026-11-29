// Settings menu: text size, colours and reading options (remembered on this device)
(function () {
  var btn = document.getElementById("setbtn"), panel = document.getElementById("setpanel"), form = document.getElementById("setform");
  if (!btn) return;
  var d = document.documentElement, KEYS = ["size", "theme", "font", "spacing", "motion", "contrast", "tint"];
  var dark = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function load() { try { return JSON.parse(localStorage.getItem("mbz-settings") || "{}"); } catch (e) { return {}; } }
  var s = load();
  if (!s.size && d.getAttribute("data-size")) s.size = d.getAttribute("data-size");
  function apply() {
    KEYS.forEach(function (k) { if (s[k]) d.setAttribute("data-" + k, s[k]); else d.removeAttribute("data-" + k); });
    d.setAttribute("data-mode", s.theme || (dark && dark.matches ? "dark" : "light"));
    if (s.font === "easy" && !document.getElementById("easyfont")) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.id = "easyfont";
      l.href = "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap";
      document.head.appendChild(l);
    }
  }
  function save() { try { localStorage.setItem("mbz-settings", JSON.stringify(s)); localStorage.removeItem("mbz-big"); } catch (e) {} }
  function sync() {
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.type === "radio") el.checked = (s[el.name] || "") === el.value;
      if (el.type === "checkbox") el.checked = s[el.name] === el.value;
    });
  }
  if (dark && dark.addEventListener) dark.addEventListener("change", function () { if (!s.theme) apply(); });
  form.addEventListener("change", function (ev) {
    var el = ev.target, v = el.type === "checkbox" ? (el.checked ? el.value : "") : el.value;
    if (v) s[el.name] = v; else delete s[el.name];
    apply(); save();
  });
  document.getElementById("setreset").addEventListener("click", function () { s = {}; apply(); save(); sync(); });
  function open(o) {
    panel.hidden = !o; btn.setAttribute("aria-expanded", o);
    if (o) { sync(); var f = form.querySelector("input:checked") || form.querySelector("input"); if (f) f.focus(); }
  }
  btn.addEventListener("click", function () { open(panel.hidden); });
  document.addEventListener("click", function (ev) { if (!panel.hidden && !panel.contains(ev.target) && !btn.contains(ev.target)) open(false); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !panel.hidden) { open(false); btn.focus(); } });
})();

// Binary place-value widget: <div data-binary data-target="13"></div>
document.querySelectorAll("[data-binary]").forEach(function (box) {
  var values = [128, 64, 32, 16, 8, 4, 2, 1];
  var targets = (box.dataset.targets || "").split(",").filter(Boolean).map(Number);
  var ti = 0;
  var grid = document.createElement("div"); grid.className = "bits";
  var total = document.createElement("p"); total.className = "total"; total.setAttribute("aria-live", "polite");
  var task = document.createElement("p"); task.className = "task";
  var state = values.map(function () { return 0; });
  values.forEach(function (v, i) {
    var cell = document.createElement("div"); cell.className = "bit";
    var pv = document.createElement("span"); pv.className = "pv"; pv.textContent = v;
    var btn = document.createElement("button"); btn.type = "button"; btn.textContent = "0";
    btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", v + "s column");
    btn.addEventListener("click", function () {
      state[i] = 1 - state[i]; btn.textContent = state[i]; btn.setAttribute("aria-pressed", state[i] === 1); update();
    });
    cell.appendChild(pv); cell.appendChild(btn); grid.appendChild(cell);
  });
  function update() {
    var n = state.reduce(function (s, b, i) { return s + b * values[i]; }, 0);
    total.innerHTML = state.join("") + " in binary = <b>" + n + "</b> in denary";
    if (!targets.length) return;
    if (ti < targets.length && n === targets[ti]) {
      ti++;
      task.classList.add("done");
      task.textContent = ti < targets.length ? "Well done! Now make " + targets[ti] + "." : "Well done! You made all of them.";
    } else if (ti < targets.length) {
      task.classList.remove("done");
      task.textContent = "Can you make " + targets[ti] + "?";
    }
  }
  box.appendChild(grid); box.appendChild(total); if (targets.length) box.appendChild(task);
  update();
});

// Quick check quiz: <div class="q" data-answer="B"><p>..</p><div class="opts"><button>A</button>..</div><p class="fb"></p></div>
document.querySelectorAll(".q[data-answer]").forEach(function (q) {
  var fb = q.querySelector(".fb");
  q.querySelectorAll(".opts button").forEach(function (b) {
    b.type = "button";
    b.addEventListener("click", function () {
      var right = b.textContent.trim() === q.dataset.answer;
      q.querySelectorAll(".opts button").forEach(function (x) { x.classList.remove("wrong"); });
      b.classList.add(right ? "right" : "wrong");
      fb.textContent = right ? "Correct." : (q.dataset.hint || "Not quite. Try again.");
    });
  });
});

// Reading progress bar along the top
(function () {
  var bar = document.getElementById("progress");
  if (!bar) return;
  var ticking = false;
  function draw() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var r = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = "scaleX(" + r + ")";
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  window.addEventListener("resize", draw);
  draw();
})();

// "On this page": highlight the section you are reading
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll(".toc a[href^='#']"));
  if (!links.length) return;
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var ticking = false;
  function update() {
    var line = window.innerHeight * 0.3, current = 0;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) current = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = targets.length - 1;
    links.forEach(function (a, i) { a.setAttribute("aria-current", i === current ? "true" : "false"); });
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

// GCSE page: browse by theme or by OCR spec (remembered on this device)
(function () {
  var btns = document.querySelectorAll(".viewswitch button");
  if (!btns.length) return;
  function show(v) {
    try { sessionStorage.setItem("mbz-trail", v === "themes" ? "theme" : "spec"); } catch (e) {}
    btns.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.view === v); });
    document.getElementById("view-themes").hidden = v !== "themes";
    document.getElementById("view-spec").hidden = v !== "spec";
  }
  var v = "themes";
  try { v = localStorage.getItem("mbz-view") || v; } catch (e) {}
  if (location.hash === "#spec" || location.hash === "#themes") v = location.hash.slice(1);
  show(v);
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      show(b.dataset.view);
      try { localStorage.setItem("mbz-view", b.dataset.view); } catch (e) {}
    });
  });
})();

// Trail: remember whether this tab is browsing by theme or by OCR spec,
// and show the matching breadcrumb trail on sub topic and topic pages.
(function () {
  var trail = null;
  try {
    if (document.body.dataset.trail) sessionStorage.setItem("mbz-trail", document.body.dataset.trail);
    trail = sessionStorage.getItem("mbz-trail");
  } catch (e) {}
  var navs = document.querySelectorAll(".crumbs[data-trail]");
  if (navs.length > 1 && trail) {
    navs.forEach(function (n) { n.hidden = n.dataset.trail !== trail; });
  }
})();

// Back button: go back to the page you came from on this site,
// otherwise go up one level in the trail.
(function () {
  var back = document.querySelector(".backbtn");
  if (!back) return;
  var shown = document.querySelector(".crumbs:not([hidden])");
  var links = shown ? shown.querySelectorAll("a") : [];
  if (links.length) back.href = links[links.length - 1].getAttribute("href");
  var cameFromSite = false;
  try {
    var r = new URL(document.referrer);
    cameFromSite = r.origin === location.origin && r.pathname !== location.pathname;
  } catch (e) {}
  back.addEventListener("click", function (ev) {
    if (cameFromSite && history.length > 1) { ev.preventDefault(); history.back(); }
  });
})();

// Jump links within a page shouldn't add history steps, so Back always leaves the page.
document.addEventListener("click", function (ev) {
  var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
  if (!a || a.classList.contains("skip") || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
  var id = a.getAttribute("href").slice(1);
  var t = id && document.getElementById(id);
  if (!t) return;
  ev.preventDefault();
  t.scrollIntoView();
  try { history.replaceState(null, "", "#" + id); } catch (e) {}
});

// Search page: /search/?q=binary
(function () {
  var list = document.getElementById("search-results");
  if (!list) return;
  var form = document.querySelector(".searchform");
  var input = form.querySelector("input");
  var status = document.getElementById("search-status");
  var index = null;
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function score(it, words, q) {
    var t = it.t.toLowerCase(), k = it.k.toLowerCase(), b = it.b.toLowerCase(), c = it.c.toLowerCase(), total = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], s = 0;
      if (t.indexOf(w) === 0 || t.indexOf(" " + w) > -1) s += 10;
      else if (t.indexOf(w) > -1) s += 6;
      if (k.indexOf(w) > -1) s += 3;
      if (b.indexOf(w) > -1) s += 1;
      if (c.indexOf(w) > -1) s += 1;
      if (!s) return 0;
      total += s;
    }
    if (t === q) total += 20;
    return total;
  }
  function run() {
    var q = input.value.trim().toLowerCase();
    try { history.replaceState(null, "", q ? "?q=" + encodeURIComponent(input.value.trim()) : location.pathname); } catch (e) {}
    if (!q) { list.innerHTML = ""; status.textContent = "Type a word to find pages, overviews and topics."; return; }
    if (!index) { status.textContent = "Loading…"; return; }
    var words = q.split(/\s+/).filter(Boolean);
    var hits = index.map(function (it, i) { return { it: it, s: score(it, words, q), i: i }; })
      .filter(function (h) { return h.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.i - b.i; })
      .slice(0, 30);
    status.textContent = hits.length ? (hits.length === 30 ? "Top 30 results" : hits.length + (hits.length === 1 ? " result" : " results")) : "Nothing found. Try a different word.";
    list.innerHTML = hits.map(function (h) {
      return '<li><a class="result" href="' + h.it.u + '"><span class="rt">' + esc(h.it.t) + '</span><span class="rc">' + esc(h.it.c) + "</span></a></li>";
    }).join("");
  }
  form.addEventListener("submit", function (ev) { ev.preventDefault(); run(); });
  input.addEventListener("input", run);
  var q0 = new URLSearchParams(location.search).get("q");
  if (q0) input.value = q0;
  input.focus();
  fetch("/assets/search.json").then(function (r) { return r.json(); }).then(function (d) { index = d; run(); })
    .catch(function () { status.textContent = "Search couldn't load. Try refreshing the page."; });
})();

// Carry on where you left off: remember the last overview or page read on this device,
// and offer it on the home page.
(function () {
  var p = location.pathname;
  if (/^\/gcse\/(?!themes\/)[^\/]+\/[^\/]+\/$/.test(p)) {
    var h = document.querySelector("main h1");
    var kind = /\/\d\.\d\.\d\/$/.test(p) ? "Overview" : "Page";
    try { localStorage.setItem("mbz-last", JSON.stringify({ u: p, t: h ? h.textContent.trim() : "", k: kind })); } catch (e) {}
    return;
  }
  var slot = document.getElementById("carryon");
  if (!slot) return;
  var last = null;
  try { last = JSON.parse(localStorage.getItem("mbz-last") || "null"); } catch (e) {}
  if (!last || !last.u || !/^\/gcse\//.test(last.u)) return;
  var a = document.createElement("a");
  a.className = "carryon";
  a.href = last.u;
  a.innerHTML = '<span class="ib"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/></svg></span><span class="cbody"><b>Carry on where you left off</b><span></span></span>';
  a.querySelector(".cbody span").textContent = (last.k ? last.k + ": " : "") + (last.t || last.u);
  slot.appendChild(a);
  slot.hidden = false;
})();
