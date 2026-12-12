/* Bumper Ball (Zack, 2026-12-12). Our own kart football game: drive a bumper kart into a big bouncy ball,
   tilted camera that follows you. Right answers fill energy and give gems; gems buy kart upgrades at pit stops.
   One engine (World + View below) runs three ways:
   - Solo practice at /play/bumper-ball/ against computer karts (always called Bob). Sits on the shared game shell
     (assets/game.js role "solo", window.MBZ_SHELL): banner, topic picker, top row, time bar, question card,
     How to play slides and Exit like the hosted games. Page: build.py build_bumper().
   - Class matches (stage 2): hosted from Host a game like every other game. game.js runs the lobby and polling and
     hands each state to MBZ_BUMPER.student(s, H) or MBZ_BUMPER.host(s, H) (like Paint Rush). The teacher's board runs
     the ball, goals and Bobs; each pupil drives their own kart. They talk over the live link (backend/api/live.mjs,
     WebSockets): pupils send their kart about 10 times a second (less on a slow connection), the board sends the
     whole pitch back. Questions, teams, pitches and the score go through the normal game API (backend/api/bumper.mjs).
   - Two pitches for big classes (half the class on each, both add to one team score), and teacher power tiles.
   Notes: docs/handoff.md "Bumper Ball". */
