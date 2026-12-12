// Settings menu: text size, colours and reading options (remembered on this device)
(function () {
  var btn = document.getElementById("setbtn"), panel = document.getElementById("setpanel"), form = document.getElementById("setform");
  if (!btn) return;
  var d = document.documentElement, KEYS = ["size", "font", "spacing", "motion", "contrast", "tint"];
  var dark = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function load() { try { return JSON.parse(localStorage.getItem("mbz-settings") || "{}"); } catch (e) { return {}; } }
  var s = load();
  if (!s.size && d.getAttribute("data-size")) s.size = d.getAttribute("data-size");
  function apply() {
    KEYS.forEach(function (k) { if (s[k]) d.setAttribute("data-" + k, s[k]); else d.removeAttribute("data-" + k); });
    // Colours: Auto follows the device, or Light / Dark (back by Zack's request 2026-12-09, saved as "look")
    d.setAttribute("data-mode", s.look === "light" || s.look === "dark" ? s.look : (dark && dark.matches ? "dark" : "light"));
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
  if (dark && dark.addEventListener) dark.addEventListener("change", function () { apply(); });
  form.addEventListener("change", function (ev) {
    var el = ev.target, v = el.type === "checkbox" ? (el.checked ? el.value : "") : el.value;
    if (v) s[el.name] = v; else delete s[el.name];
    apply(); save(); fitPanel();
  });
  document.getElementById("setreset").addEventListener("click", function () { s = {}; apply(); save(); sync(); fitPanel(); });
  // no scroll bar: the panel may use the space down to the bottom of the screen; if it still doesn't fit, its text shrinks a little
  function fitPanel() {
    if (panel.hidden || !window.mbzFit) return;
    panel.style.maxHeight = "";
    panel.style.maxHeight = Math.max(200, window.innerHeight - panel.getBoundingClientRect().top - 12) + "px";
    window.mbzFit(panel);
  }
  window.addEventListener("resize", fitPanel);
  function open(o) {
    panel.hidden = !o; btn.setAttribute("aria-expanded", o);
    if (o) { sync(); fitPanel(); var f = form.querySelector("input:checked") || form.querySelector("input"); if (f) f.focus(); }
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
  var hex = null;
  if (box.hasAttribute("data-hex")) {
    grid.classList.add("nib");
    hex = document.createElement("p"); hex.className = "hexline";
  }
  var baseUpdate = update;
  update = function () {
    baseUpdate();
    if (!hex) return;
    var hi = state.slice(0, 4).join(""), lo = state.slice(4).join("");
    var h = function (b) { return parseInt(b, 2).toString(16).toUpperCase(); };
    hex.innerHTML = "<code>" + hi + "</code> = " + h(hi) + " and <code>" + lo + "</code> = " + h(lo) + ", so in hex it's <b>" + h(hi) + h(lo) + "</b>";
  };
  // used by the shift buttons (data-shift)
  box.mbzBits = {
    get: function () { return state.slice(); },
    set: function (bits) {
      bits.forEach(function (b, i) { state[i] = b; });
      grid.querySelectorAll("button").forEach(function (btn, i) { btn.textContent = state[i]; btn.setAttribute("aria-pressed", state[i] === 1); });
      update();
    }
  };
  box.appendChild(grid); box.appendChild(total); if (hex) box.appendChild(hex); if (targets.length) box.appendChild(task);
  update();
});

// Quick check quiz: <div class="q" data-answer="B"><p>..</p><div class="opts"><button>A</button>..</div><p class="fb"></p></div>
document.querySelectorAll(".q[data-answer]").forEach(function (q) {
  var fb = q.querySelector(".fb");
  // Shuffle the options so the right answer isn't always in the same place
  var box = q.querySelector(".opts"), bs = box ? Array.prototype.slice.call(box.children) : [];
  for (var i = bs.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = bs[i]; bs[i] = bs[j]; bs[j] = t; }
  bs.forEach(function (x) { box.appendChild(x); });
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

// Topic pages: one part at a time (usability review 4, 2026-12-12). Each part ("What you need to know", each section,
// Exam practice) shows on its own with big Back and Next buttons, so a long page never looks endless. A switch above
// "On this page" turns the whole page back on; the choice is remembered (localStorage mbz-onepart). Print shows everything.
(function () {
  var nav = document.querySelector(".toc-n"), ov = document.querySelector(".overview");
  if (!nav || !ov) return;
  var H = document.documentElement;
  var as = [].slice.call(nav.querySelectorAll("ol a")), ex = nav.querySelector(".toc-exam");
  if (ex) as.push(ex);
  var parts = [], names = [];
  as.forEach(function (a) {
    var el = document.getElementById(a.getAttribute("href").slice(1));
    if (el && el.parentNode === ov) { parts.push(el); var t = a.querySelector(".tt") || a; names.push(t.textContent.trim()); }
  });
  if (parts.length < 3) return;
  var L = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var R = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function esc(t) { return t.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  if (/[?&]embed=/.test(location.search)) return;   // a lesson slide shows one section in a frame: one part at a time is for the full page only
  var cur = 0, on = true;
  try { on = localStorage.getItem("mbz-onepart") !== "0"; } catch (e) {}
  window.mbzOnePartIdx = function () { return H.classList.contains("onepart") ? cur : -1; };
  function top(el) {
    var hd = document.querySelector("header.top"), off = (hd && getComputedStyle(hd).position !== "static" ? hd.offsetHeight : 0) + 16;
    window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - off));
  }
  function show(i, el, still) {
    cur = i;
    parts.forEach(function (p, j) { p.classList.toggle("op-on", j === i); });
    H.classList.toggle("op-last", i === parts.length - 1);
    if (!still) top(el || (i === 0 ? nav : parts[i]));
    window.dispatchEvent(new Event("scroll"));
  }
  parts.forEach(function (p, i) {
    var bar = document.createElement("div");
    bar.className = "op-bar";
    bar.innerHTML = (i ? '<button type="button" class="op-prev">' + L + "<span>Back</span></button>" : "<span></span>") +
      '<span class="op-n">' + (ex && i === parts.length - 1 ? "Exam practice" : (i + 1) + " of " + (parts.length - (ex ? 1 : 0))) + "</span>" +
      (i < parts.length - 1 ? '<button type="button" class="op-next"><span>Next: ' + esc(names[i + 1]) + "</span>" + R + "</button>" : "<span></span>");
    bar.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      var j = b.classList.contains("op-next") ? i + 1 : i - 1;
      show(j);
      try { history.replaceState(null, "", "#" + parts[j].id); } catch (e) {}
    });
    p.appendChild(bar);
  });
  var sw = document.createElement("div");
  sw.className = "op-switch";
  sw.innerHTML = '<span>Show</span><button type="button" data-v="1">One part at a time</button><button type="button" data-v="0">Whole page</button>';
  nav.parentNode.insertBefore(sw, nav);
  function mode(v, still) {
    on = v;
    H.classList.toggle("onepart", v);
    [].forEach.call(sw.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String((b.getAttribute("data-v") === "1") === v)); });
    try { localStorage.setItem("mbz-onepart", v ? "1" : "0"); } catch (e) {}
    if (v) show(cur, null, still); else window.dispatchEvent(new Event("scroll"));
  }
  sw.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.getAttribute("data-v") === "0") {
      // keep the reader in the same place when the whole page comes back
      var at = parts[cur]; mode(false); if (cur) top(at);
    } else {
      // pick the part that is on screen now
      var line = window.innerHeight * 0.3, k = 0;
      parts.forEach(function (p, j) { if (p.getBoundingClientRect().top <= line) k = j; });
      cur = k; mode(true, !k); if (k) top(parts[k]);
    }
  });
  function find(id) {
    var el = id && document.getElementById(id);
    if (!el) return null;
    for (var i = 0; i < parts.length; i++) if (parts[i] === el || parts[i].contains(el)) return { i: i, el: el };
    return null;
  }
  document.addEventListener("click", function (ev) {
    if (!H.classList.contains("onepart")) return;
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a) return;
    var f = find(decodeURIComponent(a.getAttribute("href").slice(1)));
    if (!f || f.i === cur) return;
    ev.preventDefault();
    show(f.i, f.el === parts[f.i] ? null : f.el);
    try { history.replaceState(null, "", a.getAttribute("href")); } catch (e) {}
  }, true);
  window.addEventListener("hashchange", function () {
    if (!H.classList.contains("onepart")) return;
    var f = find(decodeURIComponent(location.hash.slice(1)));
    if (f) show(f.i, f.el === parts[f.i] ? null : f.el);
  });
  var f0 = find(decodeURIComponent(location.hash.slice(1)));
  if (f0) cur = f0.i;
  mode(on, !f0);
  if (on && f0) setTimeout(function () { top(f0.el === parts[f0.i] ? parts[f0.i] : f0.el); }, 50);
})();

// "On this page" on topic pages (.toc-n): numbered list. The section you're reading is a solid block that opens
// to show its parts (How it works, Try it, Key points, Key words) with the part you're on lit up. Sections
// you've read keep their number in a soft filled circle, remembered on this device (localStorage mbz-seen).
(function () {
  var nav = document.querySelector(".toc-n");
  if (!nav) return;
  var links = [].slice.call(nav.querySelectorAll("ol a"));
  var exam = nav.querySelector(".toc-exam");
  var examT = exam && document.getElementById(exam.getAttribute("href").slice(1));
  var pos = nav.querySelector(".toc-pos");
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var P = {
    life: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    watch: '<path d="M12 4 3 20h18z M12 10v4 M12 17v.5"/>',
    explain: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13"/>',
    try: '<path d="M9 11V5a2 2 0 0 1 4 0v5"/><path d="M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L5 14a2 2 0 0 1 3.2-2.4L9 13"/>',
    points: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    words: '<path d="M4 7h12v12H4zM8 4h12v12"/>'
  };
  // Each section's parts, found on the page (ids added so the links can jump to them)
  var parts = targets.map(function (sec, si) {
    if (!sec || !sec.classList.contains("ov")) return [];
    var list = [{ el: sec, name: "Explain", k: "explain" }];
    var tries = [].slice.call(sec.querySelectorAll(".tryblock"));
    if (!tries.length) { var one = sec.querySelector(".sim, [data-trace]"); if (one) tries = [one]; }
    tries.forEach(function (t, i) { list.push({ el: t, name: tries.length > 1 ? "Try it " + (i + 1) : "Try it", k: "try" }); });
    var watch = sec.querySelector(".blk.b-watch"); if (watch) list.push({ el: watch, name: "Watch out", k: "watch" });
    var life = sec.querySelector(".b-life"); if (life) list.push({ el: life, name: "Real life", k: "life" });
    var more = sec.querySelector(".more"); if (more) list.push({ el: more, name: "Key points", k: "points" });
    var kw = sec.querySelector(".kwbox"); if (kw) list.push({ el: kw, name: "Key words", k: "words" });
    list.forEach(function (p, i) { if (i && !p.el.id) p.el.id = sec.id + "-part" + i; });
    return list.length > 1 ? list : [];
  });
  var key = "mbz-seen", seen = {};
  try { seen = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) {}
  var mine = seen[location.pathname] || [];
  function markSeen(id) {
    if (!id || mine.indexOf(id) >= 0) return;
    mine.push(id); seen[location.pathname] = mine;
    try { localStorage.setItem(key, JSON.stringify(seen)); } catch (e) {}
  }
  var sub = document.createElement("ul"); sub.className = "toc-sub";
  var openFor = -2, ticking = false;
  function update() {
    var line = window.innerHeight * 0.3, cur = 0, inExam = false;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) cur = i; });
    if (examT && examT.getBoundingClientRect().top <= line) inExam = true;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) inExam = !!examT;
    var op = window.mbzOnePartIdx ? window.mbzOnePartIdx() : -1;   // one part at a time: the part on show is the current one
    if (op >= 0) { inExam = !!examT && op >= targets.length; cur = Math.min(op, targets.length - 1); }
    for (var i = 0; i < cur; i++) markSeen(targets[i] && targets[i].id);
    if (inExam) targets.forEach(function (t) { markSeen(t && t.id); });
    links.forEach(function (a, i) {
      a.setAttribute("aria-current", !inExam && i === cur ? "true" : "false");
      a.classList.toggle("seen", mine.indexOf(targets[i] && targets[i].id) >= 0 && (inExam || i !== cur));
    });
    if (exam) exam.setAttribute("aria-current", inExam ? "true" : "false");
    if (pos) pos.textContent = inExam ? "" : " \u00b7 " + (cur + 1) + " of " + links.length;
    var want = inExam ? -1 : cur;
    if (want !== openFor) {
      openFor = want;
      var ps = want >= 0 ? parts[want] : [];
      sub.innerHTML = ps.map(function (p) {
        return '<li class="b-' + p.k + '"><a href="#' + p.el.id + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + P[p.k] + "</svg><span>" + p.name + "</span></a></li>";
      }).join("");
      if (ps.length) links[want].parentNode.appendChild(sub); else if (sub.parentNode) sub.parentNode.removeChild(sub);
      nav.classList.toggle("has-sub", ps.length > 0);
      if (window.mbzTocFit) window.mbzTocFit();
    }
    if (want >= 0 && parts[want].length) {
      var on = 0;
      parts[want].forEach(function (p, i) { if (p.el.getBoundingClientRect().top <= line) on = i; });
      [].forEach.call(sub.querySelectorAll("a"), function (a, i) { a.classList.toggle("on", i === on); a.classList.toggle("done", i < on); });
    }
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();

// "On this page" on other pages: highlight the section you are reading
(function () {
  if (document.querySelector(".toc-n")) return;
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

// Back button: go back to the page you came from on this site,
// otherwise go up one level in the trail.
(function () {
  var back = document.querySelector(".backbtn");
  if (!back) return;
  var shown = document.querySelector(".crumbs");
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
  mbzShow(t);
  try { history.replaceState(null, "", "#" + id); } catch (e) {}
});

// Links to a key points card briefly highlight it.
function mbzShow(t) {
  t.scrollIntoView();
  if (t.classList.contains("kpc")) { t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); }
}
(function () {
  function fromHash() {
    var t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t && t.classList.contains("kpc")) { t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); }
  }
  window.addEventListener("hashchange", fromHash);
  var t0 = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (t0) {
    // arriving from another page: land on the target straight away, and again once fonts have loaded
    // wait until every interactive on the page has been drawn, so nothing above moves the target
    var y = null;
    setTimeout(function () {
      fromHash();
      t0.scrollIntoView({ behavior: "instant", block: "start" });
      y = window.scrollY;
    }, 0);
    window.addEventListener("load", function () { if (y !== null && Math.abs(window.scrollY - y) < 5) t0.scrollIntoView({ behavior: "instant", block: "start" }); });
  }
})();

// Search page: /search/?q=binary
// Ranks title > spec code > key words > section headings > meanings > text > exam questions.
// Understands short forms (RAM, wifi, NIC), synonyms both ways (audio = sound), small typos, plurals, spec codes like 1.2.4,
// and leaves out words that are not on the site (e.g. "representation") so the rest still match.
(function () {
  var list = document.getElementById("search-results"), hs = document.getElementById("hsearch");
  if (!list && !hs) return;
  var form = list ? document.querySelector(".searchform") : null;
  var input = form ? form.querySelector("input") : null;
  var status = document.getElementById("search-status");
  var tries = document.getElementById("search-tries");
  var index = null, vocab = null;

  var SYN = [
    ["ram", "random access memory", "main memory"], ["rom", "read only memory"],
    ["cpu", "processor", "central processing unit"], ["alu", "arithmetic logic unit"], ["cu", "control unit"],
    ["mar", "memory address register"], ["mdr", "memory data register"], ["pc", "program counter"], ["acc", "accumulator"],
    ["register", "mar", "mdr", "program counter", "accumulator"],
    ["fetch execute", "fetch decode execute", "fde"], ["clock speed", "ghz", "hertz", "clock"], ["core", "multi core"],
    ["cache", "cache memory"], ["von neumann", "stored program"], ["embedded", "embedded system"],
    ["virtual memory", "paging"], ["secondary storage", "backing storage", "storage"],
    ["hdd", "hard disk", "hard drive", "magnetic"], ["ssd", "solid state", "flash"], ["usb", "flash", "solid state"],
    ["cd", "dvd", "optical", "blu ray"],
    ["wifi", "wireless", "wi fi"], ["ethernet", "wired", "cable"], ["nic", "network interface card", "network interface controller"],
    ["wap", "wireless access point", "access point"], ["router", "routers"], ["lan", "local area network"], ["wan", "wide area network"],
    ["dns", "domain name system", "domain name server", "domain name"], ["ip", "ip address", "internet protocol"],
    ["mac", "mac address", "media access control"], ["url", "web address"], ["http", "https", "hypertext transfer protocol"],
    ["ftp", "file transfer protocol"], ["email", "smtp", "imap", "pop"], ["tcp", "tcp ip", "transmission control protocol"],
    ["p2p", "peer to peer"], ["client server", "server"], ["topology", "star", "mesh", "network layout"],
    ["protocol", "protocols"], ["layer", "layers"], ["cloud", "cloud storage", "cloud computing"], ["hosting", "host", "web server"],
    ["internet", "world wide web", "www"],
    ["ddos", "dos", "denial of service"], ["sql", "structured query language", "database"],
    ["virus", "malware", "worm", "trojan", "ransomware", "spyware"], ["malware", "virus", "worm", "trojan", "ransomware", "spyware"],
    ["phishing", "social engineering", "scam", "blagging", "shouldering"], ["fishing", "phishing"], ["hacking", "hacker", "brute force", "computer misuse act"],
    ["password", "passwords", "authentication", "login"], ["encryption", "encrypt", "encrypted"], ["pentest", "penetration testing"],
    ["os", "operating system"], ["defrag", "defragmentation"], ["utility", "utility software"],
    ["compress", "compression", "zip"], ["hex", "hexadecimal", "base 16"], ["denary", "decimal", "base 10"], ["binary", "base 2"],
    ["kb", "kilobyte"], ["mb", "megabyte"], ["gb", "gigabyte"], ["tb", "terabyte"], ["pb", "petabyte"], ["=units", "kilobyte", "megabyte", "gigabyte"],
    ["image", "picture", "bitmap", "pixel", "pixels"], ["sound", "audio", "sample rate", "sampling"],
    ["ascii", "unicode", "character set"], ["shift", "binary shift"], ["overflow", "overflow error"],
    ["loop", "iteration", "for loop", "while loop", "repeat"], ["selection", "if statement", "if", "case"],
    ["function", "procedure", "subroutine", "sub program"], ["subroutine", "function", "procedure"], ["array", "list", "arrays"],
    ["casting", "type conversion", "convert"],
    ["validation", "validate", "input validation", "sanitisation"], ["testing", "test", "test data"],
    ["=error", "syntax error", "logic error", "bug"], ["trace table", "dry run"],
    ["logic gate", "gate", "and gate", "or gate", "not gate", "truth table", "boolean"], ["gate", "logic gate", "truth table"],
    ["boolean", "logic", "true false"], ["translator", "compiler", "interpreter", "assembler"],
    ["compiler", "translator"], ["interpreter", "translator"], ["high level", "high level language"],
    ["low level", "low level language", "machine code", "assembly"], ["ide", "integrated development environment", "debugger"],
    ["pseudocode", "pseudo code"], ["flowchart", "flow chart", "flow diagram"],
    ["computational thinking", "abstraction", "decomposition", "algorithmic thinking"],
    ["sort", "sorting", "bubble sort", "merge sort", "insertion sort"], ["search", "searching", "linear search", "binary search"],
    ["ethics", "ethical", "moral"], ["law", "legislation", "act"], ["gdpr", "data protection act", "dpa"],
    ["copyright", "copyright designs and patents act", "piracy"], ["licence", "license", "open source", "proprietary"],
    ["environment", "environmental", "e waste", "energy"], ["privacy", "personal data"], ["robust", "defensive design"],
    ["maintainability", "comments", "indentation"],
    ["audio", "sound", "sampling"], ["music", "sound"], ["photo", "image", "picture"], ["representation", "represent", "binary"],
    ["data representation", "binary", "data storage"], ["color", "colour"], ["analog", "analogue"],
    ["antivirus", "anti virus", "anti malware", "malware"], ["subprogram", "subroutine", "function", "procedure"],
    ["latency", "delay", "bandwidth", "slow"], ["ipv4", "ip address"], ["ipv6", "ip address"],
    ["mod", "modulus", "div", "arithmetic operator"], ["str", "string"], ["int", "integer"], ["float", "real"], ["bool", "boolean"], ["char", "character"],
    ["gui", "graphical user interface", "user interface"], ["sd card", "solid state"], ["memory stick", "usb", "solid state"],
    ["cyber security", "network security", "attack", "defence"], ["defense", "defence"], ["hack", "hacking"]
  ];
  var STOP = { the: 1, a: 1, an: 1, of: 1, to: 1, in: 1, is: 1, are: 1, what: 1, whats: 1, how: 1, why: 1, does: 1, do: 1, for: 1, on: 1, with: 1, about: 1, explain: 1, define: 1, meaning: 1, mean: 1, and: 1, or: 1, me: 1, my: 1, i: 1, work: 1, works: 1, happen: 1, happens: 1, can: 1, you: 1, it: 1, its: 1, when: 1, which: 1, who: 1, where: 1, give: 1, describe: 1, state: 1, example: 1, examples: 1, does: 1, be: 1, by: 1, vs: 1, versus: 1, difference: 1, differences: 1, between: 1, compare: 1, comparing: 1, mean: 1, meant: 1, term: 1, gcse: 1, ocr: 1 };
  var W = { t: 10, n: 12, w: 5, h: 4, c: 1, d: 2, b: 1.5, s: 1.5, q: 0.8 };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function stem(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + "y";
    if (w.length > 4 && /(sses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /[^s]s$/.test(w)) return w.slice(0, -1);
    if (w.length > 5 && /ing$/.test(w)) return w.slice(0, -3);
    if (w.length > 4 && /ed$/.test(w)) return w.slice(0, -2);
    return w;
  }
  function words(s) {
    return String(s || "").toLowerCase().replace(/[‘’']/g, "").replace(/\bwi-fi\b/g, "wifi").replace(/\be-mail/g, "email").replace(/[^a-z0-9.]+/g, " ")
      .split(" ").map(function (w) { return w.replace(/^\.+|\.+$/g, ""); }).filter(Boolean);
  }
  function key(s) { return " " + words(s).map(stem).join(" ") + " "; }
  // Synonyms work both ways: "audio" finds sound pages and "sound" finds audio.
  var SYNMAP = {};
  SYN.forEach(function (g) {
    // A group starting with "=" only works one way (the first word finds the rest).
    var one = g[0].charAt(0) === "=", ks = g.map(function (x) { return key(x.replace(/^=/, "")).trim(); });
    (one ? ks.slice(0, 1) : ks).forEach(function (k) {
      var others = ks.filter(function (x) { return x !== k; });
      SYNMAP[k] = (SYNMAP[k] || []).concat(others.filter(function (x) { return (SYNMAP[k] || []).indexOf(x) < 0; }));
    });
  });

  function prep(d) {
    index = d.map(function (it, i) {
      var f = { t: key(it.t), c: key(it.c), b: key(it.b), q: key(it.q), d: key(it.d), w: key((it.w || []).join(" | ")) };
      var secs = (it.s || []).map(function (s) { return { id: s[0], h: s[1], x: s[2], hk: key(s[1]), xk: key(s[2]) }; });
      f.h = key(secs.map(function (s) { return s.h; }).join(" | "));
      f.s = key(secs.map(function (s) { return s.x; }).join(" | "));
      return { it: it, f: f, secs: secs, i: i };
    });
    vocab = {};
    index.forEach(function (e) {
      ["t", "w", "h", "d", "b", "c"].forEach(function (k) { e.f[k].trim().split(" ").forEach(function (w) { if (w) vocab[w] = (vocab[w] || 0) + 1; }); });
      e.secs.forEach(function (s) { s.xk.trim().split(" ").forEach(function (w) { if (w) vocab[w] = (vocab[w] || 0) + 1; }); });
    });
  }

  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var best = i;
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function hasPrefix(w) {
    for (var v in vocab) if (v.length > w.length && v.indexOf(w) === 0) return true;
    return false;
  }
  function correct(w) {
    var max = w.length <= 4 ? 1 : 2, best = null, bd = max + 1, bf = 0;
    for (var v in vocab) {
      if (v.length < 3 || /^\d/.test(v)) continue;
      var d = dist(w, v, max);
      if (d < bd || (d === bd && vocab[v] > bf)) { best = v; bd = d; bf = vocab[v]; }
    }
    return bd <= max ? best : null;
  }

  // Turn the query into "parts": each part is a list of alternatives [{k: stemmed phrase, w: weight, prefix: bool}]
  function parse(q) {
    var raw = words(q), toks = raw.filter(function (w) { return !STOP[w]; });
    if (!toks.length) toks = raw;
    var st = toks.map(stem), parts = [], fixes = [];
    for (var i = 0; i < st.length; i++) {
      var two = i + 1 < st.length ? st[i] + " " + st[i + 1] : null, alts;
      if (two && SYNMAP[two]) { alts = [{ k: two, w: 1 }]; SYNMAP[two].forEach(function (x) { alts.push({ k: x, w: 0.8 }); }); parts.push({ alts: alts, label: toks[i] + " " + toks[i + 1] }); i++; continue; }
      var w = st[i];
      alts = [{ k: w, w: 1 }];
      if (/^\d(\.\d){1,2}$/.test(w)) { parts.push({ alts: alts, code: w, label: w }); continue; }
      if (SYNMAP[w]) SYNMAP[w].forEach(function (x) { alts.push({ k: x, w: 0.8 }); });
      if (!vocab[w] && !SYNMAP[w]) {
        if (w.length >= 2 && hasPrefix(w)) alts[0].prefix = true;
        else if (w.length >= 3) {
          var fx = correct(w);
          if (fx) { alts.push({ k: fx, w: 0.75 }); fixes.push(fx); if (SYNMAP[fx]) SYNMAP[fx].forEach(function (x) { alts.push({ k: x, w: 0.6 }); }); }
        }
      }
      parts.push({ alts: alts, label: toks[i] });
    }
    return { parts: parts, fixes: fixes };
  }
  function strength(alt, field) {
    if (field.indexOf(" " + alt.k + " ") > -1) return alt.w;
    if (alt.prefix && field.indexOf(" " + alt.k) > -1) return alt.w * 0.7;
    return 0;
  }
  function scoreEntry(e, parts, qkey, fkey, extra) {
    var total = 0, inTitle = 0, where = null;
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p], best = 0, bestField = null;
      if (part.code) {
        var n = e.it.n || "";
        if (n === part.code) best = W.n * (e.it.y === "Page" || e.it.y === "Topic" ? 1.6 : 1);
        else if (n.indexOf(part.code + ".") === 0) best = W.n * (e.it.y === "Page" ? 0.7 : 0.45);
        if (best) { total += best; continue; }
      }
      for (var a = 0; a < part.alts.length; a++) {
        for (var k in W) {
          if (k === "n" || !e.f[k]) continue;
          var s = strength(part.alts[a], e.f[k]) * W[k];
          if (s > best) { best = s; bestField = k; }
        }
      }
      if (!best) return null;
      if (bestField === "t") inTitle++;
      total += best;
    }
    if (inTitle === parts.length) total += 8;
    var tk = e.f.t.trim();
    if (tk === qkey.trim() || (fkey && tk === fkey.trim())) total += 30;
    else if ((qkey.trim().length > 2 && e.f.t.indexOf(qkey) > -1) || (fkey && fkey.split(" ").length > 3 && e.f.t.indexOf(fkey) > -1)) total += 12;
    // Short, focused titles win: how much of the title is the thing searched for.
    var alts = {};
    parts.forEach(function (p) { p.alts.forEach(function (a) { a.k.split(" ").forEach(function (w) { alts[w] = 1; }); }); });
    var tw = tk.split(" ").filter(function (w) { return !STOP[w]; });
    if (tw.length) total += 6 * tw.filter(function (w) { return alts[w]; }).length / tw.length;
    total *= e.it.y === "Topic" ? 0.9 : 1;
    (extra || []).forEach(function (w) { if (e.f.t.indexOf(" " + w + " ") > -1) total += 3; });
    return total;
  }

  // Snippet: the best section (overviews) or text field, around the first matching word.
  function rx(parts) {
    var terms = [];
    parts.forEach(function (p) { p.alts.forEach(function (a) { if (a.w >= 0.6) terms.push(a.k); }); });
    terms = terms.filter(function (t) { return t.length > 1; }).map(function (t) {
      return t.split(" ").map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("[^a-z0-9]+");
    });
    if (!terms.length) return null;
    terms.sort(function (a, b) { return b.length - a.length; });
    return new RegExp("\\b(" + terms.join("|") + ")[a-z]*", "gi");
  }
  function mark(text, re) {
    if (!re) return esc(text);
    var out = "", last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(text))) { out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>"; last = m.index + m[0].length; if (!m[0].length) re.lastIndex++; }
    return out + esc(text.slice(last));
  }
  function cut(text, re) {
    if (!text) return "";
    re.lastIndex = 0;
    var m = re ? re.exec(text) : null, at = m ? m.index : 0;
    var from = Math.max(0, at - 50), to = Math.min(text.length, at + 130);
    if (from > 0) { var sp = text.indexOf(" ", from); if (sp > -1 && sp < at) from = sp + 1; }
    if (to < text.length) { var sp2 = text.lastIndexOf(" ", to); if (sp2 > at) to = sp2; }
    return (from > 0 ? "…" : "") + text.slice(from, to) + (to < text.length ? "…" : "");
  }
  function snippet(e, parts, re) {
    var u = e.it.u, label = "", text = "";
    if (e.secs.length) {
      var best = null, bs = 0;
      e.secs.forEach(function (s) {
        var sc = 0;
        parts.forEach(function (p) { p.alts.forEach(function (a) { sc += strength(a, s.hk) * 3 + strength(a, s.xk); }); });
        if (s.id === "spec") sc *= 0.5;
        if (sc > bs) { bs = sc; best = s; }
      });
      if (best) { u += "#" + best.id; label = best.h; text = best.x; }
    }
    if (!text) {
      var fields = [["b", e.it.b], ["d", e.it.d], ["q", e.it.q]];
      for (var i = 0; i < fields.length && !text; i++) {
        var f = e.f[fields[i][0]];
        if (f && parts.some(function (p) { return p.alts.some(function (a) { return strength(a, f) > 0; }); })) text = fields[i][1];
      }
      if (!text) text = e.it.b || "";
    }
    return { u: u, label: label, html: mark(cut(text, re || /$^/g), re) };
  }

  var TYPE_ICON = {
    "Key points": '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    Page: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    Topic: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    KS3: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5"/>',
    Theme: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
  };

  // The best matches for q (null if there is nothing to search for).
  // KS3 / KS4 filter (big buttons on the search page and in the header results). The choice is remembered.
  var LEVELS = [["all", "All"], ["ks3", "KS3"], ["ks4", "KS4"]], level = "all";
  try { level = localStorage.getItem("mbz-searchlevel") || "all"; } catch (e) {}
  if (!LEVELS.some(function (l) { return l[0] === level; })) level = "all";
  function levelOf(it) { return it.l || (it.y === "KS3" ? "ks3" : "ks4"); }
  function levelName() { return level === "ks3" ? "KS3" : level === "ks4" ? "KS4" : ""; }
  function levelBar(cls) {
    return '<div class="' + cls + '" role="group" aria-label="Show results from">' + LEVELS.map(function (l) {
      return '<button type="button" class="lvbtn" data-level="' + l[0] + '" aria-pressed="' + (l[0] === level) + '">' + l[1] + "</button>";
    }).join("") + "</div>";
  }
  var levelHooks = [];
  function setLevel(v) {
    level = v;
    try { localStorage.setItem("mbz-searchlevel", v); } catch (e) {}
    document.querySelectorAll(".lvbtn").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-level") === v)); });
    levelHooks.forEach(function (f) { f(); });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".lvbtn");
    if (b) setLevel(b.getAttribute("data-level"));
  });

  function find(q, max) {
    var pq = parse(q);
    if (!pq.parts.length) return null;
    var pool = level === "all" ? index : index.filter(function (e) { return levelOf(e.it) === level; });
    var qkey = key(words(q).filter(function (w) { return !STOP[w]; }).join(" ") || q), fkey = key(q);
    var extra = words(q).filter(function (w) { return STOP[w] && w.length > 2; });
    // Leave out words that aren't on the site at all (e.g. "representation"), so the other words still work.
    if (pq.parts.length > 1) {
      var keep = pq.parts.filter(function (p) { return pool.some(function (e) { return scoreEntry(e, [p], " "); }); });
      if (keep.length && keep.length < pq.parts.length) {
        pq.skipped = pq.parts.filter(function (p) { return keep.indexOf(p) < 0; }).map(function (p) { return p.label; });
        pq.parts = keep;
      }
    }
    var hits = [];
    pool.forEach(function (e) { var s = scoreEntry(e, pq.parts, qkey, fkey, extra); if (s) hits.push({ e: e, s: s }); });
    var loose = false;
    if (hits.length < 5 && pq.parts.length > 1) {
      // Not enough pages have every word: add the closest ones underneath.
      loose = !hits.length;
      var seen = {};
      hits.forEach(function (h) { seen[h.e.i] = 1; h.s += 1000; });
      pool.forEach(function (e) {
        if (seen[e.i]) return;
        var s = 0, got = 0;
        pq.parts.forEach(function (p) { var v = scoreEntry(e, [p], " "); if (v) { s += v; got++; } });
        if (got) hits.push({ e: e, s: s * got / pq.parts.length });
      });
    }
    hits.sort(function (a, b) { return b.s - a.s || a.e.i - b.e.i; });
    return { hits: hits.slice(0, max), pq: pq, re: rx(pq.parts), loose: loose };
  }
  function icon(y) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + TYPE_ICON[y] + "</svg>"; }

  var sc = document.querySelector("script[data-build]"), build = sc ? sc.getAttribute("data-build") : "";
  var loading = null;
  function load() {
    if (!loading) loading = fetch("/assets/search.json?v=" + build).then(function (r) { return r.json(); }).then(prep);
    return loading;
  }

  // The search page: /search/?q=binary
  if (list) (function () {
    function run() {
      var q = input.value.trim();
      try { history.replaceState(null, "", q ? "?q=" + encodeURIComponent(q) : location.pathname); } catch (e) {}
      if (tries) tries.hidden = !!q;
      if (!q) { list.innerHTML = ""; status.textContent = "Type a word to find topics, pages and key points."; return; }
      if (!index) { status.textContent = "Loading…"; return; }
      var f = find(q, 20);
      if (!f) { list.innerHTML = ""; status.textContent = "Type a word to find topics, pages and key points."; return; }
      var hits = f.hits, pq = f.pq, re = f.re;
      var ln = levelName();
      var msg = hits.length ? (hits.length === 20 ? "Best 20 matches" : hits.length + (hits.length === 1 ? " match" : " matches")) + (ln ? " in " + ln : "") :
        ln ? "Nothing found in " + ln + ". Tap All to search everything, or try one of these:" : "Nothing found. Try a different word, or one of these:";
      if (hits.length && pq.fixes.length) msg = "Showing results for “" + pq.fixes.join(", ") + "”. " + msg;
      if (f.loose && hits.length) msg = "No page has all of those words, so here are the closest. " + msg;
      if (hits.length && pq.skipped) msg = "Left out “" + pq.skipped.join(", ") + "” (not used on the site). " + msg;
      status.textContent = msg;
      if (tries && !hits.length) tries.hidden = false;
      list.innerHTML = hits.map(function (h, n) {
        var it = h.e.it, sn = snippet(h.e, pq.parts, re);
        var code = it.n ? '<span class="rcode">' + esc(it.n) + "</span>" : "";
        return '<li><a class="result' + (n === 0 ? " top" : "") + '" href="' + esc(sn.u) + '">' +
          '<span class="rtype">' + icon(it.y) + it.y + "</span>" +
          '<span class="rt">' + mark(it.t, re) + "</span>" +
          '<span class="rc">' + code + esc(it.c) + (sn.label ? " · Section: " + esc(sn.label) : "") + "</span>" +
          (sn.html ? '<span class="rs">' + sn.html + "</span>" : "") + "</a></li>";
      }).join("");
    }
    var timer = null;
    form.insertAdjacentHTML("afterend", levelBar("lvbar"));
    levelHooks.push(function () { if (index) run(); });
    form.addEventListener("submit", function (ev) { ev.preventDefault(); run(); });
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 120); });
    var q0 = new URLSearchParams(location.search).get("q");
    if (q0) input.value = q0;
    input.focus();
    load().then(run).catch(function () { status.textContent = "Search couldn't load. Try refreshing the page."; });
  })();

  // The search box at the top of every page: the best matches show right under it as you type.
  // Down arrow moves into the results, Escape closes them, Enter opens the full search page.
  if (hs) (function () {
    var top = hs.closest(".top") || document.body, hq = document.getElementById("hsq"), panel = document.getElementById("hspanel"),
      res = document.getElementById("hsres"), st = document.getElementById("hsstatus"), all = document.getElementById("hsall"),
      btn = document.getElementById("hsbtn"), timer = null, failed = false;
    panel.insertAdjacentHTML("afterbegin", levelBar("lvbar small"));
    levelHooks.push(function () { if (!panel.hidden && hq.value.trim()) { hrun(); hq.focus(); } });
    function show(o) { panel.hidden = !o; }
    function opened() { return top.classList.contains("sopen"); }
    function openRow() { top.classList.add("sopen"); btn.setAttribute("aria-expanded", "true"); hq.focus(); if (hq.value.trim()) hrun(); }
    function closeRow(focus) { top.classList.remove("sopen"); btn.setAttribute("aria-expanded", "false"); show(false); if (focus) btn.focus(); }
    function hrun() {
      var q = hq.value.trim();
      if (!q) { show(false); res.innerHTML = ""; return; }
      all.href = "/search/?q=" + encodeURIComponent(q);
      all.lastChild.textContent = "See all results for “" + q + "”";
      if (!index) {
        res.innerHTML = "";
        st.textContent = failed ? "Search couldn't load. Try refreshing the page." : "Loading…";
        show(true);
        if (!failed) load().then(hrun, function () { failed = true; hrun(); });
        return;
      }
      var f = find(q, 6), hits = f ? f.hits : [];
      st.textContent = !hits.length ? (levelName() ? "Nothing found in " + levelName() + ". Tap All to search everything." : "Nothing found. Try a different word, such as RAM or SQL.") :
        f.pq.fixes.length ? "Showing results for “" + f.pq.fixes.join(", ") + "”." :
        f.pq.skipped ? "Left out “" + f.pq.skipped.join(", ") + "” (not used on the site)." : "";
      res.innerHTML = hits.map(function (h) {
        var it = h.e.it, sn = snippet(h.e, f.pq.parts, f.re), where = it.c;
        if (it.n && where.indexOf(it.n + " ") === 0) where = where.slice(it.n.length + 1);
        if (sn.label) where = sn.label;
        return '<li><a class="hsr" href="' + esc(sn.u) + '"><span class="ib">' + icon(it.y) + '</span><span class="hst"><b>' + mark(it.t, f.re) + "</b>" +
          '<span class="hsw">' + (it.n ? '<span class="rcode">' + esc(it.n) + "</span>" : "") + esc(where) + "</span></span></a></li>";
      }).join("");
      show(true);
    }
    hq.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(hrun, 120); });
    hq.addEventListener("focus", function () { if (!failed) load().catch(function () { failed = true; }); });
    hq.addEventListener("click", function () { if (hq.value.trim() && panel.hidden) hrun(); });
    hq.form.addEventListener("submit", function (ev) { if (!hq.value.trim()) ev.preventDefault(); });
    hq.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown" && !panel.hidden) { var a = panel.querySelector("a.hsr") || all; ev.preventDefault(); a.focus(); }
      else if (ev.key === "Escape") { if (!panel.hidden) { ev.preventDefault(); show(false); } else if (opened()) closeRow(true); }
    });
    panel.addEventListener("keydown", function (ev) {
      var links = Array.prototype.slice.call(panel.querySelectorAll("a")), i = links.indexOf(document.activeElement);
      if (ev.key === "ArrowDown" && i > -1) { ev.preventDefault(); (links[i + 1] || links[i]).focus(); }
      else if (ev.key === "ArrowUp" && i > -1) { ev.preventDefault(); (i ? links[i - 1] : hq).focus(); }
      else if (ev.key === "Escape") { ev.preventDefault(); show(false); hq.focus(); }
    });
    panel.addEventListener("click", function (ev) { if (ev.target.closest("a")) { show(false); if (opened()) closeRow(false); } });
    btn.addEventListener("click", function () { if (opened()) closeRow(true); else openRow(); });
    document.addEventListener("click", function (ev) {
      if (hs.contains(ev.target) || btn.contains(ev.target)) return;
      show(false);
      if (opened()) closeRow(false);
    });
  })();
})();

