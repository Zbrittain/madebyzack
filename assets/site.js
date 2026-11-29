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

// Key points / Key words / Exam questions under each section: one open at a time per section,
// tap again to close. A link to something inside a closed panel opens it first.
function mbzOpenPanel(tab, open) {
  var box = tab.closest(".deeper");
  box.querySelectorAll(".dtab").forEach(function (b) {
    var on = b === tab && open;
    b.setAttribute("aria-expanded", on ? "true" : "false");
    document.getElementById(b.getAttribute("aria-controls")).classList.toggle("open", on);
  });
}
function mbzShow(t, instant) {
  var panel = t.closest ? t.closest(".dpanel") : null;
  if (panel && !panel.classList.contains("open")) {
    var tab = document.querySelector('.dtab[aria-controls="' + panel.id + '"]');
    if (tab) mbzOpenPanel(tab, true);
  }
  t.scrollIntoView(instant ? { behavior: "instant", block: "start" } : true);
  if (t.classList.contains("kpc")) {
    t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash");
  }
}
document.querySelectorAll(".dtab").forEach(function (b) {
  b.addEventListener("click", function () { mbzOpenPanel(b, b.getAttribute("aria-expanded") !== "true"); });
});
(function () {
  function fromHash(instant) {
    var id = decodeURIComponent(location.hash.slice(1));
    var t = id && document.getElementById(id);
    if (t && t.closest(".dpanel")) mbzShow(t, instant === true);
  }
  window.addEventListener("hashchange", fromHash);
  if (location.hash) {
    fromHash(true);
    // fonts and pictures can still move things once loaded: settle on the target again,
    // unless the reader has already scrolled away
    var y = window.scrollY;
    window.addEventListener("load", function () {
      var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t && t.closest(".dpanel") && Math.abs(window.scrollY - y) < 5) t.scrollIntoView({ behavior: "instant", block: "start" });
    });
  }
})();

