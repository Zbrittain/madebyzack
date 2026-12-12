/* Bumper Ball, stage 1 (Zack, 2026-12-12): solo practice at /play/bumper-ball/.
   Our own kart football game: drive a bumper kart into a big bouncy ball, tilted camera that follows you.
   Right answers fill the boost bar and give gems; gems buy kart upgrades at pit stops by the walls.
   Everything runs in this browser (computer karts, no server). Stage 2 (live class matches) is not built yet.
   Page: build.py build_bumper(). CSS: assets/bumper.css (bb-*). Notes: docs/handoff.md "Bumper Ball". */
(function () {
  "use strict";
  var root = document.getElementById("bb"), CFG = window.MBZ_BUMPER || {};
  if (!root) return;
  var BLUE = "#3f7be0", ORANGE = "#f08c2e", BLUE_D = "#1f4a9a", ORANGE_D = "#a8580f";
  var SIZES = { s: { w: 70, h: 42, n: 2, balls: 1, name: "Small", line: "2 v 2, 1 ball" },
                m: { w: 100, h: 60, n: 3, balls: 1, name: "Medium", line: "3 v 3, 1 ball" },
                l: { w: 130, h: 78, n: 5, balls: 2, name: "Big", line: "5 v 5, 2 balls" } };
  var LEVELS = { easy: ["Easy", 0.6], normal: ["Normal", 0.76], hard: ["Hard", 0.9] };
  // Pit stop upgrades: [key, name, what it does, gem price for level 1 (x level after that), colour]
  var UPS = [["engine", "Faster engine", "Higher top speed", 20, "#ff9f43"], ["bumper", "Big bumper", "Hit the ball harder", 30, "#e05a6a"],
             ["boost", "Long boost", "Boost lasts longer", 25, "#7be08f"], ["grip", "Better grip", "Turn without sliding", 20, "#4cc9f0"],
             ["magnet", "Ball magnet", "The ball drifts towards you", 35, "#b388eb"]];
  var UP = {}; UPS.forEach(function (u) { UP[u[0]] = u; });
  var BOTS = ["Electric Dragon", "Tiny Planet", "Ultra Owl", "Sunny Fox", "Rocket Koala", "Brave Llama", "Jolly Panda", "Cosmic Cat", "Magic Moth"];
  var LOOKS = [{ skin: 5, hair: "curly", hairC: 0, top: "jumper_red" }, { skin: 2, hair: "long", hairC: 3, top: "tee_purple" },
               { skin: 6, hair: "short", hairC: 0, top: "puffer_mustard", hat: "beanie_coral" }, { skin: 0, hair: "long", hairC: 4, top: "polo_green" },
               { skin: 3, hair: "short", hairC: 1, top: "space_white" }, { skin: 4, hair: "bun", hairC: 0, top: "jacket_coral" },
               { skin: 7, hair: "short", hairC: 0, top: "football_red", hat: "cap_navy" }, { skin: 1, hair: "short", hairC: 2, top: "lab_teal" },
               { skin: 2, hair: "long", hairC: 7, top: "hoodie_purple" }];
  var GEM = '<svg class="bb-gem" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#2ec4b6"/><path d="M2 9h20L12 21z" fill="#1f9e93"/><path d="M6 3l3 6h6l3-6z" fill="#7ee8de"/></svg>';
  var ICO = {
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>',
    exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 17l-5-5 5-5M5 12h12M14 4h5v16h-5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h12M11 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>'
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var calm = function () { return document.documentElement.getAttribute("data-motion") === "reduce"; };

  var setup = Object.assign({ tab: "gcse", topic: "all", mins: 5, size: "m", level: "normal" }, load("mbz-bb-setup", {}));
  var BANK = null, G = null, raf = 0;

  // A character's head as a picture for the canvas (assets/avatar.js draws it); a plain face if that isn't loaded
  function headImg(look) {
    var img = new Image();
    try {
      var s = window.MBZA.svg(window.MBZA.CROP.head, look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="92" ');
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    } catch (e) { img = null; }
    return img;
  }
  function myLook() { var u = load("mbz-user", null); return (u && u.look && u.look !== "guest" && typeof u.look === "object") ? u.look : { skin: 1, hair: "short", hairC: 0, top: "hoodie_teal" }; }

  // ------------------------------------------------------------------ setup screen
  function topicsOf(tab) { return (CFG.topics || []).filter(function (t) { return (tab === "ks3") === !/^\d/.test(t.code) && t.subs && t.subs.length; }); }
  function setupScreen() {
    cancelAnimationFrame(raf); G = null;
    var tops = topicsOf(setup.tab);
    if (setup.topic !== "all" && !tops.some(function (t) { return t.code === setup.topic; })) setup.topic = "all";
    var chip = function (grp, val, label, sub) {
      return '<button type="button" class="bb-chip' + (String(setup[grp]) === String(val) ? " on" : "") + '" data-set="' + grp + '" data-val="' + esc(val) + '"><b>' + esc(label) + "</b>" + (sub ? "<span>" + esc(sub) + "</span>" : "") + "</button>"; };
    root.innerHTML = '<div class="bb-setup">' +
      '<div class="bb-banner"><div class="bb-bart">' + sceneArt() + '</div><div><h1>Bumper Ball</h1><p>Drive your kart into the big ball and score. Right answers give you boost and gems.</p></div><span class="bb-badge">Solo practice</span></div>' +
      '<div class="bb-cols"><div class="bb-card"><p class="bb-lbl">1. Topics</p>' +
      '<div class="bb-tabs"><button type="button" class="' + (setup.tab === "gcse" ? "on" : "") + '" data-set="tab" data-val="gcse">GCSE (J277)</button><button type="button" class="' + (setup.tab === "ks3" ? "on" : "") + '" data-set="tab" data-val="ks3">KS3 (Years 7 to 9)</button></div>' +
      '<div class="bb-topics">' + chip("topic", "all", "Everything", "All " + (setup.tab === "ks3" ? "KS3" : "GCSE") + " topics") +
      tops.map(function (t) { return chip("topic", t.code, /^\d/.test(t.code) ? t.code : t.name, /^\d/.test(t.code) ? t.name : ""); }).join("") + "</div></div>" +
      '<div class="bb-card"><p class="bb-lbl">2. Match</p>' +
      '<p class="bb-sub">How long</p><div class="bb-row">' + [3, 5, 8].map(function (m) { return chip("mins", m, m + " min"); }).join("") + "</div>" +
      '<p class="bb-sub">Arena</p><div class="bb-row">' + Object.keys(SIZES).map(function (k) { return chip("size", k, SIZES[k].name, SIZES[k].line); }).join("") + "</div>" +
      '<p class="bb-sub">Computer karts</p><div class="bb-row">' + Object.keys(LEVELS).map(function (k) { return chip("level", k, LEVELS[k][0]); }).join("") + "</div>" +
      '<button type="button" class="bb-go" id="bb-go">' + ICO.play + "Play</button>" +
      '<p class="bb-note">This is practice against computer karts. Class matches are coming later.</p></div></div></div>';
    root.querySelectorAll("[data-set]").forEach(function (b) {
      b.addEventListener("click", function () { var k = b.getAttribute("data-set"), v = b.getAttribute("data-val"); setup[k] = k === "mins" ? +v : v; if (k === "tab") setup.topic = "all"; save("mbz-bb-setup", setup); setupScreen(); });
    });
    root.querySelector("#bb-go").addEventListener("click", start);
  }
  function sceneArt() {
    return '<svg viewBox="0 0 240 140" aria-hidden="true"><rect width="240" height="140" fill="#3f8f63"/><rect x="0" y="0" width="240" height="26" fill="#4a54a0"/>' +
      '<path d="M120 26v114" stroke="#fff" stroke-opacity=".7" stroke-width="3"/><ellipse cx="120" cy="84" rx="34" ry="20" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>' +
      '<ellipse cx="72" cy="98" rx="26" ry="15" fill="' + BLUE_D + '"/><ellipse cx="72" cy="92" rx="26" ry="15" fill="' + BLUE + '" stroke="#fff" stroke-width="2"/><circle cx="72" cy="80" r="12" fill="#f2c49b"/><path d="M60 79a12 12 0 0 1 24 0z" fill="#2a2340"/>' +
      '<ellipse cx="182" cy="76" rx="22" ry="13" fill="' + ORANGE_D + '"/><ellipse cx="182" cy="71" rx="22" ry="13" fill="' + ORANGE + '" stroke="#fff" stroke-width="2"/><circle cx="182" cy="61" r="10" fill="#c98a5c"/><path d="M172 60a10 10 0 0 1 20 0z" fill="#2a2340"/>' +
      '<ellipse cx="128" cy="104" rx="17" ry="8" fill="#000" fill-opacity=".25"/><circle cx="126" cy="78" r="19" fill="#eef1ff" stroke="#5a62a8" stroke-width="2.5"/></svg>';
  }

  // ------------------------------------------------------------------ start a match
  function start() {
    var go = function () {
      var tops = topicsOf(setup.tab), subs = [];
      tops.forEach(function (t) { if (setup.topic === "all" || setup.topic === t.code) subs = subs.concat(t.subs); });
      var qs = [];
      subs.forEach(function (c) { (BANK[c] || []).forEach(function (q) { if (q && q.length >= 5) qs.push(q); }); });
      if (!qs.length) { root.querySelector(".bb-note").textContent = "No questions found for that topic yet. Pick another one."; return; }
      play(shuffle(qs));
    };
    if (BANK) return go();
    var b = root.querySelector("#bb-go"); b.disabled = true; b.lastChild.textContent = "Loading...";
    fetch(CFG.bank).then(function (r) { return r.json(); }).then(function (j) { BANK = j; go(); })
      .catch(function () { b.disabled = false; root.querySelector(".bb-note").textContent = "Couldn't load the questions. Check the internet and try again."; });
  }

  function play(qs) {
    var Z = SIZES[setup.size], PW = Z.w, PH = Z.h, GH = Math.round(PH * 0.38);
    root.innerHTML = '<div class="bb-play">' +
      '<div class="bb-bar"><span class="bb-pill bb-you"><span class="bb-face" id="bb-face"></span>You<span class="bb-gems">' + GEM + '<b id="bb-gems">0</b></span></span>' +
      '<span class="bb-pill bb-boost"><i>' + ICO.bolt + '</i><b>Boost</b><span class="bb-meter"><span id="bb-boost"></span></span></span><span class="bb-sp"></span>' +
      '<span class="bb-pill bb-score"><b class="bb-b">Blue <span id="bb-sb">0</span></b><em>v</em><b class="bb-o"><span id="bb-so">0</span> Orange</b></span><span class="bb-sp"></span>' +
      '<span class="bb-pill">' + ICO.clock + '<span id="bb-time"></span></span>' +
      '<button type="button" class="bb-pill bb-btn" id="bb-full">' + ICO.full + "Full screen</button>" +
      '<button type="button" class="bb-pill bb-btn" id="bb-how">' + ICO.help + "How to play</button>" +
      '<button type="button" class="bb-pill bb-btn bb-exit" id="bb-exit">' + ICO.exit + "Exit</button></div>" +
      '<div class="bb-tbar"><span id="bb-tbar"></span></div>' +
      '<div class="bb-main"><div class="bb-stage" id="bb-stage"><canvas id="bb-cv"></canvas><canvas id="bb-mini" class="bb-mini" width="180" height="112"></canvas>' +
      '<div class="bb-ptr" id="bb-p-own"></div><div class="bb-ptr" id="bb-p-their"></div><div class="bb-ptr bb-ptr-pit" id="bb-p-pit"></div>' +
      '<div class="bb-pop" id="bb-pop" hidden></div><div class="bb-flash" id="bb-flash" hidden></div><div class="bb-over" id="bb-over" hidden></div></div>' +
      '<div class="bb-side"><p class="bb-lbl">Answer to earn boost and gems</p><div id="bb-q"></div><div class="bb-fill"></div>' +
      '<div class="bb-ctrl"><p class="bb-lbl">Controls</p><div class="bb-keys">' +
      '<div><div class="bb-wasd"><span></span><kbd>W</kbd><span></span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><p>Drive</p></div>' +
      '<div><kbd class="bb-space">Space</kbd><p>Hold to boost</p></div><div><kbd>B</kbd><p>Buy at a pit stop</p></div></div></div></div></div></div>';
    var $ = function (id) { return root.querySelector("#" + id); };
    var cv = $("bb-cv"), ctx = cv.getContext("2d"), stage = $("bb-stage"), mini = $("bb-mini").getContext("2d");
    var me = { x: PW * 0.3, y: PH / 2, vx: 0, vy: 0, ang: 0, team: 0, name: "You", me: true, img: headImg(myLook()), spin: 0 };
    try { $("bb-face").innerHTML = window.MBZA.svg(window.MBZA.CROP.head, myLook()); } catch (e) {}
    var karts = [me], names = shuffle(BOTS.slice()), looks = shuffle(LOOKS.slice());
    for (var i = 1; i < Z.n * 2; i++) karts.push({ x: 0, y: 0, vx: 0, vy: 0, ang: 0, team: i < Z.n ? 0 : 1, name: names[(i - 1) % names.length], bot: true, img: headImg(looks[(i - 1) % looks.length]), spin: 0, wob: Math.random() * 9 });
    var balls = []; for (i = 0; i < Z.balls; i++) balls.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, last: null });
    var pads = [["engine", 0.25, 5], ["bumper", 0.5, 5], ["boost", 0.75, 5], ["grip", 0.25, PH - 5], ["magnet", 0.5, PH - 5], ["engine", 0.75, PH - 5]].map(function (p) { return { k: p[0], x: PW * p[1], y: p[2] }; });
    G = { PW: PW, PH: PH, karts: karts, balls: balls, me: me, score: [0, 0], gems: 0, boost: 50, lvl: { engine: 0, bumper: 0, boost: 0, grip: 0, magnet: 0 },
          left: setup.mins * 60, total: setup.mins * 60, pause: 0, paused: false, cam: { x: me.x, y: me.y }, keys: {}, qs: qs, qi: 0, lock: 0, over: false, pad: null, botK: LEVELS[setup.level][1] };
    var KR = 2.3, BR = 2.6;
    function kickoff() {
      var per = [[0.3, 0.5], [0.18, 0.25], [0.18, 0.75], [0.36, 0.2], [0.36, 0.8]], c = [0, 0];
      karts.forEach(function (k) { var p = per[c[k.team]++ % 5]; k.x = PW * (k.team ? 1 - p[0] : p[0]); k.y = PH * p[1]; k.vx = k.vy = 0; k.ang = k.team ? Math.PI : 0; k.spin = 0; });
      balls.forEach(function (b, n) { b.x = PW / 2; b.y = PH * (balls.length > 1 ? (n ? 0.7 : 0.3) : 0.5); b.vx = b.vy = b.vz = b.z = 0; b.last = null; });
    }
    kickoff();

    // ---------------------------------------------------------------- questions
    var COLS = ["#3f6fd8", "#d9822b", "#7a5fd0", "#1f9e8a"], cur = null;
    function nextQ() {
      var q = G.qs[G.qi++ % G.qs.length], opts = shuffle([q[1], q[2], q[3], q[4]].filter(Boolean));
      cur = { q: q, opts: opts, done: false };
      $("bb-q").innerHTML = '<div class="bb-qcard"><p class="bb-qn">Question ' + G.qi + '</p><p class="bb-qt">' + esc(q[0]) + "</p></div>" +
        opts.map(function (o, n) { return '<button type="button" class="bb-ans" data-n="' + n + '" style="background:' + COLS[n] + '"><span>' + esc(o) + "</span><kbd>" + (n + 1) + "</kbd></button>"; }).join("") +
        '<p class="bb-fb" id="bb-fb" aria-live="polite"></p>';
      $("bb-q").querySelectorAll(".bb-ans").forEach(function (b) { b.addEventListener("click", function () { answer(+b.getAttribute("data-n")); b.blur(); }); });
    }
    function answer(n) {
      if (!cur || cur.done || G.over || n >= cur.opts.length) return;
      cur.done = true;
      var ok = cur.opts[n] === cur.q[1], btns = $("bb-q").querySelectorAll(".bb-ans"), fb = $("bb-fb");
      btns.forEach(function (b, k) { b.disabled = true; if (cur.opts[k] === cur.q[1]) b.classList.add("ok"); else if (k === n) b.classList.add("no"); else b.classList.add("dim"); });
      if (ok) { G.boost = clamp(G.boost + 34, 0, 100); G.gems += 5; fb.className = "bb-fb ok"; fb.innerHTML = "Right! Boost filled, +5 " + GEM; }
      else { fb.className = "bb-fb no"; fb.textContent = "Not quite. The answer is shown in green."; }
      hud(); setTimeout(function () { if (G && !G.over && cur && cur.done) nextQ(); }, ok ? 900 : 2400);
    }
    nextQ();

    // ---------------------------------------------------------------- top bar
    function mmss(t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
    function hud() {
      $("bb-gems").textContent = G.gems; $("bb-boost").style.width = G.boost + "%";
      $("bb-sb").textContent = G.score[0]; $("bb-so").textContent = G.score[1]; $("bb-time").textContent = mmss(G.left) + " left";
      var f = G.left / G.total, tb = $("bb-tbar"); tb.style.width = (f * 100) + "%"; tb.className = G.left <= 30 ? "red" : G.left <= 60 ? "amber" : "";
    }
    $("bb-exit").addEventListener("click", function () { if (document.fullscreenElement) document.exitFullscreen(); setupScreen(); });
    $("bb-full").addEventListener("click", function () { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen(); });
    $("bb-how").addEventListener("click", function () { howTo(false); });

    // ---------------------------------------------------------------- how to play (also shown before kick off)
    function howTo(first) {
      G.paused = true;
      var step = function (n, t, body) { return '<div class="bb-step"><i>' + n + "</i><b>" + t + "</b><p>" + body + "</p></div>"; };
      var o = $("bb-over"); o.hidden = false;
      o.innerHTML = '<div class="bb-howcard"><h2>How to play</h2><div class="bb-steps">' +
        step(1, "Answer questions", "Right answers fill your <b>boost</b> and give you <b>gems</b>. Wrong answers cost nothing.") +
        step(2, "Drive into the ball", "Steer with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys. Bump the ball towards the <b>orange</b> goal.") +
        step(3, "Boost for a big hit", "Hold <kbd>Space</kbd> to boost. The faster you go, the harder the ball flies.") +
        step(4, "Upgrade at a pit stop", "Park on a glowing pit stop by the wall and press <kbd>B</kbd> to buy with gems.") +
        '</div><button type="button" class="bb-go" id="bb-okgo">' + ICO.play + (first ? "Kick off" : "Back to the game") + "</button></div>";
      $("bb-okgo").addEventListener("click", function () { o.hidden = true; G.paused = false; last = 0; });
      $("bb-okgo").focus();
    }

    // ---------------------------------------------------------------- keys
    var MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
    function key(e, down) {
      if (!G || G.over) return;
      var k = (e.key || "").toLowerCase(), t = e.target;
      if (t && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (MOVE[k] || k === " ") { G.keys[k] = down; e.preventDefault(); return; }
      if (!down || G.paused) return;
      if (k >= "1" && k <= "4") answer(+k - 1);
      else if (k === "b") buy();
    }
    var kd = function (e) { key(e, true); }, ku = function (e) { key(e, false); };
    document.addEventListener("keydown", kd); document.addEventListener("keyup", ku);
    var blur = function () { if (G) G.keys = {}; }; window.addEventListener("blur", blur);

    // ---------------------------------------------------------------- pit stops
    function price(k) { return UP[k][3] * (G.lvl[k] + 1); }
    function popup() {
      var p = $("bb-pop"), pad = G.pad;
      if (!pad) { p.hidden = true; p._k = ""; return; }
      var k = pad.k, u = UP[k], lv = G.lvl[k], sig = k + lv + "|" + G.gems;
      if (p._k === sig && !p.hidden) return;
      p._k = sig; p.hidden = false;
      var bars = ""; for (var n = 0; n < 3; n++) bars += '<span style="background:' + (n < lv ? u[4] : "") + '"></span>';
      var body;
      if (lv >= 3) body = '<p class="bb-need ok">Fully upgraded.</p>';
      else {
        var c = price(k), need = c - G.gems;
        body = '<p class="bb-cost"><span>Level ' + (lv + 1) + " costs</span><b>" + GEM + c + "</b></p>" +
          (need > 0 ? '<p class="bb-need"><b>You need ' + need + " more gem" + (need === 1 ? "" : "s") + ".</b><br>Answer about " + Math.ceil(need / 5) + " more question" + (need > 5 ? "s" : "") + ".</p>"
                    : '<button type="button" class="bb-buy" id="bb-buy">Buy <kbd>B</kbd></button>');
      }
      p.innerHTML = '<div class="bb-ph"><i style="border-color:' + u[4] + ";color:" + u[4] + '">' + ICO.bolt + "</i><div><b>" + u[1] + "</b><span>" + u[2] + '</span></div></div><div class="bb-lv">' + bars + "</div>" + body;
      var b = $("bb-buy"); if (b) b.addEventListener("click", function () { buy(); b.blur(); });
    }
    function buy() {
      var pad = G.pad; if (!pad || G.lvl[pad.k] >= 3) return;
      var c = price(pad.k); if (G.gems < c) return;
      G.gems -= c; G.lvl[pad.k]++; hud(); popup();
      flash(UP[pad.k][1] + " level " + G.lvl[pad.k] + "!", UP[pad.k][4], 1200);
    }
    var flashT = 0;
    function flash(text, col, ms) { var f = $("bb-flash"); f.hidden = false; f.textContent = text; f.style.background = col; clearTimeout(flashT); flashT = setTimeout(function () { f.hidden = true; }, ms || 2000); }

    // ---------------------------------------------------------------- the world: one step of dt seconds
    function drive(k, dx, dy, vmax, acc, grip) {
      var l = Math.hypot(dx, dy);
      if (k.spin > 0) { k.spin -= DT; k.ang += 14 * DT; l = 0; }
      if (l > 0.01) { dx /= l; dy /= l; k.vx += dx * acc * DT; k.vy += dy * acc * DT; }
      var drag = (l > 0.01 ? 1.4 : 2.6) * grip; k.vx -= k.vx * drag * DT; k.vy -= k.vy * drag * DT;
      // sideways slide wears off faster with better grip
      if (l > 0.01) { var side = k.vx * -dy + k.vy * dx; k.vx -= -dy * side * 2.2 * grip * DT; k.vy -= dx * side * 2.2 * grip * DT; }
      var sp = Math.hypot(k.vx, k.vy); if (sp > vmax) { k.vx *= vmax / sp; k.vy *= vmax / sp; }
      if (sp > 1.5 && k.spin <= 0) k.ang = Math.atan2(k.vy, k.vx);
      k.x += k.vx * DT; k.y += k.vy * DT;
      if (k.x < KR) { k.x = KR; k.vx = Math.abs(k.vx) * 0.3; } if (k.x > PW - KR) { k.x = PW - KR; k.vx = -Math.abs(k.vx) * 0.3; }
      if (k.y < KR) { k.y = KR; k.vy = Math.abs(k.vy) * 0.3; } if (k.y > PH - KR) { k.y = PH - KR; k.vy = -Math.abs(k.vy) * 0.3; }
    }
    function nearestBall(k) { var best = balls[0], bd = 1e9; balls.forEach(function (b) { var d = Math.hypot(b.x - k.x, b.y - k.y); if (d < bd) { bd = d; best = b; } }); return best; }
    function botMove(k) {
      var b = nearestBall(k), gx = k.team ? -6 : PW + 6, own = k.team ? PW : 0, gy = PH / 2;
      // the kart on this team nearest the ball attacks; the others hang back between the ball and their own goal
      var rank = 0, dme = Math.hypot(b.x - k.x, b.y - k.y);
      karts.forEach(function (o) { if (o !== k && o.team === k.team && Math.hypot(b.x - o.x, b.y - o.y) < dme) rank++; });
      var tx, ty, slow = 1;
      if (rank === 0) {
        var ux = gx - b.x, uy = gy - b.y, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        if (b.y < BR + 4 || b.y > PH - BR - 4) { ux = gx > b.x ? 1 : -1; uy = 0; }   // ball by a long wall: push it along the wall
        var behind = ((b.x - k.x) * ux + (b.y - k.y) * uy) / (dme || 1);
        if (behind > 0.55) { tx = b.x + ux * 3; ty = b.y + uy * 3; slow = clamp(Math.hypot(gx - b.x, gy - b.y) / 22, 0.5, 1); }   // lined up: drive through the ball (gently near goal)
        else { var side = ((k.y - b.y) * ux - (k.x - b.x) * uy) > 0 ? 1 : -1;     // go round to the far side first
          tx = b.x - ux * (KR + BR + 2.5) + -uy * side * (behind < 0 ? 5 : 0); ty = b.y - uy * (KR + BR + 2.5) + ux * side * (behind < 0 ? 5 : 0); }
      } else {
        var f = rank === 1 ? 0.45 : 0.2; tx = own + (b.x - own) * f; ty = gy + (b.y - gy) * (rank === 1 ? 0.8 : 0.5) + Math.sin(G.left * 0.7 + k.wob) * 3;
      }
      var dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d < 1.2) dx = dy = 0;
      drive(k, dx, dy, 16 * G.botK * slow, 34 * G.botK, 1);
    }
    var DT = 1 / 60;
    function step() {
      if (G.pause > 0) { G.pause -= DT; if (G.pause <= 0) kickoff(); return; }
      G.left -= DT; if (G.left <= 0) { G.left = 0; return finish(); }
      // you
      var dx = 0, dy = 0; for (var m in MOVE) if (G.keys[m]) { dx += MOVE[m][0]; dy += MOVE[m][1]; }
      var boosting = G.keys[" "] && G.boost > 0 && (dx || dy);
      if (boosting) G.boost = Math.max(0, G.boost - 26 * (1 - 0.2 * G.lvl.boost) * DT);
      me.boosting = boosting;
      var top = 16 * (1 + 0.1 * G.lvl.engine);
      drive(me, dx, dy, boosting ? top * 1.6 : top, boosting ? 62 : 38, 1 + 0.3 * G.lvl.grip);
      karts.forEach(function (k) { if (k.bot) botMove(k); });
      // karts bump karts
      for (var a = 0; a < karts.length; a++) for (var b2 = a + 1; b2 < karts.length; b2++) {
        var p = karts[a], q = karts[b2], nx = q.x - p.x, ny = q.y - p.y, d = Math.hypot(nx, ny);
        if (d >= KR * 2 || d < 0.001) continue;
        nx /= d; ny /= d; var ov = (KR * 2 - d) / 2; p.x -= nx * ov; p.y -= ny * ov; q.x += nx * ov; q.y += ny * ov;
        var rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (rv > 0) { p.vx -= nx * rv * 0.8; p.vy -= ny * rv * 0.8; q.vx += nx * rv * 0.8; q.vy += ny * rv * 0.8;
          if (rv > 15 && p.team !== q.team) { var slow = Math.hypot(p.vx, p.vy) < Math.hypot(q.vx, q.vy) ? p : q; if (slow.spin <= 0) slow.spin = 0.7; } }
      }
      // balls
      balls.forEach(function (b) {
        if (G.lvl.magnet) { var md = Math.hypot(me.x - b.x, me.y - b.y); if (md < 9 && md > KR + BR) { b.vx += (me.x - b.x) / md * 5 * G.lvl.magnet * DT; b.vy += (me.y - b.y) / md * 5 * G.lvl.magnet * DT; } }
        b.vx -= b.vx * 0.32 * DT; b.vy -= b.vy * 0.32 * DT;
        b.x += b.vx * DT; b.y += b.vy * DT;
        b.vz -= 30 * DT; b.z += b.vz * DT; if (b.z < 0) { b.z = 0; b.vz = b.vz < -4 ? -b.vz * 0.5 : 0; }
        var touch = [0, 0];
        karts.forEach(function (k) {
          var nx = b.x - k.x, ny = b.y - k.y, d = Math.hypot(nx, ny), min = KR + BR;
          if (d >= min || d < 0.001) return;
          nx /= d; ny /= d; b.x = k.x + nx * min; b.y = k.y + ny * min; touch[k.team]++;
          var rv = (k.vx - b.vx) * nx + (k.vy - b.vy) * ny;
          if (rv > 0) { var pow = 1.45 + (k.me ? 0.22 * G.lvl.bumper + (me.boosting ? 0.25 : 0) : 0);
            b.vx += nx * rv * pow; b.vy += ny * rv * pow; k.vx -= nx * rv * 0.25; k.vy -= ny * rv * 0.25; if (rv > 9) b.vz = Math.min(11, rv * 0.4); b.last = k; }
        });
        // squeezed between both teams (or into a wall): the ball pops up and squirts towards the middle
        var nearWall = b.y < BR + 1 || b.y > PH - BR - 1 || b.x < BR + 1 || b.x > PW - BR - 1;
        if ((touch[0] && touch[1]) || (nearWall && (touch[0] || touch[1]))) { b.squeeze = (b.squeeze || 0) + DT; if (b.squeeze > 0.6) { b.squeeze = 0; b.vz = 9; b.vy += (PH / 2 - b.y > 0 ? 1 : -1) * 12; b.vx += (PW / 2 - b.x > 0 ? 1 : -1) * 4; } } else b.squeeze = 0;
        var sp = Math.hypot(b.vx, b.vy); if (sp > 46) { b.vx *= 46 / sp; b.vy *= 46 / sp; }
        var inMouth = Math.abs(b.y - PH / 2) < GH / 2 - BR * 0.4;
        if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy) * 0.85; } if (b.y > PH - BR) { b.y = PH - BR; b.vy = -Math.abs(b.vy) * 0.85; }
        // end walls bend the ball back towards the middle, and the corners are rounded, so it doesn't get stuck
        var toMid = PH / 2 - b.y > 0 ? 1 : -1;
        if (!inMouth) { if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.85; b.vy += toMid * 5; } if (b.x > PW - BR) { b.x = PW - BR; b.vx = -Math.abs(b.vx) * 0.85; b.vy += toMid * 5; } }
        var cx = Math.min(b.x, PW - b.x), cy = Math.min(b.y, PH - b.y), CR = 9;
        if (cx < CR && cy < CR) { var ox2 = b.x < PW / 2 ? CR : PW - CR, oy2 = b.y < PH / 2 ? CR : PH - CR, ddx = b.x - ox2, ddy = b.y - oy2, dd = Math.hypot(ddx, ddy), lim = CR - BR;
          if (dd > lim) { ddx /= dd; ddy /= dd; b.x = ox2 + ddx * lim; b.y = oy2 + ddy * lim; var vn = b.vx * ddx + b.vy * ddy; if (vn > 0) { b.vx -= 1.85 * vn * ddx; b.vy -= 1.85 * vn * ddy; } } }
        // the floor by each end wall slopes gently down into the goal (a funnel), so near misses roll in
        if (!inMouth && Math.min(b.x, PW - b.x) < 8) b.vy += toMid * 16 * DT;
        // a ball resting against the long walls drifts gently off them
        if (b.y < BR + 0.6) b.vy += 3 * DT * 10; if (b.y > PH - BR - 0.6) b.vy -= 3 * DT * 10;
        else if (b.x < 0.5 || b.x > PW - 0.5) goal(b.x < PW / 2 ? 1 : 0, b);
      });
      // balls bounce off each other
      for (var u1 = 0; u1 < balls.length; u1++) for (var u2 = u1 + 1; u2 < balls.length; u2++) {
        var A = balls[u1], B = balls[u2], ex = B.x - A.x, ey = B.y - A.y, ed = Math.hypot(ex, ey);
        if (ed >= BR * 2 || ed < 0.001) continue; ex /= ed; ey /= ed; var eo = (BR * 2 - ed) / 2; A.x -= ex * eo; A.y -= ey * eo; B.x += ex * eo; B.y += ey * eo;
        var ev = (A.vx - B.vx) * ex + (A.vy - B.vy) * ey; if (ev > 0) { A.vx -= ex * ev; A.vy -= ey * ev; B.vx += ex * ev; B.vy += ey * ev; }
      }
      // which pit stop are you parked on?
      var on = null; pads.forEach(function (p) { if (Math.hypot(p.x - me.x, p.y - me.y) < 2.8) on = p; }); G.pad = on;
    }
    function goal(team, b) {
      if (G.pause > 0) return;
      G.score[team]++; G.pause = 2.2;
      var mine = team === 0, by = b.last && b.last.team === team ? b.last.name : "";
      if (mine && b.last === me) G.gems += 10;
      flash("GOAL! " + (team ? "Orange" : "Blue") + (by ? " (" + (by === "You" ? "you! +10 gems" : by) + ")" : ""), team ? ORANGE : BLUE, 2100);
      hud();
    }
    function finish() {
      G.over = true; hud(); $("bb-pop").hidden = true;
      var s = G.score, msg = s[0] > s[1] ? "You win!" : s[0] < s[1] ? "Orange wins this time." : "It's a draw.";
      var o = $("bb-over"); o.hidden = false;
      o.innerHTML = '<div class="bb-howcard bb-end"><h2>Full time</h2><p class="bb-final"><b class="bb-b">Blue ' + s[0] + '</b><em>v</em><b class="bb-o">' + s[1] + " Orange</b></p><p class=\"bb-msg\">" + msg + "</p>" +
        '<p class="bb-stat">You answered ' + (G.qi - 1) + " questions and finished with " + G.gems + " " + GEM + '</p><div class="bb-endbtns"><button type="button" class="bb-go" id="bb-again">' + ICO.play + 'Play again</button><button type="button" class="bb-pill bb-btn" id="bb-change">Change settings</button></div></div>';
      $("bb-again").addEventListener("click", function () { stop(); start(); });
      $("bb-change").addEventListener("click", function () { stop(); setupScreen(); });
    }
    function stop() { cancelAnimationFrame(raf); document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); window.removeEventListener("blur", blur); }

    // ---------------------------------------------------------------- drawing (tilted camera)
    var W = 0, H = 0, S = 20, dots = [];
    for (i = 0; i < 260; i++) dots.push([Math.random(), Math.random(), i % 5]);
    function size() { var r = stage.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); W = Math.max(200, r.width); H = Math.max(200, r.height); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); S = W / 44; }
    function pr(x, y, z) { var d = y - G.cam.y, k = d < 0 ? 1 / (1 - d * 0.009) : 1 + d * 0.009; return [W / 2 + (x - G.cam.x) * S * k, H * 0.5 + d * S * 0.6 * k - (z || 0) * S * k * 0.85, k]; }
    function quad(pts, fill, alpha) { ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.fillStyle = fill; ctx.beginPath(); for (var n = 0; n < pts.length; n++) { var q = pr(pts[n][0], pts[n][1], pts[n][2]); n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
    function line(a, b, col, lw) { var p = pr(a[0], a[1], a[2]), q = pr(b[0], b[1], b[2]); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    function label(x, y, text, bg, fg, px) {
      ctx.font = "600 " + px + "px Lexend, system-ui, sans-serif"; var w = ctx.measureText(text).width + 12, h = px + 8;
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 6); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y - h / 2 + 1);
    }
    function drawGoal(left, front) {
      var x0 = left ? 0 : PW, sg = left ? -1 : 1, g0 = PH / 2 - GH / 2, g1 = PH / 2 + GH / 2, gd = 5 * sg, gz = 5, col = left ? BLUE : ORANGE, dk = left ? "#2c5cb0" : "#c9742a";
      if (!front) {
        quad([[x0, g0], [x0 + gd, g0], [x0 + gd, g1], [x0, g1]], "#12152e"); quad([[x0, g0], [x0 + gd, g0], [x0 + gd, g1], [x0, g1]], col, 0.45);
        quad([[x0, g0, 0], [x0 + gd, g0, 0], [x0 + gd, g0, gz], [x0, g0, gz]], "#fff", 0.2);
        for (var n = 0; n <= 5; n++) { line([x0 + n * gd / 5, g0, 0], [x0 + n * gd / 5, g0, gz], "rgba(255,255,255,.4)", 1); line([x0, g0, n * gz / 5], [x0 + gd, g0, n * gz / 5], "rgba(255,255,255,.4)", 1); }
        line([x0, g0, 0], [x0, g0, gz], col, 6);
      } else {
        line([x0, g1, 0], [x0, g1, gz], col, 6); line([x0, g0, gz], [x0, g1, gz], col, 6);
        line([x0 + gd, g0, gz], [x0 + gd, g1, gz], dk, 3); line([x0, g0, gz], [x0 + gd, g0, gz], dk, 3); line([x0, g1, gz], [x0 + gd, g1, gz], dk, 3);
        quad([[x0, g0, gz], [x0 + gd, g0, gz], [x0 + gd, g1, gz], [x0, g1, gz]], "#fff", 0.12);
      }
    }
    function sideWall(left, near) {
      var x0 = left ? 0 : PW, t = left ? -2.2 : 2.2, a = near ? PH / 2 + GH / 2 : 0, b = near ? PH : PH / 2 - GH / 2;
      quad([[x0, a, 0], [x0, b, 0], [x0, b, 4], [x0, a, 4]], "#3d478f"); quad([[x0, a, 4], [x0 + t, a, 4], [x0 + t, b, 4], [x0, b, 4]], "#7d88d6");
    }
    function drawKart(k) {
      var p = pr(k.x, k.y), kk = p[2], rw = KR * S * kk, rh = rw * 0.6, col = k.team ? ORANGE : BLUE, dk = k.team ? ORANGE_D : BLUE_D, ca = Math.cos(k.ang), sa = Math.sin(k.ang);
      if (k.me && k.boosting) { var fx = p[0] - ca * rw * 1.5, fy = p[1] - sa * rh * 1.5, g = ctx.createRadialGradient(fx, fy, 2, fx, fy, rw * 1.3); g.addColorStop(0, "rgba(255,160,60,.95)"); g.addColorStop(1, "rgba(255,209,102,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fx, fy, rw * 1.3, rh * 0.9, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(p[0] + rw * 0.1, p[1] + rh * 0.45, rw * 1.05, rh * 1.05, 0, 0, 7); ctx.fill();
      ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(p[0], p[1] + rh * 0.28, rw, rh, 0, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p[0], p[1] - rh * 0.12, rw, rh, 0, 0, 7); ctx.fill(); ctx.strokeStyle = k.me ? "#ffd166" : "rgba(255,255,255,.8)"; ctx.lineWidth = Math.max(2, rw * (k.me ? 0.1 : 0.07)); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(p[0] + ca * rw * 0.8, p[1] - rh * 0.12 + sa * rh * 0.8, rw * 0.16, rh * 0.16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#1a1e3d"; ctx.beginPath(); ctx.ellipse(p[0], p[1] - rh * 0.12, rw * 0.58, rh * 0.58, 0, 0, 7); ctx.fill();
      var hs = rw * 1.25, top = p[1] - rh * 0.1 - hs * 0.98;
      if (k.img && k.img.complete && k.img.naturalWidth) { ctx.imageSmoothingEnabled = false; ctx.drawImage(k.img, p[0] - hs / 2, top, hs, hs * 92 / 96); }
      else { ctx.fillStyle = "#f2c49b"; ctx.beginPath(); ctx.arc(p[0], top + hs * 0.5, hs * 0.4, 0, 7); ctx.fill(); }
      label(p[0], top - 4, k.name, k.me ? "#ffd166" : "rgba(14,18,40,.85)", k.me ? "#231a00" : "#fff", 12);
    }
    function drawBall(b) {
      var f = pr(b.x, b.y), p = pr(b.x, b.y, b.z + BR), R = BR * S * p[2] * 0.9;
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(f[0], f[1], R * 0.95, R * 0.5, 0, 0, 7); ctx.fill();
      var g = ctx.createRadialGradient(p[0] - R * 0.3, p[1] - R * 0.35, R * 0.1, p[0], p[1], R); g.addColorStop(0, "#fff"); g.addColorStop(1, "#c9d0f5");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, 7); ctx.fill(); ctx.strokeStyle = "#5a62a8"; ctx.lineWidth = 3; ctx.stroke();
      var rot = calm() ? -0.4 : (b.x + b.y) * 0.25; ctx.strokeStyle = "rgba(90,98,168,.55)"; ctx.beginPath(); ctx.ellipse(p[0], p[1], R * 0.95, R * 0.35, rot, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.ellipse(p[0], p[1], R * 0.35, R * 0.95, rot, -1.2, 1.6); ctx.stroke();
    }
    function drawPad(pad) {
      var u = UP[pad.k], p = pr(pad.x, pad.y), kk = p[2], on = G.pad === pad;
      ctx.globalAlpha = on ? 0.55 : 0.32; ctx.fillStyle = u[4]; ctx.beginPath(); ctx.ellipse(p[0], p[1], 3.6 * S * kk, 2.2 * S * kk, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      quad([[pad.x - 2.2, pad.y - 2.2], [pad.x + 2.2, pad.y - 2.2], [pad.x + 2.2, pad.y + 2.2], [pad.x - 2.2, pad.y + 2.2]], "#30386f");
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, 0.6); ctx.strokeStyle = u[4]; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(-1.8 * S * kk, -1.8 * S * kk, 3.6 * S * kk, 3.6 * S * kk, 8); ctx.stroke();
      ctx.fillStyle = u[4]; var z = S * kk * 0.9; ctx.beginPath(); ctx.moveTo(z * 0.25, -z * 0.9); ctx.lineTo(-z * 0.55, z * 0.1); ctx.lineTo(-z * 0.05, z * 0.1); ctx.lineTo(-z * 0.25, z * 0.9); ctx.lineTo(z * 0.55, -z * 0.1); ctx.lineTo(z * 0.05, -z * 0.1); ctx.fill(); ctx.restore();
      var px = pad.x + 2.6, py = pad.y - 2; line([px, py, 0], [px, py, 4.2], "#cfd6ff", 3);
      var q = pr(px, py, 4.4), lv = G.lvl[pad.k], text = u[1] + (lv >= 3 ? "  max" : "  " + price(pad.k) + " gems");
      ctx.font = "600 12px Lexend, system-ui, sans-serif"; var w = ctx.measureText(text).width + 16;
      ctx.fillStyle = "#262c58"; ctx.strokeStyle = u[4]; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(q[0] - w / 2, q[1] - 24, w, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, q[0], q[1] - 11);
    }
    function pointer(el, wx, wy, text, col) {
      var p = pr(wx, wy), m = 46, inside = p[0] > m && p[0] < W - m && p[1] > m && p[1] < H - m;
      if (inside) { el.style.display = "none"; return; }
      var x = clamp(p[0], 70, W - 70), y = clamp(p[1], 30, H - 30), a = Math.atan2(p[1] - H / 2, p[0] - W / 2) * 180 / Math.PI;
      if (el._t !== text) { el._t = text; el.innerHTML = "<i>" + ICO.arrow + "</i>" + text; el.style.borderColor = col; el.firstChild.style.color = col; }
      el.style.display = "flex"; el.style.left = x + "px"; el.style.top = y + "px"; el.firstChild.style.transform = "rotate(" + a + "deg)";
    }
    function draw() {
      // the camera follows you, looking a little ahead
      var tx = clamp(me.x + me.vx * 0.25, 14, PW - 14), ty = clamp(me.y + me.vy * 0.2 + 2, 6, PH - 4);
      G.cam.x += (tx - G.cam.x) * 0.08; G.cam.y += (ty - G.cam.y) * 0.08;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#171b3a"; ctx.fillRect(0, 0, W, H);
      var wt = pr(0, 0, 4)[1]; ctx.fillStyle = "#22284f"; ctx.fillRect(0, 0, W, Math.max(0, wt));
      for (var n = 0; n < dots.length; n++) { var dx = ((dots[n][0] * 1800 - G.cam.x * S * 0.5) % 1800 + 1800) % 1800 - 200, dy = dots[n][1] * (wt - 8); if (dy < 2) continue; ctx.globalAlpha = 0.5; ctx.fillStyle = ["#ff6b6b", "#ffd166", "#4cc9f0", "#b388eb", "#90be6d"][dots[n][2]]; ctx.beginPath(); ctx.arc(dx, dy, 3, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (n = 0; n < Math.ceil(PW / 10); n++) quad([[n * 10, 0], [Math.min(PW, n * 10 + 10.05), 0], [Math.min(PW, n * 10 + 10.05), PH], [n * 10, PH]], n % 2 ? "#3f8f63" : "#398559");
      quad([[0, 0], [PW * 0.18, 0], [PW * 0.18, PH], [0, PH]], BLUE, 0.16); quad([[PW * 0.82, 0], [PW, 0], [PW, PH], [PW * 0.82, PH]], ORANGE, 0.16);
      line([PW / 2, 0], [PW / 2, PH], "rgba(255,255,255,.8)", 3);
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3;
      [[PW / 2, 0, 6.3, 8], [0, -Math.PI / 2, Math.PI / 2, 12], [PW, Math.PI / 2, Math.PI * 1.5, 12]].forEach(function (c) { ctx.beginPath(); for (var a = 0; a <= 24; a++) { var t = c[1] + (c[2] - c[1]) * a / 24, q = pr(c[0] + Math.cos(t) * c[3], PH / 2 + Math.sin(t) * c[3]); a ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); });
      for (n = 0; n < Math.ceil(PW / 8); n++) quad([[n * 8, 0, 0], [Math.min(PW, n * 8 + 8.05), 0, 0], [Math.min(PW, n * 8 + 8.05), 0, 4], [n * 8, 0, 4]], n % 2 ? "#4a54a0" : "#525cae");
      quad([[-2.2, 0, 4], [PW + 2.2, 0, 4], [PW + 2.2, -1.2, 4], [-2.2, -1.2, 4]], "#7d88d6");
      pads.forEach(drawPad);
      sideWall(true, false); sideWall(false, false); drawGoal(true, false); drawGoal(false, false);
      // gold arrow on a ring round your kart: always points at the nearest ball
      var nb = nearestBall(me), mp = pr(me.x, me.y), rw = 4 * S * mp[2], rh = rw * 0.6, an = Math.atan2((nb.y - me.y) * 0.6, nb.x - me.x), far = Math.hypot(nb.x - me.x, nb.y - me.y) > 9;
      ctx.globalAlpha = far ? 1 : 0.35; ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.ellipse(mp[0], mp[1], rw, rh, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(mp[0] + Math.cos(an) * rw, mp[1] + Math.sin(an) * rh); ctx.rotate(an); ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#231a00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-6, -13); ctx.lineTo(-6, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
      var sprites = karts.map(function (k) { return [k.y, drawKart, k]; }).concat(balls.map(function (b) { return [b.y, drawBall, b]; }));
      sprites.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (s) { s[1](s[2]); });
      drawGoal(true, true); drawGoal(false, true); sideWall(true, true); sideWall(false, true);
      quad([[-2.2, PH, 0], [PW + 2.2, PH, 0], [PW + 2.2, PH, 1.2], [-2.2, PH, 1.2]], "#3d478f"); quad([[-2.2, PH, 1.2], [PW + 2.2, PH, 1.2], [PW + 2.2, PH + 2.2, 1.2], [-2.2, PH + 2.2, 1.2]], "#7d88d6");
      pointer($("bb-p-own"), 0, PH / 2, "Your goal", BLUE); pointer($("bb-p-their"), PW, PH / 2, "Their goal", ORANGE);
      var np = pads[0], nd = 1e9; pads.forEach(function (p) { var d = Math.hypot(p.x - me.x, p.y - me.y); if (d < nd) { nd = d; np = p; } });
      pointer($("bb-p-pit"), np.x, np.y, "Pit stop", "#ffd166");
      // mini map
      var ms = Math.min(170 / PW, 104 / PH), ox = (180 - PW * ms) / 2, oy = (112 - PH * ms) / 2;
      mini.clearRect(0, 0, 180, 112); mini.fillStyle = "#398559"; mini.fillRect(ox, oy, PW * ms, PH * ms); mini.strokeStyle = "rgba(255,255,255,.7)"; mini.lineWidth = 1; mini.strokeRect(ox, oy, PW * ms, PH * ms);
      mini.beginPath(); mini.moveTo(ox + PW * ms / 2, oy); mini.lineTo(ox + PW * ms / 2, oy + PH * ms); mini.stroke();
      mini.fillStyle = BLUE; mini.fillRect(ox - 4, oy + (PH / 2 - GH / 2) * ms, 4, GH * ms); mini.fillStyle = ORANGE; mini.fillRect(ox + PW * ms, oy + (PH / 2 - GH / 2) * ms, 4, GH * ms);
      karts.forEach(function (k) { mini.fillStyle = k.me ? "#ffd166" : k.team ? ORANGE : BLUE; mini.beginPath(); mini.arc(ox + k.x * ms, oy + k.y * ms, k.me ? 4.5 : 3.2, 0, 7); mini.fill(); });
      balls.forEach(function (b) { mini.fillStyle = "#fff"; mini.strokeStyle = "#222"; mini.beginPath(); mini.arc(ox + b.x * ms, oy + b.y * ms, 3.4, 0, 7); mini.fill(); mini.stroke(); });
    }

    // ---------------------------------------------------------------- loop
    var last = 0, acc = 0, hudT = 0;
    function frame(t) {
      if (!G || !root.contains(cv)) return stop();
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
      if (!G.paused && !G.over) { acc += dt; while (acc >= DT && !G.over) { step(); acc -= DT; } }
      draw(); popup();
      if (t - hudT > 200) { hudT = t; hud(); }
    }
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(stage); else window.addEventListener("resize", size);
    size(); hud(); howTo(true); raf = requestAnimationFrame(frame);
    // test hook (Playwright): lets a test read the state and step the world
    window.MBZ_BB_TEST = { G: G, step: step, answer: answer, buy: buy, pads: pads };
  }

  setupScreen();
})();