// Header: if the links, search box and buttons don't fit on one line (small screen, big text or wide spacing),
// move Home, Study, Revise and Play to a row of buttons under the bar, then turn the search box into a button.
(function () {
  var top = document.querySelector(".top"), bar = top && top.querySelector(".topbar");
  if (!bar) return;
  var brand = bar.querySelector(".brand"), tools = bar.querySelector(".tools");
  function mid(el) { var r = el.getBoundingClientRect(); return r.top + r.height / 2; }
  // Fits: nothing sticks out sideways, and the buttons on the right are on the same line as the logo.
  function fits() { return bar.scrollWidth <= bar.clientWidth + 1 && (!brand || !tools || Math.abs(mid(brand) - mid(tools)) < 8); }
  function fit() {
    top.classList.remove("compact", "tiny");
    if (!fits()) { top.classList.add("tiny"); if (!fits()) top.classList.add("compact"); }   // look C: search becomes a button first, then the tabs move to the bottom bar
    if (!top.classList.contains("tiny") && top.classList.contains("sopen") && getComputedStyle(document.getElementById("hsbtn")).display === "none") top.classList.remove("sopen");
  }
  fit();
  window.addEventListener("resize", fit);
  if (window.MutationObserver) new MutationObserver(fit).observe(document.documentElement, { attributes: true, attributeFilter: ["data-size", "data-spacing", "data-font", "class"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// Home page: the Settings card opens the settings panel at the top of the page.
document.querySelectorAll("[data-open-settings]").forEach(function (b) {
  b.addEventListener("click", function (ev) {
    var s = document.getElementById("setbtn");
    if (!s) return;
    ev.stopPropagation();
    window.scrollTo(0, 0);
    if (document.getElementById("setpanel").hidden) s.click();
    s.focus();
  });
});

// Carry on where you left off: remember the last overview or page read on this device,
// and offer it on the home page.
(function () {
  var p = location.pathname;
  if (/^\/gcse\/[^\/]+\/\d\.\d\.\d\/$/.test(p)) {
    var h = document.querySelector("main h1"), code = p.split("/")[3];
    try { localStorage.setItem("mbz-last", JSON.stringify({ u: p, t: code + " " + (h ? h.textContent.trim() : ""), k: "" })); } catch (e) {}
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

// ---- Interactive diagrams -------------------------------------------------
function mbzIcon(d) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
var MBZ_LEFT = '<path d="M19 12H5M11 6l-6 6 6 6"/>', MBZ_RIGHT = '<path d="M5 12h14M13 6l6 6-6 6"/>', MBZ_AGAIN = '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>';

// Step-through diagram: <div data-stepper> with an svg whose parts have data-at="1 2" (highlighted on
// those steps) or data-from="3" (appear from step 3), a list of captions <ol class="stepcaps">,
// and optional moving dots <circle class="pkt" data-path="1:x,y 2:x,y">.
(function () {
  document.querySelectorAll("[data-stepper]").forEach(function (box) {
    var caps = box.querySelectorAll(".stepcaps > li"), n = caps.length, cur = 1;
    caps.forEach(function (li, i) { li.setAttribute("data-n", i + 1); li.innerHTML = "<span>" + li.innerHTML + "</span>"; });
    var bar = document.createElement("div");
    bar.className = "stepbar";
    bar.innerHTML = '<button type="button" class="stepbtn" data-go="-1">' + mbzIcon(MBZ_LEFT) + '<span>Back</span></button>' +
      '<span class="stepcount" aria-live="polite"></span>' +
      '<button type="button" class="stepbtn main" data-go="1"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + "</button>";
    box.appendChild(bar);
    var back = bar.querySelector('[data-go="-1"]'), next = bar.querySelector('[data-go="1"]'), count = bar.querySelector(".stepcount");
    function has(list, k) { return (" " + list + " ").indexOf(" " + k + " ") > -1; }
    function show() {
      caps.forEach(function (li, i) { li.hidden = i !== cur - 1; });
      box.querySelectorAll("[data-at]").forEach(function (el) { el.classList.toggle("on", has(el.getAttribute("data-at"), cur)); });
      box.querySelectorAll("[data-from]").forEach(function (el) { el.classList.toggle("notyet", cur < +el.getAttribute("data-from")); });
      box.querySelectorAll("[data-path]").forEach(function (el) {
        var spots = {}, last = null;
        el.getAttribute("data-path").split(" ").forEach(function (p) { var a = p.split(":"); spots[a[0]] = a[1]; });
        for (var s = 1; s <= cur; s++) if (spots[s]) last = spots[s];
        if (!last) return;
        var xy = last.split(",");
        el.style.transform = "translate(" + xy[0] + "px," + xy[1] + "px)";
      });
      count.textContent = "Step " + cur + " of " + n;
      back.disabled = cur === 1;
      next.innerHTML = cur === n ? mbzIcon(MBZ_AGAIN) + "<span>Start again</span>" : "<span>Next</span>" + mbzIcon(MBZ_RIGHT);
    }
    bar.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b || b.disabled) return;
      cur = +b.getAttribute("data-go") > 0 ? (cur === n ? 1 : cur + 1) : Math.max(1, cur - 1);
      show();
    });
    show();
  });
})();

// Tap to explore: <div data-explore> svg parts <g class="hs" data-key="switch" aria-label="Switch">,
// and panels <div class="hsinfo" data-for="switch">. data-for="" is shown before anything is picked.
// Add data-no to a part that is a wrong answer (e.g. "not embedded"): it shows red instead of green.
(function () {
  document.querySelectorAll("[data-explore]").forEach(function (box) {
    var parts = box.querySelectorAll(".hs"), seen = {}, total = 0;
    var keys = {};
    parts.forEach(function (g) { keys[g.getAttribute("data-key")] = 1; if (g.hasAttribute("data-no")) g.classList.add("no"); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); });
    total = Object.keys(keys).length;
    box.querySelectorAll(".hs.no").forEach(function (g) { var p = box.querySelector('.hsinfo[data-for="' + g.getAttribute("data-key") + '"]'); if (p) p.classList.add("no"); });
    var tally = box.querySelector(".hstally");
    function pick(k) {
      parts.forEach(function (g) { var on = g.getAttribute("data-key") === k; g.classList.toggle("sel", on); g.setAttribute("aria-pressed", on ? "true" : "false"); });
      box.querySelectorAll(".hsinfo").forEach(function (p) { p.hidden = p.getAttribute("data-for") !== k; });
      if (k) { seen[k] = 1; parts.forEach(function (g) { if (seen[g.getAttribute("data-key")]) g.classList.add("seen"); }); }
      if (tally) tally.textContent = Object.keys(seen).length === total ? "You've found all " + total + ". Nice work." : Object.keys(seen).length + " of " + total + " found";
    }
    parts.forEach(function (g) {
      g.addEventListener("click", function () { pick(g.getAttribute("data-key")); });
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(g.getAttribute("data-key")); } });
    });
    pick("");
  });
})();

// Sort it: <div data-sort data-opts="LAN|WAN"><ul><li data-a="LAN" data-why="...">label</li>..</ul></div>
// Shown as a deck (Zack, 2026-12-09: the long list wasted the page): one card at a time, tap an answer,
// read why, then Next. Sorted cards collect in a small pile under each answer.
(function () {
  document.querySelectorAll("[data-sort]").forEach(function (box) {
    var opts = box.getAttribute("data-opts").split("|"), items = [].slice.call(box.querySelectorAll("li[data-a]"));
    var deck = items.length > 2, cur = 0;
    var score = document.createElement("p");
    score.className = "sortscore";
    score.setAttribute("aria-live", "polite");
    var piles = document.createElement("div");
    if (deck) {
      box.classList.add("deck");
      piles.className = "piles";
      piles.innerHTML = opts.map(function (o) { return '<div class="pile"><p class="pileh">' + o + '</p><ul></ul></div>'; }).join("");
      box.appendChild(piles);
      // room for every card in either pile, so the piles never grow
      piles.querySelectorAll(".pile ul").forEach(function (u) { u.style.height = (items.length * 0.55 + 2.6) + "em"; });
    }
    box.appendChild(score);
    function show() {
      if (!deck) return;
      items.forEach(function (li, i) { li.classList.toggle("cur", i === cur); });
    }
    function tally() {
      var done = items.filter(function (li) { return li.classList.contains("right") || li.classList.contains("wrong"); }).length,
          right = items.filter(function (li) { return li.classList.contains("right"); }).length;
      var dots = deck ? '<span class="sdots" aria-hidden="true">' + items.map(function (li, i) {
        return '<i class="' + (li.classList.contains("right") ? "r" : li.classList.contains("wrong") ? "w" : i === cur ? "c" : "") + '"></i>';
      }).join("") + "</span>" : "";
      var finished = done === items.length;
      score.innerHTML = !finished ? dots + "Card " + Math.min(cur + 1, items.length) + " of " + items.length :
        dots + "<b>" + right + " out of " + items.length + "</b>" + (right === items.length ? ". All correct!" : ". Check the ones in red, then try again.") +
        ' <button type="button" class="stepbtn again">' + mbzIcon(MBZ_AGAIN) + "<span>Try again</span></button>";
      if (!deck) score.innerHTML = done < items.length ? done + " of " + items.length + " done" : score.innerHTML;
    }
    items.forEach(function (li) {
      var label = li.innerHTML;
      li.innerHTML = '<span class="sl">' + label + '</span><span class="sbtns">' +
        opts.map(function (o) { return '<button type="button" data-o="' + o + '">' + o + "</button>"; }).join("") +
        '</span><span class="sfb"></span>' + (deck ? '<button type="button" class="btn snext"><span>Next card</span></button>' : "");
      li.addEventListener("click", function (ev) {
        if (ev.target.closest(".snext")) { cur++; show(); tally(); var nx = items[cur] && items[cur].querySelector("button[data-o]"); if (nx) nx.focus(); return; }
        var b = ev.target.closest("button[data-o]");
        if (!b || li.classList.contains("right") || li.classList.contains("wrong")) return;
        var ok = b.getAttribute("data-o") === li.getAttribute("data-a");
        li.classList.add(ok ? "right" : "wrong");
        b.classList.add("picked");
        li.querySelectorAll("button[data-o]").forEach(function (x) { x.disabled = true; if (x.getAttribute("data-o") === li.getAttribute("data-a")) x.classList.add("answer"); });
        li.querySelector(".sfb").textContent = (ok ? "Yes! " : "Not quite. The answer is " + li.getAttribute("data-a") + ". ") + (li.getAttribute("data-why") || "");
        if (deck) {
          var pile = piles.querySelectorAll(".pile ul")[opts.indexOf(li.getAttribute("data-a"))];
          var chip = document.createElement("li");
          chip.className = ok ? "right" : "wrong";
          chip.textContent = li.querySelector(".sl").textContent;
          chip.style.top = (pile.children.length * 0.55 + 0.4) + "em";   // cards stack like a real pile
          pile.appendChild(chip);
          var nb = li.querySelector(".snext");
          if (cur + 1 < items.length) nb.focus(); else nb.classList.add("last");   // the last card stays, with the score under it
        }
        tally();
      });
    });
    box.addEventListener("click", function (ev) {
      if (!ev.target.closest(".again")) return;
      items.forEach(function (li) {
        li.classList.remove("right", "wrong");
        li.querySelector(".sfb").textContent = "";
        li.querySelectorAll("button[data-o]").forEach(function (x) { x.disabled = false; x.classList.remove("picked", "answer"); });
      });
      piles.querySelectorAll(".pile ul").forEach(function (u) { u.innerHTML = ""; });
      cur = 0; show(); tally();
    });
    show(); tally();
  });
})();

// Tap to reveal: <button class="reveal"><span class="rq">question</span><span class="ra">answer</span></button>
(function () {
  document.querySelectorAll(".reveal").forEach(function (b) {
    b.setAttribute("aria-expanded", "false");
    var hint = document.createElement("span");
    hint.className = "rhint";
    hint.textContent = "Tap to see";
    b.insertBefore(hint, b.querySelector(".ra"));
    b.addEventListener("click", function () { b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") === "true" ? "false" : "true"); });
  });
})();

// Network speed simulator: <div data-speed></div>
(function () {
  document.querySelectorAll("[data-speed]").forEach(function (box, n) {
    var id = "spd" + n;
    var BW = [[10, "10 Mbps"], [100, "100 Mbps"], [1000, "1 Gbps"]];
    var LINK = [[1, "Cable"], [0.55, "Wi-Fi, same room"], [0.2, "Wi-Fi, through walls"]];
    function seg(name, list, def) {
      return '<div class="seg" role="radiogroup">' + list.map(function (o, i) {
        return '<label><input type="radio" name="' + id + name + '" value="' + i + '"' + (i === def ? " checked" : "") + "><span>" + o[1] + "</span></label>";
      }).join("") + "</div>";
    }
    box.innerHTML =
      '<div class="spdctl"><div class="spdrow"><span class="spdl">Bandwidth of the connection</span>' + seg("b", BW, 1) + "</div>" +
      '<div class="spdrow"><span class="spdl">How the device connects</span>' + seg("l", LINK, 0) + "</div>" +
      '<div class="spdrow"><label class="spdl" for="' + id + 'd">Devices sharing it: <b class="spdn">4</b></label>' +
      '<input type="range" id="' + id + 'd" min="1" max="30" value="4"></div></div>' +
      '<div class="spdout" aria-live="polite"><div class="spdpic"></div>' +
      '<div class="spdnums"><div><span class="spdbig"></span><span class="muted small">for each device</span></div>' +
      '<div><span class="spdbig spdt"></span><span class="muted small">to download a 5 GB game</span></div></div>' +
      '<div class="meter"><span></span></div><div class="spdwhy"></div></div>';
    var range = box.querySelector("input[type=range]");
    function val(name) { var c = box.querySelector('input[name="' + id + name + '"]:checked'); return +c.value; }
    function fmtTime(s) {
      if (s < 60) return Math.max(1, Math.round(s)) + " seconds";
      if (s < 3600) { var m = Math.round(s / 60); return m + (m === 1 ? " minute" : " minutes"); }
      var h = s / 3600; return (h < 10 ? Math.round(h * 10) / 10 : Math.round(h)) + " hours";
    }
    function draw() {
      var bw = BW[val("b")][0], link = LINK[val("l")][0], dev = +range.value;
      var per = bw / dev * link * (dev > 10 ? 0.85 : 1);   // more devices also means more collisions
      box.querySelector(".spdn").textContent = dev;
      box.querySelector(".spdbig").textContent = (per >= 10 ? Math.round(per) : Math.round(per * 10) / 10) + " Mbps";
      box.querySelector(".spdt").textContent = fmtTime(40000 / per);
      var pct = Math.max(4, Math.min(100, Math.log10(per * 10) / Math.log10(10000) * 100));
      var meter = box.querySelector(".meter span");
      meter.style.width = pct + "%";
      meter.className = per >= 20 ? "fast" : per >= 5 ? "ok" : "slow";
      meter.textContent = per >= 20 ? "Fast" : per >= 5 ? "OK" : "Slow";
      var why = [];
      if (dev >= 8) why.push("Lots of devices share the bandwidth");
      if (bw === 10) why.push("Low bandwidth: little data per second");
      if (link < 1) why.push(link < 0.5 ? "Walls and distance weaken the Wi-Fi (interference)" : "Wi-Fi is slower than a cable");
      box.querySelector(".spdwhy").innerHTML = '<ul class="pc">' + (why.length ? why.map(function (w) { return '<li class="con">' + w + "</li>"; }).join("") :
        '<li class="pro">Plenty of bandwidth, few devices and a cable</li>') + "</ul>";
      // picture: one pipe, split between the devices
      var w = 320, h = 120, pipeH = bw === 10 ? 12 : bw === 100 ? 26 : 44, cx = 120, out = "";
      var show = Math.min(dev, 12), gap = (h - 20) / Math.max(1, show - 1);
      out += '<rect class="pipe" x="8" y="' + (h / 2 - pipeH / 2) + '" width="' + (cx - 8) + '" height="' + pipeH + '" rx="' + Math.min(8, pipeH / 2) + '"/>';
      for (var i = 0; i < show; i++) {
        var y = show === 1 ? h / 2 : 10 + i * gap;
        var sw = Math.max(1.5, pipeH / show * link);
        out += '<path class="strm ' + (per >= 20 ? "fast" : per >= 5 ? "ok" : "slow") + '" d="M' + cx + " " + h / 2 + " C " + (cx + 60) + " " + h / 2 + ", " + (cx + 80) + " " + y + ", " + (w - 40) + " " + y + '" stroke-width="' + sw + '"' + (link < 1 ? ' stroke-dasharray="' + (link < 0.5 ? "3 6" : "8 4") + '"' : "") + "/>";
        out += '<circle class="devdot" cx="' + (w - 28) + '" cy="' + y + '" r="' + (show > 8 ? 5 : 8) + '"/>';
      }
      if (dev > show) out += '<text x="' + (w - 28) + '" y="' + (h + 14) + '" text-anchor="middle" class="mut" font-size="12">+' + (dev - show) + " more</text>";
      out += '<text x="' + (cx / 2 + 4) + '" y="' + (h / 2 + pipeH / 2 + 18) + '" text-anchor="middle" class="mut" font-size="12">' + BW[val("b")][1] + "</text>";
      box.querySelector(".spdpic").innerHTML = '<svg class="dia" viewBox="0 0 ' + w + " " + (h + 22) + '" role="img" aria-label="' + dev + ' devices sharing a ' + BW[val("b")][1] + ' connection">' + out + "</svg>";
    }
    box.addEventListener("input", draw);
    box.addEventListener("change", draw);
    draw();
  });
})();

// Break the network: <div data-topo> svg with nodes <g class="nd" data-id="sw" aria-label="Switch"> and
// cables <g class="ln" data-a="sw" data-b="pc1" aria-label="..."><line class="hit"/><line class="wire"/></g>.
// Tap to break or fix. Devices cut off from the rest go grey.
(function () {
  document.querySelectorAll("[data-topo]").forEach(function (box) {
    var nodes = box.querySelectorAll(".nd"), links = box.querySelectorAll(".ln"), status = box.querySelector(".topostatus");
    var hub = box.getAttribute("data-hub");
    [].forEach.call(nodes, function (el) { el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); });
    [].forEach.call(links, function (el) { el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); });
    function update() {
      var ok = {}, adj = {}, devs = [];
      nodes.forEach(function (el) { var id = el.getAttribute("data-id"); ok[id] = !el.classList.contains("broken"); adj[id] = []; if (id !== hub) devs.push(id); });
      links.forEach(function (el) {
        if (el.classList.contains("broken")) return;
        var a = el.getAttribute("data-a"), b = el.getAttribute("data-b");
        if (ok[a] && ok[b]) { adj[a].push(b); adj[b].push(a); }
      });
      // biggest group of working devices that can reach each other
      var comp = {}, best = [], c = 0;
      devs.forEach(function (d) {
        if (comp[d] != null || !ok[d]) return;
        var stack = [d], members = []; comp[d] = c;
        while (stack.length) { var x = stack.pop(); if (x !== hub) members.push(x); adj[x].forEach(function (y) { if (comp[y] == null) { comp[y] = c; stack.push(y); } }); }
        if (members.length > best.length) best = members;
        c++;
      });
      if (best.length < 2) best = [];
      var cut = 0;
      nodes.forEach(function (el) {
        var id = el.getAttribute("data-id"), off = id !== hub && best.indexOf(id) < 0;
        el.classList.toggle("off", off && ok[id]);
        if (off) cut++;
      });
      links.forEach(function (el) {
        var a = el.getAttribute("data-a"), b = el.getAttribute("data-b");
        var live = !el.classList.contains("broken") && ok[a] && ok[b] && (best.indexOf(a) > -1 || a === hub) && (best.indexOf(b) > -1 || b === hub);
        el.classList.toggle("dead", !live);
      });
      var anyBroken = box.querySelectorAll(".broken").length;
      var hubDown = hub && !ok[hub];
      var down = devs.filter(function (d) { return !ok[d]; }).length, cutOff = cut - down;
      status.className = "topostatus " + (cutOff === 0 && !hubDown ? "good" : best.length ? "part" : "bad");
      status.innerHTML = !anyBroken ? "Everything is working. Tap a cable or a device to break it." :
        hubDown ? "<b>The switch has failed.</b> No device can reach any other." :
        !best.length ? "<b>Nothing can connect.</b>" :
        cutOff === 0 && down === 0 ? "<b>Still working!</b> Data takes another route." :
        cutOff === 0 ? "The broken device is down, but <b>everything else still works.</b>" :
        "<b>" + cutOff + (cutOff === 1 ? " device is" : " devices are") + " cut off.</b> The rest still work.";
    }
    function toggle(el) { el.classList.toggle("broken"); el.setAttribute("aria-pressed", el.classList.contains("broken") ? "true" : "false"); update(); }
    box.addEventListener("click", function (ev) {
      var el = ev.target.closest(".nd, .ln");
      if (el && box.contains(el)) toggle(el);
      if (ev.target.closest(".toporeset")) { box.querySelectorAll(".broken").forEach(function (x) { x.classList.remove("broken"); x.setAttribute("aria-pressed", "false"); }); update(); }
    });
    box.addEventListener("keydown", function (ev) {
      var el = ev.target.closest(".nd, .ln");
      if (el && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); toggle(el); }
    });
    update();
  });
})();

// ---- More things to try (CPU, units, file sizes, images, sound, compression) ----
// A row of choice buttons, like the speed simulator's: list is [[value, label], ...].
function mbzSeg(name, list, def) {
  return '<div class="seg" role="radiogroup">' + list.map(function (o, i) {
    return '<label><input type="radio" name="' + name + '" value="' + i + '"' + (i === def ? " checked" : "") + "><span>" + o[1] + "</span></label>";
  }).join("") + "</div>";
}
function mbzPick(box, name) { var c = box.querySelector('input[name="' + name + '"]:checked'); return c ? +c.value : 0; }
function mbzNum(x) {
  if (x === 0) return "0";
  if (Math.abs(x) < 0.001) return x.toExponential(2).replace("e", " × 10^");
  return x.toLocaleString("en-GB", { maximumFractionDigits: 3 });
}
function mbzWhy(pros, cons) {
  return '<ul class="pc">' + pros.map(function (w) { return '<li class="pro">' + w + "</li>"; }).join("") +
    cons.map(function (w) { return '<li class="con">' + w + "</li>"; }).join("") + "</ul>";
}
var MBZ_STILL = document.documentElement.getAttribute("data-motion") === "reduce";   // the site's Reduce motion setting, not the computer's (school PCs switch animations off for everyone)

// CPU race: <div data-cpu></div>. Choose clock speed, cores and cache, run a program, see how long it takes.
(function () {
  document.querySelectorAll("[data-cpu]").forEach(function (box, n) {
    var id = "cpu" + n;
    var CLK = [[1, "1 GHz"], [2, "2 GHz"], [4, "4 GHz"]], CORES = [[1, "1 core"], [2, "2 cores"], [4, "4 cores"]];
    var CACHE = [[0.6, "Small"], [0.9, "Large"]], SPLIT = [[1, "Yes"], [0, "No"]];
    var best = null, timer = null;
    box.innerHTML =
      '<div class="spdrow"><span class="spdl">Clock speed</span>' + mbzSeg(id + "c", CLK, 0) + "</div>" +
      '<div class="spdrow"><span class="spdl">Number of cores</span>' + mbzSeg(id + "k", CORES, 0) + "</div>" +
      '<div class="spdrow"><span class="spdl">Cache size</span>' + mbzSeg(id + "m", CACHE, 0) + "</div>" +
      '<div class="spdrow"><span class="spdl">Can the program be split into parts that run at the same time?</span>' + mbzSeg(id + "s", SPLIT, 0) + "</div>" +
      '<button type="button" class="stepbtn main simgo">' + mbzIcon('<path d="M8 5l11 7-11 7z"/>') + "<span>Run the program</span></button>" +
      '<div class="spdout" aria-live="polite"><div class="lanes"></div><div class="spdnums"><div><span class="spdbig cput">Press Run</span><span class="muted small">to run the program</span></div>' +
      '<div><span class="spdbig cpub">None yet</span><span class="muted small">fastest so far</span></div></div><div class="spdwhy"></div></div>';
    function setup() {
      var k = CORES[mbzPick(box, id + "k")][0], split = SPLIT[mbzPick(box, id + "s")][0];
      var html = "";
      for (var i = 0; i < k; i++) {
        var idle = !split && i > 0;
        html += '<div class="lane' + (idle ? " idle" : "") + '"><span class="lname">Core ' + (i + 1) + '</span><span class="ltrack"><span class="lbar"></span></span><span class="lnote">' + (idle ? "Idle" : "") + "</span></div>";
      }
      box.querySelector(".lanes").innerHTML = html;
      box.querySelector(".cput").textContent = "Press Run";
      box.querySelector(".spdwhy").innerHTML = "";
    }
    function run() {
      var c = CLK[mbzPick(box, id + "c")][0], k = CORES[mbzPick(box, id + "k")][0], m = CACHE[mbzPick(box, id + "m")][0], split = SPLIT[mbzPick(box, id + "s")][0];
      var used = split ? k : 1, secs = 24 / (c * m * used);
      setup();
      var bars = box.querySelectorAll(".lane:not(.idle) .lbar"), ms = MBZ_STILL ? 0 : Math.min(4000, secs * 100);
      bars.forEach(function (b) { b.style.transition = "none"; b.style.width = "0"; void b.offsetWidth; b.style.transition = "width " + ms + "ms linear"; b.style.width = "100%"; });
      clearTimeout(timer);
      box.querySelector(".cput").textContent = "Running…";
      timer = setTimeout(function () {
        var t = (secs < 10 ? Math.round(secs * 10) / 10 : Math.round(secs)) + " seconds";
        box.querySelector(".cput").textContent = t;
        if (best === null || secs < best) { best = secs; box.querySelector(".cpub").textContent = t; }
        var pros = [], cons = [];
        (c >= 4 ? pros : c === 1 ? cons : []).push(c + " GHz: " + c + (c === 1 ? " billion cycles" : " billion cycles") + " every second");
        (m > 0.8 ? pros : cons).push(m > 0.8 ? "Large cache: less waiting for RAM" : "Small cache: the CPU often waits for RAM");
        if (k > 1) (split ? pros : cons).push(split ? k + " cores share the work" : "Only one core can help: this program can't be split");
        box.querySelector(".spdwhy").innerHTML = mbzWhy(pros, cons);
      }, ms + 50);
    }
    box.addEventListener("change", setup);
    box.querySelector(".simgo").addEventListener("click", run);
    setup();
  });
})();

// Unit converter: <div data-units></div>. Shows each step (× 1,000, × 8 ...) on the way.
(function () {
  var U = [["bits", 1], ["nibbles", 4], ["bytes", 8], ["KB", 8e3], ["MB", 8e6], ["GB", 8e9], ["TB", 8e12], ["PB", 8e15]];
  document.querySelectorAll("[data-units]").forEach(function (box, n) {
    var opts = function (def) { return U.map(function (u, i) { return '<option value="' + i + '"' + (i === def ? " selected" : "") + ">" + u[0] + "</option>"; }).join(""); };
    box.innerHTML = '<div class="unitrow"><input type="number" min="0" step="any" value="2" aria-label="Amount">' +
      '<select aria-label="From">' + opts(5) + '</select><span class="uto">to</span><select aria-label="To">' + opts(4) + "</select></div>" +
      '<p class="uans" aria-live="polite"></p><ol class="usteps"></ol>';
    var num = box.querySelector("input"), sel = box.querySelectorAll("select");
    function draw() {
      var v = parseFloat(num.value), a = +sel[0].value, b = +sel[1].value;
      if (isNaN(v)) { box.querySelector(".uans").textContent = "Type a number."; box.querySelector(".usteps").innerHTML = ""; return; }
      var steps = [], x = v, dir = b > a ? 1 : -1;
      for (var i = a; i !== b; i += dir) {
        var j = i + dir, f = dir < 0 ? U[i][1] / U[j][1] : U[j][1] / U[i][1], y = dir < 0 ? x * f : x / f;
        steps.push("<li>" + mbzNum(x) + " " + U[i][0] + ' <span class="op">' + (dir < 0 ? "× " : "÷ ") + mbzNum(f) + "</span> = <b>" + mbzNum(y) + " " + U[j][0] + "</b></li>");
        x = y;
      }
      box.querySelector(".uans").innerHTML = mbzNum(v) + " " + U[a][0] + " = <b>" + mbzNum(x) + " " + U[b][0] + "</b>";
      box.querySelector(".usteps").innerHTML = steps.length ? steps.join("") : "";
    }
    box.addEventListener("input", draw);
    box.addEventListener("change", draw);
    draw();
  });
})();

// File size calculator: <div data-fsize></div>. Image, sound or text, with the working shown.
(function () {
  var KINDS = [["image", "Image"], ["sound", "Sound"], ["text", "Text"]];
  var F = {
    image: [["Width (pixels)", 100], ["Height (pixels)", 50], ["Colour depth (bits)", 8]],
    sound: [["Sample rate (Hz)", 44100], ["Duration (seconds)", 10], ["Bit depth (bits)", 16]],
    text: [["Number of characters", 500], ["Bits per character", 8]]
  };
  document.querySelectorAll("[data-fsize]").forEach(function (box, n) {
    var id = "fs" + n;
    box.innerHTML = '<div class="spdrow"><span class="spdl">What kind of file?</span>' + mbzSeg(id, KINDS, 0) + '</div><div class="fsin"></div><ol class="usteps fsout" aria-live="polite"></ol>';
    function fields() {
      var k = KINDS[mbzPick(box, id)][0];
      box.querySelector(".fsin").innerHTML = F[k].map(function (f, i) {
        return '<label class="fsf"><span>' + f[0] + '</span><input type="number" min="0" step="any" value="' + f[1] + '" data-i="' + i + '"></label>';
      }).join("");
      draw();
    }
    function draw() {
      var k = KINDS[mbzPick(box, id)][0], v = [].map.call(box.querySelectorAll(".fsin input"), function (i) { return parseFloat(i.value) || 0; });
      var bits = v.reduce(function (a, b) { return a * b; }, 1), out = [];
      out.push("<li>" + v.map(mbzNum).join(" × ") + " = <b>" + mbzNum(bits) + " bits</b></li>");
      out.push("<li>" + mbzNum(bits) + ' bits <span class="op">÷ 8</span> = <b>' + mbzNum(bits / 8) + " bytes</b></li>");
      out.push("<li>" + mbzNum(bits / 8) + ' bytes <span class="op">÷ 1,000</span> = <b>' + mbzNum(bits / 8e3) + " KB</b></li>");
      if (bits / 8e3 >= 1000) out.push("<li>" + mbzNum(bits / 8e3) + ' KB <span class="op">÷ 1,000</span> = <b>' + mbzNum(bits / 8e6) + " MB</b></li>");
      box.querySelector(".fsout").innerHTML = out.join("");
    }
    box.addEventListener("change", function (ev) { if (ev.target.type === "radio") fields(); else draw(); });
    box.addEventListener("input", function (ev) { if (ev.target.type === "number") draw(); });
    fields();
  });
})();

// Binary shifts and hex for the place-value widget: <div data-binary data-shift> or <div data-binary data-hex>.
(function () {
  document.querySelectorAll("[data-binary][data-shift]").forEach(function (box) {
    var bar = document.createElement("div");
    bar.className = "stepbar shiftbar";
    bar.innerHTML = '<button type="button" class="stepbtn" data-s="-1">' + mbzIcon(MBZ_LEFT) + '<span>Shift left</span></button>' +
      '<button type="button" class="stepbtn" data-s="1"><span>Shift right</span>' + mbzIcon(MBZ_RIGHT) + "</button>";
    var msg = document.createElement("p");
    msg.className = "task shiftmsg";
    msg.setAttribute("aria-live", "polite");
    msg.textContent = "Make a number, then shift it.";
    box.appendChild(bar);
    box.appendChild(msg);
    bar.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      var bits = box.mbzBits.get(), before = parseInt(bits.join(""), 2), lost;
      if (+b.getAttribute("data-s") < 0) { lost = bits.shift(); bits.push(0); } else { lost = bits.pop(); bits.unshift(0); }
      box.mbzBits.set(bits);
      var after = parseInt(bits.join(""), 2), left = +b.getAttribute("data-s") < 0;
      msg.classList.toggle("done", !lost);
      msg.innerHTML = left ? (lost ? "A 1 fell off the left end, so " + before + " × 2 doesn't fit in 8 bits. Now it's " + after + "." : "Shift left: " + before + " × 2 = <b>" + after + "</b>") :
        (lost ? "A 1 fell off the right end, so it's rounded down: " + before + " ÷ 2 = <b>" + after + "</b> (not " + before / 2 + ")" : "Shift right: " + before + " ÷ 2 = <b>" + after + "</b>");
    });
  });
})();

