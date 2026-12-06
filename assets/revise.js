/* Revise: build an exam paper (and a separate mark scheme) from the topic pages' exam questions.
   Tick topics, choose a mark total, and questions are picked at random, spread across the topics.
   The picked paper lives in the address (#...), so a link opens the same paper. Config: window.MBZ_REVISE (build.py build_revise). */
(function () {
  "use strict";
  var CFG = window.MBZ_REVISE || {}, root = document.getElementById("rv");
  if (!root) return;
  var ICO = CFG.ico || {};
  var TICK = '<svg class="rv-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var TOTALS = [10, 20, 40, 60, 80];
  var ORDER = [], SUBNAME = {};
  (CFG.topics || []).forEach(function (t) { t.subs.forEach(function (s) { ORDER.push(s.code); SUBNAME[s.code] = s.name; }); });
  var BANK = null;
  var st = { mode: "auto", subs: [], total: 40, picked: [], view: "paper", title: "", band: "all" };
  var BANDS = [["all", "Any marks"], ["1", "1 mark"], ["2", "2 marks"], ["3", "3 to 4 marks"], ["5", "5 marks or more"]];
  function inBand(m) { return st.band === "all" || (st.band === "1" && m === 1) || (st.band === "2" && m === 2) || (st.band === "3" && m >= 3 && m <= 4) || (st.band === "5" && m >= 5); }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function has(c) { return st.subs.indexOf(c) >= 0; }
  function q(id) { var p = id.split("-"); return ((BANK || {})[p[0]] || [])[+p[1]]; }
  function marks(ids) { return ids.reduce(function (a, id) { var x = q(id); return a + (x ? x.m : 0); }, 0); }
  function minutes(m) { return Math.max(5, Math.round(m * 90 / 80 / 5) * 5); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function bySpec(a, b) { var x = a.split("-"), y = b.split("-"); return ORDER.indexOf(x[0]) - ORDER.indexOf(y[0]) || x[1] - y[1]; }
  function poolMarks() { return st.subs.reduce(function (a, c) { return a + ((BANK || {})[c] || []).reduce(function (b, x) { return b + x.m; }, 0); }, 0); }

  // ---- remember the paper in the address and on this device ----
  function save() {
    var h = (st.mode === "choose" ? "m=c&" : "") + "t=" + st.total + "&s=" + st.subs.join(",") + (st.picked.length ? "&q=" + st.picked.join(",") : "") + (st.title ? "&n=" + encodeURIComponent(st.title) : "");
    try { history.replaceState(null, "", "#" + h); } catch (e) {}
    try { localStorage.setItem("mbz-revise", h); } catch (e) {}
  }
  function load() {
    var h = location.hash.slice(1);
    if (!h) { try { h = localStorage.getItem("mbz-revise") || ""; } catch (e) {} }
    h.split("&").forEach(function (kv) {
      var i = kv.indexOf("="), k = kv.slice(0, i), v = kv.slice(i + 1);
      if (k === "m" && v === "c") st.mode = "choose";
      if (k === "t" && +v > 0) st.total = Math.min(120, +v);
      if (k === "s") st.subs = v.split(",").filter(function (c) { return ORDER.indexOf(c) >= 0; });
      if (k === "q") st.picked = v.split(",").filter(function (id) { return /^[\d.]+-\d+$/.test(id); });
      if (k === "n") { try { st.title = decodeURIComponent(v).slice(0, 80); } catch (e) {} }
    });
  }

  // ---- picking: spread across the ticked sub topics, never over the total ----
  function pick() {
    var lists = shuffle(st.subs.slice()).map(function (c) {
      return shuffle(((BANK || {})[c] || []).map(function (x, i) { return c + "-" + i; }));
    });
    var out = [], sum = 0, added = true;
    while (added && sum < st.total) {
      added = false;
      lists.forEach(function (l) {
        for (var i = 0; i < l.length; i++) {
          var m = q(l[i]).m;
          if (sum + m <= st.total) { out.push(l[i]); sum += m; l.splice(i, 1); added = true; break; }
        }
      });
    }
    st.picked = out.sort(bySpec);
  }
  function swap(id) {
    var old = q(id), sub = id.split("-")[0], room = st.mode === "choose" ? 99 : st.total - marks(st.picked) + old.m;
    var free = function (c) { return ((BANK || {})[c] || []).map(function (x, i) { return c + "-" + i; }).filter(function (x) { return st.picked.indexOf(x) < 0 && x !== id; }); };
    var same = free(sub), all = [];
    st.subs.forEach(function (c) { all = all.concat(free(c)); });
    var tries = [function (x) { return q(x).m === old.m; }, function (x) { return q(x).m <= room; }];
    var choice = null;
    [same, all].some(function (list) {
      return tries.some(function (ok) { var c = shuffle(list.filter(ok)); if (c.length) { choice = c[0]; return true; } return false; });
    });
    if (!choice) return false;
    st.picked[st.picked.indexOf(id)] = choice;
    st.picked.sort(bySpec);
    return choice;
  }

  // ---- the page ----
  function topicCard(t) {
    var codes = t.subs.map(function (s) { return s.code; }), on = codes.filter(has).length;
    var rows = t.subs.map(function (s) {
      return '<button type="button" class="rv-row" data-sub="' + s.code + '" aria-pressed="' + has(s.code) + '"><span class="rv-box">' + TICK + "</span>" +
        '<span class="rv-si">' + s.ico + '</span><span class="rv-rn"><span class="rv-code">' + s.code + "</span> " + esc(s.name) + "</span>" +
        '<span class="rv-n">' + s.n + " Qs</span></button>";
    }).join("");
    return '<section class="rv-card' + (on ? " rv-some" : "") + '"><div class="rv-head"><span class="ib">' + t.ico + '</span>' +
      '<span class="rv-tn"><b>' + esc(t.code + " " + t.name) + '</b><span class="muted small">Paper ' + t.paper + " · " + (on ? on + " of " + codes.length + " picked" : codes.length + " sub topics") + "</span></span>" +
      '<button type="button" class="rv-all" data-many="' + codes.join(" ") + '" aria-pressed="' + (on === codes.length) + '" aria-label="All of ' + esc(t.name) + '"><span class="rv-box">' + TICK + "</span>All</button></div>" +
      '<div class="rv-body">' + rows + "</div></section>";
  }
  function paperBtn(n) {
    var codes = []; (CFG.topics || []).forEach(function (t) { if (t.paper === n) t.subs.forEach(function (s) { codes.push(s.code); }); });
    var on = codes.length && codes.every(has);
    return '<button type="button" class="rv-chip" data-many="' + codes.join(" ") + '" aria-pressed="' + on + '"><span class="rv-box">' + TICK + "</span>All of Paper " + n + "</button>";
  }
  function modeCard(key, ico, title, text) {
    return '<button type="button" class="rv-mode" data-mode="' + key + '" aria-pressed="' + (st.mode === key) + '"><span class="ib">' + (ICO[ico] || "") + "</span>" +
      '<span class="rv-mt"><b>' + title + "</b><span>" + text + '</span></span><span class="rv-box">' + TICK + "</span></button>";
  }
  function chooser() {
    if (!st.subs.length) return '<p class="muted">Tick some topics above to see their questions.</p>';
    var bands = '<div class="rv-quick" role="group" aria-label="Show questions worth">' + BANDS.map(function (b) {
      return '<button type="button" class="rv-chip rv-band" data-band="' + b[0] + '" aria-pressed="' + (st.band === b[0]) + '">' + b[1] + "</button>"; }).join("") + "</div>";
    var subs = ORDER.filter(has).map(function (c) {
      var cards = ((BANK || {})[c] || []).map(function (x, i) {
        var id = c + "-" + i, on = st.picked.indexOf(id) >= 0;
        if (!inBand(x.m) && !on) return "";
        return '<div class="rv-pick' + (on ? " rv-on" : "") + '"><div class="rv-qtop"><span class="rv-qm2">' + x.m + " mark" + (x.m === 1 ? "" : "s") + "</span>" +
          '<button type="button" class="rv-add" data-add="' + id + '" aria-pressed="' + on + '"><span class="rv-box">' + TICK + "</span>" + (on ? "Added" : "Add") + "</button></div>" +
          '<div class="rv-qq">' + x.q + "</div></div>";
      }).join("");
      return cards ? '<h3 class="rv-subh"><span class="rv-code">' + c + "</span> " + esc(SUBNAME[c] || "") + "</h3>" + cards : "";
    }).join("");
    return bands + (subs || '<p class="muted">No questions worth that many marks in these topics.</p>');
  }
  function setup() {
    var avail = poolMarks(), n = st.picked.length, sum = marks(st.picked);
    var step2 = st.mode === "choose"
      ? '<div class="rv-step"><h2><span class="rv-num">3</span>Choose the questions</h2>' + chooser() + "</div>" +
        (n ? '<div class="rv-bar" role="status"><span><b>' + n + (n === 1 ? " question" : " questions") + ", " + sum + " marks</b> · about " + minutes(sum) + ' min</span><button type="button" class="rv-btn rv-main" data-see>' + (ICO.pen || "") + "See my exam</button></div>" : "")
      : '<div class="rv-step"><h2><span class="rv-num">3</span>How many marks?</h2><div class="rv-quick" role="group" aria-label="Total marks">' +
        TOTALS.map(function (n) { return '<button type="button" class="rv-chip rv-tot" data-total="' + n + '" aria-pressed="' + (st.total === n) + '"><b>' + n + ' marks</b><span>about ' + minutes(n) + " min</span></button>"; }).join("") +
        "</div>" + (st.total === 80 ? '<p class="muted small">80 marks in 90 minutes is the same size as a real J277 paper.</p>' : "") + "</div>" +
        '<div class="rv-go"><button type="button" class="gobtn rv-make" data-make' + (st.subs.length ? "" : " disabled") + ">" + (ICO.dice || "") + "Make my exam</button></div>";
    return '<div class="rv-step"><h2><span class="rv-num">1</span>How do you want to build it?</h2><div class="rv-modes">' +
      modeCard("auto", "dice", "Build it for me", "Tick topics and a mark total. The questions are picked for you.") +
      modeCard("choose", "checklist", "Choose the questions", "Tick topics, then read the questions and add the ones you want.") + "</div></div>" +
      '<div class="rv-step"><h2><span class="rv-num">2</span>Pick the topics</h2>' +
      '<div class="rv-quick">' + paperBtn(1) + paperBtn(2) + (st.subs.length ? '<button type="button" class="rv-chip rv-clear" data-clear>Clear</button>' : "") + "</div>" +
      '<p class="muted small" aria-live="polite">' + (st.subs.length ? st.subs.length + (st.subs.length === 1 ? " sub topic" : " sub topics") + " picked, " + avail + " marks of questions to choose from." : "Nothing picked yet. Tick a whole topic or single parts of it.") + "</p>" +
      '<div class="rv-list">' + (CFG.topics || []).map(topicCard).join("") + "</div></div>" + step2;
  }
  function lines(m, html) {
    var n = /<table|<pre/.test(html) ? Math.min(m * 2, 8) : Math.min(1 + m * 2, 14);
    return '<div class="rv-lines" aria-hidden="true">' + new Array(n + 1).join("<span></span>") + "</div>";
  }
  // branded front page: logo, title, name boxes, rules, and a marks grid for the teacher
  function brand() {
    return '<div class="rv-brand"><img src="/assets/images/icon-180.png" alt="" width="44" height="44"><span><b>MadeByZack</b><small>madebyzack.co.uk</small></span></div>';
  }
  function cover(title, sum) {
    var subs = []; st.picked.forEach(function (id) { var c = id.split("-")[0]; if (subs.indexOf(c) < 0) subs.push(c); });
    subs.sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); });
    var grid = st.picked.map(function (id, i) { var x = q(id); return "<li><small>Q" + (i + 1) + "</small><span></span><small>/" + (x ? x.m : "") + "</small></li>"; }).join("");
    return '<header class="rv-cover">' + brand() +
      '<p class="rv-cq">GCSE Computer Science · OCR J277</p><h2 class="rv-ct">' + title + "</h2>" +
      '<div class="rv-ctiles"><span><small>Time allowed</small><b>' + minutes(sum) + ' minutes</b></span><span><small>Total marks</small><b>' + sum + "</b></span><span><small>Questions</small><b>" + st.picked.length + "</b></span></div>" +
      '<div class="rv-cboxes"><label><small>Name</small><span></span></label><label><small>Class</small><span></span></label><label><small>Date</small><span></span></label></div>' +
      '<div class="rv-ccols"><div><h3>Instructions</h3><ul class="rv-instr"><li>Use black ink.</li><li>Answer <b>all</b> the questions.</li><li>Write your answers in the spaces given.</li><li>You may not use a calculator.</li></ul>' +
      "<h3>Information</h3><ul class=\"rv-instr\"><li>The marks for each question are shown in brackets [ ].</li><li>Read each question carefully before you start your answer.</li></ul>" +
      '<h3>Topics in this paper</h3>' + (subs.length > 6 ? '<p class="rv-ctops">' + subs.join(", ") + "</p>" : '<ul class="rv-ctop">' + subs.map(function (c) { return "<li><b>" + c + "</b> " + esc(SUBNAME[c] || "") + "</li>"; }).join("") + "</ul>") + "</div>" +
      '<div><h3>For teacher use</h3><ol class="rv-grid">' + grid + '</ol><p class="rv-gtot"><b>Total</b><span></span><b>/' + sum + "</b></p></div></div>" +
      '<p class="rv-cfoot">Made with the exam builder at madebyzack.co.uk</p></header>';
  }
  function paper(forPrint) {
    var sum = marks(st.picked), title = esc(st.title || "Computer Science practice paper");
    var head = cover(title, sum);
    var body = st.picked.map(function (id, i) {
      var x = q(id); if (!x) return "";
      var mk = x.m + " mark" + (x.m === 1 ? "" : "s");
      return '<div class="rv-q"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + mk + "]</span></div>" +
        '<div class="rv-qq">' + x.q + "</div>" + lines(x.m, x.q) +
        (forPrint ? "" : '<div class="rv-qfoot"><a class="rv-from" href="' + esc((CFG.urls || {})[id.split("-")[0]] || "/gcse/") + '">' + id.split("-")[0] + " " + esc(SUBNAME[id.split("-")[0]] || "") + "</a>" +
          (st.mode === "choose" ? '<button type="button" class="rv-swap" data-add="' + id + '">Remove</button>' : '<button type="button" class="rv-swap" data-swap="' + id + '">' + (ICO.cycle || "") + "Swap</button>") + "</div>") + "</div>";
    }).join("");
    return '<article class="rv-sheet">' + head + body + '<p class="rv-end">End of questions</p></article>';
  }
  function scheme() {
    var sum = marks(st.picked);
    var body = st.picked.map(function (id, i) {
      var x = q(id); if (!x) return "";
      var mk = x.m + " mark" + (x.m === 1 ? "" : "s"), sub = id.split("-")[0];
      return '<div class="rv-q rv-msq"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + mk + "]</span>" +
        '<span class="rv-msfrom">' + sub + " " + esc(SUBNAME[sub] || "") + "</span></div>" +
        '<ul class="rv-ms">' + x.ms.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>" +
        (x.a || []).map(function (a) { return '<p class="rv-acc"><b>Also accept:</b> ' + a + "</p>"; }).join("") +
        (x.r || []).map(function (r) { return '<p class="rv-rej"><b>Don\'t accept:</b> ' + r + "</p>"; }).join("") +
        (x.ex || []).map(function (e) { return '<p class="rv-exh">Example answer</p>' + e; }).join("") +
        (x.g ? '<p class="rv-guide">' + esc(x.g) + "</p>" : "") + "</div>";
    }).join("");
    return '<article class="rv-sheet rv-scheme"><header class="rv-ph">' + brand() + '<p class="rv-pt">Mark scheme: ' + esc(st.title || "Computer Science practice paper") + "</p>" +
      '<p class="rv-pmeta">' + sum + " marks in total</p></header>" + body + "</article>";
  }
  function result() {
    if (!st.picked.length) return "";
    var sum = marks(st.picked), short = st.mode === "auto" && sum < st.total;
    return '<div class="rv-step rv-result" id="rv-result"><h2><span class="rv-num">4</span>Your exam</h2>' +
      '<p class="rv-sumline"><b>' + st.picked.length + " questions, " + sum + " marks</b>" +
      (short ? '<span class="muted small"> (' + (poolMarks() < st.total ? "these topics only have " + poolMarks() + " marks of questions" : "the closest fit to " + st.total) + ")</span>" : "") + "</p>" +
      '<label class="rv-title">Title on the paper <input type="text" maxlength="80" id="rv-title" value="' + esc(st.title) + '" placeholder="Computer Science practice paper"></label>' +
      '<div class="rv-acts">' + (st.mode === "auto" ? '<button type="button" class="rv-btn" data-make>' + (ICO.dice || "") + "Pick again</button>" : "") +
      '<button type="button" class="rv-btn rv-main" data-print="paper">' + (ICO.printer || "") + "Print the paper</button>" +
      '<button type="button" class="rv-btn rv-main" data-print="scheme">' + (ICO.printer || "") + "Print the mark scheme</button>" +
      '<button type="button" class="rv-btn" data-copy>' + (ICO.link || "") + "Copy link</button></div>" +
      '<p class="rv-msg muted small" id="rv-msg" role="status"></p>' +
      '<div class="rv-tabs" role="tablist" aria-label="Show"><button type="button" role="tab" data-view="paper" aria-selected="' + (st.view === "paper") + '">' + (ICO.pen || "") + "Exam paper</button>" +
      '<button type="button" role="tab" data-view="scheme" aria-selected="' + (st.view === "scheme") + '">' + (ICO.checklist || "") + "Mark scheme</button></div>" +
      (st.view === "paper" ? paper(false) : scheme()) + "</div>";
  }
  function draw(keepScroll) {
    var y = window.scrollY;
    root.innerHTML = setup() + result();
    if (keepScroll) window.scrollTo(0, y);
    save();
  }
  function msg(t) { var m = document.getElementById("rv-msg"); if (m) m.textContent = t; }

  // ---- printing: only the chosen sheet goes to the printer ----
  function printOut(which) {
    var box = document.getElementById("rv-print");
    if (!box) { box = document.createElement("div"); box.id = "rv-print"; document.body.appendChild(box); }
    box.innerHTML = which === "scheme" ? scheme() : paper(true);
    document.body.classList.add("rv-printing");
    var done = function () { document.body.classList.remove("rv-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(function () { window.print(); setTimeout(done, 500); }, 50);
  }

  root.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-sub")) { var c = b.getAttribute("data-sub"); st.subs = has(c) ? st.subs.filter(function (x) { return x !== c; }) : st.subs.concat(c); draw(true); }
    else if (b.hasAttribute("data-many")) {
      var codes = b.getAttribute("data-many").split(" "), all = codes.every(has);
      st.subs = all ? st.subs.filter(function (x) { return codes.indexOf(x) < 0; }) : st.subs.concat(codes.filter(function (x) { return !has(x); }));
      draw(true);
    }
    else if (b.hasAttribute("data-clear")) { st.subs = []; draw(true); }
    else if (b.hasAttribute("data-mode")) { var md = b.getAttribute("data-mode"); if (md !== st.mode) { st.mode = md; st.picked = []; } draw(true); }
    else if (b.hasAttribute("data-band")) { st.band = b.getAttribute("data-band"); draw(true); }
    else if (b.hasAttribute("data-add")) {
      var aid = b.getAttribute("data-add"), at = st.picked.indexOf(aid);
      if (at >= 0) st.picked.splice(at, 1); else { st.picked.push(aid); st.picked.sort(bySpec); }
      draw(true);
    }
    else if (b.hasAttribute("data-see")) { var rr = document.getElementById("rv-result"); if (rr) rr.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (b.hasAttribute("data-total")) { st.total = +b.getAttribute("data-total"); draw(true); }
    else if (b.hasAttribute("data-make")) {
      if (!st.subs.length) return;
      pick(); st.view = "paper"; draw(true);
      var r = document.getElementById("rv-result"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    else if (b.hasAttribute("data-view")) { st.view = b.getAttribute("data-view"); draw(true); }
    else if (b.hasAttribute("data-swap")) {
      var got = swap(b.getAttribute("data-swap"));
      draw(true);
      msg(got ? "Swapped for another question." : "No other question fits there. Tick more topics for more choice.");
    }
    else if (b.hasAttribute("data-print")) printOut(b.getAttribute("data-print"));
    else if (b.hasAttribute("data-copy")) {
      save();
      var link = location.href;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
        msg("Link copied. Anyone who opens it gets this same paper.");
      }, function () { msg("Copy this link: " + link); });
    }
  });
  root.addEventListener("input", function (ev) {
    if (ev.target.id === "rv-title") { st.title = ev.target.value.slice(0, 80); save(); }
  });

  load();
  fetch(CFG.bank).then(function (r) { return r.json(); }).then(function (b) {
    BANK = b;
    st.picked = st.picked.filter(function (id) { return !!q(id); });
    draw(false);
  }, function () { root.innerHTML = "<p>Sorry, the questions didn't load. Check your connection and refresh the page.</p>"; });
})();
