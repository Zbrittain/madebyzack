/* Code Bot page (/play/code-bot/), rebuilt 2026-12-08 (Zack picked mockup A, arrows fixed bottom middle).
   The pupil is the computer: the code is shown, they press the arrow keys to do what it says.
   Levels: window.MBZ_CODEBOT (content/games/codebot-levels.json), run by assets/codebot-engine.js.
   Most levels do NOT light up the current line (that would give the answer); a wrong arrow lights the line
   that should run next. Stars: 3 with no mistakes, 2 with 1-2, else 1.
   Progress: localStorage "mbz-codebot2"; signed-in pupils earn Brittcoins for new stars (rewards.mjs "code"). */
(function () {
  "use strict";
  var CB = window.CodeBot, DATA = window.MBZ_CODEBOT || { chapters: [], levels: [] };
  var root = document.getElementById("cb");
  if (!CB || !root) return;
  var LV = DATA.levels, CH = DATA.chapters, KEY = "mbz-codebot2";

  // ---- saved progress ------------------------------------------------------------------------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; } }
  var S = load(); S.done = S.done || {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function account() { try { return JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) { return null; } }
  (function () {   // stars saved on the pupil's account count here too
    var u = account(), c = u && u.progress && u.progress.code;
    if (!c) return;
    Object.keys(c).forEach(function (id) { if (/^t\d+$/.test(id) && (S.done[id] || 0) < c[id]) S.done[id] = c[id]; });
  })();

  // ---- helpers ---------------------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function chOf(l) { for (var i = 0; i < CH.length; i++) if (CH[i].id === l.ch) return CH[i]; return CH[0]; }
  function idx(id) { for (var i = 0; i < LV.length; i++) if (LV[i].id === id) return i; return -1; }
  function open(i) { return i === 0 || !!S.done[LV[i - 1].id] || !!S.done[LV[i].id] || LV[i - 1].ch !== LV[i].ch; }
  var ROT = { up: 0, right: 90, down: 180, left: 270 };
  function arrow(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + ROT[d] + 'deg)"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'; }
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>';
  function stars(n, cls) {
    var s = ""; for (var i = 0; i < 3; i++) s += '<span class="' + (i < n ? "on" : "") + '">' + STAR + "</span>";
    return '<span class="cb-stars ' + (cls || "") + '" role="img" aria-label="' + n + " of 3 stars" + '">' + s + "</span>";
  }
  var GRID = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="6" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="12" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/></svg>';
  var MAPI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>';
  var AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/></svg>';

  // ---- level menu ------------------------------------------------------------------------------
  var G = null;   // the level being played
  function menu() {
    G = null;
    var done = 0, got = 0, next = -1;
    LV.forEach(function (l, i) { if (S.done[l.id]) { done++; got += S.done[l.id]; } else if (next < 0) next = i; });
    var h = '<div class="cb-menu"><a class="gbtn g-ghost g-small cb-mapbtn" href="#map">' + MAPI + 'My map</a><div class="cb-hero"><h1>Code Bot</h1>' +
      '<p class="gm">You are the computer. Read the code, then press the arrow keys to do what it says.</p>' +
      '<p class="cb-prog"><b>' + done + "</b> of " + LV.length + " levels · <b>" + got + "</b> stars</p>" +
      (next >= 0 ? '<a class="gbtn cb-go" href="#' + LV[next].id + '">' + (done ? "Carry on: level " + (next + 1) : "Start") + "</a>" : '<p class="cb-alldone">All 100 levels done! Go back for 3 stars on each.</p>') + "</div>";
    CH.forEach(function (c, ci) {
      h += '<section class="cb-ch"><h2><span class="cb-chn">' + (ci + 1) + "</span>" + esc(c.name) + '</h2><p class="gm">' + esc(c.say) + ' · <span class="cb-gcse">' + esc(c.gcse) + "</span></p><ol class=\"cb-lvls\">";
      LV.forEach(function (l, i) {
        if (l.ch !== c.id) return;
        var s = S.done[l.id] || 0, ok = open(i);
        h += "<li>" + (ok ? '<a class="cb-lv' + (s ? " done" : "") + (i === next ? " next" : "") + '" href="#' + l.id + '" aria-label="Level ' + (i + 1) + (s ? ", " + s + " stars" : "") + '">'
          : '<span class="cb-lv locked" aria-label="Level ' + (i + 1) + ', locked">') +
          "<b>" + (i + 1) + "</b>" + (s ? stars(s, "sm") : "") + (ok ? "</a>" : "</span>") + "</li>";
      });
      h += "</ol></section>";
    });
    h += '<p class="gm cb-foot">Progress is saved on this computer' + (account() ? " and on your account." : window.MBZ_SIGNIN === false ? "." : ". Sign in to earn Brittcoins for your stars.") + "</p></div>";
    root.innerHTML = h;
  }

  // ---- playing a level -------------------------------------------------------------------------
  function play(i) {
    var l = LV[i], r;
    try { r = CB.run(l.code, l.seq || ""); } catch (e) { root.innerHTML = '<p>Sorry, this level has a problem.</p><a class="gbtn" href="#">Levels</a>'; return; }
    G = { i: i, l: l, r: r, step: 0, bad: 0, help: -1, done: false };
    var src = l.code.split("\n"), n = src.length;
    var fs = n <= 4 ? 3 : n <= 7 ? 2.3 : n <= 11 ? 1.7 : n <= 16 ? 1.35 : 1.15;
    var code = src.map(function (t, k) { return '<div class="cb-ln" data-l="' + k + '">' + (CB.colourLine(t) || " ") + "</div>"; }).join("");
    var pad = '<div class="cb-pad" role="group" aria-label="Arrow keys">' + ["up", "left", "down", "right"].map(function (d) {
      return '<button type="button" class="cb-key k-' + d + '" data-d="' + d + '" aria-label="' + d + '">' + arrow(d) + "</button>";
    }).join("") + "</div>";
    root.innerHTML =
      '<div class="cb-bar"><a class="gbtn g-ghost g-small" href="#">' + GRID + "Levels</a>" +
      '<p class="cb-name"><b>Level ' + (i + 1) + '</b> <span class="gm">' + esc(chOf(l).name) + "</span></p>" +
      '<span class="cb-barr"><button type="button" class="gbtn g-ghost g-small" id="cbagain">' + AGAIN + 'Start again</button><a class="gbtn g-ghost g-small" href="#map">' + MAPI + "My map</a></span></div>" +
      (l.tip ? '<p class="cb-tip">' + esc(l.tip) + "</p>" : "") +
      '<div class="cb-play"><div class="cb-board" id="cbboard">' + board() + '</div>' +
      '<div class="cb-code" id="cbcode" style="--cbfs:' + fs + 'rem" aria-label="The code">' + code + "</div></div>" +
      '<p class="cb-say" id="cbsay" aria-live="polite"></p>' + pad;
    $("cbagain").onclick = function () { play(G.i); };
    root.querySelectorAll(".cb-key").forEach(function (b) { b.onclick = function () { press(b.getAttribute("data-d")); }; });
    paint();
  }
  function board() {
    var r = G.r, P = 100, on = {}, h = "";
    r.path.forEach(function (p) { on[p[0] + "," + p[1]] = 1; });
    for (var y = 0; y < r.rows; y++) for (var x = 0; x < r.cols; x++) {
      var k = x + "," + y;
      if (G.l.path && !on[k]) continue;
      var c = r.colours[k];
      h += '<circle class="cb-dot' + (c ? " c-" + c : "") + '" data-k="' + k + '" cx="' + (x * P + 50) + '" cy="' + (y * P + 50) + '" r="40"/>';
    }
    return '<svg id="cbsvg" viewBox="0 0 ' + r.cols * P + " " + r.rows * P + '" style="width:' + Math.min(r.cols * 120, 640) + 'px" role="img" aria-label="Board of dots">' + h +
      '<g id="cbbot"><circle class="cb-bot" r="16"/></g></svg>';
  }
  function paint() {
    var r = G.r, p = r.path[G.step], lit = G.done ? -1 : G.help >= 0 ? G.help : G.l.guide ? r.lines[G.step] : -1;
    $("cbbot").style.transform = "translate(" + (p[0] * 100 + 50) + "px," + (p[1] * 100 + 50) + "px)";
    for (var s = 0; s < G.step; s++) { var d = $("cbsvg").querySelector('[data-k="' + r.path[s].join(",") + '"]'); if (d) d.classList.add("used"); }
    $("cbsvg").classList.toggle("win", G.done);
    root.querySelectorAll(".cb-ln").forEach(function (e) { e.classList.toggle("on", +e.getAttribute("data-l") === lit); });
    if (!G.done) $("cbsay").textContent = G.help >= 0 ? "Not that one. The lit line is next." : G.step ? "" : G.l.guide ? "Press the arrow on the lit line." : "Read the code. Press the arrow it says.";
  }
  function flash(d, cls) {
    var k = root.querySelector(".k-" + d); if (!k) return;
    k.classList.remove("good", "bad"); void k.offsetWidth; k.classList.add(cls);
    setTimeout(function () { k.classList.remove(cls); }, 350);
  }
  function press(d) {
    if (!G) return;
    if (G.done) { if (G.i + 1 < LV.length) location.hash = LV[G.i + 1].id; else location.hash = ""; return; }
    if (d === G.r.moves[G.step]) {
      G.step++; G.help = -1; flash(d, "good"); paint();
      if (G.step === G.r.moves.length) finish();
    } else {
      G.bad++; G.help = G.r.lines[G.step]; flash(d, "bad");
      var b = root.querySelector(".cb-bot"); b.classList.remove("shake"); void b.getBoundingClientRect(); b.classList.add("shake");
      paint();
    }
  }
  function finish() {
    G.done = true;
    var s = G.bad === 0 ? 3 : G.bad <= 2 ? 2 : 1, id = G.l.id, old = S.done[id] || 0;
    if (s > old) {
      S.done[id] = s; save();
      if (account() && window.MBZA && window.MBZA.call) window.MBZA.call("POST", "/xp", { kind: "code", ref: id, stars: s }).catch(function () {});
    }
    paint();
    var last = G.i + 1 >= LV.length;
    var card = document.createElement("div");
    card.className = "cb-done";
    card.innerHTML = "<p class=\"cb-yay\">" + (last ? "You finished Code Bot!" : "Level done!") + "</p>" + stars(s, "big") +
      "<p>" + (G.bad === 0 ? "No mistakes. Brilliant!" : G.bad + " mistake" + (G.bad === 1 ? "" : "s") + ". No mistakes gets 3 stars.") + "</p>" +
      '<p class="gm">Press any arrow for ' + (last ? "the levels" : "the next level") + ".</p>" +
      '<div class="cb-donebtns"><button type="button" class="gbtn" id="cbnext">' + (last ? "Levels" : "Next level") + '</button><button type="button" class="gbtn g-ghost" id="cbre">Play again</button></div>';
    $("cbboard").appendChild(card);
    $("cbsay").textContent = "Level done. " + s + " stars.";
    $("cbnext").onclick = function () { press("right"); };
    $("cbre").onclick = function () { play(G.i); };
    if (window.MBZFX) setTimeout(function () { var st = card.querySelector(".cb-stars"); if (st && MBZFX.burst) MBZFX.burst(st, { n: 14, reach: 80, up: true }); if (s === 3 && MBZFX.confetti) MBZFX.confetti(40); }, 300);
  }


  // ---- progress map (Zack 2026-12-08): every level as one winding trail of dots ------------------
  var CHCOL = ["#2bb7aa", "#3f8fe0", "#ef7d22", "#e0457b", "#8a4fd8", "#c99a12"];
  function progressMap() {
    G = null;
    var per = 10, PX = 72, PY = 86, done = 0, got = 0, next = -1, pts = [];
    LV.forEach(function (l, i) {
      if (S.done[l.id]) { done++; got += S.done[l.id]; } else if (next < 0) next = i;
      var row = Math.floor(i / per), col = i % per;
      if (row % 2) col = per - 1 - col;
      pts.push([col * PX + 40, row * PY + 44]);
    });
    var rows = Math.ceil(LV.length / per), W = (per - 1) * PX + 80, H = (rows - 1) * PY + 88;
    var d = "M" + pts[0];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      d += a[1] === b[1] ? " L" + b : " C" + [a[0] + (a[0] > W / 2 ? 46 : -46), a[1]] + " " + [b[0] + (b[0] > W / 2 ? 46 : -46), b[1]] + " " + b;
    }
    var walked = next < 0 ? pts.length - 1 : Math.max(0, next);
    var dw = "M" + pts[0];
    for (i = 1; i <= walked; i++) { var p0 = pts[i - 1], p1 = pts[i]; dw += p0[1] === p1[1] ? " L" + p1 : " C" + [p0[0] + (p0[0] > W / 2 ? 46 : -46), p0[1]] + " " + [p1[0] + (p1[0] > W / 2 ? 46 : -46), p1[1]] + " " + p1; }
    var svg = '<path class="cbm-road" d="' + d + '"/><path class="cbm-walked" d="' + dw + '"/>';
    LV.forEach(function (l, i) {
      var p = pts[i], s = S.done[l.id] || 0, ok = open(i), ci = CH.indexOf(chOf(l)), first = i === 0 || LV[i - 1].ch !== l.ch;
      var dot = '<circle class="cbm-dot' + (s ? " done" : ok ? " open" : "") + (s === 3 ? " three" : "") + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (first ? 22 : 17) + '"' +
        (s || first ? ' style="--c:' + CHCOL[ci % CHCOL.length] + '"' : "") + "/>" +
        '<text class="cbm-n' + (s ? " done" : "") + '" x="' + p[0] + '" y="' + (p[1] + 5) + '">' + (i + 1) + "</text>";
      if (i === next) dot += '<circle class="cbm-you" cx="' + p[0] + '" cy="' + p[1] + '" r="29"/>';
      if (s) for (var k = 0; k < s; k++) dot += '<circle class="cbm-star" cx="' + (p[0] - 9 + k * 9) + '" cy="' + (p[1] + 27) + '" r="3.2"/>';
      svg += ok ? '<a href="#' + l.id + '" aria-label="Level ' + (i + 1) + (s ? ", " + s + " stars" : "") + '">' + dot + "</a>" : '<g aria-hidden="true">' + dot + "</g>";
    });
    var side = CH.map(function (c, ci) {
      var ls = LV.filter(function (l) { return l.ch === c.id; }), n = ls.filter(function (l) { return S.done[l.id]; }).length,
        st = ls.reduce(function (t, l) { return t + (S.done[l.id] || 0); }, 0);
      return '<li style="--c:' + CHCOL[ci % CHCOL.length] + '"><div class="cbm-chtop"><span class="cbm-chdot"></span><b>' + esc(c.name) + '</b><span class="gm">' + n + " of " + ls.length + "</span></div>" +
        '<div class="cbm-bar"><span style="width:' + Math.round(100 * n / ls.length) + '%"></span></div><p class="gm">' + st + " of " + ls.length * 3 + " stars" + (n === ls.length ? " · finished" : "") + "</p></li>";
    }).join("");
    root.innerHTML =
      '<div class="cb-bar"><a class="gbtn g-ghost g-small" href="#">' + GRID + 'Levels</a><p class="cb-name"><b>My map</b></p>' +
      (next >= 0 ? '<a class="gbtn g-small" href="#' + LV[next].id + '">Play level ' + (next + 1) + "</a>" : "<span></span>") + "</div>" +
      '<div class="cbm"><div class="cbm-map"><svg viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="Map of all ' + LV.length + ' levels">' + svg + "</svg></div>" +
      '<div class="cbm-side"><div class="cbm-big"><div><b>' + done + '</b><span class="gm">levels done</span></div><div><b>' + got + '</b><span class="gm">stars</span></div></div>' +
      '<ol class="cbm-chs">' + side + "</ol>" +
      '<p class="gm cbm-key"><span class="cbm-k you"></span>You are here <span class="cbm-k done"></span>Done <span class="cbm-k star"></span>Star</p></div></div>';
  }

  // ---- keys and pages --------------------------------------------------------------------------
  var KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  document.addEventListener("keydown", function (e) {
    var d = KEYS[e.key];
    if (!d || !G || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    if (!root.isConnected) return;
    e.preventDefault();
    if (!e.repeat) press(d);
  });
  function route() {
    if (location.hash === "#map") { progressMap(); return; }
    var i = idx(location.hash.slice(1));
    if (i >= 0 && open(i)) { play(i); window.scrollTo(0, Math.max(0, root.getBoundingClientRect().top + window.scrollY - 80)); }
    else menu();
  }
  window.addEventListener("hashchange", route);
  route();
})();