// Pixel painter: <div data-pixels></div>. Paint an 8 × 8 image, change the colour depth, see the binary and the size.
(function () {
  var PAL = [["White", "#ffffff"], ["Black", "#1d2a30"], ["Red", "#d64545"], ["Blue", "#3a6fd8"], ["Yellow", "#f2c230"], ["Green", "#2e9e5b"], ["Purple", "#8e5bd0"], ["Orange", "#ee8a2e"]];
  var DEPTH = [[1, "1 bit"], [2, "2 bits"], [3, "3 bits"]];
  var START = "0001100000111100011111101111111111111111011111100011110000011000";
  document.querySelectorAll("[data-pixels]").forEach(function (box, n) {
    var id = "px" + n, img = START.split("").map(function (c) { return c === "1" ? 2 : 0; }), pen = 1, row = 0;
    box.innerHTML = '<div class="spdrow"><span class="spdl">Colour depth</span>' + mbzSeg(id, DEPTH, 1) + "</div>" +
      '<div class="pxwrap"><div class="pxgrid" role="grid" aria-label="8 by 8 image"></div><div class="pxside"><span class="spdl">Paint with</span><div class="pal"></div></div></div>' +
      '<div class="spdout" aria-live="polite"><p class="pxrow"></p><ol class="usteps pxsize"></ol></div>';
    var grid = box.querySelector(".pxgrid");
    for (var i = 0; i < 64; i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-i", i);
      grid.appendChild(b);
    }
    function depth() { return DEPTH[mbzPick(box, id)][0]; }
    function code(c, d) { var s = c.toString(2); while (s.length < d) s = "0" + s; return s; }
    function draw() {
      var d = depth(), cols = 1 << d;
      img = img.map(function (c) { return c < cols ? c : c % cols; });
      if (pen >= cols) pen = 1;
      box.querySelector(".pal").innerHTML = PAL.slice(0, cols).map(function (p, i) {
        return '<button type="button" class="sw' + (i === pen ? " on" : "") + '" data-c="' + i + '" aria-pressed="' + (i === pen) + '"><i style="background:' + p[1] + '"></i><span>' + p[0] + ' <code>' + code(i, d) + "</code></span></button>";
      }).join("");
      grid.querySelectorAll("button").forEach(function (b, i) {
        b.style.background = PAL[img[i]][1];
        b.setAttribute("aria-label", "Row " + (Math.floor(i / 8) + 1) + ", column " + (i % 8 + 1) + ": " + PAL[img[i]][0]);
        b.classList.toggle("inrow", Math.floor(i / 8) === row);
      });
      var bits = img.slice(row * 8, row * 8 + 8).map(function (c) { return code(c, d); });
      box.querySelector(".pxrow").innerHTML = "Row " + (row + 1) + " in binary: <code>" + bits.join(" ") + "</code>";
      box.querySelector(".pxsize").innerHTML = "<li>" + cols + " colours need <b>" + d + " bit" + (d > 1 ? "s" : "") + "</b> for each pixel</li>" +
        "<li>8 × 8 pixels × " + d + " = <b>" + 64 * d + " bits</b> = " + 8 * d + " bytes</li>";
    }
    grid.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      var i = +b.getAttribute("data-i");
      img[i] = img[i] === pen ? 0 : pen;
      row = Math.floor(i / 8);
      draw();
    });
    box.querySelector(".pal").addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (b) { pen = +b.getAttribute("data-c"); draw(); }
    });
    box.addEventListener("change", draw);
    draw();
  });
})();

// Sound sampler: <div data-sound></div>. Change the sample rate and bit depth, see how close the recording is.
(function () {
  var DEPTH = [[2, "2 bits"], [3, "3 bits"], [4, "4 bits"]];
  function wave(t) { return 0.62 * Math.sin(2 * Math.PI * 1.5 * t) + 0.28 * Math.sin(2 * Math.PI * 4.3 * t + 0.6); }
  document.querySelectorAll("[data-sound]").forEach(function (box, n) {
    var id = "snd" + n;
    box.innerHTML = '<div class="spdrow"><label class="spdl" for="' + id + 'r">Sample rate: <b class="sndr"></b></label><input type="range" id="' + id + 'r" min="4" max="40" value="10"></div>' +
      '<div class="spdrow"><span class="spdl">Bit depth</span>' + mbzSeg(id, DEPTH, 0) + "</div>" +
      '<div class="spdout" aria-live="polite"><div class="sndpic"></div><div class="meter"><span></span></div><ol class="usteps sndsize"></ol></div>';
    var range = box.querySelector("input[type=range]");
    function draw() {
      var rate = +range.value, d = DEPTH[mbzPick(box, id)][0], levels = 1 << d;
      var W = 320, H = 150, top = 12, bot = H - 12, y = function (v) { return top + (1 - (v + 1) / 2) * (bot - top); };
      var out = "", path = "", step = "", err = 0;
      for (var l = 0; l < levels && levels <= 16; l++) out += '<line class="lvl" x1="0" x2="' + W + '" y1="' + y(-1 + 2 * l / (levels - 1)) + '" y2="' + y(-1 + 2 * l / (levels - 1)) + '"/>';
      for (var px = 0; px <= W; px += 4) path += (px ? " L" : "M") + px + " " + y(wave(px / W)).toFixed(1);
      out += '<path class="orig" d="' + path + '"/>';
      var dx = W / rate;
      for (var s = 0; s < rate; s++) {
        var x = s * dx, v = wave(x / W), q = Math.round((v + 1) / 2 * (levels - 1)) / (levels - 1) * 2 - 1;
        step += (s ? " L" : "M") + x.toFixed(1) + " " + y(q).toFixed(1) + " L" + (x + dx).toFixed(1) + " " + y(q).toFixed(1);
        out += '<line class="stem" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y(0) + '" y2="' + y(q).toFixed(1) + '"/><circle class="smp" cx="' + x.toFixed(1) + '" cy="' + y(q).toFixed(1) + '" r="3.5"/>';
        for (var k = 0; k < 8; k++) err += Math.abs(wave((x + dx * k / 8) / W) - q);
      }
      out += '<path class="rec" d="' + step + '"/>';
      box.querySelector(".sndpic").innerHTML = '<svg class="dia" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="The sound wave, with ' + rate + ' samples each stored with ' + d + ' bits">' + out + "</svg>" +
        '<p class="sndkey muted small"><span class="ko"></span>Real sound <span class="kr"></span>What gets stored</p>';
      var match = Math.max(0, Math.min(100, Math.round(100 - err / (rate * 8) * 160)));
      var m = box.querySelector(".meter span");
      m.style.width = Math.max(18, match) + "%";
      m.className = match >= 75 ? "fast" : match >= 50 ? "ok" : "slow";
      m.textContent = match + "% like the real sound";
      var hz = rate * 1000;
      box.querySelector(".sndr").textContent = hz.toLocaleString("en-GB") + " samples a second";
      box.querySelector(".sndsize").innerHTML = "<li>10 seconds of sound: " + hz.toLocaleString("en-GB") + " × 10 × " + d + " = <b>" + (hz * 10 * d).toLocaleString("en-GB") + " bits</b></li>" +
        "<li>= <b>" + (hz * 10 * d / 8000).toLocaleString("en-GB") + " KB</b></li>";
    }
    box.addEventListener("input", draw);
    box.addEventListener("change", draw);
    draw();
  });
})();

// Hear it: <div data-hear data-src="song.mp3" data-credit="..."></div>. Play music at different bit depths and
// sample rates. "Play your own song" reads a file on this computer only; nothing is uploaded.
(function () {
  var RATES = [[44100, "44,100 Hz"], [22050, "22,050 Hz"], [11025, "11,025 Hz"], [5000, "5,000 Hz"], [2000, "2,000 Hz"]];
  var DEPTHS = [[16, "16 bits"], [8, "8 bits"], [4, "4 bits"], [2, "2 bits"], [1, "1 bit"]];
  var PLAY = '<path d="M8 5l11 7-11 7z"/>', STOP = '<rect x="6" y="6" width="12" height="12" rx="2"/>';
  var ctx = null, current = null;
  function audio() {
    if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; ctx = AC ? new AC() : null; }
    return ctx;
  }
  function norm(d) {
    var p = 0; for (var i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
    if (p > 0) for (i = 0; i < d.length; i++) d[i] = d[i] / p * 0.95;
    return d;
  }
  function squash(src, sr, rate, bits) {   // keep one sample in every (sr / rate), round each to 2^bits levels
    var out = new Float32Array(src.length), step = sr / rate, L = Math.pow(2, bits) - 1, hold = 0, next = 0;
    for (var i = 0; i < src.length; i++) {
      if (i >= next) { hold = Math.round((src[i] + 1) / 2 * L) / L * 2 - 1; next += step; }
      out[i] = hold;
    }
    return out;
  }
  document.querySelectorAll("[data-hear]").forEach(function (box, n) {
    var id = "hr" + n, credit = box.getAttribute("data-credit") || "";
    box.innerHTML = '<div class="hearbar"><button type="button" class="btn hearplay" aria-pressed="false">' + mbzIcon(PLAY) + "<span>Play</span></button>" +
      '<label class="btn ghost hearown">Play your own song<input type="file" accept="audio/*" hidden></label></div>' +
      '<p class="muted small hearname"></p>' +
      '<div class="spdrow"><span class="spdl">Bit depth</span>' + mbzSeg(id + "b", DEPTHS, 0) + "</div>" +
      '<div class="spdrow"><span class="spdl">Sample rate</span>' + mbzSeg(id + "r", RATES, 0) + "</div>" +
      '<div class="spdout" aria-live="polite"><div class="sndpic heardraw"></div><ol class="usteps hearsize"></ol></div>';
    var btn = box.querySelector(".hearplay"), name = box.querySelector(".hearname"), raw = null, sr = 44100;
    var me = { node: null, startedAt: 0, data: null };
    function settings() { return [RATES[mbzPick(box, id + "r")][0], DEPTHS[mbzPick(box, id + "b")][0]]; }
    function setBtn(on) {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.innerHTML = mbzIcon(on ? STOP : PLAY) + "<span>" + (on ? "Stop" : "Play") + "</span>";
    }
    function stop(keepBtn) {
      if (me.node) { try { me.node.stop(); } catch (err) {} me.node.disconnect(); me.node = null; }
      if (current === me) current = null;
      if (!keepBtn) setBtn(false);
    }
    me.stop = stop;
    function start(offset) {
      var c = audio(); if (!c || !raw) return;
      if (current && current !== me) current.stop();
      stop(true);
      var s = settings(), d = squash(raw, sr, s[0], s[1]), b = c.createBuffer(1, d.length, sr), g = c.createGain();
      b.getChannelData(0).set(d);
      g.gain.value = 0.35;
      me.node = c.createBufferSource(); me.node.buffer = b; me.node.loop = true;
      me.node.connect(g); g.connect(c.destination);
      offset = (offset || 0) % b.duration;
      me.node.start(0, offset); me.startedAt = c.currentTime - offset; current = me;
      setBtn(true);
    }
    function draw() {
      var s = settings(), rate = s[0], bits = s[1];
      if (raw) {   // a close-up of 5 milliseconds of the music
        var W = 320, H = 130, len = Math.round(sr * 0.005), from = 0, best = 0;
        for (var i = 0; i + len < Math.min(raw.length, sr * 2); i += 97) { var a = Math.abs(raw[i]); if (a > best) { best = a; from = i; } }
        from = Math.max(0, from - (len >> 1));
        var part = raw.subarray(from, from + len), q = squash(part, sr, rate, bits);
        var y = function (v) { return 10 + (1 - (v + 1) / 2) * (H - 20); }, po = "", pr = "";
        for (i = 0; i < len; i++) {
          var x = (i / (len - 1) * W).toFixed(1);
          po += (i ? " L" : "M") + x + " " + y(part[i]).toFixed(1);
          pr += (i ? " L" + x + " " + y(q[i - 1]).toFixed(1) + " L" : "M") + x + " " + y(q[i]).toFixed(1);
        }
        box.querySelector(".heardraw").innerHTML = '<svg class="dia" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="A close-up of 5 milliseconds of the music, stored with ' + bits + " bits at " + rate + ' samples a second"><path class="orig" d="' + po + '"/><path class="rec" d="' + pr + '"/></svg>' +
          '<p class="sndkey muted small"><span class="ko"></span>Real sound <span class="kr"></span>What gets stored (close-up of 5 milliseconds)</p>';
      }
      var bitsMin = rate * 60 * bits;
      box.querySelector(".hearsize").innerHTML = "<li>1 minute of sound: " + rate.toLocaleString("en-GB") + " × 60 × " + bits + " = <b>" + bitsMin.toLocaleString("en-GB") + " bits</b></li>" +
        "<li>÷ 8 = " + (bitsMin / 8).toLocaleString("en-GB") + " bytes = <b>" + (bitsMin / 8e6).toLocaleString("en-GB", { maximumFractionDigits: 2 }) + " MB</b></li>";
    }
    function ready(data, label) {
      raw = norm(data); name.innerHTML = label; draw();
    }
    function loadTune() {
      var c = audio(), src = box.getAttribute("data-src");
      if (!c || !src || !window.fetch) return;
      sr = c.sampleRate; btn.disabled = true; name.textContent = "Loading the song…";
      fetch(src).then(function (r) { return r.arrayBuffer(); }).then(decode)
        .then(function (d) { btn.disabled = false; ready(d, credit); }, function () { name.textContent = "The song would not load. Try Play your own song."; });
    }
    function decode(ab) {
      var c = audio(); sr = c.sampleRate;
      return new Promise(function (ok, bad) {
        c.decodeAudioData(ab, function (b) {
          var len = Math.min(b.length, b.sampleRate * 60), d = new Float32Array(len);
          for (var ch = 0; ch < b.numberOfChannels; ch++) { var cd = b.getChannelData(ch); for (var i = 0; i < len; i++) d[i] += cd[i] / b.numberOfChannels; }
          ok(d);
        }, bad);
      });
    }
    if (!audio()) { btn.disabled = true; name.textContent = "This browser can't play sound here."; }
    loadTune();
    btn.addEventListener("click", function () {
      var c = audio(); if (!c) return;
      if (c.state === "suspended") c.resume();
      if (me.node) stop(); else start(0);
    });
    box.querySelector(".hearown input").addEventListener("change", function () {
      var f = this.files && this.files[0]; if (!f || !audio()) return;
      stop(); name.textContent = "Loading your song…";
      f.arrayBuffer().then(decode).then(function (d) {
        btn.disabled = false;
        ready(d, "Playing: " + f.name.replace(/[<>&]/g, "") + " (first minute). It stays on this computer; nothing is uploaded.");
      }, function () { name.textContent = "Sorry, that file would not play. Try an MP3."; });
    });
    box.addEventListener("change", function (ev) {
      if (ev.target.type !== "radio") return;
      draw();
      if (me.node) start(audio().currentTime - me.startedAt);
    });
  });
})();

// Lossy squash: <div data-lossy></div>. Slide to compress a picture more; it gets smaller and blockier.
(function () {
  var W = 24, H = 16;
  function scene(x, y) {   // a little landscape: sky, sun, hills, a house
    var sky = [120 + y * 6, 180 + y * 3, 240], c = sky;
    if ((x - 18) * (x - 18) + (y - 4) * (y - 4) < 7) c = [250, 205, 60];
    var hill = 10 + Math.sin(x / 3.2) * 1.6;
    if (y > hill) c = [70 + (y - hill) * 6, 160 - (y - hill) * 6, 80];
    if (x >= 5 && x <= 10 && y >= 8 && y <= 12) c = [230, 225, 215];
    if (y >= 5 && y <= 7 && Math.abs(x - 7.5) <= (y - 4) * 1.2) c = [190, 70, 60];
    if (x === 7 && y >= 10 && y <= 12) c = [120, 80, 50];
    return c;
  }
  var LEVELS = [[1, "None"], [2, "A bit"], [4, "Lots"], [8, "Loads"]];
  document.querySelectorAll("[data-lossy]").forEach(function (box, n) {
    var id = "ls" + n;
    box.innerHTML = '<div class="spdrow"><span class="spdl">How much lossy compression?</span>' + mbzSeg(id, LEVELS, 0) + "</div>" +
      '<div class="spdout" aria-live="polite"><div class="lspic"></div><div class="spdnums"><div><span class="spdbig lssz"></span><span class="muted small">file size</span></div>' +
      '<div><span class="spdbig lsq"></span><span class="muted small">get the original back?</span></div></div></div>';
    function draw() {
      var b = LEVELS[mbzPick(box, id)][0], out = "";
      for (var by = 0; by < H; by += b) for (var bx = 0; bx < W; bx += b) {
        var sum = [0, 0, 0], cnt = 0;
        for (var y = by; y < Math.min(H, by + b); y++) for (var x = bx; x < Math.min(W, bx + b); x++) { var c = scene(x, y); sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; cnt++; }
        out += '<rect x="' + bx + '" y="' + by + '" width="' + b + '" height="' + b + '" fill="rgb(' + sum.map(function (s) { return Math.round(s / cnt); }).join(",") + ')"/>';
      }
      box.querySelector(".lspic").innerHTML = '<svg class="dia lsimg" viewBox="0 0 ' + W + " " + H + '" shape-rendering="crispEdges" role="img" aria-label="A picture of a house and hills' + (b > 1 ? ", blockier after compression" : "") + '">' + out + "</svg>";
      box.querySelector(".lssz").textContent = Math.round(1200 / (b * b) + (b > 1 ? 20 : 0)) + " KB";
      box.querySelector(".lsq").textContent = b > 1 ? "No, the detail is gone" : "It is the original";
    }
    box.addEventListener("change", draw);
    draw();
  });
})();

// ---- Security things to try (password cracker, SQL injection, Caesar cipher) ----
// How long to crack? <div data-crack></div>. Nothing typed is stored or sent anywhere.
(function () {
  var COMMON = ["password", "password1", "123456", "12345678", "123456789", "qwerty", "letmein", "football", "monkey", "dragon",
    "iloveyou", "admin", "welcome", "abc123", "111111", "sunshine", "princess", "liverpool", "arsenal", "chelsea", "qwerty123", "000000"];
  function span(s) {
    var y = s / 31557600;
    if (s < 1) return "Less than a second";
    if (s < 60) return Math.round(s) + " seconds";
    if (s < 3600) return Math.round(s / 60) + " minutes";
    if (s < 86400) return Math.round(s / 3600) + " hours";
    if (y < 1) return Math.round(s / 86400) + " days";
    if (y < 1000) return Math.round(y) + " years";
    if (y < 1e6) return Math.round(y / 1000) + " thousand years";
    if (y < 1e9) return Math.round(y / 1e6) + " million years";
    if (y < 1.4e10) return Math.round(y / 1e9) + " billion years";
    return "Longer than the universe has existed";
  }
  document.querySelectorAll("[data-crack]").forEach(function (box, n) {
    box.innerHTML = '<label class="spdl" for="crk' + n + '">Make up a password (never type a real one)</label>' +
      '<input class="crkin" id="crk' + n + '" type="text" value="tiger" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<div class="spdout" aria-live="polite"><div class="spdnums"><div><span class="spdbig crkt"></span><span class="muted small">to crack by brute force</span></div>' +
      '<div><span class="spdbig crkc"></span><span class="muted small">possible passwords</span></div></div><div class="meter"><span></span></div><div class="spdwhy"></div></div>';
    var input = box.querySelector("input");
    function draw() {
      var pw = input.value, len = pw.length, set = 0, pros = [], cons = [];
      var lo = /[a-z]/.test(pw), up = /[A-Z]/.test(pw), dg = /[0-9]/.test(pw), sy = /[^a-zA-Z0-9]/.test(pw);
      set = (lo ? 26 : 0) + (up ? 26 : 0) + (dg ? 10 : 0) + (sy ? 33 : 0);
      var combos = len ? Math.pow(set || 1, len) : 0, secs = combos / 2 / 1e10;
      var common = COMMON.indexOf(pw.toLowerCase()) > -1;
      if (common) secs = 0;
      box.querySelector(".crkt").textContent = !len ? "Type something" : common ? "Instantly" : span(secs);
      box.querySelector(".crkc").textContent = !len ? "0" : combos < 1e15 ? Math.round(combos).toLocaleString("en-GB") : "About 10^" + Math.round(Math.log10(combos));
      var score = common ? 0 : Math.max(0, Math.min(100, Math.log10(secs + 1) / 12 * 100));
      var m = box.querySelector(".meter span");
      m.style.width = Math.max(14, score) + "%";
      m.className = score >= 70 ? "fast" : score >= 35 ? "ok" : "slow";
      m.textContent = score >= 70 ? "Strong" : score >= 35 ? "OK" : "Weak";
      if (common) cons.push("A common password: a dictionary attack tries these first");
      (len >= 12 ? pros : cons).push(len + " characters" + (len >= 12 ? ": nice and long" : ": longer is much stronger"));
      [[lo, "lower case letters"], [up, "capital letters"], [dg, "numbers"], [sy, "symbols"]].forEach(function (k) { (k[0] ? pros : cons).push((k[0] ? "Has " : "No ") + k[1]); });
      box.querySelector(".spdwhy").innerHTML = mbzWhy(pros, cons) + '<p class="muted small">Based on a computer trying 10 billion guesses a second.</p>';
    }
    input.addEventListener("input", draw);
    draw();
  });
})();