(function () {
  "use strict";
  var SH = window.MBZ_SHELL, CFG = window.MBZ_GAME || {};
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
  // Computer karts are always called Bob (Zack, 2026-12-12). In class matches Bobs fill up a short team.
  var BOT_NAME = "Bob";
  var SPEEDS = { slow: ["Slow", 0.7], normal: ["Normal", 0.85], fast: ["Fast", 1] };
  var E_DRIVE = 1.6, E_BOOST = 26, E_LOW = 25, E_RIGHT = 34, CRAWL = 0.3, GEMS_RIGHT = 5;
  // Teacher power tiles in class matches (Zack, 2026-12-12: "teacher button boosts"): [id, name, what it does, seconds]
  var POWERS = [["boost", "Boost for all", "Fills everyone's energy", 0], ["gems", "Gem shower", "10 gems for everyone", 0],
                ["giant", "Giant ball", "The ball grows for 20 seconds", 20], ["extra", "Extra ball", "One more ball for 30 seconds", 30],
                ["ice", "Ice floor", "Slippy for 15 seconds", 15], ["gold", "Golden goal", "The next goal counts double", 0]];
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
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsPut(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var KEY = "mbz-bb-setup";
  var setup = Object.assign({ subs: [], tab: "gcse", mins: 5, size: "m", level: "normal", sound: "on", speed: "normal", energy: "on" }, lsGet(KEY) || {});
  if (!Array.isArray(setup.subs)) setup.subs = [];

  // A character's head as a picture for the canvas (assets/avatar.js draws it); a plain face if that isn't loaded
  var heads = {};
  var BUST = "4 -14 92 106";   // in the flat drawing: the top of the hair down to just below the waist
  function headImg(look) {
    var key = JSON.stringify(look || {});
    if (heads[key]) return heads[key];
    var img = new Image();
    try {
      // Flat characters (2026-12-12): head and body down to the waist, so they sit up in the kart; pixel style: the head
      var flat = window.MBZA.style && window.MBZA.style() !== "pixel";
      var s = (flat ? window.MBZA.svg(BUST, look) : window.MBZA.svg(window.MBZA.CROP.head, look)).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="' + (flat ? 111 : 92) + '" ');
      img.bust = flat;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    } catch (e) { img = null; }
    return (heads[key] = img);
  }
  function user() { var u = lsGet("mbz-user"); return u && u.nick ? u : null; }
  function myLook() { var u = user(); return (u && u.look && u.look !== "guest" && typeof u.look === "object") ? u.look : { skin: 1, hair: "short", hairC: 0, top: "hoodie_teal" }; }

  // ------------------------------------------------------------------ sound effects (Zack, 2026-12-12)
  // All made in the browser with Web Audio (no sound files, nothing to licence). Short and soft, so a room full of
  // them isn't awful. Off with the setup switch or the M key. The teacher's board only plays goals and whistles.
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
    function gap(k, ms) { var n = Date.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; }
    var api = {
      kick: function (power, mine) { if (!ok() || !gap("kick" + (mine ? 1 : 0), 90)) return; var v = Math.min(1, power / 30) * (mine ? 0.55 : 0.25); tone("sine", 160, 55, 0.16, v); hiss(0.06, v * 0.4, 900); },
      bump: function () { if (!ok() || !gap("bump", 140)) return; tone("triangle", 220, 90, 0.12, 0.3); tone("square", 520, 300, 0.06, 0.05); },
      right: function () { if (!ok()) return; tone("triangle", 660, 660, 0.12, 0.22); tone("triangle", 990, 990, 0.2, 0.22, 0.09); },
      wrong: function () { if (!ok()) return; tone("sine", 300, 200, 0.25, 0.18); },
      buy: function () { if (!ok()) return; [880, 1175, 1568].forEach(function (f, i) { tone("square", f, f, 0.09, 0.07, i * 0.06); }); },
      power: function () { if (!ok()) return; [523, 784, 1047].forEach(function (f, i) { tone("triangle", f, f, 0.12, 0.12, i * 0.07); }); },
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

  // ================================================================== THE WORLD: one pitch and everything on it
  // Karts are one of three kinds: k.ctl (driven from this browser: you), k.bot (a Bob, run here), k.remote (someone
  // else's kart, moved to where the live link says it is). o: {Z (size), bot (level), spd, goals (false: the board
  // decides goals, used on pupils' screens), on: {goal(team, ball, points), kick(rv, kart), bump(rv, a, b)}}
  var KR = 2.3, BR = 2.6, BIG = 4.3, DT = 1 / 60;
  function kickSpot(team, i, PW, PH) {
    var per = [[0.3, 0.5], [0.18, 0.25], [0.18, 0.75], [0.36, 0.2], [0.36, 0.8]], p;
    if (i < 5) p = per[i]; else { var j = i - 5; p = [0.08 + (j % 4) * 0.09, 0.1 + (Math.floor(j / 4) % 6) * 0.16]; }
    return { x: PW * (team ? 1 - p[0] : p[0]), y: PH * p[1] };
  }
  function World(o) {
    var Z = o.Z, PW = Z.w, PH = Z.h, GH = Math.round(PH * 0.38), on = o.on || {};
    var W = { PW: PW, PH: PH, GH: GH, Z: Z, karts: [], balls: [], score: [0, 0], pause: 0, ko: 0, t: 0, goals: o.goals !== false,
              bot: o.bot || LEVELS.normal, spd: o.spd || 0.85, pw: { ice: 0, giant: 0, gold: false } };
    W.pads = [["engine", 0.25, 5], ["bumper", 0.5, 5], ["boost", 0.75, 5], ["grip", 0.25, PH - 5], ["magnet", 0.5, PH - 5], ["engine", 0.75, PH - 5]].map(function (p) { return { k: p[0], x: PW * p[1], y: p[2] }; });
    W.newBall = function (temp) { var b = { x: PW / 2, y: PH / 2, z: 0, vx: 0, vy: 0, vz: 0, last: null, temp: temp || 0 }; W.balls.push(b); return b; };
    W.ballR = function () { return W.pw.giant > 0 ? BIG : BR; };
    for (var i = 0; i < Z.balls; i++) W.newBall();
    W.kickoff = function () {
      var c = [0, 0];
      W.karts.forEach(function (k) { var p = kickSpot(k.team, c[k.team]++, PW, PH); if (k.remote) return; k.x = p.x; k.y = p.y; k.vx = k.vy = 0; k.ang = k.team ? Math.PI : 0; k.spin = 0; });
      W.balls = W.balls.filter(function (b) { return !b.temp; });
      W.balls.forEach(function (b, n) { b.x = PW / 2; b.y = PH * (W.balls.length > 1 ? (n ? 0.7 : 0.3) : 0.5); b.vx = b.vy = b.vz = b.z = 0; b.last = null; });
      W.ko++;
    };
    W.spotOf = function (kart) { var c = [0, 0], out = null; W.karts.forEach(function (k) { var i = c[k.team]++; if (k === kart) out = kickSpot(k.team, i, PW, PH); }); return out; };
    W.nearestBall = function (k) { var best = W.balls[0], bd = 1e9; W.balls.forEach(function (b) { var d = Math.hypot(b.x - k.x, b.y - k.y); if (d < bd) { bd = d; best = b; } }); return best; };
    function drive(k, dx, dy, vmax, acc, grip) {
      var l = Math.hypot(dx, dy);
      if (k.spin > 0) { k.spin -= DT; k.ang += 14 * DT; l = 0; }
      if (W.pw.ice > 0) { grip *= 0.3; acc *= 0.7; }
      if (l > 0.01) { dx /= l; dy /= l; k.vx += dx * acc * DT; k.vy += dy * acc * DT; }
      var drag = (l > 0.01 ? 1.4 : 2.6) * grip; k.vx -= k.vx * drag * DT; k.vy -= k.vy * drag * DT;
      // sideways slide wears off faster with better grip
      if (l > 0.01) { var side = k.vx * -dy + k.vy * dx; k.vx -= -dy * side * 2.2 * grip * DT; k.vy -= dx * side * 2.2 * grip * DT; }
      var sp = Math.hypot(k.vx, k.vy); if (sp > vmax) { k.vx *= vmax / sp; k.vy *= vmax / sp; }
      if (sp > 1.5 && k.spin <= 0) k.ang = Math.atan2(k.vy, k.vx);
      k.x += k.vx * DT; k.y += k.vy * DT;
      walls(k);
    }
    function walls(k) {
      if (k.x < KR) { k.x = KR; k.vx = Math.abs(k.vx) * 0.3; } if (k.x > PW - KR) { k.x = PW - KR; k.vx = -Math.abs(k.vx) * 0.3; }
      if (k.y < KR) { k.y = KR; k.vy = Math.abs(k.vy) * 0.3; } if (k.y > PH - KR) { k.y = PH - KR; k.vy = -Math.abs(k.vy) * 0.3; }
    }
    // Someone else's kart: glide towards where the live link last said it was, carried on by its speed
    function follow(k) {
      var n = k.net; if (!n) return;
      var age = Math.min(0.5, (Date.now() - n.at) / 1000), px = n.x + n.vx * age, py = n.y + n.vy * age;
      if (Math.hypot(px - k.x, py - k.y) > 9) { k.x = px; k.y = py; } else { k.x += (px - k.x) * 0.25; k.y += (py - k.y) * 0.25; }
      k.vx = n.vx; k.vy = n.vy; k.ang = n.ang; k.boosting = n.boost; k.ghost = n.ghost ? 1 : 0; k.spin = n.spin ? 0.1 : 0;
      walls(k);
    }
    function botMove(k) {
      var b = W.nearestBall(k), gx = k.team ? -6 : PW + 6, own = k.team ? PW : 0, gy = PH / 2, R = W.ballR();
      if (!b) return drive(k, 0, 0, 1, 1, 1);
      // the kart on this team nearest the ball attacks; the others hang back between the ball and their own goal
      var rank = 0, dme = Math.hypot(b.x - k.x, b.y - k.y);
      W.karts.forEach(function (o2) { if (o2 !== k && o2.team === k.team && Math.hypot(b.x - o2.x, b.y - o2.y) < dme) rank++; });
      var tx, ty, slow = 1, behind = 0;
      if (rank === 0) {
        var ux = gx - b.x, uy = gy - b.y, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        if (b.y < R + 4 || b.y > PH - R - 4) { ux = gx > b.x ? 1 : -1; uy = 0; }   // ball by a long wall: push it along the wall
        behind = ((b.x - k.x) * ux + (b.y - k.y) * uy) / (dme || 1);
        if (behind > 0.55) { tx = b.x + ux * 3; ty = b.y + uy * 3; slow = clamp(Math.hypot(gx - b.x, gy - b.y) / 22, 0.5, 1); }   // lined up: drive through the ball (gently near goal)
        else { var side = ((k.y - b.y) * ux - (k.x - b.x) * uy) > 0 ? 1 : -1;     // go round to the far side first
          tx = b.x - ux * (KR + R + 2.5) + -uy * side * (behind < 0 ? 5 : 0); ty = b.y - uy * (KR + R + 2.5) + ux * side * (behind < 0 ? 5 : 0); }
      } else {
        var f = rank === 1 ? 0.45 : 0.2; tx = own + (b.x - own) * f; ty = gy + (b.y - gy) * (rank === 1 ? 0.8 : 0.5) + Math.sin(W.t * 0.7 + k.wob) * 3;
      }
      var dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d < 1.2) dx = dy = 0;
      k.trying = d >= 3;
      // Bobs boost a lot: the attacker when it's lined up or far away, the others when they're well out of place
      k.boost = Math.min(100, (k.boost || 0) + W.bot[2] * DT);
      var want = (rank === 0 && (slow === 1 && (d > 10 || behind > 0.55))) || (rank > 0 && d > 14);
      if (k.boosting ? k.boost <= 0 || !want : want && k.boost > 25) k.boosting = !k.boosting;
      if (k.boosting) k.boost = Math.max(0, k.boost - 30 * DT);
      k.pow = (W.bot[3] || 0) + (k.boosting ? 0.25 : 0);
      drive(k, dx, dy, 16 * W.spd * W.bot[1] * slow * (k.boosting ? 1.6 : 1), 34 * W.bot[1] * (k.boosting ? 1.6 : 1), 1 + (W.bot[3] || 0));
    }
    function goal(team, b) {
      if (W.pause > 0) return;
      var pts = W.pw.gold ? 2 : 1; W.pw.gold = false;
      W.score[team] += pts; W.pause = 2.2;
      if (on.goal) on.goal(team, b, pts);
    }
    W.step = function () {
      W.t += DT;
      if (W.pw.ice > 0) W.pw.ice -= DT; if (W.pw.giant > 0) W.pw.giant -= DT;
      W.balls.forEach(function (b) { if (b.temp) { b.temp -= DT; if (b.temp <= 0) b.gone = true; } });
      W.balls = W.balls.filter(function (b) { return !b.gone; });
      if (W.pause > 0) { W.pause -= DT; if (W.pause <= 0 && W.goals) W.kickoff(); return; }
      var karts = W.karts, R = W.ballR();
      karts.forEach(function (k) {
        if (k.remote) follow(k);
        else if (k.bot) botMove(k);
        else if (k.ctl) drive(k, k.ctl.dx, k.ctl.dy, k.ctl.top, k.ctl.acc, k.ctl.grip);
      });
      // No pinning (Zack, 2026-12-12): a kart that is trying to move but stuck (in a corner, against a wall or squashed
      // by others) for a second goes see-through for 1.5 s and slides out towards the middle. A kart that has just
      // been spun is safe for 2.5 s: it can't be spun again and rivals bounce off it softly, so nobody gets picked on.
      karts.forEach(function (k) {
        if (k.remote) return;
        if (k.ghost > 0) k.ghost -= DT; if (k.safe > 0) k.safe -= DT;
        var trying = k.ctl ? (k.ctl.dx || k.ctl.dy) && !k.ctl.crawl : k.trying, sp = Math.hypot(k.vx, k.vy);
        k.stuck = trying && sp < 2.2 && k.spin <= 0 ? (k.stuck || 0) + DT : 0;
        if (k.stuck > 1 && !(k.ghost > 0)) { k.stuck = 0; k.ghost = 1.5; var mx = PW / 2 - k.x, my = PH / 2 - k.y, ml = Math.hypot(mx, my) || 1; k.vx = mx / ml * 12; k.vy = my / ml * 12; }
      });
      // karts bump karts (someone else's kart doesn't move here: their own browser moves it)
      for (var a = 0; a < karts.length; a++) for (var b2 = a + 1; b2 < karts.length; b2++) {
        var p = karts[a], q = karts[b2]; if (p.remote && q.remote) continue;
        var nx = q.x - p.x, ny = q.y - p.y, d = Math.hypot(nx, ny);
        if (d >= KR * 2 || d < 0.001 || p.ghost > 0 || q.ghost > 0) continue;
        var fp = p.remote ? 0 : q.remote ? 1 : 0.5, fq = q.remote ? 0 : p.remote ? 1 : 0.5;
        nx /= d; ny /= d; var ov = KR * 2 - d; p.x -= nx * ov * fp; p.y -= ny * ov * fp; q.x += nx * ov * fq; q.y += ny * ov * fq;
        var rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (p.team !== q.team && (p.safe > 0 || q.safe > 0)) rv *= 0.35;
        if (rv > 0) { p.vx -= nx * rv * 1.6 * fp; p.vy -= ny * rv * 1.6 * fp; q.vx += nx * rv * 1.6 * fq; q.vy += ny * rv * 1.6 * fq;
          if (on.bump) on.bump(rv, p, q);
          if (rv > 15 && p.team !== q.team) { var slow = Math.hypot(p.vx, p.vy) < Math.hypot(q.vx, q.vy) ? p : q; if (slow.remote) slow = slow === p ? q : p;
            if (!slow.remote && slow.spin <= 0 && !(slow.safe > 0)) { slow.spin = 0.7; slow.safe = 2.5; } } }
      }
      // balls
      W.balls.forEach(function (b) {
        karts.forEach(function (k) { if (!k.magnet) return; var md = Math.hypot(k.x - b.x, k.y - b.y); if (md < 9 && md > KR + R) { b.vx += (k.x - b.x) / md * 5 * k.magnet * DT; b.vy += (k.y - b.y) / md * 5 * k.magnet * DT; } });
        b.vx -= b.vx * 0.32 * DT; b.vy -= b.vy * 0.32 * DT;
        b.x += b.vx * DT; b.y += b.vy * DT;
        b.vz -= 30 * DT; b.z += b.vz * DT; if (b.z < 0) { b.z = 0; b.vz = b.vz < -4 ? -b.vz * 0.5 : 0; }
        var touch = [0, 0];
        karts.forEach(function (k) {
          var nx = b.x - k.x, ny = b.y - k.y, d = Math.hypot(nx, ny), min = KR + R;
          if (d >= min || d < 0.001) return;
          nx /= d; ny /= d; b.x = k.x + nx * min; b.y = k.y + ny * min; touch[k.team]++;
          var rv = (k.vx - b.vx) * nx + (k.vy - b.vy) * ny;
          if (rv > 0) { var pow = 1.45 + (k.pow || 0);
            b.vx += nx * rv * pow; b.vy += ny * rv * pow; if (!k.remote) { k.vx -= nx * rv * 0.25; k.vy -= ny * rv * 0.25; } if (rv > 9) b.vz = Math.min(11, rv * 0.4); b.last = k;
            if (k.ctl) b.mineAt = Date.now();
            if (on.kick) on.kick(rv, k); }
        });
        // squeezed between both teams (or into a wall): the ball pops up and squirts towards the middle
        var nearWall = b.y < R + 1 || b.y > PH - R - 1 || b.x < R + 1 || b.x > PW - R - 1;
        if ((touch[0] && touch[1]) || (nearWall && (touch[0] || touch[1]))) { b.squeeze = (b.squeeze || 0) + DT; if (b.squeeze > 0.6) { b.squeeze = 0; b.vz = 9; b.vy += (PH / 2 - b.y > 0 ? 1 : -1) * 12; b.vx += (PW / 2 - b.x > 0 ? 1 : -1) * 4; } } else b.squeeze = 0;
        var sp = Math.hypot(b.vx, b.vy); if (sp > 46) { b.vx *= 46 / sp; b.vy *= 46 / sp; }
        var inMouth = Math.abs(b.y - PH / 2) < GH / 2 - R * 0.4;
        if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * 0.85; } if (b.y > PH - R) { b.y = PH - R; b.vy = -Math.abs(b.vy) * 0.85; }
        // end walls bend the ball back towards the middle, and the corners are rounded, so it doesn't get stuck
        var toMid = PH / 2 - b.y > 0 ? 1 : -1;
        if (!inMouth) { if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.85; b.vy += toMid * 5; } if (b.x > PW - R) { b.x = PW - R; b.vx = -Math.abs(b.vx) * 0.85; b.vy += toMid * 5; } }
        var cx = Math.min(b.x, PW - b.x), cy = Math.min(b.y, PH - b.y), CR = 9;
        if (cx < CR && cy < CR) { var ox2 = b.x < PW / 2 ? CR : PW - CR, oy2 = b.y < PH / 2 ? CR : PH - CR, ddx = b.x - ox2, ddy = b.y - oy2, dd = Math.hypot(ddx, ddy), lim = CR - R;
          if (dd > lim) { ddx /= dd; ddy /= dd; b.x = ox2 + ddx * lim; b.y = oy2 + ddy * lim; var vn = b.vx * ddx + b.vy * ddy; if (vn > 0) { b.vx -= 1.85 * vn * ddx; b.vy -= 1.85 * vn * ddy; } } }
        // the floor by each end wall slopes gently down into the goal (a funnel), so near misses roll in
        if (!inMouth && Math.min(b.x, PW - b.x) < 8) b.vy += toMid * 16 * DT;
        // a ball resting against the long walls drifts gently off them
        if (b.y < R + 0.6) b.vy += 3 * DT * 10; if (b.y > PH - R - 0.6) b.vy -= 3 * DT * 10;
        else if (b.x < 0.5 || b.x > PW - 0.5) {
          if (W.goals) goal(b.x < PW / 2 ? 1 : 0, b);
          else { b.x = clamp(b.x, -4, PW + 4); b.vx *= 0.5; }   // a pupil's screen waits for the board to say "goal"
        }
      });
      // balls bounce off each other
      for (var u1 = 0; u1 < W.balls.length; u1++) for (var u2 = u1 + 1; u2 < W.balls.length; u2++) {
        var A = W.balls[u1], B = W.balls[u2], ex = B.x - A.x, ey = B.y - A.y, ed = Math.hypot(ex, ey);
        if (ed >= R * 2 || ed < 0.001) continue; ex /= ed; ey /= ed; var eo = (R * 2 - ed) / 2; A.x -= ex * eo; A.y -= ey * eo; B.x += ex * eo; B.y += ey * eo;
        var ev = (A.vx - B.vx) * ex + (A.vy - B.vy) * ey; if (ev > 0) { A.vx -= ex * ev; A.vy -= ey * ev; B.vx += ex * ev; B.vy += ey * ev; }
      }
    };
    return W;
  }

  // ================================================================== THE VIEW: the tilted arena on a canvas
  // o: {follow: kart (camera follows it) or none (the board: the whole pitch fits), mini: mini map canvas,
  //     ptr: {own, their, pit} pointer elements, padOn(): the pad you are on, padText(pad), me: your kart (gold ring)}
  function View(stage, cv, W, o) {
    var ctx = cv.getContext("2d"), mini = o.mini ? o.mini.getContext("2d") : null, PW = W.PW, PH = W.PH, GH = W.GH;
    var Wd = 0, Ht = 0, S = 20, dots = [], VIEW = { lo: 6, hi: PH - 4, above: 10, half: 20 }, cam = { x: PW / 2, y: PH / 2 }, off = { x: 0, y: 0 };
    for (var i = 0; i < 700; i++) dots.push([Math.random(), Math.random(), i % 5]);
    function size() {
      var r = stage.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); Wd = Math.max(200, r.width); Ht = Math.max(150, r.height);
      cv.width = Wd * d; cv.height = Ht * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      if (!o.follow) {
        // The board: fit the whole arena (walls and goals) in the box
        cam = { x: PW / 2, y: PH / 2 }; S = 1; off = { x: 0, y: 0 };
        var pts = [[-7.5, -1.2, 4], [PW + 7.5, -1.2, 4], [-7.5, PH + 2.2, 0], [PW + 7.5, PH + 2.2, 0], [-2.2, PH + 2.2, 1.2], [PW + 2.2, PH + 2.2, 1.2]], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        pts.forEach(function (p) { var q = pr(p[0], p[1], p[2]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
        x0 -= Wd / 2; x1 -= Wd / 2; y0 -= Ht / 2; y1 -= Ht / 2;
        S = Math.min(Wd / (x1 - x0), Ht / (y1 - y0)) * 0.97; off = { x: -(x0 + x1) / 2 * S, y: -(y0 + y1) / 2 * S };
        return;
      }
      // Zoom so the pitch fills the box whatever its shape, and work out how far the camera may travel so the view
      // never runs off the pitch into empty space (the box is taller in full screen and on small windows)
      S = Math.max(Wd / 44, Ht / 30);
      var v = (Ht / 2) / (S * 0.6), below = (-1 + Math.sqrt(1 + 0.036 * v)) / 0.018, above = v / Math.max(0.3, 1 - 0.009 * v), half = Wd / 2 / S;
      var lo = above - 7, hi = PH + 0.9 - below; if (hi < lo) lo = hi = (lo + hi) / 2;
      VIEW = { lo: lo, hi: hi, above: above, half: half };
      if (o.resized) o.resized();
    }
    // Side limits for the camera: work out how wide the view is on the row you are driving on (it changes with the
    // tilt), so the side wall stops at the screen edge there and you never see empty space beside it. Any gap further up
    // the screen shows the crowd stands, not blackness.
    function camX(ty, want, row) { var d = row - ty, k = d < 0 ? 1 / (1 - d * 0.009) : 1 + d * 0.009, hw = VIEW.half / k;
      var xl = hw - 2.2, xh = PW + 2.2 - hw; return xh < xl ? PW / 2 : clamp(want, xl, xh); }
    function pr(x, y, z) { var d = y - cam.y, k = d < 0 ? 1 / (1 - d * 0.009) : 1 + d * 0.009; return [Wd / 2 + off.x + (x - cam.x) * S * k, Ht * 0.5 + off.y + d * S * 0.6 * k - (z || 0) * S * k * 0.85, k]; }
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
      var p = pr(k.x, k.y), kk = p[2], rw = KR * S * kk, rh = rw * 0.6, col = k.team ? ORANGE : BLUE, dk = k.team ? ORANGE_D : BLUE_D, ca = Math.cos(k.ang), sa = Math.sin(k.ang), mine = k === o.me;
      if (k.boosting) { var fx = p[0] - ca * rw * 1.5, fy = p[1] - sa * rh * 1.5, g = ctx.createRadialGradient(fx, fy, 2, fx, fy, rw * 1.3); g.addColorStop(0, "rgba(255,160,60,.95)"); g.addColorStop(1, "rgba(255,209,102,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fx, fy, rw * 1.3, rh * 0.9, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(p[0] + rw * 0.1, p[1] + rh * 0.45, rw * 1.05, rh * 1.05, 0, 0, 7); ctx.fill();
      ctx.fillStyle = dk; ctx.beginPath(); ctx.ellipse(p[0], p[1] + rh * 0.28, rw, rh, 0, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p[0], p[1] - rh * 0.12, rw, rh, 0, 0, 7); ctx.fill(); ctx.strokeStyle = mine ? "#ffd166" : "rgba(255,255,255,.8)"; ctx.lineWidth = Math.max(2, rw * (mine ? 0.1 : 0.07)); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(p[0] + ca * rw * 0.8, p[1] - rh * 0.12 + sa * rh * 0.8, rw * 0.16, rh * 0.16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#1a1e3d"; ctx.beginPath(); ctx.ellipse(p[0], p[1] - rh * 0.12, rw * 0.58, rh * 0.58, 0, 0, 7); ctx.fill();
      var hs = rw * 1.25, top = p[1] - rh * 0.1 - hs * 0.98, seat = p[1] - rh * 0.12;
      if (k.img && k.img.bust && k.img.complete && k.img.naturalWidth) {
        // the driver sits IN the seat: the body is cut off by the seat's front edge
        hs = rw * 1.3; top = seat - hs * 100 / 92;
        ctx.save(); ctx.beginPath(); ctx.rect(p[0] - hs, top - hs, hs * 2, seat - top + hs); ctx.ellipse(p[0], seat, rw * 0.58, rh * 0.58, 0, 0, 7); ctx.clip();
        ctx.imageSmoothingEnabled = true; ctx.drawImage(k.img, p[0] - hs / 2, top, hs, hs * 106 / 92); ctx.restore();
      } else if (k.img && k.img.complete && k.img.naturalWidth) { ctx.imageSmoothingEnabled = !!(window.MBZA && MBZA.style && MBZA.style() !== "pixel"); ctx.drawImage(k.img, p[0] - hs / 2, top, hs, hs * 92 / 96); }
      else { ctx.fillStyle = "#f2c49b"; ctx.beginPath(); ctx.arc(p[0], top + hs * 0.5, hs * 0.4, 0, 7); ctx.fill(); }
      var px = o.follow ? 12 : clamp(Math.round(S * 0.9), 9, 13);
      label(p[0], top - 4, mine ? "You" : k.name, mine ? "#ffd166" : "rgba(14,18,40,.85)", mine ? "#231a00" : "#fff", px);
      ctx.globalAlpha = 1;
    }
    function drawBall(b) {
      var r = W.ballR(), f = pr(b.x, b.y), p = pr(b.x, b.y, b.z + r), R = r * S * p[2] * 0.9, gold = W.pw.gold;
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(f[0], f[1], R * 0.95, R * 0.5, 0, 0, 7); ctx.fill();
      var g = ctx.createRadialGradient(p[0] - R * 0.3, p[1] - R * 0.35, R * 0.1, p[0], p[1], R); g.addColorStop(0, gold ? "#fff6c9" : "#fff"); g.addColorStop(1, gold ? "#f5c542" : "#c9d0f5");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, 7); ctx.fill(); ctx.strokeStyle = gold ? "#9a6b00" : "#5a62a8"; ctx.lineWidth = 3; ctx.stroke();
      var rot = calm() ? -0.4 : (b.x + b.y) * 0.25; ctx.strokeStyle = gold ? "rgba(154,107,0,.55)" : "rgba(90,98,168,.55)"; ctx.beginPath(); ctx.ellipse(p[0], p[1], R * 0.95, R * 0.35, rot, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.ellipse(p[0], p[1], R * 0.35, R * 0.95, rot, -1.2, 1.6); ctx.stroke();
    }
    function drawPad(pad) {
      var u = UP[pad.k], p = pr(pad.x, pad.y), kk = p[2], on = o.padOn && o.padOn() === pad;
      ctx.globalAlpha = on ? 0.55 : 0.32; ctx.fillStyle = u[4]; ctx.beginPath(); ctx.ellipse(p[0], p[1], 3.6 * S * kk, 2.2 * S * kk, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      quad([[pad.x - 2.2, pad.y - 2.2], [pad.x + 2.2, pad.y - 2.2], [pad.x + 2.2, pad.y + 2.2], [pad.x - 2.2, pad.y + 2.2]], "#30386f");
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, 0.6); ctx.strokeStyle = u[4]; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(-1.8 * S * kk, -1.8 * S * kk, 3.6 * S * kk, 3.6 * S * kk, 8); ctx.stroke();
      ctx.fillStyle = u[4]; var z = S * kk * 0.9; ctx.beginPath(); ctx.moveTo(z * 0.25, -z * 0.9); ctx.lineTo(-z * 0.55, z * 0.1); ctx.lineTo(-z * 0.05, z * 0.1); ctx.lineTo(-z * 0.25, z * 0.9); ctx.lineTo(z * 0.55, -z * 0.1); ctx.lineTo(z * 0.05, -z * 0.1); ctx.fill(); ctx.restore();
      if (!o.padText) return;
      var px = pad.x + 2.6, py = pad.y - 2; line([px, py, 0], [px, py, 4.2], "#cfd6ff", 3);
      var q = pr(px, py, 4.4), text = o.padText(pad);
      ctx.font = "600 12px Lexend, system-ui, sans-serif"; var w = ctx.measureText(text).width + 16;
      ctx.fillStyle = "#262c58"; ctx.strokeStyle = u[4]; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(q[0] - w / 2, q[1] - 24, w, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, q[0], q[1] - 11);
    }
    function pointer(el, wx, wy, text, col) {
      if (!el) return;
      var p = pr(wx, wy), m = 46, inside = p[0] > m && p[0] < Wd - m && p[1] > m && p[1] < Ht - m;
      if (inside) { el.style.display = "none"; return; }
      var x = clamp(p[0], 70, Wd - 70), y = clamp(p[1], 30, Ht - 30), a = Math.atan2(p[1] - Ht / 2, p[0] - Wd / 2) * 180 / Math.PI;
      if (el._t !== text) { el._t = text; el.innerHTML = "<i>" + ARROW + "</i>" + text; el.style.borderColor = col; el.firstChild.style.color = col; }
      el.style.display = "flex"; el.style.left = x + "px"; el.style.top = y + "px"; el.firstChild.style.transform = "rotate(" + a + "deg)";
    }
    function draw() {
      var me = o.follow;
      if (me) {
        // the camera follows you, looking a little ahead
        var ty = clamp(me.y + me.vy * 0.2 + 2, VIEW.lo, VIEW.hi), tx = camX(ty, me.x + me.vx * 0.25, clamp(me.y, 0, PH));
        cam.x += (tx - cam.x) * 0.08; cam.y += (ty - cam.y) * 0.08;
      }
      ctx.clearRect(0, 0, Wd, Ht); ctx.fillStyle = "#22284f"; ctx.fillRect(0, 0, Wd, Ht);
      // crowd stands all round the arena (only seen past the walls)
      for (var n = 0; n < dots.length; n++) { var dx = ((dots[n][0] * 1800 - cam.x * S * 0.5) % 1800 + 1800) % 1800 - 200, dy = ((dots[n][1] * 1400 - cam.y * S * 0.3) % 1400 + 1400) % 1400 - 200;
        ctx.globalAlpha = 0.5; ctx.fillStyle = ["#ff6b6b", "#ffd166", "#4cc9f0", "#b388eb", "#90be6d"][dots[n][2]]; ctx.beginPath(); ctx.arc(dx, dy, 3, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      var ice = W.pw.ice > 0;
      for (n = 0; n < Math.ceil(PW / 10); n++) quad([[n * 10, 0], [Math.min(PW, n * 10 + 10.05), 0], [Math.min(PW, n * 10 + 10.05), PH], [n * 10, PH]], ice ? (n % 2 ? "#a9d8ee" : "#9ccfe8") : n % 2 ? "#3f8f63" : "#398559");
      quad([[0, 0], [PW * 0.18, 0], [PW * 0.18, PH], [0, PH]], BLUE, 0.16); quad([[PW * 0.82, 0], [PW, 0], [PW, PH], [PW * 0.82, PH]], ORANGE, 0.16);
      line([PW / 2, 0], [PW / 2, PH], "rgba(255,255,255,.8)", 3);
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3;
      [[PW / 2, 0, 6.3, 8], [0, -Math.PI / 2, Math.PI / 2, 12], [PW, Math.PI / 2, Math.PI * 1.5, 12]].forEach(function (c) { ctx.beginPath(); for (var a = 0; a <= 24; a++) { var t = c[1] + (c[2] - c[1]) * a / 24, q = pr(c[0] + Math.cos(t) * c[3], PH / 2 + Math.sin(t) * c[3]); a ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); });
      for (n = 0; n < Math.ceil(PW / 8); n++) quad([[n * 8, 0, 0], [Math.min(PW, n * 8 + 8.05), 0, 0], [Math.min(PW, n * 8 + 8.05), 0, 4], [n * 8, 0, 4]], n % 2 ? "#4a54a0" : "#525cae");
      quad([[-2.2, 0, 4], [PW + 2.2, 0, 4], [PW + 2.2, -1.2, 4], [-2.2, -1.2, 4]], "#7d88d6");
      W.pads.forEach(drawPad);
      sideWall(true, false); sideWall(false, false); drawGoal(true, false); drawGoal(false, false);
      // gold arrow on a ring round your kart: always points at the nearest ball
      var mk = o.me;
      if (mk && W.balls.length) {
        var nb = W.nearestBall(mk), mp = pr(mk.x, mk.y), rw = 4 * S * mp[2], rh = rw * 0.6, an = Math.atan2((nb.y - mk.y) * 0.6, nb.x - mk.x), far = Math.hypot(nb.x - mk.x, nb.y - mk.y) > 9;
        ctx.globalAlpha = far ? 1 : 0.35; ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.ellipse(mp[0], mp[1], rw, rh, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.save(); ctx.translate(mp[0] + Math.cos(an) * rw, mp[1] + Math.sin(an) * rh); ctx.rotate(an); ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#231a00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-6, -13); ctx.lineTo(-6, 13); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
      }
      var sprites = W.karts.map(function (k) { return [k.y, drawKart, k]; }).concat(W.balls.map(function (b) { return [b.y, drawBall, b]; }));
      sprites.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (s) { s[1](s[2]); });
      drawGoal(true, true); drawGoal(false, true); sideWall(true, true); sideWall(false, true);
      quad([[-2.2, PH, 0], [PW + 2.2, PH, 0], [PW + 2.2, PH, 1.2], [-2.2, PH, 1.2]], "#3d478f"); quad([[-2.2, PH, 1.2], [PW + 2.2, PH, 1.2], [PW + 2.2, PH + 2.2, 1.2], [-2.2, PH + 2.2, 1.2]], "#7d88d6");
      if (o.ptr && mk) {
        var mine0 = mk.team === 0;
        pointer(o.ptr.own, mine0 ? 0 : PW, PH / 2, "Your goal", mine0 ? BLUE : ORANGE); pointer(o.ptr.their, mine0 ? PW : 0, PH / 2, "Their goal", mine0 ? ORANGE : BLUE);
        var np = W.pads[0], nd = 1e9; W.pads.forEach(function (p) { var d = Math.hypot(p.x - mk.x, p.y - mk.y); if (d < nd) { nd = d; np = p; } });
        pointer(o.ptr.pit, np.x, np.y, "Pit stop", "#ffd166");
      }
      if (mini) {
        var ms = Math.min(170 / PW, 104 / PH), ox = (180 - PW * ms) / 2, oy = (112 - PH * ms) / 2;
        mini.clearRect(0, 0, 180, 112); mini.fillStyle = ice ? "#9ccfe8" : "#398559"; mini.fillRect(ox, oy, PW * ms, PH * ms); mini.strokeStyle = "rgba(255,255,255,.7)"; mini.lineWidth = 1; mini.strokeRect(ox, oy, PW * ms, PH * ms);
        mini.beginPath(); mini.moveTo(ox + PW * ms / 2, oy); mini.lineTo(ox + PW * ms / 2, oy + PH * ms); mini.stroke();
        mini.fillStyle = BLUE; mini.fillRect(ox - 4, oy + (PH / 2 - GH / 2) * ms, 4, GH * ms); mini.fillStyle = ORANGE; mini.fillRect(ox + PW * ms, oy + (PH / 2 - GH / 2) * ms, 4, GH * ms);
        W.karts.forEach(function (k) { mini.fillStyle = k === mk ? "#ffd166" : k.team ? ORANGE : BLUE; mini.beginPath(); mini.arc(ox + k.x * ms, oy + k.y * ms, k === mk ? 4.5 : 3.2, 0, 7); mini.fill(); });
        W.balls.forEach(function (b) { mini.fillStyle = W.pw.gold ? "#f5c542" : "#fff"; mini.strokeStyle = "#222"; mini.beginPath(); mini.arc(ox + b.x * ms, oy + b.y * ms, 3.4, 0, 7); mini.fill(); mini.stroke(); });
      }
    }
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(stage); else window.addEventListener("resize", size);
    size();
    return { draw: draw, size: size, stop: function () { if (ro) ro.disconnect(); else window.removeEventListener("resize", size); } };
  }

  // ================================================================== YOUR KART: keys, energy, upgrades, pit stops
  // Shared by solo practice and class matches. P: {root, useE, en (energy 0-100), gems, lvl, spd}
  // Touch buttons for tablets and phones (game test 2026-12-12: touch-only pupils couldn't drive). They press the same
  // keys as the keyboard (keyboard() below listens for them), so solo practice and class matches both get them.
  // Shown instead of the key hints on touch screens (bumper.css, pointer: coarse).
  var CHEV = function (r) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(' + r + 'deg)"><path d="M9 6l6 6-6 6"/></svg>'; };
  var PAD = '<div class="bb-pad" aria-label="Touch controls"><div class="bb-cross">' +
    '<button type="button" class="bb-pb bb-up" data-bbk="arrowup" aria-label="Drive up">' + CHEV(-90) + '</button>' +
    '<button type="button" class="bb-pb bb-lt" data-bbk="arrowleft" aria-label="Drive left">' + CHEV(180) + '</button>' +
    '<button type="button" class="bb-pb bb-rt" data-bbk="arrowright" aria-label="Drive right">' + CHEV(0) + '</button>' +
    '<button type="button" class="bb-pb bb-dn" data-bbk="arrowdown" aria-label="Drive down">' + CHEV(90) + '</button></div>' +
    '<div class="bb-acts"><button type="button" class="bb-pb bb-boostb" data-bbk=" ">Boost</button><button type="button" class="bb-pb" data-bbk="b">Buy</button></div></div>';
  var MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
  function driveMe(P, me, keys) {
    var dx = 0, dy = 0; for (var m in MOVE) if (keys[m]) { dx += MOVE[m][0]; dy += MOVE[m][1]; }
    var boosting = !!(keys[" "] && P.en > 0 && (dx || dy));
    if (boosting) P.en = Math.max(0, P.en - E_BOOST * (1 - 0.2 * P.lvl.boost) * DT);
    else if (P.useE && (dx || dy)) P.en = Math.max(0, P.en - E_DRIVE * DT);   // driving uses a little energy
    me.boosting = boosting;
    var crawl = P.useE && P.en <= 0, top = 16 * P.spd * (1 + 0.1 * P.lvl.engine) * (crawl ? CRAWL : 1);
    me.ctl = { dx: dx, dy: dy, top: boosting ? top * 1.6 : top, acc: boosting ? 62 : 38, grip: 1 + 0.3 * P.lvl.grip, crawl: crawl };
    me.pow = 0.22 * P.lvl.bumper + (boosting ? 0.25 : 0); me.magnet = P.lvl.magnet;
    return boosting;
  }
  function priceOf(P, k) { return UP[k][3] * (P.lvl[k] + 1); }
  function padText(P) { return function (pad) { var u = UP[pad.k], lv = P.lvl[pad.k]; return u[1] + (lv >= 3 ? "  max" : "  " + priceOf(P, pad.k) + " gems"); }; }
  // The pit stop pop-up: what it does, the level bars, the price, and either Buy or "you need N more gems"
  function popupHTML(P, pad) {
    var k = pad.k, u = UP[k], lv = P.lvl[k], bars = "", body;
    for (var n = 0; n < 3; n++) bars += '<span style="background:' + (n < lv ? u[4] : "") + '"></span>';
    if (lv >= 3) body = '<p class="bb-need ok">Fully upgraded.</p>';
    else {
      var c = priceOf(P, k), need = c - P.gems;
      body = '<p class="bb-cost"><span>Level ' + (lv + 1) + " costs</span><b>" + GEM + c + "</b></p>" +
        (need > 0 ? '<p class="bb-need"><b>You need ' + need + " more gem" + (need === 1 ? "" : "s") + ".</b><br>Answer about " + Math.ceil(need / (P.gr || GEMS_RIGHT)) + " more question" + (need > GEMS_RIGHT ? "s" : "") + ".</p>"
                  : '<button type="button" class="gbtn bb-buy" id="bb-buy" data-buyfx>Buy <kbd>B</kbd></button>');
    }
    return '<div class="bb-ph"><i style="border-color:' + u[4] + ";color:" + u[4] + '">' + BOLT + "</i><div><b>" + u[1] + "</b><span>" + u[2] + '</span></div></div><div class="bb-lv">' + bars + "</div>" + body;
  }
  // The play screen: the same top row and question card as Paint Rush and Cloud Climb, then the pitch and the controls
  function playHTML(useE) {
    return '<div class="spread"><div id="c-hud" class="g-row c-hud"><span class="pill g-gems tabnum" id="bb-gems" title="Gems: spend them at a pit stop">' + GEM + "<b>0</b></span>" +
      '<span class="c-energy" id="bb-en" title="' + (useE ? "Energy: driving uses a little, holding Space to boost uses a lot" : "Boost: hold Space to use it") + '"><span class="c-en tabnum">' + BOLT + '<b id="bb-bn">50</b></span><span class="c-bar" aria-hidden="true"><i id="bb-boost"></i></span></span>' +
      '<span class="pill bb-score"><b class="bb-b">Blue <span id="bb-sb">0</span></b><em>v</em><b class="bb-o"><span id="bb-so">0</span> Orange</b></span><span class="pill bb-pitch" id="bb-pitch" hidden></span></div>' +
      '<span class="g-row"><span class="pill tabnum" id="tleft"></span></span></div>' +
      '<div class="c-grid"><div class="c-play"><div class="bb-stage" id="bb-stage"><div class="c-empty" id="bb-empty" role="alert" hidden></div><canvas id="bb-cv" class="c-cv" role="img" aria-label="The arena. Drive with W, A, S, D or the arrow keys. Hold Space to boost."></canvas>' +
      '<canvas id="bb-mini" class="bb-mini" width="180" height="112" aria-hidden="true"></canvas>' +
      '<div class="bb-ptr" id="bb-p-own"></div><div class="bb-ptr" id="bb-p-their"></div><div class="bb-ptr bb-ptr-pit" id="bb-p-pit"></div>' +
      '<div class="bb-pop" id="bb-pop" hidden></div><div class="bb-flash" id="bb-flash" role="status" hidden></div><div class="bb-net" id="bb-net" hidden>Reconnecting...</div></div>' +
      '<div class="bb-keys" aria-label="Controls"><span><span class="bb-wasd"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>Drive</span>' +
      '<span><kbd class="bb-space">Space</kbd>Hold to boost</span><span><kbd>B</kbd>Buy at a pit stop</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd>Answer</span><span id="bb-snd"><kbd>M</kbd>' + (setup.sound === "off" ? "Sound off" : "Sound on") + "</span></div>" + PAD + "</div>" +
      '<div class="c-q" id="c-q"></div></div>';
  }
  // Top row numbers and the low / out of energy warning
  function hudSet(root, P, score, left) {
    var $ = function (id) { return root.querySelector("#" + id); }, g = $("bb-gems"); if (!g) return;
    g.lastChild.textContent = P.gems;
    if (window.MBZFX && MBZFX.track) MBZFX.track("bumper-gems", P.gems, g);
    $("bb-boost").style.width = P.en + "%"; $("bb-bn").textContent = Math.round(P.en);
    $("bb-en").className = "c-energy" + (P.en <= 0 ? " c-zero" : P.en < (P.useE ? E_LOW : 20) ? " c-low" : "");
    var em = $("bb-empty"), txt = !P.useE || !P.live ? "" : P.en <= 0 ? "<b>Out of energy!</b> Your kart crawls. Answer a question to speed up." : P.en < E_LOW ? "<b>Low energy.</b> Answer a question soon." : "";
    if (em._t !== txt) { em._t = txt; em.innerHTML = txt; em.hidden = !txt; em.classList.toggle("bb-low", P.en > 0); }
    $("bb-sb").textContent = score[0]; $("bb-so").textContent = score[1];
    if (left != null) $("tleft").textContent = mmss(left) + " left";
  }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  // The question card fits beside the pitch: if it would run off the bottom it's scaled down a little (no scroll bars)
  function fitQ(root) {
    var box = root.querySelector("#c-q"); if (!box) return;
    box.style.zoom = "";
    var have = box.parentNode.clientHeight, need = Math.max(box.offsetHeight, box.scrollHeight);
    if (have > 100 && need > have) box.style.zoom = Math.max(0.55, Math.floor(have / need * 96) / 100);
  }
  function flashIn(root) {
    var t = 0;
    return function (text, col, ms) { var f = root.querySelector("#bb-flash"); if (!f) return; f.hidden = false; f.textContent = text; f.style.background = col; clearTimeout(t); t = setTimeout(function () { f.hidden = true; }, ms || 2000); };
  }
  // Keys for your kart. handlers: {answer(n), buy(), next(), paused()}
  function keyboard(keys, h) {
    function key(e, down) {
      var k = (e.key || "").toLowerCase(), t = e.target;
      if (t && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (h.paused && h.paused()) { if (!down) keys[k] = false; return; }
      if (MOVE[k] || k === " ") { keys[k] = down; e.preventDefault(); return; }
      if (!down) return;
      if (k === "m") { setup.sound = setup.sound === "off" ? "on" : "off"; lsPut(KEY, setup); if (setup.sound === "off") SFX.stop(); if (h.sound) h.sound(); return; }
      if (h.live && !h.live()) return;
      if (k >= "1" && k <= "4") h.answer(+k - 1);
      else if (k === "b") h.buy();
      else if (k === "enter" && h.next && h.next()) e.preventDefault();
    }
    var kd = function (e) { key(e, true); }, ku = function (e) { key(e, false); }, blur = function () { for (var k in keys) keys[k] = false; };
    // The touch buttons (PAD) send the same keys: held while the finger is down
    var held = {};
    var pd = function (e) { var b = e.target.closest && e.target.closest("[data-bbk]"); if (!b) return; e.preventDefault(); var k = b.getAttribute("data-bbk"); held[e.pointerId] = k; b.classList.add("on"); key({ key: k, target: b, preventDefault: function () {} }, true); };
    var pu = function (e) { var k = held[e.pointerId]; if (k == null) return; delete held[e.pointerId]; document.querySelectorAll('.bb-pad [data-bbk="' + (k === " " ? " " : k) + '"]').forEach(function (b) { b.classList.remove("on"); }); key({ key: k, target: document.body, preventDefault: function () {} }, false); };
    document.addEventListener("keydown", kd); document.addEventListener("keyup", ku); window.addEventListener("blur", blur);
    document.addEventListener("pointerdown", pd); document.addEventListener("pointerup", pu); document.addEventListener("pointercancel", pu);
    return function () { document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); window.removeEventListener("blur", blur);
      document.removeEventListener("pointerdown", pd); document.removeEventListener("pointerup", pu); document.removeEventListener("pointercancel", pu); };
  }
  function buyAt(P, pad, root, flash, clicked) {
    if (!pad || P.lvl[pad.k] >= 3) return false;
    var c = priceOf(P, pad.k); if (P.gems < c) return false;
    if (!clicked && FX()) { var pop = root.querySelector("#bb-pop"), at = FX().at(pop); FX().sparkle(at, 12); if (FX().ring) FX().ring(at, "#2ec4b6", 70); }   // a click gets this from the shell
    P.gems -= c; P.spent = (P.spent || 0) + c; P.lvl[pad.k]++; SFX.buy();
    flash(UP[pad.k][1] + " level " + P.lvl[pad.k] + "!", UP[pad.k][4], 1200);
    return true;
  }
  function popupSet(root, P, pad, onBuy) {
    var p = root.querySelector("#bb-pop"); if (!p) return;
    if (!pad) { p.hidden = true; p._k = ""; return; }
    var sig = pad.k + P.lvl[pad.k] + "|" + P.gems;
    if (p._k === sig && !p.hidden) return;
    p._k = sig; p.hidden = false; p.innerHTML = popupHTML(P, pad);
    var b = p.querySelector("#bb-buy"); if (b) b.onclick = function () { onBuy(true); b.blur(); };
  }
  function padUnder(W, me) { var on = null; W.pads.forEach(function (p) { if (Math.hypot(p.x - me.x, p.y - me.y) < 2.8) on = p; }); return on; }

  // ================================================================== SOLO PRACTICE (/play/bumper-ball/)
  function solo() {
    var root = SH.root, esc = SH.esc, ICO = SH.ICO, G = null, raf = 0, cleanup = null;
    function seg(key, opts) {
      return '<div class="g-seg">' + opts.map(function (o) {
        return '<button type="button" class="g-chip" data-set="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(setup[key]) === String(o[0])) + '">' + o[1] + "</button>"; }).join("") + "</div>";
    }
    function info(t) { return '<button type="button" class="g-info" data-tip="' + esc(t) + '" aria-label="What does this do?">i</button>'; }
    function isKs(c) { return /^Y/.test(c); }
    function setupScreen() {
      cancelAnimationFrame(raf); G = null; SH.stop(); if (cleanup) { cleanup(); cleanup = null; }
      var you = root.querySelector(":scope > .g-you"); if (you) you.remove();
      root.setAttribute("data-g", "circuit");
      var C = window.MBZ_CARDS, sc = C && C.has("bumper") ? C.scene("bumper") : "";
      SH.draw('<div class="g-banner g-k-battle">' + (sc ? '<span class="g-tile gc-play g-bart g-k-battle"><span class="g-tart">' + sc + "</span></span>" : '<span class="g-bico">' + SH.gameIcon("bumper") + "</span>") +
        '<div class="g-btext"><p class="g-bname">Bumper Ball ' + info("Kart football. Drive your bumper kart into the big ball and knock it into the other team's goal. Right answers fill your boost and give you gems for upgrades. This is practice against computer karts. Teachers can host it for the whole class from Host a game.") +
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
      var Z = SIZES[setup.size] || SIZES.m, u = user(), useE = setup.energy !== "off", EN = useE ? "energy" : "boost";
      root.setAttribute("data-g", "bumper");
      var you = root.querySelector(":scope > .g-you") || document.createElement("p");
      you.className = "g-you"; you.innerHTML = '<span class="g-youface" id="bb-face"></span><span>You are <b>' + esc(u ? u.nick : "Guest") + "</b></span>";
      root.insertBefore(you, root.firstChild);
      SH.draw(playHTML(useE));
      var $ = function (id) { return root.querySelector("#" + id); }, flash = flashIn(root);
      try { $("bb-face").innerHTML = window.MBZA.svg(window.MBZA.CROP.head, myLook()); } catch (e) {}
      var P = { useE: useE, en: useE ? 60 : 50, gems: 0, lvl: { engine: 0, bumper: 0, boost: 0, grip: 0, magnet: 0 }, spd: (SPEEDS[setup.speed] || SPEEDS.normal)[1], live: false };
      var me = { x: 0, y: 0, vx: 0, vy: 0, ang: 0, team: 0, name: "You", img: headImg(myLook()), spin: 0 };
      var W = World({ Z: Z, bot: LEVELS[setup.level] || LEVELS.normal, spd: P.spd, on: {
        goal: function (team, b, pts) {
          SFX.goal(team === 0);
          var by = b.last && b.last.team === team ? b.last : null;
          if (team === 0 && by === me) { P.gems += 10; G.mine++; }
          flash("GOAL! " + (team ? "Orange" : "Blue") + (pts > 1 ? " (x2)" : "") + (by ? " (" + (by === me ? "you! +10 gems" : by.name) + ")" : ""), team ? ORANGE : BLUE, 2100);
        },
        kick: function (rv, k) { if (rv > 4) SFX.kick(rv, k === me); },
        bump: function (rv, a, b) { if (rv > 10 && (a === me || b === me)) SFX.bump(); } } });
      W.karts.push(me);
      var looks = shuffle(LOOKS.slice());
      for (var i = 1; i < Z.n * 2; i++) W.karts.push({ x: 0, y: 0, vx: 0, vy: 0, ang: 0, team: i < Z.n ? 0 : 1, name: BOT_NAME, bot: true, boost: 100, img: headImg(looks[(i - 1) % looks.length]), spin: 0, wob: Math.random() * 9 });
      W.kickoff();
      G = { W: W, me: me, P: P, keys: {}, left: setup.mins * 60, total: setup.mins * 60, qs: qs, qi: 0, right: 0, asked: 0, mine: 0, over: false, live: false, paused: false, pad: null };
      // test hook needs these on G (Playwright tests read G.me, G.karts, G.boost, G.PW, G.PH)
      Object.defineProperty(G, "boost", { get: function () { return P.en; }, set: function (v) { P.en = v; } });
      Object.defineProperty(G, "gems", { get: function () { return P.gems; }, set: function (v) { P.gems = v; } });
      Object.defineProperty(G, "balls", { get: function () { return W.balls; } });
      G.karts = W.karts; G.PW = W.PW; G.PH = W.PH; G.score = W.score; G.lvl = P.lvl; G.useE = useE;
      var ST = SH.play({ mode: "bumper", phase: "live", startAt: Date.now() + 17000, endsAt: 0, settings: {} });
      ST.endsAt = ST.startAt + G.total * 1000;
      function kickIn(ms) { ST.startAt = Date.now() + ms; ST.endsAt = ST.startAt + G.total * 1000; SH.intro(ST); wireSkip(); }
      function wireSkip() { var sk = root.querySelector(":scope > .g-intro .g-iskip"); if (sk) sk.onclick = function () { kickIn(3600); }; }
      SH.intro(ST); wireSkip();

      // questions (the same card as Paint Rush and Cloud Climb)
      var cur = null;
      function nextQ() {
        var q = G.qs[G.qi++ % G.qs.length], box = $("c-q");
        cur = { q: q, done: false, wrong: false };
        box.innerHTML = '<p class="g-lbl">Answer to earn ' + EN + ' and gems</p><p class="g-big c-qtext g-qt">' + esc(q.q) + "</p>" +
          '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speaker + "Read aloud</button></div>" +
          SH.answersHTML(q, { buttons: true }) + '<div id="cfb"></div>';
        box.querySelector("#say").onclick = function () { SH.speak(q); this.blur(); };
        box.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () { answer(+b.getAttribute("data-i")); }; });
        fitQ(root);
      }
      function answer(n) {
        if (!cur || cur.done || !G.live || G.over || n >= cur.q.a.length) return;
        cur.done = true; G.asked++;
        var q = cur.q, ok = n === q.c, box = $("c-q"), btn = box.querySelector('.ans button[data-i="' + n + '"]'), from = btn && FX() ? FX().at(btn) : null;
        box.querySelector(".ans").outerHTML = SH.answersHTML(q, { right: q.c, picked: n });
        if (ok) SFX.right(); else SFX.wrong();
        if (ok) { G.right++; P.en = clamp(P.en + E_RIGHT, 0, 100); P.gems += GEMS_RIGHT; if (FX() && from) FX().fly(from, $("bb-gems"), GEM, { n: 5, stagger: 60 }); }
        box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (ok ? "g-ok" : "g-no") + '" role="status"><b>' + (ok ? "Right! +" + E_RIGHT + " " + EN + " and +" + GEMS_RIGHT + " gems" : "Not this time.") + "</b>" +
          (ok ? "" : esc(q.why || "") + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        hud(); fitQ(root);
        var nx = box.querySelector("#nx");
        if (nx) { cur.wrong = true; nx.onclick = nextQ; }
        else setTimeout(function () { if (G && !G.over && cur && cur.q === q) nextQ(); }, 800);
      }
      nextQ();
      function hud() { P.live = G.live; hudSet(root, P, W.score, G.left); }
      function buy(clicked) { if (buyAt(P, G.pad, root, flash, clicked)) { hud(); popupSet(root, P, G.pad, buy); } }
      cleanup = keyboard(G.keys, { paused: function () { return G.paused; }, live: function () { return G.live; }, answer: answer, buy: buy,
        next: function () { if (cur && cur.wrong) { nextQ(); return true; } return false; },
        sound: function () { flash(setup.sound === "off" ? "Sound off" : "Sound on", "#3d4687", 900); var ms = $("bb-snd"); if (ms) ms.lastChild.textContent = setup.sound === "off" ? "Sound off" : "Sound on"; } });
      function step() {
        if (W.pause <= 0) { G.left -= DT; if (G.left <= 0) { G.left = 0; return finish(); } }
        var boosting = driveMe(P, me, G.keys); SFX.boost(boosting && !G.paused);
        W.step();
        G.pad = padUnder(W, me);
      }
      function finish() {
        G.over = true; ST.phase = "done"; stop(); SFX.whistle(true);
        var s = W.score, win = s[0] > s[1], msg = win ? "Blue wins. That's your team!" : s[0] < s[1] ? "Orange wins this time." : "It's a draw.";
        try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: G.right, total: G.asked, win: win, practice: true } })); } catch (e) {}
        var stat = function (n, t) { return '<div><div class="g-big tabnum">' + n + '</div><div class="gm">' + t + "</div></div>"; };
        SH.draw('<div class="bb-end"><div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px"><h2 class="g-big">Full time! ' + msg + "</h2>" +
          '<p class="bb-final"><b class="bb-b">Blue ' + s[0] + '</b><em>v</em><b class="bb-o">' + s[1] + " Orange</b></p></div>" +
          '<div class="gcard g-row" style="justify-content:space-around;text-align:center">' + stat(G.mine, G.mine === 1 ? "goal by you" : "goals by you") + stat(G.right + " of " + G.asked, "right") + stat(GEM + " " + P.gems, "gems left") + "</div>" +
          '<div class="bb-endrow"><button type="button" class="gbtn g-startbig" id="go">' + ICO.play + 'Play again</button><button type="button" class="gbtn g-ghost" id="bb-change">Change settings</button></div></div>');
        root.querySelector("#go").onclick = function () { this.disabled = true; start(); };
        root.querySelector("#bb-change").onclick = setupScreen;
        if (win && FX() && FX().confetti) FX().confetti(60);
      }
      function stop() { SFX.stop(); cancelAnimationFrame(raf); if (cleanup) { cleanup(); cleanup = null; } V.stop(); }
      var V = View($("bb-stage"), $("bb-cv"), W, { follow: me, me: me, mini: $("bb-mini"), ptr: { own: $("bb-p-own"), their: $("bb-p-their"), pit: $("bb-p-pit") },
        padOn: function () { return G.pad; }, padText: padText(P), resized: function () { fitQ(root); } });
      var last = 0, acc = 0, hudT = 0;
      function frame(t) {
        if (!G || G.over || !root.contains($("bb-cv"))) return stop();
        raf = requestAnimationFrame(frame);
        var dt = last ? Math.min(0.1, (t - last) / 1000) : 0, now = Date.now(); last = t;
        // Paused while the How to play card or the Exit question is open; the match starts when the slides and 3, 2, 1 end
        G.paused = !!root.querySelector(":scope > .g-howcard:not([hidden]), :scope > .g-exitask:not([hidden])");
        if (!G.live && now >= ST.startAt) { G.live = true; acc = 0; SFX.whistle(false); }
        if (G.paused || !G.live) SFX.boost(false);
        if (G.live && !G.paused) { acc += dt; while (acc >= DT && !G.over) { step(); acc -= DT; } }
        if (G.over) return;
        if (G.live) { ST.endsAt = now + G.left * 1000; ST.startAt = ST.endsAt - G.total * 1000; }   // keeps the shell's time bar right through pauses
        V.draw(); popupSet(root, P, G.pad, buy);
        if (t - hudT > 200) { hudT = t; hud(); }
      }
      hud(); raf = requestAnimationFrame(frame);
      window.MBZ_BB_TEST = { G: G, W: W, step: step, answer: answer, buy: buy, pads: W.pads, kickIn: kickIn };
    }
    setupScreen();
  }

  // ================================================================== CLASS MATCHES (stage 2)
  // The live link (backend/api/live.mjs). Pings every few seconds to know how quick the connection is.
  function Link(url, code, tok, onMsg, onUp) {
    var ws = null, open = false, closed = false, tries = 0, rtt = 150, n = 0, sent = {}, pi;
    function connect() {
      if (closed) return;
      try { ws = new WebSocket(url + "?code=" + encodeURIComponent(code) + "&t=" + encodeURIComponent(tok || "")); } catch (e) { return retry(); }
      ws.onopen = function () { open = true; tries = 0; if (onUp) onUp(true); };
      ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.a === "pong") { var t0 = sent[m.n]; delete sent[m.n]; if (t0) rtt = rtt * 0.7 + (Date.now() - t0) * 0.3; } else onMsg(m); };
      ws.onclose = function () { open = false; if (onUp) onUp(false); retry(); };
      ws.onerror = function () {};
    }
    function retry() { if (!closed) setTimeout(connect, Math.min(5000, 400 * Math.pow(2, tries++))); }
    connect();
    pi = setInterval(function () { if (open) { n++; sent[n] = Date.now(); try { ws.send(JSON.stringify({ a: "ping", n: n })); } catch (e) {} } }, 10000);
    return { send: function (o) { if (open) try { ws.send(JSON.stringify(o)); } catch (e) {} }, rtt: function () { return rtt; }, up: function () { return open; },
             close: function () { closed = true; clearInterval(pi); try { if (ws) ws.close(); } catch (e) {} } };
  }
  // Size and balls for one pitch from how many karts are on it (teacher can pick a size instead)
  function zoneFor(settings, perPitch) {
    var k = settings.size && settings.size !== "auto" ? settings.size : perPitch <= 6 ? "s" : perPitch <= 12 ? "m" : "l";
    var Z = Object.assign({}, SIZES[k] || SIZES.m);
    if (k === "l" && perPitch > 18) Z.balls = 3;
    return Z;
  }
  // Bobs on one pitch: enough that both teams have the same number of karts, and at least 2 a side
  function bobsFor(counts) { var want = Math.max(2, counts[0], counts[1]); return [want - counts[0], want - counts[1]]; }
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  // A kart for the live link: [x, y, vx, vy, angle, flags (1 boost, 2 see-through, 4 spinning), bumper level]
  function packKart(k) { return [r1(k.x), r1(k.y), r1(k.vx), r1(k.vy), Math.round(k.ang * 100) / 100, (k.boosting ? 1 : 0) | (k.ghost > 0 ? 2 : 0) | (k.spin > 0 ? 4 : 0), Math.round((k.pow || 0) * 100) / 100]; }
  function unpackKart(k, d) {
    k.net = { x: +d[0] || 0, y: +d[1] || 0, vx: +d[2] || 0, vy: +d[3] || 0, ang: +d[4] || 0, boost: !!(d[5] & 1), ghost: !!(d[5] & 2), spin: !!(d[5] & 4), at: Date.now() };
    k.pow = +d[6] || 0;
    if (k.x == null || isNaN(k.x)) { k.x = k.net.x; k.y = k.net.y; }
  }

  var L = null;   // the class match on this screen
  function stopLive() {
    if (!L) return;
    cancelAnimationFrame(L.raf); clearInterval(L.tick); clearInterval(L.clock);
    if (L.link) L.link.close(); if (L.unkey) L.unkey(); (L.views || []).forEach(function (v) { v.stop(); });
    SFX.stop(); L = null;
  }
  function rosterKey(s) { return (s.roster || []).map(function (r) { return r.pid + r.team + r.pitch; }).join(); }

  // ---------------------------------------------------------------- a pupil's screen
  var busy = false, shownN = -1;
  function noLink(s, H) { if (s.ws) return false; H.draw('<p class="gcard">The live link for Bumper Ball isn\'t switched on yet, so this game can\'t start. Ask your teacher to pick another game for now.</p>'); return true; }
  function student(s, H) {
    if (s.phase === "done") return studentDone(s, H);
    if (noLink(s, H)) return;
    var me0 = s.me || {};
    if (me0.team !== 0 && me0.team !== 1) { H.draw('<p class="gcard">Joining a team...</p>'); return; }
    var root = H.root;
    if (!L || L.role !== "pupil" || !root.contains(L.cv) || L.pitch !== me0.pitch) {
      stopLive(); shownN = -1; busy = false;
      root.setAttribute("data-g", "bumper");
      H.draw(playHTML(s.settings.energy !== false));
      var $ = function (id) { return root.querySelector("#" + id); };
      var store = "mbz-bb-" + s.code, saved = (function () { try { return JSON.parse(sessionStorage.getItem(store)) || {}; } catch (e) { return {}; } })();
      var P = { gr: s.settings.gems || GEMS_RIGHT, useE: s.settings.energy !== false, en: saved.en != null ? saved.en : 60, gems: 0, spent: saved.spent || 0, bonus: saved.bonus || 0, lvl: saved.lvl || { engine: 0, bumper: 0, boost: 0, grip: 0, magnet: 0 },
                spd: (SPEEDS[s.settings.speed] || SPEEDS.normal)[1], live: false };
      L = { role: "pupil", H: H, P: P, pitch: me0.pitch, team: me0.team, pid: me0.pid, keys: {}, cv: $("bb-cv"), store: store, ev: saved.ev || 0, ko: -1, score: [0, 0], lastSend: 0, flash: flashIn(root) };
      buildPupilWorld(s);
      var pl = $("bb-pitch"); if (s.pitches > 1) { pl.hidden = false; pl.textContent = "Pitch " + (me0.pitch + 1); }
      L.unkey = keyboard(L.keys, { paused: function () { return !!root.querySelector(":scope > .g-howcard:not([hidden]), :scope > .g-exitask:not([hidden])"); },
        live: function () { return L && L.P.live; }, answer: function (n) { var b = root.querySelector('#c-q .ans button[data-i="' + n + '"]'); if (b) b.click(); },
        buy: function () { pupilBuy(false); }, next: function () { var nx = root.querySelector("#c-q #nx"); if (nx) { nx.click(); return true; } return false; },
        sound: function () { L.flash(setup.sound === "off" ? "Sound off" : "Sound on", "#3d4687", 900); var ms = $("bb-snd"); if (ms) ms.lastChild.textContent = setup.sound === "off" ? "Sound off" : "Sound on"; } });
      L.link = Link(s.ws, s.code, H.token(), function (m) { if (m.a === "s" && L) fromBoard(m.d); }, function (up) { var n = root.querySelector("#bb-net"); if (n) n.hidden = up; });
      var last = 0, acc = 0, hudT = 0;
      (function frame(t) {
        if (!L || L.role !== "pupil" || !root.contains(L.cv)) return;
        L.raf = requestAnimationFrame(frame);
        var dt = last ? Math.min(0.1, (t - last) / 1000) : 0, now = Date.now(), st = H.poll.last || s; last = t;
        var wasLive = L.P.live; L.P.live = st.phase === "live" && now >= (st.startAt || 0) && now < (st.endsAt || 0);
        if (L.P.live && !wasLive) SFX.whistle(false);
        var paused = !!root.querySelector(":scope > .g-howcard:not([hidden]), :scope > .g-exitask:not([hidden])");
        acc += dt;
        while (acc >= DT) {
          acc -= DT;
          if (L.P.live && !paused) { var bo = driveMe(L.P, L.me, L.keys); SFX.boost(bo); } else { L.me.ctl = { dx: 0, dy: 0, top: 1, acc: 0, grip: 1 }; L.me.boosting = false; SFX.boost(false); }
          L.W.step();
        }
        L.pad = padUnder(L.W, L.me);
        // Tell the board where my kart is (every message costs money, Zack 2026-12-12): about 7 times a second while
        // driving, less on a slow connection (Zack's idea), and only once a second while parked (answering questions)
        var c = L.me.ctl || {}, moving = c.dx || c.dy || Math.hypot(L.me.vx, L.me.vy) > 0.6 || L.me.spin > 0;
        var gap = !moving ? 1000 : L.link.rtt() < 250 ? 150 : L.link.rtt() < 500 ? 250 : 400;
        if (now - L.lastSend >= gap || (L.wasMoving && !moving)) { L.lastSend = now; L.link.send({ a: "p", d: packKart(L.me) }); }
        L.wasMoving = moving;
        L.views[0].draw(); popupSet(root, L.P, L.pad, pupilBuy);
        if (t - hudT > 200) { hudT = t; hudSet(root, L.P, L.score, st.endsAt ? Math.max(0, (st.endsAt - now) / 1000) : null); save(); }
      })(0);
    }
    L.H = H;
    H.poll.every = 1500;
    // gems: earned (from the server) + teacher gem showers - spent at pit stops
    L.P.gems = Math.max(0, (me0.gems || 0) + L.P.bonus - L.P.spent);
    if (rosterKey(s) !== L.rk) { syncKarts(L.W, (s.roster || []).filter(function (r) { return r.pitch === L.pitch; }), L.pid); L.rk = rosterKey(s); }
    if (busy || s.n === shownN) return;
    shownN = s.n;
    var box = root.querySelector("#c-q"), useE = L.P.useE, EN = useE ? "energy" : "boost";
    box.innerHTML = '<p class="g-lbl">Answer to earn ' + EN + ' and gems</p><p class="g-big c-qtext g-qt">' + H.esc(s.q.q) + "</p>" +
      '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
      H.answersHTML(s.q, { buttons: true }) + '<div id="cfb"></div>';
    box.querySelector("#say").onclick = function () { H.speak(s.q); this.blur(); };
    box.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
      if (busy || !L) return; busy = true;
      var i = +b.getAttribute("data-i"), from = FX() ? FX().at(b) : null;
      H.call("/game/answer", { code: H.poll.code, n: s.n, choice: i }).then(function (r) {
        if (r._status !== 200) { busy = false; shownN = -1; H.refresh(); return; }
        if (!L) return;
        if (r.right) { SFX.right(); L.P.en = clamp(L.P.en + (r.got || E_RIGHT), 0, 100); L.P.gems += r.gems || GEMS_RIGHT; if (FX() && from) FX().fly(from, root.querySelector("#bb-gems"), GEM, { n: 5, stagger: 60 }); }
        else SFX.wrong();
        box.querySelector(".ans").outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' + (r.right ? "Right! +" + (r.got || E_RIGHT) + " " + EN + " and +" + (r.gems || GEMS_RIGHT) + " gems" : "Not this time.") + "</b>" +
          (r.right ? "" : H.esc(r.why || "") + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        fitQ(root);
        function next() { busy = false; shownN = -1; H.refresh(); }
        var nx = box.querySelector("#nx");
        if (nx) nx.onclick = next; else setTimeout(next, 800);
      }).catch(function () { busy = false; });
    }; });
    fitQ(root);
  }
  function save() { if (!L || L.role !== "pupil") return; try { sessionStorage.setItem(L.store, JSON.stringify({ en: Math.round(L.P.en), spent: L.P.spent, bonus: L.P.bonus, lvl: L.P.lvl, ev: L.ev })); } catch (e) {} }
  function pupilBuy(clicked) { if (L && buyAt(L.P, L.pad, L.H.root, L.flash, clicked)) { popupSet(L.H.root, L.P, L.pad, pupilBuy); save(); } }
  // The pupil's pitch: their own kart, everyone else on the same pitch (moved by the live link), and the balls.
  // The size comes from the board once it has spoken (Z), so both always match.
  function buildPupilWorld(s, Z) {
    var root = L.H.root, $ = function (id) { return root.querySelector("#" + id); };
    var mine = (s.roster || []).filter(function (r) { return r.pitch === L.pitch; }), counts = [0, 0];
    mine.forEach(function (r) { counts[r.team]++; });
    var bobs = s.settings.bobs === false ? [0, 0] : bobsFor(counts);
    Z = Z || zoneFor(s.settings, mine.length + bobs[0] + bobs[1]);
    var old = L.W, W = World({ Z: Z, goals: false, bot: LEVELS[s.settings.level] || LEVELS.normal, spd: (SPEEDS[s.settings.speed] || SPEEDS.normal)[1], on: {
      kick: function (rv, k) { if (rv > 4 && L) SFX.kick(rv, k === L.me); },
      bump: function (rv, a, b) { if (rv > 10 && L && (a === L.me || b === L.me)) SFX.bump(); } } });
    L.W = W; L.rk = rosterKey(s); L.s = s;
    syncKarts(W, mine, L.pid);
    L.me = W.karts.filter(function (k) { return k.pid === L.pid; })[0];
    if (!L.me) { L.me = { pid: L.pid, team: L.team, name: "You", img: headImg(myLook()), x: 0, y: 0, vx: 0, vy: 0, ang: 0, spin: 0 }; W.karts.unshift(L.me); }
    if (old && old.me0) { L.me.x = old.me0.x / old.PW * W.PW; L.me.y = old.me0.y / old.PH * W.PH; }
    else { var sp = W.spotOf(L.me); L.me.x = sp.x; L.me.y = sp.y; L.me.ang = L.me.team ? Math.PI : 0; }
    W.me0 = L.me;
    (L.views || []).forEach(function (v) { v.stop(); });
    L.views = [View($("bb-stage"), L.cv, W, { follow: L.me, me: L.me, mini: $("bb-mini"), ptr: { own: $("bb-p-own"), their: $("bb-p-their"), pit: $("bb-p-pit") },
      padOn: function () { return L && L.pad; }, padText: padText(L.P), resized: function () { fitQ(root); } })];
  }
  // Karts for the people on this pitch, in roster order (the board uses the same order, so kick off spots match)
  function syncKarts(W, rows, myPid) {
    var have = {}; W.karts.forEach(function (k) { if (k.pid) have[k.pid] = k; });
    var bobs = W.karts.filter(function (k) { return k.bob; });
    W.karts = rows.map(function (r) {
      var k = have[r.pid] || { pid: r.pid, x: null, y: null, vx: 0, vy: 0, ang: r.team ? Math.PI : 0, spin: 0 };
      k.team = r.team; k.name = r.nick; k.img = headImg(r.look || LOOKS[0]);
      if (r.pid === myPid) { k.remote = false; if (k.x == null) { k.x = W.PW / 2; k.y = W.PH / 2; } }
      else { k.remote = true; if (k.x == null) { var sp = kickSpot(k.team, 0, W.PW, W.PH); k.x = sp.x; k.y = sp.y; } }
      return k;
    }).concat(bobs);
  }
  // A message from the board: everyone on my pitch, the balls, the score, and teacher powers
  function fromBoard(d) {
    if (!d || !d.p) return;
    var my = d.p[L.pitch]; if (!my) return;
    if (my.wh && (my.wh[0] !== L.W.PW || my.wh[1] !== L.W.PH)) buildPupilWorld(L.s, Object.assign({}, SIZES.m, { w: my.wh[0], h: my.wh[1], balls: (my.b || []).length || 1 }));
    var W = L.W, byId = {};
    W.karts.forEach(function (k) { byId[k.pid || k.bob] = k; });
    // Bobs come and go with the board
    var bobIds = {};
    (my.k || []).forEach(function (e) {
      var id = e[0], k = byId[id];
      if (id === L.pid) return;
      if (!k && /^b\d+$/.test(id)) { k = { bob: id, pid: null, remote: true, team: e[8] || 0, name: BOT_NAME, img: headImg(LOOKS[+id.slice(1) % LOOKS.length]), x: null, y: null, vx: 0, vy: 0, ang: 0, spin: 0 }; W.karts.push(k); byId[id] = k; }
      if (!k) return;
      if (k.bob) bobIds[id] = 1;
      unpackKart(k, e.slice(1));
    });
    W.karts = W.karts.filter(function (k) { return !k.bob || bobIds[k.bob]; });
    // Balls: steer my copy gently towards the board's (snap if far out), so my own kicks still feel instant
    var bl = my.b || [], lat = Math.min(0.3, L.link.rtt() / 2000);
    while (W.balls.length < bl.length) W.newBall();
    W.balls.length = bl.length;
    bl.forEach(function (h, i) {
      var b = W.balls[i], px = h[0] + h[3] * lat, py = h[1] + h[4] * lat, mine = b.mineAt && Date.now() - b.mineAt < 400, err = Math.hypot(px - b.x, py - b.y);
      if (err > 6 || my.z) { b.x = px; b.y = py; b.vx = h[3]; b.vy = h[4]; }
      else { var f = mine ? 0.12 : 0.4; b.x += (px - b.x) * f; b.y += (py - b.y) * f; b.vx += (h[3] - b.vx) * (mine ? 0.2 : 0.6); b.vy += (h[4] - b.vy) * (mine ? 0.2 : 0.6); }
      b.z = h[2]; b.vz = h[5];
    });
    W.pw.ice = my.ice || 0; W.pw.giant = my.giant || 0; W.pw.gold = !!my.gold;
    W.pause = my.z || 0;
    // A goal: the score changes. A kick off: back to my spot.
    var sc = my.s || [0, 0];
    if (sc[0] + sc[1] > L.score[0] + L.score[1]) {
      var team = sc[0] > L.score[0] ? 0 : 1, by = my.g && my.g[1] ? my.g[1] : "";
      SFX.goal(team === L.team);
      L.flash("GOAL! " + (team ? "Orange" : "Blue") + (by ? " (" + (my.g[0] === L.pid ? "you! +10 gems" : by) + ")" : ""), team ? ORANGE : BLUE, 2100);
    }
    L.score = sc;
    if (my.ko !== L.ko) { if (L.ko !== -1 || my.ko > 0) { var sp = W.spotOf(L.me); if (sp) { L.me.x = sp.x; L.me.y = sp.y; L.me.vx = L.me.vy = 0; L.me.ang = L.me.team ? Math.PI : 0; } } L.ko = my.ko; }
    // Teacher powers for everyone: [count, kind]
    if (d.ev && d.ev[0] > L.ev) {
      L.ev = d.ev[0];
      var k2 = d.ev[1];
      if (k2 === "boost") { L.P.en = 100; L.flash("Your teacher filled everyone's energy!", "#1f9e8a", 2200); }
      else if (k2 === "gems") { L.P.bonus += 10; L.P.gems += 10; L.flash("Gem shower! +10 gems", "#1f9e8a", 2200); }
      else { var pw = POWERS.filter(function (p) { return p[0] === k2; })[0]; if (pw) L.flash(pw[1] + "! " + pw[2] + ".", "#7c3aed", 2400); }
      SFX.power(); save();
    }
  }
  function studentDone(s, H) {
    stopLive(); busy = false; shownN = -1;
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {}, t = s.total || [0, 0], won = me.team != null && t[0] !== t[1] && (t[0] > t[1] ? 0 : 1) === me.team;
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: won, practice: false } })); } catch (e) {}
    var stat = function (n, x) { return '<div><div class="g-big tabnum">' + n + '</div><div class="gm">' + x + "</div></div>"; };
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div class="bb-end"><div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px"><h2 class="g-big">Full time! ' + (t[0] === t[1] ? "It's a draw." : (t[0] > t[1] ? "Blue" : "Orange") + " wins!") + "</h2>" +
      '<p class="bb-final"><b class="bb-b">Blue ' + t[0] + '</b><em>v</em><b class="bb-o">' + t[1] + " Orange</b></p>" +
      (me.team === 0 || me.team === 1 ? '<p class="gm">You were on ' + (me.team ? "Orange" : "Blue") + ".</p>" : "") + "</div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center">' + stat(me.goals || 0, (me.goals === 1 ? "goal" : "goals") + " by you") + stat((me.right || 0) + " of " + (me.n || 0), "right") +
      (s.settings.board && s.rank ? stat("#" + s.rank, "in the class") : "") + "</div>" +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---------------------------------------------------------------- the teacher's board
  // Runs both pitches: the ball, goals and the Bobs, with each pupil's kart where the live link says it is.
  // Sends each pitch to the pupils about 10 times a second, and the score to the server after each goal.
  var boardView = "both", ready = {}, BOB_LOOKS = LOOKS;
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    if (noLink(s, H)) return;
    var root = H.root;
    if (!L || L.role !== "board" || !root.querySelector("#bb-boards")) {
      stopLive();
      root.setAttribute("data-g", "bumper");
      L = { role: "board", H: H, worlds: [], code: s.code, stats: {}, ev: [0, ""], lastSend: 0, sentScore: "", pitches: s.pitches || 1, flash: null };
      var two = L.pitches > 1;
      H.draw(H.hostTop(s) + '<div class="spread"><p class="g-big">Answer to fill your energy. Bump the ball into the goal!</p><p class="joincode tabnum" id="tleft" aria-label="Time left"></p></div>' +
        '<div class="bb-hrow"><span class="pill bb-score bb-hscore"><b class="bb-b">Blue <span id="bb-sb">0</span></b><em>v</em><b class="bb-o"><span id="bb-so">0</span> Orange</b></span>' +
        (two ? '<div class="g-seg bb-views" role="group" aria-label="Which pitch to show"><button type="button" class="g-chip" data-bbv="0">Pitch 1</button><button type="button" class="g-chip" data-bbv="1">Pitch 2</button><button type="button" class="g-chip" data-bbv="both">Both</button></div>' : "") +
        '<span class="pill tabnum" id="bb-hstat"></span><span class="gm g-small" id="bb-link"></span></div>' +
        '<div class="bb-boards" id="bb-boards">' + [0, 1].slice(0, L.pitches).map(function (i) {
          return '<div class="bb-board" data-pitch="' + i + '"><div class="bb-stage bb-bstage"><canvas class="c-cv" role="img" aria-label="Pitch ' + (i + 1) + ', with everyone on it"></canvas>' +
            (two ? '<span class="pill bb-ptag">Pitch ' + (i + 1) + ' <b class="bb-b"></b><b class="bb-o"></b></span>' : "") + '<div class="bb-flash" hidden></div></div></div>'; }).join("") + "</div>" +
        '<div class="pr-hcols"><div class="pr-side"><div id="bb-stats"></div>' +
        '<div class="gcard"><p class="g-lbl">Teacher powers</p><div class="g-row">' + POWERS.map(function (p) { return '<button type="button" class="gbtn" id="bb-pw-' + p[0] + '">' + p[1] + "</button>"; }).join("") + "</div>" +
        '<p class="gm g-small" style="margin-top:8px">' + POWERS.map(function (p) { return p[1] + ": " + p[2].toLowerCase() + "."; }).join(" ") + " Each one can be used again after 10 seconds.</p></div>" +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div><div id="bb-plist"></div></div>');
      root.querySelectorAll(".bb-board").forEach(function (el, i) {
        var W = boardWorld(s, i);
        L.worlds[i] = W;
        W.flash = flashIn(el);
        W.view = View(el.querySelector(".bb-stage"), el.querySelector("canvas"), W, {});
      });
      L.views = L.worlds.map(function (W) { return W.view; });
      setView(root, boardView);
      root.querySelectorAll("[data-bbv]").forEach(function (b) { b.onclick = function () { setView(root, b.getAttribute("data-bbv")); }; });
      POWERS.forEach(function (p) { var b = root.querySelector("#bb-pw-" + p[0]); if (!b) return; b.onclick = function () { power(p, b); };
        if (Date.now() < (ready[p[0]] || 0)) { b.disabled = true; setTimeout(function () { b.disabled = false; }, ready[p[0]] - Date.now()); } });
      var end = root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) { report(true); H.act("/game/end"); } else { end.setAttribute("data-sure", "1"); if (window.mbzSure) window.mbzSure(end); } };
      L.link = Link(s.ws, s.code, H.token(), function (m) { if (m.a === "p" && L) fromPupil(m.p, m.d); }, function (up) { var n = root.querySelector("#bb-link"); if (n) n.textContent = up ? "" : "Connecting to the pupils..."; });
      // The world runs on a timer, not only when the screen is drawn, so it keeps going if the board's tab is in the
      // background for a moment. (The board's tab must stay open: it runs the match.)
      var lastT = Date.now(), acc = 0;
      L.tick = setInterval(function () {
        if (!L || L.role !== "board") return;
        var now = Date.now(), st = H.poll.last || s, dt = Math.min(1, (now - lastT) / 1000); lastT = now;
        var live = st.phase === "live" && now >= (st.startAt || 0) && now < (st.endsAt || 0);
        if (live && !L.live) SFX.whistle(false);
        L.live = live;
        if (!live) return;
        acc += dt; while (acc >= DT) { acc -= DT; L.worlds.forEach(function (W) { W.step(); }); }
        var gap = L.pupils > 24 ? 250 : 200;   // 5 times a second (4 for big classes): pupils fill in the gaps themselves
        if (now - L.lastSend >= gap) { L.lastSend = now; broadcast(); }
      }, 16);
      (function frame() {
        if (!L || L.role !== "board" || !root.querySelector("#bb-boards")) return;
        L.raf = requestAnimationFrame(frame);
        layout(root);
        L.worlds.forEach(function (W, i) { if (boardView === "both" || String(i) === String(boardView)) W.view.draw(); });
        var sb = root.querySelector("#bb-sb"), t = teamTotal(); if (sb) { sb.textContent = t[0]; root.querySelector("#bb-so").textContent = t[1]; }
        root.querySelectorAll(".bb-ptag").forEach(function (tag, i) { var W = L.worlds[i]; if (W) { tag.children[0].textContent = W.score[0]; tag.children[1].textContent = W.score[1]; } });
      })();
      L.clock = setInterval(function () { var t = root.querySelector("#tleft"), st = H.poll.last; if (t && st && st.endsAt) t.textContent = H.mmss(Math.max(0, (st.endsAt - Math.max(Date.now(), st.startAt || 0)) / 1000)); report(false); }, 250);
    }
    L.H = H;
    H.poll.every = 2000;
    // Pupils who joined late, or left: their karts come and go, and the Bobs even the teams up again
    L.worlds.forEach(function (W, i) { syncBoard(W, s, i); });
    L.pupils = (s.roster || []).length;
    var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0, ts = s.teamSize || [0, 0];
    var hs = root.querySelector("#bb-hstat"); if (hs) hs.textContent = (s.answered || 0) + (s.answered === 1 ? " answer · " : " answers · ") + pc + "% right";
    var stEl = root.querySelector("#bb-stats"), plEl = root.querySelector("#bb-plist");   // the board tidy-up can take these away
    if (stEl) stEl.innerHTML = '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + (s.answered || 0) + '</div><div class="gm">answers</div></div>' +
      '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + ts[0] + " v " + ts[1] + '</div><div class="gm">Blue v Orange</div></div></div>';
    var list = s.top || [];
    if (plEl) plEl.innerHTML = '<div class="gcard"><p class="g-lbl">Every player (' + list.length + ')</p><ol class="g-top c-plist">' + list.map(function (t) {
      return '<li><span class="pr-who"><i class="pr-dot" style="background:' + (t.team ? ORANGE : BLUE) + '"></i>' + H.nameHTML(t) + "</span>" + '<span class="tabnum c-pstat">' +
        (L.pitches > 1 ? "Pitch " + (t.pitch + 1) + " · " : "") + t.goals + (t.goals === 1 ? " goal" : " goals") + " · " + t.right + "/" + t.n + " right</span></li>"; }).join("") + "</ol></div>";
  }
  // Both pitches at once: side by side or one above the other, whichever shows them bigger in the space there is
  function layout(root) {
    var box = root.querySelector("#bb-boards"); if (!box || !box.classList.contains("bb-two")) return;
    var w = box.clientWidth, h = box.clientHeight, R = 3.1, side = Math.min(w / 2 / R, h), stack = Math.min(w / R, h / 2), want = stack > side * 1.05 ? "bb-stack" : "";
    if (box._l !== want) { box._l = want; box.classList.toggle("bb-stack", !!want); L.worlds.forEach(function (W) { if (W.view) W.view.size(); }); }
  }
  function teamTotal() { var t = [0, 0]; if (L) L.worlds.forEach(function (W) { t[0] += W.score[0]; t[1] += W.score[1]; }); return t; }
  function setView(root, v) {
    boardView = L && L.pitches > 1 ? v : "both";
    root.querySelectorAll("[data-bbv]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-bbv") === String(boardView)); });
    root.querySelectorAll(".bb-board").forEach(function (el, i) { el.hidden = !(boardView === "both" || String(i) === String(boardView)); });
    var box = root.querySelector("#bb-boards"); if (box) box.classList.toggle("bb-two", boardView === "both" && L && L.pitches > 1);
    if (L) L.worlds.forEach(function (W) { if (W.view) W.view.size(); });
  }
  function boardWorld(s, i) {
    var rows = (s.roster || []).filter(function (r) { return r.pitch === i; }), counts = [0, 0];
    rows.forEach(function (r) { counts[r.team]++; });
    var bobs = s.settings.bobs === false ? [0, 0] : bobsFor(counts);
    var W = World({ Z: zoneFor(s.settings, rows.length + bobs[0] + bobs[1]), bot: LEVELS[s.settings.level] || LEVELS.normal, spd: (SPEEDS[s.settings.speed] || SPEEDS.normal)[1], on: {
      goal: function (team, b, pts) {
        var by = b.last && b.last.team === team ? b.last : null;
        if (by && by.pid) { var st = L.stats[by.pid] || (L.stats[by.pid] = [0, 0]); st[0]++; }
        W.lastGoal = [by && by.pid ? by.pid : "", by ? by.name : ""];
        SFX.goal(true);
        if (W.flash) W.flash("GOAL! " + (team ? "Orange" : "Blue") + (pts > 1 ? " (x2)" : "") + (by ? " (" + by.name + ")" : ""), team ? ORANGE : BLUE, 2100);
        report(true);
      },
      kick: function (rv, k) { if (rv > 4 && k.pid) { var st = L.stats[k.pid] || (L.stats[k.pid] = [0, 0]); if (!k.lastTouch || Date.now() - k.lastTouch > 600) st[1]++; k.lastTouch = Date.now(); } } } });
    W.pitch = i;
    syncBoard(W, s, i);
    W.kickoff();
    return W;
  }
  // Karts on one pitch: pupils in roster order (the same order as on their screens), then the Bobs
  function syncBoard(W, s, i) {
    var rows = (s.roster || []).filter(function (r) { return r.pitch === i; }), counts = [0, 0], have = {};
    rows.forEach(function (r) { counts[r.team]++; });
    W.karts.forEach(function (k) { have[k.pid || k.bob] = k; });
    var bobs = s.settings.bobs === false ? [0, 0] : bobsFor(counts), out = [];
    rows.forEach(function (r) {
      var k = have[r.pid] || { pid: r.pid, remote: true, vx: 0, vy: 0, ang: 0, spin: 0 };
      k.team = r.team; k.name = r.nick; k.img = headImg(r.look || LOOKS[0]);
      if (k.x == null) { var sp = kickSpot(r.team, counts[r.team] - 1, W.PW, W.PH); k.x = sp.x; k.y = sp.y; }
      out.push(k);
    });
    var n = 0;
    [0, 1].forEach(function (team) { for (var j = 0; j < bobs[team]; j++) {
      var id = "b" + (team * 50 + j), k = have[id] || { bob: id, bot: true, boost: 100, x: null, y: null, vx: 0, vy: 0, ang: team ? Math.PI : 0, spin: 0, wob: Math.random() * 9, img: headImg(BOB_LOOKS[(team * 3 + j) % BOB_LOOKS.length]) };
      k.team = team; k.name = BOT_NAME; out.push(k); n++;
      if (k.x == null) { var sp = kickSpot(team, counts[team] + j, W.PW, W.PH); k.x = sp.x; k.y = sp.y; }
    } });
    W.karts = out;
  }
  function fromPupil(pid, d) {
    if (!Array.isArray(d)) return;
    L.worlds.forEach(function (W) { W.karts.forEach(function (k) { if (k.pid === pid) unpackKart(k, d); }); });
  }
  // Everything the pupils need, for both pitches in one message (they each read their own pitch)
  function broadcast() {
    var msg = { p: L.worlds.map(function (W) {
      return { k: W.karts.map(function (k) { return [k.pid || k.bob].concat(packKart(k), [k.team]); }),
               b: W.balls.map(function (b) { return [r1(b.x), r1(b.y), r1(b.z), r1(b.vx), r1(b.vy), r1(b.vz)]; }),
               s: W.score, ko: W.ko, wh: [W.PW, W.PH], z: W.pause > 0 ? r1(W.pause) : 0, ice: W.pw.ice > 0 ? r1(W.pw.ice) : 0, giant: W.pw.giant > 0 ? r1(W.pw.giant) : 0, gold: W.pw.gold ? 1 : 0, g: W.lastGoal || null }; }),
      ev: L.ev };
    L.link.send({ a: "s", d: msg });
  }
  // The score and each player's goals and touches, to the server: after each goal, and every 20 seconds
  function report(now) {
    if (!L || L.role !== "board") return;
    var key = JSON.stringify([L.worlds.map(function (W) { return W.score; }), L.stats]);
    if (key === L.sentScore || (!now && Date.now() - (L.reportAt || 0) < 20000)) return;
    L.sentScore = key; L.reportAt = Date.now();
    L.H.call("/game/goal", { code: L.code, score: L.worlds.map(function (W) { return W.score; }), stats: L.stats });
  }
  function power(p, b) {
    if (!L || !L.live) return;
    var id = p[0];
    b.disabled = true; ready[id] = Date.now() + 10000; setTimeout(function () { b.disabled = false; }, 10000);
    L.worlds.forEach(function (W) {
      if (id === "giant") W.pw.giant = p[3];
      else if (id === "ice") W.pw.ice = p[3];
      else if (id === "gold") W.pw.gold = true;
      else if (id === "extra") { var nb = W.newBall(p[3]); nb.x = W.PW / 2; nb.y = W.PH * 0.2; nb.vz = 8; }
      if (W.flash) W.flash(p[1] + "! " + p[2] + ".", "#7c3aed", 2000);
    });
    L.ev = [L.ev[0] + 1, id];
    SFX.power();
    broadcast();
  }
  function hostDone(s, H) {
    var final = L && L.role === "board" ? L.worlds.map(function (W) { return W.score; }) : null;
    if (final) report(true);
    stopLive();
    H.put("mbz-hosting", null); H.stopPolling();
    var t = s.total || [0, 0], show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var row = function (x) { return "<li>" + H.nameHTML(x) + '<span class="tabnum">' + x.goals + (x.goals === 1 ? " goal" : " goals") + " · " + x.right + " of " + x.n + " right</span></li>"; };
    H.draw(H.hostTop(s) + '<div class="pr-host"><h2 class="g-big">Full time! ' + (t[0] === t[1] ? "It's a draw." : (t[0] > t[1] ? "Blue" : "Orange") + " wins!") + "</h2>" +
      '<p class="bb-final"><b class="bb-b">Blue ' + t[0] + '</b><em>v</em><b class="bb-o">' + t[1] + " Orange</b></p>" +
      '<div class="pr-hcols"><div class="pr-side">' +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top players</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      "<div>" + H.resultsCard(s.perQ) + "</div></div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  // The little picture for the Host a game tiles (the animated card from gamecards.js is used when it's there)
  function art() { return '<svg viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="4" width="60" height="32" rx="6" fill="#398559"/><circle cx="32" cy="20" r="7" fill="#fff" stroke="#5a62a8" stroke-width="2"/><ellipse cx="18" cy="24" rx="7" ry="4.5" fill="' + BLUE + '"/><ellipse cx="46" cy="16" rx="7" ry="4.5" fill="' + ORANGE + '"/></svg>'; }
  window.MBZ_BUMPER = { student: student, host: host, art: art, reset: function () { stopLive(); busy = false; shownN = -1; },
                        test: { World: World, bobsFor: bobsFor, zoneFor: zoneFor, L: function () { return L; } } };
  if (SH) solo();
})();
