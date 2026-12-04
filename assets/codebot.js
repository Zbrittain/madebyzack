/* Code Bot: solo coding puzzles. Pupils guide a data packet across a circuit board to the CPU.
   They can tap the arrow pad (it writes the code for them) or type the code in Python or OCR Exam Reference
   Language. The three views (Arrows, Python, OCR) always show the same program.
   The engine (assets/codebot-engine.js) reads, runs and converts the code; this file draws the screens.
   Levels: content/games/codebot-levels.json (window.MBZ_CODEBOT). Progress: localStorage "mbz-codebot";
   signed-in pupils also earn Brittcoins for stars. */
(function () {
  "use strict";
  var CB = window.CodeBot, DATA = window.MBZ_CODEBOT || { tiers: [], levels: [] };
  var root = document.getElementById("cb");
  if (!CB || !root) return;
  var LEVELS = DATA.levels, TIERS = DATA.tiers;
  var KEY = "mbz-codebot";
  var VIEWS = { arrows: "Arrows", py: "Python", ocr: "OCR" };

  // ---- saved progress ------------------------------------------------------------------------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; } }
  var S = load();
  S.done = S.done || {}; S.code = S.code || {}; S.speed = S.speed || "normal";
  if (!VIEWS[S.view]) S.view = "arrows";
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function account() { try { return JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) { return null; } }
  (function () {   // stars saved on the pupil's account count here too
    var u = account(), c = u && u.progress && u.progress.code;
    if (!c) return;
    Object.keys(c).forEach(function (id) { if (!S.done[id] || S.done[id].s < c[id]) S.done[id] = { s: c[id], n: (S.done[id] || {}).n }; });
  })();
  function lang() { return S.view === "ocr" ? "ocr" : "py"; }   // the arrows view runs as Python underneath

  // ---- helpers ---------------------------------------------------------------------------------
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function $(id) { return document.getElementById(id); }
  function pick(v) { return v && typeof v === "object" ? (v[lang()] || v.py) : v; }
  function tierOf(lv) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === lv.tier) return TIERS[i]; return TIERS[0]; }
  function numInTier(lv) { var n = 0; for (var i = 0; i < LEVELS.length; i++) { if (LEVELS[i].tier === lv.tier) n++; if (LEVELS[i] === lv) return n; } return n; }
  function codeHTML(src, lg) { return '<pre class="cb-code">' + src.split("\n").map(function (l) { return CB.colourLine(l, lg || lang()); }).join("\n") + "</pre>"; }
  function md(s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>"); }
  function ico(d, fill) { return '<svg class="ico' + (fill ? " fill" : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
  var ARROW = '<path d="M12 19V5M6 11l6-6 6 6"/>';
  var ROT = { up: 0, right: 90, down: 180, left: 270 };
  function arrowSVG(dir, cls) { return '<svg class="cb-arr ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + ROT[dir] + 'deg)">' + ARROW + "</svg>"; }
  var I = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
    play: ico('<path d="M7 5l12 7-12 7z"/>', true), pause: ico('<path d="M8 5v14M16 5v14"/>'),
    step: ico('<path d="M6 5l9 7-9 7z"/><path d="M18 5v14"/>'), reset: ico('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>'),
    back: ico('<path d="M15 6l-6 6 6 6"/>'), next: ico('<path d="M9 6l6 6-6 6"/>'),
    bulb: ico('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    loop: ico('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'),
    fork: ico('<path d="M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 0 6-6V3"/><path d="M12 15v6"/>'),
    undo: ico('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    bin: ico('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    x: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
    plus: ico('<path d="M12 5v14M5 12h14"/>'), minus: ico('<path d="M5 12h14"/>')
  };
  // The packet the pupil steers (our own drawing)
  function packetSVG(cls) {
    return '<svg class="' + (cls || "") + '" viewBox="0 0 40 40" aria-hidden="true">' +
      '<rect x="5" y="7" width="30" height="26" rx="7" fill="#3ee6a8" stroke="#0c2119" stroke-width="2.5"/>' +
      '<path d="M5 15h30" stroke="#0c2119" stroke-width="2.5"/><rect x="9" y="10" width="7" height="2.4" rx="1.2" fill="#0c2119"/>' +
      '<g class="cb-eyes"><circle cx="15" cy="23" r="2.6" fill="#0c2119"/><circle cx="25" cy="23" r="2.6" fill="#0c2119"/></g>' +
      '<path d="M16.5 28.5q3.5 2.2 7 0" fill="none" stroke="#0c2119" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function cpuSVG() {
    return '<svg class="cb-cpu" viewBox="0 0 40 40" aria-hidden="true"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round">' +
      '<path d="M14 4v5M20 4v5M26 4v5M14 31v5M20 31v5M26 31v5M4 14h5M4 20h5M4 26h5M31 14h5M31 20h5M31 26h5"/></g>' +
      '<rect x="9" y="9" width="22" height="22" rx="4" fill="none" stroke="currentColor" stroke-width="2.6"/>' +
      '<text x="20" y="24.5" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" font-family="inherit">CPU</text></svg>';
  }
  function bitSVG(k) {
    return '<svg class="cb-chip" data-k="' + k + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="#ffcf5c" stroke="#6b4a00" stroke-width="2"/>' +
      '<text x="12" y="16.2" text-anchor="middle" font-size="11" font-weight="700" fill="#6b4a00" font-family="inherit">1</text></svg>';
  }
  var SHAPE = {
    r: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l7 13H5z"/></svg>',
    g: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/></svg>',
    b: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>'
  };
  var CNAME = { r: "red", g: "green", b: "blue" };
  function starsHTML(n, cls) {
    var s = "";
    for (var i = 1; i <= 3; i++) s += '<span class="cb-star' + (i <= n ? " on" : "") + '">' + I.star + "</span>";
    return '<span class="cb-stars ' + (cls || "") + '" role="img" aria-label="' + n + " star" + (n === 1 ? "" : "s") + ' out of 3">' + s + "</span>";
  }

  // ---- level map -------------------------------------------------------------------------------
  function nextUp() { for (var i = 0; i < LEVELS.length; i++) if (!S.done[LEVELS[i].id]) return LEVELS[i]; return null; }
  function showMap() {
    stopRun(); lv = null;
    var total = 0, got = 0, done = 0;
    LEVELS.forEach(function (l) { total += 3; if (S.done[l.id]) { done++; got += S.done[l.id].s; } });
    var nu = nextUp();
    var tiers = TIERS.map(function (t) {
      var ls = LEVELS.filter(function (l) { return l.tier === t.id; });
      if (!ls.length) return "";
      return '<section class="cb-tier gcard" data-tier="' + t.id + '"><h2>' + esc(t.name) + ' <span class="gm">' + esc(t.say) + "</span></h2>" +
        '<ul class="cb-lvls">' + ls.map(function (l) {
          var d = S.done[l.id];
          return '<li><a class="cb-lvl' + (d ? " done" : "") + (l === nu ? " next" : "") + '" href="#' + l.id + '" title="' + esc(l.name) + '">' +
            '<span class="cb-ln">' + numInTier(l) + "</span>" + (d ? starsHTML(d.s, "sm") : '<span class="cb-nostar">' + (l === nu ? "Next" : "") + "</span>") + "</a></li>";
        }).join("") + "</ul></section>";
    }).join("");
    root.innerHTML = '<div class="cb-hero">' + packetSVG("cb-heropk") + '<div><h1>Code Bot</h1><p class="gm">Steer the data packet across the circuit board to the CPU. Tap the arrows, or type real Python or OCR code.</p>' +
      '<p class="cb-prog"><b>' + done + "</b> of " + LEVELS.length + " levels · <b>" + got + "</b> of " + total + " stars</p>" +
      (nu ? '<a class="gbtn" href="#' + nu.id + '">' + I.play + (done ? "Carry on" : "Start") + "</a>" : '<p>You have finished every level. Can you get 3 stars on all of them?</p>') +
      "</div></div>" + tiers +
      '<p class="gm cb-foot">Progress is saved on this computer' + (account() ? " and on your account." : window.MBZ_SIGNIN === false ? "." : ". Sign in to earn Brittcoins for your stars.") + "</p>";
    document.title = "Code Bot · MadeByZack";
  }

  // ---- one level -------------------------------------------------------------------------------
  var lv = null, bi = 0, world = null, run = null, ed = null, tile = 40, prog = [], target = [], typed = null;

  function loadCode() {   // the saved program, as Python
    var c = S.code[lv.id];
    if (typeof c === "string") return c;
    if (c && c.src != null) return c.lang === "py" ? c.src : (CB.translate(c.src, c.lang, "py") || "");
    var st = lv.start && (lv.start.py != null ? lv.start.py : lv.start);
    return typeof st === "string" ? st : "";
  }
  function saveCode(src, lg) { S.code[lv.id] = { lang: lg, src: src }; save(); }
  function setProg(pysrc) {   // read Python into the program tree (with fresh line numbers)
    var c = CB.compile(pysrc, "py");
    prog = c.error ? null : (c.prog || []);
    if (!pysrc.trim()) prog = [];
    return c;
  }
  function pySource() { return CB.printProg(prog, "py"); }

  function showLevel(id) {
    stopRun();
    lv = LEVELS.filter(function (l) { return l.id === id; })[0];
    if (!lv) { location.hash = ""; return; }
    bi = 0; target = []; typed = null;
    var t = tierOf(lv), idx = LEVELS.indexOf(lv), prev = LEVELS[idx - 1], next = LEVELS[idx + 1];
    setProg(loadCode());
    if (prog === null) { typed = { lang: "py", src: loadCode() }; prog = []; if (S.view === "arrows") S.view = "py"; }
    var boards = lv.boards.length > 1 ? '<div class="cb-boards" role="group" aria-label="Boards">' + lv.boards.map(function (b, i) {
      return '<button type="button" class="g-chip" data-b="' + i + '" aria-pressed="' + (i === 0) + '">Board ' + (i + 1) + "</button>";
    }).join("") + "</div>" : "";
    root.innerHTML =
      '<div class="cb-bar"><a class="gbtn g-ghost cb-sm" href="#">' + I.back + "Levels</a>" +
        '<p class="cb-title" data-tier="' + t.id + '"><span class="cb-tname">' + esc(t.name) + " " + numInTier(lv) + "</span> " + esc(lv.name) + "</p>" +
        '<div class="cb-views" role="tablist" aria-label="How to write your code">' + Object.keys(VIEWS).map(function (k) {
          return '<button type="button" role="tab" data-view="' + k + '" aria-selected="' + (S.view === k) + '">' + VIEWS[k] + "</button>";
        }).join("") + "</div></div>" +
      '<div class="cb-play" data-tier="' + t.id + '">' +
        '<div class="cb-left">' +
          '<div class="cb-goal gcard"><b>Goal</b> ' + esc(lv.goal) + "</div>" + boards +
          '<div class="cb-boardwrap" id="cbwrap"><div class="cb-board" id="cbboard"></div></div>' +
          '<div class="cb-msg" id="cbmsg" role="status" aria-live="polite"></div>' +
          '<div class="cb-done gcard" id="cbdone" hidden></div>' +
        "</div>" +
        '<div class="cb-right">' +
          '<div id="cblearn"></div>' +
          '<div class="cb-codebox" id="cbcode"></div>' +
          '<div id="cbpad"></div>' +
          '<div class="cb-run">' +
            '<button type="button" class="gbtn" id="cbgo">' + I.play + "Run</button>" +
            '<button type="button" class="gbtn g-ghost" id="cbstep">' + I.step + "Step</button>" +
            '<button type="button" class="gbtn g-ghost" id="cbreset">' + I.reset + "Reset</button>" +
            '<label class="cb-speed gm">Speed <select id="cbspeed"><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>' +
          "</div>" +
          '<p class="cb-count gm" id="cbcount"></p>' +
          '<div class="cb-out" id="cbout" hidden><b>Printed</b><pre id="cboutp"></pre></div>' +
          '<div class="cb-hints" id="cbhints"></div>' +
          '<div class="cb-nav">' + (prev ? '<a class="gbtn g-ghost cb-sm" href="#' + prev.id + '">' + I.back + "Previous</a>" : "<span></span>") +
            (next ? '<a class="gbtn g-ghost cb-sm" href="#' + next.id + '">Next level' + I.next + "</a>" : "") + "</div>" +
        "</div>" +
      "</div>";
    document.title = lv.name + " · Code Bot · MadeByZack";
    root.querySelectorAll("[data-view]").forEach(function (b) { b.onclick = function () { switchView(b.dataset.view); }; });
    root.querySelectorAll("[data-b]").forEach(function (b) { b.onclick = function () { if (run) return; bi = +b.dataset.b; resetWorld(); }; });
    $("cbgo").onclick = function () { go(false); };
    $("cbstep").onclick = function () { go(true); };
    $("cbreset").onclick = function () { stopRun(); resetWorld(); msg(""); };
    var sp = $("cbspeed"); sp.value = S.speed; sp.onchange = function () { S.speed = sp.value; save(); };
    drawView();
    hints(0);
    resetWorld();
    window.scrollTo(0, 0);
  }

  // ---- views: arrows, Python, OCR ---------------------------------------------------------------
  function switchView(v) {
    if (v === S.view) return;
    if (S.view !== "arrows") {   // leaving a typed view: the code must make sense first
      var src = ed.value, from = lang();
      var py = from === "py" ? src : CB.translate(src, from, "py");
      var c = py === null ? CB.compile(src, from) : CB.compile(py, "py");
      if (src.trim() && (py === null || c.error)) {
        var e = py === null ? c.error : c.error;
        mark(e.line, true);
        msg("<b>Line " + e.line + ":</b> " + esc(e.msg) + ' <span class="cb-try">Fix this first, then you can switch view.</span>', "bad");
        return;
      }
      setProg(py || ""); typed = null;
    }
    stopRun(); resetWorld(); msg("");
    S.view = v; save();
    root.querySelectorAll("[data-view]").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.view === v)); });
    drawView(); hints(shownHints);
  }
  function drawView() {
    var learn = lv.learn || {}, lg = lang();
    var say = learn[lg + "_say"] || learn.say || "";
    $("cblearn").innerHTML = say ? '<details class="cb-learn gcard" open><summary>' + I.bulb + 'New idea</summary><p>' + md(say) + "</p>" +
      (learn[lg] && S.view !== "arrows" ? codeHTML(learn[lg]) : "") + "</details>" : "";
    if (S.view === "arrows") { drawBlocks(); drawPad(); }
    else { drawEditor(); drawPad(); }
    countLines();
  }

  // Arrows view: the program as blocks. Tapping the pad adds blocks where the green "add here" marker is.
  var DIRS = ["up", "down", "left", "right"];
  function dirOf(s) {   // a move block's direction, or null
    if (s.k !== "cmd" || s.e.k !== "call") return null;
    if (DIRS.indexOf(s.e.name) >= 0 && !s.e.args.length) return s.e.name;
    if (s.e.name === "move" && s.e.args[0] && s.e.args[0].k === "val" && DIRS.indexOf(String(s.e.args[0].v)) >= 0) return s.e.args[0].v;
    return null;
  }
  function getList(path) {
    var list = prog;
    for (var i = 0; i < path.length; i += 2) {
      var s = list[path[i]], w = path[i + 1];
      list = w === "els" ? s.els.body : w === "body" ? s.body : s.branches[w].body;
    }
    return list;
  }
  function samePath(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  // Conditions the blocks can show as a picker. Anything else shows as code.
  var CONDS = [];
  DIRS.forEach(function (d) { CONDS.push(["can|" + d + "|0", "the way " + d + " is open"], ["can|" + d + "|1", "the way " + d + " is blocked"]); });
  CONDS.push(["goal|1", "not at the CPU yet"], ["goal|0", "at the CPU"]);
  ["green", "blue", "red"].forEach(function (c) { CONDS.push(["col|" + c, "on a " + c + " square"]); });
  function condKey(c) {
    var neg = c.k === "not", e = neg ? c.a : c;
    if (e.k === "call" && e.name === "can_move" && e.args[0] && e.args[0].k === "val" && DIRS.indexOf(e.args[0].v) >= 0) return "can|" + e.args[0].v + "|" + (neg ? 1 : 0);
    if (e.k === "call" && e.name === "at_goal") return "goal|" + (neg ? 1 : 0);
    if (!neg && e.k === "bin" && e.op === "==" && e.a.k === "call" && /^colou?r$/.test(e.a.name) && e.b.k === "val") return "col|" + e.b.v;
    return null;
  }
  function condFrom(key) {
    var p = key.split("|");
    if (p[0] === "can") { var c = { k: "call", name: "can_move", args: [{ k: "val", v: p[1] }] }; return p[2] === "1" ? { k: "not", a: c } : c; }
    if (p[0] === "goal") { var g = { k: "call", name: "at_goal", args: [] }; return p[1] === "1" ? { k: "not", a: g } : g; }
    return { k: "bin", op: "==", a: { k: "call", name: "colour", args: [] }, b: { k: "val", v: p[1] } };
  }
  function condHTML(c, path) {
    var key = condKey(c), cm = lv.cmds || [];
    if (!key) return "<code>" + esc(CB.printProg([{ k: "cmd", e: c }], "py")) + "</code>";
    var opts = CONDS.filter(function (o) {
      var kind = o[0].split("|")[0];
      return o[0] === key || (kind === "can" ? cm.indexOf("can_move") >= 0 || cm.indexOf("if") >= 0 || cm.indexOf("while") >= 0 : kind === "goal" ? cm.indexOf("at_goal") >= 0 : cm.indexOf("colour") >= 0);
    });
    return '<select class="cb-csel" data-cond="' + esc(JSON.stringify(path)) + '" aria-label="Condition">' +
      opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === key ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>";
  }
  function slot(path) {
    var on = samePath(path, target);
    return '<button type="button" class="cb-slot' + (on ? " on" : "") + '" data-slot="' + esc(JSON.stringify(path)) + '" aria-pressed="' + on + '">' +
      (on ? "New blocks go here" : "Add here") + "</button>";
  }
  function blocks(list, path) {
    var h = "";
    list.forEach(function (s, i) {
      if (s.k === "pass") return;
      var me = path.concat([i]), del = '<button type="button" class="cb-del" data-del="' + esc(JSON.stringify(me)) + '" aria-label="Delete this block">' + I.x + "</button>";
      var d = dirOf(s);
      if (d) { h += '<li class="cb-blk mv" data-line="' + s.line + '">' + arrowSVG(d) + "<span>" + d + "</span>" + del + "</li>"; return; }
      if (s.k === "for") {
        var simple = s.from.k === "val" && s.to.k === "val" && !s.step;
        var times = simple ? s.to.v - s.from.v + (s.incl ? 1 : 0) : null;
        h += '<li class="cb-blk loop" data-line="' + s.line + '"><div class="cb-bh">' + I.loop + "<span>Repeat</span>" +
          (simple ? '<button type="button" class="cb-n" data-times="' + esc(JSON.stringify(me)) + '" data-d="-1" aria-label="Fewer times">' + I.minus + "</button><b>" + times + '</b><button type="button" class="cb-n" data-times="' + esc(JSON.stringify(me)) + '" data-d="1" aria-label="More times">' + I.plus + "</button><span>times</span>"
                  : "<code>" + esc(CB.printProg([s], "py").split("\n")[0]) + "</code>") + del + "</div>" +
          '<ul class="cb-body">' + blocks(s.body, me.concat(["body"])) + slot(me.concat(["body"])) + "</ul></li>";
        return;
      }
      if (s.k === "while") {
        h += '<li class="cb-blk loop wh" data-line="' + s.line + '"><div class="cb-bh">' + I.loop + "<span>Repeat while</span>" + condHTML(s.cond, me.concat(["cond"])) + del + "</div>" +
          '<ul class="cb-body">' + blocks(s.body, me.concat(["body"])) + slot(me.concat(["body"])) + "</ul></li>";
        return;
      }
      if (s.k === "if") {
        h += '<li class="cb-blk iff">';
        s.branches.forEach(function (b, j) {
          h += '<div class="cb-bh" data-line="' + b.line + '">' + I.fork + "<span>" + (j ? "Else if" : "If") + "</span>" + condHTML(b.cond, me.concat(["cond", j])) + (j ? "" : del) + "</div>" +
            '<ul class="cb-body">' + blocks(b.body, me.concat([j])) + slot(me.concat([j])) + "</ul>";
        });
        if (s.els) h += '<div class="cb-bh" data-line="' + s.els.line + '"><span>Else</span></div><ul class="cb-body">' + blocks(s.els.body, me.concat(["els"])) + slot(me.concat(["els"])) + "</ul>";
        h += "</li>";
        return;
      }
      h += '<li class="cb-blk txt" data-line="' + s.line + '"><code>' + esc(CB.printProg([s], "py")) + "</code>" + del + "</li>";
    });
    return h;
  }
  function drawBlocks() {
    var list;
    try { list = getList(target); } catch (e) { target = []; }
    $("cbcode").innerHTML = '<div class="cb-blocks" id="cbblocks"><ol class="cb-body cb-root">' + blocks(prog, []) + slot([]) + "</ol>" +
      (prog.length ? "" : '<p class="gm cb-empty">Tap the arrows below to add steps. You can also use the arrow keys on your keyboard.</p>') + "</div>";
    var box = $("cbcode");
    box.querySelectorAll("[data-slot]").forEach(function (b) { b.onclick = function () { target = JSON.parse(b.dataset.slot); drawBlocks(); }; });
    box.querySelectorAll("[data-del]").forEach(function (b) {
      b.onclick = function () {
        var p = JSON.parse(b.dataset.del), list = getList(p.slice(0, -1));
        list.splice(p[p.length - 1], 1);
        if (JSON.stringify(target).indexOf(JSON.stringify(p).slice(0, -1)) === 0) target = p.slice(0, -1).length ? p.slice(0, -1) : [];
        if (!validTarget()) target = [];
        changed();
      };
    });
    box.querySelectorAll("[data-times]").forEach(function (b) {
      b.onclick = function () {
        var p = JSON.parse(b.dataset.times), s = getList(p.slice(0, -1))[p[p.length - 1]];
        var n = Math.max(1, Math.min(20, s.to.v - s.from.v + (s.incl ? 1 : 0) + (+b.dataset.d)));
        s.from = { k: "val", v: 0 }; s.to = { k: "val", v: n }; s.incl = false;
        changed();
      };
    });
    box.querySelectorAll("[data-cond]").forEach(function (sel) {
      sel.onchange = function () {
        var p = JSON.parse(sel.dataset.cond), ci = p.indexOf("cond"), sp = p.slice(0, ci), s = getList(sp.slice(0, -1))[sp[sp.length - 1]];
        var c = condFrom(sel.value);
        if (s.k === "if") s.branches[p[ci + 1]].cond = c; else s.cond = c;
        changed();
      };
    });
  }
  function validTarget() { try { getList(target); return true; } catch (e) { return false; } }
  function changed() {   // the blocks changed: rewrite the code, save, redraw
    var py = pySource();
    setProg(py);
    if (!validTarget()) target = [];
    saveCode(py, "py");
    if (run) { stopRun(); }
    resetWorld(); msg("");
    drawBlocks(); countLines();
  }
  function depth(path) { return path.filter(function (x) { return x === "body"; }).length; }
  function add(kind) {
    if (S.view !== "arrows") return;
    var list = getList(target), node, into = null;
    if (DIRS.indexOf(kind) >= 0) node = { k: "cmd", e: { k: "call", name: kind, args: [] } };
    else if (kind === "for") { node = { k: "for", v: "ijkmn"[depth(target)] || "x", from: { k: "val", v: 0 }, to: { k: "val", v: 3 }, step: null, incl: false, body: [] }; into = "body"; }
    else if (kind === "while") { node = { k: "while", cond: condFrom((lv.cmds || []).indexOf("at_goal") >= 0 ? "goal|1" : "can|right|0"), body: [] }; into = "body"; }
    else if (kind === "if") { node = { k: "if", branches: [{ cond: { k: "call", name: "can_move", args: [{ k: "val", v: "up" }] }, body: [] }], els: { body: [] } }; into = 0; }
    var real = list.filter(function (s) { return s.k !== "pass"; });
    list.length = 0; real.forEach(function (s) { list.push(s); });
    list.push(node);
    if (into !== null) target = target.concat([list.length - 1, into]);
    changed();
    var last = root.querySelector(".cb-slot.on"); if (last && last.scrollIntoView) last.scrollIntoView({ block: "nearest" });
  }
  function undo() {
    if (S.view !== "arrows") return;
    var list = getList(target);
    if (!list.filter(function (s) { return s.k !== "pass"; }).length && target.length) { target = target.slice(0, -2); list = getList(target); }
    for (var i = list.length - 1; i >= 0; i--) if (list[i].k !== "pass") { list.splice(i, 1); break; }
    changed();
  }

  // The pad under the code: arrows, plus loop and if buttons as the levels bring them in
  function drawPad() {
    var c = lv.cmds || [], arrows = S.view === "arrows";
    if (arrows && c.some(function (k) { return ["def", "var", "print", "read_sign", "move"].indexOf(k) >= 0; })) {
      $("cbpad").innerHTML = '<div class="cb-msg good">This level needs typed code. <button type="button" class="gbtn cb-sm" id="cbtotype">Switch to Python</button></div>';
      $("cbtotype").onclick = function () { switchView("py"); };
      return;
    }
    if (arrows) {
      var dirs = DIRS.filter(function (d) { return c.indexOf(d) >= 0 || c.indexOf("move") >= 0; });
      var pad = '<div class="cb-pad" aria-label="Arrow pad">' + ["up", "left", "down", "right"].map(function (d) {
        var on = dirs.indexOf(d) >= 0;
        return '<button type="button" class="cb-ak k-' + d + '" data-add="' + d + '"' + (on ? "" : " disabled") + ' aria-label="Add ' + d + '">' + arrowSVG(d) + "</button>";
      }).join("") + "</div>";
      var extra = [["for", I.loop, "Repeat"], ["if", I.fork, "If"], ["while", I.loop, "Repeat while"]].filter(function (x) { return c.indexOf(x[0]) >= 0; })
        .map(function (x) { return '<button type="button" class="gbtn g-ghost cb-sm" data-add="' + x[0] + '">' + x[1] + x[2] + "</button>"; }).join("");
      $("cbpad").innerHTML = '<div class="cb-padrow">' + pad + '<div class="cb-padx">' + extra +
        '<button type="button" class="gbtn g-ghost cb-sm" id="cbundo">' + I.undo + "Undo</button>" +
        '<button type="button" class="gbtn g-ghost cb-sm" id="cbclear">' + I.bin + "Clear</button></div></div>";
      $("cbundo").onclick = undo;
      $("cbclear").onclick = function () { prog = []; target = []; changed(); };
    } else {
      $("cbpad").innerHTML = '<div class="cb-cmds" aria-label="Add code">' + c.map(function (k) {
        return '<button type="button" class="g-chip" data-snip="' + k + '"><code>' + esc(snipLabel(k)) + "</code></button>";
      }).join("") + "</div>";
      $("cbpad").querySelectorAll("[data-snip]").forEach(function (b) { b.onclick = function () { insertSnip(b.dataset.snip); }; });
    }
    $("cbpad").querySelectorAll("[data-add]").forEach(function (b) { b.onclick = function () { add(b.dataset.add); }; });
  }
  // Keyboard arrows add moves in the arrows view (not while typing in a box)
  document.addEventListener("keydown", function (ev) {
    if (!lv || S.view !== "arrows" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var t = ev.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    var d = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[ev.key];
    if (d) {
      var b = root.querySelector('.cb-ak[data-add="' + d + '"]');
      if (b && !b.disabled) { ev.preventDefault(); add(d); }
    } else if (ev.key === "Backspace") { ev.preventDefault(); undo(); }
    else if (ev.key === "Enter" && t === document.body) { ev.preventDefault(); go(false); }
  });

  // Typed views: a coloured copy of the code sits under a see-through textarea
  var SNIP = {
    up: ["up()"], down: ["down()"], left: ["left()"], right: ["right()"],
    move: ['move("right")'],
    "for": [{ py: "for i in range(3):\n    |", ocr: "for i = 1 to 3\n    |\nnext i" }, "for loop"],
    "while": [{ py: 'while can_move("right"):\n    |', ocr: 'while can_move("right")\n    |\nendwhile' }, "while loop"],
    "if": [{ py: 'if can_move("up"):\n    |\nelse:\n    ', ocr: 'if can_move("up") then\n    |\nelse\n    \nendif' }, "if / else"],
    can_move: ['can_move("right")', null, true], at_goal: ["at_goal()", null, true], colour: ['colour() == "green"', null, true],
    read_sign: ["read_sign()", null, true], "var": ["n = 0", "variable"], print: ["print(|)"],
    def: [{ py: "def hop():\n    |", ocr: "procedure hop()\n    |\nendprocedure" }, { py: "def (function)", ocr: "procedure" }]
  };
  function snipText(k) { return pick(SNIP[k][0]); }
  function snipLabel(k) { var l = SNIP[k][1]; if (l) return pick(l); return snipText(k).replace("|", ""); }
  function drawEditor() {
    var lg = lang(), src = typed && typed.lang === lg ? typed.src : typed ? (CB.translate(typed.src, typed.lang, lg) || typed.src) : CB.printProg(prog, lg);
    $("cbcode").innerHTML = '<div class="cb-ed" id="cbed"><div class="cb-edin"><div class="cb-lines" id="cblines" aria-hidden="true"></div>' +
      '<textarea id="cbta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Your ' + VIEWS[lg] + ' code. Tab adds spaces. Press Escape then Tab to leave."></textarea></div></div>';
    setupEditor(src);
  }
  function setupEditor(code) {
    var ta = $("cbta");
    ta.value = code;
    var escFlag = false, timer = null;
    ed = ta;
    paint();
    ta.addEventListener("input", function () {
      paint();
      if (run) { stopRun(); resetWorld(); msg("You changed the code, so the run stopped. Press Run to try again."); }
      clearTimeout(timer);
      timer = setTimeout(function () { typed = { lang: lang(), src: ta.value }; saveCode(ta.value, lang()); countLines(); }, 300);
    });
    ta.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { escFlag = true; return; }
      if (ev.key === "Tab" && !escFlag && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
        ev.preventDefault();
        if (ev.shiftKey) outdent(); else insert("    ");
        return;
      }
      escFlag = false;
      if (ev.key === "Enter" && !ev.shiftKey && !ev.ctrlKey) {
        ev.preventDefault();
        var v = ta.value, p = ta.selectionStart, ls = v.lastIndexOf("\n", p - 1) + 1, line = v.slice(ls, p);
        var ind = /^\s*/.exec(line)[0], t = line.trim();
        if (lang() === "py" ? /:\s*(#.*)?$/.test(t) : /^(if|elseif|else|while|for|do|procedure|function)\b/i.test(t) && !/^(endif|endwhile|endprocedure|endfunction)/i.test(t)) ind += "    ";
        insert("\n" + ind);
      }
      if (ev.key === "Backspace" && ta.selectionStart === ta.selectionEnd) {
        var v2 = ta.value, p2 = ta.selectionStart, ls2 = v2.lastIndexOf("\n", p2 - 1) + 1, before = v2.slice(ls2, p2);
        if (before.length >= 4 && /^ +$/.test(before)) {
          ev.preventDefault();
          ta.setRangeText("", p2 - (before.length % 4 || 4), p2, "end");
          ta.dispatchEvent(new Event("input"));
        }
      }
    });
  }
  function insert(text) { var ta = ed; ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
  function outdent() {
    var ta = ed, v = ta.value, p = ta.selectionStart, ls = v.lastIndexOf("\n", p - 1) + 1, m = /^ {1,4}/.exec(v.slice(ls));
    if (m) { ta.setRangeText("", ls, ls + m[0].length, "end"); ta.selectionStart = ta.selectionEnd = Math.max(ls, p - m[0].length); ta.dispatchEvent(new Event("input")); }
  }
  function insertSnip(k) {
    var ta = ed, v = ta.value, s = ta.selectionStart, txt = snipText(k), inline = SNIP[k][2];
    if (document.activeElement !== ta && !ta.dataset.touched) s = v.length;
    if (inline) { ta.focus(); insertAt(txt, s, Math.max(s, ta.selectionEnd)); return; }
    var ls = v.lastIndexOf("\n", s - 1) + 1, le = v.indexOf("\n", s); if (le < 0) le = v.length;
    var line = v.slice(ls, le), ind = /^\s*/.exec(line)[0];
    var body = txt.split("\n").map(function (l, i) { return (i ? ind : "") + l; }).join("\n");
    if (line.trim() === "") insertAt(ind + body, ls, le); else insertAt("\n" + ind + body, le, le);
    ta.focus();
  }
  function insertAt(text, a, b) {
    var ta = ed, caret = text.indexOf("|");
    text = text.replace("|", "");
    ta.setRangeText(text, a, b, "end");
    if (caret >= 0) ta.selectionStart = ta.selectionEnd = a + caret;
    ta.dataset.touched = "1";
    ta.dispatchEvent(new Event("input"));
  }
  document.addEventListener("pointerdown", function (ev) { if (ev.target && ev.target.id === "cbta") ev.target.dataset.touched = "1"; });

  var marked = 0, errLine = 0;
  function paint() {
    var lines = ed.value.split("\n");
    $("cblines").innerHTML = lines.map(function (l, i) {
      var n = i + 1;
      return '<div class="cb-l' + (n === marked ? " on" : "") + (n === errLine ? " err" : "") + '" data-n="' + n + '">' + (CB.colourLine(l, lang()) || " ") + "</div>";
    }).join("") + '<div class="cb-l" data-n="">&nbsp;</div>';
  }
  function currentSource() { return S.view === "arrows" ? pySource() : ed.value; }
  function countLines() {
    var n = S.view === "arrows" ? CB.countLines(pySource(), "py") : CB.countLines(ed.value, lang());
    var what = S.view === "arrows" ? "block" : "line";
    $("cbcount").innerHTML = (n == null ? "" : "Your program: <b>" + n + " " + what + (n === 1 ? "" : "s") + "</b> · ") + starsHTML(3, "sm") + " for " + lv.par + " or fewer" +
      (S.view === "ocr" ? ' <span class="cb-note">(end lines like next and endif don\'t count)</span>' : "");
  }
  function mark(n, err) {
    marked = err ? 0 : n; errLine = err ? n : 0;
    root.querySelectorAll(".cb-l.on, .cb-l.err, .cb-on").forEach(function (d) { d.classList.remove("on", "err", "cb-on"); });
    if (!n) return;
    if (S.view === "arrows") {
      var b = root.querySelector('#cbblocks [data-line="' + n + '"]');
      if (b) { b.classList.add("cb-on"); if (b.scrollIntoView) b.scrollIntoView({ block: "nearest" }); }
      return;
    }
    var d = root.querySelector('.cb-l[data-n="' + n + '"]');
    if (d) {
      d.classList.add(err ? "err" : "on");
      var box = $("cbed"), top = d.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - 40;
    }
  }
  function msg(text, kind) { var m = $("cbmsg"); m.className = "cb-msg" + (kind ? " " + kind : ""); m.innerHTML = text; }
  var shownHints = 0;
  function hints(shown) {
    shownHints = shown;
    var box = $("cbhints"), list = lv.hints || [];
    var h = list.slice(0, shown).map(function (x, i) {
      var t = pick(x);
      return '<div class="cb-hint gcard"><b>Hint ' + (i + 1) + "</b>" + (/\n|\(\)/.test(t) && !/[.?!]$/.test(t) ? codeHTML(t) : "<p>" + md(t) + "</p>") + "</div>";
    }).join("");
    if (shown < list.length) h += '<button type="button" class="gbtn g-ghost cb-sm" id="cbhint">' + I.bulb + (shown ? "Another hint" : "Need a hint?") + "</button>";
    box.innerHTML = h;
    var b = $("cbhint"); if (b) b.onclick = function () { hints(shown + 1); };
  }

  // ---- the board -------------------------------------------------------------------------------
  function resetWorld() {
    world = new CB.World(lv.boards[bi]);
    root.querySelectorAll("[data-b]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.b === bi)); });
    drawBoard();
    mark(0); $("cbout").hidden = true; $("cboutp").textContent = "";
    $("cbdone").hidden = true;
  }
  function drawBoard() {
    var wrap = $("cbwrap"), box = $("cbboard");
    var avail = Math.max(200, wrap.clientWidth - 20);
    tile = Math.max(26, Math.min(64, Math.floor(avail / world.w)));
    box.style.width = tile * world.w + "px"; box.style.height = tile * world.h + "px";
    box.style.setProperty("--t", tile + "px");
    var h = "", x, y;
    // circuit traces join neighbouring open squares
    for (y = 0; y < world.h; y++) for (x = 0; x < world.w; x++) {
      if (!world.open(x, y)) continue;
      if (world.open(x + 1, y)) h += '<div class="cb-tr h" style="left:' + (x * tile + tile / 2) + "px;top:" + (y * tile + tile / 2) + 'px;width:' + tile + 'px"></div>';
      if (world.open(x, y + 1)) h += '<div class="cb-tr v" style="left:' + (x * tile + tile / 2) + "px;top:" + (y * tile + tile / 2) + 'px;height:' + tile + 'px"></div>';
    }
    for (y = 0; y < world.h; y++) for (x = 0; x < world.w; x++) {
      var c = world.at(x, y), cls = "cb-t", inner = "";
      if (c === " ") continue;
      if (c === "#") { cls += " wall"; inner = '<span class="cb-fw"></span>'; }
      else {
        cls += " floor";
        if (CNAME[c]) { cls += " col-" + c; inner = SHAPE[c]; }
        if (/[0-9]/.test(c)) { cls += " sign"; inner = "<b>" + c + "</b>"; }
        if (c === "G") { cls += " goal"; inner = cpuSVG(); }
        if (world.chips[x + "," + y]) inner += bitSVG(x + "," + y);
        if (!inner) inner = '<span class="cb-pad0"></span>';
      }
      h += '<div class="' + cls + '" style="left:' + x * tile + "px;top:" + y * tile + 'px">' + inner + "</div>";
    }
    h += '<div class="cb-bot" id="cbbot">' + packetSVG() + "</div>";
    box.innerHTML = h;
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", describe());
    placeBot(true);
  }
  function describe() {
    var g = world.goal, b = world.bot, s = "Circuit board " + world.w + " squares wide and " + world.h + " tall. The packet is at column " + (b.x + 1) + ", row " + (b.y + 1) + ".";
    if (g) s += " The CPU is at column " + (g.x + 1) + ", row " + (g.y + 1) + ".";
    if (world.chipCount) s += " There " + (world.chipCount === 1 ? "is 1 bit" : "are " + world.chipCount + " bits") + " to collect.";
    return s;
  }
  function placeBot(instant, dir) {
    var el = $("cbbot");
    if (!el) return;
    if (instant) el.style.transition = "none";
    el.style.width = el.style.height = tile + "px";
    el.style.transform = "translate(" + world.bot.x * tile + "px," + world.bot.y * tile + "px)";
    if (dir) el.dataset.dir = dir;
    if (instant) { void el.offsetWidth; el.style.transition = ""; }
    var onGoal = world.goal && world.bot.x === world.goal.x && world.bot.y === world.goal.y;
    el.classList.toggle("charged", !!onGoal && !world.chipsLeft());
    var g = root.querySelector(".cb-t.goal"); if (g) g.classList.toggle("lit", !!onGoal && !world.chipsLeft());
  }
  window.addEventListener("resize", function () { if (lv && world && $("cbboard")) drawBoard(); });

  // ---- running ---------------------------------------------------------------------------------
  var SPEED = { slow: [420, 560], normal: [170, 300], fast: [40, 110] };
  function stopRun() {
    if (run) { clearTimeout(run.timer); run = null; }
    var g = $("cbgo"); if (g) g.innerHTML = I.play + "Run";
    root.classList.remove("cb-running");
  }
  function go(stepping) {
    if (run && !run.over) {
      if (stepping) { run.stepping = true; clearTimeout(run.timer); pump(); }
      else if (run.stepping) { run.stepping = false; $("cbgo").innerHTML = I.pause + "Pause"; pump(); }
      else { run.stepping = true; clearTimeout(run.timer); $("cbgo").innerHTML = I.play + "Run"; msg("Paused. Press Step to go one line at a time, or Run to carry on."); }
      return;
    }
    stopRun();
    var lg = S.view === "arrows" ? "py" : lang(), src = currentSource();
    var c = CB.compile(src, lg, lv);
    if (c.error) {
      resetWorld(); mark(c.error.line, true);
      msg((S.view === "arrows" ? "" : "<b>Line " + c.error.line + ":</b> ") + esc(c.error.msg), "bad");
      return;
    }
    if (S.view === "arrows") prog = c.prog;
    bi = 0; resetWorld();
    run = { prog: c.prog, lines: c.lines, lang: lg, gen: CB.run(c.prog, world, lg), stepping: stepping, timer: null, over: false };
    root.classList.add("cb-running");
    if (!stepping) $("cbgo").innerHTML = I.pause + "Pause";
    if (window.innerWidth < 860 && $("cbwrap").scrollIntoView) $("cbwrap").scrollIntoView({ block: "start", behavior: "smooth" });   // phones: show the board while it runs
    msg(lv.boards.length > 1 ? "Testing board 1 of " + lv.boards.length + "..." : "Running...");
    pump();
  }
  function pump() {
    if (!run) return;
    var me = run, sp = SPEED[S.speed] || SPEED.normal;
    for (;;) {
      var r;
      try { r = me.gen.next(); }
      catch (e) {
        if (e instanceof CB.Stop) { finishBoard({ ok: false, msg: e.msg }); return; }
        if (e instanceof CB.CBError) { mark(e.line, true); finishBoard({ ok: false, msg: (S.view === "arrows" ? "" : "<b>Line " + e.line + ":</b> ") + esc(e.msg), html: true }); return; }
        throw e;
      }
      if (r.done) { finishBoard(CB.check(world, lv, bi)); return; }
      var ev = r.value;
      if (ev.k === "line") {
        mark(ev.line);
        if (me.stepping) { if (me.paused) { me.paused = false; continue; } me.paused = true; msg((S.view === "arrows" ? "The lit-up block" : "Line " + ev.line) + " is next. Press Step again to run it."); return; }
        me.timer = setTimeout(pump, sp[0]); return;
      }
      if (ev.k === "move") {
        placeBot(false, ev.dir);
        if (ev.chip) { var ch = root.querySelector('.cb-chip[data-k="' + ev.chip + '"]'); if (ch) ch.classList.add("got"); }
        if (me.stepping) continue;
        me.timer = setTimeout(pump, sp[1]); return;
      }
      if (ev.k === "bump") { var b = $("cbbot"); if (b) { b.dataset.dir = ev.dir; b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); } continue; }
      if (ev.k === "print") { $("cbout").hidden = false; $("cboutp").textContent += ev.text + "\n"; $("cboutp").scrollTop = 1e9; continue; }
    }
  }
  function finishBoard(res) {
    var me = run;
    if (!me) return;
    me.over = true;
    if (!res.ok) {
      stopRun();
      var many = lv.boards.length > 1 ? " (board " + (bi + 1) + ")" : "";
      msg((res.html ? res.msg : esc(res.msg)) + many + ' <span class="cb-try">Change your program and press Run to try again.</span>', "bad");
      return;
    }
    mark(0);
    if (bi < lv.boards.length - 1) {
      msg("Board " + (bi + 1) + " done! Testing board " + (bi + 2) + "...", "good");
      me.timer = setTimeout(function () {
        if (run !== me) return;
        bi++; resetWorld();
        me.gen = CB.run(me.prog, world, me.lang); me.over = false; me.paused = false;
        pump();
      }, 900);
      return;
    }
    stopRun();
    won(me.lines);
  }
  function won(lines) {
    var s = CB.stars(lines, lv.par), old = S.done[lv.id];
    S.done[lv.id] = { s: old ? Math.max(old.s, s) : s, n: old && old.n != null ? Math.min(old.n, lines) : lines };
    save();
    if (!old || s > old.s) {
      if (account() && window.MBZA && window.MBZA.call) window.MBZA.call("POST", "/xp", { kind: "code", ref: lv.id, stars: s }).catch(function () {});
    }
    var next = LEVELS[LEVELS.indexOf(lv) + 1], what = S.view === "arrows" ? "block" : "line";
    msg("");
    var d = $("cbdone");
    d.hidden = false;
    d.innerHTML = '<p class="cb-yay">Delivered to the CPU!</p>' + starsHTML(s, "big") +
      "<p>You used <b>" + lines + " " + what + (lines === 1 ? "" : "s") + "</b>." + (s < 3 ? " Can you do it in " + lv.par + " or fewer for 3 stars?" : " That's the fewest. Brilliant!") + "</p>" +
      '<div class="cb-donebtns">' + (next ? '<a class="gbtn" href="#' + next.id + '">Next level' + I.next + "</a>" : '<a class="gbtn" href="#">All levels</a>') +
      '<button type="button" class="gbtn g-ghost" id="cbagain">' + I.reset + "Try again</button></div>";
    $("cbagain").onclick = function () { resetWorld(); msg(""); };
    d.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  // ---- pages -------------------------------------------------------------------------------------
  function route() {
    var id = location.hash.replace(/^#/, "");
    if (id && LEVELS.some(function (l) { return l.id === id; })) showLevel(id);
    else showMap();
  }
  window.addEventListener("hashchange", route);
  route();
})();
