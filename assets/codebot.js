/* Code Bot: solo coding puzzles. Pupils build a program to guide a data packet across a circuit board to the CPU.
   Two ways to write the same program:
     Blocks: tap arrow / Repeat / If blocks. "Show Python" puts the real Python line on every block.
     Python: type it. Switching between them keeps the same program.
   The engine (assets/codebot-engine.js) reads, runs and prints the code; this file draws the screens.
   Levels: content/games/codebot-levels.json (window.MBZ_CODEBOT), grouped into chapters (tiers).
   Progress: localStorage "mbz-codebot"; signed-in pupils also earn Brittcoins for stars. */
(function () {
  "use strict";
  var CB = window.CodeBot, DATA = window.MBZ_CODEBOT || { tiers: [], levels: [] };
  var root = document.getElementById("cb");
  if (!CB || !root) return;
  var LEVELS = DATA.levels, TIERS = DATA.tiers;
  var KEY = "mbz-codebot";

  // ---- saved progress ------------------------------------------------------------------------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; } }
  var S = load();
  S.done = S.done || {}; S.code = S.code || {}; S.speed = S.speed || "normal";
  if (S.mode !== "py") S.mode = "blocks";
  S.showPy = !!S.showPy;
  delete S.view;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function account() { try { return JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) { return null; } }
  (function () {   // stars saved on the pupil's account count here too
    var u = account(), c = u && u.progress && u.progress.code;
    if (!c) return;
    Object.keys(c).forEach(function (id) { if (!S.done[id] || S.done[id].s < c[id]) S.done[id] = { s: c[id], n: (S.done[id] || {}).n }; });
  })();

  // ---- helpers ---------------------------------------------------------------------------------
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function $(id) { return document.getElementById(id); }
  function md(s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>"); }
  function tierOf(l) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === l.tier) return TIERS[i]; return TIERS[0]; }
  function tierNum(l) { return TIERS.indexOf(tierOf(l)) + 1; }
  function num(l) { return LEVELS.indexOf(l) + 1; }
  function codeHTML(src) { return '<pre class="cb-code">' + src.split("\n").map(function (l) { return CB.colourLine(l, "py"); }).join("\n") + "</pre>"; }
  function ico(d, fill) { return '<svg class="ico' + (fill ? " fill" : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
  var ROT = { up: 0, right: 90, down: 180, left: 270 };
  function arrowSVG(dir) { return '<svg class="cb-arr" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(' + ROT[dir] + 'deg)"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'; }
  var I = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
    play: ico('<path d="M7 5l12 7-12 7z"/>', true), pause: ico('<path d="M8 5v14M16 5v14"/>'),
    step: ico('<path d="M6 5l9 7-9 7z"/><path d="M18 5v14"/>'), reset: ico('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>'),
    back: ico('<path d="M15 6l-6 6 6 6"/>'), next: ico('<path d="M9 6l6 6-6 6"/>'),
    bulb: ico('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    flag: ico('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    loop: ico('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'),
    fork: ico('<path d="M12 21v-6M12 15L6 9V4M12 15l6-6V4"/>'),
    until: ico('<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>'),
    undo: ico('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    bin: ico('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    x: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
    plus: ico('<path d="M12 5v14M5 12h14"/>'), minus: ico('<path d="M5 12h14"/>'),
    blocks: ico('<rect x="3" y="4" width="12" height="6" rx="2"/><rect x="7" y="14" width="14" height="6" rx="2"/>'),
    code: ico('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>'),
    lock: ico('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')
  };
  // The packet the pupil steers (our own drawing)
  function packetSVG(cls) {
    return '<svg class="' + (cls || "") + '" viewBox="0 0 40 40" aria-hidden="true">' +
      '<rect x="5" y="7" width="30" height="26" rx="7" fill="#3ee6a8" stroke="#0c2119" stroke-width="2.5"/>' +
      '<path d="M5 15h30" stroke="#0c2119" stroke-width="2.5"/><rect x="9" y="10" width="7" height="2.4" rx="1.2" fill="#0c2119"/>' +
      '<g class="cb-eyes"><circle cx="15" cy="23" r="2.6" fill="#0c2119"/><circle cx="25" cy="23" r="2.6" fill="#0c2119"/></g>' +
      '<path d="M16.5 28.5q3.5 2.2 7 0" fill="none" stroke="#0c2119" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  var ART = {
    cpu: '<svg class="cb-art" viewBox="0 0 40 40" aria-hidden="true"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round">' +
      '<path d="M14 4v5M20 4v5M26 4v5M14 31v5M20 31v5M26 31v5M4 14h5M4 20h5M4 26h5M31 14h5M31 20h5M31 26h5"/></g>' +
      '<rect x="9" y="9" width="22" height="22" rx="4" fill="none" stroke="currentColor" stroke-width="2.6"/>' +
      '<text x="20" y="24.5" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" font-family="inherit">CPU</text></svg>',
    bit: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="#ffcf5c" stroke="#6b4a00" stroke-width="2"/>' +
      '<text x="12" y="16.2" text-anchor="middle" font-size="11" font-weight="700" fill="#6b4a00" font-family="inherit">1</text></svg>',
    wall: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.3h18M3 14.7h18M9 4v5.3M15 4v5.3M6 9.3v5.4M12 9.3v5.4M18 9.3v5.4M9 14.7V20M15 14.7V20"/></svg>',
    bug: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
      '<rect x="7.5" y="8" width="9" height="12" rx="4.5" fill="currentColor" fill-opacity=".25"/><path d="M9 8a3 3 0 0 1 6 0M12 11v8M3.5 10l4 2M20.5 10l-4 2M3.5 19l4-2.5M20.5 19l-4-2.5M3 14.5h4.5M21 14.5h-4.5"/></svg>'
  };
  var SHAPE = {
    r: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l7 13H5z"/></svg>',
    g: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/></svg>',
    b: '<svg class="cb-art" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>'
  };
  function starsHTML(n, cls) {
    var s = "";
    for (var i = 1; i <= 3; i++) s += '<span class="cb-star' + (i <= n ? " on" : "") + '">' + I.star + "</span>";
    return '<span class="cb-stars ' + (cls || "") + '" role="img" aria-label="' + n + " star" + (n === 1 ? "" : "s") + ' out of 3">' + s + "</span>";
  }
  var PY_ONLY = ["def", "var", "print", "read_sign", "move"];
  function needsPy(l) { return (l.cmds || []).some(function (k) { return PY_ONLY.indexOf(k) >= 0; }); }

  // ---- level map -------------------------------------------------------------------------------
  function nextUp() { for (var i = 0; i < LEVELS.length; i++) if (!S.done[LEVELS[i].id]) return LEVELS[i]; return null; }
  function showMap() {
    stopRun(); lv = null;
    var got = 0, done = 0;
    LEVELS.forEach(function (l) { if (S.done[l.id]) { done++; got += S.done[l.id].s; } });
    var nu = nextUp();
    var chapters = TIERS.map(function (t, ti) {
      var ls = LEVELS.filter(function (l) { return l.tier === t.id; });
      if (!ls.length) return "";
      var fin = ls.filter(function (l) { return S.done[l.id]; }).length;
      return '<section class="cb-ch gcard" data-tier="' + t.id + '">' +
        '<div class="cb-chh"><span class="cb-chn">' + (ti + 1) + '</span><div><h2>' + esc(t.name) + (t.id === "extra" ? ' <span class="cb-pytag">' + I.code + "Python</span>" : "") + "</h2>" +
        '<p class="gm">' + esc(t.say) + (t.gcse ? ' <span class="cb-gcse">' + esc(t.gcse) + "</span>" : "") + "</p></div>" +
        '<span class="cb-chdone gm">' + fin + " of " + ls.length + "</span></div>" +
        '<ol class="cb-lvls">' + ls.map(function (l) {
          var d = S.done[l.id];
          return '<li><a class="cb-lvl' + (d ? " done" : "") + (l === nu ? " next" : "") + '" href="#' + l.id + '">' +
            '<span class="cb-lnum">' + num(l) + "</span>" + '<span class="cb-lname">' + esc(l.name) + "</span>" +
            (d ? starsHTML(d.s, "sm") : l === nu ? '<span class="cb-nexttag">Next</span>' : '<span class="cb-nostar"></span>') + "</a></li>";
        }).join("") + "</ol></section>";
    }).join("");
    var pct = Math.round(100 * done / LEVELS.length);
    root.innerHTML = '<div class="cb-hero">' + packetSVG("cb-heropk") + '<div class="cb-herot"><h1>Code Bot</h1>' +
      '<p class="gm">Build a program to steer the data packet to the CPU. Use blocks, then switch on Python to see the real code.</p>' +
      '<div class="cb-pbar" role="img" aria-label="' + done + " of " + LEVELS.length + ' levels done"><i style="width:' + pct + '%"></i></div>' +
      '<p class="cb-prog gm"><b>' + done + "</b> of " + LEVELS.length + " levels · <b>" + got + "</b> of " + LEVELS.length * 3 + " stars</p></div>" +
      (nu ? '<a class="gbtn cb-go" href="#' + nu.id + '">' + I.play + (done ? "Carry on: level " + num(nu) : "Start") + "</a>" : '<p class="cb-alldone">All levels done! Go back for 3 stars on each.</p>') +
      "</div>" + '<div class="cb-chs">' + chapters + "</div>" +
      '<p class="gm cb-foot">Progress is saved on this computer' + (account() ? " and on your account." : window.MBZ_SIGNIN === false ? "." : ". Sign in to earn Brittcoins for your stars.") + "</p>";
    document.title = "Code Bot · MadeByZack";
  }

  // ---- one level -------------------------------------------------------------------------------
  var lv = null, view = "blocks", fromBlocks = false, bi = 0, world = null, run = null, ed = null, tile = 48, prog = [], target = [], pyLines = [];

  function loadCode() {   // the saved program, as Python
    var c = S.code[lv.id];
    if (typeof c === "string") return c;
    if (c && c.src != null) return c.lang === "py" ? c.src : (CB.translate(c.src, c.lang, "py") || "");
    var st = lv.start && (lv.start.py != null ? lv.start.py : lv.start);
    return typeof st === "string" ? st : "";
  }
  function saveCode(src) { S.code[lv.id] = { lang: "py", src: src }; save(); }
  function setProg(pysrc) {   // read Python into the program tree (with fresh line numbers)
    var c = CB.compile(pysrc, "py");
    prog = c.error ? null : (c.prog || []);
    if (!pysrc.trim()) prog = [];
    if (prog && prog.length) {   // re-read the tidy printed copy, so block line numbers match the Python shown
      var tidy = CB.printProg(prog, "py"), c2 = CB.compile(tidy, "py");
      if (!c2.error) prog = c2.prog;
    }
    pyLines = prog ? CB.printProg(prog, "py").split("\n") : [];
    return c;
  }
  function pySource() { return CB.printProg(prog, "py"); }

  function showLevel(id) {
    stopRun();
    lv = LEVELS.filter(function (l) { return l.id === id; })[0];
    if (!lv) { location.hash = ""; return; }
    bi = 0; target = []; fromBlocks = false;
    var t = tierOf(lv), idx = LEVELS.indexOf(lv), prev = LEVELS[idx - 1], next = LEVELS[idx + 1];
    view = needsPy(lv) ? "py" : S.mode;
    setProg(loadCode());
    if (prog === null) { prog = []; view = "py"; }   // saved typed code the blocks can't show yet
    var boards = lv.boards.length > 1 ? '<div class="cb-boards" role="group" aria-label="Test boards"><span class="gm">Must work on:</span>' + lv.boards.map(function (b, i) {
      return '<button type="button" class="g-chip" data-b="' + i + '" aria-pressed="' + (i === 0) + '">Board ' + (i + 1) + "</button>";
    }).join("") + "</div>" : "";
    var lockBlocks = needsPy(lv);
    root.innerHTML =
      '<div class="cb-bar"><a class="gbtn g-ghost cb-sm" href="#">' + I.back + "Levels</a>" +
        '<div class="cb-title" data-tier="' + t.id + '"><span class="cb-tname">Level ' + num(lv) + " · " + esc(t.name) + "</span><h1>" + esc(lv.name) + "</h1></div>" +
        '<div class="cb-modes" role="group" aria-label="How to write your program">' +
          '<button type="button" data-mode="blocks" aria-pressed="' + (view === "blocks") + '"' + (lockBlocks ? ' disabled title="This level is typed in Python"' : "") + ">" + (lockBlocks ? I.lock : I.blocks) + "Blocks</button>" +
          '<button type="button" data-mode="py" aria-pressed="' + (view === "py") + '">' + I.code + "Type Python</button></div></div>" +
      '<div class="cb-intro gcard" data-tier="' + t.id + '"><p class="cb-goal">' + I.flag + "<span>" + esc(lv.goal) + "</span></p>" +
        '<div id="cblearn"></div></div>' +
      '<div class="cb-play" data-tier="' + t.id + '">' +
        '<div class="cb-left">' +
          '<div class="cb-stage">' + boards + '<div class="cb-boardwrap" id="cbwrap"><div class="cb-board" id="cbboard"></div></div><ul class="cb-key" id="cbkey"></ul></div>' +
          '<div class="cb-run">' +
            '<button type="button" class="gbtn" id="cbgo">' + I.play + "Run</button>" +
            '<button type="button" class="gbtn g-ghost" id="cbstep">' + I.step + "Step</button>" +
            '<button type="button" class="gbtn g-ghost" id="cbreset">' + I.reset + "Reset</button>" +
            '<div class="cb-speed" role="group" aria-label="Speed">' + ["slow", "normal", "fast"].map(function (s) {
              return '<button type="button" data-speed="' + s + '" aria-pressed="' + (S.speed === s) + '">' + s.charAt(0).toUpperCase() + s.slice(1) + "</button>";
            }).join("") + "</div>" +
          "</div>" +
          '<div class="cb-msg" id="cbmsg" role="status" aria-live="polite"></div>' +
          '<div class="cb-done gcard" id="cbdone" hidden></div>' +
          '<div class="cb-out" id="cbout" hidden><b>Printed</b><pre id="cboutp"></pre></div>' +
        "</div>" +
        '<div class="cb-right">' +
          '<div class="cb-progbox gcard"><div class="cb-ph"><h2>Your program</h2><span class="cb-count gm" id="cbcount"></span><span id="cbpyswitch"></span></div>' +
            '<div id="cbcode"></div><div id="cbpad"></div></div>' +
          '<div class="cb-hints" id="cbhints"></div>' +
          '<div class="cb-nav">' + (prev ? '<a class="gbtn g-ghost cb-sm" href="#' + prev.id + '">' + I.back + "Level " + num(prev) + "</a>" : "<span></span>") +
            (next ? '<a class="gbtn g-ghost cb-sm" href="#' + next.id + '">Level ' + num(next) + I.next + "</a>" : "") + "</div>" +
        "</div>" +
      "</div>";
    document.title = "Level " + num(lv) + ": " + lv.name + " · Code Bot · MadeByZack";
    root.querySelectorAll("[data-mode]").forEach(function (b) { b.onclick = function () { switchView(b.dataset.mode); }; });
    root.querySelectorAll("[data-b]").forEach(function (b) { b.onclick = function () { if (run) return; bi = +b.dataset.b; resetWorld(); }; });
    root.querySelectorAll("[data-speed]").forEach(function (b) {
      b.onclick = function () { S.speed = b.dataset.speed; save(); root.querySelectorAll("[data-speed]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); };
    });
    $("cbgo").onclick = function () { go(false); };
    $("cbstep").onclick = function () { go(true); };
    $("cbreset").onclick = function () { stopRun(); resetWorld(); msg(""); };
    drawKey();
    drawView();
    hints(0);
    resetWorld();
    window.scrollTo(0, 0);
  }

  // ---- Blocks or Python ---------------------------------------------------------------------------
  function switchView(v) {
    if (v === view) return;
    if (view === "py") {   // leaving Python: the code must make sense first
      var src = ed.value, c = CB.compile(src, "py");
      if (src.trim() && c.error) {
        mark(c.error.line, true);
        msg("<b>Line " + c.error.line + ":</b> " + esc(c.error.msg) + ' <span class="cb-try">Fix this first, then you can switch to blocks.</span>', "bad");
        return;
      }
      setProg(src);
    }
    stopRun(); resetWorld(); msg("");
    fromBlocks = view === "blocks"; view = v; if (!needsPy(lv)) { S.mode = v; save(); }
    root.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === v)); });
    drawView(); hints(shownHints);
  }
  function showingPy() { return view === "py" || S.showPy; }
  function drawLearn() {
    var learn = lv.learn || {}, py = view === "py";
    var say = (py && learn.py_say) || learn.say || "";
    $("cblearn").innerHTML = say ? '<div class="cb-learn"><b>' + I.bulb + 'New idea</b><p>' + md(say) + "</p>" +
      (learn.py && showingPy() ? codeHTML(learn.py) : "") + "</div>" : "";
  }
  function drawView() {
    drawLearn();
    var sw = $("cbpyswitch");
    sw.innerHTML = view === "blocks" ? '<label class="cb-switch"><input type="checkbox" id="cbshowpy"' + (S.showPy ? " checked" : "") + '><span class="cb-sw" aria-hidden="true"></span>Show Python</label>' : "";
    if (view === "blocks") $("cbshowpy").onchange = function () { S.showPy = this.checked; save(); root.classList.toggle("cb-showpy", S.showPy); drawLearn(); drawBlocks(); };
    root.classList.toggle("cb-showpy", view === "blocks" && S.showPy);
    if (view === "blocks") drawBlocks(); else drawEditor();
    drawPad();
    countLines();
  }

  // Blocks: the program as a list of blocks. New blocks go where the "New blocks go here" marker is.
  var DIRS = ["up", "down", "left", "right"];
  var DNAME = { up: "Up", down: "Down", left: "Left", right: "Right" };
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
  // Questions the If and Repeat while blocks can ask. Anything else shows as code.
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
  function levelDirs() { var c = lv.cmds || []; return DIRS.filter(function (d) { return c.indexOf(d) >= 0 || c.indexOf("move") >= 0; }); }
  function condHTML(c, path) {
    var key = condKey(c), cm = lv.cmds || [], dirs = levelDirs();
    if (!key) return "<code>" + esc(CB.printProg([{ k: "cmd", e: c }], "py")) + "</code>";
    var opts = CONDS.filter(function (o) {
      var p = o[0].split("|");
      if (o[0] === key) return true;
      if (p[0] === "can") return dirs.indexOf(p[1]) >= 0 && (cm.indexOf("if") >= 0 || cm.indexOf("while") >= 0 || cm.indexOf("can_move") >= 0);
      if (p[0] === "goal") return cm.indexOf("at_goal") >= 0;
      return cm.indexOf("colour") >= 0;
    });
    return '<select class="cb-csel" data-cond="' + esc(JSON.stringify(path)) + '" aria-label="Question">' +
      opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === key ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>";
  }
  function slot(path, inside) {
    var on = samePath(path, target);
    return '<li class="cb-slotli"><button type="button" class="cb-slot' + (on ? " on" : "") + '" data-slot="' + esc(JSON.stringify(path)) + '" aria-pressed="' + on + '">' +
      (on ? "New blocks go here" : inside ? "+ Add inside" : "+ Add at the end") + "</button></li>";
  }
  function pyOf(line) { var t = pyLines[line - 1]; return t == null ? "" : '<code class="cb-py">' + CB.colourLine(t.trim(), "py") + "</code>"; }
  function lnum(line) { return '<span class="cb-lno" aria-hidden="true">' + line + "</span>"; }
  function delBtn(me) { return '<button type="button" class="cb-del" data-del="' + esc(JSON.stringify(me)) + '" aria-label="Delete this block">' + I.x + "</button>"; }
  function blocks(list, path) {
    var h = "";
    list.forEach(function (s, i) {
      if (s.k === "pass") return;
      var me = path.concat([i]), d = dirOf(s);
      if (d) {
        h += '<li class="cb-b mv"><div class="cb-bh" data-line="' + s.line + '">' + lnum(s.line) + '<span class="cb-bk">' + arrowSVG(d) + DNAME[d] + "</span>" + pyOf(s.line) + delBtn(me) + "</div></li>";
        return;
      }
      if (s.k === "for") {
        var simple = s.from.k === "val" && s.to.k === "val" && !s.step;
        var times = simple ? s.to.v - s.from.v + (s.incl ? 1 : 0) : null;
        h += '<li class="cb-b grp rep"><div class="cb-bh" data-line="' + s.line + '">' + lnum(s.line) + '<span class="cb-bk">' + I.loop + "Repeat</span>" +
          (simple ? '<span class="cb-times"><button type="button" class="cb-n" data-times="' + esc(JSON.stringify(me)) + '" data-d="-1" aria-label="Fewer times">' + I.minus + "</button><b>" + times +
            '</b><button type="button" class="cb-n" data-times="' + esc(JSON.stringify(me)) + '" data-d="1" aria-label="More times">' + I.plus + "</button></span><span>times</span>"
                  : "<code>" + esc(pyLines[s.line - 1] ? pyLines[s.line - 1].trim() : "") + "</code>") + pyOf(s.line) + delBtn(me) + "</div>" +
          '<ul class="cb-body">' + blocks(s.body, me.concat(["body"])) + slot(me.concat(["body"]), true) + '</ul><div class="cb-cap"></div></li>';
        return;
      }
      if (s.k === "while") {
        h += '<li class="cb-b grp wh"><div class="cb-bh" data-line="' + s.line + '">' + lnum(s.line) + '<span class="cb-bk">' + I.until + "Repeat while</span>" + condHTML(s.cond, me.concat(["cond"])) + pyOf(s.line) + delBtn(me) + "</div>" +
          '<ul class="cb-body">' + blocks(s.body, me.concat(["body"])) + slot(me.concat(["body"]), true) + '</ul><div class="cb-cap"></div></li>';
        return;
      }
      if (s.k === "if") {
        h += '<li class="cb-b grp iff">';
        s.branches.forEach(function (b, j) {
          h += '<div class="cb-bh" data-line="' + b.line + '">' + lnum(b.line) + '<span class="cb-bk">' + I.fork + (j ? "Else if" : "If") + "</span>" + condHTML(b.cond, me.concat(["cond", j])) + pyOf(b.line) + (j ? "" : delBtn(me)) + "</div>" +
            '<ul class="cb-body">' + blocks(b.body, me.concat([j])) + slot(me.concat([j]), true) + "</ul>";
        });
        if (s.els) h += '<div class="cb-bh" data-line="' + s.els.line + '">' + lnum(s.els.line) + '<span class="cb-bk">Else</span>' + pyOf(s.els.line) + '</div><ul class="cb-body">' + blocks(s.els.body, me.concat(["els"])) + slot(me.concat(["els"]), true) + "</ul>";
        h += '<div class="cb-cap"></div></li>';
        return;
      }
      h += '<li class="cb-b txt"><div class="cb-bh" data-line="' + s.line + '">' + lnum(s.line) + "<code>" + esc(CB.printProg([s], "py")) + "</code>" + delBtn(me) + "</div></li>";
    });
    return h;
  }
  function drawBlocks() {
    if (!validTarget()) target = [];
    var box = $("cbcode");
    box.innerHTML = '<div class="cb-blocks" id="cbblocks">' + (prog.length ? "" : '<p class="cb-empty">Your program is empty. Tap an arrow below to add your first block.</p>') +
      '<ol class="cb-body cb-root">' + blocks(prog, []) + (prog.length ? slot([], false) : "") + "</ol></div>";
    box.querySelectorAll("[data-slot]").forEach(function (b) { b.onclick = function () { target = JSON.parse(b.dataset.slot); drawBlocks(); }; });
    box.querySelectorAll("[data-del]").forEach(function (b) {
      b.onclick = function () {
        var p = JSON.parse(b.dataset.del), list = getList(p.slice(0, -1));
        list.splice(p[p.length - 1], 1);
        var pre = JSON.stringify(p).slice(0, -1);
        if (JSON.stringify(target).indexOf(pre) === 0) target = p.slice(0, -1);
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
  function validTarget() { try { return Array.isArray(getList(target)); } catch (e) { return false; } }
  function changed() {   // the blocks changed: rewrite the code, save, redraw
    var py = pySource();
    setProg(py);
    if (!validTarget()) target = [];
    saveCode(py);
    stopRun(); resetWorld(); msg("");
    drawBlocks(); countLines();
  }
  function depth(path) { return path.filter(function (x) { return x === "body"; }).length; }
  function add(kind) {
    if (view !== "blocks") return;
    var list = getList(target), node, into = null, dirs = levelDirs();
    if (DIRS.indexOf(kind) >= 0) node = { k: "cmd", e: { k: "call", name: kind, args: [] } };
    else if (kind === "for") { node = { k: "for", v: "ijkmn"[depth(target)] || "x", from: { k: "val", v: 0 }, to: { k: "val", v: 3 }, step: null, incl: false, body: [] }; into = "body"; }
    else if (kind === "while") { node = { k: "while", cond: condFrom((lv.cmds || []).indexOf("at_goal") >= 0 ? "goal|1" : "can|" + (dirs.indexOf("right") >= 0 ? "right" : dirs[0]) + "|0"), body: [] }; into = "body"; }
    else if (kind === "if") { node = { k: "if", branches: [{ cond: condFrom("can|" + (dirs.indexOf("right") >= 0 ? "right" : dirs[0]) + "|0"), body: [] }], els: { body: [] } }; into = 0; }
    var real = list.filter(function (s) { return s.k !== "pass"; });
    list.length = 0; real.forEach(function (s) { list.push(s); });
    list.push(node);
    if (into !== null) target = target.concat([list.length - 1, into]);
    changed();
    var on = root.querySelector(".cb-slot.on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
  }
  function undo() {
    if (view !== "blocks") return;
    var list = getList(target);
    if (!list.filter(function (s) { return s.k !== "pass"; }).length && target.length) { target = target.slice(0, -2); list = getList(target); }
    for (var i = list.length - 1; i >= 0; i--) if (list[i].k !== "pass") { list.splice(i, 1); break; }
    changed();
  }

  // The palette under the program: arrows, then Repeat / If / Repeat while as the levels bring them in
  function drawPad() {
    var c = lv.cmds || [];
    if (view === "blocks") {
      var dirs = levelDirs();
      var arrows = ["left", "up", "down", "right"].filter(function (d) { return dirs.indexOf(d) >= 0; }).map(function (d) {
        return '<button type="button" class="cb-add mv" data-add="' + d + '" aria-label="Add ' + d + '">' + arrowSVG(d) + "<span>" + DNAME[d] + "</span></button>";
      }).join("");
      var extra = [["for", I.loop, "Repeat", "rep"], ["if", I.fork, "If / Else", "iff"], ["while", I.until, "Repeat while", "wh"]].filter(function (x) { return c.indexOf(x[0]) >= 0; })
        .map(function (x) { return '<button type="button" class="cb-add ' + x[3] + '" data-add="' + x[0] + '">' + x[1] + "<span>" + x[2] + "</span></button>"; }).join("");
      $("cbpad").innerHTML = '<div class="cb-palh"><span class="gm">Add a block</span><span class="cb-palx">' +
        '<button type="button" class="cb-tool" id="cbundo">' + I.undo + "Undo</button>" +
        '<button type="button" class="cb-tool" id="cbclear">' + I.bin + "Clear</button></span></div>" +
        '<div class="cb-pal">' + arrows + extra + "</div>";
      $("cbundo").onclick = undo;
      $("cbclear").onclick = function () { if (!prog.length) return; prog = []; target = []; changed(); };
    } else {
      $("cbpad").innerHTML = '<div class="cb-palh"><span class="gm">Tap to add code</span></div><div class="cb-cmds">' + c.map(function (k) {
        return '<button type="button" class="g-chip" data-snip="' + k + '"><code>' + esc(snipLabel(k)) + "</code></button>";
      }).join("") + "</div>";
      $("cbpad").querySelectorAll("[data-snip]").forEach(function (b) { b.onclick = function () { insertSnip(b.dataset.snip); }; });
    }
    $("cbpad").querySelectorAll("[data-add]").forEach(function (b) { b.onclick = function () { add(b.dataset.add); }; });
  }
  // Keyboard arrows add moves in Blocks (not while typing in a box)
  document.addEventListener("keydown", function (ev) {
    if (!lv || view !== "blocks" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var t = ev.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    var d = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[ev.key];
    if (d) { if (root.querySelector('.cb-add[data-add="' + d + '"]')) { ev.preventDefault(); add(d); } }
    else if (ev.key === "Backspace") { ev.preventDefault(); undo(); }
    else if (ev.key === "Enter" && t === document.body) { ev.preventDefault(); go(false); }
  });

  // Typed Python: a coloured copy of the code sits under a see-through textarea
  var SNIP = {
    up: ["up()"], down: ["down()"], left: ["left()"], right: ["right()"],
    move: ['move("right")'],
    "for": ["for i in range(3):\n    |", "for loop"],
    "while": ['while can_move("right"):\n    |', "while loop"],
    "if": ['if can_move("up"):\n    |\nelse:\n    ', "if / else"],
    can_move: ['can_move("right")', null, true], at_goal: ["at_goal()", null, true], colour: ['colour() == "green"', null, true],
    read_sign: ["read_sign()", null, true], "var": ["n = 0", "variable"], print: ["print(|)"],
    def: ["def hop():\n    |", "def (your own command)"]
  };
  function snipText(k) { return SNIP[k][0]; }
  function snipLabel(k) { return SNIP[k][1] || snipText(k).replace("|", ""); }
  function drawEditor() {
    $("cbcode").innerHTML = '<div class="cb-ed" id="cbed"><div class="cb-edin"><div class="cb-lines" id="cblines" aria-hidden="true"></div>' +
      '<textarea id="cbta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Your Python code. Tab adds spaces. Press Escape then Tab to leave."></textarea></div></div>';
    setupEditor(fromBlocks ? pySource() : loadCode());   // a saved typed program keeps its own layout and comments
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
      timer = setTimeout(function () { saveCode(ta.value); countLines(); }, 300);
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
        var ind = /^\s*/.exec(line)[0];
        if (/:\s*(#.*)?$/.test(line.trim())) ind += "    ";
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
      return '<div class="cb-l' + (n === marked ? " on" : "") + (n === errLine ? " err" : "") + '" data-n="' + n + '">' + (CB.colourLine(l, "py") || " ") + "</div>";
    }).join("") + '<div class="cb-l" data-n="">&nbsp;</div>';
  }
  function currentSource() { return view === "blocks" ? pySource() : ed.value; }
  function countLines() {
    var n = CB.countLines(currentSource(), "py");
    var what = view === "blocks" ? "block" : "line";
    $("cbcount").innerHTML = (n == null ? "" : "<b>" + n + "</b> " + what + (n === 1 ? "" : "s") + " · ") + starsHTML(3, "sm") + " at " + lv.par + " or fewer";
  }
  function mark(n, err) {
    marked = err ? 0 : n; errLine = err ? n : 0;
    root.querySelectorAll(".cb-l.on, .cb-l.err, .cb-on, .cb-err").forEach(function (d) { d.classList.remove("on", "err", "cb-on", "cb-err"); });
    if (!n) return;
    if (view === "blocks") {
      var b = root.querySelector('#cbblocks [data-line="' + n + '"]');
      if (b) { b.classList.add(err ? "cb-err" : "cb-on"); if (b.scrollIntoView) b.scrollIntoView({ block: "nearest" }); }
      return;
    }
    var d = root.querySelector('.cb-l[data-n="' + n + '"]');
    if (d) {
      d.classList.add(err ? "err" : "on");
      var box = $("cbed"), top = d.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - 40;
    }
  }
  function msg(text, kind) { var m = $("cbmsg"); if (!m) return; m.className = "cb-msg" + (kind ? " " + kind : ""); m.innerHTML = text; }
  var shownHints = 0;
  function hints(shown) {
    shownHints = shown;
    var box = $("cbhints"), list = lv.hints || [];
    var h = list.slice(0, shown).map(function (x, i) {
      var t = typeof x === "object" ? x.py : x;
      return '<div class="cb-hint gcard"><b>Hint ' + (i + 1) + "</b>" + (/\n|\(\)/.test(t) && !/[.?!]$/.test(t) ? codeHTML(t) : "<p>" + md(t) + "</p>") + "</div>";
    }).join("");
    if (shown < list.length) h += '<button type="button" class="gbtn g-ghost cb-sm" id="cbhint">' + I.bulb + (shown ? "Another hint" : "Need a hint?") + "</button>";
    box.innerHTML = h;
    var b = $("cbhint"); if (b) b.onclick = function () { hints(shown + 1); };
  }

  // ---- the board -------------------------------------------------------------------------------
  function drawKey() {   // a small key of what's on this level's boards
    var all = lv.boards.map(function (b) { return (Array.isArray(b) ? b : b.rows).join(""); }).join("");
    var k = ['<li>' + packetSVG("cb-kart") + "Packet (you)</li>"];
    if (/G/.test(all)) k.push('<li><span class="cb-kt goal">' + ART.cpu + "</span>CPU: the finish</li>");
    if (/c/.test(all)) k.push('<li><span class="cb-kt">' + ART.bit + "</span>Bit: collect it</li>");
    if (/#/.test(all)) k.push('<li><span class="cb-kt wall">' + ART.wall + "</span>Firewall: blocks the way</li>");
    if (/x/.test(all)) k.push('<li><span class="cb-kt bad">' + ART.bug + "</span>Malware: don't touch</li>");
    if (/[0-9]/.test(all)) k.push('<li><span class="cb-kt sign"><b>3</b></span>Sign: read_sign()</li>');
    $("cbkey").innerHTML = k.join("");
  }
  function resetWorld() {
    world = new CB.World(lv.boards[bi]);
    var bx = $("cbboard"); if (bx) bx.classList.remove("cb-win");
    root.querySelectorAll("[data-b]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.b === bi)); });
    drawBoard();
    mark(0); $("cbout").hidden = true; $("cboutp").textContent = "";
    $("cbdone").hidden = true;
  }
  function drawBoard() {
    var wrap = $("cbwrap"), box = $("cbboard");
    var avail = Math.max(200, wrap.clientWidth - 28);
    tile = Math.max(30, Math.min(68, Math.floor(avail / world.w), Math.floor(420 / world.h)));
    box.style.width = tile * world.w + "px"; box.style.height = tile * world.h + "px";
    box.style.setProperty("--t", tile + "px");
    var h = "", x, y;
    for (y = 0; y < world.h; y++) for (x = 0; x < world.w; x++) {
      var c = world.at(x, y), cls = "cb-t", inner = "";
      if (c === " ") continue;
      if (c === "#") { cls += " wall"; inner = ART.wall; }
      else if (c === "x") { cls += " bad"; inner = ART.bug; }
      else {
        if (SHAPE[c]) { cls += " col-" + c; inner = SHAPE[c]; }
        if (/[0-9]/.test(c)) { cls += " sign"; inner = "<b>" + c + "</b>"; }
        if (c === "G") { cls += " goal"; inner = ART.cpu; }
        if (world.chips[x + "," + y]) inner += '<span class="cb-chip" data-k="' + x + "," + y + '">' + ART.bit + "</span>";
      }
      h += '<div class="' + cls + '" data-xy="' + x + "," + y + '" style="left:' + x * tile + "px;top:" + y * tile + 'px">' + inner + "</div>";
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
    else {
      // Little steps as it goes, and the squares it passes light up like a circuit
      el.classList.remove("walk"); void el.offsetWidth; el.classList.add("walk");
      var tl = root.querySelector('.cb-t[data-xy="' + world.bot.x + "," + world.bot.y + '"]');
      if (tl) { tl.classList.remove("trail"); void tl.offsetWidth; tl.classList.add("trail"); }
    }
    var onGoal = world.goal && world.bot.x === world.goal.x && world.bot.y === world.goal.y;
    var g = root.querySelector(".cb-t.goal"); if (g) g.classList.toggle("lit", !!onGoal && !world.chipsLeft());
  }
  window.addEventListener("resize", function () { if (lv && world && $("cbboard") && !run) drawBoard(); });

  // A "bonk" spark where the packet hit something
  var STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function spark(dir, word) {
    var box = $("cbboard"), d = STEP[dir] || [0, 0];
    if (!box || !world || (window.MBZFX && MBZFX.still())) return;
    var el = document.createElement("span");
    el.className = "cb-spark"; el.textContent = word === "bonk" ? "Bonk!" : word;
    el.style.left = (world.bot.x + 0.5 + d[0] * 0.5) * tile + "px"; el.style.top = (world.bot.y + 0.5 + d[1] * 0.5) * tile + "px";
    box.appendChild(el); setTimeout(function () { el.remove(); }, 900);
  }
  // Winning: the CPU lights up and a wave of light runs back across the board from it
  function lightUp() {
    var box = $("cbboard"), g = world && world.goal; if (!box || !g) return;
    box.querySelectorAll(".cb-t").forEach(function (t) {
      var xy = (t.getAttribute("data-xy") || "0,0").split(","), dist = Math.abs(xy[0] - g.x) + Math.abs(xy[1] - g.y);
      t.style.animationDelay = (dist * 0.06).toFixed(2) + "s";
    });
    box.classList.remove("cb-win"); void box.offsetWidth; box.classList.add("cb-win");
    if (window.MBZFX) { var gt = box.querySelector(".cb-t.goal"); if (gt) { MBZFX.ring(gt, "#4fd1c0", 90); MBZFX.sparkle(gt, 12); } }
  }

  // ---- running ---------------------------------------------------------------------------------
  var SPEED = { slow: [420, 560], normal: [170, 300], fast: [40, 110] };
  function stopRun() {
    if (run) { clearTimeout(run.timer); run = null; }
    var g = $("cbgo"); if (g) g.innerHTML = I.play + "Run";
    root.classList.remove("cb-running");
  }
  function where(line) { return view === "blocks" ? "" : "<b>Line " + line + ":</b> "; }
  function go(stepping) {
    if (run && !run.over) {
      if (stepping) { run.stepping = true; clearTimeout(run.timer); $("cbgo").innerHTML = I.play + "Run"; pump(); }
      else if (run.stepping) { run.stepping = false; $("cbgo").innerHTML = I.pause + "Pause"; pump(); }
      else { run.stepping = true; clearTimeout(run.timer); $("cbgo").innerHTML = I.play + "Run"; msg("Paused. Press Step to go one block at a time, or Run to carry on."); }
      return;
    }
    stopRun();
    var src = currentSource();
    var c = CB.compile(src, "py", lv);
    if (c.error) {
      resetWorld(); mark(c.error.line, true);
      msg(where(c.error.line) + esc(c.error.msg), "bad");
      return;
    }
    bi = 0; resetWorld();
    run = { prog: c.prog, lines: c.lines, gen: CB.run(c.prog, world, "py"), stepping: stepping, timer: null, over: false };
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
        if (e instanceof CB.CBError) { mark(e.line, true); finishBoard({ ok: false, msg: where(e.line) + esc(e.msg), html: true }); return; }
        throw e;
      }
      if (r.done) { finishBoard(CB.check(world, lv, bi)); return; }
      var ev = r.value;
      if (ev.k === "line") {
        mark(ev.line);
        if (me.stepping) { if (me.paused) { me.paused = false; continue; } me.paused = true; msg((view === "blocks" ? "The lit-up block" : "Line " + ev.line) + " is next. Press Step again to run it."); return; }
        me.timer = setTimeout(pump, sp[0]); return;
      }
      if (ev.k === "move") {
        placeBot(false, ev.dir);
        if (ev.chip) { var ch = root.querySelector('.cb-chip[data-k="' + ev.chip + '"]'); if (ch) ch.classList.add("got"); }
        if (me.stepping) continue;
        me.timer = setTimeout(pump, sp[1]); return;
      }
      if (ev.k === "bump") { var b = $("cbbot"); if (b) { b.dataset.dir = ev.dir; b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); spark(ev.dir, "bonk"); } continue; }
      if (ev.k === "print") { $("cbout").hidden = false; $("cboutp").textContent += ev.text + "\n"; $("cboutp").scrollTop = 1e9; continue; }
    }
  }
  function friendly(m) {   // the engine talks about lines; in Blocks talk about blocks
    if (view !== "blocks") return m;
    return m.replace(/ on line \d+/g, "").replace(/\bline \d+\b/gi, "this block");
  }
  function finishBoard(res) {
    var me = run;
    if (!me) return;
    me.over = true;
    if (!res.ok) {
      stopRun();
      // What went wrong, shown on the packet: a bonk on a firewall, a glitch on malware, a wobble at the edge
      var bot = $("cbbot"), m = String(res.msg || "");
      if (bot && /malware/i.test(m)) { bot.classList.remove("glitch"); void bot.offsetWidth; bot.classList.add("glitch"); }
      else if (bot && /firewall/i.test(m)) { bot.classList.remove("bump"); void bot.offsetWidth; bot.classList.add("bump"); spark(bot.dataset.dir, "bonk"); }
      else if (bot && /fell off/i.test(m)) { bot.classList.remove("wobble"); void bot.offsetWidth; bot.classList.add("wobble"); }
      var many = lv.boards.length > 1 ? " (board " + (bi + 1) + ")" : "";
      msg((res.html ? res.msg : esc(friendly(res.msg))) + many + ' <span class="cb-try">Change your program and press Run to try again.</span>', "bad");
      return;
    }
    mark(0);
    if (bi < lv.boards.length - 1) {
      msg("Board " + (bi + 1) + " done! Testing board " + (bi + 2) + "...", "good");
      me.timer = setTimeout(function () {
        if (run !== me) return;
        bi++; resetWorld();
        me.gen = CB.run(me.prog, world, "py"); me.over = false; me.paused = false;
        pump();
      }, 900);
      return;
    }
    stopRun();
    lightUp();
    won(me.lines);
  }
  function won(lines) {
    var s = CB.stars(lines, lv.par), old = S.done[lv.id];
    S.done[lv.id] = { s: old ? Math.max(old.s, s) : s, n: old && old.n != null ? Math.min(old.n, lines) : lines };
    save();
    if (!old || s > old.s) {
      if (account() && window.MBZA && window.MBZA.call) window.MBZA.call("POST", "/xp", { kind: "code", ref: lv.id, stars: s }).catch(function () {});
    }
    var next = LEVELS[LEVELS.indexOf(lv) + 1], what = view === "blocks" ? "block" : "line";
    msg("");
    var d = $("cbdone");
    d.hidden = false;
    d.innerHTML = '<p class="cb-yay">Delivered to the CPU!</p>' + starsHTML(s, "big") +
      "<p>You used <b>" + lines + " " + what + (lines === 1 ? "" : "s") + "</b>." + (s < 3 ? " Can you do it in " + lv.par + " or fewer for 3 stars?" : " That's the fewest. Brilliant!") + "</p>" +
      '<div class="cb-donebtns">' + (next ? '<a class="gbtn" href="#' + next.id + '">Level ' + num(next) + I.next + "</a>" : '<a class="gbtn" href="#">All levels</a>') +
      '<button type="button" class="gbtn g-ghost" id="cbagain">' + I.reset + "Try again</button></div>";
    $("cbagain").onclick = function () { resetWorld(); msg(""); };
    d.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (window.MBZFX) setTimeout(function () { var st = d.querySelector(".cb-stars"); if (st) MBZFX.burst(st, { n: 14, reach: 80, up: true }); if (s === 3) MBZFX.confetti(40); }, 700);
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
