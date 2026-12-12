/* Bumper Ball, stage 1 (Zack, 2026-12-12): solo practice at /play/bumper-ball/.
   Our own kart football game: drive a bumper kart into a big bouncy ball, tilted camera that follows you.
   Right answers fill the boost bar and give gems; gems buy kart upgrades at pit stops by the walls.
   Everything runs in this browser (computer karts, no server). Stage 2 (live class matches) is not built yet.
   It sits on the shared game shell (assets/game.js, role "solo", window.MBZ_SHELL): the same banner, topic picker,
   top row, time bar, question card, How to play slides and Exit as the hosted games. Only the pitch, pit stop
   pop-up and controls strip are its own (assets/bumper.css, bb-*). Page: build.py build_bumper().
   Notes: docs/handoff.md "Bumper Ball". */
(function () {
  "use strict";
  var SH = window.MBZ_SHELL, CFG = window.MBZ_GAME || {};
  if (!SH) return;
  var root = SH.root, esc = SH.esc, ICO = SH.ICO;
  var FX = function () { return window.MBZFX; };
  var BLUE = "#3f7be0", ORANGE = "#f08c2e", BLUE_D = "#1f4a9a", ORANGE_D = "#a8580f";
  var SIZES = { s: { w: 70, h: 42, n: 2, balls: 1, name: "Small", line: "2 v 2, 1 ball" },
                m: { w: 100, h: 60, n: 3, balls: 1, name: "Medium", line: "3 v 3, 1 ball" },
                l: { w: 130, h: 78, n: 5, balls: 2, name: "Big", line: "5 v 5, 2 balls" } };
  // Computer kart levels: [name, speed, boost refill a second, hit power] (Zack, 2026-12-12: an Extreme level
  // that is really really good, and computer karts with loads of boost)
  var LEVELS = { easy: ["Easy", 0.6, 8, 0], normal: ["Normal", 0.76, 14, 0.1], hard: ["Hard", 0.9, 22, 0.2], extreme: ["Extreme", 1.04, 40, 0.35] };
  // Pit stop upgrades: [key, name, what it does, gem price for level 1 (x level after that), colour]
  var UPS = [["engine", "Faster engine", "Higher top speed", 20, "#ff9f43"], ["bumper", "Big bumper", "Hit the ball harder", 30, "#e05a6a"],
             ["boost", "Long boost", "Boost lasts longer", 25, "#7be08f"], ["grip", "Better grip", "Turn without sliding", 20, "#4cc9f0"],
             ["magnet", "Ball magnet", "The ball drifts towards you", 35, "#b388eb"]];
  var UP = {}; UPS.forEach(function (u) { UP[u[0]] = u; });
  // Computer karts are always called Bob (Zack, 2026-12-12). In class matches (stage 2) Bobs will fill up a short team.
  var BOT_NAME = "Bob";
  // Kart speed for everyone (setup, Zack 2026-12-12: "make them slower"), and energy to drive (on by default)
  var SPEEDS = { slow: ["Slow", 0.7], normal: ["Normal", 0.85], fast: ["Fast", 1] };
  var E_DRIVE = 1.6, E_BOOST = 26, E_LOW = 25, E_RIGHT = 34, CRAWL = 0.3;
  var LOOKS = [{ skin: 5, hair: "curly", hairC: 0, top: "jumper_red" }, { skin: 2, hair: "long", hairC: 3, top: "tee_purple" },
               { skin: 6, hair: "short", hairC: 0, top: "puffer_mustard", hat: "beanie_coral" }, { skin: 0, hair: "long", hairC: 4, top: "polo_green" },
               { skin: 3, hair: "short", hairC: 1, top: "space_white" }, { skin: 4, hair: "bun", hairC: 0, top: "jacket_coral" },
               { skin: 7, hair: "short", hairC: 0, top: "football_red", hat: "cap_navy" }, { skin: 1, hair: "short", hairC: 2, top: "lab_teal" },
               { skin: 2, hair: "long", hairC: 7, top: "hoodie_purple" }];
  // The flat teal gem every game uses for shop money (same drawing as Server Tycoon and Bug Hunt)
  var GEM = '<svg class="b-coin" viewBox="0 0 100 100" aria-hidden="true"><path fill="#2ec4b6" d="M25 15h50l20 25-45 50L5 40z"/><path fill="#5fe0d3" d="M25 15h50L60 40H40z"/><path fill="#1a9e92" d="M5 40h35l10 50z"/><path fill="#8af0e6" d="M40 40h20L50 90z"/></svg>';
  var BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h12M11 6l6 6-6 6"/></svg>';
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var calm = function () { return document.documentElement.getAttribute("data-motion") === "reduce"; };

  var KEY = "mbz-bb-setup";
  var setup = Object.assign({ subs: [], tab: "gcse", mins: 5, size: "m", level: "normal", sound: "on", speed: "normal", energy: "on" }, SH.get(KEY) || {});
  if (!Array.isArray(setup.subs)) setup.subs = [];
  var G = null, raf = 0;

  // A character's head as a picture for the canvas (assets/avatar.js draws it); a plain face if that isn't loaded
  function headImg(look) {
    var img = new Image();
    try {
      var s = window.MBZA.svg(window.MBZA.CROP.head, look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="92" ');
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    } catch (e) { img = null; }
    return img;
  }
  function user() { var u = SH.get("mbz-user"); return u && u.nick ? u : null; }
  function myLook() { var u = user(); return (u && u.look && u.look !== "guest" && typeof u.look === "object") ? u.look : { skin: 1, hair: "short", hairC: 0, top: "hoodie_teal" }; }

  // ------------------------------------------------------------------ sound effects (Zack, 2026-12-12)
  // All made in the browser with Web Audio (no sound files, nothing to licence). Short and soft, so a room full of
  // them isn't awful. Off with the setup switch or the M key.
  var SFX = (function () {
    var ac = null, master = null, noiseBuf = null, boostSrc = null, boostGain = null, last = {};
    function ok() { return setup.sound !== "off"; }
    function ctx() {
      if (!ac) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); }
      if (ac.state === "suspended") ac.resume();
      return ac;
    }
    function noise() {
      if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      return noiseBuf;
    }
    // one note: wave type, start and end pitch, length, loudness, delay
    function tone(type, f1, f2, len, vol, at) {
      var c = ctx(); if (!c) return; var t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t); if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + len + 0.02);
    }
    function hiss(len, vol, freq, at, q) {
      var c = ctx(); if (!c) return; var t = c.currentTime + (at || 0), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = noise(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q || 1;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + len + 0.05);
    }
    // the same sound can't pile up faster than every ms milliseconds
    function gap(k, ms) { var n = Date.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; }
    var api = {
      kick: function (power, mine) { if (!ok() || !gap("kick" + (mine ? 1 : 0), 90)) return; var v = Math.min(1, power / 30) * (mine ? 0.55 : 0.25); tone("sine", 160, 55, 0.16, v); hiss(0.06, v * 0.4, 900); },
      bump: function () { if (!ok() || !gap("bump", 140)) return; tone("triangle", 220, 90, 0.12, 0.3); tone("square", 520, 300, 0.06, 0.05); },
      right: function () { if (!ok()) return; tone("triangle", 660, 660, 0.12, 0.22); tone("triangle", 990, 990, 0.2, 0.22, 0.09); },
      wrong: function () { if (!ok()) return; tone("sine", 300, 200, 0.25, 0.18); },
      buy: function () { if (!ok()) return; [880, 1175, 1568].forEach(function (f, i) { tone("square", f, f, 0.09, 0.07, i * 0.06); }); },
      // a referee's whistle: one blast for kick off, two (short, long) for full time
      whistle: function (end) {
        if (!ok()) return;
        (end ? [[0, 0.22], [0.32, 0.55]] : [[0, 0.4]]).forEach(function (b) { tone("sine", 2350, 2300, b[1], 0.12, b[0]); tone("sine", 2420, 2380, b[1], 0.05, b[0]); });
      },
      goal: function (ours) {
        if (!ok()) return;
        if (ours) { [523, 659, 784, 1047].forEach(function (f, i) { tone("square", f, f, 0.16, 0.08, i * 0.11); }); hiss(1.6, 0.2, 1400, 0.1, 0.6); }
        else { tone("sawtooth", 196, 130, 0.5, 0.07); hiss(0.9, 0.08, 900, 0.05, 0.6); }
      },
      // a soft rushing sound while you hold boost
      boost: function (on) {
        if (!ok()) on = false;
        if (on && !boostSrc) {
          var c = ctx(); if (!c) return; var f = c.createBiquadFilter();
          boostSrc = c.createBufferSource(); boostSrc.buffer = noise(); boostSrc.loop = true; f.type = "bandpass"; f.frequency.value = 650; f.Q.value = 0.8;
          boostGain = c.createGain(); boostGain.gain.setValueAtTime(0.0001, c.currentTime); boostGain.gain.exponentialRampToValueAtTime(0.14, c.currentTime + 0.12);
          boostSrc.connect(f); f.connect(boostGain); boostGain.connect(master); boostSrc.start();
        } else if (!on && boostSrc) {
          var t = ac.currentTime, s0 = boostSrc; boostGain.gain.cancelScheduledValues(t); boostGain.gain.setValueAtTime(boostGain.gain.value, t); boostGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
          s0.stop(t + 0.2); boostSrc = null;
        }
      },
      stop: function () { api.boost(false); }
    };
    return api;
  })();

  // ------------------------------------------------------------------ setup screen (same parts as the Host a game setup)
  function seg(key, opts) {
    return '<div class="g-seg">' + opts.map(function (o) {
      return '<button type="button" class="g-chip" data-set="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(setup[key]) === String(o[0])) + '">' + o[1] + "</button>"; }).join("") + "</div>";
  }
  function info(t) { return '<button type="button" class="g-info" data-tip="' + esc(t) + '" aria-label="What does this do?">i</button>'; }
  function isKs(c) { return /^Y/.test(c); }
  function setupScreen() {
    cancelAnimationFrame(raf); G = null; SH.stop();
    var you = root.querySelector(":scope > .g-you"); if (you) you.remove();
    root.setAttribute("data-g", "circuit");
    var C = window.MBZ_CARDS, sc = C && C.has("bumper") ? C.scene("bumper") : "";
    SH.draw('<div class="g-banner g-k-battle">' + (sc ? '<span class="g-tile gc-play g-bart g-k-battle"><span class="g-tart">' + sc + "</span></span>" : '<span class="g-bico">' + SH.gameIcon("bumper") + "</span>") +
      '<div class="g-btext"><p class="g-bname">Bumper Ball ' + info("Kart football. Drive your bumper kart into the big ball and knock it into the other team's goal. Right answers fill your boost and give you gems for upgrades. This is practice against computer karts.") +
      '<span class="g-bbadges g-bbin"><span class="g-bbadge">' + ICO.person + 'Solo</span><span class="g-bbadge">Battle</span></span></p>' +
      '<p class="g-bline">' + (C ? C.list("bumper") : []).map(function (t, i) { return "<span><i>" + (i + 1) + "</i>" + esc(t) + "</span>"; }).join("") + "</p></div>" +
      '<button type="button" class="gbtn g-ghost g-small" id="pickgame">Change game</button></div>' +
      '<div class="setup">' + SH.topicsCard() +
      '<div style="display:flex;flex-direction:column;gap:14px"><h3 class="g-sec"><i class="g-stepno">2</i>Game</h3>' +
      '<div class="gcard"><p class="g-lbl">Game length</p>' + seg("mins", [[3, "3 min"], [5, "5 min"], [8, "8 min"], [10, "10 min"]]) + "</div>" +
      '<div class="gcard"><p class="g-lbl">Arena size' + info("Small is 2 against 2 with one ball. Medium is 3 against 3 with one ball. Big is 5 against 5 with two balls.") + "</p>" +
      seg("size", Object.keys(SIZES).map(function (k) { return [k, SIZES[k].name]; })) + "</div>" +
      '<div class="gcard"><p class="g-lbl">Computer karts' + info("How fast and clever the other karts (all called Bob) are, on both teams. Extreme Bobs are really good and boost nearly all the time.") + "</p>" +
      seg("level", Object.keys(LEVELS).map(function (k) { return [k, LEVELS[k][0]]; })) + "</div>" +
      '<div class="gcard"><p class="g-lbl">Kart speed' + info("How fast every kart drives, before any boost. Slow is calmer and easier to steer.") + "</p>" +
      seg("speed", Object.keys(SPEEDS).map(function (k) { return [k, SPEEDS[k][0]]; })) + "</div>" +
      '<div class="gcard"><p class="g-lbl">Energy to drive' + info("On: driving uses a little energy and boosting uses a lot. Right answers fill it up. When it runs out your kart crawls very slowly until you answer, and you get a warning first. Off: driving is free and energy is only used for boost.") + "</p>" +
      seg("energy", [["on", "On"], ["off", "Off"]]) + "</div>" +
      '<div class="gcard"><p class="g-lbl">Sound effects' + info("Bumps, kicks, boosts, goals and right answers make a sound. Press M during the game to switch them on or off.") + "</p>" +
      seg("sound", [["on", "On"], ["off", "Off"]]) + "</div>" +
      '<button type="button" class="gbtn g-startbig" id="go">' + ICO.play + 'Play</button><p class="gm g-small" role="status" id="setmsg"></p></div></div>');
    // The topics card gets its step number, like the Host a game setup
    var l = root.querySelector(".tp-wrap .g-lbl"); if (l) { l.classList.add("g-sechead"); l.innerHTML = '<i class="g-stepno">1</i>Topics'; }
    function note() {
      var n = setup.subs.filter(function (c) { return isKs(c) === (setup.tab === "ks3"); }).length, m = root.querySelector("#setmsg");
      if (m) m.textContent = n ? "" : "No topics ticked, so questions come from every " + (setup.tab === "ks3" ? "KS3" : "GCSE") + " topic.";
    }
    SH.topics(setup, KEY, CFG.topics || [], note);
    note();
    root.querySelectorAll("[data-set]").forEach(function (b) { b.onclick = function () {
      var k = b.getAttribute("data-set"), v = b.getAttribute("data-v");
      setup[k] = k === "mins" ? +v : v; SH.put(KEY, setup);
      root.querySelectorAll('[data-set="' + k + '"]').forEach(function (x) { x.setAttribute("aria-pressed", x === b); });   // in place: no button moves
    }; });
    root.querySelector("#go").onclick = start;
    root.querySelector("#pickgame").onclick = function () { location.href = "/play/"; };
  }

  // ------------------------------------------------------------------ start a match
  function start() {
    var b = root.querySelector("#go"); if (b) b.disabled = true;
    var fail = function (t) { if (!root.querySelector("#setmsg")) setupScreen(); var m = root.querySelector("#setmsg"), g = root.querySelector("#go"); if (m) m.textContent = t; if (g) g.disabled = false; };
    SH.bank().then(function (bank) {
      var ks = setup.tab === "ks3", subs = setup.subs.filter(function (c) { return isKs(c) === ks; });
      if (!subs.length) (CFG.topics || []).forEach(function (t) { if (isKs(t.code) === ks) subs = subs.concat(t.subs); });
      var qs = SH.pickQuestions(bank, subs, 400);
      if (!qs.length) return fail("No questions found for those topics yet. Tick another one.");
      play(qs);
    }, function () { fail("Couldn't load the questions. Check the internet and try again."); });
  }

  function play(qs) {
    var Z = SIZES[setup.size] || SIZES.m, PW = Z.w, PH = Z.h, GH = Math.round(PH * 0.38), u = user(), useE = setup.energy !== "off", EN = useE ? "energy" : "boost";
    root.setAttribute("data-g", "bumper");
    // The You pill, then gems right after the name (the same place in every game), boost, the score and the time left
    var you = root.querySelector(":scope > .g-you") || document.createElement("p");
    you.className = "g-you"; you.innerHTML = '<span class="g-youface" id="bb-face"></span><span>You are <b>' + esc(u ? u.nick : "Guest") + "</b></span>";
    root.insertBefore(you, root.firstChild);
    SH.draw('<div class="spread"><div id="c-hud" class="g-row c-hud"><span class="pill g-gems tabnum" id="bb-gems" title="Gems: spend them at a pit stop">' + GEM + "<b>0</b></span>" +
      '<span class="c-energy" id="bb-en" title="' + (useE ? "Energy: driving uses a little, holding Space to boost uses a lot" : "Boost: hold Space to use it") + '"><span class="c-en tabnum">' + BOLT + '<b id="bb-bn">50</b></span><span class="c-bar" aria-hidden="true"><i id="bb-boost"></i></span></span>' +
      '<span class="pill bb-score"><b class="bb-b">Blue <span id="bb-sb">0</span></b><em>v</em><b class="bb-o"><span id="bb-so">0</span> Orange</b></span></div>' +
      '<span class="g-row"><span class="pill tabnum" id="tleft"></span></span></div>' +
      '<div class="c-grid"><div class="c-play"><div class="bb-stage" id="bb-stage"><div class="c-empty" id="bb-empty" role="alert" hidden></div><canvas id="bb-cv" class="c-cv" role="img" aria-label="The arena. Drive with W, A, S, D or the arrow keys. Hold Space to boost."></canvas>' +
      '<canvas id="bb-mini" class="bb-mini" width="180" height="112" aria-hidden="true"></canvas>' +
      '<div class="bb-ptr" id="bb-p-own"></div><div class="bb-ptr" id="bb-p-their"></div><div class="bb-ptr bb-ptr-pit" id="bb-p-pit"></div>' +
      '<div class="bb-pop" id="bb-pop" hidden></div><div class="bb-flash" id="bb-flash" role="status" hidden></div></div>' +
      '<div class="bb-keys" aria-label="Controls"><span><span class="bb-wasd"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>Drive</span>' +
      '<span><kbd class="bb-space">Space</kbd>Hold to boost</span><span><kbd>B</kbd>Buy at a pit stop</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd>Answer</span><span id="bb-snd"><kbd>M</kbd>' + (setup.sound === "off" ? "Sound off" : "Sound on") + "</span></div></div>" +
      '<div class="c-q" id="c-q"></div></div>');
    var $ = function (id) { return root.querySelector("#" + id); };
    var cv = $("bb-cv"), ctx = cv.getContext("2d"), stage = $("bb-stage"), mini = $("bb-mini").getContext("2d");
    var me = { x: PW * 0.3, y: PH / 2, vx: 0, vy: 0, ang: 0, team: 0, name: "You", me: true, img: headImg(myLook()), spin: 0 };
    try { $("bb-face").innerHTML = window.MBZA.svg(window.MBZA.CROP.head, myLook()); } catch (e) {}
    var karts = [me], looks = shuffle(LOOKS.slice());
    for (var i = 1; i < Z.n * 2; i++) karts.push({ x: 0, y: 0, vx: 0, vy: 0, ang: 0, team: i < Z.n ? 0 : 1, name: BOT_NAME, bot: true, boost: 100, img: headImg(looks[(i - 1) % looks.length]), spin: 0, wob: Math.random() * 9 });
    var balls = []; for (i = 0; i < Z.balls; i++) balls.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, last: null });
    var pads = [["engine", 0.25, 5], ["bumper", 0.5, 5], ["boost", 0.75, 5], ["grip", 0.25, PH - 5], ["magnet", 0.5, PH - 5], ["engine", 0.75, PH - 5]].map(function (p) { return { k: p[0], x: PW * p[1], y: p[2] }; });
    G = { PW: PW, PH: PH, karts: karts, balls: balls, me: me, score: [0, 0], gems: 0, boost: 50, lvl: { engine: 0, bumper: 0, boost: 0, grip: 0, magnet: 0 },
          left: setup.mins * 60, total: setup.mins * 60, pause: 0, paused: false, live: false, cam: { x: me.x, y: me.y }, keys: {}, qs: qs, qi: 0, right: 0, asked: 0, mine: 0, over: false, pad: null,
          bot: LEVELS[setup.level] || LEVELS.normal };
    G.botK = G.bot[1];
    G.spd = (SPEEDS[setup.speed] || SPEEDS.normal)[1]; G.useE = setup.energy !== "off";
    if (G.useE) G.boost = 60;
    // The shell's view of this match (like a hosted game's state): it drives the top row buttons, the time bar,
    // the How to play slides before kick off and the How to play card
    var ST = SH.play({ mode: "bumper", phase: "live", startAt: Date.now() + 17000, endsAt: 0, settings: {} });
    ST.endsAt = ST.startAt + G.total * 1000;
    G.state = ST;
    function kickIn(ms) { ST.startAt = Date.now() + ms; ST.endsAt = ST.startAt + G.total * 1000; SH.intro(ST); wireSkip(); }
    function wireSkip() { var sk = root.querySelector(":scope > .g-intro .g-iskip"); if (sk) sk.onclick = function () { kickIn(3600); }; }
    SH.intro(ST); wireSkip();
    var KR = 2.3, BR = 2.6;
    function kickoff() {
      var per = [[0.3, 0.5], [0.18, 0.25], [0.18, 0.75], [0.36, 0.2], [0.36, 0.8]], c = [0, 0];
      karts.forEach(function (k) { var p = per[c[k.team]++ % 5]; k.x = PW * (k.team ? 1 - p[0] : p[0]); k.y = PH * p[1]; k.vx = k.vy = 0; k.ang = k.team ? Math.PI : 0; k.spin = 0; });
      balls.forEach(function (b, n) { b.x = PW / 2; b.y = PH * (balls.length > 1 ? (n ? 0.7 : 0.3) : 0.5); b.vx = b.vy = b.vz = b.z = 0; b.last = null; });
    }
    kickoff();

    // ---------------------------------------------------------------- questions (the same card as Paint Rush and Cloud Climb)
    var cur = null;
    // The question card always fits beside the pitch: if a long question or explanation would run off the bottom,
    // the whole card is scaled down a little (no scroll bars, nothing cut off)
    function fitQ() {
      var box = $("c-q"); if (!box) return;
      box.style.zoom = "";
      var have = box.parentNode.clientHeight, need = Math.max(box.offsetHeight, box.scrollHeight);
      if (have > 100 && need > have) box.style.zoom = Math.max(0.55, Math.floor(have / need * 96) / 100);
    }
    function nextQ() {
      var q = G.qs[G.qi++ % G.qs.length], box = $("c-q");
      cur = { q: q, done: false, wrong: false };
      box.innerHTML = '<p class="g-lbl">Answer to earn ' + EN + ' and gems</p><p class="g-big c-qtext g-qt">' + esc(q.q) + "</p>" +
        '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speaker + "Read aloud</button></div>" +
        SH.answersHTML(q, { buttons: true }) + '<div id="cfb"></div>';
      box.querySelector("#say").onclick = function () { SH.speak(q); this.blur(); };
      box.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () { answer(+b.getAttribute("data-i")); }; });
      fitQ();
    }
    function answer(n) {
      if (!cur || cur.done || !G.live || G.over || n >= cur.q.a.length) return;
      cur.done = true; G.asked++;
      var q = cur.q, ok = n === q.c, box = $("c-q"), btn = box.querySelector('.ans button[data-i="' + n + '"]'), from = btn && FX() ? FX().at(btn) : null;
      box.querySelector(".ans").outerHTML = SH.answersHTML(q, { right: q.c, picked: n });
      if (ok) SFX.right(); else SFX.wrong();
      if (ok) {
        G.right++; G.boost = clamp(G.boost + E_RIGHT, 0, 100); G.gems += 5;
        if (FX() && from) FX().fly(from, $("bb-gems"), GEM, { n: 5, stagger: 60 });
      }
      box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (ok ? "g-ok" : "g-no") + '" role="status"><b>' + (ok ? "Right! +" + E_RIGHT + " " + EN + " and +5 gems" : "Not this time.") + "</b>" +
        (ok ? "" : esc(q.why || "") + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      hud(); fitQ();
      var nx = box.querySelector("#nx");
      if (nx) { cur.wrong = true; nx.onclick = nextQ; }
      else setTimeout(function () { if (G && !G.over && cur && cur.q === q) nextQ(); }, 800);
    }
    nextQ();

    // ---------------------------------------------------------------- top row
    function hud() {
      var g = $("bb-gems"); if (!g) return;
      g.lastChild.textContent = G.gems;
      $("bb-boost").style.width = G.boost + "%"; $("bb-bn").textContent = Math.round(G.boost);
      $("bb-en").className = "c-energy" + (G.boost <= 0 ? " c-zero" : G.boost < (G.useE ? E_LOW : 20) ? " c-low" : "");
      // Warn before energy runs out, then say plainly what to do when it has (only when energy is used to drive)
      var em = $("bb-empty"), txt = !G.useE || !G.live ? "" : G.boost <= 0 ? "<b>Out of energy!</b> Your kart crawls. Answer a question to speed up." : G.boost < E_LOW ? "<b>Low energy.</b> Answer a question soon." : "";
      if (em._t !== txt) { em._t = txt; em.innerHTML = txt; em.hidden = !txt; em.classList.toggle("bb-low", G.boost > 0); }
      $("bb-sb").textContent = G.score[0]; $("bb-so").textContent = G.score[1]; $("tleft").textContent = SH.mmss(G.left) + " left";
    }

    // ---------------------------------------------------------------- keys
    var MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
    function key(e, down) {
      if (!G || G.over) return;
      var k = (e.key || "").toLowerCase(), t = e.target;
      if (t && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (G.paused) { if (!down) G.keys[k] = false; return; }
      if (MOVE[k] || k === " ") { G.keys[k] = down; e.preventDefault(); return; }
      if (!down) return;
      if (k !== "m" && !G.live) return;
      if (k === "m") { setup.sound = setup.sound === "off" ? "on" : "off"; SH.put(KEY, setup); if (setup.sound === "off") SFX.stop(); flash(setup.sound === "off" ? "Sound off" : "Sound on", "#3d4687", 900); var ms = $("bb-snd"); if (ms) ms.lastChild.textContent = setup.sound === "off" ? "Sound off" : "Sound on"; return; }
      if (k >= "1" && k <= "4") answer(+k - 1);
      else if (k === "b") buy();
      else if (k === "enter" && cur && cur.wrong) { e.preventDefault(); nextQ(); }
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
                    : '<button type="button" class="gbtn bb-buy" id="bb-buy" data-buyfx>Buy <kbd>B</kbd></button>');
      }
      p.innerHTML = '<div class="bb-ph"><i style="border-color:' + u[4] + ";color:" + u[4] + '">' + BOLT + "</i><div><b>" + u[1] + "</b><span>" + u[2] + '</span></div></div><div class="bb-lv">' + bars + "</div>" + body;
      var b = $("bb-buy"); if (b) b.onclick = function () { buy(true); b.blur(); };
    }
    function buy(clicked) {
      var pad = G.pad; if (!pad || G.lvl[pad.k] >= 3) return;
      var c = price(pad.k); if (G.gems < c) return;
      if (!clicked && FX()) { var at = FX().at($("bb-pop")); FX().sparkle(at, 12); if (FX().ring) FX().ring(at, "#2ec4b6", 70); }   // a click gets this from the shell
      G.gems -= c; G.lvl[pad.k]++; hud(); popup(); SFX.buy();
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
      var tx, ty, slow = 1, behind = 0;
      if (rank === 0) {
        var ux = gx - b.x, uy = gy - b.y, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        if (b.y < BR + 4 || b.y > PH - BR - 4) { ux = gx > b.x ? 1 : -1; uy = 0; }   // ball by a long wall: push it along the wall
        behind = ((b.x - k.x) * ux + (b.y - k.y) * uy) / (dme || 1);
        if (behind > 0.55) { tx = b.x + ux * 3; ty = b.y + uy * 3; slow = clamp(Math.hypot(gx - b.x, gy - b.y) / 22, 0.5, 1); }   // lined up: drive through the ball (gently near goal)
        else { var side = ((k.y - b.y) * ux - (k.x - b.x) * uy) > 0 ? 1 : -1;     // go round to the far side first
          tx = b.x - ux * (KR + BR + 2.5) + -uy * side * (behind < 0 ? 5 : 0); ty = b.y - uy * (KR + BR + 2.5) + ux * side * (behind < 0 ? 5 : 0); }
      } else {
        var f = rank === 1 ? 0.45 : 0.2; tx = own + (b.x - own) * f; ty = gy + (b.y - gy) * (rank === 1 ? 0.8 : 0.5) + Math.sin(G.left * 0.7 + k.wob) * 3;
      }
      var dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d < 1.2) dx = dy = 0;
      k.trying = d >= 3;
      // Bobs boost a lot: the attacker when it's lined up or far away, the others when they're well out of place
      k.boost = Math.min(100, k.boost + G.bot[2] * DT);
      var want = (rank === 0 && (slow === 1 && (d > 10 || behind > 0.55))) || (rank > 0 && d > 14);
      if (k.boosting ? k.boost <= 0 || !want : want && k.boost > 25) k.boosting = !k.boosting;
      if (k.boosting) k.boost = Math.max(0, k.boost - 30 * DT);
      var bk = k.boosting ? 1.6 : 1;
      drive(k, dx, dy, 16 * G.spd * G.botK * slow * bk, 34 * G.botK * (k.boosting ? 1.6 : 1), 1 + (G.bot[3] || 0));
    }
    var DT = 1 / 60;
    function step() {
      if (G.pause > 0) { G.pause -= DT; if (G.pause <= 0) kickoff(); return; }
      G.left -= DT; if (G.left <= 0) { G.left = 0; return finish(); }
      // you
      var dx = 0, dy = 0; for (var m in MOVE) if (G.keys[m]) { dx += MOVE[m][0]; dy += MOVE[m][1]; }
      var boosting = G.keys[" "] && G.boost > 0 && (dx || dy);
      if (boosting) G.boost = Math.max(0, G.boost - E_BOOST * (1 - 0.2 * G.lvl.boost) * DT);
      else if (G.useE && (dx || dy)) G.boost = Math.max(0, G.boost - E_DRIVE * DT);   // driving uses a little energy
      me.boosting = boosting; SFX.boost(!!boosting && !G.paused);
      var crawl = G.useE && G.boost <= 0 ? CRAWL : 1;
      var top = 16 * G.spd * (1 + 0.1 * G.lvl.engine) * crawl;
      drive(me, dx, dy, boosting ? top * 1.6 : top, boosting ? 62 : 38, 1 + 0.3 * G.lvl.grip);
      karts.forEach(function (k) { if (k.bot) botMove(k); });
      // No pinning (Zack, 2026-12-12): a kart that is trying to move but stuck (in a corner, against a wall or squashed
      // by others) for a second goes see-through for 1.5 s and slides out towards the middle. A kart that has just
      // been spun is safe for 2.5 s: it can't be spun again and rivals bounce off it softly, so nobody gets picked on.
      karts.forEach(function (k) {
        if (k.ghost > 0) k.ghost -= DT; if (k.safe > 0) k.safe -= DT;
        var trying = k.me ? (dx || dy) && !(G.useE && G.boost <= 0) : k.trying, sp = Math.hypot(k.vx, k.vy);
        k.stuck = trying && sp < 2.2 && k.spin <= 0 ? (k.stuck || 0) + DT : 0;
        if (k.stuck > 1 && !(k.ghost > 0)) { k.stuck = 0; k.ghost = 1.5; var mx = PW / 2 - k.x, my = PH / 2 - k.y, ml = Math.hypot(mx, my) || 1; k.vx = mx / ml * 12; k.vy = my / ml * 12; }
      });
      // karts bump karts
      for (var a = 0; a < karts.length; a++) for (var b2 = a + 1; b2 < karts.length; b2++) {
        var p = karts[a], q = karts[b2], nx = q.x - p.x, ny = q.y - p.y, d = Math.hypot(nx, ny);
        if (d >= KR * 2 || d < 0.001 || p.ghost > 0 || q.ghost > 0) continue;
        nx /= d; ny /= d; var ov = (KR * 2 - d) / 2; p.x -= nx * ov; p.y -= ny * ov; q.x += nx * ov; q.y += ny * ov;
        var rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (p.team !== q.team && (p.safe > 0 || q.safe > 0)) rv *= 0.35;
        if (rv > 0) { p.vx -= nx * rv * 0.8; p.vy -= ny * rv * 0.8; q.vx += nx * rv * 0.8; q.vy += ny * rv * 0.8;
          if (rv > 10 && (p.me || q.me)) SFX.bump();
          if (rv > 15 && p.team !== q.team) { var slow = Math.hypot(p.vx, p.vy) < Math.hypot(q.vx, q.vy) ? p : q; if (slow.spin <= 0 && !(slow.safe > 0)) { slow.spin = 0.7; slow.safe = 2.5; } } }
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
          if (rv > 0) { var pow = 1.45 + (k.me ? 0.22 * G.lvl.bumper + (me.boosting ? 0.25 : 0) : (G.bot[3] || 0) + (k.boosting ? 0.25 : 0));
            b.vx += nx * rv * pow; b.vy += ny * rv * pow; k.vx -= nx * rv * 0.25; k.vy -= ny * rv * 0.25; if (rv > 9) b.vz = Math.min(11, rv * 0.4); b.last = k; if (rv > 4) SFX.kick(rv, k.me); }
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
      G.score[team]++; G.pause = 2.2; SFX.goal(team === 0);
      var mine = team === 0, by = b.last && b.last.team === team ? b.last.name : "";
      if (mine && b.last === me) { G.gems += 10; G.mine++; }
      flash("GOAL! " + (team ? "Orange" : "Blue") + (by ? " (" + (by === "You" ? "you! +10 gems" : by) + ")" : ""), team ? ORANGE : BLUE, 2100);
      hud();
    }
    function finish() {
      G.over = true; ST.phase = "done"; stop(); SFX.whistle(true);
      var s = G.score, win = s[0] > s[1], msg = win ? "Blue wins. That's your team!" : s[0] < s[1] ? "Orange wins this time." : "It's a draw.";
      try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: G.right, total: G.asked, win: win, practice: true } })); } catch (e) {}
      var stat = function (n, t) { return '<div><div class="g-big tabnum">' + n + '</div><div class="gm">' + t + "</div></div>"; };
      SH.draw('<div class="bb-end"><div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px"><h2 class="g-big">Full time! ' + msg + "</h2>" +
        '<p class="bb-final"><b class="bb-b">Blue ' + s[0] + '</b><em>v</em><b class="bb-o">' + s[1] + " Orange</b></p></div>" +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center">' + stat(G.mine, G.mine === 1 ? "goal by you" : "goals by you") + stat(G.right + " of " + G.asked, "right") + stat(GEM + " " + G.gems, "gems left") + "</div>" +
        '<div class="bb-endrow"><button type="button" class="gbtn g-startbig" id="go">' + ICO.play + 'Play again</button><button type="button" class="gbtn g-ghost" id="bb-change">Change settings</button></div></div>');
      root.querySelector("#go").onclick = function () { this.disabled = true; start(); };
      root.querySelector("#bb-change").onclick = setupScreen;
      if (win && FX() && FX().confetti) FX().confetti(60);
    }
    function stop() { SFX.stop(); cancelAnimationFrame(raf); document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); window.removeEventListener("blur", blur); }

    // ---------------------------------------------------------------- drawing (tilted camera)
    var W = 0, H = 0, S = 20, dots = [], VIEW = { lo: 6, hi: PH - 4, above: 10, half: 20 };
    for (i = 0; i < 700; i++) dots.push([Math.random(), Math.random(), i % 5]);
    function size() { var r = stage.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); W = Math.max(200, r.width); H = Math.max(200, r.height); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      // Zoom so the pitch fills the box whatever its shape, and work out how far the camera may travel so the view
      // never runs off the pitch into empty space (the box is taller in full screen and on small windows)
      S = Math.max(W / 44, H / 30);
      var v = (H / 2) / (S * 0.6), below = (-1 + Math.sqrt(1 + 0.036 * v)) / 0.018, above = v / Math.max(0.3, 1 - 0.009 * v), half = W / 2 / S;
      var lo = above - 7, hi = PH + 0.9 - below; if (hi < lo) lo = hi = (lo + hi) / 2;
      VIEW = { lo: lo, hi: hi, above: above, half: half }; fitQ(); }
    // Side limits for the camera: work out how wide the view is on the row you are driving on (it changes with the
    // tilt), so the side wall stops at the screen edge there and you never see empty space beside it. Any gap further up
    // the screen shows the crowd stands, not blackness.
    function camX(ty, want, row) { var d = row - ty, k = d < 0 ? 1 / (1 - d * 0.009) : 1 + d * 0.009, hw = VIEW.half / k;
      var xl = hw - 2.2, xh = PW + 2.2 - hw; return xh < xl ? PW / 2 : clamp(want, xl, xh); }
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
      ctx.globalAlpha = k.ghost > 0 ? 0.45 : k.safe > 0 && Math.floor(k.safe * 6) % 2 ? 0.7 : 1;
      drawKart1(k); ctx.globalAlpha = 1;
    }
    function drawKart1(k) {
      var p = pr(k.x, k.y), kk = p[2], rw = KR * S * kk, rh = rw * 0.6, col = k.team ? ORANGE : BLUE, dk = k.team ? ORANGE_D : BLUE_D, ca = Math.cos(k.ang), sa = Math.sin(k.ang);
      if (k.boosting) { var fx = p[0] - ca * rw * 1.5, fy = p[1] - sa * rh * 1.5, g = ctx.createRadialGradient(fx, fy, 2, fx, fy, rw * 1.3); g.addColorStop(0, "rgba(255,160,60,.95)"); g.addColorStop(1, "rgba(255,209,102,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fx, fy, rw * 1.3, rh * 0.9, 0, 0, 7); ctx.fill(); }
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
      if (el._t !== text) { el._t = text; el.innerHTML = "<i>" + ARROW + "</i>" + text; el.style.borderColor = col; el.firstChild.style.color = col; }
      el.style.display = "flex"; el.style.left = x + "px"; el.style.top = y + "px"; el.firstChild.style.transform = "rotate(" + a + "deg)";
    }
    function draw() {
      // the camera follows you, looking a little ahead
      var ty = clamp(me.y + me.vy * 0.2 + 2, VIEW.lo, VIEW.hi), tx = camX(ty, me.x + me.vx * 0.25, clamp(me.y, 0, PH));
      G.cam.x += (tx - G.cam.x) * 0.08; G.cam.y += (ty - G.cam.y) * 0.08;
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#22284f"; ctx.fillRect(0, 0, W, H);
      // crowd stands all round the arena (only seen past the walls)
      for (var n = 0; n < dots.length; n++) { var dx = ((dots[n][0] * 1800 - G.cam.x * S * 0.5) % 1800 + 1800) % 1800 - 200, dy = ((dots[n][1] * 1400 - G.cam.y * S * 0.3) % 1400 + 1400) % 1400 - 200; ctx.globalAlpha = 0.5; ctx.fillStyle = ["#ff6b6b", "#ffd166", "#4cc9f0", "#b388eb", "#90be6d"][dots[n][2]]; ctx.beginPath(); ctx.arc(dx, dy, 3, 0, 7); ctx.fill(); }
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
      if (!G || G.over || !root.contains(cv)) return stop();
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min(0.1, (t - last) / 1000) : 0, now = Date.now(); last = t;
      // Paused while the How to play card or the Exit question is open; the match starts when the slides and 3, 2, 1 end
      G.paused = !!root.querySelector(":scope > .g-howcard:not([hidden]), :scope > .g-exitask:not([hidden])");
      if (!G.live && now >= ST.startAt) { G.live = true; acc = 0; SFX.whistle(false); }
      if (G.paused || !G.live) SFX.boost(false);
      if (G.live && !G.paused) { acc += dt; while (acc >= DT && !G.over) { step(); acc -= DT; } }
      if (G.over) return;
      if (G.live) { ST.endsAt = now + G.left * 1000; ST.startAt = ST.endsAt - G.total * 1000; }   // keeps the shell's time bar right through pauses
      draw(); popup();
      if (t - hudT > 200) { hudT = t; hud(); }
    }
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(stage); else window.addEventListener("resize", size);
    size(); hud(); raf = requestAnimationFrame(frame);
    // test hook (Playwright): lets a test read the state and step the world
    window.MBZ_BB_TEST = { G: G, step: step, answer: answer, buy: buy, pads: pads, kickIn: kickIn };
  }

  setupScreen();
})();
