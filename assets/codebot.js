/* Dotpath page (/play/dotpath/; was "Code Bot", renamed 2026-12-09; files keep the codebot name), rebuilt 2026-12-08 (Zack picked mockup A, arrows fixed bottom middle).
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
  function teacher() { var u = account(); return !!(u && u.role === "teacher") || !!window.mbzPreview; }   // teachers can open every level (Zack)
  // in order for pupils (2026-12-09: pupils were skipping to level 150); a level with 0 stars (help used) still counts as done
  function did(id) { return Object.prototype.hasOwnProperty.call(S.done, id); }
  function open(i) { return i === 0 || teacher() || did(LV[i - 1].id) || did(LV[i].id); }
  var ROT = { up: 0, right: 90, down: 180, left: 270 };
  function arrow(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + ROT[d] + 'deg)"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'; }
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>';
  function stars(n, cls) {
    var s = ""; for (var i = 0; i < 3; i++) s += '<span class="' + (i < n ? "on" : "") + '">' + STAR + "</span>";
    return '<span class="cb-stars ' + (cls || "") + '" role="img" aria-label="' + n + " of 3 stars" + '">' + s + "</span>";
  }
  var MAPI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>';
  // full screen (Zack 2026-12-09): the whole Code Bot box fills the screen; Esc or the button leaves it
  var FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var SMALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function fsBtn() {
    if (!root.requestFullscreen) return "";
    var on = document.fullscreenElement === root;
    return '<button type="button" class="gbtn g-ghost g-small cb-fs">' + (on ? SMALL + "Exit full screen" : FULL + "Full screen") + "</button>";
  }
  function fsWire() {
    root.querySelectorAll(".cb-fs").forEach(function (b) {
      b.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(function () {}); };
    });
  }
  document.addEventListener("fullscreenchange", function () {
    root.querySelectorAll(".cb-fs").forEach(function (b) { b.outerHTML = fsBtn(); });
    fsWire();
    if (G) fitCode();
  });
  var AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/></svg>';

  var G = null;   // the level being played
  (window.mbzReportInfo = window.mbzReportInfo || []).push(function () {   // for the gold Report pop-up (assets/reports.js)
    if (!G) return "Dotpath: level map";
    return "Dotpath level " + (G.i + 1) + " of " + LV.length + " (id " + G.l.id + (G.l.ch ? ", " + G.l.ch : "") + "), step " + G.step + ", mistakes " + G.bad + (G.done ? ", finished" : "");
  });

  // ---- playing a level -------------------------------------------------------------------------
  function play(i) {
    var l = LV[i], r;
    try { r = CB.run(l.code, l.seq || "", CB.optsFor(l, i + 1)); } catch (e) { root.innerHTML = '<p>Sorry, this level has a problem.</p><a class="gbtn" href="#">Map</a>'; return; }
    G = { i: i, l: l, r: r, step: 0, bad: 0, done: false, busy: false, helped: false };
    var src = l.code.split("\n"), n = src.length;
    var fs = n <= 4 ? 3 : n <= 7 ? 2.3 : n <= 11 ? 1.7 : n <= 16 ? 1.35 : 1.15;
    // a little space before each if / while / for / def, and after a block ends, so it is easier to read (Zack)
    var OPEN = /^\s*(if|elif|else|while|for|def)\b/, pInd = 0, pOpen = true;
    var code = src.map(function (t, k) {
      var blank = !t.trim(), ind = t.match(/^ */)[0].length, op = OPEN.test(t);
      var gap = k > 0 && !blank && !!src[k - 1].trim() && ((op && !pOpen) || ind < pInd);
      if (!blank) { pInd = ind; pOpen = op; }
      return '<div class="cb-ln' + (gap ? " gap" : "") + '" data-l="' + k + '">' + (CB.colourLine(t) || " ") + "</div>";
    }).join("");
    var pad = '<div class="cb-pad" role="group" aria-label="Arrow keys">' + ["up", "left", "down", "right"].map(function (d) {
      return '<button type="button" class="cb-key k-' + d + '" data-d="' + d + '" aria-label="' + d + '">' + arrow(d) + "</button>";
    }).join("") + "</div>";
    root.innerHTML =
      '<div class="cb-bar"><a class="gbtn g-ghost g-small" href="#">' + MAPI + "Map</a>" +
      '<p class="cb-name"><b>Level ' + (i + 1) + '</b> <span class="gm">' + esc(chOf(l).name) + "</span></p>" +
      '<span class="cb-barr"><button type="button" class="gbtn g-ghost g-small" id="cbagain">' + AGAIN + "Start again</button>" + fsBtn() + "</span></div>" +
      (l.tip ? '<p class="cb-tip">' + esc(l.tip) + "</p>" : "") +
      '<div class="cb-play"><div class="cb-board" id="cbboard">' + board() + '</div>' +
      '<div class="cb-code" id="cbcode" style="--cbfs:' + fs + 'rem" aria-label="The code">' + code + "</div></div>" +
      '<p class="cb-say" id="cbsay" aria-live="polite"></p>' + pad;
    $("cbagain").onclick = function () { play(G.i); };
    fsWire();
    root.querySelectorAll(".cb-key").forEach(function (b) { b.onclick = function () { press(b.getAttribute("data-d")); }; });
    fitCode();
    place(true); paint();
  }
  // make the code as big as it can be without being cut off
  function fitCode() {
    var c = $("cbcode"); if (!c) return;
    c.style.fontSize = "";
    var px = parseFloat(getComputedStyle(c).fontSize), n = 0;
    while (c.scrollWidth > c.clientWidth + 1 && px > 13 && n++ < 40) { px -= 1; c.style.fontSize = px + "px"; }
  }
  window.addEventListener("resize", function () { if (G) fitCode(); });
  // picture levels: the picture sits in the middle of the board; visited dots show its colours, all of it at the end
  function picAt(x, y) {
    var P = G.l.pic && DATA.pictures && DATA.pictures[G.l.pic];
    if (!P) return null;
    var ox = Math.floor((G.r.cols - P.rows[0].length) / 2), oy = Math.floor((G.r.rows - P.rows.length) / 2);
    var row = P.rows[y - oy], ch = row && row[x - ox];
    return ch && ch !== "." ? DATA.palette[ch] : "";
  }
  function board() {
    var r = G.r, P = 100, on = {}, h = "";
    r.path.forEach(function (p) { on[p[0] + "," + p[1]] = 1; });
    for (var y = 0; y < r.rows; y++) for (var x = 0; x < r.cols; x++) {
      var k = x + "," + y;
      if (G.l.path && !on[k]) continue;
      var c = r.colours[k], pc = picAt(x, y);
      h += '<circle class="cb-dot' + (c ? " c-" + c : "") + '" data-k="' + k + '"' + (pc !== null ? ' data-pc="' + pc + '"' : "") + ' cx="' + (x * P + 50) + '" cy="' + (y * P + 50) + '" r="40"/>';
    }
    // the path line: a hint in a different colour. On a decoy level it takes one wrong turn.
    var f = CB.pathLine(r, G.l.decoy), d = "";
    for (var i = 1; i < f.pts.length; i++) {
      var a = f.pts[i - 1], b = f.pts[i], ax = a[0] * P + 50, ay = a[1] * P + 50, bx = b[0] * P + 50, by = b[1] * P + 50;
      if (!f.wraps[i - 1]) { d += "M" + ax + " " + ay + "L" + bx + " " + by; continue; }
      var dx = a[1] === b[1] ? (b[0] < a[0] ? 1 : -1) : 0, dy = dx ? 0 : (b[1] < a[1] ? 1 : -1);
      d += "M" + ax + " " + ay + "l" + dx * 60 + " " + dy * 60 + "M" + (bx - dx * 60) + " " + (by - dy * 60) + "L" + bx + " " + by;
    }
    // from level 11, extra pieces branch off so the line is hard to follow (more as the levels go on)
    if (!G.l.path) CB.noise(r, CB.noiseFor(G.i + 1), G.i * 7919 + 13).forEach(function (e) {
      d += "M" + (e[0][0] * P + 50) + " " + (e[0][1] * P + 50) + "L" + (e[1][0] * P + 50) + " " + (e[1][1] * P + 50);
    });
    return '<svg id="cbsvg" viewBox="0 0 ' + r.cols * P + " " + r.rows * P + '" style="width:' + Math.min(r.cols * 120, 640) + 'px" role="img" aria-label="Board of dots">' +
      '<path class="cb-path" d="' + d + '"/>' + h +
      '<g id="cbbot"><circle class="cb-bot" r="16"/></g></svg>';
  }
  function at(p, dx, dy) { return "translate(" + (p[0] * 100 + 50 + (dx || 0)) + "px," + (p[1] * 100 + 50 + (dy || 0)) + "px)"; }
  function place(instant) {
    var g = $("cbbot"), p = G.r.path[G.step];
    if (instant) { g.style.transition = "none"; g.style.transform = at(p); void g.getBoundingClientRect(); g.style.transition = ""; }
    else g.style.transform = at(p);
  }
  // off one side, back in on the other: slide out past the edge, jump, slide in
  function wrapTo() {
    var g = $("cbbot"), a = G.r.path[G.step - 1], b = G.r.path[G.step], v = CB.MOVES[G.r.moves[G.step - 1]], n = G.step;
    g.style.transform = at(a, v[0] * 70, v[1] * 70);
    setTimeout(function () {
      if (!G || G.step !== n) return;
      g.style.transition = "none"; g.style.transform = at(b, -v[0] * 70, -v[1] * 70); void g.getBoundingClientRect();
      g.style.transition = ""; g.style.transform = at(b);
    }, 190);
  }
  // the line to do is only lit on levels 1-2, or after the pupil asks for help (which gives 0 stars)
  function paint() {
    var r = G.r, lit = G.done ? -1 : (G.helped || G.l.guide) ? r.lines[G.step] : -1, used = {}, pic = !!G.l.pic;
    for (var s = 0; s <= G.step; s++) used[r.path[s].join(",")] = 1;
    if (!G.done) delete used[r.path[G.step].join(",")];
    $("cbsvg").querySelectorAll(".cb-dot").forEach(function (d) {
      var u = !!used[d.getAttribute("data-k")], pc = d.getAttribute("data-pc");
      if (pic) {
        var show = G.done || u, onPic = pc !== null;
        d.classList.toggle("pv", show);
        d.style.fill = show ? (onPic && pc ? pc : "var(--cb-picbg)") : "";
        if (G.done) d.style.transitionDelay = (Math.random() * 0.6).toFixed(2) + "s";
      } else d.classList.toggle("used", u);
    });
    $("cbsvg").classList.toggle("win", G.done && !pic);
    $("cbsvg").classList.toggle("picwin", G.done && pic);
    root.querySelectorAll(".cb-ln").forEach(function (e) { e.classList.toggle("on", +e.getAttribute("data-l") === lit); });
    if (!G.done && !G.busy) {
      var say = $("cbsay");
      if (G.bad >= 3 && !G.helped) {
        say.innerHTML = '<button type="button" class="gbtn g-ghost g-small" id="cbhelp">Stuck? Light up the lines (0 stars)</button>';
        $("cbhelp").onclick = function () { G.helped = true; paint(); };
      } else say.textContent = G.helped ? "Follow the lit line. This level will give 0 stars." : G.step ? "" : G.l.guide ? "Press the arrow on the lit line." : "Read the code. Press the arrow it says.";
    }
  }
  function flash(d, cls) {
    var k = root.querySelector(".k-" + d); if (!k) return;
    k.classList.remove("good", "bad"); void k.offsetWidth; k.classList.add(cls);
    setTimeout(function () { k.classList.remove(cls); }, 350);
  }
  function press(d) {
    if (!G || G.busy) return;
    if (G.done) { if (G.i + 1 < LV.length) location.hash = LV[G.i + 1].id; else location.hash = ""; return; }
    if (d === G.r.moves[G.step]) {
      G.step++; flash(d, "good");
      if (G.r.wraps[G.step - 1]) wrapTo(); else place();
      paint();
      if (G.step === G.r.moves.length) finish();
    } else {
      // a mistake: shake, shrink away, then pop back in at the start (Zack)
      G.bad++; G.busy = true; flash(d, "bad");
      var b = root.querySelector(".cb-bot"), n = G.i;
      b.classList.remove("shake", "pop", "poof"); void b.getBoundingClientRect(); b.classList.add("shake");
      $("cbsay").textContent = "Not that one! Back to the start.";
      paint();
      setTimeout(function () { if (G && G.i === n) { b.classList.remove("shake"); b.classList.add("poof"); } }, 380);
      setTimeout(function () {
        if (!G || G.i !== n) return;
        G.step = 0; G.busy = false; place(true);
        b.classList.remove("poof"); void b.getBoundingClientRect(); b.classList.add("pop");
        paint();
      }, 680);
    }
  }
  function finish() {
    G.done = true;
    var s = G.helped ? 0 : G.bad === 0 ? 3 : G.bad <= 2 ? 2 : 1, id = G.l.id, old = S.done[id] || 0;
    if (!did(id) || s > old) {
      S.done[id] = Math.max(s, old); save();
      if (s > old && account() && window.MBZA && window.MBZA.call) window.MBZA.call("POST", "/xp", { kind: "code", ref: id, stars: s }).catch(function () {});
    }
    paint();
    var last = G.i + 1 >= LV.length, P0 = !!G.l.pic;
    var card = document.createElement("div");
    card.className = "cb-done" + (P0 ? " below" : "");   // picture levels: card under the board so the picture shows
    var P = G.l.pic && DATA.pictures && DATA.pictures[G.l.pic];
    card.innerHTML = "<p class=\"cb-yay\">" + (last ? "You finished Dotpath!" : P ? "You made " + esc(P.name) + "!" : "Level done!") + "</p>" + stars(s, "big") +
      "<p>" + (G.helped ? "You used help, so no stars this time. Play again to earn them." : G.bad === 0 ? "No mistakes. Brilliant!" : G.bad + " mistake" + (G.bad === 1 ? "" : "s") + ". No mistakes gets 3 stars.") + "</p>" +
      '<p class="gm">Press any arrow for ' + (last ? "the levels" : "the next level") + ".</p>" +
      '<div class="cb-donebtns"><button type="button" class="gbtn" id="cbnext">' + (last ? "Map" : "Next level") + '</button><button type="button" class="gbtn g-ghost" id="cbre">Play again</button></div>';
    $("cbboard").appendChild(card);
    $("cbsay").textContent = "Level done. " + s + " stars.";
    $("cbnext").onclick = function () { press("right"); };
    $("cbre").onclick = function () { play(G.i); };
    if (window.MBZFX) setTimeout(function () { var st = card.querySelector(".cb-stars"); if (st && MBZFX.burst) MBZFX.burst(st, { n: 14, reach: 80, up: true }); if (s === 3 && MBZFX.confetti) MBZFX.confetti(40); }, 300);
  }


  // ---- the map: Code Bot's front page (Zack 2026-12-08). Every level as one winding trail of dots ------
  var CHCOL = ["#2bb7aa", "#3f8fe0", "#ef7d22", "#e0457b", "#8a4fd8", "#c99a12", "#1f9e6e", "#d0567d", "#3b6fd1", "#b86a1e", "#7a3fb0"];
  function progressMap() {
    G = null;
    var per = root.clientWidth < 620 ? 5 : 10, PX = 72, PY = 86, done = 0, got = 0, next = -1, pts = [];
    LV.forEach(function (l, i) {
      if (did(l.id)) { done++; got += S.done[l.id]; } else if (next < 0) next = i;
      var row = Math.floor(i / per), col = i % per;
      if (row % 2) col = per - 1 - col;
      pts.push([col * PX + 40, row * PY + 58]);
    });
    var rows = Math.ceil(LV.length / per), W = (per - 1) * PX + 80, H = (rows - 1) * PY + 102;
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
      var p = pts[i], s = S.done[l.id] || 0, dn = did(l.id), ok = open(i), ci = CH.indexOf(chOf(l)), first = i === 0 || LV[i - 1].ch !== l.ch;
      var dot = '<circle class="cbm-dot' + (dn ? " done" : ok ? " open" : "") + (s === 3 ? " three" : "") + (l.pic ? " pic" : "") + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (first ? 22 : 17) + '"' +
        (dn || first ? ' style="--c:' + CHCOL[ci % CHCOL.length] + '"' : "") + "/>" +
        '<text class="cbm-n' + (dn ? " done" : "") + '" x="' + p[0] + '" y="' + (p[1] + 5) + '">' + (i + 1) + "</text>";
      if (first) {   // chapter name above its first dot; kept inside the map at the edges
        var anc = p[0] < W * 0.25 ? "start" : p[0] > W * 0.75 ? "end" : "middle", tx = anc === "start" ? p[0] - 22 : anc === "end" ? p[0] + 22 : p[0];
        dot += '<text class="cbm-ch" x="' + tx + '" y="' + (p[1] - 31) + '" style="fill:' + CHCOL[ci % CHCOL.length] + ';text-anchor:' + anc + '">' + esc(chOf(l).name) + "</text>";
      }
      if (i === next) dot += '<circle class="cbm-you" cx="' + p[0] + '" cy="' + p[1] + '" r="29"/>';
      if (s) for (var k = 0; k < s; k++) dot += '<circle class="cbm-star" cx="' + (p[0] - 9 + k * 9) + '" cy="' + (p[1] + 27) + '" r="3.2"/>';
      svg += ok ? '<a href="#' + l.id + '" aria-label="Level ' + (i + 1) + (s ? ", " + s + " stars" : "") + '">' + dot + "</a>" : '<g aria-hidden="true">' + dot + "</g>";
    });
    var side = CH.map(function (c, ci) {
      var ls = LV.filter(function (l) { return l.ch === c.id; }), n = ls.filter(function (l) { return did(l.id); }).length,
        st = ls.reduce(function (t, l) { return t + (S.done[l.id] || 0); }, 0);
      return '<li style="--c:' + CHCOL[ci % CHCOL.length] + '"><div class="cbm-chtop"><span class="cbm-chdot"></span><b>' + esc(c.name) + '</b><span class="gm">' + n + " of " + ls.length + "</span></div>" +
        '<div class="cbm-bar"><span style="width:' + Math.round(100 * n / ls.length) + '%"></span></div><p class="gm">' + st + " of " + ls.length * 3 + " stars" + (n === ls.length ? " · finished" : "") + "</p></li>";
    }).join("");
    root.innerHTML =
      '<div class="cbm-head"><div><h1>Dotpath</h1><p class="gm">You are the computer. Read the code, then press the arrow keys to do what it says.</p></div>' +
      '<span class="cb-barr">' + fsBtn() + (next >= 0 ? '<a class="gbtn cb-go" href="#' + LV[next].id + '">' + (done ? "Carry on: level " + (next + 1) : "Start level 1") + "</a>" : '<p class="cb-alldone">All ' + LV.length + " levels done! Go for 3 stars on each.</p>") + "</span></div>" +
      '<div class="cbm"><div class="cbm-map"><svg viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="Map of all ' + LV.length + ' levels">' + svg + "</svg></div>" +
      '<div class="cbm-side"><div class="cbm-big"><div><b>' + done + '</b><span class="gm">levels done</span></div><div><b>' + got + '</b><span class="gm">stars</span></div></div>' +
      '<ol class="cbm-chs">' + side + "</ol>" +
      '<p class="gm cbm-key"><span class="cbm-k you"></span>You are here <span class="cbm-k done"></span>Done <span class="cbm-k star"></span>Star</p>' +
      (teacher() ? '<p class="gm cb-foot"><b>Teacher:</b> every level is open for you.</p>' : "") + '<p class="gm cb-foot">Tap a dot to play it. Progress is saved on this computer' + (account() ? " and on your account." : window.MBZ_SIGNIN === false ? "." : ". Sign in to earn Brittcoins for your stars.") + "</p></div></div>";
    fsWire();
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
    var i = idx(location.hash.slice(1));
    if (i >= 0 && open(i)) { play(i); if (!document.fullscreenElement) window.scrollTo(0, Math.max(0, root.getBoundingClientRect().top + window.scrollY - 80)); }
    else progressMap();
  }
  window.addEventListener("hashchange", route);
  route();
})();
