/* Type Trek (/type/, Zack 2026-12-09): learn to type, from finding the keys to touch typing.
   Menu (design A): Lessons, Typing tests, Games. Pages are in the address after # (#lessons, #lesson/h1, #tests, #games,
   #game/rain) so the browser's Back button works.
   Progress is kept in this browser (localStorage "mbz-type"). Signed in, it is also saved to the account (GET/POST /typing)
   and the two copies are merged (best of each), so it follows the pupil to another computer.
   Lessons: content/typing/lessons.json. Text: assets/typing/data.json (build.py build_typing). Shared parts: typekit.js.
   Games: typegames.js (window.MBZ_TG). */
(function () {
  var root = document.getElementById("tt");
  if (!root || !window.MBZ_TK) return;
  var C = window.MBZ_TYPE || {}, TK = window.MBZ_TK, esc = TK.esc;
  var I = C.ico || {};
  function ic(p) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>"; }
  var ICO = {
    key: I.keyboard || "", book: I.book || "", play: I.play || "", clock: I.clock || "", back: I.arrowleft || "", print: I.printer || "", lock: I.lock || "",
    star: ic('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    check: ic('<path d="M5 12l5 5 9-10"/>'),
    speak: ic('<path d="M4 9v6h4l5 4V5L8 9H4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>'),
    again: ic('<path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/>'),
    trophy: ic('<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 3M16 6h3a3 3 0 01-3 3M12 13v4M8 20h8M9 17h6"/>'),
    eye: I.eye || "", eyeoff: I.eyeoff || "",
    full: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')
  };
  var D = null, UNITS = [], LESSONS = [], BYID = {};

  // ---- progress -------------------------------------------------------------------------------------------
  var KEY = "mbz-type";
  function blank() { return { v: 1, at: 0, les: {}, tests: [], best: {}, medal: {}, daily: { last: "", streak: 0 }, games: {}, ride: 0, bad: {} }; }
  function load() { try { var p = JSON.parse(localStorage.getItem(KEY) || "null"); return p && p.v ? Object.assign(blank(), p) : blank(); } catch (e) { return blank(); } }
  var P = load();
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dayBefore(s) { var d = new Date(s + "T12:00:00"); d.setDate(d.getDate() - 1); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  // Both copies merged: the best of each (more stars, faster tests, longer streak)
  function merge(a, b) {
    var o = blank(); a = Object.assign(blank(), a || {}); b = Object.assign(blank(), b || {});
    [a.les, b.les].forEach(function (m) { Object.keys(m).forEach(function (k) { o.les[k] = Math.max(o.les[k] || 0, m[k] || 0); }); });
    [a.medal, b.medal].forEach(function (m) { Object.keys(m).forEach(function (k) { o.medal[k] = Math.max(o.medal[k] || 0, m[k] || 0); }); });
    [a.games, b.games].forEach(function (m) { Object.keys(m).forEach(function (k) { o.games[k] = Math.max(o.games[k] || 0, m[k] || 0); }); });
    [a.best, b.best].forEach(function (m) { Object.keys(m).forEach(function (k) { if (!o.best[k] || (m[k].wpm || 0) > o.best[k].wpm) o.best[k] = m[k]; }); });
    var seen = {};
    o.tests = a.tests.concat(b.tests).filter(function (t) { var k = t.at; if (seen[k]) return false; seen[k] = 1; return true; }).sort(function (x, y) { return x.at - y.at; }).slice(-40);
    o.daily = (a.daily.last || "") >= (b.daily.last || "") ? a.daily : b.daily;
    var newer = (a.at || 0) >= (b.at || 0) ? a : b;
    o.ride = newer.ride || 0; o.bad = newer.bad || {}; o.at = Math.max(a.at || 0, b.at || 0);
    return o;
  }
  var acct = {
    on: function () { return !!(window.MBZA && MBZA.load && MBZA.load("mbz-session")); },
    t: null,
    push: function () {
      if (!acct.on()) return;
      clearTimeout(acct.t);
      acct.t = setTimeout(function () { MBZA.call("POST", "/typing", { typing: P }).catch(function () {}); }, 2000);
    },
    pull: function () {
      if (!acct.on()) return Promise.resolve(false);
      return MBZA.call("GET", "/typing").then(function (j) {
        if (j && j.typing && typeof j.typing === "object") { P = merge(P, j.typing); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} return true; }
        return false;
      }, function () { return false; });
    }
  };
  function save() { P.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} acct.push(); }

  // ---- what the pupil knows ------------------------------------------------------------------------------
  // Letters taught by the drill lessons they've finished (the games only use these)
  function learnedKeys() {
    var k = "";
    LESSONS.forEach(function (l) { if (l.kind === "drill" && P.les[l.id]) k += l["new"]; });
    return k;
  }
  // Every letter taught up to and including this lesson (in course order): for the lesson's own lines
  function keysUpTo(id) {
    var k = "";
    for (var i = 0; i < LESSONS.length; i++) { if (LESSONS[i].kind === "drill") k += LESSONS[i]["new"]; if (LESSONS[i].id === id) break; }
    return k;
  }
  function nextLesson() { for (var i = 0; i < LESSONS.length; i++) if (!P.les[LESSONS[i].id]) return LESSONS[i]; return null; }
  function starsTotal() { return Object.keys(P.les).reduce(function (a, k) { return a + (P.les[k] || 0); }, 0); }
  function bestWpm() { return Object.keys(P.best).reduce(function (a, k) { return Math.max(a, P.best[k].wpm || 0); }, 0); }
  function streak() { var d = P.daily || {}; return d.last === today() || d.last === dayBefore(today()) ? d.streak || 0 : 0; }
  function stars(n, of) { of = of || 3; var s = ""; for (var i = 0; i < of; i++) s += '<span class="' + (i < n ? "" : "off") + '">★</span>'; return '<span class="tt-stars" aria-label="' + n + ' of ' + of + ' stars">' + s + "</span>"; }

  // ---- medals for typing tests ------------------------------------------------------------------------------
  var MEDALS = [["Bronze", 12, "#b87333"], ["Silver", 20, "#8a8fa0"], ["Gold", 30, "#c99a06"], ["Diamond", 40, "#3b82c4"]];
  var MIN_ACC = 90;
  function medalFor(wpm, acc) { var m = 0; if (acc >= MIN_ACC) MEDALS.forEach(function (x, i) { if (wpm >= x[1]) m = i + 1; }); return m; }

  // ---- screens ---------------------------------------------------------------------------------------------
  var stopNow = null;   // the current screen's clean-up (key listeners, timers)
  // Every screen gets the same top row as the other games on the site: Back on the left (if the screen has one),
  // Full screen on the right (same icon and button as the hosted games; it makes the whole Type Trek box full screen).
  function fsLabel() { return document.fullscreenElement ? ICO.full + "Exit full screen" : ICO.full + "Full screen"; }
  function draw(html) {
    if (stopNow) { try { stopNow(); } catch (e) {} stopNow = null; }
    if (window.MBZ_TG && MBZ_TG.stop) MBZ_TG.stop();
    var back = "";
    if (html.indexOf('<a class="gbtn g-ghost g-small tt-back"') === 0) { var e = html.indexOf("</a>") + 4; back = html.slice(0, e); html = html.slice(e); }
    var fs = root.requestFullscreen && document.fullscreenEnabled !== false ? '<button type="button" class="gbtn g-ghost g-small" id="tt-fs">' + fsLabel() + "</button>" : "";
    root.innerHTML = '<div class="tt-toprow">' + back + '<span style="flex:1"></span>' + fs + "</div>" + html;
    var b = root.querySelector("#tt-fs");
    if (b) b.onclick = function () { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); else root.requestFullscreen().catch(function () {}); b.blur(); };
  }
  document.addEventListener("fullscreenchange", function () { var b = root.querySelector("#tt-fs"); if (b) b.innerHTML = fsLabel(); });
  function go(h) { if (location.hash === "#" + h) route(); else location.hash = h; }
  function backBtn(to, label) { return '<a class="gbtn g-ghost g-small tt-back" href="#' + to + '">' + ICO.back + esc(label || "Back") + "</a>"; }
  function legend() { return '<div class="tt-legend">' + TK.FINGERS.slice(0, 8).map(function (f, i) { return '<span><span class="tt-fing" style="background:' + TK.FCOL[i] + '"></span>' + f.replace(" finger", "") + "</span>"; }).join("") + "</div>"; }
  function fingerLine(id) { var f = TK.finger(id); return '<span class="tt-fing" style="background:' + TK.FCOL[f] + '"></span>Use your <b>' + TK.FINGERS[f] + "</b>"; }

  function home() {
    var nx = nextLesson(), done = Object.keys(P.les).filter(function (k) { return P.les[k]; }).length;
    var lk = learnedKeys(), bw = bestWpm(), md = 0;
    Object.keys(P.medal).forEach(function (k) { md = Math.max(md, P.medal[k]); });
    var dailyDone = P.daily.last === today();
    var nGames = window.MBZ_TG ? MBZ_TG.list.length : 0;
    draw('<div class="tt-top"><div class="tt-brand"><span class="tt-logo">' + ICO.key + '</span><div><h1>Type Trek</h1><p class="gm">From finding the keys to typing without looking</p></div></div>' +
      '<div class="tt-pills"><span class="tt-pill"><b>' + streak() + "</b> day streak</span>" + '<span class="tt-pill"><b>' + starsTotal() + "</b> stars</span>" +
      '<span class="tt-pill">Best <b>' + bw + "</b> wpm</span></div></div>" +
      '<div class="tt-three">' +
      '<div class="tt-door"><div class="tt-art tt-a1">' + TK.kb({ small: true, noArrows: true, learned: lk || "fj", fingers: true, next: nx && nx["new"] ? nx["new"][0] : "" }) + "</div>" +
      '<div class="tt-in"><h2>Lessons</h2><p class="gm">Find the keys, learn shortcuts, then touch type. The keyboard shows you where.</p>' +
      '<p class="tt-stat">' + (nx ? "Lesson " + (LESSONS.indexOf(nx) + 1) + " of " + LESSONS.length + ": " + esc(nx.name) : "Every lesson done!") + "</p>" +
      '<div class="tt-dbtns"><a class="gbtn" href="#' + (nx ? "lesson/" + nx.id : "lessons") + '">' + (done ? "Carry on" : "Start") + "</a>" +
      '<a class="gbtn g-ghost" href="#lessons">All ' + LESSONS.length + " lessons</a></div></div></div>" +
      '<div class="tt-door"><div class="tt-art tt-a2">' + testArt() + "</div>" +
      '<div class="tt-in"><h2>Typing tests</h2><p class="gm">Type a block of text on a topic. Pick the level, and a time or word limit. Earn medals.</p>' +
      '<p class="tt-stat">' + (bw ? "Best: " + bw + " wpm" + (md ? " · " + MEDALS[md - 1][0] + " medal" : "") : "No tests yet") + (dailyDone ? " · Daily test done" : "") + "</p>" +
      '<div class="tt-dbtns"><a class="gbtn" href="#tests">Take a test</a>' + (dailyDone ? '<a class="gbtn g-ghost" href="#tests">All tests</a>' : '<a class="gbtn g-ghost" href="#daily">Daily test</a>') + "</div></div></div>" +
      '<div class="tt-door"><div class="tt-art tt-a3">' + (window.MBZ_TG ? MBZ_TG.doorArt() : "") + "</div>" +
      '<div class="tt-in"><h2>Games</h2><p class="gm">Racing, zombies, fruit slicing and more. They use the keys you have learned.</p>' +
      '<p class="tt-stat">' + nGames + " games</p>" +
      '<div class="tt-dbtns"><a class="gbtn" href="#games">Play</a><a class="gbtn g-ghost" href="/play/host/?race">Class race</a></div></div></div>' +
      "</div>" +
      '<p class="gm g-small">' + (acct.on() ? "Your progress saves to your account." : "Your progress saves on this computer. Signed in, it saves to your account too.") + "</p>");
  }
  function testArt() {
    return '<svg viewBox="0 0 220 120" width="220" aria-hidden="true"><circle cx="50" cy="64" r="36" fill="#fff" stroke="#0b7f7f" stroke-width="6"/><path d="M50 64V40M50 64l14 10" stroke="#0b7f7f" stroke-width="6" stroke-linecap="round"/><rect x="42" y="18" width="16" height="8" rx="3" fill="#0b7f7f"/>' +
      '<rect x="104" y="36" width="96" height="10" rx="5" fill="#0fa3a3"/><rect x="104" y="56" width="96" height="10" rx="5" fill="#0fa3a3"/><rect x="104" y="76" width="60" height="10" rx="5" fill="#8fd6d2"/><rect x="104" y="96" width="84" height="10" rx="5" fill="#cfedec"/></svg>';
  }

  // ---- lessons list ------------------------------------------------------------------------------------------
  var openUnit = null;
  function lessonsList() {
    var nx = nextLesson();
    if (openUnit == null) openUnit = nx ? UNITS.indexOf(nx.unit) : 0;
    var u = UNITS[openUnit];
    var units = UNITS.map(function (un, i) {
      var got = un.lessons.filter(function (l) { return P.les[l.id]; }).length, all = got === un.lessons.length;
      return '<button type="button" class="tt-unit" data-u="' + i + '" aria-pressed="' + (i === openUnit) + '"><span class="tt-n' + (all ? " done" : "") + '">' + (all ? ICO.check : i + 1) + "</span>" +
        "<span>" + esc(un.name) + '</span><span class="tt-prog">' + got + "/" + un.lessons.length + "</span></button>";
    }).join("");
    var cards = u.lessons.map(function (l) {
      var s = P.les[l.id] || 0;
      return '<a class="tt-lesson' + (nx === l ? " next" : "") + '" href="#lesson/' + l.id + '"><b>' + esc(l.name) + "</b>" +
        '<span class="gm g-small">' + esc(lessonWhat(l)) + "</span>" + (s ? stars(s) : nx === l ? '<span class="tt-stat">Start here</span>' : "") + "</a>";
    }).join("");
    var done = Object.keys(P.les).filter(function (k) { return P.les[k]; }).length;
    draw(backBtn("", "Type Trek") + '<div class="tt-h"><div><h1>Lessons</h1><p class="gm">' + UNITS.length + " units, " + LESSONS.length + " short lessons. Each one takes 3 to 5 minutes.</p></div><b>" + done + " of " + LESSONS.length + " done</b></div>" +
      '<div class="tt-two"><div class="gcard tt-units">' + units + "</div>" +
      '<div style="display:flex;flex-direction:column;gap:14px;min-width:0"><div class="gcard"><p class="g-lbl">Unit ' + (openUnit + 1) + "</p><h2 style=\"margin-bottom:12px\">" + esc(u.name) + '</h2><div class="tt-lgrid">' + cards + "</div></div>" +
      '<div class="gcard tt-kbwrap">' + TK.kb({ fingers: true, learned: learnedKeys() || null }) + legend() + '<p class="gm g-small">Each colour is a finger. Keys you have learned are filled in.</p></div></div></div>');
    root.querySelectorAll("[data-u]").forEach(function (b) { b.onclick = function () { openUnit = +b.getAttribute("data-u"); lessonsList(); }; });
  }
  function lessonWhat(l) {
    if (l.kind === "drill") return "New keys: " + l["new"].toUpperCase().split("").join(" ");
    if (l.kind === "find") return "Find the keys";
    if (l.kind === "combo") return l.keys.map(function (k) { return "Ctrl + " + k[0].toUpperCase(); }).join(", ");
    if (l.kind === "show") return "Try it yourself";
    if (l.kind === "words") return "Real words";
    return "Type the text";
  }

  // ---- one lesson ------------------------------------------------------------------------------------------
  function lesson(id) {
    var l = BYID[id];
    if (!l) return go("lessons");
    openUnit = UNITS.indexOf(l.unit);
    var newKeys = l.kind === "drill" ? l["new"].split("") : l.kind === "find" ? l.keys.split(" ").filter(function (k, i, a) { return a.indexOf(k) === i; }) : [];
    var lit = newKeys.map(function (k) { return k === "shift" ? "shift-l" : k; });
    if (newKeys.indexOf("shift") >= 0) lit.push("shift-r");
    var say = (l.say || []).concat(l.kind === "drill" ? newKeys.map(function (k) { return k.toUpperCase() + ": your " + TK.FINGERS[TK.finger(k)] + "."; }) : []);
    if (l.kind === "show") return showLesson(l);
    draw(backBtn("lessons", "All lessons") + '<div class="tt-h"><div><p class="g-lbl">' + esc(l.unit.name) + " · lesson " + (l.unit.lessons.indexOf(l) + 1) + " of " + l.unit.lessons.length + "</p><h1>" + esc(l.name) + "</h1></div>" +
      '<button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speak + "Read to me</button></div>" +
      '<div class="gcard tt-say">' + say.map(function (s, i) { return '<div class="tt-step"><span class="tt-num">' + (i + 1) + "</span><span>" + esc(s) + "</span></div>"; }).join("") + "</div>" +
      (l.hide ? "" : '<div class="gcard tt-kbwrap">' + TK.kb({ fingers: true, lit: lit, combo: l.kind === "combo" ? ["ctrl-l"] : [] }) + legend() + "</div>") +
      '<div class="tt-row"><button type="button" class="gbtn" id="go">' + ICO.play + 'Start</button><span class="gm g-small">or press Enter</span></div>');
    root.querySelector("#say").onclick = function () { TK.say(say.join(" ")); };
    var start = function () { practise(l); };
    root.querySelector("#go").onclick = start;
    var k = function (e) { if (e.key === "Enter") { e.preventDefault(); start(); } };
    document.addEventListener("keydown", k);
    stopNow = function () { document.removeEventListener("keydown", k); };
  }
  function showLesson(l) {
    var i = 0;
    function step() {
      var s = l.steps[i];
      draw(backBtn("lessons", "All lessons") + '<div class="tt-h"><div><p class="g-lbl">' + esc(l.unit.name) + "</p><h1>" + esc(l.name) + "</h1></div>" +
        '<button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speak + "Read to me</button></div>" +
        bar(l.steps.length, i) +
        '<div class="gcard tt-step" style="font-size:1.35rem"><span class="tt-num">' + (i + 1) + "</span><span>" + esc(s[0]) + "</span></div>" +
        (s[1] && s[1].length ? '<div class="gcard tt-kbwrap">' + TK.kb({ combo: s[1] }) + "</div>" : "") +
        '<div class="tt-row"><button type="button" class="gbtn" id="nx">' + ICO.check + (i + 1 < l.steps.length ? "Done, next" : "Finish") + "</button></div>");
      root.querySelector("#say").onclick = function () { TK.say(s[0]); };
      root.querySelector("#nx").onclick = function () { i++; if (i < l.steps.length) step(); else finish(l, { acc: 100, wpm: 0, right: 1, wrong: 0, bad: {} }, 3); };
    }
    step();
  }
  function bar(n, at) { var s = ""; for (var i = 0; i < n; i++) s += "<i" + (i < at ? ' class="done"' : i === at ? ' class="on"' : "") + "></i>"; return '<div class="tt-bar" aria-hidden="true">' + s + "</div>"; }
  // The lines a lesson is typed in
  function linesFor(l) {
    if (l.kind === "type") return [l.text];
    if (l.kind === "pack") {
      var t = TK.passage({ pack: l.pack, level: l.level, words: l.words, seed: l.id });
      if (l.pack === "py" || l.pack === "html") t = t.split("\n").slice(0, 8).join("\n");
      return [t];
    }
    if (l.kind === "words") {
      var keys = l.all ? "" : keysUpTo(l.id);
      return [TK.wordLine(keys, l.n || 25, l.id + Date.now(), l.min || 2, l.max || 7)];
    }
    if (l.kind === "drill") {
      var r = TK.rng(l.id + Date.now()), nk = l["new"].split(""), all = keysUpTo(l.id);
      var a = [], b = [];
      for (var i = 0; i < 10; i++) { var x = nk[Math.floor(r() * nk.length)], y = nk[Math.floor(r() * nk.length)]; a.push(x + y + (r() < 0.5 ? x : y)); }
      for (i = 0; i < 9; i++) { var w = ""; var len = 3 + Math.floor(r() * 2); for (var j = 0; j < len; j++) w += r() < 0.5 ? nk[Math.floor(r() * nk.length)] : all[Math.floor(r() * all.length)]; b.push(w); }
      var lines = [a.join(" "), b.join(" ")];
      if (TK.wordsFrom(all, 2, 7).length >= 6) lines.push(TK.wordLine(all, 10, l.id + "w" + Date.now(), 2, 6));
      return lines;
    }
    return [];
  }
  function practise(l) {
    if (l.kind === "find") return findKeys(l);
    if (l.kind === "combo") return combos(l);
    var lines = linesFor(l), part = 0, total = { right: 0, wrong: 0, ms: 0, bad: {} };
    function one() {
      draw('<div class="tt-h"><div><p class="g-lbl">' + esc(l.name) + "</p></div>" + '<button type="button" class="gbtn g-ghost g-small" id="quit">Stop</button></div>' +
        (lines.length > 1 ? bar(lines.length, part) : "") +
        '<div id="ty"></div><p class="tt-hint" id="hint"></p>' +
        (l.hide ? '<p class="gm" style="text-align:center">' + ICO.eyeoff + " Eyes on the screen. No keyboard picture this time.</p>" : '<div class="tt-kbwrap" id="kbw">' + TK.kb({ fingers: true }) + "</div>"));
      root.querySelector("#quit").onclick = function () { go("lessons"); };
      var kbEl = root.querySelector("#kbw .tk-kb"), hint = root.querySelector("#hint"), txt = lines[part];
      var t = TK.typer(root.querySelector("#ty"), txt, {
        keyboard: kbEl,
        onKey: function (st) { var ch = txt[st.pos]; if (hint) hint.innerHTML = ch == null ? "" : ch === " " ? "Space: use your <b>thumb</b>" : ch === "\n" ? "Press <b>Enter</b>" : fingerLine(TK.idFor(ch).id) + (TK.idFor(ch).shift ? " and hold <b>Shift</b> with the other hand" : ""); },
        onDone: function (st) {
          total.right += st.right; total.wrong += st.wrong; total.ms += st.ms;
          Object.keys(st.bad).forEach(function (k) { total.bad[k] = (total.bad[k] || 0) + st.bad[k]; });
          part++;
          if (part < lines.length) setTimeout(one, 350);
          else { var s = TK.stats({ right: total.right, wrong: total.wrong, t0: 1, t1: 1 + total.ms, bad: total.bad }); setTimeout(function () { finish(l, s); }, 300); }
        }
      });
      var ch0 = txt[0]; if (hint && ch0 && ch0 !== " ") hint.innerHTML = fingerLine(TK.idFor(ch0).id) + (TK.idFor(ch0).shift ? " and hold <b>Shift</b> with the other hand" : "");
      stopNow = function () { t.stop(); };
    }
    one();
  }
  // Find the key: a big key name, press the real key
  function findKeys(l) {
    var keys = l.keys.split(" "), r = TK.rng(Date.now()), q = [], n = l.n || 15, i = 0, right = 0, wrong = 0, t0 = 0, bad = {}, last = "";
    while (q.length < n) { var sh = TK.shuffle(keys, r); sh.forEach(function (k) { if (q.length < n && k !== last) { q.push(k); last = k; } }); }
    draw('<div class="tt-h"><div><p class="g-lbl">' + esc(l.name) + '</p></div><button type="button" class="gbtn g-ghost g-small" id="quit">Stop</button></div>' +
      '<div id="bar"></div><p class="tt-big" id="big" aria-live="polite"></p><p class="tt-hint" id="hint"></p><div class="tt-kbwrap" id="kbw">' + TK.kb({ fingers: true }) + "</div>");
    root.querySelector("#quit").onclick = function () { go("lessons"); };
    var big = root.querySelector("#big"), hint = root.querySelector("#hint"), kbEl = root.querySelector(".tk-kb"), miss = 0;
    function label(k) { return k === "shift" ? "Shift" : k === "caps" ? "Caps Lock" : /^[a-z]$/.test(k) ? k.toUpperCase() : TK.name(k); }
    function show() {
      var k = q[i];
      root.querySelector("#bar").innerHTML = '<div class="timer" aria-hidden="true"><i style="width:' + (100 * i / n) + '%"></i></div>';
      big.textContent = label(k); big.classList.toggle("tt-word", label(k).length > 2);
      big.classList.remove("tt-flash"); void big.offsetWidth; big.classList.add("tt-flash");
      hint.innerHTML = k.length > 1 && k !== "shift" ? "" : k === "shift" ? "Either Shift key" : fingerLine(k);
      miss = 0;
      TK.light(kbEl, k === "shift" ? "shift-l" : k, k === "shift" ? ["shift-r"] : []);
    }
    function onKey(e) {
      var id = TK.keyId(e);
      if (!id || e.repeat) return;
      e.preventDefault();
      if (!t0) t0 = Date.now();
      var want = q[i], ok = want === "shift" ? id === "shift-l" || id === "shift-r" : id === want;
      if (ok) {
        right++; i++;
        if (i >= n) { stop(); finish(l, TK.stats({ right: right, wrong: wrong, t0: t0, t1: Date.now(), bad: bad }), null, true); return; }
        show();
      } else if (!/^(shift-l|shift-r)$/.test(id) || want !== "shift") {
        if (/^(shift-l|shift-r|ctrl-l|ctrl-r|alt-l|altgr|win)$/.test(id) && want !== id && /^[a-z0-9]$/.test(want)) return;   // holding a key down by mistake
        wrong++; miss++; bad[want] = (bad[want] || 0) + 1;
        big.classList.remove("tt-flash"); hint.innerHTML = (miss > 1 ? "Look for the glowing key. " : "Not that one. ") + (want.length === 1 ? fingerLine(want) : "");
      }
    }
    function stop() { document.removeEventListener("keydown", onKey, true); }
    document.addEventListener("keydown", onKey, true);
    stopNow = stop;
    show();
  }
  // Shortcuts: hold Ctrl and press the letter, for real
  function combos(l) {
    var r = TK.rng(Date.now()), q = TK.shuffle(l.keys.concat(l.keys), r), i = 0, right = 0, wrong = 0, t0 = Date.now();
    if (l.keys.length === 1) q = q.concat(l.keys);
    draw('<div class="tt-h"><div><p class="g-lbl">' + esc(l.name) + '</p></div><button type="button" class="gbtn g-ghost g-small" id="quit">Stop</button></div>' +
      '<div id="bar"></div><p class="tt-big tt-word" id="big" aria-live="polite"></p><p class="tt-hint" id="hint"></p><div class="tt-kbwrap" id="kbw">' + TK.kb({}) + "</div>");
    root.querySelector("#quit").onclick = function () { go("lessons"); };
    var big = root.querySelector("#big"), hint = root.querySelector("#hint"), kbEl = root.querySelector(".tk-kb");
    function show() {
      var c = q[i];
      root.querySelector("#bar").innerHTML = '<div class="timer" aria-hidden="true"><i style="width:' + (100 * i / q.length) + '%"></i></div>';
      big.innerHTML = esc(c[1]) + ': <span style="white-space:nowrap">Ctrl + ' + c[0].toUpperCase() + "</span>";
      hint.textContent = c[2] + " Hold Ctrl, then tap " + c[0].toUpperCase() + ".";
      TK.light(kbEl, c[0], ["ctrl-l"]);
    }
    function onKey(e) {
      var id = TK.keyId(e);
      if (!e.ctrlKey && !e.metaKey) return;
      if (/^(ctrl-l|ctrl-r|win)$/.test(id)) return;
      e.preventDefault();
      if (id === q[i][0]) {
        right++; i++;
        big.classList.remove("tt-flash"); void big.offsetWidth; big.classList.add("tt-flash");
        if (i >= q.length) { stop(); finish(l, TK.stats({ right: right, wrong: wrong, t0: t0, t1: Date.now(), bad: {} }), null, true); return; }
        show();
      } else { wrong++; hint.textContent = "That was Ctrl + " + id.toUpperCase() + ". Try Ctrl + " + q[i][0].toUpperCase() + "."; }
    }
    function stop() { document.removeEventListener("keydown", onKey, true); }
    document.addEventListener("keydown", onKey, true);
    stopNow = stop;
    show();
  }
  function lessonStars(st) { return st.acc >= 97 ? 3 : st.acc >= 90 ? 2 : 1; }
  function finish(l, st, force, noWpm) {
    var s = force || lessonStars(st), was = P.les[l.id] || 0;
    P.les[l.id] = Math.max(was, s);
    Object.keys(st.bad || {}).forEach(function (k) { P.bad[k] = (P.bad[k] || 0) + st.bad[k]; });
    save();
    var i = LESSONS.indexOf(l), nx = LESSONS[i + 1];
    var tricky = Object.keys(st.bad || {}).sort(function (a, b) { return st.bad[b] - st.bad[a]; }).slice(0, 4).filter(function (k) { return k.trim(); });
    draw('<div class="tt-done"><h1>' + (s === 3 ? "Brilliant!" : s === 2 ? "Well done!" : "Done! Try again for more stars.") + "</h1>" + stars(s) +
      (l.kind === "show" ? "" : '<div class="tt-stats" style="width:100%;max-width:560px">' + (noWpm ? "" : '<div class="gcard"><div class="g-big tabnum">' + st.wpm + '</div><div class="gm">words a minute</div></div>') +
      '<div class="gcard"><div class="g-big tabnum">' + st.acc + '%</div><div class="gm">right first time</div></div></div>') +
      (tricky.length ? '<p class="gm">Tricky keys: <b>' + tricky.map(function (k) { return esc(k === "\n" ? "Enter" : k.toUpperCase()); }).join(" ") + "</b></p>" : "") +
      '<div class="tt-row" style="justify-content:center">' + (nx ? '<a class="gbtn" href="#lesson/' + nx.id + '" id="nx">Next: ' + esc(nx.name) + "</a>" : '<a class="gbtn" href="#tests">Try a typing test</a>') +
      '<a class="gbtn g-ghost" href="#lesson/' + l.id + '" id="again">' + ICO.again + 'Try again</a><a class="gbtn g-ghost" href="#lessons">All lessons</a></div>' +
      '<p class="gm g-small">Press Enter for the next lesson.</p></div>');
    if (window.MBZFX && MBZFX.confetti && s === 3) try { MBZFX.confetti(); } catch (e) {}
    var again = root.querySelector("#again");
    again.onclick = function (e) { e.preventDefault(); lesson(l.id); };
    var k = function (e) { if (e.key === "Enter") { e.preventDefault(); var a = root.querySelector("#nx"); if (a) a.click(); } };
    setTimeout(function () { document.addEventListener("keydown", k); }, 400);
    stopNow = function () { document.removeEventListener("keydown", k); };
  }

  // ---- typing tests -------------------------------------------------------------------------------------------
  var T = { topic: "any", pack: "", level: 3, limit: "t60", mode: "normal", kb: false };
  try { Object.assign(T, JSON.parse(localStorage.getItem("mbz-type-test") || "{}")); } catch (e) {}
  function packsOf(g) { return (C.packs || []).filter(function (p) { return p.group === g; }); }
  function testText(o) {
    var lim = o.limit, words = lim.charAt(0) === "w" ? +lim.slice(1) : Math.max(40, Math.round(+lim.slice(1) / 60 * 70)), pack = o.pack || (o.topic === "any" ? "" : o.topic);
    var t = TK.passage({ pack: pack, level: o.level, words: words + 10, seed: o.seed || Date.now() });
    if (lim.charAt(0) === "w" && pack !== "code") t = t.split(" ").slice(0, words).join(" ");
    if (pack === "code") t = t.split("\n").slice(0, Math.max(6, Math.round(words / 4))).join("\n");
    return t;
  }
  function chips(list, cur, attr) { return list.map(function (x) { return '<button type="button" class="tt-chip" data-' + attr + '="' + esc(x[0]) + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + esc(x[1]) + "</button>"; }).join(""); }
  function tests() {
    var topics = [["any", "Any topic"], ["everyday", "Everyday"], ["ks3", "KS3 topics"], ["gcse", "GCSE topics"], ["code", "Code"]];
    var sub = T.topic === "ks3" || T.topic === "gcse" ? [[T.topic, "All " + (T.topic === "ks3" ? "KS3" : "GCSE")]].concat(packsOf(T.topic).map(function (p) { return [p.id, p.name]; }))
      : T.topic === "code" ? [["code", "Python and HTML"], ["py", "Python"], ["html", "HTML"]] : null;
    if (sub && !sub.some(function (x) { return x[0] === T.pack; })) T.pack = sub[0][0];
    if (!sub) T.pack = "";
    var lvls = []; for (var i = 1; i <= 10; i++) lvls.push([i, i]);
    var sample = T.topic === "code" ? "Code: real Python and HTML lines, with Enter at the end of each." : TK.passage({ pack: T.pack || (T.topic === "any" ? "" : T.topic), level: T.level, words: 14, seed: "sample" + T.level + T.pack + T.topic }).split(" ").slice(0, 16).join(" ");
    var lv = String(T.level), md = P.medal[lv] || 0, best = P.best[lv];
    var hist = P.tests.slice(-8), mx = Math.max.apply(null, hist.map(function (t) { return t.wpm; }).concat(10));
    var dailyDone = P.daily.last === today();
    draw(backBtn("", "Type Trek") + '<div class="tt-h"><h1>Typing tests</h1></div>' +
      '<div class="tt-cols"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<div class="gcard"><p class="g-lbl">1. Topic</p><div class="tt-chips">' + chips(topics, T.topic, "topic") + "</div>" +
      (sub ? '<div class="tt-chips" style="margin-top:10px">' + chips(sub, T.pack, "pack") + "</div>" : "") + "</div>" +
      '<div class="gcard"><p class="g-lbl">2. Level</p><div class="tt-lv">' + chips(lvls, T.level, "lv") + "</div>" +
      '<div class="tt-lvl" style="margin-top:6px"><span>Year 7</span><span></span><span></span><span></span><span>Year 9</span><span></span><span></span><span></span><span></span><span style="text-align:right">Expert</span></div>' +
      '<p class="tt-sample" style="margin-top:10px">' + esc(sample) + "</p>" +
      '<p class="gm g-small" style="margin-top:6px">Level 1: short words, no capitals. Level 5: sentences with commas and numbers. Level 10: long words, symbols and quotes.</p></div>' +
      '<div class="gcard"><p class="g-lbl">3. How long</p><div class="tt-chips">' + chips([["t60", "1 min"], ["t120", "2 min"], ["t180", "3 min"], ["t300", "5 min"], ["w50", "50 words"], ["w100", "100 words"], ["w200", "200 words"]], T.limit, "lim") + "</div>" +
      '<p class="g-lbl" style="margin-top:12px">Mode</p><div class="tt-chips">' + chips([["normal", "Normal"], ["nomis", "No mistakes (ends at your first mistake)"]], T.mode, "mode") + "</div></div>" +
      '<button type="button" class="gbtn" id="start" style="min-height:56px;font-size:1.1rem">' + ICO.play + "Start test</button></div>" +
      '<div class="tt-side">' +
      '<div class="tt-daily"><div style="flex:1"><b>Daily test</b><div class="g-small">' + (dailyDone ? "Done today. Come back tomorrow!" : "Same text for everyone today. Keeps your streak going.") + "</div></div>" +
      (dailyDone ? ICO.check : '<a class="gbtn g-small" href="#daily">Go</a>') + "</div>" +
      '<div class="gcard tt-badges"><p class="g-lbl">Medals for level ' + lv + '</p><p class="gm g-small">You need ' + MIN_ACC + "% right as well as the speed.</p>" +
      MEDALS.map(function (m, i) { return '<div class="tt-badge"><span class="tt-medal' + (md > i ? "" : " off") + '" style="background:' + m[2] + '">' + ICO.check + '</span><b style="flex:1">' + m[0] + '</b><span class="tabnum">' + m[1] + " wpm</span></div>"; }).join("") +
      (best ? '<p class="gm g-small">Your best at level ' + lv + ": <b>" + best.wpm + " wpm</b>, " + best.acc + "% right</p>" : "") + "</div>" +
      '<div class="gcard"><p class="g-lbl">Your last tests</p>' + (hist.length ? '<div class="tt-chart">' + hist.map(function (t) { return '<i title="' + t.wpm + ' wpm, level ' + t.lvl + '" style="height:' + Math.max(4, 90 * t.wpm / mx) + 'px"></i>'; }).join("") + "</div>" : '<p class="gm">No tests yet.</p>') + "</div>" +
      (Object.keys(P.medal).some(function (k) { return P.medal[k] >= 3; }) ? '<a class="gbtn g-ghost" href="#cert">' + ICO.trophy + "Print my certificate</a>" : '<p class="gm g-small">Get Gold at any level to unlock a certificate to print.</p>') +
      "</div></div>");
    function keep() { try { localStorage.setItem("mbz-type-test", JSON.stringify(T)); } catch (e) {} }
    root.querySelectorAll("[data-topic]").forEach(function (b) { b.onclick = function () { T.topic = b.getAttribute("data-topic"); T.pack = ""; keep(); tests(); }; });
    root.querySelectorAll("[data-pack]").forEach(function (b) { b.onclick = function () { T.pack = b.getAttribute("data-pack"); keep(); tests(); }; });
    root.querySelectorAll("[data-lv]").forEach(function (b) { b.onclick = function () { T.level = +b.getAttribute("data-lv"); keep(); tests(); }; });
    root.querySelectorAll("[data-lim]").forEach(function (b) { b.onclick = function () { T.limit = b.getAttribute("data-lim"); keep(); tests(); }; });
    root.querySelectorAll("[data-mode]").forEach(function (b) { b.onclick = function () { T.mode = b.getAttribute("data-mode"); keep(); tests(); }; });
    root.querySelector("#start").onclick = function () { runTest(Object.assign({}, T)); };
  }
  function runTest(o) {
    var text = o.text || testText(o), timed = o.limit.charAt(0) === "t", secs = timed ? +o.limit.slice(1) : 0, clock = null, t;
    draw('<div class="tt-h"><div><p class="g-lbl">' + esc(o.daily ? "Daily test" : "Typing test") + " · level " + o.level + (o.mode === "nomis" ? " · no mistakes" : "") + "</p>" +
      '<p class="tt-timer tabnum" id="tl">' + (timed ? mmss(secs) : "0 of " + o.limit.slice(1) + " words") + "</p></div>" +
      '<div class="tt-row"><span class="tt-pill tabnum" id="live">0 wpm · 100%</span><button type="button" class="gbtn g-ghost g-small" id="kbt">' + (o.kb ? ICO.eyeoff + "Hide keyboard" : ICO.eye + "Show keyboard") + '</button><button type="button" class="gbtn g-ghost g-small" id="quit">Stop</button></div></div>' +
      '<div id="ty"></div><p class="gm" id="hint" style="text-align:center">Start typing when you are ready. The clock starts with your first key.</p>' +
      '<div class="tt-kbwrap" id="kbw"' + (o.kb ? "" : " hidden") + ">" + TK.kb({ fingers: true }) + "</div>");
    root.querySelector("#quit").onclick = function () { tests(); };
    root.querySelector("#kbt").onclick = function () { o.kb = !o.kb; T.kb = o.kb; root.querySelector("#kbw").hidden = !o.kb; this.innerHTML = o.kb ? ICO.eyeoff + "Hide keyboard" : ICO.eye + "Show keyboard"; this.blur(); };
    var live = root.querySelector("#live"), tl = root.querySelector("#tl");
    function end(st) { clearInterval(clock); t.stop(); testDone(o, st); }
    t = TK.typer(root.querySelector("#ty"), text, {
      keyboard: root.querySelector("#kbw .tk-kb"), noMistakes: o.mode === "nomis",
      onKey: function (st) {
        root.querySelector("#hint").textContent = "";
        if (!clock && timed) clock = setInterval(function () { var left = secs - Math.floor((Date.now() - st.t0) / 1000); tl.textContent = mmss(Math.max(0, left)); if (left <= 0) end(t.finish()); }, 250);
        live.textContent = st.wpm + " wpm · " + st.acc + "%";
        if (!timed) tl.textContent = st.words + " of " + o.limit.slice(1) + " words";
      },
      onDone: function (st) { end(st); }
    });
    stopNow = function () { clearInterval(clock); t.stop(); };
  }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function testDone(o, st) {
    var lv = String(o.level), m = o.mode === "nomis" && st.failed ? 0 : medalFor(st.wpm, st.acc), oldM = P.medal[lv] || 0, old = P.best[lv];
    var newBest = st.right > 20 && (!old || st.wpm > old.wpm) && st.acc >= 80;
    if (st.right > 20) {
      P.tests.push({ at: Date.now(), wpm: st.wpm, acc: st.acc, lvl: o.level, pack: o.pack || o.topic, mode: o.mode });
      P.tests = P.tests.slice(-40);
      if (newBest) P.best[lv] = { wpm: st.wpm, acc: st.acc };
      if (m > oldM) P.medal[lv] = m;
    }
    Object.keys(st.bad || {}).forEach(function (k) { P.bad[k] = (P.bad[k] || 0) + st.bad[k]; });
    var streakUp = false;
    if (o.daily && st.right > 20 && P.daily.last !== today()) {
      P.daily = { last: today(), streak: P.daily.last === dayBefore(today()) ? (P.daily.streak || 0) + 1 : 1, wpm: st.wpm };
      streakUp = true;
    }
    save();
    var tricky = Object.keys(st.bad || {}).sort(function (a, b) { return st.bad[b] - st.bad[a]; }).slice(0, 5).filter(function (k) { return k.trim(); });
    draw('<div class="tt-done"><h1>' + (st.failed ? "A mistake ended it, after " + st.words + " words." : m > oldM ? MEDALS[m - 1][0] + " medal!" : newBest ? "New best!" : "Test done!") + "</h1>" +
      (m ? '<span class="tt-medal" style="width:72px;height:72px;background:' + MEDALS[m - 1][2] + '">' + ICO.trophy + "</span>" : "") +
      '<div class="tt-stats" style="width:100%;max-width:640px"><div class="gcard"><div class="g-big tabnum">' + st.wpm + '</div><div class="gm">words a minute</div></div>' +
      '<div class="gcard"><div class="g-big tabnum">' + st.acc + '%</div><div class="gm">right first time</div></div>' +
      '<div class="gcard"><div class="g-big tabnum">' + st.words + '</div><div class="gm">words typed</div></div></div>' +
      (streakUp ? '<p class="tt-stat">Daily test done. Streak: ' + P.daily.streak + " day" + (P.daily.streak === 1 ? "" : "s") + "!</p>" : "") +
      (st.acc < MIN_ACC && st.right > 20 ? '<p class="gm">Medals need ' + MIN_ACC + "% right. Slow down a little and aim for accuracy.</p>" : "") +
      (m < 4 && !st.failed && st.acc >= MIN_ACC ? '<p class="gm">Next medal: ' + MEDALS[m][0] + " at " + MEDALS[m][1] + " wpm.</p>" : "") +
      (tricky.length ? '<p class="gm">Tricky keys: <b>' + tricky.map(function (k) { return esc(k === "\n" ? "Enter" : k); }).join(" ") + "</b></p>" : "") +
      '<div class="tt-row" style="justify-content:center"><button type="button" class="gbtn" id="again">' + ICO.again + 'Another test</button><a class="gbtn g-ghost" href="#tests">Change the test</a>' +
      (m >= 3 ? '<a class="gbtn g-ghost" href="#cert">' + ICO.trophy + "Certificate</a>" : "") + "</div></div>");
    if (window.MBZFX && MBZFX.confetti && (m > oldM || newBest)) try { MBZFX.confetti(); } catch (e) {}
    root.querySelector("#again").onclick = function () { if (o.daily) tests(); else runTest(Object.assign({}, o, { text: null, seed: null })); };
  }
  function daily() {
    if (P.daily.last === today()) return tests();
    var o = { daily: true, topic: "any", pack: "", level: 4, limit: "t60", mode: "normal", kb: false, seed: "daily-" + today() };
    o.text = testText(o);
    draw(backBtn("tests", "Typing tests") + '<div class="tt-done"><h1>Daily test</h1><p class="gm">One minute. Everyone gets the same text today. Do it every day to build your streak.</p>' +
      '<p class="tt-stat">Streak: ' + streak() + " day" + (streak() === 1 ? "" : "s") + '</p><button type="button" class="gbtn" id="go">' + ICO.play + "Start</button></div>");
    root.querySelector("#go").onclick = function () { runTest(o); };
  }
  function cert() {
    var best = 0, lvl = 0;
    Object.keys(P.medal).forEach(function (k) { if (P.medal[k] > best || P.medal[k] === best && +k > lvl) { best = P.medal[k]; lvl = +k; } });
    if (best < 3) return tests();
    var b = P.best[String(lvl)] || { wpm: MEDALS[best - 1][1], acc: MIN_ACC };
    var name = ""; try { name = localStorage.getItem("mbz-type-name") || ""; } catch (e) {}
    draw(backBtn("tests", "Typing tests") +
      '<div class="tt-cert"><p style="letter-spacing:.2em;text-transform:uppercase">Type Trek · MadeByZack.co.uk</p><h2>Certificate of typing</h2><p>This is to say that</p>' +
      '<input id="cn" aria-label="Your name" placeholder="Type your name" value="' + esc(name) + '"><p class="tt-cname" id="cname">' + esc(name || " ") + "</p>" +
      "<p>earned a <b>" + MEDALS[best - 1][0] + " medal</b> at level " + lvl + ", typing <b>" + b.wpm + " words a minute</b> with " + b.acc + "% accuracy.</p><p>" + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) + "</p>" +
      '<span class="tt-medal" style="width:64px;height:64px;background:' + MEDALS[best - 1][2] + '">' + ICO.trophy + "</span></div>" +
      '<div class="tt-row tt-noprint"><button type="button" class="gbtn" id="pr">' + ICO.print + "Print</button></div>");
    var cn = root.querySelector("#cn");
    cn.oninput = function () { root.querySelector("#cname").textContent = cn.value || " "; try { localStorage.setItem("mbz-type-name", cn.value); } catch (e) {} };
    root.querySelector("#pr").onclick = function () { window.print(); };
  }

  // ---- games -------------------------------------------------------------------------------------------------
  function games() {
    var G = window.MBZ_TG;
    if (!G) return draw("<p>Games couldn't load.</p>");
    var lk = learnedKeys();
    draw(backBtn("", "Type Trek") + '<div class="tt-h"><div><h1>Games</h1><p class="gm">' + (lk.length >= 8 ? "The games use the letters you have learned: " + esc(lk.toUpperCase().split("").join(" ")) + "." : "Learn some keys in Lessons and the games will use just those. Until then they use every letter.") + "</p></div></div>" +
      // The game shelf (Zack, 2026-12-11): moving pictures, your best, a Solo or Multiplayer badge, a glow on hover or the arrow keys.
      // The Class race is hosted by a pupil and joined by friends with a code.
      '<div class="tt-games tt-shelf">' + G.list.map(function (g) {
        return '<a class="tt-game" href="#game/' + g.id + '"><div class="tt-gart">' + g.art() + '</div><div class="tt-in"><span class="tt-badge">Solo</span><b>' + esc(g.name) + '</b><span class="gm g-small">' + esc(g.line) + "</span>" +
          '<span class="tt-stat">' + (P.games[g.id] ? "Best: " + P.games[g.id] + " " + esc(g.unit || "points") : "Not played yet") + "</span></div></a>";
      }).join("") +
      '<a class="tt-game tt-multi" href="/play/host/?race"><div class="tt-gart">' + (window.MBZ_RACE ? MBZ_RACE.art() : "") + '</div><div class="tt-in"><span class="tt-badge tt-bmulti">Multiplayer</span><b>Class race</b>' +
        '<span class="gm g-small">Host a race and give your friends the code. They join at MadeByZack.co.uk/play.</span><span class="tt-stat">Race your friends</span></div></a>' +
      "</div>");
    // Arrow keys move along the shelf
    var shelf = root.querySelector(".tt-shelf");
    if (shelf) shelf.addEventListener("keydown", function (e) {
      var all = [].slice.call(shelf.querySelectorAll(".tt-game")), i = all.indexOf(document.activeElement); if (i < 0) return;
      var cols = Math.max(1, Math.round(shelf.clientWidth / all[0].offsetWidth)), j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols }[e.key];
      if (j != null && all[j]) { e.preventDefault(); all[j].focus(); }
    });
  }
  function game(id) {
    var G = window.MBZ_TG, g = G && G.get(id);
    if (!g) return go("games");
    var lk = learnedKeys();
    draw(backBtn("games", "All games") + '<div id="gm"></div>');
    G.play(id, root.querySelector("#gm"), {
      keys: lk.length >= 8 ? lk : "", best: P.games[id] || 0, ride: P.ride || 0,
      bestFor: function (k) { return P.games[k] || 0; },
      setRide: function (i) { P.ride = i; save(); },
      // key: which best (a game can be played on lives, for a time or to a points goal); low: smaller is better (goal times)
      onEnd: function (score, key, low) {
        key = typeof key === "string" ? key : id;
        var b = P.games[key];
        if (low ? score > 0 && (!b || score < b) : score > (b || 0)) P.games[key] = score;
        save();
        return P.games[key] || 0;
      }
    });
  }

  // ---- the address after # picks the screen -------------------------------------------------------------------
  function route() {
    if (!D) return;
    var h = location.hash.replace(/^#\/?/, ""), parts = h.split("/");
    try { window.scrollTo({ top: Math.max(0, root.getBoundingClientRect().top + window.scrollY - 70) }); } catch (e) {}
    if (parts[0] === "lessons") return lessonsList();
    if (parts[0] === "lesson") return lesson(parts[1]);
    if (parts[0] === "tests") return tests();
    if (parts[0] === "daily") return daily();
    if (parts[0] === "cert") return cert();
    if (parts[0] === "games") return games();
    if (parts[0] === "game") return game(parts[1]);
    return home();
  }
  window.addEventListener("hashchange", route);
  TK.data(C.data).then(function (d) {
    D = d; UNITS = d.lessons || [];
    UNITS.forEach(function (u) { u.lessons.forEach(function (l) { l.unit = u; LESSONS.push(l); BYID[l.id] = l; }); });
    route();
    acct.pull().then(function (changed) { if (changed && !location.hash.match(/lesson\/|game\/|daily/)) route(); });
  }, function () { root.innerHTML = '<p class="gm">Type Trek couldn\'t load. Check your internet connection and refresh the page.</p>'; });
  window.MBZ_TYPEAPP = { P: function () { return P; }, merge: merge, learnedKeys: learnedKeys };
})();
