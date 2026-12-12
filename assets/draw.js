/* Pixel Pictures: one pupil draws a computer science keyword, everyone else guesses.
   game.js runs the joining, lobby and polling, and hands each game state to
   MBZ_DRAW.student(s, H) or MBZ_DRAW.host(s, H), where H holds game.js's helpers.
   The drawing is sent in small pieces: [[colour, size, x, y, x, y, ...], ...] on an 800 x 600 board,
   or "C" to wipe the board. */
(function () {
  var W = 800, HGT = 600;
  // 128 colours: 15 colour columns and a grey column, each from light (top) to dark (bottom).
  // The rubber (white) comes last. A piece of drawing stores the colour's number in this list.
  var HUES = [[0, "Red"], [20, "Orange red"], [35, "Orange"], [48, "Gold"], [58, "Yellow"], [80, "Lime"], [115, "Green"], [145, "Emerald"],
    [170, "Teal"], [190, "Cyan"], [205, "Sky blue"], [222, "Blue"], [250, "Indigo"], [280, "Purple"], [320, "Pink"]];
  var LIGHT = [88, 78, 67, 56, 46, 37, 28, 18];
  function hex(h, sat, l) {
    sat /= 100; l /= 100;
    var a = sat * Math.min(l, 1 - l), f = function (n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
    return "#" + f(0) + f(8) + f(4);
  }
  var COLOURS = [];
  LIGHT.forEach(function (l, row) {
    HUES.forEach(function (h) { COLOURS.push([hex(h[0], row < 2 ? 85 : 75, l), h[1] + ", shade " + (row + 1) + " of 8"]); });
    var g = [96, 85, 72, 58, 44, 30, 16, 0][row];
    COLOURS.push([hex(0, 0, g), g === 0 ? "Black" : "Grey, shade " + (row + 1) + " of 8"]);
  });
  var RUB = COLOURS.length, BLACK = RUB - 1;
  COLOURS.push(["#ffffff", "Rubber"]);
  var SIZES = [3, 7, 16, 32];
  var PEN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/></svg>';
  var RUBBER = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 20h12M5 15l9-9 5 5-8 8H8z"/><path d="M10 10l5 5"/></svg>';
  var BIN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  var SWAP = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>';
  var UP = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  var DOWN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var LEFT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var RIGHT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var CROSS = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  var BULB = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>';
  var EYE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

  // A big pencil for the lobby
  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A pencil drawing a router">' +
      '<rect x="18" y="70" width="110" height="50" rx="10" fill="none" stroke="currentColor" stroke-width="6"/>' +
      '<path d="M40 70V40M106 70V40" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="45" cy="95" r="5" fill="currentColor"/><circle cx="65" cy="95" r="5" fill="currentColor"/>' +
      '<g transform="rotate(35 150 80)"><rect x="140" y="10" width="22" height="96" rx="3" fill="#ffd166"/><rect x="140" y="10" width="22" height="14" fill="#ff8fa3"/>' +
      '<path d="M140 106h22l-11 24z" fill="#f4d6a8"/><path d="M147 122h8l-4 8z" fill="#333"/></g></svg>';
  }

  // ---- the board ------------------------------------------------------------------
  function Board(canvas) {
    var ctx = canvas.getContext("2d"), queue = [], raf = null;
    function wipe() { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, HGT); }
    function line(c, w, x1, y1, x2, y2) {
      ctx.strokeStyle = COLOURS[c] ? COLOURS[c][0] : "#000"; ctx.lineWidth = SIZES[w] || 3; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 === undefined ? x1 + 0.1 : x2, y2 === undefined ? y1 : y2); ctx.stroke();
    }
    function stroke(s) { if (s.length === 4) line(s[0], s[1], s[2], s[3]); for (var i = 2; i + 3 < s.length; i += 2) line(s[0], s[1], s[i], s[i + 1], s[i + 2], s[i + 3]); }
    // Pieces from other people are drawn bit by bit over about a second, so it looks like live drawing
    function add(d, animate) {
      if (d === "C") { queue.push("C"); }
      else {
        var list; try { list = JSON.parse(d); } catch (e) { return; }
        list.forEach(function (s) {
          if (!Array.isArray(s) || s.length < 4) return;
          if (s.length === 4) queue.push(s);
          for (var i = 2; i + 3 < s.length; i += 2) queue.push([s[0], s[1], s[i], s[i + 1], s[i + 2], s[i + 3]]);
        });
      }
      if (!animate) { while (queue.length) step(); return; }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function step() { var s = queue.shift(); if (s === "C") wipe(); else stroke(s); }
    function tick() {
      var n = Math.max(1, Math.ceil(queue.length / 30));
      while (n-- && queue.length) step();
      raf = queue.length ? requestAnimationFrame(tick) : null;
    }
    wipe();
    return { add: add, stroke: stroke, wipe: wipe, canvas: canvas };
  }
  function canvasHTML(id, label) {
    return '<canvas id="' + id + '" class="g-board" width="' + W + '" height="' + HGT + '" role="img" aria-label="' + label + '"></canvas>';
  }

  // ---- shared bits -------------------------------------------------------------------
  var cur = { key: "", board: null, since: 0, drawer: null, offset: 0 };
  var clock = null;
  function now(s) { return Date.now() + (s.offset || 0); }
  function secsLeft(s) {
    if (s.phase !== "draw") return null;
    var t = now(s);
    return t < s.roundStart ? null : Math.max(0, Math.ceil((s.endsAt - t) / 1000));
  }
  function readyIn(s) { return s.phase === "draw" ? Math.max(0, Math.ceil((s.roundStart - now(s)) / 1000)) : 0; }
  // The blanks always stay on one line: --w is roughly how many letters wide it is, and the CSS shrinks the letters to fit
  // The teacher's blanks are buttons: clicking one shows that letter to everyone
  // Letters that have just appeared (the teacher showed them) glow for a few seconds, so nobody misses them
  var fresh = { mask: "", at: {} };
  function noteMask(m) {
    if (fresh.mask && fresh.mask.length === m.length) m.split("").forEach(function (c, i) { if (fresh.mask[i] === "_" && c !== "_") fresh.at[i] = Date.now(); });
    else fresh.at = {};
    fresh.mask = m;
  }
  function hintHTML(s, H) {
    return s.hint ? '<p class="g-hintbox"><b>Hint:</b> ' + H.esc(s.hint) + "</p>" : "";
  }
  function maskHTML(m, teacher) {
    noteMask(m);
    var w = m.split("").reduce(function (n, c) { return n + (c === " " ? 0.9 : 1.35); }, 0);
    return '<p class="g-mask"' + (teacher ? "" : ' aria-label="' + m.replace(/_/g, "blank ").replace(/ {2}/g, " gap ") + '"') + '><span class="g-mw" style="--w:' + w.toFixed(1) + '">' + m.split("").map(function (c, i) {
      if (c === " ") return '<span class="sp"></span>';
      if (c === "_" && teacher) return '<span class="g-lt" role="button" tabindex="0" data-i="' + i + '" title="Show this letter" aria-label="Show letter ' + (i + 1) + '">&nbsp;</span>';
      return (fresh.at[i] && Date.now() - fresh.at[i] < 4000 ? '<span class="g-new">' : "<span>") + (c === "_" ? "&nbsp;" : c) + "</span>"; }).join("") + "</span></p>";
  }
  // A button that shows something only while it's held down (mouse, finger, or Space / Enter)
  function holdButton(b, on, off) {
    var held = false;
    function start(ev) { if (held) return; held = true; if (ev && ev.pointerId != null && b.setPointerCapture) b.setPointerCapture(ev.pointerId); b.setAttribute("aria-pressed", "true"); on(); }
    function stop() { if (!held) return; held = false; b.setAttribute("aria-pressed", "false"); off(); }
    b.addEventListener("pointerdown", function (ev) { ev.preventDefault(); start(ev); });
    ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(function (e) { b.addEventListener(e, stop); });
    b.addEventListener("keydown", function (ev) { if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) { ev.preventDefault(); start(); } });
    b.addEventListener("keyup", function (ev) { if (ev.key === " " || ev.key === "Enter") stop(); });
    b.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    b.addEventListener("click", function (ev) { ev.preventDefault(); });
  }
  function ordinal(n) { var t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); }
  // Everyone's place and points, as a grid of cards (shown on the board between drawings)
  function standingsHTML(s, H) {
    var place = 0, last = null;
    return '<p class="g-lbl">Scores so far</p><ol class="g-stand">' + (s.top || []).map(function (t, i) {
      if (t.points !== last) { place = i + 1; last = t.points; }
      return '<li' + (place <= 3 ? ' class="g-p' + place + '"' : "") + '><span class="g-pl tabnum">' + ordinal(place) + "</span>" + H.nameHTML(t) +
        '<span class="g-pts tabnum">' + t.points + "</span></li>"; }).join("") + "</ol>";
  }
  // Full screen for pupils (and the teacher's board has its own button)
  function fullBtn(H) { return '<button type="button" class="gbtn g-ghost g-small g-fsb" id="dfs" aria-label="Full screen">' + H.ICO.full + "</button>"; }
  function bindFull(H) {
    var b = H.root.querySelector("#dfs"); if (!b) return;
    b.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (H.root.requestFullscreen) H.root.requestFullscreen().catch(function () {});
    };
  }
  // The big "you're drawing" / "you're guessing" card at the start of each round
  function splashHTML(s, H, ms) {
    var who = s.drawer || {};
    // Round 3 (Zack 2026-12-12): colour coded, drawer warm gold with the pencil, guesser calm blue with a big question mark
    return '<div class="g-splash g-splashfade ' + (s.amDrawer ? "g-splash-draw" : "g-splash-guess") + '" id="dsplash" role="status" style="--sms:' + (ms || SPLASH_MS) + 'ms"><div class="g-splash-in">' + (s.amDrawer
      ? '<div class="g-splash-face fx-drawer">' + H.face(s.me || {}) + PENCIL + '</div><p class="g-big">Your turn to draw!</p><p class="g-splash-sub">Cover your screen with your hand, then hold the glowing button to see your word.</p>'
      : '<div class="g-splash-face fx-guesser">' + H.face(who) + BUBBLE + '</div><p class="g-big">You\'re guessing</p><p class="g-splash-sub"><b>' + H.esc(who.nick || "Someone") + "</b> is drawing. Type what you think it is.</p>") +
      "</div></div>";
  }
  // Round 4 (Zack 2026-12-12): the guesser gets a speech bubble with a "?" in the same spot and size as the drawer's pencil
  var BUBBLE = '<svg class="fx-pencil fx-qmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-9l-4.5 4v-4H4A1.5 1.5 0 0 1 2.5 16V6A1.5 1.5 0 0 1 4 4.5z" fill="#fff" stroke="#1d4ed8" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 9.3a2 2 0 1 1 2.8 1.8c-.5.2-.8.6-.8 1.1v.4" fill="none" stroke="#1d4ed8" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="14.6" r="1" fill="#1d4ed8"/></svg>';
  var PENCIL = '<svg class="fx-pencil" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L16.5 4.1a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z" fill="#ffd166" stroke="#3a2a00" stroke-width="1.4" stroke-linejoin="round"/><path d="M4 20l1.2-4.6 3.4 3.4z" fill="#3a2a00"/><path d="M15 5.6l3.4 3.4" stroke="#3a2a00" stroke-width="1.4"/></svg>';
  // The card shows for 3 seconds from when this screen first sees the new round. It used to show only in a 2 second
  // window worked out from the server's clock, so on slow school wifi pupils often never saw it (Zack 2026-12-10).
  // Shown up to 8 s into the drawing; a late drawer gets it for 2 s so they don't lose drawing time. Tap to close.
  var SPLASH_MS = 3000;
  function splashHold(s, H) {
    return s.phase === "draw" && (now(s) < s.roundStart - 5000 || !!H.root.querySelector(":scope > .g-intro:not(.g-iskipped):not(.g-iout)"));
  }
  function splashShow(s, H) {
    // Not during the How to play slides before round 1: it waits for the 5 second "get ready"
    if (splashHold(s, H)) { cur.splashWait = true; return; }
    cur.splashWait = false;
    if (s.phase !== "draw" || s.myGot !== undefined || now(s) > s.roundStart + 8000) return;
    var ms = s.amDrawer && now(s) > s.roundStart ? 2000 : SPLASH_MS;
    cur.splashUntil = Date.now() + ms;
    H.root.insertAdjacentHTML("beforeend", splashHTML(s, H, ms));
    var sp = H.root.querySelector("#dsplash"); if (sp) sp.onclick = function () { splashEnd(H); };
    // Round 4 (Zack 2026-12-12): the drawer sees a glowing ring where the real "hold" button is on their screen
    var sw = s.amDrawer && H.root.querySelector("#showword");
    if (sp && sw && sw.offsetWidth) {
      var a = sp.getBoundingClientRect(), b = sw.getBoundingClientRect();
      sp.insertAdjacentHTML("beforeend", '<div class="g-splash-ring" aria-hidden="true" style="left:' + (b.left - a.left - 8) + "px;top:" + (b.top - a.top - 8) + "px;width:" + (b.width + 16) + "px;height:" + (b.height + 16) + 'px"><span>Hold this button</span>' + sw.outerHTML.replace(/ id="showword"/, "") + "</div>");
    }
  }
  function splashEnd(H) {
    var sp = H.root.querySelector("#dsplash"); if (!sp) return;
    sp.remove();
    var sw = H.root.querySelector("#showword");
    if (sw) { sw.classList.add("g-btnglow"); setTimeout(function () { sw.classList.remove("g-btnglow"); }, 4000); }
  }
  function splashTick(s, H) {
    if (cur.splashWait && s && !splashHold(s, H)) splashShow(s, H);
    var sp = H.root.querySelector("#dsplash"); if (!sp || !s) return;
    if (s.phase !== "draw") sp.remove(); else if (Date.now() > (cur.splashUntil || 0)) splashEnd(H);
  }
  function gotList(H, s) {
    return (s.gotIt || []).map(function (p) { return '<li>' + H.nameHTML(p) + "</li>"; }).join("");
  }
  // Takes the new pieces from a state and draws them
  function feed(s, animate) {
    (s.pieces || []).forEach(function (p) {
      if (p.seq !== cur.since) return;   // only in order
      cur.board.add(p.d, animate); cur.since++;
    });
  }
  function resetRound(H, s, key) {
    cur.key = key; cur.since = 0; cur.board = null; cur.sentUpTo = 0;
    H.poll.extra = function () { return { since: cur.since }; };
  }
  // ---- the start timer: a big 5, 4, 3, 2, 1 over the board if the drawer hasn't started (the server skips them at 0)
  var COUNT_MS = 5000;
  function countHTML() { return '<div class="g-count" id="dcount" hidden><b class="tabnum"></b><span></span></div>'; }
  function countTick(s, H) {
    var el = H.root.querySelector("#dcount"); if (!el || !s) return;
    var mine = s.amDrawer && pen.startedKey === cur.key, left = s.startBy ? s.startBy - now(s) : 0;
    var show = s.phase === "draw" && !!s.startBy && !mine && left > 0 && left <= COUNT_MS;
    el.hidden = !show; if (!show) return;
    var n = String(Math.min(5, Math.max(1, Math.ceil(left / 1000))));
    var msg = s.amDrawer ? "Start drawing now, or your turn is skipped!" : (s.drawer && s.drawer.nick || "The drawer") + " hasn't started drawing yet";
    var b = el.querySelector("b"); if (b.textContent !== n) { b.textContent = n; b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; }
    var sp = el.querySelector("span"); if (sp.textContent !== msg) sp.textContent = msg;
  }
  // ---- the drawer sound: a loud retro 8-bit power-up, repeated for about 3 seconds, made by the browser (no sound files), played on the drawer's own computer
  // Browsers only allow sound after someone has clicked or pressed a key on the page, so the sound is unlocked then
  var actx = null;
  function unlockAudio() {
    try {
      if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
      if (actx && actx.state === "suspended") actx.resume();
    } catch (e) {}
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (e) { document.addEventListener(e, unlockAudio, true); });
  function drawerSound() {
    unlockAudio(); if (!actx) return;
    var t0 = actx.currentTime + 0.05, out = actx.createDynamicsCompressor(), vol = actx.createGain();
    vol.gain.value = 1; out.connect(vol); vol.connect(actx.destination);
    // A quick rising run of notes (C E G, up two octaves), like picking up a power-up in an old game
    var NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093], STEP = 0.055;
    for (var k = 0; k < 5; k++) {   // five power-ups, 0.6 seconds apart: about 3 seconds
      NOTES.forEach(function (f, i) {
        var t = t0 + k * 0.6 + i * STEP, o = actx.createOscillator(), g = actx.createGain();
        o.type = "square";
        o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.06, t + STEP);
        var last = i === NOTES.length - 1, len = last ? 0.16 : STEP;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.005);
        g.gain.setValueAtTime(0.35, t + len - 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.01);
      });
    }
  }
  function tickClock(fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  function wordLink(H, t) { return t ? H.subLink(t) : ""; }

  // =====================================================================================
  // PUPIL
  // =====================================================================================
  var pen = { c: BLACK, last: BLACK, w: 1, down: false, cur: null, pending: [], seq: 0, sending: false };

  function student(s, H) {
    cur.offset = s.offset || 0;
    if (s.phase === "done") { clearInterval(clock); return studentDone(s, H); }
    var key = s.qi + "|" + (s.amDrawer ? "d" : "g");
    if (key !== cur.key) {
      resetRound(H, s, key);
      if (s.amDrawer) drawerScreen(s, H); else guesserScreen(s, H);
      splashShow(s, H);
      bindFull(H);
      cur.board = Board(H.root.querySelector("#board"));
      feed(s, false);
      if (s.amDrawer) { pen.seq = cur.since; pen.pending = []; pen.cur = null; }
      if (s.amDrawer && s.phase === "draw" && s.settings && s.settings.boing && now(s) < s.roundStart + 3000) drawerSound();
    } else if (!s.amDrawer) feed(s, true);
    else cur.since = pen.seq;   // the drawer already has their own drawing
    cur.last = s;
    if (s.amDrawer) drawerUpdate(s, H); else guesserUpdate(s, H);
  }

  function topBar(s, H) {
    var me = s.me || {};
    return '<div class="spread"><span class="pill">Round ' + s.round + " of " + s.rounds + "</span>" +
      '<span class="pill tabnum" id="dtime"></span>' +
      '<span class="g-row"><span class="pill tabnum">' + H.face(me) + (me.points || 0) + " points</span>" + fullBtn(H) + "</span></div>";
  }
  function timeText(s) {
    if (s.phase === "reveal") return "Time's up";
    var r = readyIn(s); if (r) return "Starts in " + r;
    var t = secsLeft(s); return t == null ? "" : t + "s left";
  }

  // ---- the drawer ---------------------------------------------------------------------
  function drawerScreen(s, H) {
    H.draw(topBar(s, H) +
      '<div class="g-drawtop" id="dword"></div>' +
      '<div class="g-drawgrid"><div class="g-boardwrap">' + canvasHTML("board", "Your drawing") + countHTML() + "</div>" +
      '<div class="g-tools" role="toolbar" aria-label="Drawing tools">' +
      '<div class="g-penrow"><span class="g-now" id="pnow" aria-hidden="true"></span><span class="sr-only" id="pname" aria-live="polite"></span>' +
      '<span class="g-rubwrap"><button type="button" class="g-tool" id="tpen" aria-pressed="' + (pen.c !== RUB) + '">' + PEN + "Pen</button>" +
      '<button type="button" class="g-tool" data-c="' + RUB + '" aria-pressed="' + (pen.c === RUB) + '">' + RUBBER + "Rubber</button></span></div>" +
      '<div class="g-pal" role="group" aria-label="Colours">' + COLOURS.slice(0, RUB).map(function (c, i) {
        return '<button type="button" data-c="' + i + '" aria-label="' + c[1] + '" aria-pressed="' + (pen.c === i) + '" style="--sw:' + c[0] + '"></button>'; }).join("") + "</div>" +
      '<div class="g-sizes">' + SIZES.map(function (w, i) {
        return '<button type="button" class="g-sz" data-w="' + i + '" aria-label="Size ' + (i + 1) + '" aria-pressed="' + (pen.w === i) + '"><i style="width:' + Math.min(32, w + 4) + "px;height:" + Math.min(32, w + 4) + 'px"></i></button>'; }).join("") + "</div>" +
      '<button type="button" class="gbtn g-ghost g-small" id="wipe">' + BIN + "Clear</button>" +
      '<div class="gcard g-sc"><ul class="g-got" id="dgot" aria-label="Who has got it"></ul></div>' + FEEDBOX + "</div></div>");
    var cv = H.root.querySelector("#board");
    H.root.querySelectorAll("[data-c]").forEach(function (b) { b.onclick = function () {
      pick(+b.getAttribute("data-c")); }; });
    // Pen and Rubber are tools: the one in use is highlighted. Pen goes back to the last colour used.
    function pick(c) {
      pen.c = c; if (c !== RUB) pen.last = c;
      H.root.querySelectorAll("[data-c]").forEach(function (x) { x.setAttribute("aria-pressed", +x.getAttribute("data-c") === c); });
      var tp = H.root.querySelector("#tpen"); if (tp) tp.setAttribute("aria-pressed", c !== RUB);
      setCursor();
    }
    H.root.querySelector("#tpen").onclick = function () { pick(pen.last); };
    H.root.querySelectorAll("[data-w]").forEach(function (b) { b.onclick = function () {
      pen.w = +b.getAttribute("data-w"); H.root.querySelectorAll("[data-w]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); setCursor(); }; });
    // A big round cursor the size and colour of the pen, with a black and white ring so it shows on any colour
    function setCursor() {
      var now = H.root.querySelector("#pnow"); if (now) now.style.background = pen.c === RUB ? "#fff repeating-linear-gradient(45deg,#fff 0 5px,#e7e7e7 5px 10px)" : COLOURS[pen.c][0];
      var nm = H.root.querySelector("#pname"); if (nm) nm.textContent = pen.c === RUB ? "Rubber" : "Pen: " + COLOURS[pen.c][1].replace(/, shade (\d) of 8/, " (shade $1)");
      var r = cv.getBoundingClientRect(), scale = r.width ? r.width / W : 1;
      var d = Math.max(12, Math.min(60, Math.round(SIZES[pen.w] * scale))), sz = d + 10, c = sz / 2;
      var fill = pen.c === RUB ? "#ffffff" : COLOURS[pen.c][0];
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + sz + '" height="' + sz + '">' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + (d / 2 + 2) + '" fill="none" stroke="#fff" stroke-width="4"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + (d / 2 + 2) + '" fill="none" stroke="#000" stroke-width="2"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + (d / 2) + '" fill="' + fill + '" fill-opacity="' + (pen.c === RUB ? ".7" : ".55") + '"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="1.5" fill="#000"/></svg>';
      cv.style.cursor = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") ' + Math.round(c) + " " + Math.round(c) + ", crosshair";
    }
    setCursor();
    cv.addEventListener("pointerenter", setCursor);
    H.root.querySelector("#wipe").onclick = function () { cur.board.wipe(); endLine(); pen.pending.push("C"); };
    // Getting a different word (once a round) is in the word box at the top: see drawerUpdate
    pen.endLine = endLine;
    function pos(ev) { var r = cv.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) * W / r.width), Math.round((ev.clientY - r.top) * HGT / r.height)]; }
    function endLine() { if (pen.cur) { pen.pending.push(pen.cur); pen.cur = null; } pen.down = false; }
    cv.addEventListener("pointerdown", function (ev) {
      if (!cur.last || cur.last.phase !== "draw") return;
      ev.preventDefault(); cv.setPointerCapture(ev.pointerId);
      var p = pos(ev); pen.down = true; pen.startedKey = cur.key; pen.cur = [pen.c, pen.w, p[0], p[1]]; cur.board.stroke(pen.cur);
    });
    cv.addEventListener("pointermove", function (ev) {
      if (!pen.down || !pen.cur) return;
      var p = pos(ev), n = pen.cur.length, lx = pen.cur[n - 2], ly = pen.cur[n - 1];
      if (Math.abs(p[0] - lx) + Math.abs(p[1] - ly) < 3) return;
      cur.board.stroke([pen.c, pen.w, lx, ly, p[0], p[1]]); pen.cur.push(p[0], p[1]);
      if (pen.cur.length > 600) { var last = [pen.cur[0], pen.cur[1], p[0], p[1]]; pen.pending.push(pen.cur); pen.cur = last; }
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (e) { cv.addEventListener(e, endLine); });
    // Send what's been drawn about 4 times a second, one piece at a time and in order
    clearInterval(pen.flush);
    pen.flush = setInterval(function () {
      if (pen.sending || !H.poll.code) return;
      if (pen.cur && pen.cur.length > 4) { var n = pen.cur.length; pen.pending.push(pen.cur); pen.cur = [pen.cur[0], pen.cur[1], pen.cur[n - 2], pen.cur[n - 1]]; }
      if (!pen.pending.length) return;
      var batch = [], d;
      if (pen.pending[0] === "C") { pen.pending.shift(); d = "C"; }
      else { while (pen.pending.length && pen.pending[0] !== "C" && JSON.stringify(batch).length < 6000) batch.push(pen.pending.shift()); d = JSON.stringify(batch); }
      var seq = pen.seq, r = cur.last ? cur.last.qi : -1;
      pen.sending = true;
      (function send(tries) {
        H.call("/game/stroke", { code: H.poll.code, r: r, seq: seq, d: d }).then(function (res) {
          if (res._status === 200) { pen.seq = seq + 1; pen.sending = false; }
          else if (res._status >= 500 && tries < 3) setTimeout(function () { send(tries + 1); }, 500);
          else { pen.sending = false; pen.pending = []; }   // the round is over
        }).catch(function () { if (tries < 4) setTimeout(function () { send(tries + 1); }, 800); else pen.sending = false; });
      })(0);
    }, 250);
    tickClock(function () { var t = H.root.querySelector("#dtime"); if (t && cur.last) t.textContent = timeText(cur.last); splashTick(cur.last, H); countTick(cur.last, H); });
  }
  // The drawer's word is hidden, so people sitting nearby can't read it. It only shows while the button is held down.
  var HAND = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8.5c0 3.6-2.4 6-6 6-2.6 0-4-1-5.400-3.200L4 14.500a1.500 1.500 0 0 1 2.500-1.600L8 14.500"/></svg>';
  var HIDDEN = '<p class="g-bigword g-hidden" aria-label="Hidden">\u2022 \u2022 \u2022 \u2022 \u2022</p>';
  function drawerUpdate(s, H) {
    var w = H.root.querySelector("#dword"), html;
    if (s.phase === "draw") {
      html = '<p class="g-lbl">Your word to draw<button type="button" class="g-info" data-tip="Holding the button also shows what the word means and an idea for drawing it. It\'s hidden so people nearby can\'t see it. No letters or numbers: draw it! The more people who guess it, the more points you get." aria-label="How it works">i</button></p><div id="wbox" class="g-wbox">' + HIDDEN + "</div>" +
        '<div class="g-row"><button type="button" class="gbtn g-small g-hold" id="showword" aria-pressed="false">' + HAND + "Cover your screen, then hold to see your word</button>" +
        (s.canPass ? '<button type="button" class="gbtn g-small g-pass" id="pass">' + SWAP + "Don't know it? Get a different word</button>" : "") + "</div>" +
        (s.hint ? '<p class="g-hintbox"><b>Your teacher showed everyone this hint:</b> ' + H.esc(s.hint) + "</p>" : "");
    } else {
      clearInterval(pen.flush);
      html = revealHTML(s, H);
    }
    if (w.getAttribute("data-h") !== html) {
      w.innerHTML = html; w.setAttribute("data-h", html);
      var sw = w.querySelector("#showword"), box = w.querySelector("#wbox");
      if (sw) holdButton(sw, function () {
        var l = cur.last || s;
        box.innerHTML = '<p class="g-secret">' + H.esc(l.word || "") + '</p><div class="g-secretmore">' +
          (l.why ? '<p><b>What it means:</b> ' + H.esc(l.why) + "</p>" : "") +
          '<p><b>Drawing idea:</b> ' + H.esc(l.tip || "") + "</p></div>";
      }, function () { box.innerHTML = HIDDEN; });
    }
    var pass = w.querySelector("#pass");
    if (pass && !pass.onclick) pass.onclick = function () {
      pass.disabled = true;
      H.call("/game/pass", { code: H.poll.code }).then(function (r) {
        if (r._status === 200) { cur.board.wipe(); if (pen.endLine) pen.endLine(); pen.pending.push("C"); H.refresh(); }
        else pass.disabled = false;
      });
    };
    var tools = H.root.querySelector(".g-tools"); if (tools) tools.classList.toggle("g-off", s.phase !== "draw");
    setGot(H, s);
  }
  // The guess feed (teacher switch): the last few wrong guesses, newest at the top. The server only sends safe ones.
  var FEEDBOX = '<div class="gcard g-sc g-feedcard" id="dfeed" hidden></div>';
  function setFeed(H, s) {
    var el = H.root.querySelector("#dfeed"); if (!el) return;
    var on = !!(s.settings && s.settings.feed) && (s.phase === "draw" || s.phase === "reveal");
    if (el.hidden === on) el.hidden = !on;
    if (!on) return;
    var list = (s.feed || []).slice().reverse();
    var html = '<p class="g-lbl">Guesses so far</p><ul class="g-feed">' + (list.length ? list.map(function (f) {
      return '<li><span class="g-fface">' + H.face(f) + '</span><b>' + H.esc(f.nick) + "</b><span>" + H.esc(f.g) + "</span></li>"; }).join("") : '<li class="gm g-small">No guesses yet.</li>') + "</ul>";
    if (el.getAttribute("data-h") !== html) {
      var first = el.querySelector(".g-feed li b"), was = first ? first.parentNode.textContent : "";
      el.innerHTML = html; el.setAttribute("data-h", html);
      var top = el.querySelector(".g-feed li"); if (top && list.length && top.textContent !== was) top.classList.add("g-feednew");
    }
  }
  function setGot(H, s) {
    setFeed(H, s);
    var g = H.root.querySelector("#dgot"); if (!g) return;
    var html = (s.gotIt || []).length ? gotList(H, s) : '<li class="gm g-small">Nobody yet.</li>';
    html = '<li class="g-lbl" aria-hidden="true">Got it: ' + (s.gotIt || []).length + " of " + (s.guessers || 0) + "</li>" + html;
    if (g.getAttribute("data-h") !== html) {
      g.innerHTML = html; g.setAttribute("data-h", html);
      // Names that have just got it fly up into the list with a sparkle
      var round = s.qi + "", seen = cur.gotSeen && cur.gotSeen.r === round ? cur.gotSeen : (cur.gotSeen = { r: round, n: {}, first: true });
      [].forEach.call(g.querySelectorAll("li"), function (li) {
        var nm = li.querySelector(".g-who"); if (!nm) return;
        var k = nm.textContent;
        if (!seen.n[k] && !seen.first && window.MBZFX) { li.classList.add("fx-gotin"); MBZFX.sparkle(li, 8); }
        seen.n[k] = 1;
      });
      seen.first = false;
    }
  }
  function revealHTML(s, H) {
    var me = s.me;
    var idle = s.idle ? '<p class="g-big">' + (s.amDrawer ? "You didn't start in time, so your turn was skipped." : H.esc((s.drawer && s.drawer.nick) || "The drawer") + " didn't start in time. Next drawer!") + "</p>" : "";
    return idle + '<p class="g-lbl">' + (s.skipped || s.idle ? "Skipped. The word was" : "The word was") + '</p><p class="g-bigword fx-tiles" aria-label="' + H.esc(s.word) + '">' + String(s.word || "").split("").map(function (ch, i) {
      return ch === " " ? '<span class="fx-sp"> </span>' : '<span class="fx-tile" aria-hidden="true" style="animation-delay:' + (0.15 + i * 0.09).toFixed(2) + 's">' + H.esc(ch) + "</span>"; }).join("") + "</p>" +
      '<p>' + H.esc(s.why || "") + '</p><p class="gm g-small">' + wordLink(H, s.t) + "</p>" +
      (me && me.place && !s.isHost ? '<p class="g-place">You\'re <b>' + ordinal(me.place) + "</b> of " + me.of + " with <b>" + me.points + "</b> points</p>" : "");
  }

  // ---- everyone else --------------------------------------------------------------------
  var fb = { msg: "", cls: "", last: 0 };
  var WARN = '<svg class="g-warnic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.4v.1"/></svg>';
  function guesserScreen(s, H) {
    fb.msg = ""; fb.cls = "";
    H.draw(topBar(s, H) +
      '<div class="g-drawgrid"><div class="g-boardwrap">' + canvasHTML("board", "The drawing") + '<div class="g-ready" id="dready" hidden></div>' + countHTML() + '</div>' +
      '<div class="g-tools g-side g-gside"><div class="gcard g-sc g-headcard" id="dhead"></div><div class="gcard g-sc" id="dguess"></div><div class="gcard g-sc"><ul class="g-got" id="dgot" aria-label="Who has got it"></ul></div>' + FEEDBOX + "</div></div>");
    tickClock(function () {
      var s2 = cur.last; if (!s2) return;
      var t = H.root.querySelector("#dtime"); if (t) t.textContent = timeText(s2);
      var rd = H.root.querySelector("#dready"), n = readyIn(s2);
      if (rd) { rd.hidden = !n; rd.textContent = n ? "Get ready... " + n : ""; }
      splashTick(s2, H); countTick(s2, H);
    });
  }
  function guesserUpdate(s, H) {
    var head = H.root.querySelector("#dhead"), html;
    if (s.phase === "draw") {
      // Once you've got it the word stays hidden, so people sitting nearby can't copy it from your screen
      html = '<p class="g-who-draws">' + H.face(s.drawer || {}) + "<span><b>" + H.esc((s.drawer || {}).nick || "Someone") + "</b> is drawing</span></p>" + (s.myGot !== undefined
        ? '<p class="g-bigword g-gotit">You got it! Keep it secret.</p>' : maskHTML(s.mask) + hintHTML(s, H));
    } else html = revealHTML(s, H);
    if (head.getAttribute("data-h") !== html) { head.innerHTML = html; head.setAttribute("data-h", html); }
    // The guess box is only rebuilt when it needs to be, so typing isn't lost
    var g = H.root.querySelector("#dguess"), state = s.phase + "|" + (s.myGot !== undefined);
    if (g.getAttribute("data-s") !== state) {
      g.setAttribute("data-s", state);
      if (s.phase !== "draw") g.innerHTML = '<p class="gm">' + (s.myGot !== undefined ? "You got it!" : "Next drawing in a few seconds.") + "</p>";
      else if (s.myGot !== undefined) g.innerHTML = '<div class="g-fb g-ok" role="status"><b>You got it!</b>The word is hidden so nobody can copy it. Wait for the others.</div>';
      else {
        g.innerHTML = '<form id="gform" class="g-guess"><label for="gin" class="g-lbl">Your guess</label>' +
          '<div class="g-row"><input id="gin" autocomplete="off" maxlength="40" spellcheck="false"><button class="gbtn" type="submit">Guess</button></div>' +
          '<p id="gfb" class="g-gfb" role="status"></p><p class="gm g-small">Spelling doesn\'t need to be perfect.</p></form>';
        var inp = g.querySelector("#gin");
        g.querySelector("#gform").onsubmit = function (ev) {
          ev.preventDefault();
          var text = inp.value.trim(); if (!text || Date.now() - fb.last < 400) return;
          fb.last = Date.now();
          H.call("/game/guess", { code: H.poll.code, text: text }).then(function (r) {
            var out = g.querySelector("#gfb"); if (!out) return;
            if (r.rude === "out") { H.put("mbz-game", null); H.stopPolling(); H.draw('<div class="gcard g-rudeout" role="alert">' + WARN + '<p class="g-big">You have been removed from the game</p><p>You typed a word that isn\'t allowed, twice. Your teacher can see this.</p></div>'); return; }
            if (r.rude === "warn") { out.innerHTML = WARN + "<span><b>That word isn't allowed.</b> This is your one warning. Do it again and you'll be removed from the game.</span>"; out.className = "g-gfb g-rude"; inp.value = ""; return; }
            if (r.right) { out.textContent = "You got it! +" + (r.points || 0); out.className = "g-gfb g-ok"; inp.value = ""; H.refresh(); }
            else if (r.close) { out.textContent = "So close! “" + text + "” is nearly it."; out.className = "g-gfb g-warn"; inp.select(); }
            else if (r._status === 200) { out.textContent = "“" + text + "” isn't it. Keep guessing."; out.className = "g-gfb"; inp.value = ""; }
          });
        };
        if (!("ontouchstart" in window)) inp.focus();
      }
    }
    setGot(H, s);
  }

  function studentDone(s, H) {
    cur.key = "";
    clearInterval(pen.flush);
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.got || 0, total: s.rounds || 0, win: false, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + t.points + " points</span></li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() +
      '<h2 class="g-big">Game over. Nice drawing!</h2></div>' +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + (me.points || 0) + '</div><div class="gm">points</div></div>' +
      '<div><div class="g-big tabnum">' + (me.got || 0) + '</div><div class="gm">words guessed</div></div></div>' +
      (top ? '<div class="gcard"><p class="g-lbl">Top scores</p><ol class="g-top">' + top + "</ol></div>" : "") +
      wordsHTML(s, H) + '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }
  function wordsHTML(s, H) {
    var seen = {};
    var li = (s.words || []).filter(function (w) { if (seen[w.w]) return false; seen[w.w] = 1; return true; }).map(function (w) {
      return '<li class="gcard"><b>' + H.esc(w.w) + "</b><br>" + H.esc(w.why) + '<br><span class="gm g-small">' + wordLink(H, w.t) + "</span></li>"; }).join("");
    return li ? '<div><p class="g-lbl">The words in this game</p><ul class="review">' + li + "</ul></div>" : "";
  }

  // =====================================================================================
  // TEACHER
  // =====================================================================================
  function host(s, H) {
    cur.offset = s.offset || 0;
    if (s.phase === "done") { clearInterval(clock); return hostDone(s, H); }
    var key = "h" + s.qi;
    if (key !== cur.key) {
      resetRound(H, s, key);
      H.draw(H.hostTop(s) +
        '<div class="g-drawgrid g-hostdraw"><div class="g-boardwrap">' + canvasHTML("board", "The drawing") + '<div class="g-ready" id="dready" hidden></div>' + countHTML() + '<div class="g-standwrap" id="dstand" hidden></div></div>' +
        '<div class="g-tools g-side"><p class="joincode tabnum" id="dtime" aria-label="Time left"></p><div class="gcard g-sc" id="dhead"></div>' +
        '<div class="gcard g-sc"><ul class="g-got" id="dgot" aria-label="Who has got it"></ul><div id="dboard"></div></div>' + FEEDBOX +
        '<div class="gcard g-sc"><div class="g-row" id="dbtns"></div><details class="g-tset"><summary>Teacher settings</summary><div id="dopts"></div></details>' +
        '<details id="dwho"><summary>Drawing order</summary><div id="dwholist"></div></details></div></div></div>');
      bindWho(H.root.querySelector("#dwholist"), H);
      cur.board = Board(H.root.querySelector("#board"));
      feed(s, false);
      tickClock(function () {
        var s2 = cur.last; if (!s2) return;
        var t = H.root.querySelector("#dtime");
        if (t) { var r = readyIn(s2), l = secsLeft(s2); t.textContent = s2.phase === "reveal" ? "" : r ? "Ready... " + r : l == null ? "" : H.mmss(l); }
        var rd = H.root.querySelector("#dready"), n = readyIn(s2);
        if (rd) { rd.hidden = !n; rd.textContent = n ? s2.drawer.nick + " is about to draw... " + n : ""; }
        // Everyone's scores cover the board a few seconds after the word is shown
        var st = H.root.querySelector("#dstand");
        if (st) st.hidden = !(s2.phase === "reveal" && now(s2) - s2.revealAt > 3500 && !s2.idle);
        countTick(s2, H);
      });
    } else feed(s, true);
    cur.last = s;
    var head = H.root.querySelector("#dhead"), html;
    if (s.phase === "draw") html = '<p class="g-who-draws">' + H.face(s.drawer || {}) + "<span><b>" + H.esc((s.drawer || {}).nick || "Someone") + "</b> is drawing</span></p>" +
      '<div id="hmask">' + maskHTML(s.mask, true) + "</div>" +
      '<p class="gm g-small">Click a blank to show that letter to everyone.</p>' + hintHTML(s, H) +
      (s.hasHint && !s.hint ? '<button type="button" class="gbtn g-small" id="dhint">' + BULB + "Show a hint to everyone</button> " : "") +
      '<button type="button" class="gbtn g-ghost g-small g-hold" id="peek" aria-pressed="false">' + EYE + "Hold to peek at the word</button>";
    else html = revealHTML(s, H);
    if (head.getAttribute("data-h") !== html) {
      head.innerHTML = html; head.setAttribute("data-h", html);
      var pk = head.querySelector("#peek"), hm = head.querySelector("#hmask"), hb = head.querySelector("#dhint");
      if (hb) hb.onclick = function () { hb.disabled = true; H.act("/game/hint").then(function () { H.refresh(); }); };
      if (pk) holdButton(pk, function () { hm.innerHTML = '<p class="g-bigword">' + H.esc((cur.last || s).word || "") + "</p>"; },
                             function () { hm.innerHTML = maskHTML((cur.last || s).mask, true); });
      if (hm) {
        var letter = function (ev) {
          var b = ev.target.closest("[data-i]"); if (!b) return;
          if (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ") return;
          ev.preventDefault();
          b.classList.add("g-wait"); H.act("/game/letter", { i: +b.getAttribute("data-i") }).then(function () { H.refresh(); });
        };
        hm.addEventListener("click", letter); hm.addEventListener("keydown", letter);
      }
    }
    var sd = H.root.querySelector("#dstand"), sdh = s.phase === "reveal" ? standingsHTML(s, H) : "";
    if (sd && sd.getAttribute("data-h") !== sdh) { sd.innerHTML = sdh; sd.setAttribute("data-h", sdh); }
    setGot(H, s);
    var wl = H.root.querySelector("#dwholist"), wh = whoHTML(s, H, true);
    if (wl && wl.getAttribute("data-h") !== wh) { wl.innerHTML = wh; wl.setAttribute("data-h", wh); }
    var lb = H.root.querySelector("#dboard"), lbh = "";
    if (s.phase === "reveal" && s.settings.board) lbh = '<p class="g-lbl">Top scores</p><ol class="g-top">' + (s.top || []).slice(0, 5).map(function (t) {
      return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + t.points + "</span></li>"; }).join("") + "</ol>";
    if (lb.getAttribute("data-h") !== lbh) { lb.innerHTML = lbh; lb.setAttribute("data-h", lbh); }
    var btns = H.root.querySelector("#dbtns"), bh = s.phase === "draw"
      ? '<button type="button" class="gbtn g-ghost g-small" id="skip">Skip this drawing</button>'
      : '<button type="button" class="gbtn" id="nx">' + (s.round >= s.rounds ? "See the results" : "Next drawing") + "</button>";
    bh += '<button type="button" class="gbtn g-ghost g-small" id="end">End game</button>';
    if ((s.rudeOut || []).length) bh += '<p class="g-rudelist">' + WARN + "<span><b>Removed for rude words:</b> " + s.rudeOut.map(H.esc).join(", ") + "</span></p>";
    // The drawer sound and the start timer can be switched during the game too
    var op = H.root.querySelector("#dopts"), st0 = s.settings || {};
    var oh = '<div class="opt"><span><b>Drawer sound</b></span><button type="button" class="g-chip" data-opt="boing" aria-pressed="' + !!st0.boing + '">' + (st0.boing ? "On" : "Off") + "</button></div>" +
      '<div class="opt"><span><b>15 second start timer</b></span><button type="button" class="g-chip" data-opt="startTimer" aria-pressed="' + (st0.startTimer !== false) + '">' + (st0.startTimer !== false ? "On" : "Off") + "</button></div>" +
      '<div class="opt"><span><b>Show guesses</b></span><button type="button" class="g-chip" data-opt="feed" aria-pressed="' + !!st0.feed + '">' + (st0.feed ? "On" : "Off") + "</button></div>";
    if (op && op.getAttribute("data-h") !== oh) {
      op.innerHTML = oh; op.setAttribute("data-h", oh);
      op.querySelectorAll("[data-opt]").forEach(function (b) { b.onclick = function () {
        var k = b.getAttribute("data-opt"), on = b.getAttribute("aria-pressed") !== "true", body = {}; body[k] = on;
        b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "On" : "Off";
        H.act("/game/opts", body).then(function () { H.refresh(); });
      }; });
    }
    if (btns.getAttribute("data-h") !== bh) {
      btns.innerHTML = bh; btns.setAttribute("data-h", bh);
      var sk = btns.querySelector("#skip"); if (sk) sk.onclick = function () { H.act("/game/skip"); };
      var nx = btns.querySelector("#nx"); if (nx) nx.onclick = function () { H.act("/game/next"); };
      var end = btns.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
    }
  }
  function hostDone(s, H) {
    cur.key = "";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + t.points + " points · " + t.got + " guessed</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">That\'s the end of Pixel Pictures!</h2>' +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top scores</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      wordsHTML(s, H) +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  // The teacher's drawing order: who draws next, top first, with up and down buttons to change it,
  // and a switch for pupils who won't draw (they go to the bottom, not numbered)
  function whoHTML(s, H, counts) {
    var byId = {}; (s.names || []).forEach(function (n) { byId[n.pid] = n; });
    var order = (s.order || []).filter(function (id) { return byId[id] && !byId[id].nodraw; });
    var rest = (s.names || []).filter(function (n) { return order.indexOf(n.pid) < 0; });
    function row(n, k) {
      var drew = counts && k == null ? '<span class="gm g-small tabnum">' + (n.drew ? "drew " + n.drew : "not drawn") + "</span>" : "";
      var moves = k == null ? "" : '<span class="g-moves"><button type="button" class="g-chip g-mv" data-move="' + k + '" data-by="-1" aria-label="Move ' + H.esc(n.nick) + ' earlier"' + (k === 0 ? " disabled" : "") + ">" + LEFT + "</button>" +
        '<button type="button" class="g-chip g-mv" data-move="' + k + '" data-by="1" aria-label="Move ' + H.esc(n.nick) + ' later"' + (k === order.length - 1 ? " disabled" : "") + ">" + RIGHT + "</button></span>";
      var tip = counts ? ' title="' + H.esc(n.nick) + (n.drew ? ": drawn " + n.drew + (n.drew === 1 ? " time" : " times") : ": not drawn yet") + '"' : "";
      // In the order, a small cross takes someone out; below the order, a button puts them back
      var sw = k == null ? '<button type="button" class="g-chip g-wbtn" data-nodraw="' + H.esc(n.pid) + '" aria-pressed="false">Can draw</button>'
        : '<button type="button" class="g-chip g-wbtn" data-nodraw="' + H.esc(n.pid) + '" aria-pressed="true" aria-label="' + H.esc(n.nick) + ' won\'t draw">Won\'t draw</button>';
      // Round 2 (Zack: "hard to see who's who, the ordering is horrid as a big list"): a card per pupil, big face, a
      // number for their turn, arrows to move earlier or later, or drag the card
      return '<li class="g-wcard" data-id="' + H.esc(n.pid) + '"' + (k == null ? "" : ' draggable="true"') + tip + ">" + (k == null ? "" : '<span class="g-ord tabnum">' + (k + 1) + "</span>") +
        '<span class="g-wface">' + H.face(n) + '</span><b class="g-wname">' + H.esc(n.nick) + "</b>" + drew + '<span class="g-wbar">' + moves + sw + "</span></li>";
    }
    return (order.length ? '<p class="gm g-small">Drawing order: drag a card or use the arrows. Pupils who won\'t draw still guess.</p>' : "") +
      '<ul class="g-who-list g-order" data-order="' + H.esc(order.join(",")) + '">' + order.map(function (id, k) { return row(byId[id], k); }).join("") + "</ul>" +
      (rest.length ? '<p class="g-lbl" style="margin-top:10px">Won\'t draw (just guessing)</p><ul class="g-who-list g-wrest">' + rest.map(function (n) { return row(n, null); }).join("") + "</ul>" : "");
  }
  function bindWho(el, H) {
    if (!el) return;
    var dragId = null;
    el.addEventListener("dragstart", function (ev) { var li = ev.target.closest && ev.target.closest(".g-order > li"); if (!li) return; dragId = li.getAttribute("data-id"); li.classList.add("g-dragging"); try { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", dragId); } catch (e) {} });
    el.addEventListener("dragend", function () { dragId = null; [].forEach.call(el.querySelectorAll(".g-dragging,.g-dropat"), function (x) { x.classList.remove("g-dragging", "g-dropat"); }); });
    el.addEventListener("dragover", function (ev) { if (!dragId) return; var li = ev.target.closest && ev.target.closest(".g-order > li"); if (!li) return; ev.preventDefault(); [].forEach.call(el.querySelectorAll(".g-dropat"), function (x) { x.classList.remove("g-dropat"); }); li.classList.add("g-dropat"); });
    el.addEventListener("drop", function (ev) {
      var li = ev.target.closest && ev.target.closest(".g-order > li"); if (!li || !dragId) return; ev.preventDefault();
      var ul = li.parentNode, order = ul.getAttribute("data-order").split(","), from = order.indexOf(dragId), to = order.indexOf(li.getAttribute("data-id"));
      if (from < 0 || to < 0 || from === to) return;
      order.splice(to, 0, order.splice(from, 1)[0]);
      var moving = ul.querySelector('[data-id="' + dragId + '"]'); ul.insertBefore(moving, from < to ? li.nextSibling : li);
      ul.setAttribute("data-order", order.join(","));
      Array.prototype.forEach.call(ul.children, function (x, i) { x.querySelector(".g-ord").textContent = i + 1; x.querySelectorAll("[data-move]").forEach(function (m) { m.setAttribute("data-move", i); m.disabled = (m.getAttribute("data-by") === "-1" && i === 0) || (m.getAttribute("data-by") === "1" && i === order.length - 1); }); });
      H.act("/game/order", { order: order });
    });
    el.addEventListener("click", function (ev) {
      var mv = ev.target.closest("[data-move]");
      if (mv) {
        var ul = mv.closest(".g-order"), order = ul.getAttribute("data-order").split(","), k = +mv.getAttribute("data-move"), j = k + +mv.getAttribute("data-by");
        if (j < 0 || j >= order.length) return;
        var t = order[k]; order[k] = order[j]; order[j] = t;
        // Swap the rows straight away, then tell the server
        var lis = ul.children, a = lis[Math.min(k, j)], b2 = lis[Math.max(k, j)];
        ul.insertBefore(b2, a); ul.setAttribute("data-order", order.join(","));
        Array.prototype.forEach.call(ul.children, function (li, i) {
          li.querySelector(".g-ord").textContent = i + 1;
          li.querySelectorAll("[data-move]").forEach(function (x) { x.setAttribute("data-move", i); x.disabled = (x.getAttribute("data-by") === "-1" && i === 0) || (x.getAttribute("data-by") === "1" && i === order.length - 1); });
        });
        var f = ul.children[j].querySelector('[data-by="' + mv.getAttribute("data-by") + '"]'); if (f && !f.disabled) f.focus();
        H.act("/game/order", { order: order });
        return;
      }
      var b = ev.target.closest("[data-nodraw]"); if (!b) return;
      var on = b.getAttribute("aria-pressed") === "true";   // can draw now, so switch to won't draw
      var li = b.closest("li"); if (li) li.style.opacity = ".4";
      H.act("/game/nodraw", { pid: b.getAttribute("data-nodraw"), on: on });
    });
  }

  window.MBZ_DRAW = { who: whoHTML, bindWho: bindWho, student: student, host: host, art: art, reset: function () { cur.key = ""; clearInterval(clock); clearInterval(pen.flush); } };
})();