// SQL injection: <div data-sqli></div>. A pretend login that builds its SQL from what you type.
(function () {
  var USERS = [["admin", "Gr8!Secret"], ["sam", "tiger99"]];
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  document.querySelectorAll("[data-sqli]").forEach(function (box, n) {
    box.innerHTML = '<div class="sqlform"><label class="fsf"><span>Username</span><input type="text" class="squ" value="sam" autocomplete="off" autocapitalize="off" spellcheck="false"></label>' +
      '<label class="fsf"><span>Password</span><input type="text" class="sqp" value="" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>' +
      '<label class="tick"><input type="checkbox" class="sqv"><span>Turn on input validation (the fix)</span></label>' +
      '<p class="spdl">The SQL the website builds:</p><pre class="sqlq"></pre>' +
      '<div class="stepbar"><button type="button" class="stepbtn sqtrick">Show me the trick</button><button type="button" class="stepbtn main sqgo">Log in</button></div>' +
      '<p class="task sqres" aria-live="polite">Try logging in as sam. You don\'t know the password…</p>';
    var u = box.querySelector(".squ"), p = box.querySelector(".sqp"), v = box.querySelector(".sqv");
    function query() {
      box.querySelector(".sqlq").innerHTML = "SELECT * FROM users\nWHERE username = '<mark>" + esc(u.value) + "</mark>'\nAND password = '<mark>" + esc(p.value) + "</mark>';";
    }
    function login() {
      var res = box.querySelector(".sqres"), all = u.value + p.value;
      res.classList.remove("done", "bad");
      if (v.checked && /['";]|--/.test(all)) { res.classList.add("done"); res.innerHTML = "<b>Blocked.</b> Validation rejected the quote marks and symbols, so the SQL code never reached the database."; return; }
      var always = /'\s*or\s*'?(\w+)'?\s*=\s*'?\1/i.test(p.value) || /'\s*or\s*'?(\w+)'?\s*=\s*'?\1/i.test(u.value);
      var comment = /'\s*(--|#)/.test(u.value);
      if (always || comment) {
        var who = comment ? (USERS.filter(function (x) { return u.value.toLowerCase().indexOf(x[0]) === 0; })[0] || USERS[0])[0] : USERS[0][0];
        res.classList.add("bad");
        res.innerHTML = "<b>Logged in as " + who + " without the password!</b> " + (comment ? "The -- turned the password check into a comment, so it was ignored." : "OR '1'='1' is always true, so the database matched every user and let you in as the first one, the admin.");
        return;
      }
      var ok = USERS.some(function (x) { return x[0] === u.value && x[1] === p.value; });
      if (ok) res.classList.add("done");
      res.innerHTML = ok ? "<b>Logged in.</b> That's the right password." : "<b>Wrong username or password.</b> Try the trick button to see how an attacker gets in.";
    }
    box.addEventListener("input", query);
    box.querySelector(".sqgo").addEventListener("click", login);
    box.querySelector(".sqtrick").addEventListener("click", function () { p.value = "' OR '1'='1"; query(); login(); });
    v.addEventListener("change", function () { if (p.value || u.value) login(); });
    query();
  });
})();

// Caesar cipher: <div data-caesar></div>. A very simple kind of encryption, to show the idea of a key.
(function () {
  var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function shift(text, k) {
    return text.toUpperCase().replace(/[A-Z]/g, function (c) { return A[(A.indexOf(c) + k + 26) % 26]; });
  }
  document.querySelectorAll("[data-caesar]").forEach(function (box, n) {
    var id = "cz" + n;
    box.innerHTML = '<label class="spdl" for="' + id + 'm">Message</label><input class="crkin" id="' + id + 'm" type="text" value="MEET ME AT NOON" autocomplete="off" spellcheck="false">' +
      '<div class="spdrow"><label class="spdl" for="' + id + 'k">Key: shift each letter by <b class="czk"></b></label><input type="range" id="' + id + 'k" min="1" max="25" value="3"></div>' +
      '<div class="czstrip" aria-hidden="true"></div>' +
      '<div class="spdout" aria-live="polite"><p class="spdl">Encrypted (what an attacker sees)</p><p class="czout"></p><p class="spdl">Decrypted with the key</p><p class="czback"></p></div>';
    var m = box.querySelector("input[type=text]"), k = box.querySelector("input[type=range]");
    function draw() {
      var key = +k.value, enc = shift(m.value, key);
      box.querySelector(".czk").textContent = key;
      box.querySelector(".czstrip").innerHTML = A.split("").map(function (c) { return "<span><b>" + c + "</b>" + shift(c, key) + "</span>"; }).join("");
      box.querySelector(".czout").textContent = enc;
      box.querySelector(".czback").textContent = shift(enc, -key);
    }
    box.addEventListener("input", draw);
    draw();
  });
})();

// Step-through code: <div class="trace" data-trace><script type="application/json">{code, cols, start, steps}</script></div>
// (built by tracer.py from real Python). Shows line numbers, the line running now, the variables and a trace table filling in.
(function () {
  var PLAY = '<path d="M8 5l11 7-11 7z"/>', PAUSE = '<path d="M8 5v14M16 5v14"/>';
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  document.querySelectorAll("[data-trace]").forEach(function (box) {
    var t;
    try { t = JSON.parse(box.querySelector("script").textContent); } catch (e) { return; }
    var n = t.steps.length, cur = 0, timer = null;   // cur = how many steps have run
    var vars = t.cols.filter(function (c) { return c !== "Output"; });
    box.innerHTML =
      '<p class="trhint">' + mbzIcon('<path d="M9 11V5a2 2 0 0 1 4 0v5"/><path d="M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L5 14a2 2 0 0 1 3.2-2.4L9 13"/>') +
      "<span>Press <b>Next</b> to run the code one line at a time, or <b>Play</b> to watch it.</span></p>" +
      '<div class="trgrid"><ol class="trcode">' + t.code.map(function (l) { return "<li><code>" + (esc(l) || " ") + "</code></li>"; }).join("") + "</ol>" +
      '<div class="trside"><p class="trsay" aria-live="polite"></p>' +
      (vars.length ? '<div class="trvars"></div>' : "") +
      '<div class="trout"><span class="spdl">Output</span><pre></pre></div></div></div>' +
      '<div class="trtab"><span class="spdl">Trace table</span><table class="tbl"><thead><tr>' + t.cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody></tbody></table></div>" +
      '<div class="stepbar"><button type="button" class="stepbtn" data-go="-1">' + mbzIcon(MBZ_LEFT) + '<span>Back</span></button>' +
      '<button type="button" class="stepbtn trplay">' + mbzIcon(PLAY) + "<span>Play</span></button>" +
      '<span class="stepcount"></span>' +
      '<button type="button" class="stepbtn main" data-go="1"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>";
    var lis = box.querySelectorAll(".trcode li"), say = box.querySelector(".trsay"), outp = box.querySelector(".trout pre");
    var tbody = box.querySelector("tbody"), varbox = box.querySelector(".trvars"), playBtn = box.querySelector(".trplay");
    var back = box.querySelector('[data-go="-1"]'), next = box.querySelector('[data-go="1"]'), count = box.querySelector(".stepcount");
    function draw() {
      var vals = {}, rows = [], out = [], last = cur ? t.steps[cur - 1] : null;
      Object.keys(t.start || {}).forEach(function (k) { vals[k] = t.start[k]; });
      if (Object.keys(t.start || {}).length) rows[0] = Object.assign({}, t.start);
      for (var i = 0; i < cur; i++) {
        var s = t.steps[i];
        rows[s.r] = rows[s.r] || {};
        Object.keys(s.set).forEach(function (k) { vals[k] = s.set[k]; rows[s.r][k] = s.set[k]; });
        if (s.out !== null) { out.push(s.out); rows[s.r].Output = (rows[s.r].Output ? rows[s.r].Output + " " : "") + s.out; }
      }
      lis.forEach(function (li, i) { li.classList.toggle("cur", !!last && last.l === i + 1); });
      say.innerHTML = last ? esc(last.say) : "The program hasn't started yet. Press <b>Next</b>.";
      if (varbox) varbox.innerHTML = vars.map(function (k) {
        var fresh = last && k in last.set;
        return '<span class="trv' + (fresh ? " fresh" : "") + (k in vals ? "" : " unset") + '"><b>' + esc(k) + "</b>" + (k in vals ? esc(vals[k]) : "–") + "</span>";
      }).join("");
      outp.textContent = out.join("\n");
      tbody.innerHTML = rows.map(function (r, ri) {
        if (!r) return "";
        return "<tr>" + t.cols.map(function (c) {
          var fresh = last && last.r === ri && ((c in last.set) || (c === "Output" && last.out !== null));
          return "<td" + (fresh ? ' class="fresh"' : "") + ">" + (c in r ? esc(c === "Output" ? r[c] : r[c]) : "") + "</td>";
        }).join("") + "</tr>";
      }).join("");
      count.textContent = "Step " + cur + " of " + n;
      back.disabled = cur === 0;
      next.innerHTML = cur === n ? mbzIcon(MBZ_AGAIN) + "<span>Start again</span>" : "<span>Next</span>" + mbzIcon(MBZ_RIGHT);
      if (cur === n) stop();
    }
    function stop() { clearInterval(timer); timer = null; playBtn.innerHTML = mbzIcon(PLAY) + "<span>Play</span>"; }
    next.addEventListener("click", function () { stop(); cur = cur === n ? 0 : cur + 1; draw(); });
    back.addEventListener("click", function () { stop(); cur = Math.max(0, cur - 1); draw(); });
    playBtn.addEventListener("click", function () {
      if (timer) { stop(); return; }
      if (cur === n) cur = 0;
      playBtn.innerHTML = mbzIcon(PAUSE) + "<span>Pause</span>";
      timer = setInterval(function () { cur++; draw(); }, MBZ_STILL ? 2200 : 1400);
      cur++; draw();
    });
    draw();
  });
})();

// ---- Logic gates (2.4): switches, bulbs, live circuits and truth tables ----
// mbzLogic("(A OR B) AND NOT C") gives a function: f({A: 1, B: 0, C: 1}) is 0 or 1.
function mbzLogic(src) {
  var t = String(src).replace(/[()]/g, " $& ").trim().split(/\s+/), i = 0;
  function join(op, x, y) { return op === "AND" ? function (v) { return x(v) & y(v); } : function (v) { return x(v) | y(v); }; }
  function or() { var a = and(); while (t[i] === "OR") { i++; a = join("OR", a, and()); } return a; }
  function and() { var a = not(); while (t[i] === "AND") { i++; a = join("AND", a, not()); } return a; }
  function not() { if (t[i] === "NOT") { i++; var a = not(); return function (v) { return 1 - a(v); }; } return atom(); }
  function atom() { var w = t[i++]; if (w === "(") { var e = or(); i++; return e; } return function (v) { return v[w] ? 1 : 0; }; }
  return or();
}
function mbzLogicNames(src) {
  var seen = [];
  String(src).replace(/\b[A-Z]\b/g, function (m) { if (seen.indexOf(m) < 0) seen.push(m); });
  return seen;
}

// Live circuit: <div class="sim logic" data-logic="(A AND B) OR NOT C" data-out="P" data-cols="A AND B|NOT C" data-table="find">
// with an svg.lgc whose parts say what they carry: wires <path class="lw" data-w="A AND B">, gate bodies
// <path class="gt" data-w="...">, numbers <text class="lv" data-w="...">, switches <g class="lsw" data-in="A">
// and the output <g class="lamp bulb|bell" data-w="...">. Switches and lamps are drawn here.
// data-in="S:Smoke|H:Heat" names the inputs (and their order). data-table: show (default), find (rows appear
// as you find them) or none. data-pick="AND|OR|NOT" draws one gate at a time with a picker instead.
// data-walk adds a step-through exam answer: captions in <ol class="walkcaps">, parts with data-from="2"
// appear from that step and data-at="1 2" are highlighted on those steps; then the truth table fills row by row.
(function () {
  var PLAY = '<path d="M8 5l11 7-11 7z"/>', PAUSE = '<path d="M8 5v14M16 5v14"/>';
  function swGlyph(name, label) {
    return '<rect class="hit" x="-30" y="-20" width="82" height="' + (label ? 54 : 40) + '" rx="10"/>' +
      '<rect class="swb" x="0" y="-13" width="46" height="26" rx="13"/><circle class="swk" cx="13" cy="0" r="9"/>' +
      '<text class="swn" x="-9" y="6" text-anchor="end">' + name + "</text>" +
      (label ? '<text class="swl" x="23" y="31" text-anchor="middle">' + label + "</text>" : "");
  }
  var LAMP = {
    bulb: '<circle class="glow" cx="8" cy="-24" r="25"/><path class="rays" d="M8 -52v-7M28 -44l5-5M-12 -44l-5-5M36 -24h7M-20 -24h-7"/>' +
      '<path class="glass" d="M2 -5 L1 -11 A15 15 0 1 1 15 -11 L14 -5 Z"/><rect class="base" x="0" y="-5" width="16" height="11" rx="2"/>',
    bell: '<path class="waves" d="M33 -13a13 13 0 0 1 0 16M39 -19a21 21 0 0 1 0 28"/>' +
      '<g class="bellb"><path class="glass" d="M0 7 H26 L23 2 V-6 A10 10 0 0 0 3 -6 V2 Z"/><circle class="base" cx="13" cy="11" r="3.2"/></g>'
  };
  function wire(w, d) { return '<path class="lw" data-w="' + w + '" d="' + d + '"/>'; }
  function num(w, x, y) { return '<text class="lv" data-w="' + w + '" x="' + x + '" y="' + y + '">0</text>'; }
  var GATES = {
    AND: { expr: "A AND B", rule: "AND needs both inputs to be 1",
      svg: wire("A", "M82 50 H155") + wire("B", "M82 100 H155") + wire("A AND B", "M214 75 H272") +
        '<path class="gt" data-w="A AND B" d="M150 40 H179 A35 35 0 0 1 179 110 H150 Z"/><text class="gn" x="174" y="80" text-anchor="middle">AND</text>' },
    OR: { expr: "A OR B", rule: "OR needs at least one input to be 1",
      svg: wire("A", "M82 50 H152") + wire("B", "M82 100 H152") + wire("A OR B", "M219 75 H272") +
        '<path class="gt" data-w="A OR B" d="M142 40 Q204 40 220 75 Q204 110 142 110 Q160 75 142 40 Z"/><text class="gn" x="180" y="80" text-anchor="middle">OR</text>' },
    NOT: { expr: "NOT A", rule: "NOT flips it",
      svg: wire("A", "M82 75 H152") + wire("NOT A", "M216 75 H272") +
        '<path class="gt" data-w="NOT A" d="M150 47 L204 75 L150 103 Z"/><circle class="gt" data-w="NOT A" cx="210" cy="75" r="6"/><text class="gn" x="168" y="79" text-anchor="middle" style="font-size:10px">NOT</text>' }
  };
  function gateSvg(g) {
    var two = g !== "NOT";
    return '<svg class="dia lgc" viewBox="0 0 340 150" role="img" aria-label="' + g + ' gate with ' + (two ? "switches A and B" : "switch A") + ' and a bulb">' + GATES[g].svg +
      (two ? num("A", 112, 42) + num("B", 112, 92) + '<g class="lsw" data-in="A" transform="translate(36 50)"></g><g class="lsw" data-in="B" transform="translate(36 100)"></g>'
           : num("A", 112, 67) + '<g class="lsw" data-in="A" transform="translate(36 75)"></g>') +
      num(GATES[g].expr, 238, 67) + '<g class="lamp bulb" data-w="' + GATES[g].expr + '" transform="translate(272 75)"></g>' +
      '<text class="swl" x="282" y="104" text-anchor="middle">Bulb</text></svg>';
  }
  function has(list, k) { return (" " + list + " ").indexOf(" " + k + " ") > -1; }

  document.querySelectorAll("[data-logic]").forEach(function (box, n) {
    var pick = box.getAttribute("data-pick"), out = box.getAttribute("data-out") || "Q";
    var labels = {}, order = [];
    (box.getAttribute("data-in") || "").split("|").forEach(function (p) { if (!p) return; var a = p.split(":"); order.push(a[0]); labels[a[0]] = a[1] || ""; });
    var mode = box.getAttribute("data-table") || "show";
    var onText = box.getAttribute("data-on") || "The bulb is on.", offText = box.getAttribute("data-off") || "The bulb is off.";
    var expr, names, cols, total, stage, gate = null, vals = {}, found = {}, cache = {};
    var caps = [].map.call(box.querySelectorAll(".walkcaps > li"), function (li) { return li.innerHTML; });
    var walk = box.hasAttribute("data-walk") && caps.length, step = 0, timer = null;
    var k = caps.length, tableFrom = +box.getAttribute("data-table-from") || k;
    var nSteps = 0;

    if (pick) {
      var gl = pick.split("|");
      box.insertAdjacentHTML("afterbegin", '<p class="spdl">Pick a gate</p>' + mbzSeg("lg" + n, gl.map(function (g) { return [g, g]; }), 0) + '<div class="lstage"></div>');
      stage = box.querySelector(".lstage");
    } else {
      stage = box;
    }
    box.insertAdjacentHTML("beforeend", '<p class="lsay" aria-live="polite"></p>' + (mode === "none" ? "" : '<div class="ltab"></div>') +
      '<p class="lfound task" hidden></p>' +
      (walk ? '<div class="stepbar lwalkbar"><button type="button" class="stepbtn" data-go="-1">' + mbzIcon(MBZ_LEFT) + '<span>Back</span></button>' +
        '<button type="button" class="stepbtn lplay">' + mbzIcon(PLAY) + '<span>Play the answer</span></button><span class="stepcount"></span>' +
        '<button type="button" class="stepbtn main" data-go="1"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>" : ""));
    var say = box.querySelector(".lsay"), tab = box.querySelector(".ltab"), fnd = box.querySelector(".lfound");

    function val(src) { if (!cache[src]) cache[src] = mbzLogic(src); return cache[src](vals); }
    function rowOf() { return names.reduce(function (r, nm) { return r * 2 + (vals[nm] ? 1 : 0); }, 0); }
    function rowVals(r) { var v = {}; names.forEach(function (nm, i) { v[nm] = (r >> (names.length - 1 - i)) & 1; }); return v; }
    function at(r, src) { var keep = vals; vals = rowVals(r); var x = val(src); vals = keep; return x; }

    function setup(src) {
      expr = src; cache = {};
      names = order.length ? order : mbzLogicNames(expr);
      cols = pick ? [] : (box.getAttribute("data-cols") || "").split("|").filter(Boolean);
      total = 1 << names.length;
      names.forEach(function (nm) { vals[nm] = vals[nm] ? 1 : 0; });
      found = {}; found[rowOf()] = 1;
      if (pick) stage.innerHTML = gateSvg(gate);
      stage.querySelectorAll(".lsw").forEach(function (g) {
        var nm = g.getAttribute("data-in");
        g.innerHTML = swGlyph(nm, labels[nm]);
        g.setAttribute("role", "switch"); g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", (labels[nm] ? labels[nm] + " (" + nm + ")" : "Switch " + nm));
      });
      stage.querySelectorAll(".lamp").forEach(function (g) {
        var bell = g.classList.contains("bell");
        g.innerHTML = '<g transform="scale(' + (bell ? 1.3 : 1.2) + ')">' + LAMP[bell ? "bell" : "bulb"] + "</g>";
      });
      nSteps = walk ? k + total + 1 : 0;
    }

    function subst() {
      var s = expr;
      cols.forEach(function (c) { var v = String(val(c)); s = s.split("(" + c + ")").join(v).split(c).join(v); });
      return s.replace(/\b[A-Z]\b/g, function (m) { return m in vals ? vals[m] : m; });
    }
    function live() {
      var v = val(expr);
      if (gate) {
        var ins = names.map(function (nm) { return nm + " is " + vals[nm]; }).join(" and ");
        return ins + ". " + GATES[gate].rule + ", so the output is " + v + " and the bulb is " + (v ? "on." : "off.");
      }
      var parts = cols.map(function (c) { return c + " = " + val(c); });
      return (parts.length ? parts.join(" and ") + ", so " : "") + out + " = " + subst() + " = " + v + ". " + (v ? onText : offText);
    }

    function table(curRow, filled, fresh) {
      if (!tab) return;
      var heads = names.concat(cols, [out]);
      tab.innerHTML = '<table class="tbl ltt"><thead><tr>' + heads.map(function (h, i) {
        return "<th" + (i >= names.length && i < heads.length - 1 ? ' class="mid"' : "") + ">" + h + "</th>";
      }).join("") + "</tr></thead><tbody>" + Array.apply(null, Array(total)).map(function (_, r) {
        var rv = rowVals(r), show = filled(r);
        return '<tr data-r="' + r + '"' + (r === curRow ? ' class="cur"' : "") + ">" + names.map(function (nm) { return "<td>" + rv[nm] + "</td>"; }).join("") +
          cols.concat([expr]).map(function (c) {
            return "<td" + (show && r === fresh ? ' class="fresh"' : "") + ">" + (show ? at(r, c) : show === null ? "" : '<span class="unk">?</span>') + "</td>";
          }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
    }

    function draw() {
      stage.querySelectorAll("[data-w]").forEach(function (el) {
        var v = val(el.getAttribute("data-w"));
        el.classList.toggle("on", !!v);
        if (el.classList.contains("lv")) el.textContent = v;
      });
      stage.querySelectorAll(".lsw").forEach(function (g) {
        var on = !!vals[g.getAttribute("data-in")];
        g.classList.toggle("on", on); g.setAttribute("aria-checked", on ? "true" : "false");
      });
      box.querySelectorAll("[data-from]").forEach(function (el) { el.classList.toggle("notyet", step > 0 && step < +el.getAttribute("data-from")); });
      box.querySelectorAll("[data-at]").forEach(function (el) { el.classList.toggle("on", step > 0 && has(el.getAttribute("data-at"), step)); });
      if (step === 0) {
        say.innerHTML = live();
        table(rowOf(), function (r) { return mode === "show" || !!found[r]; }, -1);
        if (tab) tab.hidden = false;
        var got = Object.keys(found).length;
        fnd.hidden = mode !== "find";
        if (mode === "find") {
          var ones = 0; for (var r = 0; r < total; r++) ones += at(r, expr);
          fnd.classList.toggle("done", got === total);
          fnd.innerHTML = got === total ? "<b>All " + total + " rows found.</b> " + out + " is 1 in " + ones + (ones === 1 ? " row." : " rows.") :
            "Rows found: <b>" + got + " of " + total + "</b>. Flip the switches to find the rest.";
        }
      } else {
        var row = step > k && step <= k + total ? step - k - 1 : -1, end = step === nSteps;
        say.innerHTML = step <= k ? caps[step - 1] : end ? (box.getAttribute("data-done") || "Done.") :
          "<b>Row " + (row + 1) + ":</b> " + names.map(function (nm) { return nm + " = " + vals[nm]; }).join(", ") + ". " + live();
        if (tab) {
          tab.hidden = step < tableFrom;
          table(row, function (r) { return end || (row > -1 && r <= row) ? true : null; }, row);
        }
        fnd.hidden = true;
      }
      if (walk) {
        var bar = box.querySelector(".lwalkbar");
        bar.querySelector('[data-go="-1"]').hidden = step === 0;
        bar.querySelector(".stepcount").textContent = step ? "Step " + step + " of " + nSteps : "";
        bar.querySelector('[data-go="1"]').innerHTML = step === nSteps ? mbzIcon(MBZ_AGAIN) + "<span>Finish</span>" : "<span>Next</span>" + mbzIcon(MBZ_RIGHT);
        if (!timer) bar.querySelector(".lplay").innerHTML = mbzIcon(PLAY) + "<span>" + (step ? "Play" : "Play the answer") + "</span>";
      }
    }

    function goStep(s) {
      step = s;
      if (step > k && step <= k + total) { vals = rowVals(step - k - 1); found[step - k - 1] = 1; }
      else if (step >= 1 && step <= k) names.forEach(function (nm) { vals[nm] = 0; });
      if (step === nSteps) for (var r = 0; r < total; r++) found[r] = 1;
      draw();
    }
    function stop() {
      clearInterval(timer); timer = null;
      var p = box.querySelector(".lplay");
      if (p) p.innerHTML = mbzIcon(PLAY) + "<span>" + (step ? "Play" : "Play the answer") + "</span>";
    }
    function flip(nm) {
      if (step) { stop(); step = 0; }
      vals[nm] = vals[nm] ? 0 : 1; found[rowOf()] = 1; draw();
    }

    stage.addEventListener("click", function (ev) { var g = ev.target.closest(".lsw"); if (g) flip(g.getAttribute("data-in")); });
    stage.addEventListener("keydown", function (ev) {
      var g = ev.target.closest(".lsw");
      if (g && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); flip(g.getAttribute("data-in")); }
    });
    if (tab) tab.addEventListener("click", function (ev) {
      var tr = ev.target.closest("tbody tr");
      if (!tr) return;
      if (step) { stop(); step = 0; }
      vals = rowVals(+tr.getAttribute("data-r")); found[rowOf()] = 1; draw();
    });
    if (pick) box.querySelector(".seg").addEventListener("change", function () {
      gate = pick.split("|")[mbzPick(box, "lg" + n)]; setup(GATES[gate].expr); draw();
    });
    if (walk) {
      var bar = box.querySelector(".lwalkbar");
      bar.querySelector('[data-go="1"]').addEventListener("click", function () { stop(); goStep(step === nSteps ? 0 : step + 1); });
      bar.querySelector('[data-go="-1"]').addEventListener("click", function () { stop(); goStep(Math.max(0, step - 1)); });
      bar.querySelector(".lplay").addEventListener("click", function () {
        var p = this;
        if (timer) { stop(); return; }
        if (step === nSteps) step = 0;
        timer = setInterval(function () { goStep(step + 1); if (step === nSteps) stop(); }, MBZ_STILL ? 3400 : 2600);
        p.innerHTML = mbzIcon(PAUSE) + "<span>Pause</span>";
        goStep(step + 1);
      });
    }
    if (pick) gate = pick.split("|")[0];
    setup(pick ? GATES[gate].expr : box.getAttribute("data-logic"));
    draw();
  });
})();

// Fill in a truth table: <div class="sim" data-ttfill="A AND B|(A OR B) AND NOT C;A OR B;NOT C" data-out="P">.
// Each question is an expression, then any middle columns after ";". Tap a cell to set 0 or 1, then Check.
(function () {
  document.querySelectorAll("[data-ttfill]").forEach(function (box, n) {
    var qs = box.getAttribute("data-ttfill").split("|").map(function (s) { var a = s.split(";"); return { expr: a[0], cols: a.slice(1) }; });
    var out = box.getAttribute("data-out") || "P", q;
    box.innerHTML = (qs.length > 1 ? '<p class="spdl">Pick a question</p>' + mbzSeg("tt" + n, qs.map(function (x, i) { return [i, '<span class="mono">' + x.expr + "</span>"]; }), 0) : "") +
      '<p class="ttx"></p><div class="ltab"></div><p class="muted small">Tap each <b>?</b> to set it to 0 or 1.</p>' +
      '<div class="stepbar"><button type="button" class="stepbtn ttshow">Show the answer</button><button type="button" class="stepbtn main ttcheck">Check</button></div>' +
      '<p class="task ttres" aria-live="polite" hidden></p>';
    var tab = box.querySelector(".ltab"), res = box.querySelector(".ttres");
    function draw() {
      q = qs[qs.length > 1 ? mbzPick(box, "tt" + n) : 0];
      var names = mbzLogicNames(q.expr), heads = q.cols.concat([q.expr]), total = 1 << names.length;
      box.querySelector(".ttx").innerHTML = "Complete the truth table for <span class=\"mono\">" + out + " = " + q.expr + "</span>." +
        (q.cols.length ? " Work out the middle columns first." : "");
      tab.innerHTML = '<table class="tbl ltt"><thead><tr>' + names.map(function (h) { return "<th>" + h + "</th>"; }).join("") +
        q.cols.map(function (h) { return '<th class="mid">' + h + "</th>"; }).join("") + "<th>" + out + "</th></tr></thead><tbody>" +
        Array.apply(null, Array(total)).map(function (_, r) {
          var v = {};
          names.forEach(function (nm, i) { v[nm] = (r >> (names.length - 1 - i)) & 1; });
          return "<tr>" + names.map(function (nm) { return "<td>" + v[nm] + "</td>"; }).join("") + heads.map(function (c, ci) {
            return '<td><button type="button" class="ttc" data-a="' + mbzLogic(c)(v) + '" aria-label="Row ' + (r + 1) + ", " + (ci === heads.length - 1 ? out : c) + '">?</button></td>';
          }).join("") + "</tr>";
        }).join("") + "</tbody></table>";
      res.hidden = true;
    }
    box.addEventListener("change", function (ev) { if (ev.target.name === "tt" + n) draw(); });
    tab.addEventListener("click", function (ev) {
      var b = ev.target.closest(".ttc");
      if (!b) return;
      b.textContent = b.textContent === "0" ? "1" : "0";
      b.classList.add("set"); b.classList.remove("ok", "no");
      b.setAttribute("aria-label", b.getAttribute("aria-label").replace(/: [01]$/, "") + ": " + b.textContent);
      res.hidden = true;
    });
    box.querySelector(".ttcheck").addEventListener("click", function () {
      var cells = tab.querySelectorAll(".ttc"), right = 0, blank = 0;
      cells.forEach(function (b) {
        var ok = b.textContent === b.getAttribute("data-a");
        if (b.textContent === "?") blank++;
        b.classList.toggle("ok", ok); b.classList.toggle("no", !ok && b.textContent !== "?");
        right += ok ? 1 : 0;
      });
      res.hidden = false;
      res.classList.toggle("done", right === cells.length);
      res.innerHTML = right === cells.length ? "<b>All " + cells.length + " right.</b> Well done!" :
        "<b>" + right + " of " + cells.length + " right.</b> " + (blank ? "Fill in every ? too. " : "") + "Change the red ones and check again.";
    });
    box.querySelector(".ttshow").addEventListener("click", function () {
      tab.querySelectorAll(".ttc").forEach(function (b) { b.textContent = b.getAttribute("data-a"); b.classList.add("set", "ok"); b.classList.remove("no"); });
      res.hidden = false; res.classList.remove("done");
      res.innerHTML = "Here is the answer. Pick another question to try one yourself.";
    });
    draw();
  });
})();

// ---- Searching and sorting, one step at a time (2.1.3) ----
// <div class="sim" data-algo="linear|binary|bubble|insertion|merge" data-list="3 8 12 17 23 31 40" data-target="23">
// Searches: tap a number to search for it. Sorts: press New numbers for a fresh list.
(function () {
  var PLAY = '<path d="M8 5l11 7-11 7z"/>', PAUSE = '<path d="M8 5v14M16 5v14"/>', DICE = '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>';
  function list(a) { return '<span class="mono">' + a.join(" ") + "</span>"; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function fill(n, v) { var m = {}; for (var i = 0; i < n; i++) m[i] = v; return m; }

  var GEN = {
    linear: function (a, t) {
      var s = [], c = 0;
      for (var i = 0; i < a.length; i++) {
        var m = fill(i, "out"); c++;
        if (a[i] === t) { m[i] = "found"; s.push({ a: a, m: m, n: c, say: "Check " + a[i] + ". It's " + t + "! Found after " + plural(c, "check") + "." }); return s; }
        m[i] = "cmp";
        s.push({ a: a, m: m, n: c, say: "Check " + a[i] + ". Is it " + t + "? No, so move on to the next item." });
      }
      s.push({ a: a, m: fill(a.length, "out"), n: c, say: "That was the last item, so " + t + " isn't in the list. It took " + plural(c, "check") + "." });
      return s;
    },
    binary: function (a, t) {
      var s = [], c = 0, lo = 0, hi = a.length - 1;
      while (lo <= hi) {
        var mid = Math.floor((lo + hi) / 2), m = {}; c++;
        for (var i = 0; i < a.length; i++) if (i < lo || i > hi) m[i] = "out";
        var left = "Items left: " + list(a.slice(lo, hi + 1)) + ". The middle one is <b>" + a[mid] + "</b>. ";
        if (a[mid] === t) { m[mid] = "found"; s.push({ a: a, m: m, n: c, say: left + "That's " + t + "! Found after " + plural(c, "check") + "." }); return s; }
        m[mid] = "mid";
        if (a[mid] < t) { s.push({ a: a, m: m, n: c, say: left + t + " is bigger, so throw away " + a[mid] + " and everything before it." }); lo = mid + 1; }
        else { s.push({ a: a, m: m, n: c, say: left + t + " is smaller, so throw away " + a[mid] + " and everything after it." }); hi = mid - 1; }
      }
      s.push({ a: a, m: fill(a.length, "out"), n: c, say: "No items are left, so " + t + " isn't in the list. It took " + plural(c, "check") + "." });
      return s;
    },
    bubble: function (a0) {
      var a = a0.slice(), s = [], cmp = 0, sw = 0, log = [], n = a.length;
      for (var p = 1; p < n; p++) {
        var swaps = 0, end = n - p;
        for (var i = 0; i < end; i++) {
          var m = {}; for (var d = end + 1; d < n; d++) m[d] = "done";
          m[i] = m[i + 1] = "cmp"; cmp++;
          var big = a[i] > a[i + 1];
          s.push({ a: a.slice(), m: m, log: log.slice(), info: "Pass " + p + ". Comparisons: " + cmp + ". Swaps: " + sw + ".",
            say: "Compare " + a[i] + " and " + a[i + 1] + ". " + (big ? a[i] + " is bigger, so swap them." : "They're in order, so leave them.") });
          if (big) {
            var t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; sw++; swaps++;
            var m2 = Object.assign({}, m); m2[i] = m2[i + 1] = "swap";
            s.push({ a: a.slice(), m: m2, log: log.slice(), info: "Pass " + p + ". Comparisons: " + cmp + ". Swaps: " + sw + ".", say: "Swapped. The bigger one, " + a[i + 1] + ", moves right." });
          }
        }
        log.push("Pass " + p + ": " + a.join(" "));
        var md = {}; for (var e = end; e < n; e++) md[e] = "done";
        if (!swaps) { s.push({ a: a.slice(), m: fill(n, "done"), log: log.slice(), info: "Comparisons: " + cmp + ". Swaps: " + sw + ".", say: "Pass " + p + " made no swaps, so the list is sorted. Done!" }); return s; }
        s.push({ a: a.slice(), m: md, log: log.slice(), info: "Pass " + p + ". Comparisons: " + cmp + ". Swaps: " + sw + ".",
          say: "End of pass " + p + ". " + a[end] + " has bubbled to the end. There " + (swaps === 1 ? "was 1 swap" : "were " + swaps + " swaps") + ", so do another pass." });
      }
      s.push({ a: a.slice(), m: fill(n, "done"), log: log.slice(), info: "Comparisons: " + cmp + ". Swaps: " + sw + ".", say: "Only one item is left to check, so the list is sorted. Done!" });
      return s;
    },
    insertion: function (a0) {
      var a = a0.slice(), s = [], cmp = 0, n = a.length;
      function cut(k) { return a.slice(0, k).join(" ") + (k < n ? " | " + a.slice(k).join(" ") : ""); }
      var log = ["Start: " + cut(1)];
      for (var i = 1; i < n; i++) {
        var j = i, m = fill(i, "done"); m[i] = "key";
        s.push({ a: a.slice(), m: m, log: log.slice(), info: "Comparisons: " + cmp + ".", say: "Take " + a[i] + ". Insert it into the sorted part on the left." });
        while (j > 0) {
          cmp++;
          var mm = fill(i + 1, "done"); mm[j] = "key"; mm[j - 1] = "cmp";
          if (a[j - 1] > a[j]) {
            s.push({ a: a.slice(), m: mm, log: log.slice(), info: "Comparisons: " + cmp + ".", say: a[j] + " is smaller than " + a[j - 1] + ", so it moves left past it." });
            var t = a[j]; a[j] = a[j - 1]; a[j - 1] = t; j--;
          } else {
            s.push({ a: a.slice(), m: mm, log: log.slice(), info: "Comparisons: " + cmp + ".", say: a[j] + " is bigger than " + a[j - 1] + ", so it stays here." });
            break;
          }
        }
        if (j === 0) { var m0 = fill(i + 1, "done"); m0[0] = "key"; s.push({ a: a.slice(), m: m0, log: log.slice(), info: "Comparisons: " + cmp + ".", say: a[0] + " is the smallest so far, so it goes at the start." }); }
        log.push("Insert " + a[j] + ": " + cut(i + 1));
      }
      s.push({ a: a.slice(), m: fill(n, "done"), log: log.slice(), info: "Comparisons: " + cmp + ".", say: "Every item has been inserted, so the list is sorted. Done!" });
      return s;
    },
    merge: function (a0) {
      function build(a) { if (a.length < 2) return { v: a }; var h = Math.ceil(a.length / 2); return { v: a, k: [build(a.slice(0, h)), build(a.slice(h))] }; }
      function depth(t) { return t.k ? 1 + Math.max(depth(t.k[0]), depth(t.k[1])) : 0; }
      function sorted(t) { return t.v.slice().sort(function (x, y) { return x - y; }); }
      function at(t, d, f) { return !t.k || d === 0 ? [f(t)] : at(t.k[0], d - 1, f).concat(at(t.k[1], d - 1, f)); }
      var root = build(a0), D = depth(root), rows = [], s = [];
      rows.push({ g: [a0.slice()], kind: "split" });
      s.push({ rows: rows.slice(), say: "Start with the whole list." });
      for (var d = 1; d <= D; d++) {
        rows.push({ g: at(root, d, function (t) { return t.v; }), kind: "split" });
        s.push({ rows: rows.slice(), say: d === D ? "Split again. Now every list has just 1 item, so splitting stops." : "Split each list in half." });
      }
      for (var e = D - 1; e >= 0; e--) {
        var g = at(root, e, sorted), ex = "";
        var firstPair = (function find(t, dd) { if (!t.k) return null; if (dd === 0) return t; return find(t.k[0], dd - 1) || find(t.k[1], dd - 1); })(root, e);
        if (firstPair) ex = " For example, " + list(sorted(firstPair.k[0])) + " and " + list(sorted(firstPair.k[1])) + " merge to make " + list(sorted(firstPair)) + ".";
        rows.push({ g: g, kind: "merge" });
        s.push({ rows: rows.slice(), say: (e === 0 ? "Merge the last two lists. " : "Merge pairs of lists back together. ") +
          "Compare the first item of each list and take the smaller one, again and again." + ex + (e === 0 ? " One sorted list: done!" : "") });
      }
      return s;
    }
  };

  document.querySelectorAll("[data-algo]").forEach(function (box) {
    var kind = box.getAttribute("data-algo"), search = kind === "linear" || kind === "binary";
    var a = (box.getAttribute("data-list") || "").split(/[\s,]+/).filter(Boolean).map(Number);
    var target = +box.getAttribute("data-target") || a[0], steps = [], cur = 0, timer = null;
    box.innerHTML = (search ? '<p class="spdl">Tap a number to search for it</p>' : "") +
      '<div class="arow' + (kind === "merge" ? " mrows" : search ? " srow" : " bars") + '"></div>' +
      '<p class="trsay asay" aria-live="polite"></p><p class="muted small ainfo"></p><ol class="alog"></ol>' +
      '<div class="stepbar abar"><button type="button" class="stepbtn" data-go="-1">' + mbzIcon(MBZ_LEFT) + "<span>Back</span></button>" +
      '<button type="button" class="stepbtn aplay">' + mbzIcon(PLAY) + "<span>Play</span></button>" +
      '<span class="stepcount"></span><button type="button" class="stepbtn main" data-go="1"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>" +
      (search ? '<button type="button" class="stepbtn anot">Try a number that isn\'t there</button>' : '<button type="button" class="stepbtn anew">' + mbzIcon(DICE) + "<span>New numbers</span></button>");
    var row = box.querySelector(".arow"), say = box.querySelector(".asay"), info = box.querySelector(".ainfo"), logEl = box.querySelector(".alog");
    var back = box.querySelector('[data-go="-1"]'), next = box.querySelector('[data-go="1"]'), playBtn = box.querySelector(".aplay"), count = box.querySelector(".stepcount");
    var max = Math.max.apply(null, a);
    function gen() { steps = GEN[kind](a, target); cur = 0; max = Math.max.apply(null, a); draw(); }
    function draw() {
      var st = cur ? steps[cur - 1] : null;
      if (kind === "merge") {
        var rows = st ? st.rows : [{ g: [a], kind: "split" }];
        row.innerHTML = rows.map(function (r, ri) {
          return '<div class="mrow ' + r.kind + (st && ri === rows.length - 1 ? " fresh" : "") + '">' + r.g.map(function (g) {
            return '<span class="mgrp">' + g.map(function (v) { return "<b>" + v + "</b>"; }).join("") + "</span>";
          }).join("") + "</div>";
        }).join("");
      } else {
        var arr = st ? st.a : a, m = st ? st.m : {};
        row.innerHTML = arr.map(function (v, i) {
          var c = m[i] || "";
          if (search) return '<button type="button" class="abox ' + c + (v === target ? " tgt" : "") + '" data-v="' + v + '" aria-label="Search for ' + v + '"><b>' + v + "</b><i>" + i + "</i></button>";
          return '<span class="abar2 ' + c + '"><span class="bar" style="height:' + Math.round(18 + 82 * v / max) + '%"></span><b>' + v + "</b></span>";
        }).join("");
      }
      say.innerHTML = st ? st.say : search ? "Searching for <b>" + target + "</b> with a " + kind + " search. Press <b>Next</b> or <b>Play</b>." : "Press <b>Next</b> or <b>Play</b> to start sorting.";
      info.textContent = st && st.info ? st.info : search && st ? "Checks so far: " + st.n : "";
      info.hidden = !info.textContent;
      var log = st && st.log ? st.log : [];
      logEl.innerHTML = log.map(function (l, i) { return "<li" + (i === log.length - 1 ? ' class="fresh"' : "") + ">" + l + "</li>"; }).join("");
      logEl.hidden = !log.length;
      count.textContent = "Step " + cur + " of " + steps.length;
      back.disabled = cur === 0;
      next.innerHTML = cur === steps.length ? mbzIcon(MBZ_AGAIN) + "<span>Start again</span>" : "<span>Next</span>" + mbzIcon(MBZ_RIGHT);
      if (cur === steps.length) stop();
    }
    function stop() { clearInterval(timer); timer = null; playBtn.innerHTML = mbzIcon(PLAY) + "<span>Play</span>"; }
    next.addEventListener("click", function () { stop(); cur = cur === steps.length ? 0 : cur + 1; draw(); });
    back.addEventListener("click", function () { stop(); cur = Math.max(0, cur - 1); draw(); });
    playBtn.addEventListener("click", function () {
      if (timer) { stop(); return; }
      if (cur === steps.length) cur = 0;
      playBtn.innerHTML = mbzIcon(PAUSE) + "<span>Pause</span>";
      timer = setInterval(function () { cur++; draw(); }, MBZ_STILL ? 2400 : kind === "merge" ? 2600 : 1500);
      cur++; draw();
    });
    if (search) {
      row.addEventListener("click", function (ev) { var b = ev.target.closest(".abox"); if (b) { stop(); target = +b.getAttribute("data-v"); gen(); } });
      box.querySelector(".anot").addEventListener("click", function () {
        stop();
        var t; do { t = 1 + Math.floor(Math.random() * (max + 5)); } while (a.indexOf(t) > -1);
        target = t; gen();
      });
    } else {
      box.querySelector(".anew").addEventListener("click", function () {
        stop();
        var pool = []; for (var i = 1; i <= 30; i++) pool.push(i);
        a = a.map(function () { return pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; });
        gen();
      });
    }
    gen();
  });
})();

// Search race: <div class="sim" data-race></div>. The same sorted list, linear vs binary, counting checks.
(function () {
  document.querySelectorAll("[data-race]").forEach(function (box, n) {
    var SIZES = [[10, "10"], [100, "100"], [1000, "1,000"], [1000000, "1 million"]];
    box.innerHTML = '<p class="spdl">How many items in the sorted list?</p>' + mbzSeg("rc" + n, SIZES, 2) +
      '<div class="race"><div class="rlane"><span class="rname">Linear search</span><span class="rtrack"><span class="rbar lin"></span></span><span class="rnum rlin">0</span></div>' +
      '<div class="rlane"><span class="rname">Binary search</span><span class="rtrack"><span class="rbar bin"></span></span><span class="rnum rbin">0</span></div></div>' +
      '<p class="task rmsg" aria-live="polite">Press <b>Race</b> to search for a random item.</p>' +
      '<div class="stepbar"><span></span><button type="button" class="stepbtn main rgo">' + mbzIcon('<path d="M8 5l11 7-11 7z"/>') + "<span>Race</span></button></div>";
    var anim = null;
    function binChecks(N, t) { var lo = 1, hi = N, c = 0; while (lo <= hi) { var mid = Math.floor((lo + hi) / 2); c++; if (mid === t) return c; if (mid < t) lo = mid + 1; else hi = mid - 1; } return c; }
    function fmt(x) { return Math.round(x).toLocaleString("en-GB"); }
    function race() {
      var N = SIZES[mbzPick(box, "rc" + n)][0], t = 1 + Math.floor(Math.random() * N), L = t, B = binChecks(N, t);
      var worstB = Math.ceil(Math.log2(N + 1)), start = null, dur = MBZ_STILL ? 0 : 1600;
      var lin = box.querySelector(".rbar.lin"), bin = box.querySelector(".rbar.bin"), rl = box.querySelector(".rlin"), rb = box.querySelector(".rbin");
      cancelAnimationFrame(anim);
      box.querySelector(".rmsg").classList.remove("done");
      box.querySelector(".rmsg").innerHTML = "Searching for item number " + fmt(t) + "…";
      function frame(ts) {
        if (start === null) start = ts;
        var k = dur ? Math.min(1, (ts - start) / dur) : 1, scale = Math.max(L, B);
        // both search at the same speed: one check per tick
        var done = k * scale, l = Math.min(L, done), b = Math.min(B, done);
        lin.style.width = Math.max(1, 100 * l / scale) + "%"; bin.style.width = Math.max(1, 100 * b / scale) + "%";
        rl.textContent = fmt(l); rb.textContent = fmt(b);
        if (k < 1) { anim = requestAnimationFrame(frame); return; }
        var m = box.querySelector(".rmsg");
        m.classList.add("done");
        m.innerHTML = "<b>Linear: " + fmt(L) + (L === 1 ? " check" : " checks") + ". Binary: " + fmt(B) + (B === 1 ? " check" : " checks") + ".</b> " +
          "With " + SIZES[mbzPick(box, "rc" + n)][1] + " items, binary search never needs more than " + worstB + " checks, but linear search could need all " + fmt(N) + ".";
      }
      anim = requestAnimationFrame(frame);
    }
    box.querySelector(".rgo").addEventListener("click", race);
    box.addEventListener("change", function () { box.querySelector(".rmsg").innerHTML = "Press <b>Race</b> to search for a random item."; box.querySelectorAll(".rbar").forEach(function (b) { b.style.width = "0"; }); box.querySelectorAll(".rnum").forEach(function (x) { x.textContent = "0"; }); });
  });
})();

// Follow a flowchart: <div class="sim" data-flow data-inputs="8|30|70" data-var="age"> with an svg whose boxes are
// <g data-node="id"> and lines <path data-edge="from-to">, and the route in <script type="application/json">
// {"start": "s", "nodes": {"s": {"next": "in", "say": "..."}, "d1": {"q": "age < 12", "yes": "o1", "no": "d2"}, ...}}.
// At each decision the student answers Yes or No before the token moves on.
(function () {
  document.querySelectorAll("[data-flow]").forEach(function (box, n) {
    var f; try { f = JSON.parse(box.querySelector("script").textContent); } catch (e) { return; }
    var v = box.getAttribute("data-var") || "x", ins = (box.getAttribute("data-inputs") || "").split("|");
    var svg = box.querySelector("svg"), at, path, val, waiting;
    box.insertAdjacentHTML("afterbegin", '<p class="spdl">Pick the ' + v + " to put in</p>" + mbzSeg("fl" + n, ins.map(function (x) { return [x, x]; }), 0));
    box.insertAdjacentHTML("beforeend", '<p class="trsay fsay" aria-live="polite"></p><div class="fyn" hidden><button type="button" class="stepbtn" data-a="1">Yes</button><button type="button" class="stepbtn" data-a="0">No</button></div>' +
      '<div class="stepbar"><button type="button" class="stepbtn fre">' + mbzIcon(MBZ_AGAIN) + '<span>Start again</span></button><button type="button" class="stepbtn main fnext"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>");
    var say = box.querySelector(".fsay"), yn = box.querySelector(".fyn"), nextBtn = box.querySelector(".fnext");
    function fill(s) { return String(s).replace(new RegExp("\\b" + v + "\\b", "g"), val); }
    function sayOf(s) { return String(s).replace(/\{v\}/g, val); }
    function test(q) {
      var m = q.match(/^\s*(\w+)\s*(<=|>=|<|>|==|!=)\s*(\S+)\s*$/), x = +val, y = +m[3];
      return { "<": x < y, ">": x > y, "<=": x <= y, ">=": x >= y, "==": x === y, "!=": x !== y }[m[2]];
    }
    function draw() {
      svg.querySelectorAll("[data-node]").forEach(function (g) { var id = g.getAttribute("data-node"); g.classList.toggle("on", id === at); g.classList.toggle("been", id !== at && path.indexOf(id) > -1); });
      svg.querySelectorAll("[data-edge]").forEach(function (e) {
        var p = e.getAttribute("data-edge").split("-"), i = path.indexOf(p[0]);
        e.classList.toggle("on", i > -1 && path[i + 1] === p[1]);
      });
      var nd = f.nodes[at];
      waiting = !!nd.q;
      yn.hidden = !waiting;
      say.innerHTML = waiting ? "Is <b>" + fill(nd.q).replace(/</g, "&lt;") + "</b>? Choose Yes or No." : sayOf(nd.say);
      nextBtn.disabled = waiting || !nd.next;
      nextBtn.hidden = !nd.next && !waiting;
    }
    function reset() { val = ins[mbzPick(box, "fl" + n)]; at = f.start; path = [at]; draw(); }
    function go(id) { at = id; path.push(id); draw(); }
    nextBtn.addEventListener("click", function () { var nd = f.nodes[at]; if (nd.next) go(nd.next); });
    yn.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      var nd = f.nodes[at], right = test(nd.q), pickedYes = b.getAttribute("data-a") === "1";
      if (pickedYes !== right) { say.innerHTML = "Not quite. " + fill(nd.q).replace(/</g, "&lt;") + " is " + (right ? "true" : "false") + ", so the answer is <b>" + (right ? "Yes" : "No") + "</b>. Try again."; return; }
      go(right ? nd.yes : nd.no);
      say.innerHTML = "<b>" + (right ? "Yes" : "No") + ".</b> " + say.innerHTML;
    });
    box.querySelector(".fre").addEventListener("click", reset);
    box.addEventListener("change", reset);
    reset();
  });
})();

// Find the bug: <div class="sim" data-bug="2" data-why="..."> around a numbered code block. Tap the line with the error.
(function () {
  document.querySelectorAll("[data-bug]").forEach(function (box) {
    var bug = +box.getAttribute("data-bug"), lines = box.querySelectorAll(".ln");
    var fb = document.createElement("p"); fb.className = "task bugfb"; fb.setAttribute("aria-live", "polite"); fb.textContent = "Tap the line with the error.";
    box.appendChild(fb);
    lines.forEach(function (ln, i) {
      var nx = ln.nextSibling;
      if (nx && nx.nodeType === 3) nx.textContent = nx.textContent.replace(/^\n/, "");
      ln.setAttribute("role", "button"); ln.setAttribute("tabindex", "0"); ln.classList.add("pick");
      function pick() {
        lines.forEach(function (x) { x.classList.remove("no"); });
        if (i + 1 === bug) { ln.classList.add("yes"); fb.classList.add("done"); fb.innerHTML = "<b>Found it: line " + bug + ".</b> " + box.getAttribute("data-why"); }
        else { ln.classList.add("no"); fb.classList.remove("done"); fb.innerHTML = "Line " + (i + 1) + " is fine. Look again."; }
      }
      ln.addEventListener("click", pick);
      ln.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
    });
  });
})();

// ---- Programming tools (2.2): operators, conditions, casting, strings, arrays, SQL, random numbers ----
function mbzEsc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
// A number box with - and + buttons: mbzStep("a", "First number", 17, 0, 50)
function mbzStep(cls, label, v, lo, hi) {
  return '<div class="nstep"><span class="spdl">' + label + '</span><div class="nsrow"><button type="button" class="stepbtn" data-d="-1" aria-label="Smaller">-</button>' +
    '<input type="number" class="' + cls + '" value="' + v + '" min="' + lo + '" max="' + hi + '" aria-label="' + label + '"><button type="button" class="stepbtn" data-d="1" aria-label="Bigger">+</button></div></div>';
}
function mbzStepWire(box, draw) {
  box.addEventListener("click", function (ev) {
    var b = ev.target.closest(".nstep [data-d]"); if (!b) return;
    var inp = b.parentNode.querySelector("input"), v = (+inp.value || 0) + +b.getAttribute("data-d");
    inp.value = Math.max(+inp.min, Math.min(+inp.max, v)); draw();
  });
  box.addEventListener("input", draw);
}

// Operators: <div class="sim" data-ops></div>. Two numbers, every operator, and MOD / DIV shown as sharing out sweets.
(function () {
  document.querySelectorAll("[data-ops]").forEach(function (box) {
    box.innerHTML = '<div class="nsteps">' + mbzStep("opa", "First number (a)", 17, 0, 40) + mbzStep("opb", "Second number (b)", 5, 1, 12) + "</div>" +
      '<div class="tblwrap"><table class="tbl optab"><thead><tr><th>OCR</th><th>Python</th><th>Answer</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="sweets" aria-hidden="true"></div><p class="trsay opsay" aria-live="polite"></p>';
    function draw() {
      var a = Math.max(0, Math.min(40, Math.round(+box.querySelector(".opa").value || 0))), b = Math.max(1, Math.min(12, Math.round(+box.querySelector(".opb").value || 1)));
      var p = Math.pow(a, b), rows = [
        ["a + b", "a + b", a + b, "add"], ["a - b", "a - b", a - b, "subtract"], ["a * b", "a * b", a * b, "multiply"],
        ["a / b", "a / b", +(a / b).toFixed(4), "divide"], ["a MOD b", "a % b", a % b, "the remainder"], ["a DIV b", "a // b", Math.floor(a / b), "whole number divide"],
        ["a ^ b", "a ** b", p < 1e9 ? p.toLocaleString("en-GB") : "over a billion", "a to the power of b"]];
      var sub = function (t) { return t.replace(/\ba\b/g, a).replace(/\bb\b/g, b); };
      box.querySelector(".optab tbody").innerHTML = rows.map(function (r, i) {
        return "<tr" + (i === 4 || i === 5 ? ' class="hl"' : "") + '><td><span class="mono nw">' + sub(r[0]) + '</span><i class="opw">' + r[3] + '</i></td><td class="mono nw">' + sub(r[1]) +
          '</td><td class="mono nw"><b>' + r[2] + "</b></td></tr>";
      }).join("");
      var d = Math.floor(a / b), m = a % b, html = "";
      for (var g = 0; g < d; g++) html += '<span class="sgrp">' + new Array(b + 1).join("<i></i>") + "</span>";
      html += m ? '<span class="sgrp left">' + new Array(m + 1).join("<i></i>") + "</span>" : "";
      box.querySelector(".sweets").innerHTML = a <= 40 ? html : "";
      box.querySelector(".opsay").innerHTML = "Share " + a + " sweets into groups of " + b + ": you make <b>" + d + "</b> full " + (d === 1 ? "group" : "groups") + " (that's DIV) with <b>" + m + "</b> left over (that's MOD).";
    }
    mbzStepWire(box, draw);
    draw();
  });
})();

// Conditions: <div class="sim" data-cond data-var="age" data-min="0" data-max="25" data-val="14"
//   data-conds="age >= 13|age >= 13 AND age <= 19|NOT (age >= 18)">. Slide the value and watch each condition.
(function () {
  function js(c) { return c.replace(/\bAND\b/g, "&&").replace(/\bOR\b/g, "||").replace(/\bNOT\b/g, "!"); }
  document.querySelectorAll("[data-cond]").forEach(function (box, n) {
    var v = box.getAttribute("data-var") || "x", conds = box.getAttribute("data-conds").split("|");
    var fns = conds.map(function (c) { try { return new Function(v, "return !!(" + js(c) + ")"); } catch (e) { return function () { return false; }; } });
    box.innerHTML = '<div class="spdrow"><label class="spdl" for="cd' + n + '"><span class="mono">' + v + "</span> = <b class=\"cdv\"></b></label>" +
      '<input type="range" id="cd' + n + '" min="' + box.getAttribute("data-min") + '" max="' + box.getAttribute("data-max") + '" value="' + box.getAttribute("data-val") + '"></div>' +
      '<ul class="conds" aria-live="polite">' + conds.map(function (c) { return '<li><span class="mono">' + mbzEsc(c) + '</span><b class="tf"></b></li>'; }).join("") + "</ul>";
    var r = box.querySelector("input");
    function draw() {
      var x = +r.value;
      box.querySelector(".cdv").textContent = x;
      box.querySelectorAll(".conds li").forEach(function (li, i) {
        var t = fns[i](x), b = li.querySelector(".tf");
        li.classList.toggle("t", t); b.textContent = t ? "True" : "False";
      });
    }
    r.addEventListener("input", draw);
    draw();
  });
})();

// Casting: <div class="sim" data-cast></div>. Type what input() would give, see what each cast turns it into.
(function () {
  function asInt(s) { return /^\s*[-+]?\d+\s*$/.test(s) ? parseInt(s, 10) : null; }
  function asReal(s) { return /^\s*[-+]?(\d+\.?\d*|\.\d+)\s*$/.test(s) ? parseFloat(s) : null; }
  function real(x) { return Number.isInteger(x) ? x + ".0" : String(x); }
  document.querySelectorAll("[data-cast]").forEach(function (box, n) {
    box.innerHTML = '<label class="spdl" for="cs' + n + '">The user types (input() always gives a <b>string</b>)</label>' +
      '<input class="crkin" id="cs' + n + '" type="text" value="17" autocomplete="off" spellcheck="false">' +
      '<div class="seg csq">' + ["17", "4.5", "hello", "007"].map(function (x) { return '<button type="button" class="stepbtn" data-x="' + x + '">' + x + "</button>"; }).join("") + "</div>" +
      '<div class="tblwrap"><table class="tbl casttab"><thead><tr><th>Code</th><th>Result</th><th>Type</th></tr></thead><tbody aria-live="polite"></tbody></table></div>';
    var inp = box.querySelector("input");
    function draw() {
      var s = inp.value, i = asInt(s), r = asReal(s), q = '"' + mbzEsc(s) + '"';
      var err = function (w) { return '<span class="cerr">Error: can\'t turn ' + q + " into " + w + "</span>"; };
      var rows = [
        ["x", q, "string"],
        ["x + \"1\"", '"' + mbzEsc(s) + '1"', "string: joined, not added"],
        ["int(x)", i !== null ? i : err("a whole number"), i !== null ? "integer" : ""],
        ["int(x) + 1", i !== null ? i + 1 : err("a whole number"), i !== null ? "integer: added" : ""],
        ["float(x)", r !== null ? real(r) : err("a number"), r !== null ? "real" : ""],
        ["str(int(x))", i !== null ? '"' + i + '"' : err("a whole number"), i !== null ? "string" : ""]];
      box.querySelector("tbody").innerHTML = rows.map(function (w) { return '<tr><td class="mono nw">' + mbzEsc(w[0]) + '</td><td class="mono">' + w[1] + "</td><td>" + w[2] + "</td></tr>"; }).join("");
    }
    box.querySelector(".csq").addEventListener("click", function (ev) { var b = ev.target.closest("[data-x]"); if (b) { inp.value = b.getAttribute("data-x"); draw(); } });
    inp.addEventListener("input", draw);
    draw();
  });
})();

// Strings: <div class="sim" data-str data-word="Computer"></div>. Each character with its index, slicing, and the OCR string functions.
(function () {
  document.querySelectorAll("[data-str]").forEach(function (box, n) {
    box.innerHTML = '<label class="spdl" for="st' + n + '">A string, stored in <span class="mono">word</span></label>' +
      '<input class="crkin" id="st' + n + '" type="text" maxlength="14" value="' + mbzEsc(box.getAttribute("data-word") || "Computer") + '" autocomplete="off" spellcheck="false">' +
      '<div class="chars" aria-hidden="true"></div>' +
      '<div class="nsteps">' + mbzStep("sts", "Start position", 0, 0, 13) + mbzStep("stn", "Number of characters", 4, 0, 14) + "</div>" +
      '<table class="tbl casttab strtab"><thead><tr><th>OCR</th><th>Python</th><th>Result</th></tr></thead><tbody aria-live="polite"></tbody></table>';
    function draw() {
      var w = box.querySelector("#st" + n).value, L = w.length, si = box.querySelector(".sts"), ni = box.querySelector(".stn");
      si.max = Math.max(0, L - 1); var s = Math.min(+si.value || 0, Math.max(0, L - 1)); si.value = s;
      ni.max = L - s; var k = Math.min(+ni.value || 0, L - s); ni.value = k;
      box.querySelector(".chars").innerHTML = w.split("").map(function (c, i) {
        return '<span class="' + (i >= s && i < s + k ? "on" : "") + '"><b>' + (c === " " ? "&nbsp;" : mbzEsc(c)) + "</b><i>" + i + "</i></span>";
      }).join("");
      var q = function (x) { return '"' + mbzEsc(x) + '"'; };
      var rows = [
        ["word.substring(" + s + ", " + k + ")", "word[" + s + ":" + (s + k) + "]", q(w.substr(s, k))],
        ["word.length", "len(word)", L],
        ["word.left(3)", "word[:3]", q(w.slice(0, 3))],
        ["word.right(3)", "word[-3:]", q(w.slice(-3))],
        ["word.upper", "word.upper()", q(w.toUpperCase())],
        ["word.lower", "word.lower()", q(w.toLowerCase())],
        ["word + \"!\"", "word + \"!\"", q(w + "!")],
        ["ASC(word.left(1))", "ord(word[0])", L ? w.charCodeAt(0) : "-"]];
      box.querySelector("tbody").innerHTML = rows.map(function (r, i) { return "<tr" + (i === 0 ? ' class="hl"' : "") + '><td class="mono">' + mbzEsc(r[0]) + '</td><td class="mono">' + mbzEsc(r[1]) + '</td><td class="mono"><b>' + r[2] + "</b></td></tr>"; }).join("");
    }
    mbzStepWire(box, draw);
    draw();
  });
})();

// Arrays: <div class="sim" data-arr></div>. Tap any box to see its index. Or press "Give me a challenge".
(function () {
  var NAMES = ["Amir", "Bea", "Cal", "Dee"], TESTS = 4, ONE = [12, 18, 9, 15, 20];
  var GRID = [[14, 12, 17, 19], [9, 11, 10, 13], [20, 18, 19, 20], [7, 12, 15, 14]];
  document.querySelectorAll("[data-arr]").forEach(function (box) {
    box.innerHTML = '<p class="spdl">1D array: <span class="mono">scores</span></p><div class="arr1">' + ONE.map(function (v, i) {
      return '<button type="button" class="acell" data-i="' + i + '"><b>' + v + "</b><i>" + i + "</i></button>";
    }).join("") + "</div>" +
      '<p class="spdl">2D array: <span class="mono">marks</span> (one row per student, one column per test)</p>' +
      '<div class="arr2"><table class="tbl"><thead><tr><th></th>' + Array.apply(null, Array(TESTS)).map(function (_, c) { return '<th class="ch">' + c + "</th>"; }).join("") + "</tr></thead><tbody>" +
      GRID.map(function (row, r) {
        return '<tr><th class="rh">' + r + " <span>" + NAMES[r] + "</span></th>" + row.map(function (v, c) { return '<td><button type="button" class="acell" data-r="' + r + '" data-c="' + c + '">' + v + "</button></td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="trsay arrsay" aria-live="polite">Tap any box to see how to get to it.</p>' +
      '<div class="stepbar"><span class="arrscore muted small"></span><button type="button" class="stepbtn main arrgo">Give me a challenge</button></div>';
    var say = box.querySelector(".arrsay"), goal = null, score = 0, tries = 0;
    function clear() { box.querySelectorAll(".on,.row,.col,.no").forEach(function (e) { e.classList.remove("on", "row", "col", "no"); }); }
    function challenge() {
      clear();
      if (Math.random() < 0.35) { var i = Math.floor(Math.random() * ONE.length); goal = { i: i }; say.innerHTML = "<b>Challenge:</b> tap <span class=\"mono\">scores[" + i + "]</span>"; }
      else { var r = Math.floor(Math.random() * 4), c = Math.floor(Math.random() * TESTS); goal = { r: r, c: c }; say.innerHTML = "<b>Challenge:</b> tap <span class=\"mono\">marks[" + r + "][" + c + "]</span> (OCR writes it <span class=\"mono\">marks[" + r + "," + c + "]</span>)"; }
    }
    box.querySelector(".arrgo").addEventListener("click", challenge);
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest(".acell"); if (!b) return;
      var i = b.getAttribute("data-i"), r = b.getAttribute("data-r"), c = b.getAttribute("data-c");
      if (goal) {
        tries++;
        var hit = goal.i !== undefined ? i !== null && +i === goal.i : r !== null && +r === goal.r && +c === goal.c;
        if (!hit) {
          b.classList.add("no");
          say.innerHTML = "Not that one. " + (i !== null ? "That's <span class=\"mono\">scores[" + i + "]</span>." : "That's <span class=\"mono\">marks[" + r + "][" + c + "]</span>: row " + r + ", column " + c + ".") + " Remember, counting starts at 0. Try again.";
          return;
        }
        score++; goal = null;
        box.querySelector(".arrscore").textContent = "Found " + score + " of " + tries + " tries";
      }
      clear(); b.classList.add("on");
      if (i !== null) say.innerHTML = '<span class="mono">scores[' + i + "]</span> is <b>" + ONE[i] + "</b>. It's item number " + (+i + 1) + ", because indexes start at 0.";
      else {
        box.querySelectorAll('.arr2 [data-r="' + r + '"]').forEach(function (e) { if (e !== b) e.classList.add("row"); });
        box.querySelectorAll('.arr2 [data-c="' + c + '"]').forEach(function (e) { if (e !== b) e.classList.add("col"); });
        say.innerHTML = '<span class="mono">marks[' + r + "][" + c + "]</span> is <b>" + GRID[r][c] + "</b>: row " + r + " (" + NAMES[r] + "), column " + c + " (test " + (+c + 1) + "). In OCR's language it's <span class=\"mono\">marks[" + r + "," + c + "]</span>.";
      }
      if (tries && !goal) say.innerHTML = "<b>Yes!</b> " + say.innerHTML;
    });
  });
})();

// SQL: <div class="sim" data-sql></div>. Build SELECT ... FROM Students WHERE ... and see which records match.
(function () {
  var F = ["name", "form", "age", "house"];
  var ROWS = [["Ava", "10A", 15, "Red"], ["Ben", "10B", 14, "Blue"], ["Chloe", "11A", 16, "Green"], ["Dan", "10B", 15, "Red"],
    ["Ella", "11B", 15, "Blue"], ["Finn", "11A", 16, "Red"], ["Grace", "10A", 14, "Green"], ["Hari", "11B", 16, "Blue"]];
  var OPS = ["=", ">", "<", ">=", "<=", "!="];
  document.querySelectorAll("[data-sql]").forEach(function (box, n) {
    box.innerHTML = '<p class="spdl">SELECT these fields</p><div class="seg sqlf">' + ["*"].concat(F).map(function (f, i) {
      return '<label><input type="checkbox" value="' + f + '"' + (f === "name" || f === "form" ? " checked" : "") + "><span>" + f + "</span></label>";
    }).join("") + "</div>" +
      '<p class="spdl">WHERE</p><div class="sqlw"><select class="sqf" aria-label="Field">' + ["(no WHERE)"].concat(F).map(function (f, i) { return "<option" + (f === "age" ? " selected" : "") + ">" + f + "</option>"; }).join("") + "</select>" +
      '<select class="sqo" aria-label="Comparison">' + OPS.map(function (o) { return "<option" + (o === ">" ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select>" +
      '<input class="sqv" type="text" value="14" aria-label="Value" autocomplete="off" spellcheck="false"></div>' +
      '<pre class="sqlq" aria-live="polite"></pre><p class="spdl sqlhow"></p><div class="ltab"><table class="tbl sqltab"></table></div><p class="spdl">Result</p><div class="ltab"><table class="tbl sqlres"></table></div>';
    function draw() {
      var picks = [].map.call(box.querySelectorAll(".sqlf input:checked"), function (c) { return c.value; });
      var star = picks.indexOf("*") > -1, cols = star ? F : F.filter(function (f) { return picks.indexOf(f) > -1; });
      var wf = box.querySelector(".sqf").value, op = box.querySelector(".sqo").value, raw = box.querySelector(".sqv").value.trim();
      var where = F.indexOf(wf) > -1, isNum = wf === "age", val = isNum ? +raw : raw.replace(/^["']|["']$/g, "");
      box.querySelector(".sqo").disabled = box.querySelector(".sqv").disabled = !where;
      function test(r) {
        if (!where) return true;
        var x = r[F.indexOf(wf)], y = val;
        if (!isNum) { x = String(x).toLowerCase(); y = String(y).toLowerCase(); }
        return { "=": x == y, ">": x > y, "<": x < y, ">=": x >= y, "<=": x <= y, "!=": x != y }[op];
      }
      var shown = isNum ? raw : '"' + mbzEsc(val) + '"';
      box.querySelector(".sqlq").innerHTML = "SELECT " + (star ? "*" : cols.join(", ") || "<mark>pick a field</mark>") + "\nFROM Students" + (where ? "\nWHERE " + wf + " " + mbzEsc(op) + " " + shown : "") + ";";
      var hits = ROWS.filter(test);
      box.querySelector(".sqlhow").textContent = "The Students table: " + hits.length + " of " + ROWS.length + " records match";
      box.querySelector(".sqltab").innerHTML = "<thead><tr>" + F.map(function (f) { return "<th" + (cols.indexOf(f) > -1 ? ' class="pick"' : "") + ">" + f + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ROWS.map(function (r) { var ok = test(r); return "<tr" + (ok ? ' class="hit"' : ' class="miss"') + ">" + r.map(function (v, i) { return "<td" + (ok && cols.indexOf(F[i]) > -1 ? ' class="pick"' : "") + ">" + v + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
      box.querySelector(".sqlres").innerHTML = cols.length ? "<thead><tr>" + cols.map(function (f) { return "<th>" + f + "</th>"; }).join("") + "</tr></thead><tbody>" +
        (hits.length ? hits.map(function (r) { return "<tr>" + cols.map(function (f) { return "<td>" + r[F.indexOf(f)] + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="' + cols.length + '">No records match</td></tr>') + "</tbody>" : "";
    }
    box.addEventListener("input", draw); box.addEventListener("change", function (ev) {
      if (ev.target.value === "*" && ev.target.checked) box.querySelectorAll('.sqlf input:not([value="*"])').forEach(function (c) { c.checked = false; });
      else if (ev.target.closest(".sqlf") && ev.target.checked) box.querySelector('.sqlf input[value="*"]').checked = false;
      if (ev.target.classList.contains("sqf")) box.querySelector(".sqv").value = ev.target.value === "age" ? "15" : ev.target.value === "form" ? "10B" : ev.target.value === "house" ? "Red" : ev.target.value === "name" ? "Ava" : "";
      draw();
    });
    draw();
  });
})();

// Random numbers: <div class="sim" data-dice></div>. random(1, 6) / random.randint(1, 6), one roll or 600 at once.
(function () {
  document.querySelectorAll("[data-dice]").forEach(function (box) {
    box.innerHTML = '<div class="nsteps">' + mbzStep("dlo", "Lowest", 1, 0, 10) + mbzStep("dhi", "Highest", 6, 1, 12) + "</div>" +
      '<pre class="sqlq dcode"></pre><div class="dbig" aria-live="polite">?</div>' +
      '<div class="stepbar"><button type="button" class="stepbtn droll1">Roll once</button><button type="button" class="stepbtn main droll">Roll 600 times</button></div>' +
      '<div class="dbars"></div><p class="muted small dnote"></p>';
    var counts = {}, total = 0;
    function lohi() { var lo = Math.round(+box.querySelector(".dlo").value || 0), hi = Math.round(+box.querySelector(".dhi").value || 0); if (hi < lo) hi = lo; return [lo, hi]; }
    function roll(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
    function bars() {
      var lh = lohi(), max = 1;
      for (var k = lh[0]; k <= lh[1]; k++) max = Math.max(max, counts[k] || 0);
      box.querySelector(".dbars").classList.toggle("many", lh[1] - lh[0] > 7);
      box.querySelector(".dbars").innerHTML = total ? Array.apply(null, Array(lh[1] - lh[0] + 1)).map(function (_, i) {
        var k = lh[0] + i, c = counts[k] || 0;
        return '<span class="dbar"><span class="bar" style="height:' + Math.round(6 + 94 * c / max) + '%"></span><b>' + k + "</b><i>" + c + "</i></span>";
      }).join("") : "";
      box.querySelector(".dnote").textContent = total ? total + " rolls so far. Every number from " + lh[0] + " to " + lh[1] + " (both included) comes up about as often." : "";
    }
    function draw() {
      var lh = lohi(); counts = {}; total = 0;
      box.querySelector(".dcode").textContent = "# OCR\nroll = random(" + lh[0] + ", " + lh[1] + ")\n# Python (after import random)\nroll = random.randint(" + lh[0] + ", " + lh[1] + ")";
      box.querySelector(".dbig").textContent = "?"; bars();
    }
    box.querySelector(".droll1").addEventListener("click", function () {
      var lh = lohi(), r = roll(lh[0], lh[1]), big = box.querySelector(".dbig");
      counts[r] = (counts[r] || 0) + 1; total++;
      big.textContent = r; big.classList.remove("pop"); void big.offsetWidth; big.classList.add("pop"); bars();
    });
    box.querySelector(".droll").addEventListener("click", function () {
      var lh = lohi();
      for (var i = 0; i < 600; i++) { var r = roll(lh[0], lh[1]); counts[r] = (counts[r] || 0) + 1; total++; }
      box.querySelector(".dbig").textContent = r; bars();
    });
    mbzStepWire(box, draw);
    draw();
  });
})();

// ---- Robust programs (2.3): validation, logins, readable code, test plans ----
// Validation: <div class="sim" data-valid></div>. An age box (11 to 18). Turn checks on and see what gets through.
(function () {
  document.querySelectorAll("[data-valid]").forEach(function (box, n) {
    var tries = ["14", "11", "18", "", "ten", "250", "-3", "12.5"];
    box.innerHTML = '<label class="spdl" for="va' + n + '">A sign-up form asks for your age. Only ages 11 to 18 are allowed.</label>' +
      '<input class="crkin" id="va' + n + '" type="text" value="ten" autocomplete="off" spellcheck="false">' +
      '<div class="seg vaq">' + tries.map(function (x) { return '<button type="button" class="stepbtn" data-x="' + x + '">' + (x === "" ? "(empty)" : x) + "</button>"; }).join("") + "</div>" +
      '<p class="spdl vahd">Validation checks</p>' +
      [["vp", "Presence check: something must be entered"], ["vt", "Type check: it must be a whole number"], ["vr", "Range check: it must be from 11 to 18"]].map(function (c) {
        return '<label class="tick"><input type="checkbox" class="' + c[0] + '"><span>' + c[1] + "</span></label>";
      }).join("") +
      '<div class="stepbar"><button type="button" class="stepbtn main vago">Submit</button></div>' +
      '<p class="task vares" aria-live="polite">Pick an age, or type one, then press Submit. Start with every check turned off.</p>';
    var inp = box.querySelector("input.crkin"), res = box.querySelector(".vares");
    function on(c) { return box.querySelector("." + c).checked; }
    function submit() {
      var s = inp.value.trim(), whole = /^[-+]?\d+$/.test(s), v = whole ? parseInt(s, 10) : NaN, q = '"' + mbzEsc(s) + '"';
      res.classList.remove("done", "bad");
      if (on("vp") && s === "") { res.classList.add("done"); res.innerHTML = "<b>Rejected by the presence check.</b> The box is empty, so the form asks again."; return; }
      if (on("vt") && s !== "" && !whole) { res.classList.add("done"); res.innerHTML = "<b>Rejected by the type check.</b> " + q + " is not a whole number, so the form asks again."; return; }
      if (on("vr") && whole && (v < 11 || v > 18)) { res.classList.add("done"); res.innerHTML = "<b>Rejected by the range check.</b> " + v + " is not from 11 to 18, so the form asks again."; return; }
      if (s === "") { res.classList.add("bad"); res.innerHTML = "<b>Accepted an empty box!</b> The program now has no age to work with. Which check would stop this?"; return; }
      if (!whole) { res.classList.add("bad"); res.innerHTML = "<b>Accepted " + q + "!</b> The program crashes when it tries to do maths with it. Which check would stop this?"; return; }
      if (v < 11 || v > 18) { res.classList.add("bad"); res.innerHTML = "<b>Accepted " + v + "!</b> It is a whole number, but it makes no sense for this form. Which check would stop this?"; return; }
      res.classList.add("done");
      res.innerHTML = "<b>Accepted " + v + ".</b> That is a sensible age. Validation can only check data is sensible, not that it is true: it can't tell if this is really your age.";
    }
    box.querySelector(".vaq").addEventListener("click", function (ev) { var b = ev.target.closest("[data-x]"); if (b) { inp.value = b.getAttribute("data-x"); submit(); } });
    box.querySelector(".vago").addEventListener("click", submit);
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") submit(); });
  });
})();

// Login with a limit: <div class="sim" data-login></div>. Three tries, then locked out. A pretend bot shows why the limit matters.
(function () {
  var PW = "Pa55word";
  document.querySelectorAll("[data-login]").forEach(function (box, n) {
    box.innerHTML = '<label class="spdl" for="lg' + n + '">Password (it is <span class="mono">' + PW + '</span>, but try some wrong ones first)</label>' +
      '<input class="crkin" id="lg' + n + '" type="text" value="" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<label class="tick"><input type="checkbox" class="lglim" checked><span>Lock the account after 3 wrong attempts</span></label>' +
      '<div class="stepbar"><button type="button" class="stepbtn lgbot">Let a bot guess</button><button type="button" class="stepbtn main lggo">Log in</button></div>' +
      '<p class="task lgres" aria-live="polite">3 attempts left.</p>';
    var inp = box.querySelector("input.crkin"), lim = box.querySelector(".lglim"), res = box.querySelector(".lgres"), left = 3, locked = false, timer = null;
    function reset() { clearInterval(timer); left = 3; locked = false; inp.disabled = false; res.classList.remove("done", "bad"); res.textContent = lim.checked ? "3 attempts left." : "No limit: you can try as many times as you like."; }
    function lockOut(extra) { locked = true; inp.disabled = true; res.classList.add("done"); res.innerHTML = "<b>Locked out.</b> " + extra + ' <button type="button" class="stepbtn again lgagain">' + mbzIcon(MBZ_AGAIN) + "<span>Start again</span></button>"; }
    function attempt(pw) {
      if (locked) return;
      res.classList.remove("done", "bad");
      if (pw === PW) { res.classList.add("done"); res.innerHTML = '<b>Access granted.</b> <button type="button" class="stepbtn again lgagain">' + mbzIcon(MBZ_AGAIN) + "<span>Start again</span></button>"; locked = true; inp.disabled = true; return; }
      if (!lim.checked) { res.textContent = "Wrong password. No limit, so you can keep guessing."; return; }
      left--;
      if (left <= 0) lockOut("Three wrong passwords. Someone guessing, or a brute-force program, can't keep trying.");
      else res.textContent = "Wrong password. " + left + (left === 1 ? " attempt" : " attempts") + " left.";
    }
    box.querySelector(".lggo").addEventListener("click", function () { attempt(inp.value); });
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") attempt(inp.value); });
    box.querySelector(".lgbot").addEventListener("click", function () {
      reset();
      var tries = 0, goal = lim.checked ? 3 : 48213;
      res.innerHTML = "The bot is guessing…";
      timer = setInterval(function () {
        tries = Math.min(goal, tries + (lim.checked ? 1 : 1709));
        if (lim.checked) {
          left = 3 - tries;
          if (tries >= 3) { clearInterval(timer); lockOut("The bot made 3 wrong guesses and was stopped. That is how a limit defeats a brute-force attack."); }
          else res.textContent = "Guess " + tries + " was wrong. " + left + (left === 1 ? " attempt" : " attempts") + " left.";
        } else {
          res.textContent = "Guesses so far: " + tries.toLocaleString("en-GB");
          if (tries >= goal) { clearInterval(timer); res.classList.add("bad"); res.innerHTML = "<b>The bot got in after " + goal.toLocaleString("en-GB") + " guesses.</b> With no limit, it just keeps trying. Turn the lock back on."; }
        }
      }, lim.checked ? 600 : 40);
    });
    lim.addEventListener("change", reset);
    box.addEventListener("click", function (ev) { if (ev.target.closest(".lgagain")) { reset(); inp.value = ""; } });
  });
})();

// Maintainable code: <div class="sim" data-maint></div>. Tick each improvement and watch the same program get easier to read.
(function () {
  document.querySelectorAll("[data-maint]").forEach(function (box) {
    box.innerHTML = '<p class="spdl">This program works, but it is hard to read. Make it easier to maintain:</p>' +
      [["mn", "Use sensible names"], ["mi", "Indent the code inside the if"], ["mc", "Add comments"]].map(function (c) {
        return '<label class="tick"><input type="checkbox" class="' + c[0] + '"><span>' + c[1] + "</span></label>";
      }).join("") + '<pre class="code-ex numbered mtcode"></pre><p class="trsay mtsay" aria-live="polite"></p>';
    function on(c) { return box.querySelector("." + c).checked; }
    function draw() {
      var nm = on("mn"), ind = on("mi"), cm = on("mc"), a = nm ? "length" : "a", b = nm ? "width" : "b", c = nm ? "area" : "c", lines = [];
      if (cm) lines.push("// Area of a room");
      lines.push(a + ' = float(input("Length"))', b + ' = float(input("Width"))', c + " = " + a + " * " + b);
      if (cm) lines.push("// Warn if it is a big room");
      lines.push("if " + c + " > 100 then", (ind ? "    " : "") + 'print("Big room")', "endif", "print(" + c + ")");
      box.querySelector(".mtcode").innerHTML = lines.map(function (l) { return '<span class="ln">' + mbzEsc(l) + "</span>\n"; }).join("");
      var done = [nm, ind, cm].filter(Boolean).length;
      box.querySelector(".mtsay").textContent = done === 3 ? "Much easier to read and fix. And the program still does exactly the same thing." :
        done === 0 ? "Can you tell what a, b and c store? Tick an improvement." : done + " of 3 done. The program does exactly the same thing, but it is easier to understand.";
    }
    box.addEventListener("change", draw);
    draw();
  });
})();

// Test plan: <div class="sim" data-testplan></div>. Run five tests on a program that should accept ages 11 to 16, then refine it.
(function () {
  var TESTS = [["13", "Normal", "Accepted"], ["11", "Boundary", "Accepted"], ["16", "Boundary", "Accepted"], ["25", "Invalid", "Error message"], ['"ten"', "Erroneous", "Error message"]];
  document.querySelectorAll("[data-testplan]").forEach(function (box) {
    box.innerHTML = '<p class="spdl">This program should accept ages from 11 to 16.</p><pre class="code-ex numbered tpcode"></pre>' +
      '<div class="tblwrap"><table class="tbl tptab"><thead><tr><th>Data</th><th>Type</th><th>Expected</th><th>Actual</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="stepbar"><button type="button" class="stepbtn main tpgo">Run the tests</button></div>' +
      '<p class="task tpres" aria-live="polite">Press Run the tests to fill in the actual results.</p>' +
      '<div class="tpfix" hidden><p class="spdl">Refine the program:</p>' +
      '<label class="tick"><input type="checkbox" class="tfa"><span>Use &gt;= and &lt;= so 11 and 16 are allowed</span></label>' +
      '<label class="tick"><input type="checkbox" class="tfb"><span>Check the input is a whole number before using it</span></label></div>';
    function on(c) { return box.querySelector("." + c).checked; }
    function code() {
      var a = on("tfa"), b = on("tfb"), o1 = a ? ">=" : ">", o2 = a ? "<=" : "<", L;
      if (!b) L = ['age = int(input("Age: "))', "if age " + o1 + " 11 and age " + o2 + " 16:"];
      else L = ['age = input("Age: ")', "if not age.isdigit():", '    print("Error")', "elif int(age) " + o1 + " 11 and int(age) " + o2 + " 16:"];
      L = L.concat(['    print("Accepted")', "else:", '    print("Error")']);
      box.querySelector(".tpcode").innerHTML = L.map(function (l) { return '<span class="ln">' + mbzEsc(l) + "</span>\n"; }).join("");
    }
    function actual(d) {
      var s = d.replace(/"/g, ""), whole = /^\d+$/.test(s);
      if (!whole) return on("tfb") ? "Error message" : "Crashed";
      var v = +s, ok = on("tfa") ? v >= 11 && v <= 16 : v > 11 && v < 16;
      return ok ? "Accepted" : "Error message";
    }
    function table(run) {
      box.querySelector(".tptab tbody").innerHTML = TESTS.map(function (t) {
        var act = run ? actual(t[0]) : "", pass = act === t[2];
        return "<tr" + (run ? ' class="' + (pass ? "tpok" : "tpbad") + '"' : "") + '><td class="mono">' + mbzEsc(t[0]) + "</td><td>" + t[1] + "</td><td>" + t[2] + "</td><td>" +
          (run ? "<b>" + act + "</b> " + (pass ? "&#10003;" : "&#10007;") : '<span class="muted">Not run</span>') + "</td></tr>";
      }).join("");
      if (!run) return;
      var fails = TESTS.filter(function (t) { return actual(t[0]) !== t[2]; }), res = box.querySelector(".tpres"), why = [];
      res.classList.remove("done", "bad");
      if (!fails.length) { res.classList.add("done"); res.innerHTML = "<b>All 5 tests passed.</b> Testing found the errors, and refining the program fixed them."; return; }
      res.classList.add("bad");
      if (!on("tfa")) why.push("11 and 16 should be accepted, but they were rejected. That is a <b>logic error</b> at the boundaries: look at the &gt; and &lt; on line " + (on("tfb") ? 4 : 2) + ".");
      if (!on("tfb")) why.push('"ten" made the program crash, because int() can\'t turn text into a number. The program needs to check the input first.');
      res.innerHTML = "<b>" + (TESTS.length - fails.length) + " of 5 tests passed.</b> " + why.join(" ");
      box.querySelector(".tpfix").hidden = false;
    }
    box.querySelector(".tpgo").addEventListener("click", function () { table(true); });
    box.addEventListener("change", function (ev) {
      if (!ev.target.closest(".tpfix")) return;
      code(); table(false);
      var res = box.querySelector(".tpres"); res.classList.remove("done", "bad"); res.textContent = "The program has changed, so run the tests again.";
    });
    code(); table(false);
  });
})();

// ---- Utility software (1.5.2) ----
// Defragmenter: <div class="sim" data-defrag></div>. Read a file and count the read head's jumps, delete and save to fragment it, then defragment.
(function () {
  var START = "A1 A2 B1 B2 C1 C2 C3 _ A3 D1 D2 B3 _ C4 A4 D3 _ _ C5 D4 _ _ _ _";
  var NAMES = { A: "photo", B: "essay", C: "game", D: "song", E: "video" };
  document.querySelectorAll("[data-defrag]").forEach(function (box) {
    box.innerHTML = '<div class="seg dfkind" role="group" aria-label="Type of drive"><button type="button" class="stepbtn on" data-k="hdd" aria-pressed="true">Hard disk (magnetic)</button><button type="button" class="stepbtn" data-k="ssd" aria-pressed="false">SSD (solid state)</button></div>' +
      '<div class="blocks disk" aria-label="The blocks on the disk"></div>' +
      '<p class="spdl">Read a file:</p><div class="seg dfread"></div>' +
      '<div class="stepbar dfbar"><button type="button" class="stepbtn dfdel">Delete the essay</button><button type="button" class="stepbtn dfsave">Save a video</button>' +
      '<button type="button" class="stepbtn main dfgo">Defragment</button><button type="button" class="stepbtn dfreset">' + mbzIcon(MBZ_AGAIN) + "<span>Start again</span></button></div>" +
      '<p class="trsay dfsay" aria-live="polite"></p>';
    var cells, ssd = false, busy = null, disk = box.querySelector(".disk"), say = box.querySelector(".dfsay");
    function load() { cells = START.split(" ").map(function (c) { return c === "_" ? null : { f: c[0], n: +c.slice(1) }; }); }
    function files() { var s = {}; cells.forEach(function (c) { if (c) s[c.f] = 1; }); return Object.keys(s).sort(); }
    function draw(hl) {
      disk.innerHTML = cells.map(function (c, i) {
        return c ? '<i class="' + c.f.toLowerCase() + (hl && hl.indexOf(i) > -1 ? " rd" : "") + (hl && hl[hl.length - 1] === i ? " head" : "") + '" title="' + NAMES[c.f] + ", part " + c.n + '">' + c.f + c.n + "</i>" : '<i class="f"></i>';
      }).join("");
      box.querySelector(".dfread").innerHTML = files().map(function (f) { return '<button type="button" class="stepbtn" data-f="' + f + '">' + f + ": " + NAMES[f] + "</button>"; }).join("");
      box.querySelector(".dfdel").disabled = files().indexOf("B") < 0;
      box.querySelector(".dfsave").disabled = files().indexOf("E") > -1 || cells.filter(function (c) { return !c; }).length < 5;
    }
    function stop() { clearInterval(busy); busy = null; }
    function read(f) {
      stop();
      var order = [];
      cells.forEach(function (c, i) { if (c && c.f === f) order.push([c.n, i]); });
      order.sort(function (a, b) { return a[0] - b[0]; });
      var idx = order.map(function (o) { return o[1]; }), jumps = 0;
      for (var k = 1; k < idx.length; k++) if (idx[k] !== idx[k - 1] + 1) jumps++;
      if (ssd) {
        draw(idx);
        say.innerHTML = "An SSD has <b>no read head</b>. Every block is just as quick to reach, so it doesn't matter that the " + NAMES[f] + " is in " + (jumps + 1) + (jumps ? " pieces." : " piece.");
        return;
      }
      var step = 0;
      say.textContent = "Reading the " + NAMES[f] + "…";
      busy = setInterval(function () {
        step++;
        draw(idx.slice(0, step));
        if (step >= idx.length) {
          stop();
          say.innerHTML = jumps ? "To read the " + NAMES[f] + ", the read head had to <b>jump " + jumps + (jumps === 1 ? " time" : " times") + "</b> to find its pieces. Every jump wastes time on a hard disk."
            : "The " + NAMES[f] + " is in one piece, so the read head read it <b>without jumping</b>. That's quick.";
        }
      }, 350);
    }
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b || b.disabled) return;
      if (b.hasAttribute("data-k")) {
        ssd = b.getAttribute("data-k") === "ssd";
        box.querySelectorAll(".dfkind button").forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
        stop(); draw(); say.textContent = ssd ? "Now it's an SSD. Try reading a file, or defragmenting." : "Now it's a hard disk, with a read head that moves to each block.";
        return;
      }
      if (b.hasAttribute("data-f")) { read(b.getAttribute("data-f")); return; }
      stop();
      if (b.classList.contains("dfdel")) {
        cells = cells.map(function (c) { return c && c.f === "B" ? null : c; }); draw();
        say.innerHTML = "The essay is deleted. Its blocks are now <b>gaps</b> of free space, spread around the disk.";
      } else if (b.classList.contains("dfsave")) {
        var n = 0; cells = cells.map(function (c) { if (!c && n < 5) { n++; return { f: "E", n: n }; } return c; }); draw();
        say.innerHTML = "The video was saved into the first free gaps it found, so it is split into pieces. This is how a disk becomes <b>fragmented</b>. Try reading it.";
      } else if (b.classList.contains("dfgo")) {
        if (ssd) { say.innerHTML = "<b>Don't defragment an SSD.</b> It gives no speed gain, and all the extra writing wears it out sooner."; return; }
        var used = cells.filter(Boolean).sort(function (x, y) { return x.f < y.f ? -1 : x.f > y.f ? 1 : x.n - y.n; });
        cells = used.concat(Array(cells.length - used.length).fill(null)); draw();
        say.innerHTML = "<b>Defragmented.</b> Each file's pieces now sit together, and the free space is in one block at the end. Read a file again: no jumps.";
      } else if (b.classList.contains("dfreset")) { load(); draw(); say.textContent = "Back to the start. Read a file to see how far the read head has to jump."; }
    });
    load(); draw();
    say.textContent = "This disk is fragmented. Read a file to see how far the read head has to jump.";
  });
})();

// Put it in order: <div class="sim" data-order data-done="..."><ol><li>first</li><li>second</li>..</ol></div>.
// The steps are shuffled; tap them in the right order. Works for any list of steps.
(function () {
  document.querySelectorAll("[data-order]").forEach(function (box) {
    var steps = Array.prototype.map.call(box.querySelectorAll("ol > li"), function (li) { return li.innerHTML; }), done = box.getAttribute("data-done") || "";
    function shuffled() {
      var a = steps.map(function (_, i) { return i; });
      do { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } } while (a.every(function (v, i) { return v === i; }));
      return a;
    }
    function start() {
      var order = shuffled(), next = 0;
      box.innerHTML = '<p class="spdl">Tap the steps in the right order. Each one gets its number.</p><div class="ordpool">' +
        order.map(function (i) { return '<button type="button" class="ordbtn" data-i="' + i + '"><span class="ordn"></span>' + steps[i] + "</button>"; }).join("") +
        '</div><p class="trsay ordsay" aria-live="polite">What happens first?</p>';
      var say = box.querySelector(".ordsay");
      box.querySelector(".ordpool").addEventListener("click", function (ev) {
        var b = ev.target.closest(".ordbtn"); if (!b) return;
        if (+b.getAttribute("data-i") !== next) {
          b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope");
          say.textContent = "Not yet. Something else has to happen before that.";
          return;
        }
        // the right step stays where it is and gets its number, so the activity never changes size
        b.classList.add("used"); b.disabled = true; b.querySelector(".ordn").textContent = next + 1; next++;
        if (next === steps.length) {
          say.innerHTML = "<b>All in the right order.</b> " + done + ' <button type="button" class="stepbtn again ordagain">' + mbzIcon(MBZ_AGAIN) + "<span>Try again</span></button>";
          box.querySelector(".ordagain").addEventListener("click", start);
        } else say.textContent = "Yes. What comes next?";
      });
    }
    start();
  });
})();

// ---- Languages (2.5.1) ----
// Compiler or interpreter: <div class="sim" data-xlate></div>. The same program with two errors, translated each way.
(function () {
  var GOOD = ['name = "Sam"', 'print("Hello " + name)', "score = 10", "print(score)", "score = score * 2", "print(score)"];
  var OUT = { 1: "Hello Sam", 3: "10", 5: "20" };
  var BAD = { 3: ["pritn(score)", "pritn is not a command"], 5: ["print(score", "missing ) at the end"] };
  document.querySelectorAll("[data-xlate]").forEach(function (box) {
    box.innerHTML = '<pre class="code-ex numbered xlcode"></pre>' +
      '<label class="tick"><input type="checkbox" class="xlfix"><span>Fix the two errors</span></label>' +
      '<div class="stepbar"><button type="button" class="stepbtn xlint">Use an interpreter</button><button type="button" class="stepbtn main xlcomp">Use a compiler</button></div>' +
      '<p class="spdl" style="margin-top:14px">Output</p><pre class="sqlq xlout" aria-live="polite"></pre><p class="trsay xlsay" aria-live="polite"></p><p class="muted small xlcount"></p>';
    var fix = box.querySelector(".xlfix"), out = box.querySelector(".xlout"), say = box.querySelector(".xlsay"), timer = null, exe = false, nI = 0, nC = 0;
    function lines() { return GOOD.map(function (g, i) { return !fix.checked && BAD[i] ? BAD[i][0] : g; }); }
    function draw(cur, errs) {
      box.querySelector(".xlcode").innerHTML = lines().map(function (l, i) {
        var cls = (i === cur ? " xlcur" : "") + (errs && errs.indexOf(i) > -1 ? " xlerr" : "");
        return '<span class="ln' + cls + '">' + mbzEsc(l) + "</span>\n";
      }).join("");
    }
    function count() { box.querySelector(".xlcount").textContent = "Lines translated so far: interpreter " + nI + ", compiler " + nC + "."; }
    function busy(b) { box.querySelectorAll(".stepbar button, .xlfix").forEach(function (x) { x.disabled = b; }); }
    function interp() {
      var i = 0, shown = [];
      out.textContent = ""; say.textContent = "The interpreter translates one line, runs it, then moves on to the next…"; busy(true);
      timer = setInterval(function () {
        if (i >= GOOD.length) { clearInterval(timer); busy(false); draw(); say.innerHTML = "<b>Done.</b> Every line was translated and run, one at a time. Press it again and it has to translate every line all over again."; return; }
        nI++; count();
        if (!fix.checked && BAD[i]) {
          clearInterval(timer); busy(false); draw(i, [i]);
          shown.push("Error on line " + (i + 1) + ": " + BAD[i][1]); out.textContent = shown.join("\n");
          say.innerHTML = "The interpreter ran lines 1 to " + i + ", then <b>stopped at the first error</b>, on line " + (i + 1) + ". It's easy to find, but there could be more errors after it.";
          return;
        }
        draw(i); if (OUT[i]) { shown.push(OUT[i]); out.textContent = shown.join("\n"); }
        i++;
      }, 650);
    }
    function comp() {
      if (exe && fix.checked) { out.textContent = GOOD.map(function (_, i) { return OUT[i]; }).filter(Boolean).join("\n"); draw(); say.innerHTML = "Ran <b>hello.exe</b> again. No translating this time, so it starts straight away. Users only get the .exe, not the source code."; return; }
      var i = 0; out.textContent = ""; say.textContent = "The compiler translates the whole program first…"; busy(true);
      timer = setInterval(function () {
        if (i < GOOD.length) { draw(i); nC++; count(); i++; return; }
        clearInterval(timer); busy(false);
        var errs = Object.keys(BAD).map(Number).filter(function () { return !fix.checked; });
        if (errs.length) {
          draw(-1, errs);
          out.textContent = errs.map(function (e) { return "Error on line " + (e + 1) + ": " + BAD[e][1]; }).join("\n");
          say.innerHTML = "<b>" + errs.length + " errors found</b>, listed together at the end. <b>Nothing runs</b> until every error is fixed.";
          return;
        }
        exe = true; draw();
        out.textContent = "Made hello.exe\n" + GOOD.map(function (_, k) { return OUT[k]; }).filter(Boolean).join("\n");
        say.innerHTML = "No errors, so the compiler made an <b>executable file</b>, hello.exe, and it ran. Press it again: the .exe runs without translating again.";
      }, 220);
    }
    box.querySelector(".xlint").addEventListener("click", interp);
    box.querySelector(".xlcomp").addEventListener("click", comp);
    fix.addEventListener("change", function () { exe = false; out.textContent = ""; draw(); say.textContent = fix.checked ? "Errors fixed. Try both translators again." : "The two errors are back."; });
    draw(); count(); say.textContent = "This program has two errors. Try each translator and compare what happens.";
  });
})();

// Storage lab: <div data-storlab> with .slrow[data-dev=hdd|opt|ssd] rows (icon, .meter span, .slsay).
// Pick a test; each row's bar shows how well that type does. Speed is a race.
(function () {
  var TESTS = [
    { k: "speed", t: "Speed", q: "Copy a 10 GB film from each one.",
      hdd: [45, "ok", "About 1 minute", "Medium. The disk has to spin round to the right place."],
      opt: [15, "slow", "About 5 minutes", "Slow. A laser reads the disc as it spins."],
      ssd: [100, "fast", "About 5 seconds", "Fast. No moving parts, so no waiting for a disk to spin."],
      ex: "Solid state is fastest, because it has no moving parts." },
    { k: "drop", t: "Drop it", q: "Drop each one on the floor.",
      hdd: [25, "slow", "May break", "The read head sits just above a spinning disk. A knock can make it crash into the disk."],
      opt: [60, "ok", "Scratched?", "The disc often survives, but a scratch can stop the laser reading the data."],
      ssd: [100, "fast", "Still works", "No moving parts to break."],
      ex: "Solid state is the most durable, because it has no moving parts." },
    { k: "cap", t: "Capacity", q: "How much can one hold?",
      hdd: [100, "fast", "High", "Often 1 TB to 20 TB."],
      opt: [12, "slow", "Low", "A Blu-ray holds 25 to 100 GB. A DVD holds 4.7 GB."],
      ssd: [65, "fast", "Medium to high", "Often 256 GB to 4 TB."],
      ex: "Magnetic hard disks have the highest capacity, so they suit backups and servers." },
    { k: "cost", t: "Cost", q: "How cheap is it to store each GB?",
      hdd: [100, "fast", "Lowest cost", "The cheapest way to store a lot of data."],
      opt: [70, "fast", "Low cost", "Each disc costs very little, so it is cheap to give out lots of copies."],
      ssd: [30, "slow", "Highest cost", "Costs the most for each GB, though prices keep falling."],
      ex: "Magnetic has the lowest cost per GB. Optical discs are cheap to make in bulk." },
    { k: "carry", t: "Carry it", q: "Carry it around in a bag every day.",
      hdd: [35, "slow", "Heavier", "Bigger and heavier, and knocks can damage the moving parts."],
      opt: [70, "ok", "Light discs", "Thin and light, but you need a drive to read them, and most laptops don't have one."],
      ssd: [100, "fast", "Small and light", "A USB stick fits on a keyring."],
      ex: "Solid state is the smallest and lightest, so it suits phones, cameras and laptops." }
  ];
  document.querySelectorAll("[data-storlab]").forEach(function (box, n) {
    var rows = box.querySelectorAll(".slrow"), timers = [];
    var bar = document.createElement("div");
    bar.className = "seg slseg"; bar.setAttribute("role", "radiogroup"); bar.setAttribute("aria-label", "Test");
    bar.innerHTML = TESTS.map(function (t, i) {
      return '<label><input type="radio" name="slt' + n + '" value="' + i + '"' + (i ? "" : " checked") + "><span>" + t.t + "</span></label>";
    }).join("");
    var q = document.createElement("p"); q.className = "slq";
    var ex = document.createElement("p"); ex.className = "trsay slex"; ex.setAttribute("aria-live", "polite");
    var again = document.createElement("button"); again.type = "button"; again.className = "stepbtn slagain";
    again.innerHTML = mbzIcon(MBZ_AGAIN) + "<span>Race again</span>";
    box.insertBefore(q, box.firstChild); box.insertBefore(bar, q);
    box.appendChild(again); box.appendChild(ex);
    function run() {
      var t = TESTS[+box.querySelector("input:checked").value];
      timers.forEach(clearTimeout); timers = [];
      q.innerHTML = "<b>Test:</b> " + t.q;
      again.hidden = t.k !== "speed";
      ex.innerHTML = "<b>Exam words:</b> " + t.ex;
      [].forEach.call(rows, function (r) {
        var d = t[r.getAttribute("data-dev")], m = r.querySelector(".meter span"), say = r.querySelector(".slsay"), lab = r.querySelector(".slres");
        m.className = d[1]; lab.className = "slres " + d[1];
        if (t.k === "speed" && !MBZ_STILL) {
          var secs = d[0] === 100 ? 0.7 : d[0] === 45 ? 2.6 : 6;
          m.style.transition = "none"; m.style.width = "0%"; lab.textContent = "Copying…"; say.textContent = "";
          void m.offsetWidth;
          m.style.transition = "width " + secs + "s linear";
          m.style.width = "100%";
          timers.push(setTimeout(function () { lab.textContent = d[2]; say.textContent = d[3]; }, secs * 1000));
        } else {
          m.style.transition = ""; m.style.width = (t.k === "speed" ? 100 : d[0]) + "%"; lab.textContent = d[2]; say.textContent = d[3];
        }
      });
    }
    box.addEventListener("change", run);
    again.addEventListener("click", run);
    run();
  });
})();

// Choose and justify: <div data-justify data-opts="A|B|C" [data-ask="question"] [data-l1="Choose a type"]> with ul.jreasons li[data-r] (the reason chips)
// and ol.jcases li[data-a][data-r="r1 r2"][data-model] (one situation each). 1 mark for the choice,
// 1 mark for each of two reasons that fit the situation.
(function () {
  document.querySelectorAll("[data-justify]").forEach(function (box, n) {
    var opts = box.getAttribute("data-opts").split("|");
    var ask = box.getAttribute("data-ask") || "Which type of storage should it use? Give two reasons.";
    var l1 = box.getAttribute("data-l1") || "Choose a type";
    var reasons = [].map.call(box.querySelectorAll(".jreasons li"), function (li) { return [li.getAttribute("data-r"), li.innerHTML]; });
    var cases = [].map.call(box.querySelectorAll(".jcases li"), function (li) {
      var cl = li.cloneNode(true), extra = "";
      cl.querySelectorAll("table, figure").forEach(function (t) { extra += t.outerHTML; t.remove(); });
      return { q: cl.innerHTML.trim(), x: extra, a: li.getAttribute("data-a"), r: li.getAttribute("data-r").split(" "), m: li.getAttribute("data-model") };
    });
    var at = 0, total = 0, done = 0;
    box.innerHTML =
      '<p class="jcount muted small"></p><p class="jq"></p>' +
      '<p class="spdl">1. ' + l1 + '</p><div class="seg jopt" role="radiogroup" aria-label="' + mbzEsc(l1) + '">' +
      opts.map(function (o) { return '<label><input type="radio" name="jo' + n + '" value="' + mbzEsc(o) + '"><span>' + o + "</span></label>"; }).join("") + "</div>" +
      '<p class="spdl">2. Choose two reasons</p><div class="jrs">' +
      reasons.map(function (r) { return '<label class="tick jr"><input type="checkbox" value="' + r[0] + '"><span>' + r[1] + "</span></label>"; }).join("") + "</div>" +
      '<div class="jres" aria-live="polite"></div>' +
      '<div class="jbtns"><button type="button" class="stepbtn main jcheck">Check my answer</button>' +
      '<button type="button" class="stepbtn main jnext" hidden><span>Next situation</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>";
    var checkBtn = box.querySelector(".jcheck"), nextBtn = box.querySelector(".jnext"), res = box.querySelector(".jres");
    function ticks() { return box.querySelectorAll(".jr input:checked"); }
    function load() {
      var c = cases[at];
      box.querySelector(".jcount").textContent = "Situation " + (at + 1) + " of " + cases.length;
      box.querySelector(".jq").innerHTML = "<b>" + c.q + "</b> " + ask + ' <span class="muted">[3 marks]</span>' + c.x;
      box.querySelectorAll("input").forEach(function (i) { i.checked = false; i.disabled = false; });
      box.querySelectorAll(".jr, .jopt label").forEach(function (l) { l.classList.remove("ok", "no"); });
      res.innerHTML = ""; checkBtn.hidden = false; nextBtn.hidden = true;
    }
    box.addEventListener("change", function (e) {
      if (!e.target.closest(".jr")) return;
      var on = ticks();
      box.querySelectorAll(".jr input").forEach(function (i) { if (!i.checked) i.disabled = on.length >= 2; });
    });
    checkBtn.addEventListener("click", function () {
      var c = cases[at], pick = box.querySelector(".jopt input:checked"), on = ticks();
      if (!pick || on.length < 2) { res.innerHTML = '<p class="trsay">' + (!pick ? "Choose one first." : "Choose two reasons.") + "</p>"; return; }
      var mark = 0, lines = [];
      box.querySelectorAll(".jopt input").forEach(function (i) { if (i.value === c.a) i.parentNode.classList.add("ok"); else if (i.checked) i.parentNode.classList.add("no"); });
      if (pick.value === c.a) { mark++; lines.push('<li class="pro">' + c.a + ' is the best choice. 1 mark.</li>'); }
      else lines.push('<li class="con">The best choice is ' + c.a + ". No mark for " + mbzEsc(pick.value) + ".</li>");
      [].forEach.call(on, function (i) {
        var good = c.r.indexOf(i.value) >= 0, lab = i.closest(".jr"), right = pick.value === c.a;
        lab.classList.add(good ? "ok" : "no");
        if (good && right) mark++;
        lines.push('<li class="' + (good && right ? "pro" : "con") + '">' + lab.textContent +
          (!good ? ". This doesn't fit here." : right ? ". This matters here. 1 mark." : ". This matters here, but it is a reason for " + c.a + ", so no mark.") + "</li>");
      });
      box.querySelectorAll("input").forEach(function (i) { i.disabled = true; });
      total += mark; done++;
      res.innerHTML = '<ul class="pc">' + lines.join("") + "</ul>" +
        '<p class="jmark"><b>' + mark + " out of 3</b></p>" +
        '<p class="trsay"><b>A full-mark answer:</b> ' + c.m + "</p>";
      checkBtn.hidden = true;
      nextBtn.hidden = false;
      nextBtn.innerHTML = at === cases.length - 1 ? mbzIcon(MBZ_AGAIN) + "<span>Start again</span>" : "<span>Next situation</span>" + mbzIcon(MBZ_RIGHT);
      if (at === cases.length - 1) res.insertAdjacentHTML("beforeend", '<p class="jmark">Total: <b>' + total + " out of " + done * 3 + "</b></p>");
    });
    nextBtn.addEventListener("click", function () {
      if (at === cases.length - 1) { at = 0; total = 0; done = 0; } else at++;
      load();
    });
    load();
  });
})();

// Virtual memory: <div class="sim" data-vmem></div>. Open apps until RAM is full; the app used least
// recently is moved to virtual memory on the SSD, and has to be swapped back before it can be used.
(function () {
  var APPS = [["Operating system", "OS", 2], ["Browser", "Browser", 2], ["Game", "Game", 3], ["Music", "Music", 1], ["Photos", "Photos", 2], ["Video call", "Video call", 2]];
  document.querySelectorAll("[data-vmem]").forEach(function (box, n) {
    var cap, st, used, clock, swaps, busy = false;
    box.innerHTML =
      '<div class="spdrow"><span class="spdl">How much RAM?</span><div class="seg vmcap" role="radiogroup">' +
      '<label><input type="radio" name="vmc' + n + '" value="8" checked><span>8 GB</span></label>' +
      '<label><input type="radio" name="vmc' + n + '" value="16"><span>16 GB</span></label></div></div>' +
      '<p class="spdl">Tap an app to open it or switch to it</p><div class="vmapps"></div>' +
      '<p class="spdl vmlab">RAM <span class="muted">(each square is 1 GB)</span></p><div class="vmgrid vmram" aria-hidden="true"></div>' +
      '<p class="spdl vmlab">Virtual memory <span class="muted">(part of the SSD)</span></p><div class="vmgrid vmvm" aria-hidden="true"></div>' +
      '<p class="trsay vmsay" aria-live="polite"></p><p class="muted small vmcount"></p>' +
      '<button type="button" class="stepbtn vmreset">' + mbzIcon(MBZ_AGAIN) + "<span>Close everything</span></button>";
    var appsEl = box.querySelector(".vmapps"), ram = box.querySelector(".vmram"), vm = box.querySelector(".vmvm"), say = box.querySelector(".vmsay");
    appsEl.innerHTML = APPS.slice(1).map(function (a, i) {
      return '<button type="button" class="vmapp c' + (i + 1) + '" data-i="' + (i + 1) + '"><span class="vmdot"></span><span>' + a[0] + '</span><span class="vmst"></span></button>';
    }).join("");
    function inRam() { var t = 0; st.forEach(function (s, i) { if (s === "ram") t += APPS[i][2]; }); return t; }
    function cells(where, total) {
      var out = "";
      st.forEach(function (s, i) { if (s === where) for (var k = 0; k < APPS[i][2]; k++) out += '<i class="c' + i + (k ? " vmx" : "") + '">' + (k ? "" : APPS[i][1]) + "</i>"; });
      var c = out.split("<i").length - 1;
      for (; c < total; c++) out += '<i class="free"></i>';
      return out;
    }
    function draw() {
      ram.innerHTML = cells("ram", cap);
      var inVm = 0; st.forEach(function (s, i) { if (s === "vm") inVm += APPS[i][2]; });
      vm.innerHTML = cells("vm", Math.max(4, Math.ceil(inVm / 4) * 4));
      appsEl.querySelectorAll(".vmapp").forEach(function (b) {
        var s = st[+b.getAttribute("data-i")];
        b.classList.toggle("on", s === "ram"); b.classList.toggle("out", s === "vm");
        b.querySelector(".vmst").textContent = s === "ram" ? "in RAM" : s === "vm" ? "in virtual memory" : "";
        b.setAttribute("aria-label", APPS[+b.getAttribute("data-i")][0] + (s === "ram" ? ", in RAM" : s === "vm" ? ", in virtual memory" : ", closed"));
      });
      box.querySelector(".vmcount").textContent = "RAM used: " + inRam() + " of " + cap + " GB. Swaps so far: " + swaps + ".";
    }
    function list(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
    function use(i) {
      if (busy) return;
      var was = st[i], need = APPS[i][2], moved = [];
      clock++; last[i] = clock;
      if (was === "ram") { say.innerHTML = "<b>" + APPS[i][0] + "</b> is already in RAM, so it is ready straight away."; draw(); return; }
      while (cap - inRam() < need) {
        var lru = -1;
        st.forEach(function (s, k) { if (s === "ram" && k !== 0 && k !== i && (lru < 0 || last[k] < last[lru])) lru = k; });
        if (lru < 0) break;
        st[lru] = "vm"; moved.push(APPS[lru][0]); swaps++;
      }
      var msg = was === "vm" ?
        "<b>" + APPS[i][0] + "</b> was in virtual memory. It has to be copied back into RAM before the CPU can use it. That is slow." :
        "<b>" + APPS[i][0] + "</b> opened. It was copied from secondary storage into RAM.";
      if (moved.length) msg += " RAM was full, so " + list(moved) + (moved.length > 1 ? " were" : " was") + " moved out to virtual memory, because " + (moved.length > 1 ? "they were" : "it was") + " used least recently.";
      if (was === "vm") swaps++;
      st[i] = "ram";
      if (was === "vm" && !MBZ_STILL) {
        busy = true; box.classList.add("vmbusy"); say.innerHTML = "Swapping… please wait.";
        setTimeout(function () { busy = false; box.classList.remove("vmbusy"); say.innerHTML = msg; draw(); }, 1400);
        return;
      }
      say.innerHTML = msg; draw();
    }
    var last;
    function reset() {
      cap = +box.querySelector(".vmcap input:checked").value;
      st = APPS.map(function (a, i) { return i ? "closed" : "ram"; }); last = APPS.map(function () { return 0; });
      clock = 0; swaps = 0; busy = false; box.classList.remove("vmbusy");
      say.innerHTML = "The operating system is always in RAM. Open some apps.";
      draw();
    }
    appsEl.addEventListener("click", function (e) { var b = e.target.closest(".vmapp"); if (b) use(+b.getAttribute("data-i")); });
    box.querySelector(".vmcap").addEventListener("change", reset);
    box.querySelector(".vmreset").addEventListener("click", reset);
    reset();
  });
})();

// Binary addition: <div class="sim" data-badd data-sums="90+57|200+100"></div>. Tap bits to change the
// numbers, then add one column at a time from the right, with carries. A carry out of the 8th column is overflow.
(function () {
  document.querySelectorAll("[data-badd]").forEach(function (box, n) {
    var PV = [128, 64, 32, 16, 8, 4, 2, 1];
    var sums = (box.getAttribute("data-sums") || "90+57|200+100").split("|").map(function (s) { return s.split("+").map(Number); });
    var a, b, col, carry, res, carries;
    function bits(n) { return PV.map(function (v) { return (n & v) ? 1 : 0; }); }
    box.innerHTML =
      '<div class="seg baddp" role="group" aria-label="Pick a sum">' + sums.map(function (s, i) {
        return '<label><input type="radio" name="bp' + n + '" value="' + i + '"' + (i ? "" : " checked") + "><span>" + s[0] + " + " + s[1] + "</span></label>";
      }).join("") + "</div>" +
      '<p class="muted small">Or tap the bits in the top two rows to make your own sum.</p>' +
      '<div class="badd" role="grid" aria-label="Binary addition"></div>' +
      '<p class="trsay baddsay" aria-live="polite"></p>' +
      '<div class="stepbar"><button type="button" class="stepbtn baddreset">' + mbzIcon(MBZ_AGAIN) + '<span>Start again</span></button>' +
      '<button type="button" class="stepbtn main baddgo"><span>Next column</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>";
    var grid = box.querySelector(".badd"), say = box.querySelector(".baddsay"), go = box.querySelector(".baddgo");
    var radios = box.querySelectorAll(".baddp input");
    function load(x, y) { a = bits(x); b = bits(y); reset(); }
    function reset() { col = 8; carry = 0; res = PV.map(function () { return ""; }); carries = PV.map(function () { return ""; }); carries.push(""); say.innerHTML = "Start with the right-hand column, the 1s."; go.disabled = false; draw(); }
    function num(arr) { return arr.reduce(function (s, v, i) { return s + (v === 1 ? PV[i] : 0); }, 0); }
    function draw() {
      var h = '<div class="br br-pv"><span></span>' + PV.map(function (v) { return "<span>" + v + "</span>"; }).join("") + '<span class="bd"></span></div>';
      // carries row: index 0 is the carry out of the 128s column (a 9th bit)
      h += '<div class="br br-c"><span class="bo">' + (carries[8] ? "1" : "") + "</span>" + PV.map(function (v, i) { return "<span>" + (carries[i] || "") + "</span>"; }).join("") + '<span class="bd"></span></div>';
      h += '<div class="br br-a"><span></span>' + a.map(function (v, i) { return '<button type="button" data-r="a" data-i="' + i + '" class="' + (i === col - 1 ? "cur" : "") + '" aria-label="Top number, ' + PV[i] + 's column, ' + v + '">' + v + "</button>"; }).join("") + '<span class="bd">' + num(a) + "</span></div>";
      h += '<div class="br br-b"><span class="bplus">+</span>' + b.map(function (v, i) { return '<button type="button" data-r="b" data-i="' + i + '" class="' + (i === col - 1 ? "cur" : "") + '" aria-label="Bottom number, ' + PV[i] + 's column, ' + v + '">' + v + "</button>"; }).join("") + '<span class="bd">' + num(b) + "</span></div>";
      h += '<div class="br br-r"><span class="bo">' + (col === 0 && carry ? "1" : "") + "</span>" + res.map(function (v, i) { return '<span class="' + (i === col ? "just" : "") + '">' + v + "</span>"; }).join("") + '<span class="bd">' + (col === 0 ? num(res) : "") + "</span></div>";
      grid.innerHTML = h;
    }
    grid.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t) return;
      var arr = t.getAttribute("data-r") === "a" ? a : b, i = +t.getAttribute("data-i");
      arr[i] = 1 - arr[i];
      radios.forEach(function (r) { r.checked = false; });
      reset();
    });
    go.addEventListener("click", function () {
      if (col === 0) return;
      col--;
      var x = a[col], y = b[col], cin = carry, s = x + y + cin;
      res[col] = s % 2; carry = s >= 2 ? 1 : 0;
      if (carry) carries[col === 0 ? 8 : col - 1] = "1";
      var sumTxt = x + " + " + y + (cin ? " + 1 (carried)" : "");
      var rule = s === 0 ? "0" : s === 1 ? "1" : s === 2 ? "10 in binary: write 0, carry 1" : "11 in binary: write 1, carry 1";
      var msg = "<b>" + PV[col] + "s column:</b> " + sumTxt + " = " + s + ", which is " + rule + ".";
      if (s < 2) msg = "<b>" + PV[col] + "s column:</b> " + sumTxt + " = " + rule + ".";
      if (col === 0) {
        var real = num(a) + num(b);
        go.disabled = true;
        if (carry) msg += ' <span class="baddover"><b>Overflow!</b> ' + num(a) + " + " + num(b) + " = " + real + ", which is more than 255. It needs 9 bits, so the carry is lost and the 8 bits show " + num(res) + ".</span>";
        else msg += " <b>Done.</b> " + num(a) + " + " + num(b) + " = " + real + ". Check it: the answer in binary is " + res.join("") + ".";
      }
      say.innerHTML = msg;
      draw();
    });
    box.querySelector(".baddreset").addEventListener("click", reset);
    box.querySelector(".baddp").addEventListener("change", function () {
      var c = box.querySelector(".baddp input:checked"); if (c) { var s = sums[+c.value]; load(s[0], s[1]); }
    });
    load(sums[0][0], sums[0][1]);
  });
})();

// Character codes: <div class="sim" data-chars data-text="Hi!"></div>. Type text; see each character's
// code and binary, and the total bits for 8-bit ASCII or Unicode.
(function () {
  document.querySelectorAll("[data-chars]").forEach(function (box, n) {
    box.innerHTML =
      '<label class="spdl" for="chx' + n + '">Type some text</label>' +
      '<input id="chx' + n + '" class="crkin chin" maxlength="12" autocomplete="off" spellcheck="false" value="' + mbzEsc(box.getAttribute("data-text") || "Hi!") + '">' +
      '<div class="spdrow"><span class="spdl">Character set</span><div class="seg chset" role="radiogroup">' +
      '<label><input type="radio" name="chs' + n + '" value="8" checked><span>ASCII (8 bits)</span></label>' +
      '<label><input type="radio" name="chs' + n + '" value="32"><span>Unicode (32 bits)</span></label></div></div>' +
      '<div class="tblwrap"><table class="tbl chtab"><thead><tr><th>Character</th><th>Code</th><th>Binary</th></tr></thead><tbody></tbody></table></div>' +
      '<p class="trsay chsay" aria-live="polite"></p>';
    var inp = box.querySelector(".chin"), body = box.querySelector(".chtab tbody"), say = box.querySelector(".chsay");
    function draw() {
      var bitsPer = +box.querySelector(".chset input:checked").value;
      var chars = Array.from(inp.value), bad = [];
      body.innerHTML = chars.map(function (c) {
        var code = c.codePointAt(0), bin;
        if (bitsPer === 8 && code > 127) { bad.push(c); bin = '<span class="chbad">Not in ASCII</span>'; }
        else { bin = code.toString(2); while (bin.length < bitsPer) bin = "0" + bin; bin = '<span class="mono">' + (bitsPer === 32 ? bin.replace(/(\d{8})(?=\d)/g, "$1 ") : bin) + "</span>"; }
        return "<tr><td class=\"mono chc\">" + (c === " " ? "<i>space</i>" : mbzEsc(c)) + "</td><td>" + code + "</td><td>" + bin + "</td></tr>";
      }).join("");
      var t = chars.length * bitsPer;
      if (!chars.length) { say.innerHTML = "Type something to see its codes."; return; }
      say.innerHTML = bad.length ? "<b>" + bad.join(" ") + "</b> " + (bad.length > 1 ? "aren't" : "isn't") + " in ASCII. Switch to Unicode, which has a code for every language and emoji, but uses more bits." :
        "<b>" + chars.length + " characters × " + bitsPer + " bits = " + t + " bits</b>, which is " + t / 8 + " bytes." +
        (bitsPer === 8 ? " Codes are in order, so if A is 65, B is 66." : " That's 4 times the size of ASCII, but Unicode can show every language.");
    }
    box.addEventListener("input", draw);
    box.addEventListener("change", draw);
    draw();
  });
})();

// Access rights: <div class="sim" data-access data-users="A|B|C" data-items="Thing:rw|r|-;Other:-|rw|rw">.
// Pick a user to see what they can do with each item: rw = open and change, r = open only, - = no access.
(function () {
  var SAY = { rw: ["ok", "Can open and change"], r: ["ro", "Can open, but not change"], "-": ["no", "No access"] };
  document.querySelectorAll("[data-access]").forEach(function (box, n) {
    var users = box.getAttribute("data-users").split("|");
    var items = box.getAttribute("data-items").split(";").map(function (s) { var p = s.split(":"); return [p[0], p[1].split("|")]; });
    box.innerHTML = '<div class="seg acuser" role="radiogroup" aria-label="User">' + users.map(function (u, i) {
      return '<label><input type="radio" name="acu' + n + '" value="' + i + '"' + (i ? "" : " checked") + "><span>" + u + "</span></label>";
    }).join("") + '</div><ul class="aclist" aria-live="polite"></ul>';
    var list = box.querySelector(".aclist");
    function draw() {
      var u = +box.querySelector(".acuser input:checked").value;
      list.innerHTML = items.map(function (it) {
        var s = SAY[it[1][u]] || SAY["-"];
        return '<li class="ac' + s[0] + '"><span class="acdot" aria-hidden="true"></span><span><b>' + it[0] + "</b><span>" + s[1] + "</span></span></li>";
      }).join("");
    }
    box.addEventListener("change", draw);
    draw();
  });
})();

// Mist: the page content is gently covered on a right-click, when the mouse heads up to the browser's own
// buttons, or when someone leaves the page, so activities and answers can't be looked up with Google Lens.
// Copying from quiz parts marked data-mist (exam questions, Bug Hunt) is blocked too. A tap brings it back.
// Signed-in teachers get html.is-teacher, which shows teacher-only parts such as exam question breakdowns.
(function () {
  try { var u = JSON.parse(localStorage.getItem("mbz-user") || "null"); if (u && u.role === "teacher") {
    document.documentElement.classList.add("is-teacher");
    if (u.admin || u.owner) document.documentElement.classList.add("is-owner");   // admins only: private timetable (/my-day/)
    // Teachers keep Play and also get a gold Host button at the far right (built in build.py NAV, CSS .t-nav). Zack, 2026-12-09.
  } else if (window.MBZ_OPEN) {
    // Open preview (content/auth.json "teach_open_preview", Zack 2026-12-11): anyone who isn't a signed-in teacher
    // sees every teacher and admin page, with sample data where real data would load. Nothing they do there saves.
    window.mbzPreview = true;
    document.documentElement.classList.add("is-teacher", "is-owner", "is-preview");
    var note = function () {
      if (!/^\/(teach|admin|reports|coins|my-day)\//.test(location.pathname)) return;
      var m = document.getElementById("main"); if (!m || document.querySelector(".pv-note")) return;
      var p = document.createElement("p"); p.className = "pv-note"; p.setAttribute("role", "note");
      p.innerHTML = "<b>Preview.</b> Teacher pages are open to everyone for testing. You see sample data, and nothing you change here is saved.";
      m.insertBefore(p, m.firstChild);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", note); else note();
  } } catch (e) {}
})();

// Pupil / Teacher switch in the purple menu bar (look C, Zack 2026-12-12). Only signed-in teachers see it.
// "Pupil" shows the pupil menu (Learn, Practise, Play, Code) so teachers can see the site as pupils do. Remembered.
(function () {
  var root = document.documentElement, sw = document.querySelector(".viewsw");
  if (!sw || !root.classList.contains("is-teacher")) return;
  function set(v, save) {
    root.classList.toggle("view-pupil", v === "pupil");
    sw.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === v ? "true" : "false"); });
    if (save) try { localStorage.setItem("mbz-navview", v); } catch (e) {}
  }
  var v = "teacher"; try { v = localStorage.getItem("mbz-navview") || "teacher"; } catch (e) {}
  set(v, false);
  sw.addEventListener("click", function (ev) { var b = ev.target.closest("button[data-view]"); if (b) set(b.getAttribute("data-view"), true); });
})();

// Switched OFF site-wide (Zack, 2026-12-06): set MIST_ON back to true to bring it back everywhere.
// Pupils playing Pin Point (the /play/ screen with the "geo" look) still get it (Zack, 2026-12-07),
// so they can't Google Lens the street view. The teacher's host screen never gets it.
var MIST_ON = false;
(function () {
  var main = document.getElementById("main");
  if (!main) return;
  function on() {
    if (MIST_ON) return true;
    var g = document.querySelector('#game[data-role="student"]');
    return !!(g && g.getAttribute("data-g") === "geo");
  }
  if (!MIST_ON && !document.querySelector('#game[data-role="student"]')) return;
  var zones = Array.prototype.slice.call(document.querySelectorAll("[data-mist]"));
  var card = null, misted = [];
  // Teachers (signed in from the teacher list) never see the mist, and can right-click and copy as normal.
  function teacher() {
    try { var u = JSON.parse(localStorage.getItem("mbz-user") || "null"); return !!(u && u.role === "teacher"); } catch (e) { return false; }
  }
  if (teacher()) document.documentElement.classList.add("is-teacher");
  // Pin Point pupils: stricter (Zack, 2026-12-07). Street View is hidden completely, not just blurred, and the
  // game also hides when the mouse leaves the game box or a screenshot key is pressed.
  function geo() { var g = document.querySelector('#game[data-role="student"]'); return !!(g && g.getAttribute("data-g") === "geo"); }
  function show(list) {
    if (misted.length || teacher() || !on()) return;
    if (document.fullscreenElement && list[0] === main) list = [document.fullscreenElement];   // full screen: mist the game itself
    misted = list;
    misted.forEach(function (z) { z.classList.add("misted"); z.setAttribute("aria-hidden", "true"); });
    if (geo()) document.documentElement.classList.add("pp-hidden");
    if (!card) {
      card = document.createElement("div");
      card.className = "mist-card";
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", "Page hidden for a moment");
      card.innerHTML = '<p class="mist-t">Resting for a moment</p>' +
        '<p>The page hides when you right-click, copy, or move off the page, so the answers are your own work.</p>' +
        '<button type="button" class="mist-go">Carry on</button>';
      card.querySelector(".mist-go").addEventListener("click", hide);
    }
    card.querySelector("p:not(.mist-t)").textContent = !geo() ? "The page hides when you right-click, copy, or move off the page, so the answers are your own work."
      : soft ? "Street View hides when your mouse leaves the game. Move back into the game to carry on."
      : "Street View hides when you right-click, take a screenshot or leave the game, so every guess is your own.";
    // In full screen only the game itself shows, so the card has to go inside it
    var holder = document.fullscreenElement || document.body;
    if (card.parentNode !== holder) holder.appendChild(card);
    card.hidden = false;
  }
  function hide() {
    if (!misted.length) return;
    misted.forEach(function (z) { z.classList.remove("misted"); z.removeAttribute("aria-hidden"); });
    misted = [];
    document.documentElement.classList.remove("pp-hidden");
    if (card) card.hidden = true;
  }
  function inZone(t) { for (var i = 0; i < zones.length; i++) if (zones[i].contains(t)) return true; return false; }
  function isField(t) { return t && t.closest && t.closest("input, textarea, select, [contenteditable]"); }
  document.addEventListener("contextmenu", function (ev) {
    if (teacher() || !on()) return;
    if (card && card.contains(ev.target)) { ev.preventDefault(); return; }
    if (isField(ev.target) && !inZone(ev.target)) return; // typing boxes keep their normal menu (paste)
    ev.preventDefault();
    show([main]);
  });
  ["copy", "cut", "dragstart"].forEach(function (k) {
    document.addEventListener(k, function (ev) {
      if (teacher() || !on()) return;
      var sel = window.getSelection && window.getSelection();
      var node = sel && sel.anchorNode;
      if (inZone(ev.target) || (node && inZone(node))) { ev.preventDefault(); show([main]); }
    });
  });
  document.addEventListener("keyup", function (ev) { if (ev.key === "PrintScreen") { soft = false; show([main]); } });
  // Screenshot shortcuts all start with one of these keys (Windows key + Shift + S, Cmd + Shift + 4 on a Mac,
  // Ctrl + Show windows on a Chromebook, Alt + Print Screen). Pin Point doesn't use them, so any of them hides it
  // before the screenshot is taken. A browser can't block the screenshot itself, or a phone photo of the screen.
  document.addEventListener("keydown", function (ev) {
    if (!geo() || teacher()) return;
    if (ev.key === "PrintScreen" || ev.key === "Meta" || ev.key === "OS" || ev.key === "Control" || ev.key === "Alt" || ev.metaKey || ev.ctrlKey || ev.altKey) {
      soft = false; show([main]);
    }
  }, true);
  window.addEventListener("beforeprint", function () { soft = false; show([main]); });
  // Pin Point: the mouse leaving the game box hides Street View at once, and it comes back when the mouse does
  var gameBox = document.getElementById("game");
  if (gameBox) {
    gameBox.addEventListener("mouseleave", function () { if (geo() && !misted.length) { soft = true; show([main]); } });
    // While hidden the game ignores the mouse, so watch where the mouse is instead
    document.addEventListener("mousemove", function (ev) {
      if (!soft || !geo()) return;
      var r = gameBox.getBoundingClientRect();
      if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) { soft = false; hide(); }
    });
    gameBox.addEventListener("dragstart", function (ev) { if (geo() && !teacher()) ev.preventDefault(); });
  }
  // Leaving the page (another tab or app, a screenshot tool, Google Lens) mists the whole page until a tap.
  window.addEventListener("blur", function () { soft = false; show([main]); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { soft = false; show([main]); } });
  // The mouse heading up off the page, towards the browser's own buttons (the three dots menu, the Lens
  // button in the address bar), mists the page straight away. It clears by itself when the mouse comes back.
  var soft = false;
  document.addEventListener("mouseout", function (ev) {
    if (!ev.relatedTarget && ev.clientY <= 4 && !misted.length) { soft = true; show([main]); }
  });
  document.addEventListener("mouseover", function (ev) { if (soft && !(geo() && gameBox && !gameBox.contains(ev.target))) { soft = false; hide(); } });
  main.addEventListener("click", function (ev) { if (misted.length) { ev.preventDefault(); ev.stopPropagation(); hide(); } }, true);
  document.addEventListener("keydown", function (ev) { if (misted.length && (ev.key === "Escape" || ev.key === "Enter")) { ev.preventDefault(); hide(); } });
})();

// Motorway: lanes are cores, the speed limit is the clock speed, cars are jobs. Separate cars can use every lane,
// but a convoy (work that can't be split up) has to stay in one lane, so extra lanes don't help it.
document.querySelectorAll("[data-motorway]").forEach(function (box, n) {
  var id = "mw" + n, N = 12, MWRUN = 552;
  var LANES = [[1, "1 lane"], [2, "2 lanes"], [4, "4 lanes"]], SPEED = [[1, "Slow (1 GHz)"], [2, "Medium (2 GHz)"], [4, "Fast (4 GHz)"]];
  var TRAF = [[0, "Separate cars"], [1, "One convoy"]];
  var COL = ["var(--accent)", "var(--k-quiz)", "var(--k-flash)", "var(--k-exam)"];
  box.innerHTML =
    '<div class="spdrow"><span class="spdl">Lanes (cores)</span>' + mbzSeg(id + "l", LANES, 0) + "</div>" +
    '<div class="spdrow"><span class="spdl">Speed limit (clock speed)</span>' + mbzSeg(id + "s", SPEED, 0) + "</div>" +
    '<div class="spdrow"><span class="spdl">Traffic (the program)</span>' + mbzSeg(id + "t", TRAF, 0) + "</div>" +
    '<p class="muted small mwkey">Separate cars can drive side by side, like a program split into parts. A convoy must stay nose to tail in one line, like a program that can\'t be split up.</p>' +
    '<svg class="mwroad" viewBox="0 0 600 160" role="img" aria-label="A motorway. Cars drive from left to right."></svg>' +
    '<button type="button" class="stepbtn main simgo">' + mbzIcon('<path d="M8 5l11 7-11 7z"/>') + "<span>Send the 12 cars</span></button>" +
    '<div class="spdout" aria-live="polite"><div class="spdnums"><div><span class="spdbig mwt">Press Send</span><span class="muted small">time for all 12 cars</span></div>' +
    '<div><span class="spdbig mwb">None yet</span><span class="muted small">fastest so far</span></div></div><div class="spdwhy mwwhy"></div><ol class="mwlog"></ol></div>';
  var svg = box.querySelector(".mwroad"), raf = null, best = null, runs = [];
  function pick() { return { L: LANES[mbzPick(box, id + "l")][0], s: SPEED[mbzPick(box, id + "s")][0], conv: TRAF[mbzPick(box, id + "t")][0] === 1 }; }
  function road(L) {
    var h = L * 34, top = 12, out = '<rect x="0" y="' + (top - 6) + '" width="600" height="' + (h + 12) + '" rx="10" class="mwtar"/>';
    for (var i = 1; i < L; i++) out += '<line x1="8" x2="592" y1="' + (top + i * 34) + '" y2="' + (top + i * 34) + '" class="mwdash"/>';
    out += '<line x1="50" x2="50" y1="' + (top - 6) + '" y2="' + (top + h + 6) + '" class="mwfin"/>';
    out += '<line x1="550" x2="550" y1="' + (top - 6) + '" y2="' + (top + h + 6) + '" class="mwfin"/>';
    svg.setAttribute("viewBox", "0 0 600 " + (h + top * 2));
    svg.innerHTML = out + '<g class="mwcars"></g>';
    return top;
  }
  function cars(o) {
    var tt = 8 / o.s, gap = tt * 0.3, list = [], perLane = [];
    for (var i = 0; i < N; i++) {
      var lane = o.conv ? 0 : i % o.L, j = o.conv ? i : Math.floor(i / o.L);
      list.push({ lane: lane, start: j * gap, col: o.conv ? COL[0] : COL[lane % 4] });
      perLane[lane] = (perLane[lane] || 0) + 1;
    }
    var last = Math.max.apply(null, list.map(function (c) { return c.start; }));
    return { list: list, tt: tt, total: last + tt };
  }
  // Cars wait in a queue behind the start line, drive across, then park past the finish line.
  // A number on a queue or car park shows how many cars are stacked there.
  function car(x, y, col, n) {
    return '<g transform="translate(' + x.toFixed(1) + "," + y + ')"><rect width="40" height="20" rx="6" style="fill:' + col + '"/><rect x="26" y="4" width="9" height="12" rx="2" class="mwwin"/>' +
      (n > 1 ? '<text x="13" y="14.5" class="mwn">' + n + "</text>" : "") + "</g>";
  }
  function draw(top, plan, t) {
    var g = svg.querySelector(".mwcars"), html = "", stacks = "", wait = {}, done = {};
    plan.list.forEach(function (c) {
      var p = (t - c.start) / plan.tt, y = top + c.lane * 34 + 7;
      if (p < 0) { (wait[c.lane] = wait[c.lane] || { y: y, col: c.col, n: 0 }).n++; return; }
      if (p >= 1) { (done[c.lane] = done[c.lane] || { y: y, col: c.col, n: 0 }).n++; return; }
      html += car(4 + p * MWRUN, y, c.col, 1);
    });
    Object.keys(wait).forEach(function (k) { var w = wait[k]; stacks += car(4, w.y, w.col, w.n); });
    Object.keys(done).forEach(function (k) { var d = done[k]; stacks += car(4 + MWRUN, d.y, d.col, d.n); });
    g.innerHTML = stacks + html;
  }
  function fmt(x) { return (Math.round(x * 10) / 10) + " s"; }
  function why(o, plan) {
    var used = o.conv ? 1 : Math.min(o.L, N);
    if (o.conv && o.L > 1) return '<p><b>The extra lanes stayed empty.</b> A convoy has to stay in one line, so ' + (o.L - 1) + " lane" + (o.L > 2 ? "s were" : " was") + " never used. A program that can't be split up only uses one core, so more cores don't make it faster. A higher speed limit (clock speed) does.</p>";
    if (o.L > 1) return "<p><b>" + used + " cars drove side by side,</b> so the traffic got through about " + used + " times sooner. A program that can be split into parts can use all " + used + " cores at once. Now try a convoy with the same lanes.</p>";
    return "<p><b>One lane:</b> every car waits for the one in front, like a single core running one instruction after another. Try more lanes, or a higher speed limit.</p>";
  }
  function reset() { cancelAnimationFrame(raf); var o = pick(), top = road(o.L); draw(top, cars(o), -1); box.querySelector(".mwt").textContent = "Press Send"; box.querySelector(".mwwhy").innerHTML = ""; }
  box.addEventListener("change", reset);
  box.querySelector(".simgo").addEventListener("click", function () {
    cancelAnimationFrame(raf);
    var o = pick(), top = road(o.L), plan = cars(o), scale = Math.min(250, 6000 / plan.total), t0 = null, out = box.querySelector(".mwt");
    out.textContent = "Driving…";
    function finish() {
      draw(top, plan, plan.total + 1);
      out.textContent = fmt(plan.total);
      if (best === null || plan.total < best) { best = plan.total; box.querySelector(".mwb").textContent = fmt(best); }
      box.querySelector(".mwwhy").innerHTML = why(o, plan);
      runs.unshift(o.L + (o.L > 1 ? " lanes" : " lane") + ", " + SPEED[[1, 2, 4].indexOf(o.s)][1].split(" (")[0].toLowerCase() + ", " + (o.conv ? "convoy" : "separate cars") + ": <b>" + fmt(plan.total) + "</b>");
      runs = runs.slice(0, 5);
      box.querySelector(".mwlog").innerHTML = runs.map(function (r) { return "<li>" + r + "</li>"; }).join("");
    }
    // Always animate: the student pressed Send to watch the cars, so this motion is wanted even with reduced motion on.
    function step(ts) {
      if (t0 === null) t0 = ts;
      var t = (ts - t0) / scale;
      if (t >= plan.total) { finish(); return; }
      draw(top, plan, t);
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  });
  reset();
});

// Step meter: every "Step 2 of 5" counter on a click-through also shows a row of dots (or a bar for long ones),
// so students can see where they are and how many steps are left.
(function () {
  function meter(count) {
    if (count.mbzMeter) return;
    var wrap = document.createElement("span"), m = document.createElement("span");
    wrap.className = "stepprog"; m.className = "stepmeter"; m.setAttribute("aria-hidden", "true");
    count.parentNode.insertBefore(wrap, count);
    wrap.appendChild(count); wrap.appendChild(m);
    count.mbzMeter = m;
    var last = "";
    function draw() {
      var t = count.textContent, x = t.match(/(\d+)\s+of\s+(\d+)/);
      wrap.hidden = !t.trim();
      if (!x) { if (last) { m.innerHTML = ""; last = ""; } return; }
      var cur = +x[1], n = +x[2], key = cur + "/" + n;
      if (key === last || n < 2) return;
      last = key;
      if (n <= 12) {
        var h = "";
        for (var i = 1; i <= n; i++) h += '<i class="' + (i < cur ? "done" : i === cur ? "now" : "") + '"></i>';
        m.className = "stepmeter dots"; m.innerHTML = h;
      } else {
        m.className = "stepmeter bar"; m.innerHTML = '<i style="width:' + Math.round(100 * cur / n) + '%"></i>';
      }
    }
    draw();
    if (window.MutationObserver) new MutationObserver(draw).observe(count, { childList: true, characterData: true, subtree: true });
  }
  document.querySelectorAll(".stepcount").forEach(meter);
  window.mbzStepMeter = meter;
})();

// Flowcharts and binary addition: add the same "Step X of Y" counter.
(function () {
  document.querySelectorAll("[data-flow]").forEach(function (box) {
    var f; try { f = JSON.parse(box.querySelector("script").textContent); } catch (e) { return; }
    var bar = box.querySelector(".stepbar"), btn = box.querySelector(".fnext");
    if (!bar || !btn) return;
    var count = document.createElement("span");
    count.className = "stepcount"; count.setAttribute("aria-live", "polite");
    bar.insertBefore(count, btn);
    var v = box.getAttribute("data-var") || "x";
    function test(q, val) {
      var m = q.match(/^\s*(\w+)\s*(<=|>=|<|>|==|!=)\s*(\S+)\s*$/), x = +val, y = +m[3];
      return { "<": x < y, ">": x > y, "<=": x <= y, ">=": x >= y, "==": x === y, "!=": x !== y }[m[2]];
    }
    function route(val) {
      var at = f.start, p = [at], guard = 0;
      while (guard++ < 200) {
        var nd = f.nodes[at]; if (!nd) break;
        var nx = nd.q ? (test(nd.q, val) ? nd.yes : nd.no) : nd.next;
        if (!nx) break;
        p.push(nx); at = nx;
      }
      return p;
    }
    function update() {
      var picked = box.querySelector(".seg input:checked"), val = picked ? picked.value : (box.getAttribute("data-inputs") || "").split("|")[0];
      var lit = box.querySelectorAll("svg [data-node].on, svg [data-node].been").length;
      var total = route(val).length;
      count.textContent = "Step " + Math.max(1, Math.min(lit, total)) + " of " + total;
    }
    if (window.MutationObserver) new MutationObserver(update).observe(box.querySelector("svg"), { attributes: true, subtree: true, attributeFilter: ["class"] });
    box.addEventListener("change", function () { setTimeout(update, 0); });
    update();
    window.mbzStepMeter(count);
  });
  document.querySelectorAll("[data-badd]").forEach(function (box) {
    var bar = box.querySelector(".stepbar"), go = box.querySelector(".baddgo"), grid = box.querySelector(".badd");
    if (!bar || !go || !grid) return;
    var count = document.createElement("span");
    count.className = "stepcount"; count.setAttribute("aria-live", "polite");
    bar.insertBefore(count, go);
    function update() {
      var done = grid.querySelectorAll(".br-r span:not(.bo):not(.bd)");
      var n = 0; done.forEach(function (s) { if (s.textContent !== "") n++; });
      count.textContent = n ? "Column " + n + " of 8" : "8 columns to add";
    }
    if (window.MutationObserver) new MutationObserver(update).observe(grid, { childList: true });
    update();
    window.mbzStepMeter(count);
  });
})();

// Code colours, like Python's IDLE editor, on a dark background. Works for Python and OCR's exam reference language.
(function () {
  var KW = ("and as assert break class continue def del elif else except finally for from global if import in is lambda not or pass raise return try while with yield " +
    "then endif endwhile next to step do until switch case default endswitch function endfunction procedure endprocedure array const elseif " +
    "AND OR NOT MOD DIV True False None true false SELECT FROM WHERE LIKE ORDER BY").split(" ");
  var BI = ("print input int str float len range round open bool list abs max min sum sorted chr ord type random randint " +
    "substring left right upper lower length readLine writeLine close endOfFile openRead openWrite asc").split(" ");
  var kw = {}, bi = {};
  KW.forEach(function (w) { kw[w] = 1; }); BI.forEach(function (w) { bi[w] = 1; });
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  var TOK = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm;
  function colour(text) {
    var out = "", i = 0, m, prevDef = false;
    TOK.lastIndex = 0;
    while ((m = TOK.exec(text))) {
      out += esc(text.slice(i, m.index));
      var s = m[0], cls = "";
      if (m[1]) cls = "c-com";
      else if (m[2]) cls = "c-str";
      else if (m[3]) cls = "c-num";
      else if (m[4]) {
        if (prevDef) cls = "c-def";
        else if (kw[s]) cls = "c-kw";
        else if (bi[s] && /^\s*\(/.test(text.slice(TOK.lastIndex))) cls = "c-bi";
      }
      prevDef = !!m[4] && /^(def|function|procedure|class)$/.test(s);
      out += cls ? '<span class="' + cls + '">' + esc(s) + "</span>" : esc(s);
      i = TOK.lastIndex;
    }
    return out + esc(text.slice(i));
  }
  function paint(el) {
    if (el.mbzPainted) return;
    el.mbzPainted = true;
    // only colour plain text, so any bold or marked parts inside are kept
    Array.prototype.slice.call(el.childNodes).forEach(function (nd) {
      if (nd.nodeType === 3) {
        if (!/\S/.test(nd.textContent)) return;
        var sp = document.createElement("span");
        sp.innerHTML = colour(nd.textContent);
        while (sp.firstChild) el.insertBefore(sp.firstChild, nd);
        el.removeChild(nd);
      } else if (nd.nodeType === 1 && !nd.classList.contains("ln") && !/^(SCRIPT|svg)$/i.test(nd.tagName)) {
        paint(nd);
      }
    });
  }
  document.querySelectorAll("pre.code-ex").forEach(function (pre) {
    var lines = pre.querySelectorAll(".ln");
    if (lines.length) lines.forEach(paint); else paint(pre);
  });
  document.querySelectorAll(".trcode code").forEach(paint);
  window.mbzColourCode = paint;
})();

// Play always opens the code screen, which has its own Host button (2026-12-06).

// Exam question help buttons (eqHelp): Exam technique, Hint, Sentence starter, Mark scheme sit in a fixed row
// and open their box underneath, so the buttons themselves never move when one is pressed.
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest(".eq-b");
  if (!b) return;
  var acts = b.closest(".eq-acts"), box = acts && acts.querySelector(':scope > [data-p="' + b.getAttribute("data-p") + '"]');
  if (!box) return;
  var open = box.hidden;
  box.hidden = !open;
  b.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) box.dispatchEvent(new CustomEvent("mbz:eqopen", { bubbles: true }));
});

// Teachers: Present mode for exam questions. A gold "Present" button on the Exam practice section (and one on
// each question) shows the questions one at a time, full screen, in big text for the projector. The hint and
// mark scheme stay hidden until the teacher shows them. Keys: left/right (or space) to move, H hint, M mark scheme, Esc to close.
(function () {
  var u = null;
  try { u = JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) {}
  if (!u || u.role !== "teacher") return;
  // window.mbzPresenter(qs, groups, title): the same full screen view for any list of .eq style question
  // blocks (the exam builder uses it for whole papers). Returns { open(i), slides(list) }.
  window.mbzPresenter = presenter;
  pageBar();
  function pageBar() {
  var sec = document.getElementById("exam-practice");
  if (!sec) return;
  var qs0 = Array.prototype.slice.call(sec.querySelectorAll(".eq"));
  if (!qs0.length) return;
  var SCREEN = '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>';
  var CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  var DOWN = '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>';
  var KEY = '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3M16 7l3 3M14 9l2 2"/>';
  // the section heading each question sits under
  var groups0 = qs0.map(function (q) {
    var el = q.previousElementSibling;
    while (el && !el.classList.contains("eqg")) el = el.previousElementSibling;
    return el ? el.textContent : "";
  });
  var P = presenter(qs0, groups0);

  var bar = document.createElement("p");
  bar.className = "tzone prbar";
  bar.innerHTML = '<span class="tonly">' + mbzIcon(KEY) + 'Teacher only</span><span>Show these questions one at a time, full screen, for the class.</span>' +
    '<button type="button" class="stepbtn main prgo">' + mbzIcon(SCREEN) + '<span>Present</span></button>' +
    "";
  var intro = sec.querySelector(":scope > p.muted") || sec.querySelector("h2");
  intro.parentNode.insertBefore(bar, intro.nextSibling);
  bar.querySelector(".prgo").addEventListener("click", function () { P.open(0); });
  bar.appendChild(dlMenu("prdl", "Download PowerPoint", function (k) { P.slides(qs0.map(function (q, i) { return i; }), k); }));
  qs0.forEach(function (q, i) {
    var acts = q.querySelector(".eq-btns");
    if (!acts) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "prone";
    b.innerHTML = mbzIcon(SCREEN) + "<span>Present</span>";
    b.setAttribute("aria-label", "Present question " + (i + 1) + " full screen");
    b.addEventListener("click", function () { P.open(i); });
    acts.appendChild(b);
  });
  }

  // "Download PowerPoint" with a choice: click animations, or build-up slides (best for Google Slides)
  window.mbzDlMenu = dlMenu;
  function dlMenu(cls, label, go) {
    var d = document.createElement("details");
    d.className = "dlm " + (cls || "");
    d.innerHTML = '<summary class="stepbtn">' + mbzIcon('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>') + "<span>" + label + "</span></summary>" +
      '<div class="dlm-list"><button type="button" data-k="anim"><b>With animations</b><span>Each step appears on click. Best in PowerPoint.</span></button>' +
      '<button type="button" data-k="build"><b>Build-up slides</b><span>Each click moves to a slide with the next step added. Best for Google Slides.</span></button></div>';
    d.addEventListener("click", function (ev) { var b = ev.target.closest("button[data-k]"); if (!b) return; d.open = false; go(b.getAttribute("data-k")); });
    document.addEventListener("click", function (ev) { if (d.open && !d.contains(ev.target)) d.open = false; });
    return d;
  }
  function presenter(qs, groups, ptitle) {
  var MOON = '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>';
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  var SCREEN = '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>';
  var CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>';
  var DOWN = '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>';

  // The four ways to get help with a question, in the same order as on the page
  var PANELS = [
    { name: "Exam technique", key: "t", src: ".eq-tech .hintb", box: "pr-hint pr-tech", btn: "pr-bt" },
    { name: "Hint", key: "h", src: ".eq-clue .hintb", box: "pr-hint pr-clue", btn: "pr-bh" },
    { name: "Sentence starter", key: "s", src: ".eq-start .hintb", box: "pr-hint pr-start", btn: "pr-bs" },
    { name: "Mark scheme", key: "m", src: ".eq-ms", box: "pr-ms", btn: "pr-bm" },
    { name: "Breakdown", key: "b", src: ".eq-bd", box: "pr-bd", btn: "pr-bb" }
  ];
  var BD = PANELS[4];
  var box = null, cur = 0, last = null;
  function build() {
    box = document.createElement("div");
    box.className = "present";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Exam question, full screen");
    box.innerHTML =
      '<div class="pr-top"><span class="pr-grp"></span><span class="stepcount pr-count" aria-live="polite"></span>' +
      '<button type="button" class="stepbtn pr-th" aria-pressed="false">' + mbzIcon(MOON) + '<span>Dark</span></button>' +
      '<span class="pr-dlh"></span>' +
      '<button type="button" class="stepbtn pr-x" aria-label="Close">' + mbzIcon(CLOSE) + '<span>Close</span></button></div>' +
      '<div class="pr-body"><div class="pr-head"><span class="pr-n"></span><span class="pr-m"></span></div>' +
      '<div class="pr-q eq-q"></div>' + PANELS.map(function (p) { return '<div class="' + p.box + '" hidden></div>'; }).join("") + '</div>' +
      '<div class="pr-bar">' +
      '<button type="button" class="stepbtn pr-prev">' + mbzIcon(MBZ_LEFT) + '<span>Back</span></button>' +
      PANELS.map(function (p) { return '<button type="button" class="stepbtn ' + p.btn + '" aria-pressed="false"><span>' + p.name + '</span></button>'; }).join("") +
      '<button type="button" class="stepbtn main pr-next"><span>Next</span>' + mbzIcon(MBZ_RIGHT) + '</button></div>';
    document.body.appendChild(box);
    box.querySelector(".pr-x").addEventListener("click", close);
    // Light or dark for the projector, whatever the device uses. Remembered on this device.
    var th = box.querySelector(".pr-th");
    function theme(t) {
      if (t) box.setAttribute("data-theme", t); else box.removeAttribute("data-theme");
      var dk = t ? t === "dark" : document.documentElement.getAttribute("data-mode") === "dark";
      th.setAttribute("aria-pressed", dk ? "true" : "false");
      th.lastChild.textContent = dk ? "Light" : "Dark";
      th.firstChild.outerHTML = mbzIcon(dk ? SUN : MOON);
    }
    var saved = null; try { saved = localStorage.getItem("mbz-present-theme"); } catch (e) {}
    theme(saved);
    th.addEventListener("click", function () {
      var dk = th.getAttribute("aria-pressed") === "true", t = dk ? "light" : "dark";
      try { localStorage.setItem("mbz-present-theme", t); } catch (e) {}
      theme(t);
    });
    var dh = box.querySelector(".pr-dlh"); dh.parentNode.replaceChild(dlMenu("pr-dl", "Download", function (k) { slides([cur], k); }), dh);
    box.querySelector(".pr-prev").addEventListener("click", back);
    box.querySelector(".pr-next").addEventListener("click", fwd);
    PANELS.forEach(function (p) { box.querySelector("." + p.btn).addEventListener("click", function () { toggle(p); }); });
    document.addEventListener("keydown", function (ev) {
      if (!box || box.hidden) return;
      var k = ev.key;
      if (k === "Escape") { if (!document.fullscreenElement) close(); return; }
      if (k === "ArrowRight" || k === "PageDown" || (k === " " && !ev.target.closest("button"))) { ev.preventDefault(); fwd(); }
      else if (k === "ArrowLeft" || k === "PageUp") { ev.preventDefault(); back(); }
      else PANELS.forEach(function (p) { if (k.toLowerCase() === p.key) toggle(p); });
    });
    // Leaving full screen with the Esc key closes Present mode too
    document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && box && !box.hidden && box.getAttribute("data-fs")) close(); });
  }
  // While the breakdown is open, Next and Back show or hide one step at a time, like a slide build.
  function bdSteps() { var p = box.querySelector(".pr-bd"); return p.hidden ? [] : Array.prototype.slice.call(p.querySelectorAll(".bd-step")); }
  function bdShow(n) {
    var st = Array.prototype.slice.call(box.querySelectorAll(".pr-bd .bd-step"));
    st.forEach(function (li, i) { li.hidden = i >= n; });
    var c = box.querySelector(".pr-bdn");
    if (c) c.textContent = "Step " + n + " of " + st.length;
    if (st[n - 1]) st[n - 1].scrollIntoView({ block: "nearest" });
    prFit();
  }
  // no scroll bar (Zack, 2026-12-09): if the question plus open help is too tall, its text shrinks a little to fit
  function prFit() {
    var b = box && box.querySelector(".pr-body");
    if (!b || box.hidden) return;
    var open = b.querySelector(".pr-hint:not([hidden]),.pr-ms:not([hidden]),.pr-bd:not([hidden])");
    b.classList.toggle("pr-split", !!open && window.innerWidth >= 1000 && window.innerWidth > window.innerHeight * 1.2);
    b.classList.remove("pr-wide");
    if (!window.mbzFit) return;
    window.mbzFit(b, 0.55);
    // a very long mark scheme (e.g. 8 marks, with bands): it takes the whole screen, in two columns
    if (open && b.style.overflowY === "auto" && b.classList.contains("pr-split")) { b.classList.add("pr-wide"); window.mbzFit(b, 0.55); }
  }   // Present text starts very big, so it may shrink further
  window.addEventListener("resize", prFit);
  function shown() { return bdSteps().filter(function (li) { return !li.hidden; }).length; }
  function fwd() { var st = bdSteps(); if (st.length && shown() < st.length) bdShow(shown() + 1); else go(cur + 1); }
  function back() { var st = bdSteps(); if (st.length && shown() > 1) bdShow(shown() - 1); else go(cur - 1); }
  function toggle(p) {
    var panel = box.querySelector("." + p.box.split(" ").join(".")), btn = box.querySelector("." + p.btn);
    if (btn.hidden || btn.disabled) return;
    panel.hidden = !panel.hidden;
    btn.setAttribute("aria-pressed", panel.hidden ? "false" : "true");
    if (!panel.hidden) panel.scrollIntoView({ block: "nearest" });
    prFit();
  }
  function fill(sel, src) {
    var el = box.querySelector(sel);
    el.innerHTML = "";
    if (src) Array.prototype.forEach.call(src.childNodes, function (n) { if (n.nodeName !== "SUMMARY") el.appendChild(n.cloneNode(true)); });
    return el;
  }
  function go(i) {
    if (i < 0 || i >= qs.length) return;
    cur = i;
    var q = qs[i];
    box.querySelector(".pr-grp").textContent = groups[i];
    var c = box.querySelector(".pr-count");
    c.textContent = "Question " + (i + 1) + " of " + qs.length;
    box.querySelector(".pr-n").textContent = "Question " + (i + 1);
    box.querySelector(".pr-m").textContent = (q.querySelector(".eq-m") || {}).textContent || "";
    fill(".pr-q", q.querySelector(".eq-q"));
    PANELS.forEach(function (p) {
      var src = q.querySelector(p.src);
      fill("." + p.box.split(" ").join("."), src).hidden = true;
      if (p === BD && src) {
        var top = box.querySelector(".pr-bd .bd-top");
        if (top) top.outerHTML = '<p class="pr-bdn"></p>';
        bdShow(1);
      }
      // Buttons never move: a help type no question has is left out, one this question lacks keeps its space
      var b = box.querySelector("." + p.btn);
      b.hidden = !qs.some(function (x) { return x.querySelector(p.src); });
      b.classList.toggle("pr-none", !src); b.disabled = !src; b.setAttribute("aria-pressed", "false");
    });
    box.querySelector(".pr-prev").disabled = i === 0;
    box.querySelector(".pr-next").disabled = i === qs.length - 1;
    box.querySelector(".pr-body").scrollTop = 0;
    prFit();
    if (window.mbzStepMeter && !c.getAttribute("data-meter")) { c.setAttribute("data-meter", "1"); window.mbzStepMeter(c); }
  }
  // Download slides: a PowerPoint (also opens in Google Slides) made by assets/slides.js. Each question,
  // then its breakdown as build-up slides (each click adds the next step), then the mark scheme.
  function slides(list, kind) {
    var title = ptitle || (document.querySelector("h1") || {}).textContent || "Exam questions";
    var items = list.map(function (i) {
      var q = qs[i];
      var steps = Array.prototype.map.call(q.querySelectorAll(".eq-bd .bd-step"), function (li) {
        var c = li.cloneNode(true), h = c.querySelector(".bd-h"), ht = h ? h.textContent : "";
        if (h) h.remove();
        return { h: ht, el: c };
      });
      return { n: i + 1, top: groups[i] || "", marks: ((q.querySelector(".eq-m") || {}).textContent || "").trim(), q: q.querySelector(".eq-q"), steps: steps, ms: q.querySelector(".eq-ms") };
    });
    var go = function () { window.mbzPptx(title, items, list.length === 1 ? title + " question " + (list[0] + 1) : title, kind); };
    if (window.mbzPptx) return go();
    var sc = document.createElement("script"), v = (document.querySelector("script[data-build]") || {}).getAttribute ? document.querySelector("script[data-build]").getAttribute("data-build") : "";
    sc.src = "/assets/slides.js?v=" + v; sc.onload = go;
    document.head.appendChild(sc);
  }
  function open(i) {
    last = document.activeElement;
    if (!box) build();
    box.hidden = false;
    document.documentElement.classList.add("presenting");
    go(i);
    var fs = box.requestFullscreen || box.webkitRequestFullscreen;
    box.removeAttribute("data-fs");
    if (fs) { try { var p = fs.call(box); if (p && p.then) p.then(function () { box.setAttribute("data-fs", "1"); }, function () {}); else box.setAttribute("data-fs", "1"); } catch (e) {} }
    box.querySelector(".pr-next").focus();
  }
  function close() {
    if (!box || box.hidden) return;
    box.hidden = true;
    document.documentElement.classList.remove("presenting");
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen(); } catch (e) {} }
    if (qs[cur] && qs[cur].isConnected) qs[cur].scrollIntoView({ block: "center" });
    if (last && last.focus) last.focus();
  }
  return { open: open, slides: slides };
  }
})();

// "On this page" side menu: if it still doesn't fit the window, squeeze it so it never needs a scroll bar.
(function () {
  var t = document.querySelector(".toc"); if (!t) return;
  function fit() { t.classList.remove("tight"); if (getComputedStyle(t).position === "fixed" && t.scrollHeight > t.clientHeight + 1) t.classList.add("tight"); }
  window.mbzTocFit = fit;
  fit(); window.addEventListener("resize", fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// ---- Binary and hex practice (1.2.4) ----
// Shared bits: 8-bit place values, padding, hex digits, and "8 + 2 + 1" sums.
var MBZ_PV8 = [128, 64, 32, 16, 8, 4, 2, 1];
var MBZ_DICE = '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/>';
function mbzBin(n, w) { var s = n.toString(2); while (s.length < (w || 8)) s = "0" + s; return s; }
function mbzHx(n, w) { var s = n.toString(16).toUpperCase(); while (s.length < (w || 1)) s = "0" + s; return s; }
function mbzParts(n, pv) { var p = (pv || MBZ_PV8).filter(function (v) { return n & v; }); return p.length ? p.join(" + ") : "0"; }
function mbzRand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

// Denary to binary, one column at a time: <div class="sim" data-d2b data-start="45"></div>
(function () {
  document.querySelectorAll("[data-d2b]").forEach(function (box, k) {
    var n, left, col, bits;
    box.innerHTML = '<div class="unitrow"><label class="spdl" for="d2b' + k + '">Number (0 to 255)</label>' +
      '<input id="d2b' + k + '" type="number" min="0" max="255" inputmode="numeric">' +
      '<button type="button" class="stepbtn nmrand">' + mbzIcon(MBZ_DICE) + "<span>Random</span></button></div>" +
      '<div class="nmpv">' + MBZ_PV8.map(function (v) { return '<div class="nmcol"><span class="npv">' + v + '</span><span class="nmbit"></span></div>'; }).join("") + "</div>" +
      '<p class="nmleft">Left to make: <b></b></p>' +
      '<p class="trsay" aria-live="polite"></p>' +
      '<div class="stepbar bxbar"><button type="button" class="stepbtn nmreset">' + mbzIcon(MBZ_AGAIN) + "<span>Start again</span></button>" +
      '<span class="stepcount" aria-live="polite"></span>' +
      '<button type="button" class="stepbtn main nmgo"><span>Next column</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>";
    var inp = box.querySelector("input"), go = box.querySelector(".nmgo"), say = box.querySelector(".trsay");
    var cells = box.querySelectorAll(".nmcol"), count = box.querySelector(".stepcount");
    function draw() {
      cells.forEach(function (c, i) {
        c.classList.toggle("cur", i === col);
        c.classList.toggle("on", bits[i] === 1);
        c.querySelector(".nmbit").textContent = bits[i] === "" ? "" : bits[i];
      });
      box.querySelector(".nmleft b").textContent = left;
      count.textContent = "Step " + Math.max(1, Math.min(col + 1, 8)) + " of 8";
    }
    function load(x) {
      n = Math.max(0, Math.min(255, Math.round(+x) || 0)); inp.value = n;
      left = n; col = 0; bits = MBZ_PV8.map(function () { return ""; }); go.disabled = false;
      say.innerHTML = "Start on the left, with the 128s. Does 128 fit into " + n + "?";
      draw();
    }
    go.addEventListener("click", function () {
      if (col > 7) return;
      var v = MBZ_PV8[col], msg;
      if (v <= left) { bits[col] = 1; msg = "Does " + v + " fit into " + left + "? <b>Yes.</b> Write 1. " + left + " − " + v + " = <b>" + (left - v) + "</b> left."; left -= v; }
      else { bits[col] = 0; msg = left ? "Does " + v + " fit into " + left + "? <b>No.</b> Write 0." : "Nothing left to make, so write 0."; }
      col++;
      if (col > 7) {
        go.disabled = true;
        msg += " <b>Done!</b> " + n + " in binary is <code>" + bits.join("") + "</code>. Check it: " + mbzParts(n) + " = " + n + ".";
      }
      say.innerHTML = msg;
      draw();
    });
    box.querySelector(".nmreset").addEventListener("click", function () { load(n); });
    box.querySelector(".nmrand").addEventListener("click", function () { load(mbzRand(1, 255)); });
    inp.addEventListener("change", function () { load(inp.value); });
    load(box.getAttribute("data-start") || 45);
    window.mbzStepMeter(count);
  });
})();

// Hex conversions, step by step: <div class="sim" data-hexsteps data-start="182"></div>.
// Four ways: denary to hex, hex to denary, binary to hex, hex to binary. Two cards, one per hex digit (nibble).
(function () {
  var MODES = [[0, "Denary to hex"], [1, "Hex to denary"], [2, "Binary to hex"], [3, "Hex to binary"]];
  var NIB = [8, 4, 2, 1];
  document.querySelectorAll("[data-hexsteps]").forEach(function (box, k) {
    var id = "hxs" + k, n = +(box.getAttribute("data-start") || 182), step, steps;
    box.innerHTML = mbzSeg(id, MODES, 0) +
      '<div class="unitrow hxrow"><label class="spdl" for="' + id + 'i"></label><input id="' + id + 'i" type="text" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="stepbtn nmrand">' + mbzIcon(MBZ_DICE) + "<span>Random</span></button></div>" +
      '<div class="hxcards">' + [0, 1].map(function (c) {
        return '<div class="hxcard"><span class="hxlab"></span><b class="hxd"></b>' +
          '<div class="hxbits">' + NIB.map(function (v) { return '<span class="npv">' + v + "</span>"; }).join("") + NIB.map(function () { return '<span class="hb"></span>'; }).join("") + "</div>" +
          '<span class="hxv"></span></div>';
      }).join("") + "</div>" +
      '<p class="hxans" aria-live="polite"></p>' +
      '<p class="trsay" aria-live="polite"></p>' +
      '<div class="stepbar bxbar"><button type="button" class="stepbtn hxreset">' + mbzIcon(MBZ_AGAIN) + "<span>Start again</span></button>" +
      '<span class="stepcount" aria-live="polite"></span>' +
      '<button type="button" class="stepbtn main hxgo"><span>Next step</span>' + mbzIcon(MBZ_RIGHT) + "</button></div>";
    var inp = box.querySelector("input[type=text]"), lab = box.querySelector(".hxrow label"), go = box.querySelector(".hxgo");
    var say = box.querySelector(".trsay"), ans = box.querySelector(".hxans"), count = box.querySelector(".stepcount");
    var cards = box.querySelectorAll(".hxcard");
    function mode() { return mbzPick(box, id); }
    function fmt(m) { return m === 0 ? String(n) : m === 2 ? mbzBin(n) : mbzHx(n, 2); }
    function name(d) { return d > 9 ? d + ", which is <b>" + mbzHx(d) + "</b> in hex" : d + ", which is <b>" + d + "</b> in hex too"; }
    function plan() {
      var m = mode(), hi = n >> 4, lo = n & 15, H = mbzHx(hi), L = mbzHx(lo);
      // each step: [what to say, what to show] where show lists d0 d1 (hex digit), v0 v1 (value), b0 b1 (bits), a (answer)
      if (m === 0) return [
        ["How many 16s fit into " + n + "? " + n + " ÷ 16 = <b>" + hi + "</b>, remainder <b>" + lo + "</b>.", "v0 v1"],
        ["The 16s digit is " + name(hi) + ".", "v0 v1 d0"],
        ["The remainder is the 1s digit: " + name(lo) + ".", "v0 v1 d0 d1"],
        ["Put them together: " + n + " = <b>" + H + L + "</b> in hex.", "v0 v1 d0 d1 a"]];
      if (m === 1) return [
        ["The left digit, " + H + ", counts 16s. The right digit, " + L + ", counts 1s.", "d0 d1"],
        [H + " is worth " + hi + ". In the 16s column: " + hi + " × 16 = <b>" + hi * 16 + "</b>.", "d0 d1 v0"],
        [L + " is worth " + lo + ". In the 1s column: " + lo + " × 1 = <b>" + lo + "</b>.", "d0 d1 v0 v1"],
        ["Add them: " + hi * 16 + " + " + lo + " = <b>" + n + "</b>.", "d0 d1 v0 v1 a"]];
      if (m === 2) return [
        ["Split the 8 bits into two nibbles of 4: <code>" + mbzBin(hi, 4) + "</code> and <code>" + mbzBin(lo, 4) + "</code>.", "b0 b1"],
        ["<code>" + mbzBin(hi, 4) + "</code> = " + mbzParts(hi, NIB) + " = " + name(hi) + ".", "b0 b1 v0 d0"],
        ["<code>" + mbzBin(lo, 4) + "</code> = " + mbzParts(lo, NIB) + " = " + name(lo) + ".", "b0 b1 v0 d0 v1 d1"],
        ["Put them together: <b>" + H + L + "</b>.", "b0 b1 v0 d0 v1 d1 a"]];
      return [
        ["Do each hex digit on its own. Each one becomes a nibble of 4 bits.", "d0 d1"],
        [H + " is " + hi + ". " + hi + " = " + mbzParts(hi, NIB) + ", so it's <code>" + mbzBin(hi, 4) + "</code>.", "d0 d1 v0 b0"],
        [L + " is " + lo + ". " + lo + " = " + mbzParts(lo, NIB) + ", so it's <code>" + mbzBin(lo, 4) + "</code>.", "d0 d1 v0 b0 v1 b1"],
        ["Join the two nibbles: <b><code>" + mbzBin(n) + "</code></b>.", "d0 d1 v0 b0 v1 b1 a"]];
    }
    function draw() {
      var m = mode(), show = step ? steps[step - 1][1].split(" ") : (m === 1 || m === 3 ? ["d0", "d1"] : m === 2 ? ["b0", "b1"] : []);
      var dig = [n >> 4, n & 15], binMode = m >= 2;
      cards.forEach(function (c, i) {
        c.querySelector(".hxlab").textContent = binMode ? (i ? "Right nibble" : "Left nibble") : (i ? "1s" : "16s");
        c.querySelector(".hxd").textContent = show.indexOf("d" + i) >= 0 ? mbzHx(dig[i]) : "?";
        c.querySelector(".hxd").classList.toggle("blank", show.indexOf("d" + i) < 0);
        c.querySelector(".hxbits").hidden = !binMode;
        var b = mbzBin(dig[i], 4), on = show.indexOf("b" + i) >= 0;
        c.querySelectorAll(".hb").forEach(function (s, j) { s.textContent = on ? b[j] : ""; s.classList.toggle("on", on && b[j] === "1"); });
        var v = show.indexOf("v" + i) >= 0;
        c.querySelector(".hxv").innerHTML = !v ? "" : binMode ? "= " + dig[i] : (i ? dig[i] + " × 1 = " + dig[i] : dig[i] + " × 16 = " + dig[i] * 16);
      });
      ans.innerHTML = show.indexOf("a") >= 0 ? fmt(m) + " = <b>" + (m === 0 || m === 2 ? mbzHx(n, 2) : m === 1 ? n : mbzBin(n)) + "</b>" : "";
      count.textContent = "Step " + Math.max(1, step) + " of " + steps.length;
      go.disabled = step >= steps.length;
    }
    function load() {
      var m = mode();
      lab.textContent = ["Denary (0 to 255)", "Hex (00 to FF)", "Binary (8 bits)", "Hex (00 to FF)"][m];
      inp.setAttribute("inputmode", m === 0 ? "numeric" : m === 2 ? "numeric" : "text");
      inp.value = fmt(m); inp.classList.remove("bad");
      steps = plan(); step = 0;
      say.innerHTML = ["Turn " + n + " into hex. Press Next step.", "Turn " + mbzHx(n, 2) + " into denary. Press Next step.", "Turn " + mbzBin(n) + " into hex. Press Next step.", "Turn " + mbzHx(n, 2) + " into binary. Press Next step."][m];
      draw();
    }
    go.addEventListener("click", function () { if (step < steps.length) { step++; say.innerHTML = steps[step - 1][0]; draw(); } });
    box.querySelector(".hxreset").addEventListener("click", load);
    box.querySelector(".nmrand").addEventListener("click", function () { n = mbzRand(10, 255); load(); });
    box.querySelector(".seg").addEventListener("change", load);
    inp.addEventListener("change", function () {
      var m = mode(), t = inp.value.replace(/\s/g, ""), x = NaN;
      if (m === 0 && /^\d{1,3}$/.test(t)) x = +t;
      if ((m === 1 || m === 3) && /^[0-9a-f]{1,2}$/i.test(t)) x = parseInt(t, 16);
      if (m === 2 && /^[01]{1,8}$/.test(t)) x = parseInt(t, 2);
      if (isNaN(x) || x > 255) { inp.classList.add("bad"); say.innerHTML = "That doesn't fit. Type " + lab.textContent.toLowerCase() + "."; return; }
      n = x; load();
    });
    load();
    window.mbzStepMeter(count);
  });
})();

// Quick-fire practice: <div class="sim" data-bquiz></div>. Rounds of 10 random questions that mark themselves.
// Binary and hex answers use a tap-the-bits board or a short text box. Every answer shows how to work it out.
(function () {
  var TYPES = [[0, "Mix"], [1, "Shifts"], [2, "Overflow"]];
  var ROUND = 10;
  function code(s) { return "<code>" + s + "</code>"; }
  var GEN = [
    function () { var n = mbzRand(1, 255); return { q: "Convert " + code(mbzBin(n)) + " to denary.", kind: "num", ans: n, how: "Add the columns with a 1: " + mbzParts(n) + " = <b>" + n + "</b>." }; },
    function () { var n = mbzRand(1, 255); return { q: "Convert <b>" + n + "</b> to 8-bit binary.", kind: "bits", ans: n, how: n + " = " + mbzParts(n) + ", so it's <b>" + code(mbzBin(n)) + "</b>." }; },
    function () { var n = mbzRand(16, 255), h = n >> 4, l = n & 15; return { q: "Convert hex <b>" + mbzHx(n, 2) + "</b> to denary.", kind: "num", ans: n, how: mbzHx(h) + " is " + h + ", so " + h + " × 16 = " + h * 16 + ". Then add " + l + ": <b>" + n + "</b>." }; },
    function () { var n = mbzRand(16, 255), h = n >> 4, l = n & 15; return { q: "Convert <b>" + n + "</b> to hex.", kind: "hex", ans: n, how: n + " ÷ 16 = " + h + " remainder " + l + ". " + h + " is " + mbzHx(h) + " and " + l + " is " + mbzHx(l) + ", so it's <b>" + mbzHx(n, 2) + "</b>." }; },
    function () { var n = mbzRand(16, 255), h = n >> 4, l = n & 15; return { q: "Convert " + code(mbzBin(n)) + " to hex.", kind: "hex", ans: n, how: "Split into nibbles: " + code(mbzBin(h, 4)) + " = " + h + " = " + mbzHx(h) + ", and " + code(mbzBin(l, 4)) + " = " + l + " = " + mbzHx(l) + ". So it's <b>" + mbzHx(n, 2) + "</b>." }; },
    function () { var n = mbzRand(16, 255), h = n >> 4, l = n & 15; return { q: "Convert hex <b>" + mbzHx(n, 2) + "</b> to 8-bit binary.", kind: "bits", ans: n, how: mbzHx(h) + " = " + h + " = " + code(mbzBin(h, 4)) + " and " + mbzHx(l) + " = " + l + " = " + code(mbzBin(l, 4)) + ". Join them: <b>" + code(mbzBin(n)) + "</b>." }; },
    function () {
      var p = mbzRand(1, 3), left = Math.random() < 0.5, n = mbzRand(1, 255), r = left ? (n << p) & 255 : n >> p;
      var lost = left ? (n << p) > 255 : (n & ((1 << p) - 1)) > 0, f = Math.pow(2, p);
      return { q: "Shift " + code(mbzBin(n)) + " <b>" + (left ? "left" : "right") + " " + p + " place" + (p > 1 ? "s" : "") + "</b>.", kind: "bits", ans: r,
        how: "Move every bit " + p + " place" + (p > 1 ? "s" : "") + " " + (left ? "left" : "right") + " and fill the gap with 0s: <b>" + code(mbzBin(r)) + "</b>. " +
          (left ? "That's × " + f : "That's ÷ " + f) + (lost ? ", but a 1 fell off the end and was lost, so the answer isn't exact." : ".") };
    },
    function () {
      var p = mbzRand(1, 3), left = Math.random() < 0.5, f = Math.pow(2, p);
      return { q: "A number is shifted <b>" + (left ? "left" : "right") + " " + p + " place" + (p > 1 ? "s" : "") + "</b>. What is it " + (left ? "multiplied" : "divided") + " by?", kind: "num", ans: f,
        how: "Each place " + (left ? "doubles" : "halves") + " it. " + p + " place" + (p > 1 ? "s" : "") + ": " + (p === 1 ? "2" : Array(p + 1).join("2 × ").slice(0, -3) + " = " + f) + ". So <b>" + (left ? "× " : "÷ ") + f + "</b>." };
    },
    function () {
      var a = mbzRand(20, 235), over = Math.random() < 0.5, b = over ? mbzRand(256 - a, 255) : mbzRand(1, 255 - a), s = a + b;
      return { q: "Add " + code(mbzBin(a)) + " + " + code(mbzBin(b)) + ". Will there be an <b>overflow</b>?", kind: "yn", ans: over,
        how: a + " + " + b + " = " + s + ". " + (over ? "That's more than 255, so it needs 9 bits: <b>yes, overflow</b>." : "That's 255 or less, so it fits in 8 bits: <b>no overflow</b>.") };
    }
  ];
  var POOL = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 6, 7], [8]];
  document.querySelectorAll("[data-bquiz]").forEach(function (box, k) {
    var id = "bq" + k, q, qn, score, marked, bits;
    box.innerHTML = mbzSeg(id, TYPES, 0) +
      '<div class="bqtop"><span class="stepcount" aria-live="polite"></span><span class="bqscore"></span></div>' +
      '<p class="bqq"></p><div class="bqin"></div>' +
      '<p class="task bqfb" aria-live="polite" hidden></p>' +
      '<div class="stepbar bxbar"><button type="button" class="stepbtn bqnew">' + mbzIcon(MBZ_AGAIN) + "<span>New round</span></button>" +
      '<button type="button" class="stepbtn main bqgo"><span>Check</span></button></div>';
    var qEl = box.querySelector(".bqq"), inEl = box.querySelector(".bqin"), fb = box.querySelector(".bqfb"), go = box.querySelector(".bqgo");
    var count = box.querySelector(".stepcount"), sc = box.querySelector(".bqscore");
    function ask() {
      var pool = POOL[mbzPick(box, id)];
      q = GEN[pool[Math.floor(Math.random() * pool.length)]]();
      marked = false; fb.hidden = true; fb.className = "task bqfb";
      qEl.innerHTML = q.q;
      count.textContent = "Question " + qn + " of " + ROUND;
      sc.textContent = score + " right";
      go.querySelector("span").textContent = "Check"; go.hidden = q.kind === "yn";
      if (q.kind === "bits") {
        bits = [0, 0, 0, 0, 0, 0, 0, 0];
        inEl.innerHTML = '<div class="bits">' + MBZ_PV8.map(function (v, i) {
          return '<div class="bit"><span class="pv">' + v + '</span><button type="button" data-i="' + i + '" aria-pressed="false" aria-label="' + v + 's column">0</button></div>';
        }).join("") + '</div><p class="muted small">Tap the bits to make your answer.</p>';
      } else if (q.kind === "yn") {
        inEl.innerHTML = '<div class="bqyn"><button type="button" class="stepbtn" data-yn="1">Yes, overflow</button><button type="button" class="stepbtn" data-yn="0">No, it fits</button></div>';
      } else {
        inEl.innerHTML = '<div class="unitrow"><label class="spdl" for="' + id + 'a">' + (q.kind === "hex" ? "Hex" : "Answer") + '</label><input id="' + id + 'a" type="text" autocomplete="off" spellcheck="false" inputmode="' + (q.kind === "hex" ? "text" : "numeric") + '"></div>';
        var t = inEl.querySelector("input");
        t.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go.click(); } });
      }
    }
    function mark(right) {
      marked = true;
      if (right) score++;
      sc.textContent = score + " right";
      fb.hidden = false;
      fb.classList.add(right ? "done" : "bad");
      fb.innerHTML = (right ? "<b>Right!</b> " : "<b>Not quite.</b> ") + q.how;
      inEl.querySelectorAll("button,input").forEach(function (b) { b.disabled = true; });
      go.hidden = false;
      go.querySelector("span").textContent = qn < ROUND ? "Next question" : "See my score";
      go.focus();
    }
    function start() { qn = 1; score = 0; ask(); }
    inEl.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || marked) return;
      if (b.hasAttribute("data-yn")) { b.classList.add("main"); mark((b.getAttribute("data-yn") === "1") === q.ans); return; }
      var i = +b.getAttribute("data-i"); bits[i] = 1 - bits[i];
      b.textContent = bits[i]; b.setAttribute("aria-pressed", bits[i] === 1);
    });
    go.addEventListener("click", function () {
      if (qn > ROUND) { start(); return; }
      if (marked) {
        if (qn < ROUND) { qn++; ask(); return; }
        qn++;
        qEl.innerHTML = "You got <b>" + score + " out of " + ROUND + "</b>." + (score === ROUND ? " Perfect!" : score >= 7 ? " Great work!" : " Keep practising, you'll get there.");
        inEl.innerHTML = ""; fb.hidden = true; count.textContent = "Question " + ROUND + " of " + ROUND;
        go.querySelector("span").textContent = "Play again";
        return;
      }
      if (q.kind === "bits") { mark(parseInt(bits.join(""), 2) === q.ans); return; }
      var t = inEl.querySelector("input"), v = t.value.replace(/\s/g, "");
      if (!v) { t.focus(); return; }
      if (q.kind === "hex") mark(/^[0-9a-f]{1,2}$/i.test(v) && parseInt(v, 16) === q.ans);
      else mark(/^\d+$/.test(v) && +v === q.ans);
    });
    box.querySelector(".bqnew").addEventListener("click", start);
    box.querySelector(".seg").addEventListener("change", start);
    start();
    window.mbzStepMeter(count);
  });
})();

// Exam truth tables (build.py _tt_prep puts data-tt="0,1,..." on the table): tap a blank box for 0 or 1, then Check.
// Works on topic pages, in Present mode and on the exam builder screen. Printing always shows blank boxes.
(function () {
  function add(root) {
    (root || document).querySelectorAll(".eq-q table.tt-ex[data-tt]").forEach(function (t) {
      if (t.nextElementSibling && t.nextElementSibling.classList.contains("tt-try")) return;
      var bar = document.createElement("div");
      bar.className = "tt-try";
      bar.innerHTML = '<button type="button" class="btn ghost tt-chk">Check my table</button><span class="tt-msg">Tap each empty box to write 0 or 1.</span>';
      (t.closest("figure") || t).insertAdjacentElement("afterend", bar);
    });
  }
  function table(bar) {
    var p = bar.previousElementSibling;
    return p && (p.matches("table") ? p : p.querySelector("table[data-tt]"));
  }
  document.addEventListener("click", function (ev) {
    var c = ev.target.closest && ev.target.closest("table.tt-ex[data-tt] td.tt-a");
    if (c) {
      c.textContent = c.textContent === "" ? "0" : c.textContent === "0" ? "1" : "";
      c.classList.remove("tt-ok", "tt-no");
      return;
    }
    var b = ev.target.closest && ev.target.closest(".tt-chk");
    if (!b) return;
    var bar = b.parentNode, t = table(bar);
    if (!t) return;
    var want = t.getAttribute("data-tt").split(","), cells = t.querySelectorAll("td.tt-a"), right = 0, blank = 0;
    cells.forEach(function (td, i) {
      td.classList.remove("tt-ok", "tt-no");
      if (td.textContent === "") { blank++; return; }
      var ok = td.textContent === want[i];
      td.classList.add(ok ? "tt-ok" : "tt-no");
      if (ok) right++;
    });
    bar.querySelector(".tt-msg").textContent = blank ? "Fill in every box first (" + blank + " left)." :
      right === cells.length ? "All " + right + " correct. Well done!" : right + " out of " + cells.length + " correct. Look again at the red boxes.";
  });
  add();
  window.mbzTruthTables = add;
})();

// Number practice: <div class="sim" data-numq="bin"> (denary/binary) or data-numq="hex" (hex/denary/binary).
// Endless questions, pick a type, answer, Check. "Show me how" gives the working. Keeps a streak.
(function () {
  var COLS = [128, 64, 32, 16, 8, 4, 2, 1];
  var MODES = {
    bin: [["d2b", "Denary to binary"], ["b2d", "Binary to denary"]],
    hex: [["h2d", "Hex to denary"], ["d2h", "Denary to hex"], ["b2h", "Binary to hex"], ["h2b", "Hex to binary"]]
  };
  function b8(n) { return ("00000000" + n.toString(2)).slice(-8); }
  function hx(n) { return ("0" + n.toString(16).toUpperCase()).slice(-2); }
  function parts(n) { return COLS.filter(function (c) { return n & c; }); }
  function nib(s) { return "<span class=\"mono\">" + s.slice(0, 4) + " " + s.slice(4) + "</span>"; }
  function hd(d) { return d < 10 ? d : d + " = " + d.toString(16).toUpperCase(); }
  document.querySelectorAll("[data-numq]").forEach(function (box, bn) {
    var modes = MODES[box.getAttribute("data-numq")] || MODES.bin, n = 0, streak = 0, right = 0, done = 0, bits = [];
    box.innerHTML = '<p class="spdl">Pick a question type</p>' + mbzSeg("nq" + bn, modes, 0) +
      '<p class="nq-q"></p><div class="nq-in"></div>' +
      '<div class="stepbar nq-bar"><button type="button" class="stepbtn nq-how">Show me how</button><button type="button" class="stepbtn nq-next">New number</button><button type="button" class="stepbtn main nq-chk">Check</button></div>' +
      '<p class="task nq-res" aria-live="polite" hidden></p><p class="muted small nq-score"></p>';
    var qEl = box.querySelector(".nq-q"), inEl = box.querySelector(".nq-in"), res = box.querySelector(".nq-res");
    function mode() { return modes[mbzPick(box, "nq" + bn)][0]; }
    function say(html, ok) { res.hidden = false; res.innerHTML = html; res.classList.toggle("done", !!ok); }
    function score() { box.querySelector(".nq-score").textContent = done ? right + " right out of " + done + (streak > 1 ? ". Streak: " + streak + " in a row!" : ".") : ""; }
    function fresh() {
      var m = mode();
      n = 1 + Math.floor(Math.random() * 255);
      res.hidden = true;
      if (m === "d2b") {
        bits = COLS.map(function () { return 0; });
        qEl.innerHTML = "Make <b>" + n + "</b> in binary. Tap the columns to turn them on.";
        inEl.innerHTML = '<div class="bits">' + COLS.map(function (c, i) {
          return '<div class="bit"><span class="pv">' + c + '</span><button type="button" data-i="' + i + '" aria-pressed="false" aria-label="' + c + 's column">0</button></div>';
        }).join("") + "</div>";
      } else {
        var ask = { b2d: ["What is " + nib(b8(n)) + " in denary?", "numeric", "Denary number"],
                    h2d: ["What is <b class=\"mono\">" + hx(n) + "</b> in denary?", "numeric", "Denary number"],
                    d2h: ["What is <b>" + n + "</b> in hex?", "text", "Two hex digits"],
                    b2h: ["What is " + nib(b8(n)) + " in hex?", "text", "Two hex digits"],
                    h2b: ["What is <b class=\"mono\">" + hx(n) + "</b> in binary? Write all 8 bits.", "numeric", "8 bits"] }[m];
        qEl.innerHTML = ask[0];
        inEl.innerHTML = '<label class="nq-lab"><span class="sr-only">' + ask[2] + '</span><input class="nq-box" type="text" autocomplete="off" spellcheck="false" inputmode="' + ask[1] + '" placeholder="' + ask[2] + '"></label>';
      }
    }
    function how() {
      var m = mode(), h = hx(n), hi = n >> 4, lo = n & 15, s = b8(n);
      if (m === "d2b" || m === "b2d") return n + " = " + parts(n).join(" + ") + ", so " + n + " is " + nib(s) + ".";
      if (m === "h2d") return h[0] + " is " + hi + ", and " + hi + " × 16 = " + hi * 16 + ". Add " + h[1] + " (" + lo + "): " + hi * 16 + " + " + lo + " = <b>" + n + "</b>.";
      if (m === "d2h") return n + " ÷ 16 = " + hi + " remainder " + lo + ". " + hd(hi) + " and " + hd(lo) + ", so the answer is <b class=\"mono\">" + h + "</b>.";
      if (m === "b2h") return "Split into nibbles: " + nib(s) + ". " + s.slice(0, 4) + " = " + hd(hi) + " and " + s.slice(4) + " = " + hd(lo) + ", so <b class=\"mono\">" + h + "</b>.";
      return h[0] + (hi > 9 ? " = " + hi : "") + " = " + s.slice(0, 4) + " and " + h[1] + (lo > 9 ? " = " + lo : "") + " = " + s.slice(4) + ", so " + nib(s) + ".";
    }
    function given() {
      var m = mode();
      if (m === "d2b") return bits.join("");
      var v = (box.querySelector(".nq-box").value || "").replace(/\s+/g, "").toUpperCase();
      return v;
    }
    function correct() {
      var m = mode(), g = given();
      if (m === "d2b") return parseInt(g, 2) === n;
      if (!g) return null;
      if (m === "b2d" || m === "h2d") return /^\d+$/.test(g) && +g === n;
      if (m === "h2b") return /^[01]+$/.test(g) && parseInt(g, 2) === n;
      return /^[0-9A-F]{1,2}$/.test(g) && parseInt(g, 16) === n;
    }
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-i")) {
        var i = +b.getAttribute("data-i");
        bits[i] = 1 - bits[i]; b.textContent = bits[i]; b.setAttribute("aria-pressed", bits[i] === 1);
        res.hidden = true;
      } else if (b.classList.contains("nq-next")) fresh();
      else if (b.classList.contains("nq-how")) say(how());
      else if (b.classList.contains("nq-chk")) {
        var ok = correct();
        if (ok === null) { say("Type your answer first."); return; }
        done++;
        if (ok) { right++; streak++; say("Correct! " + how() + ' <button type="button" class="stepbtn main nq-next">Next one</button>', true); }
        else { streak = 0; say("Not quite. " + (mode() === "d2b" ? "Yours is " + parseInt(given(), 2) + ". " : "") + "Have another go, or tap Show me how."); }
        score();
      }
    });
    box.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && ev.target.classList.contains("nq-box")) box.querySelector(".nq-chk").click(); });
    box.addEventListener("change", function (ev) { if (ev.target.name === "nq" + bn) fresh(); });
    fresh();
  });
})();

// Embed (2026-12-09): /gcse/.../<sub>/?embed=<section id> shows only that section, for explanation slides in
// Teach lessons (the lesson shows it in a frame). Tells the lesson its height so the frame never scrolls.
(function () {
  var m = /[?&]embed=([\w-]+)/.exec(location.search);
  if (!m) return;
  var sec = document.getElementById(m[1]), main = document.getElementById("main");
  if (!sec || !main) return;
  for (var el = sec; el && el !== main && el.parentNode; el = el.parentNode) {
    Array.prototype.forEach.call(el.parentNode.children, function (c) { if (c !== el && c.tagName !== "SCRIPT") c.style.display = "none"; });
  }
  // &part=i the explanation only, &part=t2 the second Try it only (each with the section heading)
  var part = (/[?&]part=(\w+)/.exec(location.search) || [])[1] || "", tn = 0;
  if (part === "i" || /^t\d+$/.test(part)) Array.prototype.forEach.call(sec.children, function (c) {
    var tb = c.classList.contains("tryblock"); if (tb) tn++;
    var keep = c.tagName === "H2" || (part === "i" ? !tb && !c.classList.contains("more") && !c.classList.contains("kwbox") : tb && "t" + tn === part);
    if (!keep) c.style.display = "none";
  });
  function tell() { try { parent.postMessage({ mbzEmbed: m[1], h: Math.ceil(main.getBoundingClientRect().height) + 24 }, location.origin); } catch (e) {} }
  if (window.ResizeObserver) new ResizeObserver(tell).observe(main);
  tell(); window.addEventListener("load", tell);
  // links open in the whole tab, not inside the slide
  document.addEventListener("click", function (ev) { var a = ev.target.closest && ev.target.closest("a[href]"); if (a && !a.hash) a.target = "_top"; });
})();

// mbzFit(box): make a pop-up fit its space with no scroll bar (Zack hates scroll bars, 2026-12-09).
// The box should have overflow:hidden and a max-height. If its content is still too tall (small screen, big text
// setting), the text inside it is made a little smaller, step by step, down to 70% (or min). Only as a last resort does it scroll.
window.mbzFit = function (box, min) {
  min = min || 0.7;
  if (!box) return;
  function over() {
    if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1) return true;
    var b = box.getBoundingClientRect().bottom, kids = box.querySelectorAll("*");
    for (var i = 0; i < kids.length; i++) { var r = kids[i].getBoundingClientRect(); if (r.height && r.bottom > b + 1) return true; }
    return false;
  }
  box.style.fontSize = ""; box.style.overflowY = "";
  var k = 1;
  while (over() && k > min + 0.01) { k = Math.round((k - 0.05) * 100) / 100; box.style.fontSize = k + "em"; }
  if (over()) box.style.overflowY = "auto";
};

