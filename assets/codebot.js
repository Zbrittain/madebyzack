/* Code Bot: solo coding puzzles. Pupils type Python or OCR Exam Reference Language to guide Byte the robot
   to the charger. The engine (assets/codebot-engine.js) reads and runs the code; this file draws the level map,
   the board, the code box and the buttons. Levels come from content/games/codebot-levels.json (window.MBZ_CODEBOT).
   Progress is kept in this browser (localStorage "mbz-codebot"); signed-in pupils also earn Brittcoins for stars. */
(function () {
  "use strict";
  var CB = window.CodeBot, DATA = window.MBZ_CODEBOT || { tiers: [], levels: [] };
  var root = document.getElementById("cb");
  if (!CB || !root) return;
  var LEVELS = DATA.levels, TIERS = DATA.tiers;
  var KEY = "mbz-codebot";
  var LANGS = { py: "Python", ocr: "OCR Reference Language" };

  // ---- saved progress ------------------------------------------------------------------------
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; } }
  var S = load();
  S.done = S.done || {}; S.code = S.code || {}; S.lang = S.lang === "ocr" ? "ocr" : "py"; S.speed = S.speed || "normal";
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function account() { try { return JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) { return null; } }
  // Stars saved on the pupil's account count here too (another computer, for example)
  (function () {
    var u = account(), c = u && u.progress && u.progress.code;
    if (!c) return;
    Object.keys(c).forEach(function (id) { if (!S.done[id] || S.done[id].s < c[id]) S.done[id] = { s: c[id], n: (S.done[id] || {}).n }; });
  })();

  // ---- little helpers ------------------------------------------------------------------------
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function $(id) { return document.getElementById(id); }
  function pick(v) { return v && typeof v === "object" ? v[S.lang] : v; }
  function tierOf(lv) { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === lv.tier) return TIERS[i]; return TIERS[0]; }
  function numInTier(lv) { var n = 0; for (var i = 0; i < LEVELS.length; i++) { if (LEVELS[i].tier === lv.tier) n++; if (LEVELS[i] === lv) return n; } return n; }
  function codeHTML(src) { return '<pre class="cb-code">' + src.split("\n").map(function (l) { return CB.colourLine(l, S.lang); }).join("\n") + "</pre>"; }
  function md(s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>"); }

  var I = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>',
    pause: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
    step: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5l9 7-9 7z"/><path d="M18 5v14"/></svg>',
    reset: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/></svg>',
    back: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    bulb: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L5 14h6l-1 8 8-12h-6z"/></svg>',
    lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };
  // Byte the robot (our own drawing)
  function botSVG(cls) {
    return '<svg class="' + (cls || "") + '" viewBox="0 0 40 40" aria-hidden="true">' +
      '<line x1="20" y1="3" x2="20" y2="9" stroke="#1d6f61" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="3.5" r="3" fill="#ffb84d"/>' +
      '<rect x="5" y="8" width="30" height="24" rx="8" fill="#2fb39b" stroke="#1d6f61" stroke-width="2"/>' +
      '<rect x="10" y="13" width="20" height="13" rx="4" fill="#163238"/>' +
      '<g class="cb-eyes"><rect x="13" y="16" width="4" height="5" rx="2" fill="#9ff5e3"/><rect x="23" y="16" width="4" height="5" rx="2" fill="#9ff5e3"/></g>' +
      '<rect x="9" y="32" width="8" height="5" rx="2.5" fill="#345057"/><rect x="23" y="32" width="8" height="5" rx="2.5" fill="#345057"/>' +
      '<circle cx="5" cy="20" r="2.5" fill="#1d6f61"/><circle cx="35" cy="20" r="2.5" fill="#1d6f61"/></svg>';
  }
  function chipSVG() {
    return '<svg class="cb-chip" viewBox="0 0 24 24" aria-hidden="true"><g stroke="#8a5a00" stroke-width="2" stroke-linecap="round"><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></g>' +
      '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="#f2b632" stroke="#8a5a00" stroke-width="2"/><rect x="10" y="10" width="4" height="4" rx="1" fill="#8a5a00"/></svg>';
  }
  var SHAPE = {   // coloured floors also have a shape, so colour is never the only clue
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
  function langSwitch() {
    return '<div class="cb-lang" role="group" aria-label="Code language">' + Object.keys(LANGS).map(function (k) {
      return '<button type="button" data-lang="' + k + '" aria-pressed="' + (S.lang === k) + '">' + (k === "py" ? "Python" : 'OCR <span class="cb-wide">Reference Language</span><span class="cb-narrow">ERL</span>') + "</button>";
    }).join("") + "</div>";
  }
  function wireLang(after) {
    root.querySelectorAll("[data-lang]").forEach(function (b) {
      b.onclick = function () { if (S.lang === b.dataset.lang) return; S.lang = b.dataset.lang; save(); after(); };
    });
  }

  // ---- level map -------------------------------------------------------------------------------
  function nextUp() { for (var i = 0; i < LEVELS.length; i++) if (!S.done[LEVELS[i].id]) return LEVELS[i]; return null; }
  function showMap() {
    stopRun();
    var total = 0, got = 0, done = 0;
    LEVELS.forEach(function (l) { total += 3; if (S.done[l.id]) { done++; got += S.done[l.id].s; } });
    var nu = nextUp();
    var tiers = TIERS.map(function (t) {
      var units = [], byUnit = {};
      LEVELS.forEach(function (l) { if (l.tier !== t.id) return; if (!byUnit[l.unit]) { byUnit[l.unit] = []; units.push(l.unit); } byUnit[l.unit].push(l); });
      if (!units.length) return "";
      return '<section class="cb-tier" data-tier="' + t.id + '"><h2><span class="cb-tdot"></span>' + esc(t.name) + ' <span class="cb-tsay">' + esc(t.say) + "</span></h2>" +
        units.map(function (u) {
          return '<h3>' + esc(u) + '</h3><ul class="cb-lvls">' + byUnit[u].map(function (l) {
            var d = S.done[l.id];
            return '<li><a class="cb-lvl' + (d ? " done" : "") + (l === nu ? " next" : "") + '" href="#' + l.id + '">' +
              '<span class="cb-ln">' + numInTier(l) + '</span><span class="cb-lname">' + esc(l.name) + "</span>" +
              (d ? starsHTML(d.s, "sm") : l === nu ? '<span class="cb-nextup">Next up</span>' : '<span class="cb-new">Not tried</span>') + "</a></li>";
          }).join("") + "</ul>";
        }).join("") + "</section>";
    }).join("");
    root.innerHTML = '<section class="cb-hero">' + botSVG("cb-herobot") + '<div><h1>Code Bot</h1><p class="cb-lede">Type real code to guide Byte the robot to the charger. Start with simple commands, then loops, if, variables and functions.</p>' +
      '<div class="cb-herorow">' + langSwitch() + '<p class="cb-prog"><b>' + done + "</b> of " + LEVELS.length + " levels done · <b>" + got + "</b> of " + total + " stars</p></div>" +
      (nu ? '<a class="cb-btn" href="#' + nu.id + '">' + I.play + (done ? "Carry on: " : "Start: ") + esc(nu.name) + "</a>" : '<p class="cb-alldone">You have finished every level. Can you get 3 stars on all of them?</p>') +
      "</div></section>" + tiers +
      '<p class="cb-foot">More levels are on the way. Your progress is saved on this computer' + (account() ? " and on your account." : ". Sign in to earn Brittcoins for your stars.") + "</p>";
    wireLang(showMap);
    document.title = "Code Bot · MadeByZack";
  }

  // ---- one level -------------------------------------------------------------------------------
  var lv = null, bi = 0, world = null, run = null, ed = null, tile = 40;
  function codeKey() { return lv.id + "|" + S.lang; }
  function starter() { var st = lv.start && lv.start[S.lang]; return st != null ? st : ""; }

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

  function showLevel(id) {
    stopRun();
    lv = LEVELS.filter(function (l) { return l.id === id; })[0];
    if (!lv) { location.hash = ""; return; }
    bi = 0;
    var t = tierOf(lv), idx = LEVELS.indexOf(lv), prev = LEVELS[idx - 1], next = LEVELS[idx + 1];
    var learn = lv.learn || {}, say = learn[S.lang + "_say"] || learn.say || "";
    var code = S.code[codeKey()];
    if (code == null) code = starter();
    var boards = lv.boards.length > 1 ? '<div class="cb-boards" role="group" aria-label="Boards">' + lv.boards.map(function (b, i) {
      return '<button type="button" data-b="' + i + '" aria-pressed="' + (i === 0) + '">Board ' + (i + 1) + "</button>";
    }).join("") + "</div>" : "";
    root.innerHTML =
      '<div class="cb-bar"><a class="cb-btn ghost" href="#">' + I.back + "Levels</a>" +
        '<p class="cb-title" data-tier="' + t.id + '"><span class="cb-tname">' + esc(t.name) + " " + numInTier(lv) + "</span> " + esc(lv.name) + "</p>" + langSwitch() + "</div>" +
      '<div class="cb-play" data-tier="' + t.id + '">' +
        '<div class="cb-left">' +
          '<div class="cb-goal"><b>Goal</b> ' + esc(lv.goal) + "</div>" + boards +
          '<div class="cb-boardwrap" id="cbwrap"><div class="cb-board" id="cbboard"></div></div>' +
          '<div class="cb-msg" id="cbmsg" role="status" aria-live="polite"></div>' +
          '<div class="cb-done" id="cbdone" hidden></div>' +
        "</div>" +
        '<div class="cb-right">' +
          (say ? '<details class="cb-learn" open><summary>' + I.bulb + 'New idea</summary><p>' + md(say) + "</p>" + (learn[S.lang] ? codeHTML(learn[S.lang]) : "") + "</details>" : "") +
          '<div class="cb-cmds" aria-label="Add code">' + (lv.cmds || []).map(function (k) {
            return '<button type="button" data-snip="' + k + '"><code>' + esc(snipLabel(k)) + "</code></button>";
          }).join("") + "</div>" +
          '<div class="cb-ed" id="cbed"><div class="cb-edin"><div class="cb-lines" id="cblines" aria-hidden="true"></div>' +
            '<textarea id="cbta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Your ' + LANGS[S.lang] + ' code. Tab adds spaces. Press Escape then Tab to leave."></textarea></div></div>' +
          '<div class="cb-run">' +
            '<button type="button" class="cb-btn go" id="cbgo">' + I.play + "Run</button>" +
            '<button type="button" class="cb-btn ghost" id="cbstep">' + I.step + "Step</button>" +
            '<button type="button" class="cb-btn ghost" id="cbreset">' + I.reset + "Reset</button>" +
            '<label class="cb-speed">Speed <select id="cbspeed"><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>' +
          "</div>" +
          '<p class="cb-count" id="cbcount"></p>' +
          '<div class="cb-out" id="cbout" hidden><b>Printed</b><pre id="cboutp"></pre></div>' +
          '<div class="cb-hints" id="cbhints"></div>' +
          '<div class="cb-nav">' + (prev ? '<a class="cb-btn ghost" href="#' + prev.id + '">' + I.back + "Previous</a>" : "<span></span>") +
            (next ? '<a class="cb-btn ghost" href="#' + next.id + '">Next level' + I.next + "</a>" : "") + "</div>" +
        "</div>" +
      "</div>";
    document.title = lv.name + " · Code Bot · MadeByZack";
    wireLang(function () { showLevel(lv.id); });
    root.querySelectorAll("[data-b]").forEach(function (b) {
      b.onclick = function () { if (run) return; bi = +b.dataset.b; resetWorld(); };
    });
    root.querySelectorAll("[data-snip]").forEach(function (b) { b.onclick = function () { insertSnip(b.dataset.snip); }; });
    $("cbgo").onclick = function () { go(false); };
    $("cbstep").onclick = function () { go(true); };
    $("cbreset").onclick = function () { stopRun(); resetWorld(); msg(""); };
    var sp = $("cbspeed"); sp.value = S.speed; sp.onchange = function () { S.speed = sp.value; save(); };
    setupEditor(code);
    hints(0);
    resetWorld();
    window.scrollTo(0, 0);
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
    var avail = Math.max(200, wrap.clientWidth - 16);
    tile = Math.max(26, Math.min(64, Math.floor(avail / world.w)));
    box.style.width = tile * world.w + "px"; box.style.height = tile * world.h + "px";
    box.style.setProperty("--t", tile + "px");
    var h = "";
    for (var y = 0; y < world.h; y++) for (var x = 0; x < world.w; x++) {
      var c = world.at(x, y), cls = "cb-t", inner = "";
      if (c === " ") continue;
      if (c === "#") cls += " wall";
      else {
        cls += " floor";
        if (CNAME[c]) { cls += " col-" + c; inner = SHAPE[c]; }
        if (/[0-9]/.test(c)) { cls += " sign"; inner = "<b>" + c + "</b>"; }
        if (c === "G") { cls += " goal"; inner = I.bolt; }
        if (world.chips[x + "," + y]) inner += chipSVG().replace('class="cb-chip"', 'class="cb-chip" data-k="' + x + "," + y + '"');
      }
      h += '<div class="' + cls + '" style="left:' + x * tile + "px;top:" + y * tile + 'px">' + inner + "</div>";
    }
    h += '<div class="cb-bot" id="cbbot">' + botSVG() + "</div>";
    box.innerHTML = h;
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", describe());
    placeBot(true);
  }
  function describe() {
    var g = world.goal, b = world.bot, s = "Board " + world.w + " squares wide and " + world.h + " tall. Byte is at column " + (b.x + 1) + ", row " + (b.y + 1) + ".";
    if (g) s += " The charger is at column " + (g.x + 1) + ", row " + (g.y + 1) + ".";
    if (world.chipCount) s += " There " + (world.chipCount === 1 ? "is 1 chip" : "are " + world.chipCount + " chips") + " to collect.";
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
  }
  window.addEventListener("resize", function () { if (lv && world && $("cbboard")) { drawBoard(); } });

  // ---- the code box ------------------------------------------------------------------------------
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
      timer = setTimeout(function () { S.code[codeKey()] = ta.value; save(); }, 300);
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
        if (S.lang === "py" ? /:\s*(#.*)?$/.test(t) : /^(if|elseif|else|while|for|do|procedure|function)\b/i.test(t) && !/^(endif|endwhile|endprocedure|endfunction)/i.test(t)) ind += "    ";
        insert("\n" + ind);
      }
      if (ev.key === "Backspace" && ta.selectionStart === ta.selectionEnd) {
        var v2 = ta.value, p2 = ta.selectionStart, ls2 = v2.lastIndexOf("\n", p2 - 1) + 1, before = v2.slice(ls2, p2);
        if (before.length >= 4 && /^ +$/.test(before)) {
          ev.preventDefault();
          var cut = before.length % 4 || 4;
          ta.setRangeText("", p2 - cut, p2, "end");
          ta.dispatchEvent(new Event("input"));
        }
      }
    });
  }
  function insert(text) {
    var ta = ed, s = ta.selectionStart;
    ta.setRangeText(text, s, ta.selectionEnd, "end");
    ta.dispatchEvent(new Event("input"));
  }
  function outdent() {
    var ta = ed, v = ta.value, p = ta.selectionStart, ls = v.lastIndexOf("\n", p - 1) + 1;
    var m = /^ {1,4}/.exec(v.slice(ls));
    if (m) { ta.setRangeText("", ls, ls + m[0].length, "end"); ta.selectionStart = ta.selectionEnd = Math.max(ls, p - m[0].length); ta.dispatchEvent(new Event("input")); }
  }
  function insertSnip(k) {
    var ta = ed, v = ta.value, s = ta.selectionStart, txt = snipText(k), inline = SNIP[k][2];
    if (document.activeElement !== ta && !ta.dataset.touched) s = v.length;   // not clicked in yet: add to the end
    if (inline) {
      ta.focus();
      ta.setSelectionRange(s, ta.selectionEnd < s ? s : ta.selectionEnd);
      insertAt(txt, s, ta.selectionEnd);
      return;
    }
    var ls = v.lastIndexOf("\n", s - 1) + 1, le = v.indexOf("\n", s); if (le < 0) le = v.length;
    var line = v.slice(ls, le), ind = /^\s*/.exec(line)[0];
    var body = txt.split("\n").map(function (l, i) { return (i ? ind : "") + l; }).join("\n");
    var at, text;
    if (line.trim() === "") { at = ls; text = ind + body; ta.setSelectionRange(ls, le); insertAt(text, ls, le); }
    else { at = le; text = "\n" + ind + body; insertAt(text, le, le); }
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
    var src = ed.value, lines = src.split("\n");
    $("cblines").innerHTML = lines.map(function (l, i) {
      var n = i + 1;
      return '<div class="cb-l' + (n === marked ? " on" : "") + (n === errLine ? " err" : "") + '" data-n="' + n + '">' + (CB.colourLine(l, S.lang) || " ") + "</div>";
    }).join("") + '<div class="cb-l" data-n="">&nbsp;</div>';
    var n = CB.countLines(src, S.lang);
    $("cbcount").innerHTML = (n == null ? "" : "Your code: <b>" + n + " line" + (n === 1 ? "" : "s") + "</b> · ") + starsHTML(3, "sm") + " for " + lv.par + " line" + (lv.par === 1 ? "" : "s") + " or fewer" +
      (S.lang === "ocr" ? ' <span class="cb-note">(end lines like next and endif don\'t count)</span>' : "");
  }
  function mark(n, err) {
    marked = err ? 0 : n; errLine = err ? n : 0;
    root.querySelectorAll(".cb-l.on, .cb-l.err").forEach(function (d) { d.classList.remove("on", "err"); });
    var d = root.querySelector('.cb-l[data-n="' + n + '"]');
    if (d && n) {
      d.classList.add(err ? "err" : "on");
      var box = $("cbed"), top = d.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) box.scrollTop = top - 40;
    }
  }
  function msg(text, kind) {
    var m = $("cbmsg");
    m.className = "cb-msg" + (kind ? " " + kind : "");
    m.innerHTML = text;
  }
  function hints(shown) {
    var box = $("cbhints"), list = lv.hints || [];
    var h = list.slice(0, shown).map(function (x, i) {
      var t = pick(x);
      return '<div class="cb-hint"><b>Hint ' + (i + 1) + "</b>" + (/\n|\(\)/.test(t) && !/[.?!]$/.test(t) ? codeHTML(t) : "<p>" + md(t) + "</p>") + "</div>";
    }).join("");
    if (shown < list.length) h += '<button type="button" class="cb-btn ghost" id="cbhint">' + I.bulb + (shown ? "Another hint" : "Need a hint?") + "</button>";
    box.innerHTML = h;
    var b = $("cbhint"); if (b) b.onclick = function () { hints(shown + 1); };
  }

  // ---- running the code --------------------------------------------------------------------------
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
    var c = CB.compile(ed.value, S.lang, lv);
    if (c.error) {
      resetWorld();
      mark(c.error.line, true);
      msg("<b>Line " + c.error.line + ":</b> " + esc(c.error.msg), "bad");
      return;
    }
    bi = 0; resetWorld();
    run = { prog: c.prog, lines: c.lines, gen: CB.run(c.prog, world, S.lang), stepping: stepping, timer: null, over: false };
    root.classList.add("cb-running");
    if (!stepping) $("cbgo").innerHTML = I.pause + "Pause";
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
        if (e instanceof CB.Stop) { finishBoard({ ok: false, msg: e.msg, bump: e.kind === "bump" }); return; }
        if (e instanceof CB.CBError) { mark(e.line, true); finishBoard({ ok: false, msg: "<b>Line " + e.line + ":</b> " + esc(e.msg), html: true }); return; }
        throw e;
      }
      if (r.done) { finishBoard(CB.check(world, lv, bi)); return; }
      var ev = r.value;
      if (ev.k === "line") {
        mark(ev.line);
        if (me.stepping) { if (me.paused) { me.paused = false; continue; } me.paused = true; msg("Line " + ev.line + " is next. Press Step again to run it."); return; }
        me.timer = setTimeout(pump, sp[0]); return;
      }
      if (ev.k === "move") {
        placeBot(false, ev.dir);
        if (ev.chip) { var ch = root.querySelector('.cb-chip[data-k="' + ev.chip + '"]'); if (ch) ch.classList.add("got"); }
        if (me.stepping) continue;
        me.timer = setTimeout(pump, sp[1]); return;
      }
      if (ev.k === "bump") {
        var b = $("cbbot"); if (b) { b.dataset.dir = ev.dir; b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
        continue;
      }
      if (ev.k === "print") {
        $("cbout").hidden = false; $("cboutp").textContent += ev.text + "\n"; $("cboutp").scrollTop = 1e9;
        continue;
      }
    }
  }
  function finishBoard(res) {
    var me = run;
    if (!me) return;
    me.over = true;
    if (!res.ok) {
      stopRun();
      var many = lv.boards.length > 1 ? " (board " + (bi + 1) + ")" : "";
      msg((res.html ? res.msg : esc(res.msg)) + many + ' <span class="cb-try">Change your code and press Run to try again.</span>', "bad");
      return;
    }
    mark(0);
    if (bi < lv.boards.length - 1) {
      msg("Board " + (bi + 1) + " done! Testing board " + (bi + 2) + "...", "good");
      me.timer = setTimeout(function () {
        if (run !== me) return;
        bi++; resetWorld();
        me.gen = CB.run(me.prog, world, S.lang); me.over = false; me.paused = false;
        pump();
      }, 900);
      return;
    }
    stopRun();
    won(me.lines);
  }
  function won(lines) {
    var s = CB.stars(lines, lv.par), old = S.done[lv.id], best = old ? Math.max(old.s, s) : s;
    S.done[lv.id] = { s: best, n: old && old.n != null ? Math.min(old.n, lines) : lines };
    save();
    if (!old || s > old.s) {
      var u = account();
      if (u && window.MBZA && window.MBZA.call) window.MBZA.call("POST", "/xp", { kind: "code", ref: lv.id, stars: s }).catch(function () {});
    }
    var next = LEVELS[LEVELS.indexOf(lv) + 1];
    msg("");
    var d = $("cbdone");
    d.hidden = false;
    d.innerHTML = '<p class="cb-yay">Level complete!</p>' + starsHTML(s, "big") +
      "<p>You used <b>" + lines + " line" + (lines === 1 ? "" : "s") + "</b>." + (s < 3 ? " Can you do it in " + lv.par + " or fewer for 3 stars?" : " That's the fewest. Brilliant!") + "</p>" +
      '<div class="cb-donebtns">' + (next ? '<a class="cb-btn go" href="#' + next.id + '">Next level' + I.next + "</a>" : '<a class="cb-btn go" href="#">All levels</a>') +
      '<button type="button" class="cb-btn ghost" id="cbagain">' + I.reset + "Try again</button></div>";
    $("cbagain").onclick = function () { resetWorld(); msg(""); ed.focus(); };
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