// Search page: /search/?q=binary
// Ranks title > spec code > key words > section headings > meanings > text > exam questions.
// Understands short forms (RAM, wifi, NIC), small typos, plurals, and spec codes like 1.2.4.
(function () {
  var list = document.getElementById("search-results");
  if (!list) return;
  var form = document.querySelector(".searchform");
  var input = form.querySelector("input");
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
    ["phishing", "social engineering", "scam", "blagging", "shouldering"], ["hacking", "hacker", "brute force", "computer misuse act"],
    ["password", "passwords", "authentication", "login"], ["encryption", "encrypt", "encrypted"], ["pentest", "penetration testing"],
    ["os", "operating system"], ["defrag", "defragmentation"], ["utility", "utility software"],
    ["compress", "compression", "zip"], ["hex", "hexadecimal", "base 16"], ["denary", "decimal", "base 10"], ["binary", "base 2"],
    ["kb", "kilobyte"], ["mb", "megabyte"], ["gb", "gigabyte"], ["tb", "terabyte"], ["pb", "petabyte"], ["units", "kilobyte", "megabyte", "gigabyte"],
    ["image", "picture", "bitmap", "pixel", "pixels"], ["sound", "audio", "sample rate", "sampling"],
    ["ascii", "unicode", "character set"], ["shift", "binary shift"], ["overflow", "overflow error"],
    ["loop", "iteration", "for loop", "while loop", "repeat"], ["selection", "if statement", "if", "case"],
    ["function", "procedure", "subroutine", "sub program"], ["subroutine", "function", "procedure"], ["array", "list", "arrays"],
    ["casting", "type conversion", "convert"], ["file", "file handling"], ["random", "random number"],
    ["validation", "validate", "input validation", "sanitisation"], ["testing", "test", "test data"],
    ["error", "syntax error", "logic error", "bug"], ["trace table", "dry run"],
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
    ["maintainability", "comments", "indentation"]
  ];
  var STOP = { the: 1, a: 1, an: 1, of: 1, to: 1, in: 1, is: 1, are: 1, what: 1, whats: 1, how: 1, why: 1, does: 1, do: 1, for: 1, on: 1, with: 1, about: 1, explain: 1, define: 1, meaning: 1, mean: 1, and: 1, or: 1, me: 1, my: 1, i: 1, work: 1, works: 1, happen: 1, happens: 1, can: 1, you: 1, it: 1, its: 1, when: 1, which: 1, who: 1, where: 1, give: 1, describe: 1, state: 1, example: 1, examples: 1, does: 1, be: 1, by: 1 };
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
  var SYNMAP = {};
  SYN.forEach(function (g) {
    var k = key(g[0]).trim();
    SYNMAP[k] = (SYNMAP[k] || []).concat(g.slice(1).map(function (x) { return key(x).trim(); }));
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
    Theme: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
  };

  function run() {
    var q = input.value.trim();
    try { history.replaceState(null, "", q ? "?q=" + encodeURIComponent(q) : location.pathname); } catch (e) {}
    if (tries) tries.hidden = !!q;
    if (!q) { list.innerHTML = ""; status.textContent = "Type a word to find topics, pages and key points."; return; }
    if (!index) { status.textContent = "Loading…"; return; }
    var pq = parse(q);
    if (!pq.parts.length) { list.innerHTML = ""; status.textContent = "Type a word to find topics, pages and key points."; return; }
    var qkey = key(words(q).filter(function (w) { return !STOP[w]; }).join(" ") || q), fkey = key(q);
    var extra = words(q).filter(function (w) { return STOP[w] && w.length > 2; });
    var hits = [];
    index.forEach(function (e) { var s = scoreEntry(e, pq.parts, qkey, fkey, extra); if (s) hits.push({ e: e, s: s }); });
    var loose = false;
    if (hits.length < 5 && pq.parts.length > 1) {
      // Not enough pages have every word: add the closest ones underneath.
      loose = !hits.length;
      var seen = {};
      hits.forEach(function (h) { seen[h.e.i] = 1; h.s += 1000; });
      index.forEach(function (e) {
        if (seen[e.i]) return;
        var s = 0, got = 0;
        pq.parts.forEach(function (p) { var v = scoreEntry(e, [p], " "); if (v) { s += v; got++; } });
        if (got) hits.push({ e: e, s: s * got / pq.parts.length });
      });
    }
    hits.sort(function (a, b) { return b.s - a.s || a.e.i - b.e.i; });
    hits = hits.slice(0, 20);
    var re = rx(pq.parts);
    var msg = hits.length ? (hits.length === 20 ? "Best 20 matches" : hits.length + (hits.length === 1 ? " match" : " matches")) : "Nothing found. Try a different word, or one of these:";
    if (hits.length && pq.fixes.length) msg = "Showing results for “" + pq.fixes.join(", ") + "”. " + msg;
    if (loose && hits.length) msg = "No page has all of those words, so here are the closest. " + msg;
    status.textContent = msg;
    if (tries && !hits.length) tries.hidden = false;
    list.innerHTML = hits.map(function (h, n) {
      var it = h.e.it, sn = snippet(h.e, pq.parts, re);
      var code = it.n ? '<span class="rcode">' + esc(it.n) + "</span>" : "";
      return '<li><a class="result' + (n === 0 ? " top" : "") + '" href="' + esc(sn.u) + '">' +
        '<span class="rtype"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + TYPE_ICON[it.y] + "</svg>" + it.y + "</span>" +
        '<span class="rt">' + mark(it.t, re) + "</span>" +
        '<span class="rc">' + code + esc(it.c) + (sn.label ? " · Section: " + esc(sn.label) : "") + "</span>" +
        (sn.html ? '<span class="rs">' + sn.html + "</span>" : "") + "</a></li>";
    }).join("");
  }
  var timer = null;
  form.addEventListener("submit", function (ev) { ev.preventDefault(); run(); });
  input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 120); });
  var q0 = new URLSearchParams(location.search).get("q");
  if (q0) input.value = q0;
  input.focus();
  var sc = document.querySelector("script[data-build]"), build = sc ? sc.getAttribute("data-build") : "";
  fetch("/assets/search.json?v=" + build).then(function (r) { return r.json(); }).then(function (d) { prep(d); run(); })
    .catch(function () { status.textContent = "Search couldn't load. Try refreshing the page."; });
})();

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
(function () {
  document.querySelectorAll("[data-explore]").forEach(function (box) {
    var parts = box.querySelectorAll(".hs"), seen = {}, total = 0;
    var keys = {};
    parts.forEach(function (g) { keys[g.getAttribute("data-key")] = 1; g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); });
    total = Object.keys(keys).length;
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
(function () {
  document.querySelectorAll("[data-sort]").forEach(function (box) {
    var opts = box.getAttribute("data-opts").split("|"), items = box.querySelectorAll("li[data-a]");
    var score = document.createElement("p");
    score.className = "sortscore";
    score.setAttribute("aria-live", "polite");
    box.appendChild(score);
    function tally() {
      var done = box.querySelectorAll("li.right, li.wrong").length, right = box.querySelectorAll("li.right").length;
      score.innerHTML = done < items.length ? done + " of " + items.length + " done" :
        "<b>" + right + " out of " + items.length + "</b>" + (right === items.length ? ". All correct!" : ". Check the ones in red, then try again.") +
        ' <button type="button" class="stepbtn again">' + mbzIcon(MBZ_AGAIN) + "<span>Try again</span></button>";
    }
    items.forEach(function (li) {
      var label = li.innerHTML;
      li.innerHTML = '<span class="sl">' + label + '</span><span class="sbtns">' +
        opts.map(function (o) { return '<button type="button" data-o="' + o + '">' + o + "</button>"; }).join("") +
        '</span><span class="sfb"></span>';
      li.addEventListener("click", function (ev) {
        var b = ev.target.closest("button[data-o]");
        if (!b || li.classList.contains("right") || li.classList.contains("wrong")) return;
        var ok = b.getAttribute("data-o") === li.getAttribute("data-a");
        li.classList.add(ok ? "right" : "wrong");
        b.classList.add("picked");
        li.querySelectorAll("button[data-o]").forEach(function (x) { x.disabled = true; if (x.getAttribute("data-o") === li.getAttribute("data-a")) x.classList.add("answer"); });
        li.querySelector(".sfb").textContent = (ok ? "Yes! " : "Not quite. It's a " + li.getAttribute("data-a") + ". ") + (li.getAttribute("data-why") || "");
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
      tally();
    });
    tally();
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