// Copy buttons on code examples (Zack, 2026-12-10): every code block (topic pages, KS3 cards, code lessons, the
// HTML and CSS toolbox) gets a small Copy button at its top right. Not in Exam practice or games (data-mist): those
// stay hard to copy on purpose.
(function () {
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>';
  function textOf(el) {
    if (el.matches("ol.trcode")) return Array.prototype.map.call(el.querySelectorAll("li"), function (li) { return li.textContent.replace(/ /g, " ").replace(/\s+$/, ""); }).join("\n");
    return el.textContent.replace(/ /g, " ").replace(/\n+$/, "");
  }
  function copy(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) {
      var ta = document.createElement("textarea");
      ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? ok() : no(); } catch (e) { no(e); }
      ta.remove();
    });
  }
  function add(root) {
    (root || document).querySelectorAll("pre.code-ex, pre.lx-code, ol.trcode").forEach(function (el) {
      if (el.closest(".cp-wrap, [data-mist], .game, .ce, .present, .lx-les") || el.matches(".mtcode, .tpcode, .xlcode")) return;
      var w = document.createElement("div");
      w.className = "cp-wrap";
      el.parentNode.insertBefore(w, el);
      w.appendChild(el);
      var b = document.createElement("button");
      b.type = "button"; b.className = "cp-btn";
      b.innerHTML = ICON + "<span>Copy</span>";
      b.setAttribute("aria-label", "Copy this code");
      w.appendChild(b);
    });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".cp-btn");
    if (!b) return;
    var el = b.parentNode.querySelector("pre, ol.trcode");
    if (!el) return;
    copy(textOf(el)).then(function () {
      b.innerHTML = TICK + "<span>Copied!</span>"; b.classList.add("on");
      clearTimeout(b._t); b._t = setTimeout(function () { b.innerHTML = ICON + "<span>Copy</span>"; b.classList.remove("on"); }, 1800);
    }, function () { b.innerHTML = "<span>Select it and press Ctrl C</span>"; });
  });
  window.mbzAddCopy = add;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { add(); });
  else add();
  window.addEventListener("load", function () { add(); });   // step-through code is drawn after the page loads
})();

