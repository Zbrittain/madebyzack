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
  var BIN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  var SWAP = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>';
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
  function maskHTML(m) {
    var w = m.split("").reduce(function (n, c) { return n + (c === " " ? 0.9 : 1.35); }, 0);
    return '<p class="g-mask" aria-label="' + m.replace(/_/g, "blank ").replace(/ {2}/g, " gap ") + '"><span class="g-mw" style="--w:' + w.toFixed(1) + '">' + m.split("").map(function (c) {
      return c === " " ? '<span class="sp"></span>' : "<span>" + (c === "_" ? "&nbsp;" : c) + "</span>"; }).join("") + "</span></p>";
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
  function tickClock(fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  function wordLink(H, t) { return t ? H.subLink(t) : ""; }

  // =====================================================================================
  // PUPIL
  // =====================================================================================
  var pen = { c: BLACK, w: 1, down: false, cur: null, pending: [], seq: 0, sending: false };

  function student(s, H) {
    cur.offset = s.offset || 0;
    if (s.phase === "done") { clearInterval(clock); return studentDone(s, H); }
    var key = s.qi + "|" + (s.amDrawer ? "d" : "g");
    if (key !== cur.key) {
      resetRound(H, s, key);
      if (s.amDrawer) drawerScreen(s, H); else guesserScreen(s, H);
      cur.board = Board(H.root.querySelector("#board"));
      feed(s, false);
      if (s.amDrawer) { pen.seq = cur.since; pen.pending = []; pen.cur = null; }
    } else if (!s.amDrawer) feed(s, true);
    else cur.since = pen.seq;   // the drawer already has their own drawing
    cur.last = s;
    if (s.amDrawer) drawerUpdate(s, H); else guesserUpdate(s, H);
  }

  function topBar(s, H) {
    var me = s.me || {};
    return '<div class="spread"><span class="pill">Round ' + s.round + " of " + s.rounds + "</span>" +
      '<span class="pill tabnum" id="dtime"></span>' +
      '<span class="pill tabnum">' + H.face(me) + (me.points || 0) + " points</span></div>";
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
      '<div class="g-drawgrid"><div class="g-boardwrap">' + canvasHTML("board", "Your drawing") + "</div>" +
      '<div class="g-tools" role="toolbar" aria-label="Drawing tools">' +
      '<div class="g-penrow"><span class="g-now" id="pnow" aria-hidden="true"></span>' +
      '<button type="button" class="g-sw g-rub" data-c="' + RUB + '" aria-label="Rubber" aria-pressed="' + (pen.c === RUB) + '"></button><span class="gm g-small">Rubber</span></div>' +
      '<div class="g-pal" role="group" aria-label="Colours">' + COLOURS.slice(0, RUB).map(function (c, i) {
        return '<button type="button" data-c="' + i + '" aria-label="' + c[1] + '" aria-pressed="' + (pen.c === i) + '" style="--sw:' + c[0] + '"></button>'; }).join("") + "</div>" +
      '<div class="g-sizes">' + SIZES.map(function (w, i) {
        return '<button type="button" class="g-sz" data-w="' + i + '" aria-label="Size ' + (i + 1) + '" aria-pressed="' + (pen.w === i) + '"><i style="width:' + Math.min(32, w + 4) + "px;height:" + Math.min(32, w + 4) + 'px"></i></button>'; }).join("") + "</div>" +
      '<button type="button" class="gbtn g-ghost g-small" id="wipe">' + BIN + "Clear</button>" +
      '<button type="button" class="gbtn g-ghost g-small" id="pass">' + SWAP + "Different word</button>" +
      '<ul class="g-got" id="dgot" aria-label="Who has got it"></ul></div></div>');
    var cv = H.root.querySelector("#board");
    H.root.querySelectorAll("[data-c]").forEach(function (b) { b.onclick = function () {
      pen.c = +b.getAttribute("data-c"); H.root.querySelectorAll("[data-c]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); setCursor(); }; });
    H.root.querySelectorAll("[data-w]").forEach(function (b) { b.onclick = function () {
      pen.w = +b.getAttribute("data-w"); H.root.querySelectorAll("[data-w]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); setCursor(); }; });
    // A big round cursor the size and colour of the pen, with a black and white ring so it shows on any colour
    function setCursor() {
      var now = H.root.querySelector("#pnow"); if (now) now.style.background = COLOURS[pen.c][0];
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
    H.root.querySelector("#pass").onclick = function () {
      var b = this; b.disabled = true;
      H.call("/game/pass", { code: H.poll.code }).then(function (r) {
        if (r._status === 200) { cur.board.wipe(); endLine(); pen.pending.push("C"); H.refresh(); }
      });
    };
    function pos(ev) { var r = cv.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) * W / r.width), Math.round((ev.clientY - r.top) * HGT / r.height)]; }
    function endLine() { if (pen.cur) { pen.pending.push(pen.cur); pen.cur = null; } pen.down = false; }
    cv.addEventListener("pointerdown", function (ev) {
      if (!cur.last || cur.last.phase !== "draw") return;
      ev.preventDefault(); cv.setPointerCapture(ev.pointerId);
      var p = pos(ev); pen.down = true; pen.cur = [pen.c, pen.w, p[0], p[1]]; cur.board.stroke(pen.cur);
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
    tickClock(function () { var t = H.root.querySelector("#dtime"); if (t && cur.last) t.textContent = timeText(cur.last); });
  }
  // The drawer's word is hidden, so people sitting nearby can't read it. A button shows it for a few seconds.
  var shown = { on: false, t: null };
  function drawerUpdate(s, H) {
    var w = H.root.querySelector("#dword"), html;
    if (s.phase === "draw") {
      html = '<p class="g-lbl">Your word to draw</p>' + (shown.on
        ? '<p class="g-bigword">' + H.esc(s.word) + '</p><p class="gm">Idea: ' + H.esc(s.tip) + "</p>"
        : '<p class="g-bigword g-hidden" aria-label="Hidden">\u2022 \u2022 \u2022 \u2022 \u2022</p>') +
        '<div class="g-row"><button type="button" class="gbtn g-small" id="showword">' + (shown.on ? "Hide my word" : "Show my word") + "</button>" +
        '<span class="gm g-small">It\'s hidden so people nearby can\'t see it. No letters or numbers: draw it! You get points for everyone who guesses it.</span></div>';
    } else {
      clearInterval(pen.flush);
      html = revealHTML(s, H);
    }
    if (w.getAttribute("data-h") !== html) {
      w.innerHTML = html; w.setAttribute("data-h", html);
      var sw = w.querySelector("#showword");
      if (sw) sw.onclick = function () {
        shown.on = !shown.on; clearTimeout(shown.t);
        if (shown.on) shown.t = setTimeout(function () { shown.on = false; if (cur.last) drawerUpdate(cur.last, H); }, 5000);
        drawerUpdate(cur.last || s, H);
        var b = w.querySelector("#showword"); if (b) b.focus();
      };
    }
    var pass = H.root.querySelector("#pass"); if (pass) pass.hidden = !s.canPass || s.phase !== "draw";
    var tools = H.root.querySelector(".g-tools"); if (tools) tools.classList.toggle("g-off", s.phase !== "draw");
    setGot(H, s);
  }
  function setGot(H, s) {
    var g = H.root.querySelector("#dgot"); if (!g) return;
    var html = (s.gotIt || []).length ? gotList(H, s) : '<li class="gm g-small">Nobody yet.</li>';
    html = '<li class="g-lbl" aria-hidden="true">Got it: ' + (s.gotIt || []).length + " of " + (s.guessers || 0) + "</li>" + html;
    if (g.getAttribute("data-h") !== html) { g.innerHTML = html; g.setAttribute("data-h", html); }
  }
  function revealHTML(s, H) {
    return '<p class="g-lbl">' + (s.skipped ? "Skipped. The word was" : "The word was") + '</p><p class="g-bigword">' + H.esc(s.word) + "</p>" +
      '<p>' + H.esc(s.why || "") + '</p><p class="gm g-small">' + wordLink(H, s.t) + "</p>";
  }

  // ---- everyone else --------------------------------------------------------------------
  var fb = { msg: "", cls: "", last: 0 };
  function guesserScreen(s, H) {
    fb.msg = ""; fb.cls = "";
    H.draw(topBar(s, H) +
      '<div class="g-drawtop" id="dhead"></div>' +
      '<div class="g-drawgrid"><div class="g-boardwrap">' + canvasHTML("board", "The drawing") + '<div class="g-ready" id="dready" hidden></div></div>' +
      '<div class="g-tools"><div id="dguess"></div><ul class="g-got" id="dgot" aria-label="Who has got it"></ul></div></div>');
    tickClock(function () {
      var s2 = cur.last; if (!s2) return;
      var t = H.root.querySelector("#dtime"); if (t) t.textContent = timeText(s2);
      var rd = H.root.querySelector("#dready"), n = readyIn(s2);
      if (rd) { rd.hidden = !n; rd.textContent = n ? "Get ready... " + n : ""; }
    });
  }
  function guesserUpdate(s, H) {
    var head = H.root.querySelector("#dhead"), html;
    if (s.phase === "draw") {
      // Once you've got it the word stays hidden, so people sitting nearby can't copy it from your screen
      html = '<p class="g-who-draws">' + H.nameHTML(s.drawer) + " is drawing</p>" + (s.myGot !== undefined
        ? '<p class="g-bigword g-gotit">You got it! Keep it secret.</p>' : maskHTML(s.mask));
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
  var peek = false;
  function host(s, H) {
    cur.offset = s.offset || 0;
    if (s.phase === "done") { clearInterval(clock); return hostDone(s, H); }
    var key = "h" + s.qi;
    if (key !== cur.key) {
      resetRound(H, s, key); peek = false;
      H.draw(H.hostTop(s) +
        '<div class="g-drawgrid g-hostdraw"><div class="g-boardwrap">' + canvasHTML("board", "The drawing") + '<div class="g-ready" id="dready" hidden></div></div>' +
        '<div class="g-tools"><div id="dhead"></div><p class="joincode tabnum" id="dtime" aria-label="Time left"></p>' +
        '<ul class="g-got" id="dgot" aria-label="Who has got it"></ul><div id="dboard"></div>' +
        '<div class="g-row" id="dbtns"></div>' +
        '<details class="gcard" id="dwho"><summary>Who has drawn</summary><div id="dwholist"></div></details></div></div>');
      bindWho(H.root.querySelector("#dwholist"), H);
      cur.board = Board(H.root.querySelector("#board"));
      feed(s, false);
      tickClock(function () {
        var s2 = cur.last; if (!s2) return;
        var t = H.root.querySelector("#dtime");
        if (t) { var r = readyIn(s2), l = secsLeft(s2); t.textContent = s2.phase === "reveal" ? "" : r ? "Ready... " + r : l == null ? "" : H.mmss(l); }
        var rd = H.root.querySelector("#dready"), n = readyIn(s2);
        if (rd) { rd.hidden = !n; rd.textContent = n ? s2.drawer.nick + " is about to draw... " + n : ""; }
      });
    } else feed(s, true);
    cur.last = s;
    var head = H.root.querySelector("#dhead"), html;
    if (s.phase === "draw") html = '<p class="g-who-draws">' + H.nameHTML(s.drawer) + " is drawing</p>" +
      (peek ? '<p class="g-bigword">' + H.esc(s.word) + "</p>" : maskHTML(s.mask)) +
      '<button type="button" class="gbtn g-ghost g-small" id="peek" aria-pressed="' + peek + '">' + EYE + (peek ? "Hide the word" : "Peek at the word") + "</button>";
    else html = revealHTML(s, H);
    if (head.getAttribute("data-h") !== html) {
      head.innerHTML = html; head.setAttribute("data-h", html);
      var pk = head.querySelector("#peek"); if (pk) pk.onclick = function () { peek = !peek; head.setAttribute("data-h", ""); host(cur.last, H); };
    }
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
    if (btns.getAttribute("data-h") !== bh) {
      btns.innerHTML = bh; btns.setAttribute("data-h", bh);
      var sk = btns.querySelector("#skip"); if (sk) sk.onclick = function () { H.act("/game/skip"); };
      var nx = btns.querySelector("#nx"); if (nx) nx.onclick = function () { H.act("/game/next"); };
      var end = btns.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); end.textContent = "Click again to end"; } };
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

  // The teacher's list of who has drawn, with a switch for pupils who won't draw
  function whoHTML(s, H, counts) {
    return '<ul class="g-who-list">' + (s.names || []).slice().sort(function (a, b) { return (a.drew || 0) - (b.drew || 0) || (a.nick < b.nick ? -1 : 1); }).map(function (n) {
      return "<li>" + H.nameHTML(n) + (counts ? '<span class="gm g-small tabnum">' + (n.drew ? "drew " + n.drew + (n.drew === 1 ? " time" : " times") : "not drawn yet") + "</span>" : "") +
        '<button type="button" class="g-chip" data-nodraw="' + H.esc(n.pid) + '" aria-pressed="' + !n.nodraw + '">' + (n.nodraw ? "Won't draw" : "Can draw") + "</button></li>"; }).join("") + "</ul>";
  }
  function bindWho(el, H) {
    if (!el) return;
    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-nodraw]"); if (!b) return;
      var on = b.getAttribute("aria-pressed") === "true";   // can draw now, so switch to won't draw
      b.setAttribute("aria-pressed", String(!on)); b.textContent = on ? "Won't draw" : "Can draw";
      H.act("/game/nodraw", { pid: b.getAttribute("data-nodraw"), on: on });
    });
  }

  window.MBZ_DRAW = { who: whoHTML, bindWho: bindWho, student: student, host: host, art: art, reset: function () { cur.key = ""; clearInterval(clock); clearInterval(pen.flush); } };
})();
