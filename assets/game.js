/* Live quiz games: Bug Hunt.
   Teacher (host) page: /play/host/   Student page: /play/
   The browser asks the game server for the state about once a second and draws
   what it gets. Practice mode runs the same game on the student's own computer. */
(function () {
  var root = document.getElementById("game");
  // Buying anything in a game's shop pops with sparkles and a ring where the item was (Zack, 2026-12-11), in every game
  if (root) root.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".b-buy, .t-buy, .f-it, .f-item [data-buy], [data-buyfx]");
    if (!b || b.disabled || !window.MBZFX) return;
    var tile = b.closest(".b-pow, .t-item, .f-item") || b, ico = tile.querySelector(".t-ico, .f-ipic, svg") || tile, at = MBZFX.at(ico);
    MBZFX.sparkle(at, 12); if (MBZFX.ring) MBZFX.ring(at, "#2ec4b6", 70);
  }, true);
  if (!root) return;
  var CFG = window.MBZ_GAME || {};
  var API = String(CFG.api || "").replace(/\/+$/, "");
  var ROLE = root.getAttribute("data-role");
  var L = "ABCD";

  // "Are you sure?" for End buttons: the button only changes colour and a little note floats under it, so it
  // never moves or changes size (it used to grow and jump to a new line, so the second click missed). 2026-12-06.
  window.mbzSure = function (b) {
    b.classList.add("g-sure"); b.setAttribute("aria-label", "Click again to end the game");
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    var n = document.createElement("span"); n.className = "g-surenote"; n.textContent = "Click again to end"; b.appendChild(n);
    setTimeout(function () { b.removeAttribute("data-sure"); b.classList.remove("g-sure"); b.removeAttribute("aria-label"); if (n.parentNode) n.remove(); }, 5000);
  };

  // ---- small helpers ---------------------------------------------------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function put(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // Anyone who isn't signed in uses a guest token for this browser. The host page keeps its OWN guest token
  // (mbz-host-guest), so a pupil tab in the same browser is a different person, not the host (Zack, 2026-12-06).
  var GUEST_KEY = ROLE === "host" ? "mbz-host-guest" : "mbz-guest";
  function token() { return get("mbz-session") || get(GUEST_KEY); }
  // SKIP.next: the next answer is sent as "no answer" (time per question ran out). SKIP.zero: the pupil left the game
  // and the teacher's rule says their next answer scores 0. The server counts both as wrong (games.mjs choiceOf).
  var SKIP = { next: false, zero: false };
  function call(path, body, method) {
    if (path === "/game/answer" && (SKIP.next || SKIP.zero)) {
      if (SKIP.zero && !SKIP.next && SKIP.onZero) SKIP.onZero(); body = Object.assign({}, body, { skip: true }); delete body.choice; SKIP.next = SKIP.zero = false; }
    var h = { "content-type": "application/json" }, t = token();
    if (t) h.authorization = "Bearer " + t;
    return fetch(API + path, { method: method || "POST", headers: h, body: method === "GET" ? undefined : JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        j._status = r.status;
        if (path === "/game/state" && j.prize) prizeNote(j);
        return j;
      }); });
  }
  // Brittcoins at the end of a game (games.mjs prize): shown once per game, in a banner that stays a while
  var prizeShown = {};
  function ordinal(n) { var t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); }
  function prizeNote(s) {
    var p = s.prize, key = s.code || "x";
    if (prizeShown[key]) return;
    prizeShown[key] = 1;
    var coinIco = window.MBZA && window.MBZA.coin ? window.MBZA.coin() : "", html;
    if (p.guest) html = "<span>Signed-in players earn Brittcoins for playing games.</span>";
    else if (p.coins > 0) html = coinIco + "<b>+" + p.coins + " Brittcoins</b><span>" +
      (p.won ? "Your team won!" : p.of > 1 ? "You came " + ordinal(p.place) + " out of " + p.of + "." : "Well played!") +
      (p.pb ? " New personal best!" : "") + "</span>";
    else if (p.capped) html = coinIco + "<span>You've had all of today's game Brittcoins. More tomorrow!</span>";
    else return;
    var el = document.createElement("button");
    el.type = "button"; el.className = "g-prize" + (p.guest ? " guest" : "");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = html;
    el.addEventListener("click", function () { el.remove(); });
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { el.remove(); }, 500); }, p.guest ? 6000 : 10000);
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  var SHAPE = {
    A: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="#fff"/></svg>',
    B: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 21 19H3z" fill="#fff"/></svg>',
    C: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" fill="#fff"/></svg>',
    D: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l3 6 6 .8-4.5 4.3 1.1 6.4L12 17.5 6.4 20.5l1.1-6.4L3 9.8 9 9z" fill="#fff"/></svg>'
  };
  var SHAPE_NAME = { A: "circle", B: "triangle", C: "square", D: "star" };
  var ICO = {
    speaker: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/></svg>',
    full: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>',
    person: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
    globe: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    keys: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
    remove: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>'
  };
  var AV = ["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c", "#90be6d", "#f15bb5", "#00bbf9", "#e9c46a"];
  // A player's pixel character (assets/avatar.js), or a coloured dot if they haven't made one
  // Guests (not signed in) get this grey visitor face, so everyone can see they're a guest
  var GUEST_FACE = '<span class="av av-px av-guest" title="Guest"><svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" fill="#c9d3d1"/>' +
    '<path fill="#7d8b88" d="M5 3h6v1h1v5h-1v1h-1v1H6v-1H5V9H4V4h1z"/><path fill="#7d8b88" d="M3 13h1v-1h2v-1h4v1h2v1h1v3H3z"/>' +
    '<path fill="#fff" d="M7 4h2v1h1v2H9v1H8v1H7V7h1V6h1V5H7zM7 10h1v1H7z"/></svg></span>';
  function face(p, cls) {
    var inner = p && p.look === "guest" ? GUEST_FACE : window.MBZA && p && p.look ? '<span class="av av-px">' + window.MBZA.svg(window.MBZA.CROP.head, p.look) + "</span>"
                                          : '<span class="av" style="background:' + avColour((p && p.nick) || "") + '"></span>';
    return cls ? '<span class="' + cls + '">' + inner + "</span>" : inner;
  }
  // On a pupil's screen their own name is marked "You" wherever it shows (ME is set from the game state)
  var ME = null;
  function nameHTML(p) { var me = ME && p && p.nick === ME;
    return '<span class="g-who' + (me ? " g-me" : "") + '">' + face(p) + '<span' + (p.gold ? ' class="g-gold"' : "") + ">" + esc(p.nick) + "</span>" + (me ? '<span class="g-youchip">You</span>' : "") + "</span>"; }
  // A character drawn whole (head and body), for the pick screen and the You bar
  function bodySVG(look) { return window.MBZA ? window.MBZA.svg("3 -1 26 38", look) : ""; }
  var LOCK = '<svg class="g-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  // A leaderboard: rank, character, name, a bar against the leader, zaps and right answers
  function boardHTML(list, n, title) {
    list = (list || []).slice(0, n);
    if (!list.length) return "";
    var best = Math.max(1, list[0].zaps || 0);
    return '<div class="gcard"><p class="g-lbl">' + (title || "Leaderboard") + '</p><ol class="g-lb">' + list.map(function (t, i) {
      return '<li><span class="g-rank tabnum">' + (i + 1) + "</span>" + nameHTML(t) +
        '<span class="g-bar"><i style="width:' + Math.round(100 * (t.zaps || 0) / best) + '%"></i></span>' +
        '<span class="tabnum g-lbn">' + (t.zaps || 0) + (t.zaps === 1 ? " zap" : " zaps") + (t.right != null ? " · " + t.right + " right" : "") + "</span></li>"; }).join("") + "</ol></div>";
  }
  function avColour(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return AV[h % AV.length]; }

  // The bug: a different design each game (picked from the game code), so it isn't always the same 404 beetle
  // (Zack, 2026-12-11). Every design keeps the same parts (.legs, .body, eyes) so the hit and heal effects work.
  var BUGS = [
    ["The 404 Bug", '<g class="legs" stroke-width="7" stroke-linecap="round" fill="none"><path d="M60 82 18 60M58 106 12 112M64 130 28 158M140 82l42-22M142 106l46 6M136 130l36 28M86 44 70 12M114 44l16-32"/></g>' +
      '<ellipse class="body" cx="100" cy="102" rx="49" ry="60"/><path d="M100 46v116" stroke="rgba(0,0,0,.25)" stroke-width="4"/><circle class="body" cx="100" cy="50" r="27"/>', 45, '<text x="100" y="114" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="700" font-size="24" fill="rgba(0,0,0,.35)">404</text>'],
    ["The Virus", '<g class="legs" stroke-width="7" stroke-linecap="round" fill="none"><path d="M100 22V6M100 168v-14M36 90H20M180 90h-16M54 44 42 32M146 44l12-12M54 136l-12 12M146 136l12 12"/></g>' +
      '<circle class="body" cx="100" cy="90" r="64"/><circle cx="70" cy="120" r="8" fill="rgba(0,0,0,.18)"/><circle cx="134" cy="116" r="10" fill="rgba(0,0,0,.18)"/><circle cx="128" cy="64" r="6" fill="rgba(0,0,0,.18)"/>', 78, ""],
    ["The Worm", '<g class="legs" stroke-width="6" stroke-linecap="round" fill="none"><path d="M92 24 84 6M108 24l8-18"/></g>' +
      '<circle class="body" cx="40" cy="138" r="22"/><circle class="body" cx="66" cy="120" r="25"/><circle class="body" cx="92" cy="98" r="28"/><circle class="body" cx="100" cy="58" r="34"/>' +
      '<path d="M30 136h20M56 118h20M82 96h20" stroke="rgba(0,0,0,.2)" stroke-width="4" stroke-linecap="round"/>', 52, '<path d="M90 74q10 8 20 0" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>'],
    ["The Spam Moth", '<g class="legs" stroke-width="6" stroke-linecap="round" fill="none"><path d="M90 40 76 12M110 40l14-28M86 140l-16 24M114 140l16 24"/></g>' +
      '<path class="body" opacity=".75" d="M96 80C60 30 10 40 18 86c6 34 50 40 78 18zM104 80c36-50 86-40 78 6-6 34-50 40-78 18z"/>' +
      '<ellipse class="body" cx="100" cy="98" rx="20" ry="52"/><path d="M40 70h30M44 88h22M130 70h30M134 88h22" stroke="rgba(0,0,0,.25)" stroke-width="4" stroke-linecap="round"/>', 62, ""],
    ["The Glitch", '<g class="legs" stroke-width="7" stroke-linecap="square" fill="none"><path d="M50 150v18M80 150v18M120 150v18M150 150v18"/></g>' +
      '<rect class="body" x="40" y="30" width="120" height="120" rx="12"/><rect x="40" y="70" width="34" height="14" fill="rgba(0,0,0,.2)"/><rect x="126" y="104" width="34" height="14" fill="rgba(0,0,0,.2)"/><rect x="92" y="126" width="26" height="12" fill="rgba(255,255,255,.35)"/>', 70, ""]
  ];
  function bugKind() { var c = String(poll.code || ""), h = 0; for (var i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0; return c ? h % BUGS.length : 0; }
  function bugSVG(cls) {
    var B = BUGS[bugKind()], ey = B[2], dead = cls && cls.indexOf("g-dead") >= 0;
    return '<svg class="bug ' + (cls || "") + '" viewBox="0 0 200 175" role="img" aria-label="' + B[0] + '">' + B[1] +
      (dead ? '<path d="M84 ' + (ey - 5) + 'l10 10M94 ' + (ey - 5) + ' 84 ' + (ey + 5) + 'M106 ' + (ey - 5) + 'l10 10M116 ' + (ey - 5) + 'l-10 10" stroke="#111" stroke-width="4" stroke-linecap="round"/>'
        : '<circle cx="89" cy="' + ey + '" r="8" fill="#fff"/><circle cx="111" cy="' + ey + '" r="8" fill="#fff"/><circle cx="90" cy="' + (ey + 1) + '" r="4" fill="#111"/><circle cx="112" cy="' + (ey + 1) + '" r="4" fill="#111"/>') +
      B[3] + "</svg>";
  }
  // Show the bug being hit: it shakes and zaps fly in to it from the sides, staying inside the bug's own box
  function zapBug(n) {
    var bug = root.querySelector(".bugwrap .bug, .g-bugbox .bug"); if (!bug) return;
    bug.classList.remove("g-hit"); void bug.getBoundingClientRect(); bug.classList.add("g-hit");
    var box = bug.parentNode; box.classList.add("g-zapbox");
    if (document.documentElement.getAttribute("data-motion") === "reduce") return;
    for (var i = 0; i < Math.min(4, n || 1); i++) (function (i) {
      setTimeout(function () {
        var z = document.createElement("span"); z.className = "g-zap g-zap" + (i % 4);
        z.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
        box.appendChild(z); setTimeout(function () { z.remove(); }, 700);
      }, i * 140);
    })(i);
  }
  function hpBar(b) {
    var pc = b.max ? Math.round(100 * b.hp / b.max) : 100;
    return '<div class="hp" role="meter" aria-label="Bug health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc + '"><i style="width:' + pc + '%"></i></div>' +
      '<p class="gm tabnum">' + pc + "% health left</p>";
  }
  function speak(q) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    var text = q.q + ". " + q.a.map(function (a, i) { return "Answer " + (i + 1) + ", " + SHAPE_NAME[L[i]] + ": " + a; }).join(". ");
    var u = new SpeechSynthesisUtterance(text); u.lang = "en-GB"; u.rate = 0.95;
    speechSynthesis.speak(u);
  }
  function answersHTML(q, opts) {
    // opts: {buttons, picked, right, counts, total}
    return '<div class="ans">' + q.a.map(function (a, i) {
      var k = L[i], cls = k;
      if (opts.right != null) cls += i === opts.right ? " g-right" : " dim";
      if (opts.picked === i) cls += " g-picked";
      var inner = '<span class="k">' + SHAPE[k] + "</span><span>" + esc(a) + "</span>";
      if (opts.counts) {
        inner += '<span class="cnt">' + opts.counts[i] + "</span>";
        if (opts.total) inner += '<span class="fill" style="width:' + Math.round(100 * opts.counts[i] / opts.total) + '%"></span>';
      } else if (opts.buttons) inner += '<span class="g-key" aria-hidden="true">' + (i + 1) + "</span>";
      var label = 'aria-label="' + esc("Answer " + (i + 1) + " (" + SHAPE_NAME[k] + "): " + a) + (opts.right === i ? ", the right answer" : "") + '"';
      return opts.buttons ? '<button type="button" class="' + cls + '" data-i="' + i + '" ' + label + ">" + inner + "</button>"
                          : '<div class="' + cls + '" ' + label + ">" + inner + "</div>";
    }).join("") + "</div>";
  }
  function subLink(code) {
    var s = (CFG.subs || {})[code];
    return s && s.url ? '<a href="' + esc(s.url) + '">' + esc(code + " " + s.name) + "</a>" : esc(s ? code + " " + s.name : code);
  }

  // End-of-game results for the teacher, grouped by topic (weakest first), questions inside each.
  function resultsCard(perQ) {
    var groups = [], by = {};
    (perQ || []).forEach(function (q) {
      if (!q.answered) return;
      var k = q.t || "";
      if (!by[k]) { by[k] = { t: k, right: 0, answered: 0, qs: [] }; groups.push(by[k]); }
      by[k].right += q.right; by[k].answered += q.answered; by[k].qs.push(q);
    });
    if (!groups.length) return "";
    function bar(r, a) { var pc = Math.round(100 * r / a); return '<span class="g-bar"><i style="width:' + pc + '%"></i></span><span class="g-pc tabnum">' + pc + "%</span>"; }
    groups.sort(function (a, b) { return a.right / a.answered - b.right / b.answered; });
    var html = groups.map(function (g) {
      var low = g.right / g.answered < 0.6;
      var qs = g.qs.map(function (q) {
        return '<div class="qrow' + (q.right / q.answered < 0.6 ? " low" : "") + '"><span>' + esc(q.q) + "</span>" + bar(q.right, q.answered) + "</div>";
      }).join("");
      var name = g.t ? subLink(g.t) : "Other questions";
      if (groups.length === 1) return '<div class="qrow g-topicrow' + (low ? " low" : "") + '"><span><b>' + name + "</b></span>" + bar(g.right, g.answered) + "</div>" + qs;
      return '<details class="g-topic"><summary class="qrow g-topicrow' + (low ? " low" : "") + '"><span><b>' + name + '</b> <span class="gm g-small">' + g.qs.length + " question" + (g.qs.length === 1 ? "" : "s") + "</span></span>" + bar(g.right, g.answered) + "</summary>" + qs + "</details>";
    }).join("");
    return '<div class="gcard"><p class="g-lbl">How the class did, by topic</p><div class="g-bars">' + html + "</div>" +
      '<p class="gm g-small" style="margin-top:8px">Weakest topics first. Red means fewer than 60% got it right: worth going over. Tap a topic to see its questions.</p></div>';
  }

  // ---- the question bank -------------------------------------------------------
  var bankP = null;
  function bank() {
    if (!bankP) bankP = fetch(CFG.bank).then(function (r) { return r.json(); });
    return bankP;
  }
  var wordsP = null;
  function drawWords() {
    if (!wordsP) wordsP = fetch(CFG.draw).then(function (r) { return r.json(); });
    return wordsP;
  }
  // Pick n questions spread across the chosen sub topics, with the answers shuffled.
  function pickQuestions(b, subs, n) {
    var pools = subs.map(function (s) { return shuffle((b[s] || []).map(function (x) { return { s: s, x: x }; })); }).filter(function (p) { return p.length; });
    var out = [];
    while (out.length < n && pools.some(function (p) { return p.length; })) {
      pools.forEach(function (p) { if (p.length && out.length < n) out.push(p.pop()); });
    }
    return shuffle(out).map(function (o) {
      var x = o.x, opts = shuffle([0, 1, 2, 3]);
      return { q: x[0], a: opts.map(function (i) { return x[1 + i]; }), c: opts.indexOf(0), why: x[5], t: o.s };
    });
  }

  // ---- a local game, for practice on your own (same rules as the server) -------
  function LocalGame(questions) {
    var g = { questions: questions, phase: "question", qi: 0, ans: {}, heals: [], max: Math.max(8, Math.round(questions.length * 0.55)), qStart: Date.now() };
    function score() {
      var upto = g.phase === "question" ? g.qi - 1 : g.qi, z = 0, right = 0, run = 0;
      for (var i = 0; i <= upto; i++) {
        if (g.ans[i] === questions[i].c) { right++; run++; z += run % 3 === 0 ? 2 : 1; } else run = 0;
      }
      var healed = g.heals.reduce(function (a, b) { return a + (b || 0); }, 0);
      return { z: z, right: right, run: run, healed: healed, hp: Math.max(0, g.max - z + healed) };
    }
    return {
      state: function () {
        var s = score(), q = questions[g.qi], out = { phase: g.phase, qi: g.qi, nq: questions.length, settings: { timer: 0, calm: false, board: false },
          boss: { max: g.max, hp: s.hp, zaps: s.z, healed: s.healed }, me: { right: s.right, zaps: s.z, run: s.run }, joined: true, players: 1, practice: true };
        if (g.phase !== "done") {
          out.q = { q: q.q, a: q.a, t: q.t }; out.myChoice = g.ans[g.qi];
          if (g.phase === "reveal") { out.q.c = q.c; out.q.why = q.why; out.heal = g.heals[g.qi] || 0; }
        } else {
          out.win = s.hp <= 0;
          out.review = questions.slice(0, g.qi + 1).map(function (q, i) { return { q: q.q, t: q.t, a: q.a[q.c], ok: g.ans[i] === q.c, why: q.why }; })
            .filter(function (r) { return !r.ok; });
        }
        return Promise.resolve(out);
      },
      answer: function (qi, ch) {
        if (g.phase !== "question" || qi !== g.qi) return Promise.resolve({});
        g.ans[qi] = ch; g.phase = "reveal";
        // On your own the bug heals a little after a wrong answer
        var sc = score(); if (ch !== questions[qi].c && sc.hp > 0 && sc.hp < g.max) g.heals[qi] = 1;
        return Promise.resolve({ ok: true });
      },
      next: function () {
        if (g.phase === "reveal") {
          if (score().hp <= 0 || g.qi >= questions.length - 1) g.phase = "done";
          else { g.qi++; g.phase = "question"; }
        }
        return Promise.resolve({});
      }
    };
  }

  // ---- polling -------------------------------------------------------------------
  var poll = { timer: null, code: null, fails: 0, last: null, every: 1200 };
  // What the teacher was looking at, for the gold Report pop-up (assets/reports.js reads window.mbzReportInfo)
  var reportState = null;
  var GAME_TITLES = { bughunt: "Bug Hunt", fort: "Fort Fight", tycoon: "Server Tycoon", paint: "Paint Rush", bumper: "Bumper Ball", climb: "Cloud Climb", fish: "Data Fishing", draw: "Pixel Pictures", geo: "Pin Point", bounty: "Bug Hunt", race: "Class race", lesson: "A live lesson" };
  function gameTitle(s) { return (s.settings && s.mode === "lesson" && s.settings.title) || GAME_TITLES[s.mode || "bughunt"] || "A live game"; }
  (window.mbzReportInfo = window.mbzReportInfo || []).push(function () {
    var s = poll.last || reportState; if (!s) return "";
    var NAMES = { bughunt: "Bug Hunt", fort: "Fort Fight", tycoon: "Server Tycoon", paint: "Paint Rush", bumper: "Bumper Ball", climb: "Cloud Climb", fish: "Data Fishing", draw: "Pixel Pictures", geo: "Pin Point", bounty: "Bounty", race: "Class race" };
    var st = s.settings || {}, out = [];
    out.push("Game: " + (NAMES[s.mode || "bughunt"] || s.mode) + (s.practice ? " (practice on own)" : "") + (ROLE === "host" ? ", teacher's screen" : ", pupil's screen"));
    out.push("Mode: " + (s.practice || s.pace === "self" || st.pace === "self" ? "own pace" : "teacher-led") + (st.title ? ", set: " + st.title : "") + (s.code ? ", game code " + s.code : ""));
    out.push("Stage: " + (s.phase || "?") + (typeof s.qi === "number" && s.nq ? ", question " + (s.qi + 1) + " of " + s.nq : ""));
    if (s.q && s.q.q) out.push("Question: " + s.q.q + (s.q.a ? " | Answers: " + s.q.a.join(" / ") : ""));
    var qt = document.querySelector("#game .g-qt");
    if (qt && !(s.q && s.q.q === qt.textContent)) out.push("On screen: " + qt.textContent.trim().slice(0, 300));
    var keep = {}; Object.keys(st).forEach(function (k) { if (k !== "guard" && k !== "title") keep[k] = st[k]; });
    out.push("Settings: " + JSON.stringify(keep).slice(0, 300));
    return out;
  });
  // poll.gen goes up every time polling starts or stops, so a check already on its way when the game ends (or a new
  // game starts) is thrown away instead of redrawing the screen (it used to wipe the end-of-game podium, Zack 2026-12-11)
  // Pupils (Zack, 2026-12-11): closing or reloading the tab asks "Leave site?" first (the browser's own box, its words
  // can't be changed), and leaving while in the lobby takes them off the lobby list straight away (/game/leave).
  if (ROLE !== "host") {
    window.addEventListener("beforeunload", function (ev) {
      var ph = poll.last && poll.last.phase;
      if (window.mbzGoing) return;   // the site itself is moving the pupil on (e.g. into a live lesson): no "Leave site?" box
      if (poll.code && ph && ph !== "done" && !poll.last.amHost) { ev.preventDefault(); ev.returnValue = ""; }
    });
    window.addEventListener("pagehide", function () {
      if (!poll.code || !poll.last || poll.last.phase !== "lobby" || poll.last.amHost) return;
      var h = { "content-type": "application/json" }, t = token();
      if (t) h.authorization = "Bearer " + t;
      try { fetch(API + "/game/leave", { method: "POST", headers: h, body: JSON.stringify({ code: poll.code }), keepalive: true }); } catch (e) {}
      try { sessionStorage.setItem("mbz-left", poll.code); } catch (e) {}
    });
  }
  function startPolling(code, draw) {
    poll.code = code; poll.fails = 0;
    clearTimeout(poll.timer);
    var gen = poll.gen = (poll.gen || 0) + 1;
    (function tick() {
      call("/game/state", Object.assign({ code: code }, poll.extra ? poll.extra() : {})).then(function (s) {
        if (gen !== poll.gen) return;
        if (s._status === 200) { poll.fails = 0; setStatus(""); s.offset = s.now - Date.now(); var prev = poll.last; poll.last = s; draw(s, prev); }
        else if (s._status === 404 || s._status === 401 || s._status === 410) { stopPolling(); draw(null, null, s.error || "no_game"); return; }
        else throw new Error("status " + s._status);
        if (gen === poll.gen) poll.timer = setTimeout(tick, poll.every);
      }).catch(function () {
        if (gen !== poll.gen) return;
        poll.fails++;
        setStatus(poll.fails > 2 ? "Reconnecting..." : "");
        poll.timer = setTimeout(tick, Math.min(8000, poll.every * (1 + poll.fails)));
      });
    })();
  }
  function stopPolling() { clearTimeout(poll.timer); poll.gen = (poll.gen || 0) + 1; poll.code = null; poll.last = null; poll.extra = null; }
  // Ask for the state now, without waiting for the next check
  function refresh(onState) {
    if (!poll.code) return;
    var gen = poll.gen;
    call("/game/state", Object.assign({ code: poll.code }, poll.extra ? poll.extra() : {})).then(function (st) {
      if (st._status === 200 && gen === poll.gen) { st.offset = st.now - Date.now(); poll.last = st; onState(st); } });
  }
  // Helpers for Pixel Pictures (draw.js)
  function helpers(extra) {
    return Object.assign({ root: root, call: call, esc: esc, face: face, nameHTML: nameHTML, draw: draw, mmss: mmss, put: put, poll: poll,
                           stopPolling: stopPolling, token: token, api: API, subLink: subLink, resultsCard: resultsCard, answersHTML: answersHTML, speak: speak, ICO: ICO, bug: bugSVG, zapBug: zapBug }, extra);
  }
  // The other game modes (draw.js, tycoon.js) register themselves here
  function modeOf(s) { return s && s.mode && s.mode !== "bughunt" ? ({ draw: window.MBZ_DRAW, tycoon: window.MBZ_TYCOON, bounty: window.MBZ_BOUNTY, climb: window.MBZ_CLIMB, fish: window.MBZ_FISH, geo: window.MBZ_PIN, fort: window.MBZ_FORT, paint: window.MBZ_PAINT, bumper: window.MBZ_BUMPER, race: window.MBZ_RACE })[s.mode] : null;
  }
  // Games pupils must sign in for (the server has the same list: NEEDS_LOGIN in backend/api/games.mjs)
  var NEEDS_LOGIN = {}; // e.g. { climb: true } to force sign-in again
  var DRAW_ERR = { need_two: "Pixel Pictures needs at least 2 players.", no_drawers: "Nobody is set to draw. Switch at least one player to Can draw." };
  function setStatus(msg) {
    var el = root.querySelector(".status");
    if (!el) { el = document.createElement("p"); el.className = "status pill"; el.setAttribute("role", "status"); root.appendChild(el); }
    el.textContent = msg; el.hidden = !msg;
  }
  function theme(s) {
    var g = s && s.settings ? s.settings.theme : null;
    root.setAttribute("data-g", g || "circuit");
    root.classList.toggle("calm", !!(s && s.settings && s.settings.calm));
  }
  // One set of game buttons in EVERY game (Zack, 2026-12-10: "a consistent full screen and exit button"):
  // Full screen and Exit, always in the top right corner, inside the game box so they still show in full screen.
  // Exit always asks first in a pop-up. The game's first top row gets room on its right for them (.g-ctrlrow).
  var CTRL = { el: null, ask: null };
  var EXIT_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/></svg>';
  var HOWICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6M12 17h.01"/></svg>';
  var SHRINK_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function fsLabel() { return document.fullscreenElement ? SHRINK_ICO + "<span>Exit full screen</span>" : ICO.full + "<span>Full screen</span>"; }
  // How to play (Zack, 2026-12-11): the same 3 short steps for every game, on the lobby, on the board for 10 seconds
  // when the game starts, and behind a "How to play" button in the top bar for pupils. sc = what the score means.
  var HOW = {
    bughunt: { n: "Bug Hunt", st: ["Read the question on the board.", "Pick your answer on your screen before the time runs out.", "Every right answer zaps the bug. Beat it together!"], sc: "1 right answer = 1 zap on the bug" },
    bounty: { n: "Bug Hunt", st: ["Answer the questions at your own pace.", "Right answers squash bugs and earn gems. 3 in a row earns a bonus.", "Spend gems on power-ups like Freeze and Shield."], sc: "The most gems wins" },
    tycoon: { n: "Server Tycoon", st: ["Answer questions to earn gems.", "Spend gems on servers and upgrades.", "Your servers keep earning gems while you answer."], sc: "The most gems wins" },
    fort: { n: "Fort Fight", st: ["Answer questions to earn energy.", "Build your fort and make snowballs.", "Click a classmate's fort to throw. Wrong answers cost nothing."], sc: "The most points wins" },
    climb: { n: "Cloud Climb", st: ["Answer questions to earn energy.", "Walk with the arrow keys. Space jumps (twice for a double jump).", "Follow the glowing dots and climb as high as you can."], sc: "The highest climb wins" },
    paint: { n: "Paint Rush", st: ["Answer questions to earn energy.", "Run and jump over squares to paint them your team's colour.", "Cover more of the map than the other team."], sc: "The team with the most squares wins" },
    fish: { n: "Data Fishing", st: ["Answer questions to earn energy.", "Sail with the arrow keys. Space casts your line.", "Sell your catch, then buy better gear."], sc: "The most data sold wins" },
    draw: { n: "Pixel Pictures", st: ["One player draws a computing word.", "Everyone else types their guesses.", "Quicker right guesses score more points."], sc: "The most points wins" },
    geo: { n: "Pin Point", st: ["Look around the place on the screen.", "Drop a pin on the map where you think it is.", "The closer your pin, the more points."], sc: "The most points wins" },
    bumper: { n: "Bumper Ball", st: ["Answer questions to fill your energy and earn gems.", "Drive with WASD or the arrow keys. Hold Space to boost into the ball.", "Park on a glowing pit stop and press B to buy an upgrade."], sc: "The team with the most goals wins" },
    race: { n: "Class race", st: ["Type the text on your screen.", "A wrong key turns red: type the right one to keep going.", "The first to the finish wins."], sc: "Speed and accuracy both count" }
  };
  // A bold line icon for each game (the setup banner)
  var GICO = {
    bughunt: '<ellipse cx="12" cy="13" rx="5" ry="6.5"/><path d="M12 6.5V20M9 4l1.5 2.5M15 4l-1.5 2.5M7 10H3M7 14H3M7 18l-3 2M17 10h4M17 14h4M17 18l3 2"/>',
    fort: '<path d="M3 21V8h3v3h3V8h3v3h3V8h3v3h3V8h0v13z"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>',
    tycoon: '<rect x="4" y="3" width="16" height="5" rx="1.5"/><rect x="4" y="10" width="16" height="5" rx="1.5"/><rect x="4" y="17" width="16" height="4" rx="1.5"/><path d="M8 5.5h.01M8 12.5h.01M8 19h.01"/>',
    paint: '<rect x="3" y="3" width="15" height="6" rx="2"/><path d="M18 6h2v5h-8v3"/><rect x="10" y="14" width="4" height="7" rx="1"/>',
    climb: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>',
    fish: '<path d="M3 12c3-5 9-6 13-3l4-3v12l-4-3c-4 3-10 2-13-3z"/><path d="M8 11h.01"/>',
    draw: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    geo: '<path d="M12 21s-6-6.5-6-11a6 6 0 0 1 12 0c0 4.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    race: '<path d="M3 16v-3l2-4h10l3 4h3v3z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    bumper: '<ellipse cx="9" cy="15" rx="6.5" ry="4"/><path d="M6 13a3 3 0 0 1 6 0"/><circle cx="18.5" cy="9" r="3"/>'
  };
  function gameIcon(id) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GICO[id] || GICO.bughunt) + "</svg>"; }
  function howKey(s) { var m = (s && s.mode) || "bughunt"; return m === "bughunt" && s && s.pace === "self" ? "bounty" : m; }
  function howSteps(k) {
    var h = HOW[k]; if (!h) return "";
    return '<ol class="g-howsteps">' + h.st.map(function (t, i) { return '<li><span class="g-stepn">' + (i + 1) + "</span><span>" + esc(t) + "</span></li>"; }).join("") + "</ol>" +
      '<p class="g-howsc">' + esc(h.sc) + "</p>";
  }
  var HC = { el: null, t: 0 };
  function howCard(s, ms) {
    var k = howKey(s), h = HOW[k]; if (!h) return;
    if (!HC.el) {
      HC.el = document.createElement("div"); HC.el.className = "g-howcard g-keep"; HC.el.setAttribute("role", "dialog"); HC.el.setAttribute("aria-label", "How to play");
      HC.el.addEventListener("click", function (ev) { if (ev.target === HC.el || (ev.target.closest && ev.target.closest(".g-howok"))) howClose(); });
    }
    HC.el.innerHTML = '<div class="g-howbox"><p class="g-howt">How to play <b>' + esc(h.n) + "</b></p>" + howSteps(k) +
      (ms ? '<div class="g-howbar"><i style="animation-duration:' + ms + 'ms"></i></div>' : "") +
      '<button type="button" class="gbtn g-howok">Got it</button></div>';
    if (HC.el.parentNode !== root) root.appendChild(HC.el);
    HC.el.hidden = false;
    clearTimeout(HC.t); if (ms) HC.t = setTimeout(howClose, ms);
  }
  function howClose() { clearTimeout(HC.t); if (HC.el) HC.el.hidden = true; }
  window.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && HC.el && !HC.el.hidden) howClose(); }, true);
  var ADDSEL = "#tleft, #fleft, #dtime, .g-toptime", addBusy = false;
  function addMinute(t) {
    if (addBusy || !poll.code || !root.classList.contains("g-canadd")) return;
    addBusy = true; setTimeout(function () { addBusy = false; }, 700);
    call("/game/addtime", { code: poll.code }).then(function (r) {
      if (r && r.added && window.MBZFX) { MBZFX.float(MBZFX.at(t, 1.2), "+1 minute"); MBZFX.bump(t, "fx-pop", 500); }
    }).catch(function () {});
  }
  root.addEventListener("click", function (ev) { var t = ev.target.closest && ev.target.closest(ADDSEL); if (t) addMinute(t); });
  root.addEventListener("keydown", function (ev) { if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches(ADDSEL) && root.classList.contains("g-canadd")) { ev.preventDefault(); addMinute(ev.target); } });
  function placeCtrl() {
    var on = !!poll.code;
    if (!on) { if (CTRL.el) CTRL.el.hidden = true; askExit(false); return; }
    if (!CTRL.el) {
      CTRL.el = document.createElement("div"); CTRL.el.className = "g-ctrl g-keep";
      CTRL.el.innerHTML = (root.requestFullscreen && document.fullscreenEnabled !== false ? '<button type="button" class="g-cbtn g-cfs">' + fsLabel() + "</button>" : "") +
        '<button type="button" class="g-cbtn g-chow" hidden>' + HOWICO + "<span>How to play</span></button>" +
        '<button type="button" class="g-cbtn g-cexit">' + EXIT_ICO + "<span>Exit</span></button>";
      var fb = CTRL.el.querySelector(".g-cfs");
      if (fb) fb.onclick = function () { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); else root.requestFullscreen().catch(function () {}); fb.blur(); };
      CTRL.el.querySelector(".g-cexit").onclick = function () { askExit(true); };
      // every corner button carries its name, so it can show as an icon only (phones, tight rows)
      [].forEach.call(CTRL.el.querySelectorAll(".g-cbtn"), function (b) { b.title = b.textContent.trim(); b.setAttribute("aria-label", b.title); });
      CTRL.el.querySelector(".g-chow").onclick = function () { if (poll.last) howCard(poll.last); this.blur(); };
      document.addEventListener("fullscreenchange", function () { if (fb) fb.innerHTML = fsLabel(); });
    }
    CTRL.el.hidden = false;
    var ls = poll.last, hb = CTRL.el.querySelector(".g-chow");
    if (ls && ls.phase === "lobby" && window.MBZFX && MBZFX.untrack) MBZFX.untrack();
    // Round 4 (Zack 2026-12-12): on the teacher's screen the time is a button that adds 1 minute
    var canAdd = ROLE === "host" && !!ls && ls.endsAt > 0 && /^(live|draw|guess)$/.test(ls.phase || "");
    if (root.classList.contains("g-canadd") !== canAdd) root.classList.toggle("g-canadd", canAdd);
    if (canAdd) [].forEach.call(root.querySelectorAll(ADDSEL), function (t) { if (!t.title) { t.title = "Click to add 1 minute"; t.setAttribute("role", "button"); t.tabIndex = 0; } });   // a new game: forget the last game's energy and gems
    if (hb) hb.hidden = !(ROLE !== "host" && ls && ls.phase && ls.phase !== "lobby" && ls.phase !== "done" && !ls.practice && HOW[howKey(ls)]);
    if (CTRL.el.parentNode !== root) root.appendChild(CTRL.el);
    var rows = root.querySelectorAll(".g-ctrlrow"); for (var i = 0; i < rows.length; i++) rows[i].classList.remove("g-ctrlrow");
    var row = root.querySelector(":scope > .spread, :scope > .g-you + .spread");
    if (row) row.classList.add("g-ctrlrow");
    ctrlRoom(parseFloat(row && row.style.zoom) || 1);
    // Round 4: if the top row doesn't fit on one line (long name on a small screen, so the time dropped out of
    // sight), the corner buttons show their icons only for the rest of the game
    tightCheck();
  }
  function tightCheck() {
    var ls = poll.last, row = root.querySelector(":scope > .g-ctrlrow");
    if (!CTRL.el || CTRL.el.hidden) return;
    if (ls && ls.phase === "lobby") { root.classList.remove("g-ctrltight"); return; }
    if (row && row.children.length > 1 && !root.classList.contains("g-ctrltight") && row.lastElementChild.offsetTop > row.firstElementChild.offsetTop + 8) {
      root.classList.add("g-ctrltight");
      [].forEach.call(CTRL.el.querySelectorAll(".g-cbtn"), function (b) { b.title = b.textContent.trim(); b.setAttribute("aria-label", b.title); });
      ctrlRoom(parseFloat(row.style.zoom) || 1);
    }
  }
  setInterval(function () { if (poll.code) tightCheck(); }, 1500);
  // The room the top row leaves for the buttons (divided by the row's zoom, as fit() may shrink or grow the screen)
  function ctrlRoom(z) { if (CTRL.el && !CTRL.el.hidden) root.style.setProperty("--ctrlw", Math.ceil((CTRL.el.offsetWidth + 12) / (z || 1)) + "px"); }
  function askExit(open) {
    if (!open) { if (CTRL.ask) CTRL.ask.hidden = true; return; }
    if (!CTRL.ask) {
      var host = ROLE === "host";
      CTRL.ask = document.createElement("div"); CTRL.ask.className = "g-exitask g-keep"; CTRL.ask.setAttribute("role", "dialog"); CTRL.ask.setAttribute("aria-modal", "true"); CTRL.ask.setAttribute("aria-label", host ? "End the game?" : "Leave the game?");
      CTRL.ask.innerHTML = '<div class="g-exitbox"><span class="g-exitico">' + EXIT_ICO + "</span>" +
        '<p class="g-exitt">' + (host ? "End the game for everyone?" : "Leave this game?") + "</p>" +
        '<p class="g-exitp">' + (host ? "Every pupil's game stops and you go back to the game menu." : ROLE === "solo" ? "Your match stops and you go back to the game's menu." : "You will stop playing. Check with your teacher first.") + "</p>" +
        '<div class="g-exitrow"><button type="button" class="gbtn g-ghost g-exitno">' + (host ? "Keep playing" : "Stay in the game") + "</button>" +
        '<button type="button" class="gbtn g-exityes">' + (host ? "Yes, end the game" : "Yes, leave") + "</button></div></div>";
      CTRL.ask.addEventListener("click", function (ev) { if (ev.target === CTRL.ask) askExit(false); });
      CTRL.ask.querySelector(".g-exitno").onclick = function () { askExit(false); };
      CTRL.ask.querySelector(".g-exityes").onclick = function () {
        var c = poll.code;
        if (ROLE !== "solo") put(host ? "mbz-hosting" : "mbz-game", null);
        stopPolling();
        var done = function () { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); window.mbzGoing = true; location.href = location.pathname; };
        if (host && c) call("/game/end", { code: c }).then(done, done); else done();
      };
      window.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && CTRL.ask && !CTRL.ask.hidden) { ev.preventDefault(); askExit(false); } }, true);
    }
    if (CTRL.ask.parentNode !== root) root.appendChild(CTRL.ask);
    CTRL.ask.hidden = false;
    CTRL.ask.querySelector(".g-exitno").focus();
  }
  function draw(html) {
    var st = root.querySelector(".status"), you = root.querySelector(".g-you"), fx = root.querySelector(".fx-layer"), jc = root.querySelector(":scope > .g-joincard-big");
    var keep = [].slice.call(root.querySelectorAll(":scope > .g-keep, :scope > .fx-pdwrap"));   // the game buttons, the Exit pop-up and the end podium
    // (the podium used to be wiped by the next redraw a moment after it appeared: Zack, 2026-12-11 "only flashed on my screen")
    root.innerHTML = html;
    keep.forEach(function (k) { root.appendChild(k); });
    if (st) root.appendChild(st);
    if (fx) root.appendChild(fx);   // animations (fort.js) keep playing across redraws
    if (jc) root.appendChild(jc);   // the big join card stays open
    if (you) root.insertBefore(you, root.firstChild);
    tidyPlay();
    fit(true);
  }
  // The character grid in the lobby: the biggest tiles that let all the characters fit in the space left, so it
  // never needs a scroll bar (each tile is 26:38, like the characters)
  function fitCrew() {
    var g = root.querySelector(".g-crewgrid");
    if (!g || !document.documentElement.classList.contains("g-focus")) { if (g) g.style.gridTemplateColumns = ""; return; }
    var n = g.children.length, gap = 8, W = g.clientWidth, top = g.getBoundingClientRect().top - root.getBoundingClientRect().top;
    var after = 0; for (var e = g.nextElementSibling; e; e = e.nextElementSibling) after += e.offsetHeight + 12;
    var cs = getComputedStyle(root), H = root.clientHeight - parseFloat(cs.paddingBottom) - top - after - 6;
    if (!n || W < 50 || H < 60) return;
    var best = 40;
    for (var w = 120; w >= 40; w -= 2) { var cols = Math.max(1, Math.floor((W + gap) / (w + gap))), rows = Math.ceil(n / cols); if (rows * (w * 38 / 26 + gap) - gap <= H) { best = w; break; } }
    g.style.gridTemplateColumns = "repeat(auto-fill, " + best + "px)";
    g.style.justifyContent = "center";
  }
  window.addEventListener("resize", function () { fitCrew(); });
  // Make room on the play screens (2026-12-09): the long "how to play" line under the play field becomes a
  // "How to play" pop-up button by the clock, and the teacher's "Show the class board" button moves into the top bar.
  // ---- The teacher's board, the same in every game (Zack, 2026-12-11) ----------------------------------------
  // The time goes in the top bar (no huge floating number), the "Answer questions to..." line goes (How to play
  // has it), and every teacher button (powers, Back to my game, End game) moves into one control bar along the
  // bottom of the screen, as tiles with a little moving icon. Explanations go behind one "i".
  var PT = {   // power tiles: button selector, icon class, svg
    "#c-wl": ["wind g-pi-left", '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8"/>'],
    "#c-wr": ["wind", '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8"/>'],
    "#pr-quake": ["quake", '<path d="M2 14l4-6 3 9 4-12 3 11 3-6 3 4"/>'],
    '[data-sea="shark"]': ["shark", '<path d="M3 17c3-1 6-1 9 0s6 1 9 0"/><path d="M8 15c1-5 4-9 8-10-1 3-1 7 0 10"/>'],
    '[data-sea="frenzy"]': ["frenzy", '<path d="M3 9c2-3 5-3 7 0-2 3-5 3-7 0zM10 9l2-2v4zM12 17c2-3 5-3 7 0-2 3-5 3-7 0zM19 17l2-2v4z"/>'],
    '[data-sea="lucky"]': ["lucky", '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'],
    "#wboost": ["snow", '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/>'],
    "#wshrink": ["thaw", '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z"/>'],
    "#wstop": ["stop", '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 12h6"/>'],
    "#bb-pw-boost": ["boost", '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
    "#bb-pw-gems": ["lucky", '<path d="M6 4h12l4 5-10 11L2 9z"/><path d="M2 9h20"/>'],
    "#bb-pw-giant": ["giant", '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>'],
    "#bb-pw-extra": ["extra", '<circle cx="8" cy="13" r="5"/><circle cx="17" cy="9" r="4"/>'],
    "#bb-pw-ice": ["snow", '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/>'],
    "#bb-pw-gold": ["gold", '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'],
    "#c-me, #f-me": ["back", '<path d="M7 5l12 7-12 7z"/>'],
    "#end, #pp-end": ["end", '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>']
  };
  function tidyBoard() {
    var s = poll.last, bar = root.querySelector(":scope > .g-cbar");
    var live = ROLE === "host" && s && s.phase && s.phase !== "lobby" && s.phase !== "done" && !root.querySelector(":scope > .g-ctrlrow ~ * .ans");
    if (!live) { if (bar) bar.remove(); return; }
    var top = root.querySelector(":scope > .g-ctrlrow .g-row") || root.querySelector(":scope > .g-ctrlrow");
    // The time, into the top bar
    var t = root.querySelector("#tleft.joincode, #fleft.joincode, #dtime.joincode");
    if (t && top) { t.className = "pill tabnum g-toptime"; top.insertBefore(t, top.firstChild); }
    // The heading line (and its row, if that's all that's left in it)
    root.querySelectorAll(":scope > .spread:not(.g-ctrlrow) > p.g-big, .hostq > div:first-child > p.g-big:first-child, .f-hhost > .spread > p.g-big, .pr-head > p.g-big").forEach(function (h) {
      var row = h.parentNode; h.remove();
      if (row.classList.contains("spread") && !row.children.length) row.remove();
    });
    // The control bar
    var found = [];
    Object.keys(PT).forEach(function (sel) { [].forEach.call(root.querySelectorAll(sel), function (b) { if (!b.closest(".g-cbar")) found.push([b, PT[sel]]); }); });
    if (!found.length && !bar) return;
    if (!bar) { bar = document.createElement("div"); bar.className = "g-cbar"; bar.innerHTML = '<span class="g-cbar-l">' + (/[?&]race\b/.test(location.search) && !(get("mbz-user") && get("mbz-user").role === "teacher") ? "Host controls" : "Teacher controls") + '</span><div class="g-cbar-tiles"></div><div class="g-cbar-end"></div>'; }
    root.appendChild(bar);   // always the last thing on the screen
    var tiles = bar.querySelector(".g-cbar-tiles"), endBox = bar.querySelector(".g-cbar-end"), tips = [];
    found.forEach(function (f) {
      var b = f[0], k = f[1], old = b.parentNode;
      // The explanation under a powers card becomes the bar's "i"
      var card = b.closest(".gcard");
      if (card) card.querySelectorAll("p.gm.g-small").forEach(function (p) { tips.push(p.textContent); p.remove(); });
      if (!b.querySelector(".g-pico")) b.insertAdjacentHTML("afterbegin", '<span class="g-pico g-pi-' + k[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + k[1] + "</svg></span>");
      [].forEach.call(b.querySelectorAll(":scope > svg.ico"), function (i) { i.remove(); });
      b.classList.add("g-ptile"); b.classList.remove("g-small"); b.style.marginLeft = "";
      (/^end/.test(k[0]) ? endBox : tiles).appendChild(b);
      // Tidy up the card or row the button came from, if it's empty now
      for (var e = old; e && e !== root && !e.classList.contains("hostq"); ) {
        var up = e.parentNode;
        if (!e.querySelector("button, canvas, svg, .pill, li") && !(e.textContent || "").trim().replace(/^(Teacher powers|Sea powers)$/, "")) e.remove(); else break;
        e = up;
      }
    });
    [].forEach.call(root.querySelectorAll("#c-wind, #hwx, #pr-quakeinfo"), function (st) { if (!st.closest(".g-cbar")) tiles.appendChild(st); });
    [].forEach.call(root.querySelectorAll(".gcard > .g-lbl"), function (l) { if (/^(Teacher powers|Sea powers)$/.test(l.textContent.trim()) && !l.parentNode.querySelector("button, .pill:not([hidden]), canvas")) l.parentNode.remove(); });
    var lbl = bar.querySelector(".g-cbar-l");
    if (tips.length && !lbl.querySelector(".g-info")) lbl.insertAdjacentHTML("beforeend", ' <button type="button" class="g-info" aria-label="What the buttons do" data-tip="' + esc(tips.join(" ")) + '">i</button>');
    root.classList.add("g-hasbar");
  }
  function tidyPlay() {
    placeCtrl();
    tidyBoard();
    // The pupil's "You are ..." pill sits at the left of the energy row instead of on its own row
    var you = root.querySelector(":scope > .g-you"), hud = root.querySelector(":scope > .g-you + .spread");
    root.classList.toggle("g-youin", !!(you && hud));
    if (you && hud) root.style.setProperty("--youw", (you.offsetWidth + 14) + "px");
    // The You pill grows when the streak flame appears, so keep the room beside it up to date
    if (you && !you._ro && window.ResizeObserver) { you._ro = new ResizeObserver(function () { if (you.offsetWidth) root.style.setProperty("--youw", (you.offsetWidth + 14) + "px"); }); you._ro.observe(you); }
    fitCrew();
    // Fort Fight: the shop goes under the pupil's field (the question card is on its own on the right)
    var fshop = root.querySelector(".f-left > #fshop"), fright = root.querySelector(".f-grid > .f-right");
    if (fshop && fright && document.documentElement.classList.contains("g-focus")) fright.appendChild(fshop);
    var watch = root.querySelector("#c-watch, #f-watch"), top = root.querySelector(".spread .g-row");
    if (watch && top && watch.parentNode !== top && watch.parentNode.classList.contains("g-row") && watch.parentNode.children.length === 1) {
      var row = watch.parentNode; top.insertBefore(watch, top.firstChild); row.remove();
    }
  }
  // Fit to the screen (Zack, 2026-12-08: "I have to scroll to see them"). While a game is open its box is one
  // screen tall; if a lobby, menu or results screen is taller than that (small laptop, big text setting),
  // shrink it to fit instead of scrolling. Screens with a game canvas size themselves, so they're left alone
  // (.c-cv too, 2026-12-09: opening a list under the Data Fishing sea shrank the whole game and it never grew back).
  var fitBusy = false, fitFresh = false;
  // Games with a canvas (Paint Rush, Cloud Climb, Data Fishing) aren't shrunk as a whole, so at the biggest text size the
  // question card ran off the bottom (game test 2026-12-12). Now just the card is scaled down until the game fits again.
  function fitQCard() {
    var q = root.querySelector(".c-grid > .c-q, .f-grid .c-q");
    if (!q || root.querySelector(".bb-stage") || innerWidth <= 600 || !document.documentElement.classList.contains("g-focus")) { if (q && q.style.zoom) q.style.zoom = ""; return; }
    q.style.zoom = "";
    var over = root.scrollHeight - root.clientHeight;
    if (over <= 2) return;
    var h = q.scrollHeight || q.offsetHeight; if (h < 100) return;
    q.style.zoom = Math.max(0.6, Math.floor((h - over - 4) / h * 100) / 100);
  }
  function fit(ev) {
    // A redraw or a window resize works the size out from scratch; small updates (scores, timers) only shrink more
    if (ev === true || (ev && ev.type)) fitFresh = true;
    if (fitBusy) return; fitBusy = true;
    requestAnimationFrame(function () {
      fitBusy = false;
      var kids = [].filter.call(root.children, function (k) { return !k.classList.contains("fx-layer") && !k.classList.contains("status") && !k.classList.contains("fx-pdwrap") && !k.classList.contains("g-joincard-big") && !k.classList.contains("g-keep") && !k.classList.contains("g-ctrlrow") && !k.classList.contains("g-you") && !k.classList.contains("g-cbar"); });   // the top bar keeps one size (2026-12-11)
      var off = !document.documentElement.classList.contains("g-focus") || innerWidth <= 600 || root.querySelector(".g-board, .pp-stage, .c-cv") || document.fullscreenElement && document.fullscreenElement !== root;
      var z = parseFloat(kids.length && kids[0].style.zoom) || 1;
      if (fitFresh || off) { fitFresh = false; [].forEach.call(root.querySelectorAll(":scope > .g-ctrlrow, :scope > .g-you"), function (k) { k.style.zoom = ""; }); if (z !== 1) kids.forEach(function (k) { k.style.zoom = ""; }); z = 1; ctrlRoom(1); }
      if (off) { fitQCard(); return; }
      var cs = getComputedStyle(root), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      var have = root.clientHeight - pad, need = root.scrollHeight - pad;
      var set = function (v) { z = v; kids.forEach(function (k) { k.style.zoom = v === 1 ? "" : v; }); };
      // How tall the content really is (scrollHeight can't be less than the box)
      var used = function () {
        if (!kids.length) return 0;
        var t = Infinity, b = 0;
        kids.forEach(function (k) { if (getComputedStyle(k).position === "absolute") return; var r = k.getBoundingClientRect(); if (r.height) { t = Math.min(t, r.top); b = Math.max(b, r.bottom); } });
        return b > t ? b - t : 0;
      };
      if (need <= have + 2) {
        // Lots of room left (a big screen or full screen): make everything bigger so the screen is used
        // (Zack, 2026-12-10), up to 1.6 times, then step back until nothing spills over
        if (!kids.length) return;
        var u = used();
        // Shrunk earlier for something that has gone (an animation, a long question): start again from full size
        if (z !== 1) { if (u && u < have * 0.85) { set(1); fitFresh = true; fit(); } return; }
        if (!u || u > have * 0.85) return;
        set(Math.min(1.6, Math.floor(have / u * 0.97 * 100) / 100));
        for (var i = 0; i < 12 && z > 1 && (root.scrollHeight - pad > have + 2 || root.scrollWidth > root.clientWidth + 2); i++) set(Math.max(1, Math.round((z - 0.05) * 100) / 100));
        return;
      }
      set(Math.max(0.55, Math.floor(z * have / need * 100) / 100));
      // Shrinking makes things wider, so they often get shorter too: grow back while everything still fits
      var fits = function () { return root.scrollHeight - pad <= have + 2 && root.scrollWidth <= root.clientWidth + 2; };
      for (var j = 0; j < 20 && z < 1; j++) {
        var was = z; set(Math.min(1, Math.round((z + 0.03) * 100) / 100));
        if (!fits()) { set(was); break; }
      }
    });
  }
  // The time bar (Zack, 2026-12-11): a bar along the top of every timed game, for pupils and the board, that shrinks
  // as time runs out and turns amber in the last minute and red in the last 30 seconds (a gentle pulse in the last 10)
  var TB = null;
  function timeBar() {
    var s = poll.last, a = 0, b = 0;
    if (s && !s.practice && s.phase && s.phase !== "lobby" && s.phase !== "done") {
      if (s.endsAt) { a = s.startAt || s.roundStart || 0; b = s.endsAt; }
      else if (s.phase === "question" && s.settings && s.settings.timer && s.qStart) { a = s.qStart; b = s.qStart + s.settings.timer * 1000; }
    }
    var on = !!(a && b > a) && document.documentElement.classList.contains("g-focus");
    if (!on) { if (TB) TB.hidden = true; return; }
    if (!TB) { TB = document.createElement("div"); TB.className = "g-timebar g-keep"; TB.setAttribute("aria-hidden", "true"); TB.innerHTML = "<i></i>"; }
    if (TB.parentNode !== root) root.appendChild(TB);
    var now = Date.now() + (s.offset || 0), left = Math.max(0, (b - now) / 1000), f = Math.max(0, Math.min(1, (b - now) / (b - a)));
    TB.hidden = false;
    TB.firstChild.style.width = (now < a ? 100 : f * 100) + "%";
    TB.className = "g-timebar g-keep" + (left <= 30 ? " g-tb-red" : left <= 60 ? " g-tb-amber" : "") + (left <= 10 && left > 0 ? " g-tb-pulse" : "");
  }
  setInterval(timeBar, 250);
  if (root && window.MutationObserver) new MutationObserver(function () { fit(); }).observe(root, { childList: true, subtree: true, characterData: true });
  window.addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", fit);
  // The "i" pop-ups on the setup screens: one at a time, under the button, kept inside the window (no scroll bars)
  var tipEl = null;
  function closeTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".g-info");
    if (!b) { if (tipEl && !(ev.target.closest && ev.target.closest(".g-tip"))) closeTip(); return; }
    ev.preventDefault(); ev.stopPropagation();
    var same = tipEl && tipEl._for === b; closeTip(); if (same) return;
    tipEl = document.createElement("div"); tipEl.className = "g-tip"; tipEl.setAttribute("role", "tooltip"); tipEl._for = b;
    tipEl.textContent = b.getAttribute("data-tip");
    (document.fullscreenElement || document.body).appendChild(tipEl);
    var r = b.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    var y = r.bottom + 8 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : r.bottom + 8;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }, true);
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeTip(); });
  window.addEventListener("scroll", closeTip, true);
  // Pupils' own Full screen button (in the You bar), so they can focus on the game
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest(".g-fsme")) return;
    if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(function () {});
  });
  function timeLeft(s) {
    if (s.pace === "self") return s.phase === "live" ? Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000) : null;
    if (!s.settings.timer || s.phase !== "question") return null;
    return Math.max(0, Math.min(s.settings.timer, s.settings.timer - (Date.now() + (s.offset || 0) - s.qStart) / 1000));
  }

  // How long until the game clock starts (the server gives a few seconds for the 3, 2, 1)
  // ---- How to play slides (Zack, 2026-12-11 round 2: "instead of the 3, 2, 1, skippable instruction slides that fade
  // into each other, with diagrams from the game"). The server waits 16 s before the clock starts (GO_MS; Pixel
  // Pictures' first round waits INTRO_MS more), so everyone sees about 12 s of slides, then the 3, 2, 1. Each slide shows
  // the game's own scene (gamecards.js) stopped at that step. Pupils can skip; the board shows them big for the class.
  // Not in the typing games (Class race keeps a plain 3, 2, 1).
  var SLIDES = {
    bughunt: [["Read the question and click the right answer, or press 1, 2, 3 or 4."], ["Every right answer zaps the bug. Three right in a row is a bonus zap."], ["Work together as a class to beat the 404 bug before the questions run out."]],
    bounty: [["Read the question and click the right answer, or press 1, 2, 3 or 4."], ["Every right answer earns gems. Three right in a row earns a bonus."], ["Spend gems on power-ups like Double zap and Shield. Wrong answers never lose gems."]],
    fort: [["Every right answer fills your energy. Wrong answers lose nothing."], ["Spend energy on snow walls. They block snowballs."], ["Roll a snowball, then click a player to throw it. Three right in a row makes a giant one."]],
    tycoon: [["Click the right answer, or press 1, 2, 3 or 4."], ["Every right answer earns gems. Three in a row earns double."], ["Spend gems on servers and upgrades so every answer earns more. The most gems wins."]],
    paint: [["Every right answer gives you energy. Running and jumping use it."], ["Move with the arrow keys or WASD. Squares you touch turn your team's colour."], ["Paint more of the map than the other team. The team with the most squares wins."]],
    climb: [["Every right answer gives you energy. Jumping uses it."], ["Move with the arrow keys or WASD. Press Space to jump up the ledges."], ["Climb as high as you can. The highest climber wins."]],
    fish: [["Every right answer gives you energy. Casting your line uses it."], ["Sail with the arrow keys. Press Space to cast. Deeper water costs more, but has bigger fish."], ["Fish go in your bag. When it's full, sail to a buyer and sell your fish for gems."],
           [0, "Spend gems in the shop", "Buy a bigger bag, a better rod or a faster boat. The most data sold wins."]],
    draw: [["When it's your turn, hold the button to see your word. Cover your screen, then draw it."], ["Everyone else types what they think the drawing is. Spelling doesn't need to be perfect."], ["The quicker you guess, the more points you get. The drawer scores too."]],
    geo: [["Look around the picture for clues."], ["Drop a pin on the map where you think it is."], ["The closer your pin, the more points you get."]],
    bumper: [["Every right answer fills your energy and gives you gems. Driving uses a little energy, boosting uses a lot."], ["Drive with WASD or the arrow keys. Hold Space to boost. The faster you go, the harder the ball flies."], ["Bump the ball into the other team's goal. The gold arrow round your kart points at the ball."],
             [0, "Upgrade at a pit stop", "Park on a glowing pit stop by the wall and press B to spend your gems."]]
  };
  var INAMES = { bughunt: "Bug Hunt", bounty: "Bug Hunt", fort: "Fort Fight", tycoon: "Server Tycoon", paint: "Paint Rush", climb: "Cloud Climb", fish: "Data Fishing", draw: "Pixel Pictures", geo: "Pin Point", bumper: "Bumper Ball" };
  var introT = [];
  function intro(s, host) {
    introT.forEach(clearTimeout); introT = [];
    var old = root.querySelector(":scope > .g-intro"); if (old) old.remove();
    var cid = s.mode === "bounty" ? "bughunt" : s.mode || "bughunt", list = SLIDES[s.mode || "bughunt"];
    var msOf = function (x) { return x.mode === "draw" ? (x.roundStart ? x.roundStart - (Date.now() + (x.offset || 0)) : 0) : goIn(x); };
    var ms = msOf(s);
    var count = s.mode !== "draw" && s.mode !== "geo";
    if (!list || !window.MBZ_CARDS || ms == null || ms < 6000) { if (count && window.MBZFX) MBZFX.countdown(ms); return; }
    var titles = MBZ_CARDS.list(cid), sc = MBZ_CARDS.has(cid) ? MBZ_CARDS.scene(cid) : "", name = INAMES[s.mode || "bughunt"] || "";
    var slides = list.map(function (x, i) { return x.length > 1 ? { beat: x[0], t: x[1], d: x[2] } : { beat: i + 1, t: titles[i] || "", d: x[0] }; });
    // Round 4 (Zack 2026-12-12): no separate 3, 2, 1 screen after the slides. The slides stay to the end and their
    // "Starting in" count goes big for the last 3 seconds, so everyone still starts together.
    var showMs = ms - 400, per = Math.max(2400, (ms - (count ? 3600 : 400)) / slides.length);
    var ov = document.createElement("div"); ov.className = "g-intro g-keep"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "How to play " + name);
    ov.innerHTML = '<div class="g-ibox"><p class="g-ihead">How to play <b>' + esc(name) + "</b></p>" +
      slides.map(function (sl, i) {
        return '<div class="g-islide' + (i ? "" : " on") + '"><span class="g-tile gc-play g-iart gb-' + sl.beat + '"><span class="g-tart">' + sc + "</span></span>" +
          '<div class="g-itext">' + (sl.beat ? '<i class="g-stepno">' + sl.beat + "</i>" : "") + "<b>" + esc(sl.t) + "</b><p>" + esc(sl.d) + "</p></div></div>"; }).join("") +
      '<div class="g-ibar"><span class="g-idots">' + slides.map(function (x, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("") + "</span>" +
      '<span class="g-iwait tabnum" aria-live="polite"></span>' + (host ? '<button type="button" class="gbtn g-iskip">Skip for everyone</button>' : "") + "</div></div>";
    root.appendChild(ov);
    var idx = 0, end = Date.now() + ms;
    function go(i) {
      idx = i;
      [].forEach.call(ov.querySelectorAll(".g-islide"), function (el, k) { el.classList.toggle("on", k === i); });
      [].forEach.call(ov.querySelectorAll(".g-idots i"), function (el, k) { el.classList.toggle("on", k === i); });
    }
    for (var i = 1; i < slides.length; i++) introT.push(setTimeout(go.bind(null, i), i * per));
    function close() { ov.classList.add("g-iout"); introT.push(setTimeout(function () { ov.remove(); }, 400)); }
    var tick = setInterval(function () {
      if (!ov.isConnected) return clearInterval(tick);
      // The teacher skipped for everyone: the start came forward, so close the slides and count down now
      var L = poll.last, nm = L && L.phase !== "lobby" ? msOf(L) : null;
      if (nm != null && nm < end - Date.now() - 1500) {
        introT.forEach(clearTimeout); introT = []; end = Date.now() + nm;
        introT.push(setTimeout(close, Math.max(0, nm - 400)));
        var skb = ov.querySelector(".g-iskip"); if (skb) skb.hidden = true;
      }
      var left = Math.ceil((end - Date.now()) / 1000), big = count && left > 0 && left <= 3;
      if (ov.classList.contains("g-icount") !== big) ov.classList.toggle("g-icount", big);
      var w = ov.querySelector(".g-iwait"), wt = big ? String(left) : left > 0 ? "Starting in " + left + " s" : "";
      if (w && w.textContent !== wt) { w.textContent = wt; if (big && window.MBZFX) MBZFX.bump(w, "fx-pop", 500); }
    }, 250);
    introT.push(setTimeout(close, Math.max(0, showMs)));
    var sk = ov.querySelector(".g-iskip");
    if (sk) sk.onclick = function () { sk.disabled = true; call("/game/skipintro", { code: poll.code }); };   // the next poll brings the new start time
    ov.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" && idx < slides.length - 1) go(idx + 1); if (e.key === "ArrowLeft" && idx > 0) go(idx - 1); });
  }
  function goIn(s) {
    var at = s.startAt || (s.phase === "question" ? s.qStart : 0);
    return at ? at - (Date.now() + (s.offset || 0)) : null;
  }
  function mmss(t) { t = Math.ceil(t); return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2); }
  var ERR = {
    no_game: "There's no game with that code. Check the code on the board.", bad_code: "The code is 6 numbers.",
    game_over: "That game has finished.", host_only: "Only the person who made this game can do that.", removed: "Your teacher removed you from this game.", full: "That game is full.",
    signed_out: "Please sign in again.", game_off: "This game is switched off for now. Pick another game.", teacher_only: "Hosting is for teachers. Use Teacher login at the top of the page.",
    no_players: "Wait for at least one player to join.", sign_in_first: "This game needs you to sign in first, so it can keep your progress.", no_questions: "Pick at least one topic.",
    maps_key: "Pin Point isn't switched on yet: it needs a Google Maps key.", maps_load: "Can't load Google Maps. Check the internet connection.",
    maps_auth: "Google Maps turned down the key. Check the key's settings in Google Cloud.", maps_none: "Couldn't find enough Street View places. Try again, or pick another map.",
    taken: "Someone just picked that one. Pick another.", bad_pick: "Pick one of the characters.",
    // Typed names (backend/api/names.mjs)
    name_short: "Type a name with at least 2 letters.", name_long: "That name is too long. Use 16 letters or fewer.",
    name_letters: "Use letters only (no numbers or symbols).", name_rude: "You can't use that name. Try another one.",
    name_taken: "Someone already has that name. Add a letter, like Sam K.", name_blocked: "Your teacher removed that name. Pick a different name.",
    removed_rename: "Your teacher removed you from the game. You can join again with a different name."
  };
  function errText(e) { return ERR[e] || DRAW_ERR[e] || "Something went wrong. Try again."; }

  // The shared topic picker lives out here (moved from host() 2026-12-12) so solo game pages (role "solo", e.g. Bumper Ball)
  // use the very same one. tpSetup is the settings object it ticks (needs .subs and .tab), tpKey is where it is saved.
  var tpSetup = null, tpKey = "mbz-host-setup";
    var tpCounts = {};   // counts: tpCounts.q (questions) and tpCounts.w (Pixel Pictures words)
    function topicsCard() { return '<div class="gcard tp-wrap"><p class="g-lbl">1. Topics</p><div id="tpick"></div></div>'; }
    function tpIco(k, cls) { var d = (CFG.ico || {})[k]; return d ? '<svg class="ico' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>" : ""; }
    var TICK = '<svg class="tp-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    function mountTopics(TOPICS, isDraw, changed) {
      if (!tpSetup) return;
      var el = document.getElementById("tpick"); if (!el) return;
      var kind = isDraw ? "w" : "q";
      var isKs = function (c) { return /^Y/.test(c); };
      var has = function (c) { return tpSetup.subs.indexOf(c) >= 0; };
      var gc = TOPICS.filter(function (t) { return !isKs(t.code); }), ks = TOPICS.filter(function (t) { return isKs(t.code); });
      var inKs = tpSetup.subs.filter(isKs).length, inGc = tpSetup.subs.length - inKs;
      var tab = !ks.length ? "gcse" : tpSetup.tab === "ks3" || tpSetup.tab === "gcse" ? tpSetup.tab : inKs && !inGc ? "ks3" : "gcse";
      tpSetup.tab = tab;
      // Never both courses in one game: drop any old picks from the other course
      var before = tpSetup.subs.length;
      tpSetup.subs = tpSetup.subs.filter(function (c) { return tab === "ks3" ? isKs(c) : !isKs(c); });
      if (tpSetup.subs.length !== before) put(tpKey, tpSetup);
      var groups = tab === "ks3" ? ks : gc, order = [];
      groups.forEach(function (t) { order = order.concat(t.subs); });
      var short = function (c) { var s = CFG.subs[c] || {}; return esc(s.short || s.name || c); };
      var chip = function (c) {
        var ico = isKs(c) ? "ks3." + c.split(".")[1] : c;
        return '<button type="button" class="tp-chip" data-sub="' + esc(c) + '" aria-pressed="' + has(c) + '" title="' + esc((CFG.subs[c] || {}).name || c) + '">' +
          '<span class="tp-box">' + TICK + "</span>" + tpIco(ico, "tp-si") + '<span class="tp-cn">' + (isKs(c) ? "" : '<span class="tp-code">' + esc(c) + "</span> ") + short(c) + "</span></button>"; };
      var card = function (t) {
        var title = isKs(t.code) ? esc(t.name) : '<span class="tp-code">' + esc(t.code) + "</span> " + esc(t.name);
        var ico = isKs(t.code) ? "ks3.1" : t.code;
        return '<section class="tp-card" data-grp="' + esc(t.subs.join(" ")) + '"><div class="tp-head">' +
          '<span class="tp-ib">' + (isKs(t.code) ? '<b class="tp-yr">' + esc(t.code.replace("Y", "")) + "</b>" : tpIco(ico)) + "</span>" +
          '<span class="tp-name"><b>' + title + '</b><span class="gm g-small tp-of"></span></span>' +
          '<button type="button" class="tp-all" data-many="' + esc(t.subs.join(" ")) + '" aria-pressed="false" aria-label="All of ' + esc(t.name) + '">' +
          '<span class="tp-box">' + TICK + "</span>All</button></div>" +
          '<div class="tp-chips">' + t.subs.map(chip).join("") + "</div></section>"; };
      var html = "";
      if (ks.length) html += '<div class="tp-tabs" role="tablist" aria-label="Course">' +
        [["gcse", "GCSE (J277)"], ["ks3", "KS3 (Years 7 to 9)"]].map(function (t) {
          return '<button type="button" role="tab" class="tp-tab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>" +
        '<div class="tp-ask" id="tpask" hidden></div>';
      html += '<div class="tp-sum" aria-live="polite"><span id="tpsumt"></span><button type="button" class="gbtn g-ghost g-small" id="tpclear">Clear</button></div>';
      html += '<div class="tp-list">' + groups.map(card).join("") + "</div>";
      el.innerHTML = html;
      // Update ticks, group headers and the summary in place (no redraw, so nothing moves)
      function sync() {
        var counts = tpCounts[kind] || {};
        el.querySelectorAll("[data-sub]").forEach(function (b) { b.setAttribute("aria-pressed", has(b.getAttribute("data-sub"))); });
        el.querySelectorAll(".tp-card").forEach(function (cd) {
          var cs = cd.getAttribute("data-grp").split(" "), on = cs.filter(has).length;
          cd.classList.toggle("tp-some", on > 0);
          cd.querySelector(".tp-all").setAttribute("aria-pressed", on === cs.length);
          cd.querySelector(".tp-of").textContent = on ? on + " of " + cs.length + " picked" : cs.length + (cs.length === 1 ? " sub topic" : " sub topics");
        });
        var picked = tpSetup.subs.filter(function (c) { return order.indexOf(c) >= 0; });
        var total = picked.reduce(function (a, c) { return a + (+counts[c] || 0); }, 0);
        el.querySelector("#tpsumt").innerHTML = picked.length
          ? "<b>" + picked.length + (picked.length === 1 ? " sub topic" : " sub topics") + " picked</b>" + (tpCounts[kind] ? ", " + total + (isDraw ? " words" : " questions") : "")
          : '<span class="gm">Nothing picked yet. Tick topics below.</span>';
        el.querySelector("#tpclear").hidden = !picked.length;
      }
      function save() { put(tpKey, tpSetup); sync(); changed(); }
      el.querySelectorAll("[data-sub]").forEach(function (b) { b.onclick = function () {
        var c = b.getAttribute("data-sub"), i = tpSetup.subs.indexOf(c);
        if (i >= 0) tpSetup.subs.splice(i, 1); else tpSetup.subs.push(c);
        save(); }; });
      el.querySelectorAll("[data-many]").forEach(function (b) { b.onclick = function () {
        var cs = b.getAttribute("data-many").split(" "), all = cs.every(has);
        tpSetup.subs = tpSetup.subs.filter(function (c) { return cs.indexOf(c) < 0; });
        if (!all) tpSetup.subs = tpSetup.subs.concat(cs);
        save(); }; });
      el.querySelector("#tpclear").onclick = function () { tpSetup.subs = []; save(); var t = el.querySelector(".tp-tab[aria-selected=true]") || el.querySelector(".tp-chip"); if (t) t.focus({ preventScroll: true }); };
      // Switching course clears the picks (no mixing). If something is picked, ask first.
      var ask = el.querySelector("#tpask");
      function go(t) { tpSetup.tab = t; tpSetup.subs = []; put(tpKey, tpSetup); mountTopics(TOPICS, isDraw, changed); changed();
        var f = el.querySelector('.tp-tab[aria-selected=true]'); if (f) f.focus({ preventScroll: true }); }
      el.querySelectorAll("[data-tab]").forEach(function (b) { b.onclick = function () {
        var t = b.getAttribute("data-tab"); if (t === tab) { ask.hidden = true; return; }
        if (!tpSetup.subs.length) { go(t); return; }
        ask.innerHTML = "<span>Switch to " + (t === "ks3" ? "KS3" : "GCSE") + "? A game uses one course, so your " +
          (tab === "ks3" ? "KS3" : "GCSE") + (tpSetup.subs.length === 1 ? " pick" : " picks") + " will be cleared.</span>" +
          '<span class="tp-askb"><button type="button" class="gbtn g-small" id="tpyes">Switch</button><button type="button" class="gbtn g-ghost g-small" id="tpno">Keep ' + (tab === "ks3" ? "KS3" : "GCSE") + "</button></span>";
        ask.hidden = false;
        ask.querySelector("#tpyes").onclick = function () { go(t); };
        ask.querySelector("#tpno").onclick = function () { ask.hidden = true; };
        ask.querySelector("#tpyes").focus({ preventScroll: true });
      }; });
      sync();
      // Question (or word) counts arrive once the bank has loaded
      if (!tpCounts[kind]) (isDraw ? drawWords() : bank()).then(function (b) {
        var c = tpCounts[kind] = {}; Object.keys(b).forEach(function (k) { if (Array.isArray(b[k])) c[k] = b[k].length; });
        if (document.getElementById("tpick") === el) sync();
      });
    }

  // =================================================================================
  // STUDENT
  // =================================================================================
  function student() {
    var game = null;   // LocalGame when practising
    var user = get("mbz-user");
    var signedIn = !!(token() && user);

    var urlCodeUsed = false;
    // One "Play on your own" tile: a link, a button (attrs given) or a "Coming soon" card
    function soloTile(s, attrs) {
      var C = window.MBZ_CARDS, soon = !s[0] && !attrs, has = C && C.has(s[4]);
      var inner = '<span class="g-tart">' + (has ? C.art(s[4]) : '<span class="g-dpi">' + s[1] + "</span>") + '</span><span class="g-ttext"><span class="g-tkind">' + esc(soon ? "Coming soon" : s[5] || "") + '</span><b class="g-tname">' + esc(s[2]) +
        '</b><span class="g-tline">' + esc(s[3]) + "</span>" + (has ? '<span class="sr-only">' + C.steps(s[4]) + "</span>" : "") + "</span>" +
        '<span class="g-go" aria-hidden="true">' + (soon ? "Coming soon" : "Play") + "</span>";
      var cls = 'class="g-tile g-s-' + esc(s[4]) + (soon ? " g-soon" : "") + '"';
      return attrs ? "<button " + cls + " " + attrs + ">" + inner + "</button>" : soon ? "<div " + cls + ' tabindex="0">' + inner + "</div>" : "<a " + cls + ' href="' + esc(s[0]) + '">' + inner + "</a>";
    }
    function joinScreen(msg) {
      stopPolling(); game = null; reportState = null; theme(null); lastKey = "";   // so a second game's lobby always shows, even with the same name
      var topics = (CFG.topics || []).map(function (t) { return '<option value="' + esc(t.subs.join(",")) + '">' + esc(t.code + " " + t.name) + "</option>"; }).join("");
      // Play screen (Zack, 2026-12-06, idea 1): one big code box in the middle, Host button under it, practice below.
      // The six boxes are drawn from one real input laid over them, so typing, pasting and phones all just work.
      var boxes = ""; for (var bi = 0; bi < 6; bi++) boxes += '<span class="g-cbox"></span>';
      var pad = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 11h.01"/></svg>';
      draw('<div class="g-play">' +
        (API ? '<form class="gcard g-joincard" id="joinform">' +
            '<div class="g-joinico">' + pad + "</div>" +
            '<label for="code" class="g-big">Join your teacher\'s game</label>' +
            '<p class="gm">Type the 6 numbers on the board</p>' +
            '<div class="g-code">' + boxes + '<input id="code" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required aria-describedby="joinmsg"></div>' +
            '<button class="gbtn g-joinbtn" type="submit">Join game</button><p id="joinmsg" role="status">' + esc(msg || "") + "</p>" +
            "</form>"
          : "") +
        // Games to play on your own: a list of rows, picture + name + Play (Zack picked layout B, 2026-12-10), scenes from assets/gamecards.js.
        // CFG.solo from SOLO_GAMES in build.py: [link, icon, name, short line, scene id, label]; no link = "Coming soon".
        // Bug Hunt practice uses the Host screen's Bug Hunt scene; its tile opens the topic picker under the tiles.
        '<section class="g-solo" aria-labelledby="g-solo-h"><h2 id="g-solo-h" class="g-soloh">Play on your own</h2><div class="g-pick g-solot">' +
          soloTile(["", "", "Bug Hunt", "Zap the 404 bug with 10 questions.", "bughunt", "Quiz"], 'type="button" id="bhtile" aria-expanded="false" aria-controls="practice"') +
          (CFG.solo || []).filter(function (s) { return s[0]; }).map(function (s) { return soloTile(s); }).join("") +
          (CFG.solo || []).filter(function (s) { return !s[0]; }).map(function (s) { return soloTile(s); }).join("") +
        "</div>" +
        '<form id="practice" class="gcard g-practice" hidden style="flex-direction:column;gap:10px">' +
        '<b>Bug Hunt practice</b><p class="gm" style="margin:0">Practice on your own. Nothing is saved.</p>' +
        '<label for="ptopic">Topic</label><select id="ptopic" style="font:inherit;padding:8px;border-radius:10px;max-width:100%"><option value="all">All topics</option>' + topics + "</select>" +
        '<div><button class="gbtn" type="submit">' + ICO.play + "Start practice</button></div></form>" +
          "</section></div>");
      var jf = document.getElementById("joinform");
      if (jf) {
        var inp = document.getElementById("code");
        var cb = jf.querySelectorAll(".g-cbox");
        function showCode() {
          inp.value = inp.value.replace(/\D/g, "").slice(0, 6);
          [].forEach.call(cb, function (x, i) { x.textContent = inp.value[i] || ""; x.classList.toggle("on", i === Math.min(inp.value.length, 5) && document.activeElement === inp); });
        }
        // All 6 numbers typed: join straight away (one less button to find)
        inp.addEventListener("input", function () { showCode(); if (inp.value.length === 6 && !jf.getAttribute("data-busy")) jf.requestSubmit(); }); inp.addEventListener("focus", showCode); inp.addEventListener("blur", showCode);
        jf.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var code = inp.value;
          if (!/^\d{6}$/.test(code)) { document.getElementById("joinmsg").textContent = errText("bad_code"); return; }
          jf.setAttribute("data-busy", "1"); setTimeout(function () { jf.removeAttribute("data-busy"); }, 1500);
          document.getElementById("joinmsg").textContent = "Joining...";
          (token() ? Promise.resolve({ _status: 200 }) : call("/game/guest", {}).then(function (g) {
            if (g._status === 200) put("mbz-guest", g.token);
            return g;
          })).then(function (g) {
            if (g._status !== 200) return { _status: 401, error: g.error === "guests_off" ? "sign_in_first" : g.error };
            return call("/game/names", { code: code });
          }).then(function (r) {
            if (r._status !== 200) return r;
            CREW = r.crew || []; CREW_KIND = r.kind || "people";
            // The teacher switched on typed names: ask for one first (nameScreen joins)
            if (r.typed) return { typed: true };
            return call("/game/join", { code: code });
          }).then(function (r) {
            if (r.typed) { nameScreen(code); return; }
            if (r._status === 200) joined(code);
            else if (r.error === "removed_rename") nameScreen(code, errText(r.error));
            else if (r.error === "sign_in_first") signInFirst(code);
            else document.getElementById("joinmsg").textContent = errText(r.error);
          }).catch(function () { document.getElementById("joinmsg").textContent = "Can't reach the game server. Check the internet connection."; });
        });
        inp.focus();
        // A join link from the board (/play/?code=123456) fills the code in and goes straight on
        var fromLink = !urlCodeUsed && /^\d{6}$/.test(new URLSearchParams(location.search).get("code") || "");
        if (fromLink) { urlCodeUsed = true; inp.value = new URLSearchParams(location.search).get("code"); showCode(); history.replaceState(null, "", location.pathname); jf.requestSubmit(); }
      }
      var bht = document.getElementById("bhtile"), pf = document.getElementById("practice");
      bht.onclick = function () { var open = pf.hidden; pf.hidden = !open; pf.style.display = open ? "flex" : ""; bht.setAttribute("aria-expanded", open ? "true" : "false"); if (open) { pf.scrollIntoView({ block: "nearest", behavior: "smooth" }); document.getElementById("ptopic").focus(); } };
      if (window.MBZ_CARDS) window.MBZ_CARDS.wire(root);
      document.getElementById("practice").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var v = document.getElementById("ptopic").value;
        bank().then(function (b) {
          var subs = v === "all" ? Object.keys(b).filter(function (k) { return k[0] !== "_"; }) : v.split(",");
          game = LocalGame(pickQuestions(b, subs, 10));
          refreshLocal();
        });
      });
    }
    function joined(code) { myCode = code; put("mbz-game", { code: code, at: Date.now() }); lastKey = ""; startPolling(code, onState); }
    // Typed names (teacher switch): type a name, or take a random one. The server checks it (names.mjs).
    var myCode = null;
    function nameScreen(code, msg) {
      stopPolling(); theme(null); lastKey = ""; myCode = code;
      draw('<div class="g-play"><form class="gcard g-joincard g-namecard" id="nameform">' +
        '<div class="g-joinico">' + ICO.person + "</div>" +
        '<label for="gname" class="g-big">What\'s your name?</label>' +
        '<p class="gm">Your first name, or a nickname. Letters only.</p>' +
        '<input id="gname" class="g-nameinp" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" required aria-describedby="namemsg">' +
        '<button class="gbtn g-joinbtn" type="submit">' + ICO.play + "Join game</button>" +
        '<button class="gbtn g-ghost g-small" type="button" id="randname">Give me a random name</button>' +
        '<p id="namemsg" role="status" class="g-pickmsg">' + esc(msg || "") + "</p>" +
        '<p class="gm g-small">Kind names only. Rude names are blocked, and your teacher can remove you.</p></form></div>');
      var f = document.getElementById("nameform"), inp = document.getElementById("gname"), m = document.getElementById("namemsg");
      function go(body) {
        m.textContent = "Joining...";
        call("/game/join", Object.assign({ code: code }, body)).then(function (r) {
          if (r._status === 200) joined(code);
          else if (r.error === "removed" || r.error === "game_over" || r.error === "no_game") joinScreen(errText(r.error));
          else { m.textContent = errText(r.error); inp.focus(); inp.select(); }
        }).catch(function () { m.textContent = "Can't reach the game server. Check the internet connection."; });
      }
      f.addEventListener("submit", function (ev) { ev.preventDefault(); go({ name: inp.value }); });
      document.getElementById("randname").onclick = function () { go({ random: true }); };
      inp.focus();
    }
    function signInFirst(code) {
      var m = document.getElementById("joinmsg");
      m.innerHTML = esc(errText("sign_in_first")) + '<br><a class="gbtn" style="margin-top:10px" href="/account/?back=' + encodeURIComponent("/play/?code=" + code) + '">Sign in, then join</a>';
    }
    // The characters to pick from (the server's list, backend/api/crew.mjs), fetched once per game
    // Guests pick a robot, signed-in pupils a person (kind from the server, 2026-12-12)
    var CREW = null, crewP = null, CREW_KIND = "people";
    function needCrew(code, then) {
      if (CREW) return then();
      if (!crewP) crewP = call("/game/names", { code: code }).then(function (r) { if (r._status === 200) { CREW = r.crew || []; CREW_KIND = r.kind || "people"; } crewP = null; then(); }, function () { crewP = null; });
    }
    // The You bar: your character and name, kept at the top of every game screen so you know who you are
    function youBar(s) {
      var el = root.querySelector(".g-you"), me = s && s.me;
      if (!me || !me.nick || s.phase === "lobby" || s.practice) { if (el) el.remove(); return; }
      var html = '<span class="g-youface">' + (me.look && typeof me.look === "object" && window.MBZA ? window.MBZA.svg(window.MBZA.CROP.head, me.look) : face(me)) + '</span><span>You are <b>' + esc(me.nick) + "</b></span>";
      if (!el) { el = document.createElement("p"); el.className = "g-you"; root.insertBefore(el, root.firstChild); }
      if (el.getAttribute("data-h") !== html) { el.innerHTML = html; el.setAttribute("data-h", html); if (window.MBZFX) MBZFX.flame(); tidyPlay(); }
    }
    // Lobby: pick a character. One of each per game; ones other players have are locked.
    var picking = false, pickMsg = "";
    function pickLeft(s) { var c = s.crew || {}; return c.ends ? Math.max(0, (c.ends - (Date.now() + (s.offset || 0))) / 1000) : null; }
    function pickTick(s) {
      var t = pickLeft(s), c = s.crew || {}, bar = root.querySelector(".g-picktime .timer i"), txt = root.querySelector("#picktl");
      if (t == null || !txt) return;
      if (bar) bar.style.width = Math.min(100, 100 * t / Math.max(1, c.secs || 60)) + "%";
      txt.innerHTML = t > 0 ? (c.mine == null ? "Pick before the time runs out: <b class=\"tabnum\">" : "The game starts in <b class=\"tabnum\">") + mmss(t) + "</b>"
        : c.mine == null ? "Time's up! You'll get a character now." : "Time's up! Starting...";
    }
    function pickScreen(s) {
      if (!CREW) { needCrew(poll.code, function () { lastKey = ""; if (poll.last) onState(poll.last); }); draw('<p class="gm">Loading the characters...</p>'); return; }
      var c = s.crew || { taken: [], mine: null }, mine = s.me || {}, taken = {};
      (c.taken || []).forEach(function (i) { taken[i] = 1; });
      var t = pickLeft(s);
      // Class race: after the character comes a car or motorbike (race.js ridesHTML, /game/ride)
      var rideStep = s.mode === "race" && s.rides && c.mine != null && !pickChar && window.MBZ_RACE && window.MBZ_TK;
      var BOTN = { bit: "Bitbot", round: "Roundbot", tri: "Tribot" };
      var grid = CREW.map(function (look, i) {
        if (!!(look && look.bot) !== (CREW_KIND === "robots")) return "";
        var mineHere = c.mine === i, lock = taken[i] && !mineHere;
        return '<button type="button" class="g-crew" data-c="' + i + '" aria-pressed="' + mineHere + '"' + (lock ? " disabled" : "") +
          ' aria-label="' + (look.bot ? look.name + " " + BOTN[look.bot] : "Character " + (i + 1)) + (mineHere ? ", yours" : lock ? ", taken" : "") + '">' + bodySVG(look) + (lock ? LOCK : "") + "</button>";
      }).join("");
      draw('<div class="g-pickhead gcard">' +
          '<span class="g-pickme">' + (c.mine != null ? bodySVG(CREW[c.mine]) : '<span class="g-q" aria-hidden="true">?</span>') + "</span>" +
          '<div><p class="g-lbl">You are</p><p class="g-namebig">' + esc(mine.nick || "") + "</p>" +
          '<p class="gm g-small">' + (c.mine != null ? "Good pick! You can swap until the game starts." : CREW_KIND === "robots" ? "Pick your robot below." : "Pick your character below.") + "</p></div></div>" +
        (t != null ? '<div class="g-picktime"><div class="timer" aria-hidden="true"><i></i></div><p class="gm" id="picktl" role="status"></p></div>'
                   : '<p class="gm">Look at the board. Your teacher starts the game soon. ' + s.players + " player" + (s.players === 1 ? "" : "s") + " so far.</p>") +
        '<p role="status" class="g-pickmsg">' + esc(pickMsg) + "</p>" +
        (rideStep ? '<p class="g-big">Now pick your ride</p><p class="gm g-small">Every car and bike is just as fast: typing decides who wins. <button type="button" class="gbtn g-ghost g-small" id="rideback">Change character</button></p>' + window.MBZ_RACE.ridesHTML(s, esc)
                  : '<div class="g-crewgrid" role="group" aria-label="Characters">' + grid + "</div>") +
        (s.mode === "draw" ? '<label class="g-row gcard" style="cursor:pointer"><input type="checkbox" id="nodraw"' + (mine.nodraw ? " checked" : "") + "> I'd rather not draw (I'll just guess)</label>" : ""));
      pickTick(s);
      if (window.MBZFX) MBZFX.picks(root, c.mine, c.taken);
      root.querySelectorAll("[data-c]").forEach(function (b) { b.onclick = function () {
        var i = +b.getAttribute("data-c");
        if (i === c.mine && pickChar) { pickChar = false; lastKey = ""; onState(s); return; }
        if (picking || i === c.mine) return;
        picking = true; pickMsg = "";
        call("/game/pick", { code: poll.code, c: i }).then(function (r) {
          picking = false; pickMsg = r._status === 200 ? "" : errText(r.error); lastKey = ""; if (r._status === 200) pickChar = false; refresh(onState);
        }, function () { picking = false; pickMsg = "Can't reach the game server. Try again."; lastKey = ""; if (poll.last) onState(poll.last); });
      }; });
      var nd = document.getElementById("nodraw");
      if (nd) nd.onchange = function () { call("/game/nodraw", { code: poll.code, on: nd.checked }); };
      var rb = document.getElementById("rideback");
      if (rb) rb.onclick = function () { pickChar = true; lastKey = ""; onState(s); };
      root.querySelectorAll("[data-ride]").forEach(function (b) { b.onclick = function () {
        var i = +b.getAttribute("data-ride");
        if (picking || (s.rides && s.rides.mine === i)) return;
        picking = true; pickMsg = "";
        call("/game/ride", { code: poll.code, r: i }).then(function (r) {
          picking = false; pickMsg = r._status === 200 ? "" : errText(r.error); lastKey = ""; refresh(onState);
        }, function () { picking = false; pickMsg = "Can't reach the game server. Try again."; lastKey = ""; if (poll.last) onState(poll.last); });
      }; });
    }
    var pickChar = false;   // Class race: the pupil went back from the rides to change character
    function refreshLocal() { game.state().then(function (s) { onState(s); }); }

    // Stop looking up answers (Zack, 2026-12-09). The teacher's switches arrive as s.guard (games.mjs cleanGuard):
    //   pen   seconds a pupil can't answer after leaving the game (other tab or app, Google Lens) or right-clicking
    //   blur  the question and answers blur while the mouse is away from them
    //   hover the question and answers only show while the mouse is on them
    //   copy  no highlighting, copying, dragging or right-click menu in the game
    // Pupils' screens only (this is student()); the teacher's board never gets any of it. Classes go on #game, so they
    // stay through redraws. A browser can't stop a phone photo of the screen.
    var G = { g: null, until: 0, timer: 0, card: null };
    function gKey() { return "mbz-wait-" + (poll.code || myCode || ""); }
    function guardSet(s) {
      var g = !s.practice && s.guard && s.phase !== "lobby" && s.phase !== "done" ? s.guard : null;
      G.g = g;
      root.classList.toggle("g-nocopy", !!(g && g.copy));
      root.classList.toggle("g-qguard", !!(g && (g.blur || g.hover)));
      root.classList.toggle("g-qhide", !!(g && g.hover));
      fsGate();
      if (!g) { root.classList.remove("g-qout"); unlock(); return; }
      if (!G.until) { try { var u = +sessionStorage.getItem(gKey()); if (u > Date.now()) lockUntil(u); } catch (e) {} }   // a reload doesn't skip the wait
      if (G.lastX == null) root.classList.add("g-qout"); else gZone(G.lastX, G.lastY);
    }
    // Full screen only (teacher switch guard.full, Zack 2026-12-09): until the pupil goes full screen the game is blurred
    // and can't be clicked or played with keys, and a card asks them to go full screen. Leaving full screen counts as
    // leaving the game (penalty: the teacher's wait and 0 points rules). Browsers without full screen (iPhone) are let off.
    // Some school computers block full screen (settings or a monitoring app): the browser says no, or goes full screen
    // and straight back out. Then the pupil is let off on this computer instead of being stuck behind the card, and that
    // quick exit isn't counted as leaving the game (Zack 2026-12-10: button "did nothing", pupils got strikes).
    var FS = { card: null, blocked: false, at: 0 };
    try { FS.blocked = sessionStorage.getItem("mbz-fs-blocked") === "1"; } catch (e) {}
    function canFs() { return !!(root.requestFullscreen && document.fullscreenEnabled !== false) && !FS.blocked; }
    function fsBlocked() {
      if (FS.blocked) return;
      FS.blocked = true;
      try { sessionStorage.setItem("mbz-fs-blocked", "1"); } catch (e) {}
      fsGate();
      toast("This computer won't go full screen, so you can play without it.");
    }
    function goFs() {
      FS.at = Date.now();
      var p;
      try { p = root.requestFullscreen(); } catch (e) { fsBlocked(); return; }
      if (p && p.catch) p.catch(fsBlocked);
      setTimeout(function () { if (document.fullscreenElement !== root) fsBlocked(); }, 1500);
    }
    function fsGate() {
      // Waits until the How to play slides have gone, so only one message shows at a time (game test 2026-12-12)
      var need = !!(G.g && G.g.full && canFs() && document.fullscreenElement !== root) && !root.querySelector(":scope > .g-intro");
      root.classList.toggle("g-nofs", need);
      if (!need) { if (FS.card) FS.card.hidden = true; return; }
      if (!FS.card) {
        FS.card = document.createElement("div"); FS.card.className = "g-fsgate"; FS.card.setAttribute("role", "dialog"); FS.card.setAttribute("aria-label", "Go full screen to play");
        FS.card.innerHTML = '<p class="g-fsgate-t">' + ICO.full + "Go full screen to play</p><p>Your teacher has set this game to full screen only.</p>" +
          '<button type="button" class="gbtn">' + ICO.full + "Go full screen</button><p class=\"gm g-small\">Leaving full screen counts as leaving the game.</p>";
        FS.card.querySelector("button").onclick = goFs;
        document.body.appendChild(FS.card);
      }
      FS.card.hidden = false;
    }
    document.addEventListener("fullscreenchange", function () {
      var left = G.g && G.g.full && !document.fullscreenElement;
      if (left && FS.at && Date.now() - FS.at < 1500) { fsBlocked(); left = false; }   // thrown straight back out
      fsGate();
      if (left) penalty();
      // The wait card has to sit inside whatever is full screen, or it can't be seen
      if (G.card && !G.card.hidden) { var h = document.fullscreenElement || document.body; if (G.card.parentNode !== h) h.appendChild(G.card); }
    });
    // While blurred, no answering with keys or moving in the platform games
    window.addEventListener("keydown", function (ev) {
      if (root.classList.contains("g-nofs") && !(ev.target.closest && ev.target.closest(".g-fsgate"))) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true);
    // The question area: the question text and the answers, plus a little room around them
    function gZone(x, y) {
      G.lastX = x; G.lastY = y;
      if (!G.g || !(G.g.blur || G.g.hover)) return;
      var els = root.querySelectorAll(".g-qt, .ans"), inside = false, pad = 30;
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (r.width && x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad) { inside = true; break; }
      }
      if (els.length === 2) {   // the gap between the question and the answers counts as inside too
        var a = els[0].getBoundingClientRect(), b = els[1].getBoundingClientRect();
        if (x > Math.min(a.left, b.left) - pad && x < Math.max(a.right, b.right) + pad && y > Math.min(a.top, b.top) - pad && y < Math.max(a.bottom, b.bottom) + pad) inside = true;
      }
      root.classList.toggle("g-qout", !inside);
    }
    document.addEventListener("mousemove", function (ev) { gZone(ev.clientX, ev.clientY); });
    document.addEventListener("mouseout", function (ev) { if (!ev.relatedTarget && G.g) { G.lastX = -1; G.lastY = -1; root.classList.add("g-qout"); } });
    function lockUntil(t) {
      G.until = Math.max(G.until, t);
      try { sessionStorage.setItem(gKey(), String(G.until)); } catch (e) {}
      root.classList.add("g-locked");
      if (!G.card) {
        G.card = document.createElement("div");
        G.card.className = "g-pause"; G.card.setAttribute("role", "status");
        G.card.innerHTML = '<p class="g-pause-t">Paused for a moment</p><p class="g-pause-n tabnum"></p>' +
          '<p>You left the game or right-clicked, so answering is paused. Stay on this page to keep going.</p><p class="g-pause-z" hidden><b>Your next answer scores 0 points.</b></p><p class="g-pause-k" hidden></p>';
      }
      G.card.querySelector(".g-pause-z").hidden = !G.zeroNote;
      var holder = document.fullscreenElement || document.body;
      if (G.card.parentNode !== holder) holder.appendChild(G.card);
      G.card.hidden = false;
      clearInterval(G.timer);
      var tick = function () {
        var left = Math.ceil((G.until - Date.now()) / 1000);
        if (left <= 0) { unlock(); return; }
        G.card.querySelector(".g-pause-n").textContent = left + (left === 1 ? " second" : " seconds");
      };
      tick(); G.timer = setInterval(tick, 250);
    }
    function unlock() {
      clearInterval(G.timer); G.until = 0; root.classList.remove("g-locked");
      try { sessionStorage.removeItem(gKey()); } catch (e) {}
      if (G.card) G.card.hidden = true;
    }
    // Reloading the page (F5) or closing it isn't leaving the game, so it never counts
    var unloading = false;
    window.addEventListener("beforeunload", function () { unloading = true; });
    window.addEventListener("pagehide", function () { unloading = true; });
    function penalty() {
      if (!G.g || unloading) return;
      if (G.g.zero) { SKIP.zero = true; G.zeroNote = true; }
      if (G.g.pen > 0 || G.g.zero || G.g.kick) lockUntil(Date.now() + Math.max(G.g.pen, G.g.zero || G.g.kick ? 3 : 0) * 1000);
      if (G.g.kick) strike();
    }
    // Remove after leaving N times (teacher switch guard.kick): one strike per time away (switching tab fires blur
    // and visibilitychange together, so strikes less than 2 seconds apart count once). The server takes them out.
    function strike() {
      var now = Date.now(), code = poll.code || myCode;
      if (!code || now - (G.lastStrike || 0) < 2000) return;
      G.lastStrike = now;
      call("/game/strike", { code: code }).then(function (r) {
        if (!r || !r.ok) return;
        if (r.out) { unlock(); stopPolling(); var yb = root.querySelector(".g-you"); if (yb) yb.remove(); put("mbz-game", null); guardSet({}); joinScreen("You left the game " + r.max + " times, so you are out of this game."); return; }
        var w = G.card && G.card.querySelector(".g-pause-k");
        if (w) { w.hidden = false; w.textContent = "You have left the game " + r.strikes + " of " + r.max + " times. At " + r.max + " you are out of the game."; }
      });
    }
    window.addEventListener("blur", penalty);
    document.addEventListener("visibilitychange", function () { if (document.hidden) penalty(); });
    // A long press on a touch screen or with a pen (drawing, "Hold to see my word") also fires contextmenu: that isn't
    // a right-click, so it never counts. Neither does a right-click on the drawing board (nothing to look up there).
    var lastPtr = { type: "", at: 0 };
    document.addEventListener("pointerdown", function (ev) { lastPtr = { type: ev.pointerType, at: Date.now() }; }, true);
    document.addEventListener("contextmenu", function (ev) {
      if (!G.g) return;
      if (G.g.copy) ev.preventDefault();
      var pt = ev.pointerType || (Date.now() - lastPtr.at < 2000 ? lastPtr.type : "");
      if (pt === "touch" || pt === "pen") return;
      if (ev.target.closest && ev.target.closest("canvas, #board, .g-hold, [aria-pressed]")) return;
      penalty();
    });
    ["copy", "cut", "dragstart", "selectstart"].forEach(function (k) {
      document.addEventListener(k, function (ev) { if (G.g && G.g.copy && !(ev.target.closest && ev.target.closest("input,textarea"))) ev.preventDefault(); });
    });
    // While paused, answers can't be clicked or picked with the 1 to 4 keys (moving in the platform games still works)
    window.addEventListener("keydown", function (ev) { if (G.until && /^[1-4]$/.test(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
    window.addEventListener("click", function (ev) { if (G.until && !QC.forcing && ev.target.closest && ev.target.closest(".ans")) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
    // Time to answer each question (teacher's setting guard.qsecs, own-pace games only). A bar above the answers
    // runs down; it pauses while answering is paused. At zero the question counts as no answer (wrong, no points)
    // and the game moves on as it does after a wrong answer.
    var QC = { key: "", ends: 0, done: false, el: null, last: 0, forcing: false };
    function qClock() {
      var s = poll.last, secs = G.g && G.g.qsecs, now = Date.now();
      var teacherLed = s && (s.pace === "teacher" || s.phase === "question");
      var ans = secs && !teacherLed ? root.querySelector(".ans") : null;
      var btn = ans && ans.querySelector("button[data-i]:not([disabled])");
      if (G.until && QC.ends) QC.ends += now - (QC.last || now);
      QC.last = now;
      if (QC.timedOut) root.querySelectorAll(".ans .g-picked").forEach(function (e) { e.classList.remove("g-picked"); });   // they didn't pick it
      if (!btn) { if (QC.el) { QC.el.remove(); QC.el = null; } return; }
      var qt = root.querySelector(".g-qt"), key = (s && s.n) + "|" + (qt ? qt.textContent : ans.textContent);
      if (key !== QC.key) {
        var start = s && s.startAt ? s.startAt - (s.offset || 0) : now;
        QC.key = key; QC.done = false; QC.timedOut = false; QC.ends = Math.max(now, start) + secs * 1000;
      }
      if (!QC.el || !QC.el.isConnected || QC.el.nextSibling !== ans) {
        if (QC.el) QC.el.remove();
        QC.el = document.createElement("div"); QC.el.className = "g-qclock";
        QC.el.innerHTML = '<span class="g-qclock-bar"><i></i></span><span class="g-qclock-n tabnum" aria-hidden="true"></span>';
        ans.parentNode.insertBefore(QC.el, ans);
      }
      var left = Math.max(0, (QC.ends - now) / 1000);
      QC.el.querySelector("i").style.width = (100 * left / secs) + "%";
      QC.el.querySelector(".g-qclock-n").textContent = Math.ceil(left) + "s";
      QC.el.classList.toggle("g-low", left <= 5);
      if (left <= 0 && !QC.done && !G.until) {
        QC.done = true; QC.timedOut = true; SKIP.next = true; QC.forcing = true;
        try { btn.click(); } finally { QC.forcing = false; }
        toast("Time's up. No points for that one.");
      }
    }
    setInterval(qClock, 200);
    SKIP.onZero = function () { G.zeroNote = false; toast("0 points for that one, because you left the game."); };
    function toast(t) {
      [].forEach.call(document.querySelectorAll(".g-toast"), function (o) { o.remove(); });   // one message at a time
      var el = document.createElement("div"); el.className = "g-toast"; el.setAttribute("role", "status"); el.textContent = t;
      (document.fullscreenElement || document.body).appendChild(el);
      setTimeout(function () { el.remove(); }, 2600);
    }

    var lastKey = "", fbShowing = false, pupilPhase = null;
    function onState(s, prev, err) {
      if (err === "removed_rename" && (myCode || poll.code)) { put("mbz-game", null); nameScreen(myCode || poll.code, errText(err)); return; }
      if (err) { put("mbz-game", null); guardSet({}); joinScreen(errText(err)); return; }
      theme(s);
      guardSet(s);
      reportState = s;   // for the Report pop-up
      // Live lessons (lesson.mjs): the lobby is here; once the teacher starts, the lesson page takes over
      if (s.mode === "lesson" && s.phase !== "lobby" && s.joined && s.settings && /^\/teach\/lessons\//.test(s.settings.url)) { window.mbzGoing = true; location.href = s.settings.url + "?live=" + s.code; return; }
      ME = s.me && !s.practice ? s.me.nick : null;
      var was = pupilPhase; pupilPhase = s.phase;
      if (window.MBZFX && !s.practice) {
        MBZFX.role("pupil");
        if (s.phase === "lobby" && was !== "lobby") MBZFX.reset();
        if (was === "lobby" && s.phase !== "lobby" && s.phase !== "done") { if (s.mode === "race") MBZFX.countdown(goIn(s)); else intro(s, false); }
        if (was !== "done" && s.phase === "done" && !root.querySelector(".fx-pdwrap")) setTimeout(function () { MBZFX.finale(root, false, s); }, 60);
      }
      youBar(s);
      var M = modeOf(s);
      if (s.phase === "lobby" && !s.practice) {
        var pk = ["lobby", (s.crew && s.crew.taken || []).slice().sort().join(), s.crew && s.crew.mine, s.rides ? (s.rides.taken || []).join() + "/" + s.rides.mine : "", pickChar, s.crew && s.crew.ends, s.players, s.me && s.me.nick, s.me && s.me.nodraw, pickMsg, !!CREW].join("|");
        if (pk !== lastKey) { lastKey = pk; pickScreen(s); } else pickTick(s);
        return;
      }
      if (M && s.phase !== "lobby") {
        M.student(s, helpers({ refresh: function () { refresh(onState); }, back: function () { M.reset(); joinScreen(); } }));
        return;
      }
      if (s.pace === "self" && s.phase === "live") { selfPaced(s); return; }
      // Only redraw when something changed, so buttons don't flicker
      var key = [s.phase, s.qi, s.myChoice, s.phase === "lobby" ? s.players + (s.me ? s.me.nick : "") : "", s.boss && s.boss.hp].join("|");
      var tl = timeLeft(s);
      if (key === lastKey && !s.practice) { tickTimer(s); return; }
      lastKey = key;
      var mine = s.me || {};
      var bugMini = s.practice ? '<div class="bugwrap">' + bugSVG("g-small") + hpBar(s.boss) + "</div>" : "";
      if (s.phase === "lobby") {
        draw('<div class="bugwrap" style="margin:auto;text-align:center;gap:14px">' + (modeOf(s) && modeOf(s).art() ? modeOf(s).art() : bugSVG()) +
          '<p class="g-big">You\'re in, ' + esc(mine.nick || "") + "!</p>" + "<p class=\"gm\">Look at the board. The game starts soon. " + s.players + " player" + (s.players === 1 ? "" : "s") + " so far.</p>" +
          (s.mode === "draw" ? '<label class="g-row gcard" style="cursor:pointer"><input type="checkbox" id="nodraw"' + (mine.nodraw ? " checked" : "") + "> I'd rather not draw (I'll just guess)</label>" : "") + "</div>");
        var nd = document.getElementById("nodraw");
        if (nd) nd.onchange = function () { call("/game/nodraw", { code: poll.code, on: nd.checked }); };
      } else if (s.phase === "question") {
        var answered = s.myChoice !== undefined;
        draw('<div class="spread"><span class="pill">Question ' + (s.qi + 1) + " of " + s.nq + "</span>" +
          '<span class="pill tabnum">' + face(mine) + (mine.zaps || 0) + " zap" + (mine.zaps === 1 ? "" : "s") + "</span></div>" +
          (tl != null ? '<div class="timer" aria-hidden="true"><i style="width:' + (100 * tl / s.settings.timer) + '%"></i></div>' : "") +
          bugMini +
          '<p class="g-big g-qt" id="qtext">' + esc(s.q.q) + "</p>" +
          '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speaker + "Read aloud</button></div>" +
          (answered ? answersHTML(s.q, { picked: s.myChoice }) + '<p class="gcard" role="status">Answer locked in. Look at the board.</p>'
                    : answersHTML(s.q, { buttons: true }) + '<p class="gm g-small">Click an answer, or press 1, 2, 3 or 4.</p>'));
        document.getElementById("say").onclick = function () { speak(s.q); };
        root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () { choose(s, +b.getAttribute("data-i")); }; });
      } else if (s.phase === "reveal") {
        var ok = s.myChoice === s.q.c, none = s.myChoice === undefined;
        draw('<div class="spread"><span class="pill">Question ' + (s.qi + 1) + " of " + s.nq + "</span>" +
          '<span class="pill tabnum">' + face(mine) + (mine.zaps || 0) + " zap" + (mine.zaps === 1 ? "" : "s") + "</span></div>" +
          bugMini + '<p class="g-big g-qt">' + esc(s.q.q) + "</p>" + answersHTML(s.q, { right: s.q.c, picked: s.myChoice }) +
          '<div class="g-fb ' + (ok ? "g-ok" : "g-no") + '" role="status"><b>' + (ok ? (mine.run && mine.run % 3 === 0 ? "Right! Power zap: 3 in a row" : "Right! You zapped the bug.") : none ? "Out of time." : "Not this time.") + "</b>" +
          esc(s.q.why) + "</div>" +
          (s.practice ? '<div><button class="gbtn" id="nx" type="button">Next question</button></div>' : '<p class="gm">Waiting for the next question.</p>'));
        if (ok && window.MBZFX) MBZFX.squash(root.querySelector(".ans .g-picked"), bugSVG(""));
        var nx = document.getElementById("nx");
        if (nx) { nx.onclick = function () { game.next().then(refreshLocal); }; nx.focus(); }
      } else if (s.phase === "done") {
        put("mbz-game", null);
        stopPolling();
        // XP for finishing a game (avatar.js passes it to the sign-in API)
        try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: mine.right || 0, total: s.nq || 0, win: !!s.win, practice: !!s.practice } })); } catch (e) {}
        var review = (s.review || []).map(function (r) {
          return "<li class=\"gcard\"><b>" + esc(r.q) + "</b><br>Answer: " + esc(r.a) + '<br><span class="gm">' + esc(r.why) + "</span><br>" + subLink(r.t) + "</li>";
        }).join("");
        var top = (s.top || []).map(function (t) { return "<li>" + nameHTML(t) + '<span class="tabnum">' + t.zaps + (t.zaps === 1 ? " zap" : " zaps") + "</span></li>"; }).join("");
        draw('<div class="bugwrap" style="text-align:center">' + bugSVG(s.win ? "g-dead" : "") +
          '<h2 class="g-big">' + (s.win ? "The bug is squashed!" : "The bug got away this time.") + "</h2>" +
          '<p class="gm">' + (s.win ? "Great teamwork." : "It's weaker now. Beat it next time.") + "</p></div>" +
          '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + (mine.right || 0) + "</div><div class=\"gm\">right</div></div>" +
          '<div><div class="g-big tabnum">' + (mine.zaps || 0) + '</div><div class="gm">zaps</div></div></div>' +
          (top ? '<div class="gcard"><p class="g-lbl">Top zappers</p><ol class="g-top">' + top + "</ol></div>" : "") +
          (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : '<p class="gcard">You got every question right.</p>') +
          '<div><button class="gbtn" id="again" type="button">' + (s.practice ? "Play again" : "Back to start") + "</button></div>");
        document.getElementById("again").onclick = function () { joinScreen(); };
      }
    }
    // Students at their own pace: answer, see if it was right, then straight on to the next one
    function selfPaced(s) {
      var tl = timeLeft(s), mine = s.me || {};
      var key = ["live", s.n].join("|");
      var head = '<div class="spread"><span class="pill tabnum">' + face(mine) + (mine.zaps || 0) + " zap" + (mine.zaps === 1 ? "" : "s") + " · " + (mine.right || 0) + " right</span>" +
        '<span class="pill tabnum" id="tleft">' + mmss(tl) + " left</span></div>";
      if (fbShowing || key === lastKey) { var t = root.querySelector("#tleft"); if (t) t.textContent = mmss(tl) + " left"; return; }
      lastKey = key;
      draw(head + '<p class="g-big g-qt">' + esc(s.q.q) + "</p>" +
        '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speaker + "Read aloud</button></div>" +
        answersHTML(s.q, { buttons: true }) + '<p class="gm g-small">Answer as many as you can. Click an answer, or press 1, 2, 3 or 4.</p>');
      document.getElementById("say").onclick = function () { speak(s.q); };
      root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
        if (fbShowing) return;
        var i = +b.getAttribute("data-i"); fbShowing = true;
        call("/game/answer", { code: poll.code, n: s.n, choice: i }).then(function (r) {
          if (r._status !== 200) { fbShowing = false; lastKey = ""; if (poll.last) onState(poll.last); return; }
          var run = r.right ? (mine.run || 0) + 1 : 0;
          draw(head + '<p class="g-big g-qt">' + esc(s.q.q) + "</p>" + answersHTML(s.q, { right: r.c, picked: i }) +
            '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' + (r.right ? (run % 3 === 0 ? "Right! Power zap: 3 in a row" : "Right! Zap!") : "Not this time.") + "</b>" +
            (r.right ? "" : esc(r.why)) + "</div>" + (r.right ? "" : '<div><button class="gbtn" id="nx" type="button">Next question</button></div>'));
          if (r.right && window.MBZFX) MBZFX.squash(root.querySelector(".ans .g-picked"), bugSVG(""));
          function next() {
            fbShowing = false; lastKey = "";
            call("/game/state", { code: poll.code }).then(function (st) { if (st._status === 200) { st.offset = st.now - Date.now(); poll.last = st; onState(st); } });
          }
          var nx = document.getElementById("nx");
          if (nx) { nx.onclick = next; nx.focus(); } else setTimeout(next, 900);
        }).catch(function () { fbShowing = false; });
      }; });
    }
    function tickTimer(s) {
      var bar = root.querySelector(".timer i"), tl = timeLeft(s);
      if (bar && tl != null) bar.style.width = (100 * tl / s.settings.timer) + "%";
    }
    function choose(s, i) {
      if (s.myChoice !== undefined) return;
      s.myChoice = i;
      if (game) { game.answer(s.qi, i).then(refreshLocal); return; }
      lastKey = "";
      onState(s);   // show it locked in straight away
      call("/game/answer", { code: poll.code, qi: s.qi, choice: i }).then(function (r) {
        if (r._status !== 200 && r.error === "too_late") { var p = root.querySelector('[role="status"]'); if (p) p.textContent = "Too late for that one."; }
      });
    }
    document.addEventListener("keydown", function (ev) {
      if (/^[1-4]$/.test(ev.key) && !ev.target.closest("input,select,textarea")) {
        var b = root.querySelector('.ans button[data-i="' + (ev.key - 1) + '"]');
        if (b) b.click();
      }
    });
    // Back into a game after a page refresh
    var saved = get("mbz-game");
    var linkCode = new URLSearchParams(location.search).get("code");
    if (token() && saved && Date.now() - saved.at < 3 * 3600 * 1000 && (!linkCode || linkCode === saved.code)) {
      history.replaceState(null, "", location.pathname); myCode = saved.code;
      // A reload in the lobby took them off the list (pagehide sends /game/leave), so join again first
      var left = null; try { left = sessionStorage.getItem("mbz-left"); sessionStorage.removeItem("mbz-left"); } catch (e) {}
      if (left === saved.code) call("/game/join", { code: saved.code }).then(function (r) { if (r._status === 200) startPolling(saved.code, onState); else nameScreen(saved.code); }, function () { startPolling(saved.code, onState); });
      else startPolling(saved.code, onState);
    }
    else joinScreen();
  }

  // =================================================================================
  // HOST (teacher)
  // =================================================================================
  function host() {
    var user = get("mbz-user");
    var setup = Object.assign({ subs: [], n: 15, timer: 30, calm: false, board: true, pace: "self", minutes: 8, game: "bughunt", rounds: 10, secs: 80, hints: true, energy: 60, fenergy: 20, geoMap: "world", geoRounds: 5, geoSecs: 90, geoMove: true, pickSecs: 60, guardPen: 5, guardBlur: true, guardHover: false, guardCopy: true }, get("mbz-host-setup") || {});
    tpSetup = setup;   // the shared topic picker (above) ticks this
    // Students at their own pace is the default now (teachers can still pick teacher led)
    if (!setup.v2) { setup.pace = "self"; setup.v2 = true; }
    if (!setup.v3) { setup.board = true; setup.v3 = true; }   // the leaderboard is on unless the teacher switches it off
    var zapsBefore = {}, askKick = null, autoShown = {}, lastHp = null;

    function blocked(msg, link) {
      draw('<h1>Host a game</h1><div class="gcard" style="display:flex;flex-direction:column;gap:10px;align-items:flex-start"><p class="g-big">' + esc(msg) + "</p>" +
        (link ? '<a class="gbtn" href="/account/?teacher">Teacher login</a>' : "") + "</div>");
    }
    if (!API) { blocked("Live games need the sign-in server, which isn't switched on yet."); return; }
    // Hosting needs Teacher login (Zack, 2026-12-07; the server checks too). Pupils just type the code on /play/.
    function begin() {
      var saved = get("mbz-hosting");
      if (saved && Date.now() - saved.at < 6 * 3600 * 1000) startPolling(saved.code, onState);
      else pickScreen();
    }
    // boot() runs at the very END of this host code (search "boot();"), so every value and handler set up
    // further down (topic counts, tick marks, auto start, keyboard keys) is ready before the first screen.
    // It used to run here with a return, which skipped all of that for hosts who aren't signed in.
    function boot() {
      var NEED = "Hosting a game is for teachers. Use Teacher login at the top of the page first.";
      // Pupils can host a Class race from Type Trek (Zack, 2026-12-11): /play/host/?race. Only the race, nothing else.
      if (/[?&]race\b/.test(location.search) && !(get("mbz-user") && get("mbz-user").role === "teacher")) {
        pupilRace = true; setup.game = "race"; if (setup.guardFull == null) setup.guardFull = false;
        var tz = document.querySelector(".tzone"); if (tz) tz.hidden = true;   // the "Hosting is for teachers" note
        (get("mbz-session") || get(GUEST_KEY) ? Promise.resolve({ _status: 200 }) : call("/game/guest", {}).then(function (g) { if (g._status === 200) put(GUEST_KEY, g.token); return g; }))
          .then(function (g) { if (g._status === 200) { user = { nick: "Race host", role: "pupil" }; var sv = get("mbz-hosting"); if (sv && Date.now() - sv.at < 6 * 3600 * 1000) startPolling(sv.code, onState); else setupScreen(); } else blocked("Can't start a race right now."); },
                function () { blocked("Can't reach the game server. Check the internet connection."); });
        return;
      }
      if (!get("mbz-session") && window.mbzPreview) {   // open preview: host as a guest (server allows it while the switch is on)
        (get(GUEST_KEY) ? Promise.resolve({ _status: 200 }) : call("/game/guest", {}).then(function (g) { if (g._status === 200) put(GUEST_KEY, g.token); return g; }))
          .then(function (g) { if (g._status === 200) { user = { nick: "Preview teacher", role: "teacher" }; begin(); } else blocked(NEED, true); }, function () { blocked("Can't reach the game server. Check the internet connection."); });
        return;
      }
      if (!get("mbz-session")) { blocked(NEED, true); return; }
      call("/me", null, "GET").then(function (r) {
        if (r._status === 200 && r.user && r.user.role === "teacher") { user = r.user; put("mbz-user", r.user); begin(); return; }
        if (r._status === 401) put("mbz-session", null);   // old sign-in that no longer works
        blocked(NEED, true);
      }).catch(function () { blocked("Can't reach the game server. Check the internet connection."); });
    }

    // Step 1: choose the game, with big clear cards
    var previewOpen = false, pupilRace = false;
    function pickScreen() {
      if (pupilRace) { setup.game = "race"; return setupScreen(); }
      stopPolling(); theme(null);
      // Each game has a kind (colour + filter). Add new games to GAMES and new kinds to KINDS.
      var KINDS = {
        battle: { name: "Battle", tip: "Players can attack each other (PvP)" },
        party: { name: "Party", tip: "Whole class plays together" },
        race: { name: "Race", tip: "Earn the most, no attacks" },
        adventure: { name: "Adventure", tip: "Explore a world at your own pace" }
      };
      // One entry per game: [id, art, name, ONE short line (about 6 words), kind, tags]. Keep the line short so
      // every card is the same size. Tags: self (own pace), both (own pace or teacher-led), led (teacher-led),
      // teams, noq (no quiz questions). Login needed is added from NEEDS_LOGIN.
      var GAMES = [
        ["bughunt", bugSVG("g-tiny"), "Bug Hunt", "Squash bugs, earn gems, zap rivals.", "battle", ["both"]],
        ["fort", window.MBZ_FORT ? MBZ_FORT.art() : "", "Fort Fight", "Build a fort and throw snowballs.", "battle", ["self", "teams"]],
        ["tycoon", window.MBZ_TYCOON ? MBZ_TYCOON.art() : "", "Server Tycoon", "Earn gems and upgrade your servers.", "race", ["self"]],
        ["paint", window.MBZ_PAINT ? MBZ_PAINT.art() : "", "Paint Rush", "Paint the map in your team colour.", "battle", ["self", "teams"]],
        ["bumper", "", "Bumper Ball", "Kart football: bump the ball in.", "battle", ["self", "teams"]],
        ["climb", window.MBZ_CLIMB ? MBZ_CLIMB.art() : "", "Cloud Climb", "Jump your way up to the cloud.", "adventure", ["self"]],
        ["fish", window.MBZ_FISH ? MBZ_FISH.art() : "", "Data Fishing", "Catch fish from kilobytes to petabytes.", "adventure", ["self"]],
        ["draw", window.MBZ_DRAW ? MBZ_DRAW.art() : "", "Pixel Pictures", "One draws a keyword, everyone guesses.", "party", ["led"]],
        ["geo", window.MBZ_PIN ? MBZ_PIN.art() : "", "Pin Point", "Guess where in the world you are.", "party", ["led", "noq"]],
        ["race", window.MBZ_RACE ? MBZ_RACE.art() : "", "Class race", "Type the words to race cars and bikes.", "race", ["self", "noq"]]
      ];
      var TI = { clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>', board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
        flag: '<path d="M4 20V5l7 3-7 3M13 20V5l7 3-7 3"/>', no: '<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
      var OFF_GAMES = (window.MBZ_CFG && window.MBZ_CFG.games_off) || [];
      TI.off = TI.no;
      var TAGS = { off: ["off", "Switched off for now"], self: ["clock", "Own pace"], both: ["clock", "Own pace or teacher-led"], led: ["board", "Teacher-led"], teams: ["flag", "Teams"], noq: ["no", "No quiz questions"], login: ["lock", "Login needed"] };
      var tagHTML = function (t) { var d = TAGS[t]; return '<span class="g-tag g-tag-' + t + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + TI[d[0]] + "</svg>" + d[1] + "</span>"; };
      var C = window.MBZ_CARDS;   // animated scenes + "how it plays" steps (assets/gamecards.js)
      var card = function (g) {
        // Zack can switch a game off on /admin/ (window.MBZ_CFG, assets/sitecfg.js): the tile stays, greyed out
        var id = g[0], off = OFF_GAMES.indexOf(id) >= 0, k = KINDS[g[4]], tags = off ? ["off"] : g[5].concat(NEEDS_LOGIN[id] ? ["login"] : []);
        return '<button type="button" class="g-tile g-k-' + g[4] + (off ? " g-off" : "") + '" data-game="' + id + '" data-kind="' + g[4] + '" data-login="' + (NEEDS_LOGIN[id] ? 1 : 0) + '"' + (off ? " disabled" : "") + ">" +
          '<span class="g-tart">' + (C && C.has(id) ? C.art(id) : g[1]) + '</span><span class="g-tkind">' + k.name + '</span><b class="g-tname">' + g[2] + '</b><span class="g-tline">' + g[3] + "</span>" +
          '<span class="g-tags">' + tags.map(tagHTML).join("") + "</span>" + (C ? '<span class="sr-only">' + C.steps(id) + "</span>" : "") + "</button>"; };
      var used = {}; GAMES.forEach(function (g) { used[g[4]] = 1; });
      var chips = '<button type="button" class="g-chip" data-f="" aria-pressed="true">All games</button>' +
        Object.keys(KINDS).filter(function (k) { return used[k]; }).map(function (k) {
          return '<button type="button" class="g-chip g-k-' + k + '" data-f="' + k + '" aria-pressed="false" title="' + KINDS[k].tip + '"><i class="g-dot"></i>' + KINDS[k].name + (k === "battle" ? " (PvP)" : "") + "</button>"; }).join("") +
        '<button type="button" class="g-chip" data-f="nologin" aria-pressed="false">No login needed</button>';
      draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" +
        '<p class="g-big">Which game do you want to play?</p>' +
        '<p class="gm g-small" style="margin-top:-6px">Point at a game to see how it plays.</p>' +
        '<div class="g-filters" role="group" aria-label="Show games">' + chips + "</div>" +
        '<div class="g-tiles g-pick">' + GAMES.map(card).join("") + "</div>" +
        '<p class="gm g-small g-none" hidden>No games match. Press All games.</p>' +
        "<p class=\"gm g-small\">" + Object.keys(KINDS).filter(function (k) { return used[k]; }).map(function (k) { return '<span class="g-k-' + k + '"><i class="g-dot"></i><b>' + KINDS[k].name + "</b>: " + KINDS[k].tip + "</span>"; }).join(" &nbsp; ") +
        "</p><p class=\"gm g-small\">Next you'll pick the topics and settings.</p>");
      root.querySelectorAll("[data-f]").forEach(function (c) { c.onclick = function () {
        var f = c.getAttribute("data-f"), n = 0;
        root.querySelectorAll("[data-f]").forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        root.querySelectorAll("[data-game]").forEach(function (b) {
          var ok = !f || (f === "nologin" ? b.getAttribute("data-login") === "0" : b.getAttribute("data-kind") === f);
          b.hidden = !ok; if (ok) n++; });
        root.querySelector(".g-none").hidden = n > 0;
      }; });
      if (C) C.wire(root);
      root.querySelectorAll("[data-game]").forEach(function (b) { b.onclick = function () { setup.game = b.getAttribute("data-game"); put("mbz-host-setup", setup); setupScreen(); }; });
    }
    // Every game's setup has the same sections after its own "Game" cards (Zack, 2026-12-09: clear sections, an "i"
    // beside each switch for its explanation): Joining and the end, Stop looking up answers, Penalties for leaving.
    function sec(t) { return '<h3 class="g-sec">' + t + "</h3>"; }
    function info(t) { return '<button type="button" class="g-info" data-tip="' + esc(t) + '" aria-label="What does this do?">i</button>'; }
    function lbl(t, tip) { return '<p class="g-lbl">' + t + (tip ? info(tip) : "") + "</p>"; }
    function segOf(k, v, opts) {
      return '<div class="g-seg">' + opts.map(function (o) {
        return '<button type="button" class="g-chip" data-set="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (v === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div>";
    }
    function tog(k, title, tip, on) {
      on = on == null ? !!setup[k] : on;
      return '<div class="opt"><span><b>' + title + "</b>" + info(tip) + "</span>" +
        '<button type="button" class="g-chip" data-tog="' + k + '" aria-pressed="' + on + '">' + (on ? "On" : "Off") + "</button></div>";
    }
    // Pupils pick a character in the lobby (one of each). The pick timer starts when the first pupil joins;
    // when it runs out, anyone who hasn't picked gets one and the game starts by itself.
    function pickOpt() {
      var v = setup.pickSecs == null ? 60 : +setup.pickSecs;
      return sec("Joining and the end") +
        '<div class="gcard">' + lbl("Time to pick a character", "Starts when the first pupil joins. When it runs out, anyone who hasn't picked gets a character and the game starts by itself. You can add time in the lobby. With No timer, you start the game when you're ready.") +
        segOf("pickSecs", v, [[0, "No timer"], [30, "30s"], [60, "1 min"], [90, "90s"], [120, "2 min"], [180, "3 min"]]) + "</div>" +
        namesOpt() + endOpt() + guardOpt();
    }
    // Stop looking up answers (every game, Zack 2026-12-09): pupils use Google AI Overview and Lens on the questions.
    // Only on pupils' screens, never the board. The server keeps these as meta.guard (games.mjs cleanGuard).
    // Pixel Pictures, Pin Point and the Class race have no quiz questions, so they get full screen and Remove only.
    function guardOpt() {
      var noq = setup.game === "draw" || setup.game === "geo" || setup.game === "race";
      var pen = setup.guardPen == null ? 5 : +setup.guardPen, kick = +setup.guardKick || 0;
      var full = tog("guardFull", "Full screen only", "Pupils must play in full screen. The game stays blurred until a pupil goes full screen. Leaving full screen counts as leaving the game.", setup.guardFull !== false);
      var look = '<div class="gcard">' + full + (noq ? "" :
        tog("guardBlur", "Blur when the mouse leaves", "The question and answers go blurry when the mouse moves away from them.") +
        tog("guardHover", "Show only under the mouse", "The question is hidden until the pupil points at it. Stronger than blur.") +
        tog("guardCopy", "No copying", "No selecting or copying: pupils can't highlight, copy or right-click the question. This stops Google's \"Search for\" menu.")) + "</div>";
      var away = "Leaving the game means switching tab, opening another app, right-clicking or leaving full screen.";
      var pens = '<div class="gcard">' + (noq ? "" :
        lbl("Wait before answering again", away + " A calm countdown shows, and answers are locked until it ends.") +
        segOf("guardPen", pen, [[0, "None"], [3, "3s"], [5, "5s"], [10, "10s"]]) +
        '<label class="g-mins">or type seconds <input type="number" id="gpen" min="0" max="60" step="1" inputmode="numeric" value="' + pen + '"></label>' +
        tog("guardZero", "0 points next answer", away + " Their next answer scores 0, even if it is right.")) +
        lbl("Take them out of the game", away + " They see a warning each time. When they reach the number you pick, they are out of this game and can't join it again.") +
        segOf("guardKick", kick, [[0, "Never"], [2, "2 times"], [3, "3 times"], [5, "5 times"]]) + "</div>";
      return sec(setup.game === "race" ? "Keep them in the game" : "Stop looking up answers") + look + sec("Penalties for leaving the game") + pens + (noq ? "" : qsecsOpt());
    }
    // Time to answer each question (own-pace quiz games; teacher-led Bug Hunt has its own timer)
    function qsecsOpt() {
      if (setup.game === "bughunt" && setup.pace === "teacher") return "";
      return sec("Time limit") + '<div class="gcard">' + lbl("Time to answer each question", "A bar shows the time left. If it runs out, that question scores no points and the next one comes up. No limit lets pupils take as long as they need.") +
        segOf("guardSecs", +setup.guardSecs || 0, [[0, "No limit"], [10, "10s"], [20, "20s"], [30, "30s"], [60, "1 min"]]) + "</div>";
    }
    function guardOf() {
      return { pen: setup.guardPen == null ? 5 : +setup.guardPen, blur: !!setup.guardBlur, hover: !!setup.guardHover, copy: !!setup.guardCopy,
               zero: !!setup.guardZero, qsecs: +setup.guardSecs || 0, full: setup.guardFull !== false, kick: +setup.guardKick || 0 };
    }
    // End of the game (Zack, 2026-12-09): pupils see the podium and their own places, or just "look at the board"
    function endOpt() {
      return '<div class="gcard">' + lbl("Pupils' end screen", "What pupils' screens show at the end. The podium: pupils see the same podium as the board, plus where they came in each award. Look at the board: the winners are a surprise, and pupils can open their own results after.") +
        segOf("endShow", setup.endShow === "board" ? "board" : "podium", [["podium", "Podium and places"], ["board", "Look at the board"]]).replace('class="g-seg"', 'class="g-seg g-segtiles"') + "</div>";
    }
    // Pupils' names (every game): random friendly names, or pupils type their own (checked for rude words on the server)
    function namesOpt() {
      return '<div class="gcard">' + lbl("Pupils' names", "Random names: everyone gets a friendly name, like Turbo Pixel. Typed names are checked for rude words, including spaced out and look-alike spellings. Click a name in the lobby to remove that pupil: they can join again with a different name, and the removed name is blocked.") +
        segOf("names", setup.names === "typed" ? "typed" : "random", [["random", "Random names"], ["typed", "Pupils type their own"]]) + "</div>";
    }
    // The topic picker, the same for every game (rebuilt 2026-12-10, Zack: "gross and confusing", jumped to the top on each tick).
    // First pick the course (GCSE or KS3, never both in one game), then tick sub topics. Each group (a GCSE topic or a
    // KS3 year) is one card: header with an "All" tick, sub topics as small tick chips that wrap. One fixed summary
    // line on top (count, questions, Clear). Ticking only updates the page in place, so the page never moves.
    // New games should use topicsCard() and mountTopics() so the picker stays the same everywhere.
    // Same look for every game's own settings: a "Game" heading over them, and each switch's grey explanation moved
    // into an "i" pop-up (the shared sections below are already built that way)
    function tidySetup() {
      // The long paragraph about the game under the banner goes behind an "i" on the banner (Zack, 2026-12-11: "so much text")
      var bn = root.querySelector(".g-banner"), para = bn && bn.nextElementSibling;
      if (para && para.tagName === "P" && para.classList.contains("gm") && !para.id) { bn.querySelector(".g-bname").insertAdjacentHTML("beforeend", " " + info(para.textContent)); para.remove(); }
      // "While it runs, your board has buttons for..." lines become an i too
      root.querySelectorAll(".setup p.gm:not([id])").forEach(function (p) {
        if (!/^While it runs/.test(p.textContent)) return;
        var prev = p.previousElementSibling, l = prev && prev.querySelector && prev.querySelector(".g-lbl, b");
        if (l) { l.insertAdjacentHTML("beforeend", " " + info(p.textContent)); p.remove(); }
      });
      var col = root.querySelector(".setup > div:last-child");
      if (!col) return;
      if (!(col.firstElementChild && col.firstElementChild.classList.contains("g-sec"))) col.insertAdjacentHTML("afterbegin", sec("Game"));
      col.querySelectorAll(".opt > span:first-child").forEach(function (sp) {
        var tip = sp.querySelector(".gm.g-small"), b = sp.querySelector("b");
        if (!tip || !b || sp.querySelector(".g-info")) return;
        var br = sp.querySelector("br"); if (br) br.remove();
        b.insertAdjacentHTML("afterend", info(tip.textContent)); tip.remove();
      });
      col.querySelectorAll(".gcard > p.gm.g-small:not([id])").forEach(function (p) {
        var l = p.parentNode.querySelector(".g-lbl");
        if (!l || l.querySelector(".g-info") || !p.previousElementSibling || !p.previousElementSibling.classList.contains("g-seg")) return;
        l.insertAdjacentHTML("beforeend", info(p.textContent)); p.remove();
      });
      // Round 2 (Zack: "difficult to navigate"): the sections become numbered steps (1 Topics, 2 Game, 3 Joining ...),
      // with a row of step buttons under the banner that jump to each one. Option titles lose their own numbers.
      root.querySelectorAll(".setup .g-lbl").forEach(function (l) { var t = l.firstChild; if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/^\s*\d+\.\s*/, ""); });
      var steps = [], tp = root.querySelector(".setup .tp-wrap");
      if (tp && !tp.querySelector(".g-sec")) { tp.id = "st-1"; steps.push([tp, "Topics"]); }
      root.querySelectorAll(".setup .g-sec").forEach(function (h) { steps.push([h, h.getAttribute("data-t") || h.textContent]); });
      steps.forEach(function (st, i) {
        var el = st[0], n = i + 1;
        if (el.classList.contains("g-sec")) { el.setAttribute("data-t", st[1]); el.innerHTML = '<i class="g-stepno">' + n + "</i>" + esc(st[1]); el.id = "st-" + n; }
        else { var l = el.querySelector(".g-lbl"); if (l && !l.querySelector(".g-stepno")) { l.classList.add("g-sechead"); l.insertAdjacentHTML("afterbegin", '<i class="g-stepno">' + n + "</i>"); } }
      });
      // The Multiplayer / kind badges sit next to the game's name, so the 3 steps fit on one line
      var bb = bn && bn.querySelector(":scope > .g-bbadges"), bnm = bn && bn.querySelector(".g-bname");
      if (bb && bnm) { bb.classList.add("g-bbin"); bnm.appendChild(bb); }
      // Round 3 (Zack 2026-12-12: "lots of text and no icons"): every section and every option gets a small line icon in
      // the site's style, always in the same place (before the name), so options are quick to find
      var P = {
        book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
        pad: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11.5" r="1"/><circle cx="18" cy="14" r="1"/>',
        door: '<path d="M14 3h5v18h-5"/><path d="M3 12h11M10 8l4 4-4 4"/>',
        shield: '<path d="M12 3l8 3v6c0 4.5-3.400 8-8 9-4.600-1-8-4.500-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
        exit: '<path d="M10 3H5v18h5"/><path d="M21 12H10M17 8l4 4-4 4"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        map: '<path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
        flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
        level: '<path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z"/>',
        person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.500 4-6.500 8-6.500s7 2 8 6.500"/>',
        people: '<circle cx="9" cy="8" r="3.500"/><path d="M2 20c.800-3.600 3.400-5.500 7-5.500s6.200 1.900 7 5.500"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7M18 14.800c2 .700 3.400 2.400 4 5.200"/>',
        tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.500"/>',
        hour: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
        leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
        trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0z"/><path d="M8 6H4c0 3 1.500 4.500 4 4.500M16 6h4c0 3-1.500 4.500-4 4.500M12 14v4M8 21h8"/>',
        gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9C9 9 7 4 9.500 4S12 9 12 9zM12 9c3 0 5-5 2.500-5S12 9 12 9z"/>',
        full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
        eyeoff: '<path d="M3 3l18 18"/><path d="M10.600 6.100A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.100 3.700M6.600 7.600C3.900 9.300 2 12 2 12s4 6 10 6a9.500 9.500 0 0 0 4.400-1.100"/>',
        pointer: '<path d="M5 3l14 7-6 2-3 6z"/>',
        copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/><path d="M3 3l18 18"/>',
        zero: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3" ry="4.500"/>',
        palette: '<path d="M12 3a9 9 0 0 0 0 18c1.500 0 2-1 2-2 0-1.500-1-2 0-3s4 0 5-1c1.500-1 2-2.500 2-4 0-4.500-4-8-9-8z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.500" r="1"/><circle cx="16" cy="10" r="1"/>',
        bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
        grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/>',
        speed: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>',
        robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/>',
        layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
        star: '<path d="M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z"/>',
        coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.500h4.500a1.500 1.500 0 0 1 0 3H10.500a1.500 1.500 0 0 0 0 3H15"/>',
        calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"/>',
        ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
        letter: '<path d="M5 20l7-16 7 16M8 14h8"/>',
        sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
        chat: '<path d="M4 5h16v11H9l-5 4z"/>',
        move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
        topic: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
        podium: '<path d="M9 21V9h6v12M3 21v-7h6M15 21v-5h6v5M2 21h20"/><path d="M12 3l.900 1.800 2 .300-1.400 1.400.300 2L12 7.600l-1.800.900.300-2L9.100 5.100l2-.300z"/>',
        board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'
      };
      var svg = function (k) { return '<svg class="g-oic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[k] || P.star) + "</svg>"; };
      var SEC = [[/^topic/i, "book"], [/^game$/i, "pad"], [/^joining/i, "door"], [/^(stop looking|keep them|fair)/i, "shield"], [/^penalt|^leaving/i, "exit"], [/^time limit/i, "clock"], [/^map/i, "map"], [/^race or test/i, "flag"], [/^level/i, "level"]];
      var OPT = [[/^how to play/i, "people"], [/length|^rounds|^time to draw|^time for each/i, "hour"], [/^calm/i, "leaf"], [/leaderboard|^show top|speeds/i, "trophy"], [/mystery/i, "gift"],
        [/pick a character/i, "person"], [/names/i, "tag"], [/end screen/i, "flag"], [/full screen/i, "full"], [/^blur/i, "eyeoff"], [/under the mouse/i, "pointer"], [/copying/i, "copy"],
        [/^wait/i, "hour"], [/^0 points/i, "zero"], [/take them out/i, "exit"], [/time to answer/i, "clock"], [/^look/i, "palette"], [/^teams/i, "people"], [/colours/i, "palette"], [/^you\b/i, "person"],
        [/^pitches|arena/i, "grid"], [/speed/i, "speed"], [/^bobs/i, "robot"], [/energy/i, "bolt"], [/safety/i, "layers"], [/surprises/i, "star"], [/sell/i, "coin"], [/maths/i, "calc"], [/sizes/i, "ruler"],
        [/letter/i, "letter"], [/sound/i, "sound"], [/guesses/i, "chat"], [/start timer/i, "clock"], [/moving/i, "move"], [/^topic/i, "topic"], [/^race length/i, "flag"], [/^level/i, "level"], [/^map/i, "map"]];
      var pick = function (list, t) { for (var i = 0; i < list.length; i++) if (list[i][0].test(t)) return list[i][1]; return ""; };
      steps.forEach(function (st) {
        var el = st[0], k = pick(SEC, st[1]); if (!k) return;
        var at = el.classList.contains("g-sec") ? el : el.querySelector(".g-lbl");
        if (at && !at.querySelector(".g-sic")) { var no = at.querySelector(".g-stepno"); if (no) no.insertAdjacentHTML("afterend", svg(k).replace("g-oic", "g-oic g-sic")); }
      });
      root.querySelectorAll(".setup .gcard > .g-lbl:not(.g-sechead), .setup .gcard .opt > span > b").forEach(function (l) {
        if (l.querySelector(".g-oic,.g-pericon")) return;
        var t = (l.firstChild && l.firstChild.nodeType === 3 ? l.firstChild.nodeValue : l.textContent).trim(), k = pick(OPT, t);
        if (k) l.insertAdjacentHTML("afterbegin", svg(k));
      });
      root.querySelectorAll('.setup [data-set="endShow"]').forEach(function (b) {
        if (!b.querySelector(".g-tic")) b.insertAdjacentHTML("afterbegin", svg(b.getAttribute("data-v") === "board" ? "board" : "podium").replace("g-oic", "g-oic g-tic"));
      });
      var nav = root.querySelector(".g-stepnav");
      if (!nav && steps.length > 2 && bn) { bn.insertAdjacentHTML("afterend", '<nav class="g-stepnav" aria-label="Setup steps"></nav>'); nav = root.querySelector(".g-stepnav"); }
      if (nav) {
        var SHORT = { "Joining and the end": "Joining", "Stop looking up answers": "Fair play", "Penalties for leaving the game": "Leaving the game", "Keep them in the game": "Fair play" };
        nav.innerHTML = steps.map(function (st, i) { return '<button type="button" class="g-stepbtn" data-st="' + (i + 1) + '"><i class="g-stepno">' + (i + 1) + "</i>" + esc(SHORT[st[1]] || st[1]) + "</button>"; }).join("");
        nav.querySelectorAll("[data-st]").forEach(function (b) { b.onclick = function () { var t = document.getElementById("st-" + b.getAttribute("data-st")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
      }
    }
    function setupScreen(msg) {
      stopPolling(); theme({ settings: { theme: setup.calm ? "calm" : "circuit", calm: setup.calm } });
      var TOPICS = setup.game === "draw" ? (CFG.drawTopics || CFG.topics || []) : (CFG.topics || []);
      // Quick buttons for the game length, plus a box to type any number of minutes
      function minutesPicker() {
        return seg("minutes", [[3, "3 min"], [5, "5 min"], [8, "8 min"], [10, "10 min"], [15, "15 min"]]) +
          '<label class="g-mins">or type minutes <input type="number" id="mins" min="1" max="60" step="1" inputmode="numeric" value="' + (setup.minutes || 8) + '"></label>';
      }
      // One card in every quiz game (Zack 2026-12-12): what each right answer gives, gems or energy, quick buttons or
      // any number up to 99999. The same look, icon and place in every game.
      function perCard(key, kind, def, chips, note) {
        if (setup[key] == null) setup[key] = def;
        var ic = kind === "gems" ? '<span class="g-pericon g-pergem" aria-hidden="true"></span>' : '<span class="g-pericon g-perbolt" aria-hidden="true"></span>';
        return '<div class="gcard g-percard"><p class="g-lbl">' + ic + "Each right answer gives " + kind + (note ? info(note + " Type any number up to 99999.") : "") + "</p>" + seg(key, chips) +
          '<label class="g-mins">or type any number <input type="number" data-per="' + key + '" data-def="' + def + '" min="1" max="99999" step="1" inputmode="numeric" value="' + setup[key] + '"></label></div>';
      }
      function seg(key, opts) {
        return '<div class="g-seg">' + opts.map(function (o) {
          return '<button type="button" class="g-chip" data-set="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(setup[key]) === String(o[0])) + '">' + o[1] + "</button>";
        }).join("") + "</div>";
      }
      var self = setup.pace === "self", isDraw = setup.game === "draw", isTy = setup.game === "tycoon", isCl = setup.game === "climb", isFi = setup.game === "fish", isGeo = setup.game === "geo", isFo = setup.game === "fort", isPa = setup.game === "paint", isBb = setup.game === "bumper", isRa = setup.game === "race";
      var gname = isBb ? "Bumper Ball" : isRa ? (setup.raceKind === "test" ? "Class test" : "Class race") : isPa ? "Paint Rush" : isFo ? "Fort Fight" : isGeo ? "Pin Point" : isDraw ? "Pixel Pictures" : isTy ? "Server Tycoon" : isCl ? "Cloud Climb" : isFi ? "Data Fishing" : "Bug Hunt";
      // The game banner (Zack, 2026-12-11: no little game pictures on setup screens, a banner with an icon instead)
      var gid = setup.game || "bughunt", BK = { bughunt: "battle", fort: "battle", paint: "battle", bumper: "battle", tycoon: "race", race: "race", climb: "adventure", fish: "adventure", draw: "party", geo: "party" };
      var BKN = { battle: "Battle", race: "Race", adventure: "Adventure", party: "Party" };
      var sc = window.MBZ_CARDS && MBZ_CARDS.has(gid) ? MBZ_CARDS.scene(gid) : "";
      // Round 2 (Zack): the banner matches the animated cards on the game select screen: the game's own scene, playing
      var picker = '<div class="g-banner g-k-' + (BK[gid] || "battle") + '">' + (sc ? '<span class="g-tile gc-play g-bart g-k-' + (BK[gid] || "battle") + '"><span class="g-tart">' + sc + "</span></span>" : '<span class="g-bico">' + gameIcon(gid) + "</span>") + '<div class="g-btext"><p class="g-bname">' + esc(gname) + "</p>" +
        '<p class="g-bline">' + (window.MBZ_CARDS ? MBZ_CARDS.list(gid) : []).map(function (t, i) { return '<span><i>' + (i + 1) + "</i>" + esc(t) + "</span>"; }).join("") + "</p></div>" +
        '<span class="g-bbadges"><span class="g-bbadge">' + ICO.person + "Multiplayer</span><span class=\"g-bbadge\">" + (BKN[BK[gid]] || "") + "</span></span>" +
        '<button type="button" class="gbtn g-ghost g-small" id="pickgame">Change game</button></div>';
      if (isRa) {
        // Class race / Class test (race.js, backend/api/race.mjs): the text comes from Type Trek's typing data
        var rk = setup.raceKind === "test" ? "test" : "race";
        if (!setup.raceTopic) setup.raceTopic = "any";
        if (!setup.raceLevel) setup.raceLevel = 3;
        if (!setup.raceWords) setup.raceWords = 40;
        if (!setup.raceMins) setup.raceMins = 2;
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">No questions in this one: it\'s typing, from <a href="/type/">Type Trek</a>. Everyone types the same text. A wrong key turns red and must be fixed before they can go on, so speed only comes from typing well.</p>' +
          '<div class="setup"><div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">1. Race or test</p>' + seg("raceKind", [["race", "Class race"], ["test", "Class test"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (rk === "race" ? "Pupils pick a character, then a car or motorbike. First to the end of the text wins. Everyone sees the cars on the board." : "Everyone types for the time you set. You get a results table: words a minute and accuracy for every pupil.") + "</p></div>" +
          '<div class="gcard"><p class="g-lbl">2. Topic</p>' + seg("raceTopic", [["any", "Any topic"], ["everyday", "Everyday"], ["ks3", "KS3 topics"], ["gcse", "GCSE topics"], ["code", "Code"]]) + "</div>" +
          '<div class="gcard"><p class="g-lbl">3. Level</p>' + seg("raceLevel", [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"], [7, "7"], [8, "8"], [9, "9"], [10, "10"]]) +
          '<p class="gm g-small" style="margin-top:8px">1 = start of Year 7 (short words, no capitals). 5 = Year 9 (sentences, commas, numbers). 10 = expert (long words, symbols).</p></div></div>' +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          (rk === "race" ? '<div class="gcard"><p class="g-lbl">4. Race length</p>' + seg("raceWords", [[20, "20 words"], [40, "40 words"], [60, "60 words"], [80, "80 words"]]) + '<p class="gm g-small" style="margin-top:8px">The race also stops after 5 minutes.</p></div>'
            : '<div class="gcard"><p class="g-lbl">4. Test length</p>' + seg("raceMins", [[1, "1 min"], [2, "2 min"], [3, "3 min"], [5, "5 min"]]) + "</div>") +
          '<div class="gcard"><div class="opt"><span><b>Show speeds</b><br><span class="gm g-small">' + (rk === "race" ? "Words a minute next to each car." : "Pupils see the top 5 while they type, and the top 3 at the end.") + "</span></span>" +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isGeo) {
        var P = window.MBZ_PIN || { MAPS: {}, hasKey: function () { return false; } };
        var mapCards = Object.keys(P.MAPS).map(function (k) {
          var m = P.MAPS[k];
          return '<button type="button" class="g-chip pp-mapchip" data-set="geoMap" data-v="' + k + '" aria-pressed="' + (setup.geoMap === k) + '"><b>' + esc(m.name) + '</b><span class="gm g-small">' + esc(m.tip) + "</span></button>"; }).join("");
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">No questions in this one. Everyone is dropped into the same place on Google Street View. They look around (and can move, if you allow it), then drop a pin on the map where they think it is. The closer the pin, the more points, up to 5000 a round. After each round everyone sees the real place and all the pins.</p>' +
          (P.hasKey() ? "" : '<p class="gcard" role="status"><b>Not switched on yet.</b> Pin Point needs a Google Maps key (the GOOGLE_MAPS_KEY setting on GitHub). Until then you can look at the settings but not start a game.</p>') +
          '<div class="setup"><div class="gcard"><p class="g-lbl">1. Map</p><div class="pp-maps">' + mapCards + "</div></div>" +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Rounds</p>' + seg("geoRounds", [[3, "3"], [5, "5"], [8, "8"], [10, "10"]]) +
          '<label class="g-mins">or type a number <input type="number" id="georounds" min="1" max="20" step="1" inputmode="numeric" value="' + (setup.geoRounds || 5) + '"></label></div>' +
          '<div class="gcard"><p class="g-lbl">3. Time for each round</p>' + seg("geoSecs", [[30, "30s"], [60, "1 min"], [90, "90s"], [120, "2 min"], [180, "3 min"], [0, "No limit"]]) +
          '<label class="g-mins">or type seconds <input type="number" id="geosecs" min="10" max="600" step="5" inputmode="numeric" value="' + (setup.geoSecs || 90) + '"></label>' +
          '<p class="gm g-small" style="margin-top:8px">' + (+setup.geoSecs === 0 ? "No limit: each round ends when everyone has dropped a pin, or when you end it." : "A round also ends early once everyone has dropped a pin.") + "</p></div>" +
          '<div class="gcard"><div class="opt"><span><b>Allow moving</b><br><span class="gm g-small">On: pupils can walk along the roads to find clues. Off: they can only look around from where they start (harder).</span></span>' +
          '<button type="button" class="g-chip" data-tog="geoMove" aria-pressed="' + (setup.geoMove !== false) + '">' + (setup.geoMove !== false ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show top scores</b><br><span class="gm g-small">The top 5 after each round, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          '<div class="gcard"><p class="g-lbl">4. You</p>' + seg("play", [[0, "Watch the class"], [1, "Play along"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (setup.play ? "You guess too, like a pupil, and you don't see anyone's pins until the round ends." : "Your board shows the Street View next to a live map, with everyone's pins appearing as they drop them. You can hide the pins if the board is on the projector.") + "</p></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create"' + (P.hasKey() ? "" : " disabled") + '>Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isDraw) {
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Each round one pupil draws a keyword from the topics you pick and everyone else types guesses. Quicker guesses score more, and the drawer scores for everyone who gets it. Spelling doesn\'t need to be perfect.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Rounds</p>' + seg("rounds", [[5, "5"], [8, "8"], [10, "10"], [15, "15"], [20, "20"]]) + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          '<details class="gcard" id="preview"' + (previewOpen ? " open" : "") + '><summary><b>Preview the words</b> in the topics you picked</summary><div id="pwords" class="g-pwords"></div></details>' +
          '<div class="gcard"><p class="g-lbl">3. Time to draw</p>' + seg("secs", [[45, "45s"], [60, "60s"], [80, "80s"], [100, "100s"]]) + "</div>" +
          '<div class="gcard"><div class="opt"><span><b>Letter hints</b><br><span class="gm g-small">Show a letter of the word at half time, and another near the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="hints" aria-pressed="' + setup.hints + '">' + (setup.hints ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show top scores</b><br><span class="gm g-small">The top 5 on the board between drawings, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Drawer sound</b><br><span class="gm g-small">The drawer\'s own computer plays a loud power-up sound for 3 seconds when their turn starts, so you can spot who is drawing.</span></span>' +
          '<button type="button" class="g-chip" data-tog="drawBoing" aria-pressed="' + !!setup.drawBoing + '">' + (setup.drawBoing ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show wrong guesses</b><br><span class="gm g-small">Everyone sees the last 6 wrong guesses. Safe: one guess per pupil every 3 seconds, repeats and rude words hidden, and guesses close to the word are never shown. You can turn it off during the game.</span></span>' +
          '<button type="button" class="g-chip" data-tog="drawFeed" aria-pressed="' + !!setup.drawFeed + '">' + (setup.drawFeed ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>15 second start timer</b><br><span class="gm g-small">If the drawer hasn\'t started after 15 seconds, the board counts down 5 to 1, then skips their turn.</span></span>' +
          '<button type="button" class="g-chip" data-tog="drawNoStart" aria-pressed="' + !setup.drawNoStart + '">' + (setup.drawNoStart ? "Off" : "On") + "</button></div></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isCl) {
        var energy = setup.energy || 60;
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Everyone answers questions at their own pace to earn energy, then climb a huge world of ledges up to the cloud as their own character. Any movement uses energy: walking uses a little, a jump uses 5 and a double jump 10. Glowing dots show the way to the next ledge. Bits they collect on the way give a little more. Miss a ledge and they fall. The highest point reached wins.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("energy", "energy", 60, [[60, "60"], [100, "100"], [200, "200"], [500, "500"], [1000, "1000"]], "Less energy means more questions to reach the top. 60 is about 3 or 4 ledges. Everyone starts with 60.") +
          '<div class="gcard"><div class="opt"><span><b>Safety floors</b><br><span class="gm g-small">On: a floor every 100 m catches anyone who falls. Off: one slip can send them right back down.</span></span>' +
          '<button type="button" class="g-chip" data-tog="nonets" aria-pressed="' + !setup.nonets + '">' + (setup.nonets ? "Off" : "On") + "</button></div>" +
          '<div class="opt"><span><b>Show top scores</b><br><span class="gm g-small">The top 5 on the board while playing, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          '<div class="gcard"><p class="g-lbl">4. You</p>' + seg("play", [[0, "Watch the class"], [1, "Play along"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (setup.play ? "You climb too, as your own character, and can switch to the class board at any time." : "You see the class board: everyone on the map, the time and the top climbers.") + "</p></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isBb) {
        // Bumper Ball class matches (bumper.js, backend/api/bumper.mjs + live.mjs, Zack 2026-12-12)
        var bbs = function (k, d) { if (setup[k] == null) setup[k] = d; return seg(k, arguments[2]); };
        draw('<div class="spread"><h1>Host a game</h1><span class="pill">' + esc(user.nick) + "</span></div>" + picker +
          '<p class="gm">Kart football. Everyone is shared into two even teams and drives a bumper kart with their own character in it. They answer questions at their own pace to fill their energy and earn gems, then drive into the big ball to knock it into the other team\'s goal. Gems buy kart upgrades at pit stops. Computer karts (all called Bob) fill any gaps so the teams are even. You see the whole arena on the board.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("bumperGems", "gems", 5, [[5, "5"], [10, "10"], [25, "25"], [100, "100"]], "Kart upgrades cost gems. A goal gives 10 more.") +
          '<div class="gcard"><p class="g-lbl">3. Pitches</p>' + bbs("bbPitches", "auto", [["auto", "Auto"], ["1", "One"], ["2", "Two"]]) +
          '<p class="gm g-small" style="margin-top:8px">Two slightly smaller pitches side by side for big classes, with half the class on each. Goals on both count for the team. Auto uses two from 17 players.</p></div>' +
          '<div class="gcard"><p class="g-lbl">4. Arena size</p>' + bbs("bbSize", "auto", [["auto", "Auto"], ["s", "Small"], ["m", "Medium"], ["l", "Big"]]) +
          '<p class="gm g-small" style="margin-top:8px">Auto picks the size and the number of balls from how many are on each pitch.</p></div>' +
          '<div class="gcard"><p class="g-lbl">5. Kart speed</p>' + bbs("bbSpeed", "normal", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]]) + "</div>" +
          '<div class="gcard"><p class="g-lbl">6. Bobs (computer karts)</p>' + bbs("bbLevel", "normal", [["easy", "Easy"], ["normal", "Normal"], ["hard", "Hard"], ["extreme", "Extreme"]]) +
          '<p class="gm g-small" style="margin-top:8px">Bobs fill a short team so both sides have the same number of karts.</p></div>' +
          '<div class="gcard"><div class="opt"><span><b>Energy to drive</b><br><span class="gm g-small">On: driving uses a little energy and boosting a lot, so pupils need to keep answering. When it runs out their kart crawls (they get a warning first).</span></span>' +
          '<button type="button" class="g-chip" data-tog="bbEnergyOff" aria-pressed="' + !setup.bbEnergyOff + '">' + (setup.bbEnergyOff ? "Off" : "On") + "</button></div>" +
          '<div class="opt"><span><b>Show top players</b><br><span class="gm g-small">The top 5 on the board while playing, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isPa) {
        var PP = (window.MBZ_PAINT && window.MBZ_PAINT.PAIRS) || [];
        var pairChips = PP.map(function (p, i) {
          return '<button type="button" class="g-chip pr-pair" data-set="colours" data-v="' + i + '" aria-pressed="' + ((setup.colours || 0) === i) + '"><i style="background:' + p[0].c + '"></i><i style="background:' + p[1].c + '"></i>' + p[0].name + " v " + p[1].name + "</button>"; }).join("");
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Everyone is shared into two even teams. They answer questions at their own pace to earn energy, then run and double jump round a big map of 5 floors as their own character. Every square they run over, and every wall they touch, turns their team\'s colour. Running uses a little energy and each jump uses 5. The team with more of the map at the end wins.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("energy", "energy", 60, [[60, "60"], [100, "100"], [200, "200"], [500, "500"], [1000, "1000"]], "Everyone starts with 60. Running the whole width of the map uses about 130.") +
          '<div class="gcard"><p class="g-lbl">4. Team colours</p><div class="g-seg pr-pairs">' + pairChips + '</div><p class="gm g-small" style="margin-top:8px">Each colour has its own pattern too, so nobody has to rely on colour.</p></div>' +
          '<div class="gcard"><div class="opt"><span><b>Calm mode</b><br><span class="gm g-small">On: once a square is painted it stays that colour, so nobody can paint over the other team.</span></span>' +
          '<button type="button" class="g-chip" data-tog="paintCalm" aria-pressed="' + !!setup.paintCalm + '">' + (setup.paintCalm ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Punching (PvP)</b><br><span class="gm g-small">On: pupils press F next to someone on the other team to knock them back. Each punch costs 15 energy, and anyone just punched is safe for 3 seconds.</span></span>' +
          '<button type="button" class="g-chip" data-tog="paintPvp" aria-pressed="' + !!setup.paintPvp + '">' + (setup.paintPvp ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show top painters</b><br><span class="gm g-small">The top 5 on the board while playing, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          '<div class="gcard"><p class="g-lbl">5. You</p>' + seg("play", [[0, "Watch the class"], [1, "Play along"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (setup.play ? "You join a team and paint too, and can switch to the class board at any time." : "You see the class board: the whole map, everyone on it, the score and the time.") + "</p></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isFi) {
        if (setup.funits !== "weight") setup.funits = "data";
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Everyone answers questions at their own pace to earn energy, then sails out and casts into a sea of data. Every cast uses energy, more in deeper water. Fish come in all sizes, from kilobytes to a super rare terabyte kraken, and two fish of the same kind can be different sizes. There are 5 places to fish (coral reef, kelp forest, open sea, shipwreck, deep trench), each with its own creatures. Catches fill a bag that pupils hold a button to sell to the fish buyer on the beach (or at sell points out at sea), then spend in the beach shop on bigger bags, better rods, faster boats and new places. With the standard 20 energy, most pupils reach all 5 places in a 10 minute game. Most data sold wins (spending never lowers a score).</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("fenergy", "energy", 20, [[20, "20"], [50, "50"], [100, "100"], [250, "250"], [500, "500"]], "A cast uses 4 energy at the reef, 8 in the open sea and 14 in the deep trench. Everyone starts with 20.") +
          '<div class="gcard"><div class="opt"><span><b>Sea surprises</b><br><span class="gm g-small">On: every minute or two something happens by itself: a shark attack (sharks bite fish still in the bag, never sold data), a fish frenzy (casting costs half) or a lucky tide (rare fish bite more).</span></span>' +
          '<button type="button" class="g-chip" data-tog="fishSurprise" aria-pressed="' + !!setup.fishSurprise + '">' + (setup.fishSurprise ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show top scores</b><br><span class="gm g-small">The top 5 on the board while playing, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Sell points out at sea</b>' + info("On: a fish buyer waits at the start of every place (a kelp raft, a trawler, a diver and a submarine), so pupils can sell without sailing all the way back to the beach. The shop is still on the beach.") + "</span>" +
          '<button type="button" class="g-chip" data-tog="fishSell" aria-pressed="' + (setup.fishSell !== false) + '">' + (setup.fishSell !== false ? "On" : "Off") + "</button></div>" +
          '<div class="opt"><span><b>Show the maths</b>' + info("On: after each catch a quick sum flashes by the bag for about a second, like 1.2 MB + 300 KB = 1.5 MB, or 3 MB is more than the 1 MB space left. Good for unit conversion practice.") + "</span>" +
          '<button type="button" class="g-chip" data-tog="fishMaths" aria-pressed="' + !!setup.fishMaths + '">' + (setup.fishMaths ? "On" : "Off") + "</button></div></div>" +
          '<div class="gcard"><p class="g-lbl">4. Sizes in' + info("Data uses KB, MB, GB and TB (1 MB = 1000 KB), for computer science. Weight uses grams, kilograms and tonnes with the same numbers, for younger or other classes.") + "</p>" +
          seg("funits", [["data", "Data (KB, MB, GB)"], ["weight", "Weight (g, kg, tonnes)"]]) + "</div>" +
          '<div class="gcard"><p class="g-lbl">5. You</p>' + seg("play", [[0, "Watch the class"], [1, "Play along"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (setup.play ? "You fish too, as your own character, and can switch to the class board at any time." : "You see the class board: every boat on the sea, the time, big catches and the top fishers.") + "</p></div>" +
          '<p class="gm g-small">While it runs, your board has buttons for Shark attack, Fish frenzy and Lucky tide.</p>' +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isFo) {
        if (!setup.fortLook) setup.fortLook = "snow";
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Everyone answers questions at their own pace. Each right answer gives energy and points (wrong answers lose nothing, and 3 in a row makes a free giant ball). Pupils spend energy making snowballs (or water balloons), fixing their fort or building a bigger one, then click a classmate to throw. A fort with bricks left blocks the hit; with no bricks, the hit knocks off points. Anyone just thrown at is safe for 15 seconds, so nobody gets picked on. Most points wins.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("fortEnergy", "energy", 10, [[10, "10"], [20, "20"], [50, "50"], [100, "100"]], "Rolling a ball costs 10, fixing a fort 25.") +
          '<div class="gcard"><p class="g-lbl">3. Look</p>' + seg("fortLook", [["snow", "Snowball fight"], ["summer", "Water balloons (summer)"]]) +
          '<p class="gm g-small" style="margin-top:8px">' + (setup.fortLook === "summer" ? "Water balloons, sand walls and sandcastles on the beach." : "Snowballs, snow walls, ice walls and igloos.") + "</p></div>" +
          '<div class="gcard"><div class="opt"><span><b>Teams</b><br><span class="gm g-small">Two teams, each sharing one fort. Pupils can only throw at the other team. Highest team total wins.</span></span>' +
          '<button type="button" class="g-chip" data-tog="fortTeams" aria-pressed="' + !!setup.fortTeams + '">' + (setup.fortTeams ? "On" : "Off") + "</button></div></div>" +
          '<p class="gm g-small">While it runs, your board has buttons for ' + (setup.fortLook === "summer" ? "Splash time (double balloons for 30 seconds), Big wave (every fort loses half its bricks)" : "Blizzard (double snowballs for 30 seconds), Thaw (every fort loses half its bricks)") + " and Stop throwing.</p>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else if (isTy) {
        draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
          '<p class="gm">Everyone answers questions at their own pace. Each right answer earns gems, and pupils spend them on upgrades that earn more: a faster CPU, more cores and backups that protect against wrong answers. Most bytes when the time runs out wins.</p>' +
          '<div class="setup">' + topicsCard() +
          '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="gcard"><p class="g-lbl">2. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
          perCard("tyGems", "gems", 1, [[1, "1"], [5, "5"], [10, "10"], [100, "100"]], "Upgrades multiply this. The first upgrade costs 10.") +
          '<div class="gcard"><div class="opt"><span><b>Show top scores</b><br><span class="gm g-small">The top 5 on the board while playing, and the top 3 at the end.</span></span>' +
          '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + !!setup.board + '">' + (setup.board ? "On" : "Off") + "</button></div></div>" +
          pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      } else
      draw('<div class="spread"><h1>' + (pupilRace ? "Host a Class race" : "Host a game") + '</h1><span class="pill">' + esc(pupilRace ? "Friends join at MadeByZack.co.uk/play" : user.nick) + "</span></div>" + picker +
        '<p class="gm">' + (self ? "Everyone answers at their own pace. Each right answer squashes a bug and earns gems (3 in a row earns a bonus). Spend gems on power-ups: a double zap, a shield that saves your streak, or freezing the player just ahead of you for 10 seconds. Most gems when the time runs out wins."
          : "The whole class fights one giant bug together. Each right answer zaps it, and 3 in a row is a power zap.") + "</p>" +
        '<div class="setup">' + topicsCard() +
        '<div style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="gcard"><p class="g-lbl">2. How to play</p>' + seg("pace", [["self", "Pupils at their own pace"], ["teacher", "Teacher-led"]]) +
        '<p class="gm g-small" style="margin-top:8px">' + (self ? "Everyone answers as many questions as they can before the time runs out, and buys power-ups with the gems they earn."
          : "Everyone sees the same question on the board. You show the answer and move on when you're ready.") + "</p></div>" +
        (self ? '<div class="gcard"><p class="g-lbl">3. Game length</p>' + minutesPicker() + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' + perCard("bhGems", "gems", 10, [[10, "10"], [20, "20"], [50, "50"], [100, "100"]], "3 in a row doubles it. Power-ups cost 20 to 40.")
          : '<div class="gcard"><p class="g-lbl">3. Game length (questions)</p>' + seg("n", [[5, "5"], [10, "10"], [15, "15"], [20, "20"], [30, "30"]]) + '<p class="gm g-small" id="avail" style="margin-top:8px"></p></div>' +
            '<div class="gcard"><p class="g-lbl">4. Time per question</p>' + seg("timer", [[0, "No timer"], [20, "20s"], [30, "30s"], [45, "45s"], [60, "60s"]]) + "</div>") +
        '<div class="gcard"><div class="opt"><span><b>Calm mode</b><br><span class="gm g-small">' + (self ? "No freezing, no leaderboard, calm colours." : "No timer, no shaking, calm colours, no top zappers.") + '</span></span>' +
        '<button type="button" class="g-chip" data-tog="calm" aria-pressed="' + setup.calm + '">' + (setup.calm ? "On" : "Off") + "</button></div>" +
        '<div class="opt"><span><b>Show the leaderboard</b><br><span class="gm g-small">' + (self ? "The top 8 on the board while playing, and the top 5 at the end." : "The top 8 after each answer is shown, and the top 5 at the end.") + '</span></span>' +
        '<button type="button" class="g-chip" data-tog="board" aria-pressed="' + (setup.board && !setup.calm) + '"' + (setup.calm ? " disabled" : "") + ">" + (setup.board && !setup.calm ? "On" : "Off") + "</button></div>" +
        (self ? '<div class="opt"><span><b>Mystery packets</b>' + info("After each right answer, pupils pick 1 of 3 secret packets: extra gems, double gems, losing some, stealing from the player just ahead, swapping scores, a shield, or making someone's screen wobble. Your board shows what happens. Off in calm mode.") + "</span>" +
          '<button type="button" class="g-chip" data-tog="packets" aria-pressed="' + (!!setup.packets && !setup.calm) + '"' + (setup.calm ? " disabled" : "") + ">" + (setup.packets && !setup.calm ? "On" : "Off") + "</button></div>" : "") + "</div>" +
        pickOpt() + '<button type="button" class="gbtn" id="create">Open the lobby</button><p role="status" id="setmsg">' + esc(msg || "") + "</p></div></div>");
      function avail() {
        (isDraw ? drawWords() : bank()).then(function (b) {
          var n = setup.subs.reduce(function (a, s) { return a + (b[s] || []).length; }, 0);
          var el = document.getElementById("avail");
          if (el) el.textContent = setup.subs.length ? n + (isDraw ? " words" : " questions") + " in the topics you picked." : "Pick at least one topic.";
        });
      }
      avail();
      var pg = document.getElementById("pickgame");
      if (pupilRace) { pg.textContent = "Back to Type Trek"; pg.onclick = function () { location.href = "/type/#games"; }; } else pg.onclick = function () { pickScreen(); };
      // Pixel Pictures: show the teacher every word in the topics they picked
      var pv = document.getElementById("preview");
      if (pv) {
        var fill = function () {
          drawWords().then(function (b) {
            var el = document.getElementById("pwords"); if (!el) return;
            el.innerHTML = setup.subs.filter(function (x) { return b[x]; }).map(function (x) {
              var sb = CFG.subs[x] || {};
              return '<p class="g-lbl" style="margin-top:10px">' + esc(x + " " + (sb.short || sb.name || "")) + " (" + b[x].length + ")</p><p>" +
                b[x].map(function (w) { return '<span class="g-pw" title="' + esc(w[3]) + '">' + esc(w[0]) + "</span>"; }).join(" ") + "</p>";
            }).join("") || '<p class="gm">Pick a topic first.</p>';
          });
        };
        pv.addEventListener("toggle", function () { previewOpen = pv.open; if (pv.open) fill(); });
        if (pv.open) fill();
      }
      mountTopics(TOPICS, isDraw, function () { avail(); if (pv && pv.open) fill(); });
      tidySetup();
      function save() { put("mbz-host-setup", setup); setupScreen(); }
      root.querySelectorAll("[data-set]").forEach(function (b) { b.onclick = function () {
        var k = b.getAttribute("data-set"), v = b.getAttribute("data-v"); setup[k] = k === "pace" || k === "geoMap" || k === "fortLook" || k === "names" || k === "endShow" || k === "raceKind" || k === "raceTopic" || k === "funits" || /^bb[A-Z]/.test(k) ? v : +v; save(); }; });
      // The words for Pixel Pictures, spread across the topics picked
      function drawGame() {
        return drawWords().then(function (b) {
          var words = [];
          setup.subs.forEach(function (sub) { (b[sub] || []).forEach(function (x) { words.push({ w: x[0], alt: x[1] ? x[1].split("|") : [], no: x[4] ? x[4].split("|") : [], tip: x[2], why: x[3], hint: x[5] || "", t: sub }); }); });
          return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: { full: setup.guardFull !== false }, mode: "draw", words: shuffle(words).slice(0, 120), settings: { rounds: setup.rounds, secs: setup.secs, hints: setup.hints, board: setup.board, boing: !!setup.drawBoing, startTimer: !setup.drawNoStart, feed: !!setup.drawFeed } });
        });
      }
      root.querySelectorAll("[data-per]").forEach(function (inp) { inp.onchange = function () {
        var k = inp.getAttribute("data-per"), v = Math.round(+inp.value);
        if (v >= 1 && v <= 99999) { setup[k] = v; save(); root.querySelectorAll('[data-set="' + k + '"]').forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-v") === v)); }); }
        else inp.value = setup[k] || +inp.getAttribute("data-def");
      }; });
      var enIn = document.getElementById("energy");
      if (enIn) enIn.onchange = function () {
        var v = Math.round(+enIn.value);
        if (v >= 5 && v <= 5000) { setup.energy = v; save(); } else enIn.value = setup.energy || 60;
      };
      var feIn = document.getElementById("fenergy");
      if (feIn) feIn.onchange = function () {
        var v = Math.round(+feIn.value);
        if (v >= 5 && v <= 2000) { setup.fenergy = v; save(); } else feIn.value = setup.fenergy || 20;
      };
      var grIn = document.getElementById("georounds");
      if (grIn) grIn.onchange = function () {
        var v = Math.round(+grIn.value);
        if (v >= 1 && v <= 20) { setup.geoRounds = v; save(); } else grIn.value = setup.geoRounds || 5;
      };
      var gsIn = document.getElementById("geosecs");
      if (gsIn) gsIn.onchange = function () {
        var v = Math.round(+gsIn.value);
        if (v >= 10 && v <= 600) { setup.geoSecs = v; save(); } else gsIn.value = setup.geoSecs || 90;
      };
      var mins = document.getElementById("mins");
      var gpen = document.getElementById("gpen");
      if (gpen) gpen.onchange = function () {
        var m = Math.round(+gpen.value);
        if (m >= 0 && m <= 60) { setup.guardPen = m; save(); } else gpen.value = setup.guardPen == null ? 5 : setup.guardPen;
      };
      if (mins) mins.onchange = function () {
        var m = Math.round(+mins.value);
        if (m >= 1 && m <= 60) { setup.minutes = m; save(); } else mins.value = setup.minutes || 8;
      };
      root.querySelectorAll("[data-tog]").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-tog"); setup[k] = k === "geoMove" || k === "guardFull" || k === "fishSell" ? setup[k] === false : !setup[k]; save(); }; });
      // Pin Point: the teacher's browser finds random Street View places, then the game is made with them
      // Class race / Class test: the teacher's browser picks the text from Type Trek's data
      function raceGame() {
        var TK = window.MBZ_TK;
        if (!TK) return Promise.resolve({ _status: 0, error: "server" });
        var rk = setup.raceKind === "test" ? "test" : "race", topic = setup.raceTopic || "any", lvl = setup.raceLevel || 3;
        return TK.data(CFG.typing).then(function () {
          var words = rk === "race" ? setup.raceWords || 40 : Math.round((setup.raceMins || 2) * 75);
          var text = TK.passage({ pack: topic === "any" ? "" : topic, level: lvl, words: words + 5, seed: Date.now() });
          if (topic === "code") text = text.split("\n").slice(0, Math.max(4, Math.round(words / 4))).join("\n");
          else text = text.split(" ").slice(0, words).join(" ");
          var names = { any: "Any topic", everyday: "Everyday", ks3: "KS3 topics", gcse: "GCSE topics", code: "Code" };
          return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium",
            guard: { full: setup.guardFull !== false, kick: +setup.guardKick || 0 }, mode: "race", text: text,
            settings: { kind: rk, level: lvl, topic: names[topic] || "", minutes: rk === "race" ? 5 : setup.raceMins || 2, board: !!setup.board } });
        }, function () { return { _status: 0, error: "server" }; });
      }
      function geoGame() {
        var rounds = setup.geoRounds || 5, msgEl = document.getElementById("setmsg");
        return window.MBZ_PIN.findPlaces(setup.geoMap || "world", rounds, function (t) { if (msgEl) msgEl.textContent = t; }).then(function (places) {
          return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: { full: setup.guardFull !== false }, mode: "geo", places: places, settings: { rounds: rounds, secs: setup.geoSecs == null ? 90 : setup.geoSecs, map: setup.geoMap || "world", move: setup.geoMove !== false, board: setup.board } });
        }, function (e) { return { _status: 0, error: (e && e.message) || "maps_load" }; });
      }
      document.getElementById("create").onclick = function () {
        if (!setup.subs.length && !isGeo && !isRa) { document.getElementById("setmsg").textContent = "Pick at least one topic."; return; }
        document.getElementById("setmsg").textContent = "Setting up...";
        (isGeo ? geoGame() : isRa ? raceGame() : isDraw ? drawGame() : bank().then(function (b) {
          var qs = pickQuestions(b, setup.subs, setup.pace === "self" || isTy || isCl || isFi || isFo || isPa || isBb ? 40 : setup.n);
          if (isCl) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "climb", questions: qs, settings: { minutes: setup.minutes || 8, board: setup.board, energy: setup.energy || 60, nets: !setup.nonets } });
          if (isBb) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "bumper", questions: qs, settings: { minutes: setup.minutes || 5, board: !!setup.board, pitches: setup.bbPitches || "auto", size: setup.bbSize || "auto", speed: setup.bbSpeed || "normal", level: setup.bbLevel || "normal", energy: !setup.bbEnergyOff, gems: setup.bumperGems || 5 } });
          if (isPa) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "paint", questions: qs, settings: { minutes: setup.minutes || 8, board: setup.board, energy: setup.energy || 60, colours: setup.colours || 0, calm: !!setup.paintCalm, pvp: !!setup.paintPvp } });
          if (isFi) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "fish", questions: qs, settings: { minutes: setup.minutes || 8, board: setup.board, energy: setup.fenergy || 20, surprises: !!setup.fishSurprise, units: setup.funits === "weight" ? "weight" : "data", sellPoints: setup.fishSell !== false, maths: !!setup.fishMaths } });
          if (isFo) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "fort", questions: qs, settings: { minutes: setup.minutes || 8, look: setup.fortLook || "snow", teams: !!setup.fortTeams, energy: setup.fortEnergy || 10 } });
          if (isTy) return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "tycoon", questions: qs, settings: { minutes: setup.minutes || 8, board: setup.board, gems: setup.tyGems || 1 } });
          if ((setup.pace || "self") === "self") return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), mode: "bounty", questions: qs, settings: { minutes: setup.minutes || 8, calm: setup.calm, board: setup.board, packets: !!setup.packets && !setup.calm, gems: setup.bhGems || 10 } });
          return call("/game/create", { pickSecs: setup.pickSecs == null ? 60 : setup.pickSecs, names: setup.names === "typed" ? "typed" : "random", endShow: setup.endShow === "board" ? "board" : "podium", guard: guardOf(), questions: qs, settings: { pace: setup.pace || "self", minutes: setup.minutes || 8, timer: setup.timer, calm: setup.calm, board: setup.board } });
        })).then(function (r) {
          if (r._status !== 200) { document.getElementById("setmsg").textContent = errText(r.error); return; }
          put("mbz-hosting", { code: r.code, at: Date.now() }); autoShown = {}; lastHp = null;
          // Cloud Climb and Data Fishing: the teacher can play along as a player too
          ((isCl || isFi || isGeo || isPa) && setup.play ? call("/game/join", { code: r.code }) : Promise.resolve()).then(function () { startPolling(r.code, onState); });
        }).catch(function () { document.getElementById("setmsg").textContent = "Can't reach the game server."; });
      };
    }

    function act(path, extra) {
      var b = Object.assign({ code: poll.code }, extra || {});
      if (path === "/game/end" && window.MBZA && MBZA.tellEnd) MBZA.tellEnd(b.code);
      // If a button's request fails, say so (it used to do nothing, which looked frozen)
      return call(path, b).then(function (r) { if (r._status !== 200) setStatus(errText(r.error) || "That didn't work. Try again."); return r; },
        function (e) { setStatus("Can't reach the game server. Check the internet connection."); throw e; });
    }
    var lastKey = "";

    // Leaving the host page. Before the game starts (choosing, setup, lobby) any menu link just goes,
    // and an open lobby is closed so pupils aren't left waiting. Once the game is running, the teacher
    // is asked first; ending it then goes where they clicked.
    var hostPhase = null;
    function running() { return !!(poll.code && get("mbz-hosting") && hostPhase && hostPhase !== "lobby" && hostPhase !== "done"); }
    function endNow(keep) {
      var c = poll.code, t = token(); put("mbz-hosting", null); hostPhase = null; stopPolling();
      if (c && window.MBZA && MBZA.tellEnd) MBZA.tellEnd(c);
      if (!c) return Promise.resolve();
      return fetch(API + "/game/end", { method: "POST", keepalive: !!keep, headers: { "content-type": "application/json", authorization: "Bearer " + t }, body: JSON.stringify({ code: c }) }).catch(function () {});
    }
    function askEnd(go) {
      var d = document.createElement("dialog");
      d.className = "g-dialog";
      d.innerHTML = '<p class="g-big">End the game?</p><p class="gm">The game is still running. If you end it now, it stops for everyone.</p>' +
        '<div class="g-row" style="gap:10px;flex-wrap:wrap;margin-top:12px"><button type="button" class="gbtn" data-keep>Keep playing</button>' +
        '<button type="button" class="gbtn g-ghost" data-end>End the game and leave</button></div>';
      // Outside the game area (which is redrawn every second) but with its colours
      var w = document.createElement("div");
      w.className = "game"; w.style.display = "contents"; if (root.getAttribute("data-g")) w.setAttribute("data-g", root.getAttribute("data-g"));
      w.appendChild(d); document.body.appendChild(w);
      var close = function () { d.close(); w.remove(); };
      d.querySelector("[data-keep]").onclick = close;
      d.querySelector("[data-end]").onclick = function () { d.querySelector("[data-end]").disabled = true; endNow(false).then(function () { close(); go(); }); };
      d.addEventListener("cancel", function () { w.remove(); });
      d.showModal();
      d.querySelector("[data-keep]").focus();
    }
    document.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || a.target === "_blank") return;
      if (a.origin !== location.origin || (a.pathname === location.pathname && a.hash && a.search === location.search)) return;
      if (!poll.code || !get("mbz-hosting")) return;
      if (running()) { ev.preventDefault(); askEnd(function () { location.href = a.href; }); return; }
      if (hostPhase === "lobby") endNow(true);   // close the empty lobby, then go
    }, true);
    window.addEventListener("beforeunload", function (ev) { if (running()) { ev.preventDefault(); ev.returnValue = ""; } });
    // The lobby's pick timer on the board, with a button for more time
    function hostLeft(s) { var c = s.crew || {}; return c.ends ? Math.max(0, (c.ends - (Date.now() + (s.offset || 0))) / 1000) : null; }
    function hostPick(s) {
      var c = s.crew || {};
      if (!c.secs) return (c.unpicked ? '<p class="gm g-small">' + c.unpicked + " still picking a character.</p>" : "");
      return '<div class="gcard g-picktime"><p class="g-lbl">Time to pick a character</p><div class="timer" aria-hidden="true"><i></i></div>' +
        '<p class="g-row" style="gap:10px;flex-wrap:wrap;margin-top:8px"><span id="hpicktl" class="g-big tabnum"></span>' +
        (c.ends ? '<button type="button" class="gbtn g-ghost g-small" id="addtime">Add 30 seconds</button>' : "") + "</p>" +
        '<p class="gm g-small" id="hpickinfo"></p></div>';
    }
    function hostPickTick(s) {
      var c = s.crew || {}, t = hostLeft(s), el = document.getElementById("hpicktl"), info = document.getElementById("hpickinfo"), bar = root.querySelector(".g-picktime .timer i");
      if (!el) return;
      if (bar) bar.style.width = (t == null ? 100 : Math.min(100, 100 * t / Math.max(1, c.secs))) + "%";
      el.textContent = t == null ? mmss(c.secs) : mmss(t);
      info.textContent = t == null ? "The timer starts when the first pupil joins." : (c.unpicked ? c.unpicked + " still picking. " : "Everyone has picked. ") +
        (t > 0 ? "The game starts by itself when the time runs out." : "Starting...");
    }
    // When the pick timer runs out, start the game (once), just as if the Start button was pressed
    var autoDone = {};
    function autoStart(s) {
      var t = hostLeft(s);
      if (t == null || t > 0 || autoDone[s.code] || !s.players) return;
      autoDone[s.code] = true;
      act("/game/next").then(function (r) {
        if (r._status !== 200) { var g = document.getElementById("hpickinfo"); if (g) g.textContent = errText(r.error) + " Press Start the game when you're ready."; }
        refresh(onState);
      });
    }
    function onState(s, prev, err) {
      if (err) { put("mbz-hosting", null); hostPhase = null; setupScreen(errText(err)); return; }
      // A saved game this browser isn't the host of (e.g. made with an older pass): forget it, back to the game menu
      if (s.amHost === false) { put("mbz-hosting", null); hostPhase = null; stopPolling(); pickScreen(); return; }
      theme(s);
      var was = hostPhase;
      hostPhase = s.phase;
      if (window.MBZFX) {
        MBZFX.role("host");
        if (s.phase === "lobby" && was !== "lobby") MBZFX.reset();
        if (was === "lobby" && s.phase !== "lobby" && s.phase !== "done") { if (s.mode === "race") MBZFX.countdown(goIn(s)); else intro(s, true); }
        if (was === "lobby" && s.phase === "live" && s.mode === "race" && !s.joined) setTimeout(function () { howCard(s, 10000); }, Math.max(0, goIn(s) || 0) + 300);
        if (was !== "done" && s.phase === "done" && !root.querySelector(".fx-pdwrap")) setTimeout(function () { MBZFX.finale(root, true, s); }, 60);
      }
      var isDraw = s.mode === "draw", isClimb = s.mode === "climb" || s.mode === "fish" || s.mode === "paint", M = modeOf(s);
      // Cloud Climb and Data Fishing can be started with no pupils: the teacher joins and plays on their own
      var canPlay = isClimb || s.mode === "geo";   // games the teacher can join as a player
      var solo = canPlay && !s.players;
      if (M) s.boss = s.boss || { max: 0, hp: 0, zaps: 0 };
      var top = '<div class="spread"><span class="pill">' + ({ draw: "Pixel Pictures", tycoon: "Server Tycoon", bounty: "Bug Hunt", climb: "Cloud Climb", fish: "Data Fishing", geo: "Pin Point", fort: "Fort Fight", paint: "Paint Rush", bumper: "Bumper Ball", race: s.settings && s.settings.kind === "test" ? "Class test" : "Class race" }[s.mode] || "Bug Hunt") + "</span>" +
        // The join code, big and clear in every game (Zack, 2026-12-10). Click it or press Alt+J for the full join card.
        '<button type="button" class="g-joinpill" data-joincard title="Show how to join">' + ICO.globe + "<span>" + esc(CFG.joinUrl || location.host + "/play") + '</span><span class="g-jcode tabnum">' + esc(s.code.slice(0, 3) + " " + s.code.slice(3)) + '</span></button>' +
        '<span class="g-row"><span class="pill tabnum">' + s.players + " player" + (s.players === 1 ? "" : "s") + "</span>" +
        '<button type="button" class="gbtn g-ghost g-small" id="fs">' + ICO.full + "Full screen</button></span></div>";
      if (M && s.phase !== "lobby") {
        M.host(s, helpers({ act: act, hostTop: function () { return top; }, refresh: function () { refresh(onState); },
          again: function () { M.reset(); setupScreen(); document.getElementById("create").click(); },
          back: function () { M.reset(); setupScreen(); } }));
        fullScreenBtn(); return;
      }
      var tl = timeLeft(s);
      // Show the answer automatically when everyone has answered or time is up
      if (s.phase === "question" && !autoShown[s.qi] && ((s.answered >= s.players && s.players > 0) || (tl != null && tl <= 0))) {
        autoShown[s.qi] = true; act("/game/next");
      }
      var key = [s.phase, s.qi, s.players, s.answered, s.boss.hp, askKick, (s.names || []).map(function (n) { return n.pid + n.nick + (n.nodraw ? "x" : "") + (n.look ? "+" : ""); }).join(), (s.order || []).join(), s.crew && s.crew.ends].join("|");
      if (s.phase === "lobby") autoStart(s);
      if (key === lastKey && s.phase === "lobby") { hostPickTick(s); return; }
      if (key === lastKey) { var bar = root.querySelector(".timer i"), t = root.querySelector("#tleft");
        if (s.phase === "live" && t) t.textContent = mmss(tl);
        else if (bar && tl != null) { bar.style.width = (100 * tl / s.settings.timer) + "%"; t.textContent = Math.ceil(tl) + "s"; } return; }
      lastKey = key;
      var hit = lastHp != null && s.boss.hp < lastHp, healed = lastHp != null && s.boss.hp > lastHp, hits = hit ? lastHp - s.boss.hp : 0;
      lastHp = s.boss.hp;
      if (hit) setTimeout(function () { zapBug(hits); }, 30);
      if (s.phase === "lobby") {
        var names = (s.names || []).map(function (n) {
          return '<button type="button" class="pl' + (askKick === n.pid ? " ask" : "") + '" data-pid="' + esc(n.pid) + '">'+
            (n.look === "guest" ? GUEST_FACE : window.MBZA && n.look ? '<span class="av av-px">' + window.MBZA.svg(window.MBZA.CROP.head, n.look) + "</span>"
                         : '<span class="av g-q" aria-label="still picking">?</span>') +
            '<span' + (n.gold ? ' class="g-gold"' : "") + ">" + esc(askKick === n.pid ? "Remove " + n.nick + "?" : n.nick) + "</span>" + (askKick === n.pid ? '<span class="g-pin g-rm">Click again</span>' : "") +
            (n.look === "guest" ? '<span class="g-pin">Guest</span>' : "") + (n.pin && window.MBZ_BADGES && window.MBZ_BADGES[n.pin] ? '<span class="g-pin">' + esc(window.MBZ_BADGES[n.pin]) + "</span>" : "") + "</button>";
        }).join("");
        // How to join, the same in every game: three numbered steps with icons, the code in big separate boxes
        // (only digits, so nothing to mix up), and a button that reads it all out (SEN / EAL friendly)
        var digits = s.code.split("").map(function (d, i) { return '<span class="g-dig' + (i === 3 ? " g-gap" : "") + '">' + esc(d) + "</span>"; }).join("");
        draw(top + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">' +
          '<ol class="g-steps" aria-label="How to join">' +
          '<li><span class="g-stepn">1</span><span class="g-stepico">' + ICO.globe + '</span><div><p class="g-steplbl">Go to</p>' +
            '<button type="button" class="g-url" id="copyjoin" title="Copy a join link with the code in it">' + esc(CFG.joinUrl || location.host + "/play") + "</button></div>" +
            (window.MBZQR ? '<span class="g-qr" title="Scan to join">' + window.MBZQR("https://madebyzack.co.uk/play/?code=" + s.code) + '<span class="gm g-small">or scan</span></span>' : "") + "</li>" +
          '<li><span class="g-stepn">2</span><span class="g-stepico">' + ICO.keys + '</span><div><p class="g-steplbl">Type the code</p>' +
            '<p class="g-digits tabnum" aria-label="Game code ' + esc(s.code.split("").join(" ")) + '">' + digits + "</p></div></li>" +
          '<li><span class="g-stepn">3</span><span class="g-stepico">' + ICO.person + '</span><div><p class="g-steplbl">' + (s.typed ? "Type your name, then pick a character" : "Pick a character") + "</p></div></li>" +
          "</ol>" +
          '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="saycode">' + ICO.speaker + 'Read it out</button>' +
          '<span class="gm g-small" id="copied" role="status">Click the address to copy a join link.</span></div>' +
          '<div id="tellcls"></div>' + hostPick(s) +
          '<div class="players" aria-live="polite">' + (names || '<p class="gm">Waiting for players to join...</p>') + "</div>" +
          (names ? '<p class="gm g-small">' + ICO.remove + (s.typed ? " Click a name to remove that pupil. They can join again with a different name." : " Click a name to remove that player.") + "</p>" : "") +
          (isDraw && M && names ? '<div class="gcard"><p class="g-lbl">Who draws</p><div id="dwholist">' + M.who(s, helpers({}), false) + "</div></div>" : "") + "</div>" +
          '<div class="bugwrap g-lobside"><div class="gcard g-howlob"><p class="g-lbl">How to play</p>' + howSteps(howKey(s)) + "</div>" +
          '<button type="button" class="gbtn g-startbig" id="go"' + (s.players >= (isDraw ? 2 : 1) || solo ? "" : " disabled") + ">" + ICO.play + (solo ? "Start on my own" : "Start the game") + "</button>" +
          (solo ? '<p class="gm g-small">No one has joined yet. You can start now and play on your own, or wait for pupils.</p>' : "") +
          (isDraw && s.players < 2 ? '<p class="gm g-small">Pixel Pictures needs at least 2 players.</p>' : !solo && !s.players ? '<p class="gm g-small">Start works once the first pupil joins.</p>' : "") +
          '<div class="g-lobsmall">' + (canPlay && s.players && !s.joined ? '<button type="button" class="gbtn g-ghost g-small" id="joinme">Play along too</button>' : "") +
          '<button type="button" class="gbtn g-ghost g-small" id="cancel">Cancel game</button></div></div></div>');
        if (window.MBZFX) MBZFX.lobby(root);
        root.querySelectorAll("[data-pid]").forEach(function (b) { b.onclick = function () {
          var p = b.getAttribute("data-pid");
          if (askKick === p) { askKick = null; act("/game/kick", { pid: p }); } else askKick = p;
          lastKey = ""; onState(s); }; });
        document.getElementById("saycode").onclick = function () {
          if (!window.speechSynthesis) return;
          var u = new SpeechSynthesisUtterance("Go to made by zack dot co dot uk slash play. Type the code: " + s.code.split("").join(", ") + ". " + (s.typed ? "Then type your name." : "Then pick a character."));
          u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u);
        };
        document.getElementById("copyjoin").onclick = function () {
          var link = location.origin + "/play/?code=" + s.code, msg = document.getElementById("copied");
          var done = function () { msg.textContent = "Join link copied: " + link; };
          (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(done, function () { msg.textContent = "Copy this join link: " + link; });
        };
        var addt = document.getElementById("addtime");
        if (addt) addt.onclick = function () { addt.disabled = true; act("/game/picktime", { add: 30 }).then(function () { refresh(onState); }); };
        hostPickTick(s);
        if (window.MBZA && MBZA.tellClass) MBZA.tellClass(document.getElementById("tellcls"), s.code, gameTitle(s));
        var jm = document.getElementById("joinme");
        if (jm) jm.onclick = function () { jm.disabled = true; act("/game/join").then(function () { lastKey = ""; refresh(onState); }); };
        document.getElementById("go").onclick = function () { (solo ? act("/game/join") : Promise.resolve({ _status: 200 })).then(function (j) { return j._status === 200 ? act("/game/next") : j; }).then(function (r) { if (r._status !== 200) { var g = document.getElementById("go"); if (g) g.insertAdjacentHTML("afterend", '<p class="gm g-small" role="status">' + esc(errText(r.error)) + "</p>"); } }); };
        if (isDraw && M) M.bindWho(document.getElementById("dwholist"), helpers({ act: act }));
        document.getElementById("cancel").onclick = function () { act("/game/end").then(function () { put("mbz-hosting", null); setupScreen(); }); };
      } else if (s.phase === "live") {
        var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0;
        var squad = (s.top || []).slice().sort(function (a, b) { return a.nick < b.nick ? -1 : 1; }).map(function (t) {
          var lit = zapsBefore[t.pid] != null && t.zaps > zapsBefore[t.pid]; zapsBefore[t.pid] = t.zaps;
          return '<span class="g-mate' + (lit ? " g-lit" : "") + '" title="' + esc(t.nick) + '">' + face(t) + "</span>"; }).join("");
        var leaders = s.settings.board ? boardHTML(s.top, 8) : "";
        draw(top + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
          '<p class="g-big">Answer as many questions as you can!</p>' +
          '<p class="joincode tabnum" id="tleft" aria-label="Time left">' + mmss(tl) + "</p>" +
          '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div>' +
          '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + s.boss.zaps + '</div><div class="gm">zaps</div></div></div>' +
          leaders +
          '<div class="g-squad" aria-hidden="true">' + squad + "</div>" +
          '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div>' +
          '<div class="bugwrap">' + bugSVG(hit ? "g-hit" : "") + hpBar(s.boss) + "</div></div>");
        var end2 = document.getElementById("end");
        end2.onclick = function () {
          if (end2.getAttribute("data-sure")) act("/game/end"); else { end2.setAttribute("data-sure", "1"); window.mbzSure(end2); }
        };
      } else if (s.phase === "question" || s.phase === "reveal") {
        var rev = s.phase === "reveal";
        var heal = rev && s.heal ? '<p class="gcard">Fewer than half got that right, so the bug healed a little.</p>' : "";
        draw(top + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
          '<div class="spread"><span class="pill">Question ' + (s.qi + 1) + " of " + s.nq + " · " + esc(s.q.t) + "</span>" +
          '<span class="pill tabnum">' + (rev ? s.right + " of " + s.answered + " right" : s.answered + " of " + s.players + " answered") + "</span>" +
          (tl != null ? '<span class="pill tabnum" id="tleft">' + Math.ceil(tl) + "s</span>" : "") + "</div>" +
          (tl != null ? '<div class="timer" aria-hidden="true"><i style="width:' + (100 * tl / s.settings.timer) + '%"></i></div>' : "") +
          '<p class="g-big g-qt">' + esc(s.q.q) + "</p>" +
          (rev ? answersHTML(s.q, { right: s.q.c, counts: s.counts, total: s.answered }) + '<p class="g-fb g-ok">' + esc(s.q.why) + "</p>" + heal +
                 (s.settings.board ? boardHTML(s.top, 8) : "")
               : answersHTML(s.q, {}) + '<div class="g-squad" aria-label="Who has answered">' + (s.names || []).map(function (n) {
                   return '<span class="g-mate' + (n.done ? " g-done" : " g-wait") + '" title="' + esc(n.nick) + '">' + face(n) + "</span>"; }).join("") + "</div>") +
          '<div class="g-row"><button type="button" class="gbtn" id="nx">' + (rev ? (s.boss.hp <= 0 || s.qi >= s.nq - 1 ? "See the results" : "Next question") : "Show the answer") + "</button>" +
          (!rev ? '<button type="button" class="gbtn g-ghost g-small" id="say">' + ICO.speaker + "Read aloud</button>" : "") +
          '<button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div>' +
          '<div class="bugwrap">' + bugSVG(hit ? "g-hit" : healed ? "heal" : "") + hpBar(s.boss) +
          '<p class="gm tabnum">' + s.boss.zaps + " zaps so far</p></div></div>");
        document.getElementById("nx").onclick = function () { autoShown[s.qi] = true; act("/game/next"); };
        var say = document.getElementById("say"); if (say) say.onclick = function () { speak(s.q); };
        var end = document.getElementById("end");
        end.onclick = function () {
          if (end.getAttribute("data-sure")) act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); }
        };
      } else if (s.phase === "done") {
        put("mbz-hosting", null);
        stopPolling();
        var rows = resultsCard(s.perQ);
        var showTop = s.settings.board ? (s.top || []).slice(0, 5) : [];
        var all = (s.top || []).map(function (t) { return "<li>" + nameHTML(t) + '<span class="tabnum">' + t.right + " right · " + t.zaps + (t.zaps === 1 ? " zap" : " zaps") + "</span></li>"; }).join("");
        draw(top + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
          '<h2 class="g-big">' + (s.win ? "The class squashed the bug!" : "The bug got away this time.") + "</h2>" +
          '<p class="gm">' + s.boss.zaps + " zaps from " + s.players + " player" + (s.players === 1 ? "" : "s") + ".</p>" +
          boardHTML(showTop, 5, "Top zappers") +
          rows +
          '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + all + "</ol></details>" +
          '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
          '<div class="bugwrap">' + bugSVG(s.win ? "g-dead" : "") + hpBar(s.boss) + "</div></div>");
        document.getElementById("again").onclick = function () { setupScreen(); document.getElementById("create").click(); };
        document.getElementById("new").onclick = function () { setupScreen(); };
      }
      fullScreenBtn();
    }
    function fullScreenBtn() {
      var fs = document.getElementById("fs");
      if (fs) fs.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(function () {}); };
    }
    // The big join card over the game (host only): Alt+J or the join pill shows and hides it. It stays open
    // through redraws until it is closed, and sits inside the full screen box when the board is full screen.
    var JC = { el: null, open: false };
    function joinCard(open) {
      var s = poll.last, code = s && s.code;
      JC.open = open == null ? !JC.open : !!open;
      if (!JC.open || !code || s.phase === "done") { JC.open = false; if (JC.el) JC.el.hidden = true; return; }
      if (!JC.el) {
        JC.el = document.createElement("div"); JC.el.className = "g-joincard-big"; JC.el.setAttribute("role", "dialog"); JC.el.setAttribute("aria-label", "How to join");
        JC.el.addEventListener("click", function () { joinCard(false); });
      }
      var link = "https://madebyzack.co.uk/play/?code=" + code;
      JC.el.innerHTML = '<div class="g-jc-in"><p class="g-jc-t">Join the game</p>' +
        '<div class="g-jc-row"><div><p class="g-steplbl">1. Go to</p><p class="g-jc-url">' + esc(CFG.joinUrl || location.host + "/play") + "</p>" +
        '<p class="g-steplbl">2. Type the code</p><p class="g-digits tabnum">' + code.split("").map(function (d, i) { return '<span class="g-dig' + (i === 3 ? " g-gap" : "") + '">' + esc(d) + "</span>"; }).join("") + "</p></div>" +
        (window.MBZQR ? '<div class="g-jc-qr">' + window.MBZQR(link) + '<span>or scan</span></div>' : "") + "</div>" +
        '<p class="gm g-small">Click anywhere to hide this.</p></div>';
      if (JC.el.parentNode !== root) root.appendChild(JC.el);
      JC.el.hidden = false;
    }
    document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("[data-joincard]")) joinCard(); });
    window.addEventListener("keydown", function (ev) {
      if (ev.altKey && (ev.code === "KeyJ" || (ev.key || "").toLowerCase() === "j") && poll.last && poll.last.amHost) { ev.preventDefault(); joinCard(); }
      else if (ev.key === "Escape" && JC.open) joinCard(false);
    });
    // Clickers and keyboards: Space, Enter, Page Down or the right arrow press the main button
    document.addEventListener("keydown", function (ev) {
      if (ev.defaultPrevented || ev.target.closest("input,select,textarea,button")) return;
      // Playing along in Cloud Climb: 1 to 4 answer the question, like they do for pupils
      if (/^[1-4]$/.test(ev.key)) { var a = root.querySelector('#c-q .ans button[data-i="' + (ev.key - 1) + '"]'); if (a) { a.click(); return; } }
      if ([" ", "Enter", "PageDown", "ArrowRight"].indexOf(ev.key) >= 0) {
        var b = document.getElementById("nx") || document.getElementById("go");
        if (b && !b.disabled) { ev.preventDefault(); b.click(); }
      }
    });
    boot();
  }

  // The old "Leave this game" bar above the game was replaced by the Exit button in the game's corner (placeCtrl).
  (function () {
    // While a game is open, the page becomes the game: no site header or footer, and the game fits the window
    // exactly, so nothing scrolls (scrolling over a map would zoom it instead). Zack, 2026-12-06.
    var focusOn = false;
    setInterval(function () {
      if (!!poll.code !== !!(CTRL.el && !CTRL.el.hidden)) placeCtrl();
      // The end podium keeps the game look too (game test 2026-12-12: it used to drop into a normal page with the site bar,
      // so on a laptop or projector the podium sat below the screen). "See the full results" closes it and the page returns.
      var want = !!poll.code || !!root.querySelector(":scope > .fx-pdwrap:not(.fx-pdshut)");
      if (want !== focusOn) { focusOn = want; document.documentElement.classList.toggle("g-focus", want); if (want) window.scrollTo(0, 0); fit(true); }
    }, 500);
  })();

  // Solo game pages (data-role="solo", e.g. Bumper Ball practice): no joining or hosting. They get the same shell as
  // the hosted games: the redraw, top row buttons, time bar, How to play slides and card, answer buttons and the
  // topic picker. play(state) opens the game view (state like a hosted one: mode, phase, startAt, endsAt, settings).
  if (ROLE === "solo") window.MBZ_SHELL = { root: root, esc: esc, get: get, put: put, draw: draw, ICO: ICO, mmss: mmss, shuffle: shuffle, speak: speak,
    answersHTML: answersHTML, bank: bank, pickQuestions: pickQuestions, gameIcon: gameIcon, intro: intro, howCard: howCard, howClose: howClose, fit: fit,
    topicsCard: topicsCard, topics: function (st, key, TOPICS, changed) { tpSetup = st; tpKey = key; mountTopics(TOPICS, false, changed || function () {}); },
    play: function (state) { state.offset = 0; poll.last = state; poll.code = "solo"; placeCtrl(); return state; },
    stop: function () { stopPolling(); placeCtrl(); howClose(); } };
  else if (ROLE === "host") host(); else student();
})();