/* First visit: a small "Need bigger text?" speech bubble by the settings gear, so people who need bigger text or the
   easy-read font know where it is (usability review 10). Zack 2026-12-12: just a bubble that fades away by itself, no
   button. Shown once; tapping it opens settings. Reduce motion: no fade, it just goes. */
(function () {
  function go() {
    var b = document.getElementById("setbtn"), H = document.documentElement;
    if (!b || H.classList.contains("embed") || !b.offsetParent) return;
    try { if (localStorage.getItem("mbz-gearhint")) return; localStorage.setItem("mbz-gearhint", "1"); } catch (e) { return; }
    var t = document.createElement("button");
    t.type = "button"; t.className = "gearhint"; t.textContent = "Need bigger text?";
    t.setAttribute("aria-label", "Need bigger text? Open settings");
    document.body.appendChild(t);
    function place() { var r = b.getBoundingClientRect(); t.style.top = (r.bottom + window.scrollY + 12) + "px"; t.style.right = Math.max(8, document.documentElement.clientWidth - r.right - 4) + "px"; }
    function done() { t.remove(); window.removeEventListener("resize", place); }
    place(); window.addEventListener("resize", place);
    t.onclick = function () { done(); b.click(); };
    b.addEventListener("click", done);
    requestAnimationFrame(function () { t.classList.add("in"); });
    setTimeout(function () { t.classList.remove("in"); setTimeout(done, 700); }, 5000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(go, 1200); });
  else setTimeout(go, 1200);
})();

/* Tap diagrams: a picture with buttons inside is a "group", not one flat image, so screen readers reach each part (review 20). */
(function () {
  function fix() {
    [].forEach.call(document.querySelectorAll('svg[role="img"]'), function (s) {
      if (s.querySelector('a[href],button,[tabindex]:not([tabindex="-1"])')) s.setAttribute("role", "group");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fix); else fix();
  window.addEventListener("load", fix);
})();

/* One corner for full screen views (Zack 2026-12-12, decision card): Full screen, Settings and Exit as icon-only
   buttons, each with a hover pop-up that names it and its key. The same component in Present and (next) the games.
   mbzCorner({ fs: element to make full screen, settings: function (button), exit: function () }) returns the corner. */
window.mbzCorner = function (o) {
  var I = {
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    exit: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>'
  };
  function ico(d) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  function b(cls, tip, d) { return '<button type="button" class="mbz-cbtn has-tip ' + cls + '" aria-label="' + tip.replace(/ \(.*/, "") + '" data-tip="' + tip + '">' + ico(d) + "</button>"; }
  var el = document.createElement("div");
  el.className = "mbz-corner";
  var canFs = !!(o.fs && (o.fs.requestFullscreen || o.fs.webkitRequestFullscreen) && document.fullscreenEnabled !== false);
  el.innerHTML = (canFs ? b("mbz-cfs", "Full screen (F)", I.full) : "") + (o.settings ? b("mbz-cset", "Settings (?)", I.gear) : "") + b("mbz-cexit tip-end", "Exit (Esc)", I.exit);
  var fb = el.querySelector(".mbz-cfs");
  function fsDraw() {
    if (!fb) return;
    var on = !!document.fullscreenElement, t = on ? "Leave full screen (F)" : "Full screen (F)";
    fb.innerHTML = ico(on ? I.shrink : I.full); fb.setAttribute("data-tip", t); fb.setAttribute("aria-label", t.replace(/ \(.*/, ""));
  }
  el.toggleFs = function () {
    if (!fb) return;
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen().catch(function () {}); }
    else { var f = o.fs.requestFullscreen || o.fs.webkitRequestFullscreen; try { var p = f.call(o.fs); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  };
  if (fb) fb.addEventListener("click", function () { el.toggleFs(); fb.blur(); });
  document.addEventListener("fullscreenchange", fsDraw);
  var sb = el.querySelector(".mbz-cset");
  if (sb) sb.addEventListener("click", function () { o.settings(sb); });
  el.querySelector(".mbz-cexit").addEventListener("click", function () { o.exit(); });
  return el;
};
