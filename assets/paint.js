/* Paint Rush: two teams paint a big map of squares by running over them.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_PAINT.student(s, H) or MBZ_PAINT.host(s, H).
   The map is the same for every game: 160 squares across and 60 up, 5 floors, the left half a mirror of
   the right, a base for each team at each end. Running and jumping use energy (right answers give more).
   Any square you run over, and any wall you touch, turns your team's colour. The server (backend/api/paint.mjs)
   keeps who painted what and when; the last painter wins a square (calm mode: the first). */
(function () {
  // ---- the map --------------------------------------------------------------------
  var MW = 160, MH = 60, TS = 16;   // squares across and up, and units per square (the server uses the same numbers)
  var JUMP_COST = 5, WALK_COST = 20, LOW = 15, MAX_ADD = 80;
  // How often this browser tells the server where you are, and asks where everyone else is (ms).
  // Other games ask every 1.2 s; that made classmates drift about here (Zack, 2026-12-07).
  var PUNCH_COST = 15, PUNCH_RANGE = 40;   // the server (paint.mjs) checks the cost and gives some slack on distance
  var SEND_MS = 600, SEND_FAST = 120, POLL_MS = 500, POLL_NORMAL = 1200;
  var G = 1300, JV = Math.sqrt(2 * G * 92), JV2 = JV * 0.86, WALK = 170, PW = 14, BH = 30, VW = 520;
  var EMPTY = 0, LEDGE = 1, WALL = 2, BASE = 3;   // ledges can be jumped up through; walls can't
  // Team colour pairs (settings.colours), each colour with its own pattern so nobody relies on colour alone
  var PAIRS = [
    [{ name: "Blue", c: "#2f6fe4", d: "#1d4fae", pat: "dot" }, { name: "Orange", c: "#f59e0b", d: "#b86f00", pat: "stripe" }],
    [{ name: "Purple", c: "#7c3aed", d: "#5521b5", pat: "ring" }, { name: "Yellow", c: "#facc15", d: "#b38f00", pat: "cross" }],
    [{ name: "Navy", c: "#1e3a8a", d: "#12245a", pat: "square" }, { name: "Gold", c: "#eab308", d: "#a57c00", pat: "tri" }],
    [{ name: "Teal", c: "#0d9488", d: "#08645c", pat: "dot" }, { name: "Pink", c: "#db2777", d: "#9c1652", pat: "stripe" }]
  ];
  var FLOORS = [1, 11, 21, 31, 41];   // the top row of each floor (floor 1 is the ground)
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var MAP = (function () {
    var T = new Uint8Array(MW * MH), r = rng("paint-map-1"), R = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var at = function (c, y) { return c < 0 || c >= MW || y < 0 ? WALL : y >= MH ? EMPTY : T[y * MW + c]; };
    // Everything is made for the left half and copied to the right, so neither team has an advantage
    var set = function (c, y, v) { if (c < 0 || c >= MW / 2 || y < 0 || y >= MH) return; T[y * MW + c] = v; T[y * MW + (MW - 1 - c)] = v; };
    var c, y, x, w, i;
    for (c = 0; c < MW / 2; c++) { set(c, 0, WALL); set(c, 1, WALL); }
    for (y = 0; y < MH; y++) set(0, y, WALL);
    for (c = 1; c <= 9; c++) set(c, 1, BASE);
    // Floors 2 to 5: long ledges two squares thick, with gaps to drop through
    FLOORS.slice(1).forEach(function (f, k) {
      x = 1 + (k % 2 ? 6 : 0) + R(0, 2);
      while (x < MW / 2) {
        w = Math.min(R(11, 22), MW / 2 - x);
        if (MW / 2 - x - w < 4) w = MW / 2 - x;   // no tiny gap in the middle: join up with the other side
        for (i = 0; i < w; i++) { set(x + i, f, LEDGE); set(x + i, f - 1, LEDGE); }
        x += w + R(4, 7);
      }
    });
    // Steps halfway between floors, so a jump (or a double jump) gets you up
    [1, 11, 21, 31, 41].forEach(function (f, k) {
      var row = f + 5;
      x = 3 + R(0, 6) + (k % 2) * 5;
      while (x < MW / 2 - 3) {
        w = R(5, 8);
        for (i = 0; i < w && x + i < MW / 2; i++) set(x + i, row, LEDGE);
        x += w + R(7, 12);
      }
    });
    // A few high ledges at the very top
    for (x = 8; x < MW / 2 - 4; x += R(14, 20)) for (i = 0; i < 8; i++) { set(x + i, 51, LEDGE); set(x + i, 50, LEDGE); }
    // Walls to jump over (or run into to paint), two squares thick, standing on a floor
    FLOORS.forEach(function (f, k) {
      for (var n = 0; n < (k ? 3 : 2); n++) {
        var wc = R(14, MW / 2 - 6), h = R(3, 4), ok = true;
        for (var dx = 0; dx < 2; dx++) { if (at(wc + dx, f) === EMPTY) ok = false; for (var dy = 1; dy <= h + 1; dy++) if (at(wc + dx, f + dy) !== EMPTY) ok = false; }
        if (!ok) continue;
        for (dx = 0; dx < 2; dx++) for (dy = 1; dy <= h; dy++) set(wc + dx, f + dy, WALL);
      }
    });
    // Which squares can be painted: the top of every ledge and floor, and every face of a wall you can touch
    var P = new Uint8Array(MW * MH), total = 0;
    for (y = 0; y < MH; y++) for (c = 0; c < MW; c++) {
      var t = T[y * MW + c], open = function (cc, yy) { var v = at(cc, yy); return v === EMPTY || v === LEDGE; };
      var can = t === LEDGE ? at(c, y + 1) === EMPTY : t === WALL ? (at(c, y + 1) === EMPTY || (y > 1 && (open(c - 1, y) || open(c + 1, y)))) : false;
      if (can) { P[y * MW + c] = 1; total++; }
    }
    return { T: T, P: P, total: total, at: at };
  })();
  var tile = MAP.at;
  function solidFor(t, drop) { return t === WALL || t === BASE || (t === LEDGE && !drop); }

  // ---- pictures of the players ------------------------------------------------------
  var imgs = {};
  var GUEST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#c9d3d1"/><path fill="#7d8b88" d="M5 3h6v1h1v5h-1v1h-1v1H6v-1H5V9H4V4h1z"/></svg>';
  function plain(c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" rx="3" fill="' + c + '"/><path fill="#111" d="M5 6h2v2H5zM9 6h2v2H9zM6 11h4v1H6z"/></svg>'; }
  function spriteFor(p) {
    var key = p.look === "guest" ? "guest" : p.look ? JSON.stringify(p.look) : "c" + (p.nick || "");
    if (imgs[key]) return imgs[key];
    // The character picked in the lobby (drawn by the shared avatar.js), the same as every other game
    var A = window.MBZA, svg = p.look && p.look !== "guest" && A ? A.svg(A.CROP.head, p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" ')
      : p.look === "guest" ? GUEST : plain(["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c"][hash(p.nick || "") % 6]);
    var im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    var lg = p.look && p.look !== "guest" && A && A.legs ? A.legs(p.look) : null;   // flat characters: legs in their trouser and shoe colours
    if (lg) { im.leg = lg.leg; im.shoe = lg.shoe; }
    imgs[key] = im; return im;
  }
  function art() {
    var row = function (y, cols) { return cols.map(function (c, i) { return '<rect x="' + (14 + i * 22) + '" y="' + y + '" width="20" height="14" rx="2" fill="' + c + '"/>'; }).join(""); };
    var B = "#2f6fe4", O = "#f59e0b", N = "#e8ecf3";
    // Two players on the painted squares: blue throws a punch at orange, POW!
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A blue player punching an orange player on painted squares">' +
      row(138, [B, B, B, B, O, O, O, O]) + row(66, [B, B, N, N, O, O]) +
      '<g shape-rendering="crispEdges">' + '<rect x="62" y="108" width="14" height="12" fill="#f2c9a0"/><rect x="60" y="104" width="18" height="6" fill="#5a3b22"/><rect x="59" y="120" width="20" height="10" fill="' + B + '"/><rect x="61" y="130" width="6" height="6" fill="#24313a"/><rect x="71" y="130" width="6" height="6" fill="#24313a"/><rect x="65" y="112" width="2" height="2" fill="#111"/><rect x="71" y="112" width="2" height="2" fill="#111"/>' +
      '<rect x="118" y="108" width="14" height="12" fill="#c58c63"/><rect x="116" y="104" width="18" height="6" fill="#141414"/><rect x="115" y="120" width="20" height="10" fill="' + O + '"/><rect x="117" y="130" width="6" height="6" fill="#24313a"/><rect x="127" y="130" width="6" height="6" fill="#24313a"/><rect x="121" y="112" width="2" height="2" fill="#111"/><rect x="127" y="112" width="2" height="2" fill="#111"/>' + '</g>' +
      '<rect x="76" y="121" width="20" height="5" rx="2" fill="#1f2a48"/><rect x="92" y="116" width="15" height="14" rx="4" fill="#fff" stroke="#1f2a48" stroke-width="2.5"/>' +
      '<path d="M78 112h-10M78 134h-10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M140 98l7 9 11-4-5 11 10 6-12 2 1 12-9-7-8 8-1-11-11-1 9-7-5-10 10 3z" fill="#ffd166" stroke="#1f2a48" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<text x="148" y="122" font-size="9" font-weight="900" text-anchor="middle" fill="#1f2a48" font-family="Lexend, sans-serif">POW</text></svg>';
  }
  var ICO = {
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    jump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14l7-7 7 7"/><path d="M5 20h14"/></svg>'
  };
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }
  function pairOf(s) { return PAIRS[(s.settings && s.settings.colours) || 0] || PAIRS[0]; }
  // Who owns each square, from the server's lists (gaps in base 36)
  function unpack(str, team, into) { var last = 0; if (!str) return; str.split(",").forEach(function (d) { last += parseInt(d, 36); if (last >= 0 && last < into.length) into[last] = team; }); }
  function ownersOf(s) { var o = new Int8Array(MW * MH).fill(-1); if (s.own) { unpack(s.own[0], 0, o); unpack(s.own[1], 1, o); } return o; }
  function scoreOf(own) { var n = [0, 0]; for (var i = 0; i < own.length; i++) if (own[i] >= 0 && MAP.P[i]) n[own[i]]++; return n; }
  function pct(n) { var t = MAP.total; return [Math.round(100 * n[0] / t), Math.round(100 * n[1] / t)]; }

  // ---- the game itself (one per page) ----------------------------------------------------
  var C = null;
  var keys = { l: false, r: false, d: false };
  var calmMotion = document.documentElement.getAttribute("data-motion") === "reduce";   // the site's Reduce motion setting, not the computer's (see fx.js)
  function start(s, H) {
    var me = s.me || {}, team = me.team === 1 ? 1 : 0;
    C = { H: H, team: team, pair: pairOf(s), calm: !!s.settings.calm, base: me.base || 0, own: ownersOf(s), mine: {}, queue: [], others: {},
          me: { x: me.x != null ? me.x : (team ? MW - 6 : 6) * TS, y: me.y || 2 * TS, vx: 0, vy: 0, ground: true, spent: me.used || 0,
                dbl: false, coyote: 0, face: team ? -1 : 1, squash: 0, dropUntil: 0, kx: 0 },
          pvp: !!s.settings.pvp, punchCost: me.punchCost || 0, hitN: me.hit ? me.hit.n : 0, punchAt: -9, fistUntil: 0, stunUntil: 0,
          quake: s.quake || 0, bounce: me.bounce || 0, moved: me.moved ? me.moved.n : 0, shakeUntil: 0,
          cx: 0, cy: 0, sending: false, sentAt: 0, sentKey: "", msg: "", msgUntil: 0, raf: 0, last: 0, time: 0, buffer: 0, dust: [],
          painted: me.painted || 0, sprite: spriteFor(me), mini: null, miniAt: 0 };
    C.cx = Math.max(0, Math.min(MW * TS - VW, C.me.x - VW / 2)); C.cy = Math.max(0, C.me.y - 120);
    C.raf = requestAnimationFrame(frame);
  }
  // Energy spent on punches is kept apart from moving (the server counts punches itself)
  function energy() { return C ? Math.max(0, C.base - C.punchCost - C.me.spent) : 0; }
  function used() { return Math.max(0, Math.min(C.base - C.punchCost, Math.ceil(C.me.spent - 1e-6))); }
  function spend(n) {
    var before = energy();
    C.me.spent = Math.max(C.me.spent, Math.min(C.base - C.punchCost, C.me.spent + n));
    var now = energy();
    if (now <= 0 && before > 0) empty();
    else if (now < LOW && before >= LOW) say("Energy low. Answer a question soon!", 1800);
    if (Math.ceil(now) !== Math.ceil(before)) hud();
  }
  function empty() { C.emptyAt = C.time; nudge(); hud(); }
  function say(text, ms) { if (!C) return; C.msg = text; C.msgUntil = Date.now() + (ms || 1800); }
  function nudge() { var q = C && C.H.root.querySelector(".c-q"); if (q) { q.classList.remove("c-nudge"); void q.offsetWidth; q.classList.add("c-nudge"); } }
  function puff(x, y, k, c) { if (calmMotion) return; for (var i = 0; i < k; i++) C.dust.push({ x: x, y: y + 2, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 60, life: 0.5, c: c }); }
  function jump() {
    if (!C) return;
    var p = C.me;
    if (energy() <= 0) { empty(); return; }
    if (p.ground || p.coyote > 0) doJump(false);
    else if (!p.dbl) doJump(true);
    else C.buffer = 0.14;
  }
  function doJump(second) {
    var p = C.me;
    p.vy = second ? JV2 : JV;
    if (second) p.dbl = true;
    p.ground = false; p.coyote = 0; C.buffer = 0;
    spend(Math.min(JUMP_COST, energy()));
    puff(p.x, p.y, second ? 8 : 5, second ? "#ffffff" : "#d0d8e0");
    hud();
  }
  // The colour a square shows now: yours straight away if you just painted it, then the server's
  function ownerAt(i) { return C.mine[i] ? C.team : C.own[i]; }
  function paintSq(c, y) {
    if (c < 0 || c >= MW || y < 0 || y >= MH) return;
    var i = y * MW + c;
    if (!MAP.P[i] || ownerAt(i) === C.team) return;
    if (C.calm && C.own[i] === 1 - C.team) return;   // calm mode: the other team's squares stay theirs
    C.mine[i] = Date.now(); C.queue.push(i); C.painted++;
    if (!calmMotion) { C.splash = C.splash || []; C.splash.push({ i: i, t: C.time }); if (C.splash.length > 40) C.splash.shift(); }
  }
  // Paint drips off your feet (landing, and now and then while running)
  function drip(k) {
    if (calmMotion) return;
    var p = C.me, col = C.pair[C.team].c;
    for (var i = 0; i < k; i++) C.dust.push({ x: p.x + (Math.random() - 0.5) * PW, y: p.y + 1, vx: (Math.random() - 0.5) * 60, vy: 20 + Math.random() * 60, life: 0.55, c: col, big: 1 });
  }
  function zapTo(from, n) { var F = window.MBZFX, bar = C && C.H.root.querySelector(".c-bar"); if (F && from && bar) F.fly(from, bar, '<span class="mf-bolt">' + ICO.bolt + "</span>", { n: n || 3, ms: 620, stagger: 90 }); }
  function cols(x) { return [Math.floor((x - PW / 2 + 0.5) / TS), Math.floor((x + PW / 2 - 0.5) / TS)]; }

  function step(dt) {
    var p = C.me, t = C.time, drop = t < p.dropUntil;
    var want = energy() > 0 && C.time >= C.stunUntil ? ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * WALK : 0, acc = (p.ground ? 1900 : 1200) * dt;
    if ((keys.l || keys.r) && !want && C.time - (C.emptyAt || -9) > 3) { C.emptyAt = C.time; empty(); }
    p.vx = p.vx < want ? Math.min(want, p.vx + acc) : Math.max(want, p.vx - acc);
    if (want) p.face = want > 0 ? 1 : -1;
    // Sideways: walls stop you (and get painted where you touch them)
    // A push from the teacher (earthquake or bounce) slides you along for a moment, for free
    p.kx *= Math.pow(0.15, dt); if (Math.abs(p.kx) < 5) p.kx = 0;
    if (C.time < C.shakeUntil && p.ground && Math.random() < dt * 3) p.kx += (Math.random() - 0.5) * 260;
    var x0 = p.x, nx = p.x + (p.vx + p.kx) * dt, r0 = Math.floor(p.y / TS), r1 = Math.floor((p.y + BH - 1) / TS), y, hit = false;
    if (nx !== p.x) {
      var dir = nx > p.x ? 1 : -1, edge = nx + dir * PW / 2, col = Math.floor(edge / TS);
      for (y = r0; y <= r1; y++) { var tt = tile(col, y); if (tt === WALL || tt === BASE) hit = true; }
      if (hit) {
        nx = dir > 0 ? col * TS - PW / 2 - 0.01 : (col + 1) * TS + PW / 2 + 0.01;
        p.vx = 0; p.kx = -p.kx * 0.4;
        for (y = r0; y <= r1; y++) paintSq(col, y);
      }
    }
    p.x = Math.max(PW / 2, Math.min(MW * TS - PW / 2, nx));
    if (want && p.x !== x0) spend(Math.min(Math.abs(p.x - x0), Math.abs(p.vx * dt)) / WALK_COST);
    if (hit && want && !C.wallSaid) { C.wallSaid = 1; say("Walls get painted when you touch them", 1600); }
    var cc = cols(p.x), c;
    // Still standing on something?
    if (p.ground) {
      var under = false, ry = Math.round(p.y / TS) - 1;
      for (c = cc[0]; c <= cc[1]; c++) if (solidFor(tile(c, ry), drop)) under = true;
      if (!under) { p.ground = false; p.vy = 0; p.coyote = 0.1; }
      else for (c = cc[0]; c <= cc[1]; c++) paintSq(c, ry);
    }
    if (!p.ground) {
      p.coyote = Math.max(0, p.coyote - dt);
      var ny = p.y + p.vy * dt - G * dt * dt / 2;
      p.vy = Math.max(-900, p.vy - G * dt);
      if (p.vy > 0) {   // going up: walls (not ledges) bump your head
        var hr = Math.floor((ny + BH) / TS);
        if (hr > Math.floor((p.y + BH) / TS)) {
          var bump = false;
          for (c = cc[0]; c <= cc[1]; c++) { var ht = tile(c, hr); if (ht === WALL || ht === BASE) bump = true; }
          if (bump) { ny = hr * TS - BH; p.vy = 0; }
        }
      } else {          // coming down: land on the first thing under your feet
        for (var k = Math.floor(p.y / TS); k * TS >= ny - 0.01 && k >= 0; k--) {
          if (p.y < k * TS - 0.01) continue;
          var land = false;
          for (c = cc[0]; c <= cc[1]; c++) if (solidFor(tile(c, k - 1), drop)) land = true;
          if (land) { ny = k * TS; landed(); break; }
        }
      }
      p.y = Math.max(2 * TS, Math.min((MH - 3) * TS, ny));
      if (p.y === 2 * TS && !p.ground) landed();
    }
    if (C.buffer > 0) { C.buffer -= dt; if (p.ground && C.buffer > 0) doJump(false); }
    p.squash = Math.max(0, p.squash - dt * 4);
    if (p.ground && Math.abs(p.vx) > 60 && Math.random() < dt * 5) drip(1);
    C.dust = C.dust.filter(function (d) { d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 300 * dt; return d.life > 0; });
    void t;
  }
  function landed() {
    var p = C.me, fast = p.vy < -500;
    p.vy = 0; p.ground = true; p.dbl = false; p.coyote = 0;
    if (fast) { p.squash = 1; puff(p.x, p.y, 6, "#d0d8e0"); }
    drip(fast ? 7 : 3);
  }
  // The teacher's earthquake: the screen shakes for 3 seconds, everyone is jolted about and knocked
  // through the ledge they're standing on (walls and the ground still hold)
  function quake() {
    var p = C.me;
    C.shakeUntil = C.time + 3;
    say("Earthquake! Hold on!", 2200);
    p.kx += (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 160);
    if (p.ground) { p.dropUntil = C.time + 0.3; p.ground = false; p.vy = 260 + Math.random() * 120; }
    puff(p.x, p.y, 10, "#c8b89a");
    if (window.MBZFX) MBZFX.cracks(C.H.root.querySelector("#c-cv"));
  }
  // The teacher clicked you: a big bounce in a random direction
  function bounce() {
    var p = C.me, dir = Math.random() < 0.5 ? -1 : 1;
    p.kx = dir * (280 + Math.random() * 220);
    p.vy = JV * (0.9 + Math.random() * 0.5); p.ground = false; p.dbl = false; p.squash = 0;
    say("Boing! Your teacher bounced you!", 2000);
    puff(p.x, p.y, 12, "#ffd166");
  }
  // Punching (a teacher setting): F or E hits the nearest player on the other team right next to you and knocks
  // them back. It costs PUNCH_COST energy. Anyone just punched is safe for a moment (shown faded).
  function punch() {
    if (!C || !C.pvp || C.time - C.punchAt < 0.7) return;
    var p = C.me, best = null, bd = 1e9;
    if (energy() < PUNCH_COST) { say("A punch needs " + PUNCH_COST + " energy. Answer a question!", 1800); nudge(); return; }
    Object.keys(C.others).forEach(function (id) {
      var o = C.others[id], dx = o.dx - p.x, dy = o.dy - p.y;
      if (o.team === C.team || Math.abs(dx) > PUNCH_RANGE || Math.abs(dy) > 30) return;
      var d = Math.abs(dx) + (dx * p.face < 0 ? 20 : 0);   // in front of you first
      if (d < bd) { bd = d; best = { id: id, o: o }; }
    });
    C.punchAt = C.time; C.fistUntil = C.time + PUNCH_ANIM;
    if (!best) { say("Get right next to someone on the other team to punch", 1500); return; }
    if (best.o.safe) { say(best.o.nick.split(" ")[0] + " is safe for a moment", 1400); return; }
    p.face = best.o.dx >= p.x ? 1 : -1;
    var cost = PUNCH_COST; C.punchCost += cost; hud();
    best.o.dx += p.face * 14; puff(best.o.dx, best.o.dy + 20, 8, "#ffffff");
    C.H.call("/game/punch", { code: C.H.poll.code, pid: best.id }).then(function (r) {
      if (!C) return;
      if (r._status === 200) { say("Pow! You punched " + best.o.nick.split(" ")[0] + "!", 1200); best.o.safe = true; best.o.powAt = Date.now(); return; }
      C.punchCost -= cost; hud();
      say(r.error === "safe" ? best.o.nick.split(" ")[0] + " is safe for a moment" : r.error === "too_far" ? "Too far away. Get closer!" : r.error === "no_energy" ? "Not enough energy" : "Missed!", 1400);
    }).catch(function () { if (C) { C.punchCost -= cost; hud(); } });
  }
  // Someone on the other team punched you: knocked back, and dizzy for a moment
  function punched(hit) {
    var p = C.me;
    p.kx = (hit.dir || 1) * 380; p.vy = 320; p.ground = false; p.dbl = false;
    C.stunUntil = C.time + 0.5;
    say("Oof! " + String(hit.by || "Someone").split(" ")[0] + " punched you!", 1800);
    puff(p.x, p.y + 20, 12, "#ffffff");
    C.powAt = Date.now();
  }
  // The teacher picked you up on their board and dropped you somewhere else
  function movedTo(x, y) {
    var p = C.me, to = freeSpot(x, y);
    p.x = to.x; p.y = to.y; p.vx = p.vy = p.kx = 0; p.ground = false; p.dbl = false; p.coyote = 0; p.squash = 0;
    C.cx = Math.max(0, Math.min(MW * TS - VW, p.x - VW / 2)); C.cy = Math.max(0, p.y - 120);
    say("Whoosh! Your teacher moved you!", 2200);
    puff(p.x, p.y, 12, "#8fd3ff");
    C.sentAt = 0;
  }
  function dropDown() {
    if (!C || !C.me.ground) return;
    var p = C.me, cc = cols(p.x), ry = Math.round(p.y / TS) - 1, ledge = true;
    for (var c = cc[0]; c <= cc[1]; c++) { var t = tile(c, ry); if (t === WALL || t === BASE) ledge = false; }
    if (ledge) { p.dropUntil = C.time + 0.28; p.ground = false; p.vy = -60; }
  }
  function frame(ts) {
    if (!C) return;
    var dt = Math.min(1 / 30, C.last ? (ts - C.last) / 1000 : 0); C.last = ts; C.time += dt;
    var cv = C.H.root.querySelector("#c-cv");
    if (cv) { step(dt); draw(cv, dt); if (Date.now() - C.sentAt > (changed() ? SEND_FAST : SEND_MS)) send(); }
    C.raf = requestAnimationFrame(frame);
  }
  // Starting, stopping, turning, jumping or landing is sent straight away; steady running every SEND_MS,
  // because classmates' screens carry on moving you at your last speed in between
  function shape() { var p = C.me; return [p.vx > 5 ? 1 : p.vx < -5 ? -1 : 0, p.ground ? 1 : 0, p.vy > 0 ? 1 : 0].join(); }
  function changed() { return shape() !== C.sentShape; }
  // Tell the server where we are and what we painted
  function send() {
    var p = C.me; C.sentAt = Date.now();
    if (C.sending) return;
    var add = C.queue.slice(0, MAX_ADD);
    var body = { code: C.H.poll.code, used: used(), x: Math.round(p.x), y: Math.round(p.y), add: add,
                 vx: Math.round(p.vx), vy: Math.round(p.ground ? 0 : p.vy), f: p.face < 0 ? -1 : 1, g: p.ground ? 1 : 0 };
    var key = [body.used, body.x, body.y, body.vx, body.vy].join();
    if (!add.length && key === C.sentKey) return;
    C.sending = true; C.sentShape = shape();
    C.H.call("/game/paint", body).then(function (r) {
      if (!C) return;
      C.sending = false;
      if (r._status === 200) { C.sentKey = key; C.queue = C.queue.slice(add.length); }
      else if (r.error === "bad_move" || r.error === "no_team") {
        C.queue = C.queue.slice(add.length);
        var me = C.H.poll.last && C.H.poll.last.me; if (me) { C.me.spent = Math.max(C.me.spent, me.used); C.base = me.base; }
      }
    }).catch(function () { if (C) C.sending = false; });
  }

  // ---- drawing ---------------------------------------------------------------------
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  // A painted square: the team colour and its pattern
  function pattern(x, X, Y, s, team, pair) {
    var T = pair[team];
    x.fillStyle = T.c; x.fillRect(X, Y, s, s);
    x.fillStyle = "rgba(255,255,255,.32)"; x.strokeStyle = "rgba(255,255,255,.4)"; x.lineWidth = Math.max(1, s / 10);
    var m = s / 2;
    if (T.pat === "dot") { x.beginPath(); x.arc(X + m, Y + m, s / 6, 0, 7); x.fill(); }
    else if (T.pat === "stripe") { x.fillRect(X + s * 0.2, Y, s * 0.16, s); x.fillRect(X + s * 0.62, Y, s * 0.16, s); }
    else if (T.pat === "ring") { x.beginPath(); x.arc(X + m, Y + m, s / 4, 0, 7); x.stroke(); }
    else if (T.pat === "cross") { x.fillRect(X + m - s * 0.07, Y + s * 0.2, s * 0.14, s * 0.6); x.fillRect(X + s * 0.2, Y + m - s * 0.07, s * 0.6, s * 0.14); }
    else if (T.pat === "square") x.fillRect(X + s / 3, Y + s / 3, s / 3, s / 3);
    else { x.beginPath(); x.moveTo(X + m, Y + s * 0.2); x.lineTo(X + s * 0.8, Y + s * 0.78); x.lineTo(X + s * 0.2, Y + s * 0.78); x.fill(); }
  }
  // One square of the map. (X, Y) is its top left on screen, s its size in pixels
  function square(x, i, t, X, Y, s, owner, pair) {
    if (t === BASE) { var team = i % MW < MW / 2 ? 0 : 1; x.fillStyle = pair[team].d; x.fillRect(X, Y, s, s); x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(X, Y, s, s / 5); return; }
    if (owner >= 0 && MAP.P[i]) { pattern(x, X, Y, s, owner, pair); return; }
    if (t === WALL) { x.fillStyle = "#8590ad"; x.fillRect(X, Y, s, s); x.fillStyle = "#6c7795"; x.fillRect(X, Y + s * 0.8, s, s * 0.2); return; }
    if (MAP.P[i]) { x.fillStyle = "#f4f6fb"; x.fillRect(X, Y, s, s); x.strokeStyle = "#c3cadb"; x.lineWidth = 1; x.strokeRect(X + 0.5, Y + 0.5, s - 1, s - 1); return; }
    x.fillStyle = "#d3d9e6"; x.fillRect(X, Y, s, s);   // the underside of a ledge
  }
  var HW = 30, HH = 29;
  // A punch, drawn in the player's own space (feet at 0,0, facing right): a quick wind-up, then the arm
  // shoots out with a big fist and speed lines, then pulls back. t goes 0 to 1 over PUNCH_ANIM seconds.
  var PUNCH_ANIM = 0.32, POW_ANIM = 0.6;
  function punchArm(x, face, t, col) {
    var reach = t < 0.25 ? -6 * (t / 0.25) : t < 0.55 ? -6 + 40 * ((t - 0.25) / 0.3) : 34 * (1 - (t - 0.55) / 0.45);
    x.save(); x.scale(face < 0 ? -1 : 1, 1);
    var ax = HW / 2 - 4, ay = -20, fx = ax + Math.max(0, reach);
    x.fillStyle = "#1f2a48"; rr(x, ax - 2, ay - 4, Math.max(6, fx - ax + 4), 8, 4); x.fill();      // the arm
    x.fillStyle = col; rr(x, ax, ay - 2, Math.max(2, fx - ax), 4, 2); x.fill();
    x.fillStyle = "#1f2a48"; rr(x, fx - 2, ay - 10, 20, 20, 6); x.fill();                           // the fist
    x.fillStyle = "#ffffff"; rr(x, fx, ay - 8, 16, 16, 5); x.fill();
    x.fillStyle = col; x.fillRect(fx + 3, ay - 8, 2, 16); x.fillRect(fx + 8, ay - 8, 2, 16);         // knuckles
    if (t > 0.3 && t < 0.75) {                                                                       // speed lines
      x.strokeStyle = "rgba(31,42,72,.55)"; x.lineWidth = 2;
      [-8, 0, 8].forEach(function (dy) { x.beginPath(); x.moveTo(fx - 18, ay + dy); x.lineTo(fx - 6, ay + dy); x.stroke(); });
    }
    x.restore();
  }
  // "POW!" where a punch lands: a star burst that pops out and fades. Drawn in screen space at (px, py).
  function pow(x, px, py, t, size) {
    var s = size * (t < 0.2 ? 0.6 + 2 * t : 1), a = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    x.save(); x.globalAlpha = Math.max(0, a); x.translate(px, py); x.rotate(-0.15);
    x.beginPath();
    for (var i = 0; i < 20; i++) { var r = (i % 2 ? 0.55 : 1) * s, an = i * Math.PI / 10; x.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    x.closePath(); x.fillStyle = "#ffd166"; x.fill(); x.lineWidth = 3; x.strokeStyle = "#1f2a48"; x.stroke();
    x.font = "900 " + Math.round(s * 0.55) + "px Lexend, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "#1f2a48"; x.fillText("POW!", 0, 1);
    x.restore();
  }
  function sprite(x, im, px, py, face, squash, walk, air, ring) {
    x.save(); x.translate(px, py); x.scale(face < 0 ? -1 : 1, 1);
    if (squash) x.scale(1 + 0.18 * squash, 1 - 0.18 * squash);
    // A proper walk cycle (Zack, 2026-12-11: the legs looked still): legs swing from the hips, the body bobs up as
    // the legs pass and leans into the run; in the air the legs tuck, one forward and one back
    var ph = walk ? walk * 12 : 0, sw = walk ? Math.sin(ph) * 0.9 : 0, bob = walk && !air ? (1 - Math.abs(Math.sin(ph))) * 2.6 : 0;   // round 2: a bigger stride and bob, easier to see
    var A = air ? [-0.7, 0.5] : [sw, -sw], L = air ? 5.5 : 7 + bob;
    x.fillStyle = "#24262b";
    [[-4, A[0]], [4, A[1]]].forEach(function (g, i) {
      x.save(); x.translate(g[0], -7 - bob); x.rotate(g[1]);
      if (im && im.leg) {   // flat characters (2026-12-12): rounded legs in their trousers, shoes in their shoe colour
        x.fillStyle = im.leg; rr(x, -2.5, -1, 5, L + 1, 2.2); x.fill(); x.fillStyle = im.shoe; rr(x, -3, L - 3.5, 8, 4, 2); x.fill();
        if (i) { x.fillStyle = "rgba(0,0,0,.14)"; rr(x, -2.5, -1, 5, L + 1, 2.2); x.fill(); }
      } else { x.fillRect(-2.5, 0, 5, L); x.fillRect(-2.5, L - 2.5, 7, 2.5); }
      x.restore(); });
    if (walk && !air) x.rotate(0.07);
    if (ring) { x.fillStyle = ring; rr(x, -HW / 2 - 2, -6 - bob - HH - 2, HW + 4, HH + 4, 6); x.fill(); }
    if (im && im.complete && im.naturalWidth) { x.imageSmoothingEnabled = !!(window.MBZA && MBZA.style && MBZA.style() !== "pixel"); x.drawImage(im, -HW / 2, -6 - bob - HH, HW, HH); }
    else { x.fillStyle = "#ccc"; x.fillRect(-HW / 2, -6 - bob - HH, HW, HH); }
    x.restore();
  }
  function tag(x, text, px, py, bg, fg) {
    x.font = "700 11px Lexend, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    var w = x.measureText(text).width + 10;
    x.fillStyle = bg; rr(x, px - w / 2, py - 8, w, 16, 5); x.fill();
    x.fillStyle = fg; x.fillText(text, px, py + 0.5); x.textAlign = "left";
  }
  function draw(cv, dt) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var vw = Math.min(VW, Math.max(300, cw * 0.7)), k = cw / vw, vh = ch / k, x = cv.getContext("2d"), p = C.me, pair = C.pair;
    // The camera follows you, a little ahead in the way you're facing (world y goes up, the screen's goes down)
    var tx = Math.max(0, Math.min(MW * TS - vw, p.x - vw / 2 + p.face * vw * 0.08)), ty = Math.max(0, Math.min(MH * TS - vh, p.y - vh * 0.4));
    C.cx += (tx - C.cx) * Math.min(1, dt * 5); C.cy += (ty - C.cy) * Math.min(1, dt * 5);
    if (C.time < C.shakeUntil && !calmMotion) { var amt = 7 * Math.min(1, C.shakeUntil - C.time); C.cx += (Math.random() - 0.5) * amt; C.cy += (Math.random() - 0.5) * amt; }
    var cx = C.cx, cy = C.cy, sx = function (wx) { return (wx - cx) * k; }, sy = function (wy) { return ch - (wy - cy) * k; };
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var g = x.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "#bfe0f5"); g.addColorStop(1, "#e9f3fb");
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    // A faint grid in the background, so the squares read as a map
    x.strokeStyle = "rgba(31,42,72,.05)"; x.lineWidth = 1;
    for (var gx = Math.floor(cx / TS) * TS; gx < cx + vw; gx += TS) { x.beginPath(); x.moveTo(sx(gx), 0); x.lineTo(sx(gx), ch); x.stroke(); }
    // The halfway line
    x.strokeStyle = "rgba(31,42,72,.18)"; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(sx(MW * TS / 2), 0); x.lineTo(sx(MW * TS / 2), ch); x.stroke(); x.setLineDash([]);
    var c0 = Math.max(0, Math.floor(cx / TS)), c1 = Math.min(MW - 1, Math.ceil((cx + vw) / TS)), y0 = Math.max(0, Math.floor(cy / TS)), y1 = Math.min(MH - 1, Math.ceil((cy + vh) / TS));
    var s = TS * k + 0.6;
    for (var yy = y0; yy <= y1; yy++) for (var c = c0; c <= c1; c++) {
      var i = yy * MW + c, t = MAP.T[i];
      if (t) square(x, i, t, Math.floor(sx(c * TS)), Math.floor(sy((yy + 1) * TS)), s, ownerAt(i), pair);
    }
    // Fresh paint splashes out from each square you've just painted
    if (C.splash && C.splash.length) {
      C.splash = C.splash.filter(function (sp) { return C.time - sp.t < 0.45; });
      C.splash.forEach(function (sp) {
        var a = (C.time - sp.t) / 0.45, sc = sp.i % MW, sr = Math.floor(sp.i / MW), X = sx(sc * TS + TS / 2), Y = sy(sr * TS + TS / 2);
        x.globalAlpha = 0.55 * (1 - a); x.fillStyle = pair[C.team].c;
        x.beginPath(); x.arc(X, Y, s * (0.3 + 0.9 * a), 0, 7); x.fill();
        for (var d = 0; d < 4; d++) { var an = d * 1.57 + sp.i; x.beginPath(); x.arc(X + Math.cos(an) * s * 1.3 * a, Y + Math.sin(an) * s * 1.3 * a, s * 0.12 * (1 - a), 0, 7); x.fill(); }
        x.globalAlpha = 1;
      });
    }
    // Base labels
    [0, 1].forEach(function (tm) {
      var bx = (tm ? MW - 5.5 : 5.5) * TS;
      if (bx > cx - 80 && bx < cx + vw + 80 && cy < 6 * TS) tag(x, pair[tm].name + " base", sx(bx), sy(5 * TS), pair[tm].d, "#fff");
    });
    // Floor numbers at the halfway line
    FLOORS.forEach(function (f, n) { var wy = (f + 1) * TS; if (wy > cy && wy < cy + vh) tag(x, "Floor " + (n + 1), sx(MW * TS / 2), sy(wy) + 14, "rgba(31,42,72,.6)", "#fff"); });
    // Classmates, gliding to where they are now, with their team's colour round them
    Object.keys(C.others).forEach(function (id) {
      var o = C.others[id];
      // Where they should be now: their last position moved on by their speed (at most half a second ahead),
      // then the drawn face catches up quickly, so they run and jump instead of floating
      var age = Math.min(0.5, (Date.now() - o.at) / 1000), px = o.x + o.vx * age, py = o.g ? o.y : Math.max(2 * TS, o.y + o.vy * age - G * age * age / 2);
      px = Math.max(PW / 2, Math.min(MW * TS - PW / 2, px));
      var snap = Math.abs(px - o.dx) > 200 || Math.abs(py - o.dy) > 200 ? 1 : Math.min(1, dt * 14);
      o.dx += (px - o.dx) * snap; o.dy += (py - o.dy) * snap;
      // Walking if their speed says so, or if they're visibly moving on screen (so legs move even when speeds come in late)
      var mv = o.pdx == null ? 0 : Math.abs(o.dx - o.pdx) / Math.max(dt, 0.001); o.pdx = o.dx;
      o.walk = o.g && (Math.abs(o.vx) > 10 || mv > 25) ? (o.walk || 0) + dt : 0;
      if (o.dy < cy - 60 || o.dy > cy + vh + 20 || o.dx < cx - 40 || o.dx > cx + vw + 40) return;
      x.save(); x.translate(sx(o.dx), sy(o.dy)); x.scale(k * 0.9, k * 0.9);
      if (C.pvp && o.safe) x.globalAlpha = 0.55;
      sprite(x, o.img, 0, 0, o.f || 1, 0, o.walk, !o.g, pair[o.team].c);
      var pt = o.punchAt ? (Date.now() - o.punchAt) / 1000 / PUNCH_ANIM : 2;
      if (pt < 1) punchArm(x, o.f || 1, pt, pair[o.team].c);
      x.restore(); x.globalAlpha = 1;
      var wt = o.powAt ? (Date.now() - o.powAt) / 1000 / POW_ANIM : 2;
      if (wt < 1) pow(x, sx(o.dx), sy(o.dy) - HH * k * 0.5, wt, 26 * k);
      tag(x, String(o.nick || "").split(" ")[0].slice(0, 9), sx(o.dx), sy(o.dy) - (HH + 18) * k * 0.9, "rgba(31,42,72,.8)", "#fff");
    });
    C.dust.forEach(function (d) { x.globalAlpha = Math.max(0, d.life * 2); x.fillStyle = d.c; var z = d.big ? 6 : 4; x.fillRect(sx(d.x) - z / 2, sy(d.y) - z / 2, z, z); });
    x.globalAlpha = 1;
    // You
    if (p.vx && p.ground) C.walk = (C.walk || 0) + dt; else C.walk = 0;
    x.save(); x.translate(sx(p.x), sy(p.y)); x.scale(k, k);
    sprite(x, C.sprite, 0, 0, p.face, p.squash, C.walk, !p.ground, pair[C.team].c);
    if (C.time < C.fistUntil) punchArm(x, p.face, 1 - (C.fistUntil - C.time) / PUNCH_ANIM, pair[C.team].c);
    x.restore();
    var mt = C.powAt ? (Date.now() - C.powAt) / 1000 / POW_ANIM : 2;
    if (mt < 1) pow(x, sx(p.x), sy(p.y) - HH * k * 0.5, mt, 30 * k);
    tag(x, "You", sx(p.x), sy(p.y) - (HH + 18) * k, "#fff", "#1f2a48");
    miniMap(x, cw, ch, vw, vh);
    if (C.msg && Date.now() < C.msgUntil) {
      x.font = "700 " + Math.max(14, Math.min(20, cw / 24)) + "px Lexend, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
      var tw = Math.min(cw - 20, x.measureText(C.msg).width + 28);
      x.fillStyle = "rgba(0,0,0,.72)"; rr(x, (cw - tw) / 2, 14, tw, 38, 12); x.fill();
      x.fillStyle = "#fff"; x.fillText(C.msg, cw / 2, 33, cw - 36); x.textAlign = "left";
    }
  }
  // The whole map, small, in a corner: who owns what, you and your team
  function miniMap(x, cw, ch, vw, vh) {
    var mw = Math.min(220, cw * 0.32), sc = mw / MW, mh = MH * sc, mx = cw - mw - 10, my = 10;
    if (!C.mini || Date.now() - C.miniAt > 500) {
      C.miniAt = Date.now();
      var m = C.mini || document.createElement("canvas"); m.width = MW; m.height = MH;
      var g = m.getContext("2d"); g.clearRect(0, 0, MW, MH);
      for (var i = 0; i < MW * MH; i++) {
        var t = MAP.T[i]; if (!t) continue;
        var o = ownerAt(i);
        g.fillStyle = t === BASE ? C.pair[i % MW < MW / 2 ? 0 : 1].d : o >= 0 && MAP.P[i] ? C.pair[o].c : t === WALL ? "#8590ad" : "#e5e9f2";
        g.fillRect(i % MW, MH - 1 - Math.floor(i / MW), 1, 1);
      }
      C.mini = m;
    }
    x.fillStyle = "rgba(31,42,72,.75)"; rr(x, mx - 4, my - 4, mw + 8, mh + 8, 8); x.fill();
    x.imageSmoothingEnabled = false; x.drawImage(C.mini, mx, my, mw, mh);
    Object.keys(C.others).forEach(function (id) { var o = C.others[id]; if (o.team !== C.team) return; x.fillStyle = C.pair[o.team].c; x.fillRect(mx + o.dx / TS * sc - 1.5, my + mh - o.dy / TS * sc - 4, 3, 3); });
    x.fillStyle = "#fff"; x.beginPath(); x.arc(mx + C.me.x / TS * sc, my + mh - (C.me.y / TS + 1) * sc, 3.5, 0, 7); x.fill();
    x.strokeStyle = "rgba(255,255,255,.8)"; x.lineWidth = 1; x.strokeRect(mx + C.cx / TS * sc, my + mh - (C.cy + vh) / TS * sc, vw / TS * sc, vh / TS * sc);
  }

  // Energy, team, squares painted and the score bar above the game. Built once, then updated in place.
  function scoreBar(n, pair, big) {
    // Each team's share of the whole map, with the squares nobody has painted yet in the middle
    var p = pct(n), a = 100 * n[0] / MAP.total, b = 100 * n[1] / MAP.total;
    return '<div class="pr-score' + (big ? " pr-big" : "") + '" role="img" aria-label="' + pair[0].name + " " + p[0] + "%, " + pair[1].name + " " + p[1] + '% of the map">' +
      '<span style="width:' + a + "%;background:" + pair[0].c + '"></span><span class="pr-mid"><b style="color:' + pair[0].c + '">' + pair[0].name + " " + p[0] + "%</b>" +
      '<b style="border-color:' + pair[1].c + '">' + p[1] + "% " + pair[1].name + '</b></span><span style="width:' + b + "%;background:" + pair[1].c + '"></span></div>';
  }
  // When a team takes the lead, a wave of paint washes through the score bar
  function lead(el, n, pair, keep) {
    var who = n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : -1;
    if (who < 0) return;
    if (keep.leader != null && keep.leader !== who && window.MBZFX) {
      el.style.setProperty("--wave", pair[who].c);
      MBZFX.bump(el, "fx-wave", 1300);
      MBZFX.float(MBZFX.at(el, -0.4), "Team " + pair[who].name + " takes the lead!");
    }
    keep.leader = who;
  }
  var hostLead = {};
  function hud() {
    if (!C) return;
    var el = C.H.root.querySelector("#c-hud"); if (!el) return;
    if (!el.querySelector(".c-energy")) el.innerHTML = '<span class="c-energy"><span class="c-en tabnum">' + ICO.bolt + '<b></b></span><span class="c-bar" aria-hidden="true"><i></i></span></span>' +
      '<span class="pill pr-team" style="background:' + C.pair[C.team].c + ";color:" + (C.team ? "#1f2a48" : "#fff") + '">Team ' + C.pair[C.team].name + '</span><span class="pill tabnum pr-n"></span>';
    var e = Math.ceil(energy()), full = Math.max(C.fullAt || 0, e);
    C.fullAt = full;
    el.querySelector(".c-en b").textContent = e + " energy";
    if (window.MBZFX && MBZFX.track) MBZFX.track("paint-en", e, el.querySelector(".c-energy"));
    el.querySelector(".c-energy").className = "c-energy" + (e <= 0 ? " c-zero" : e < LOW ? " c-low" : "");
    el.querySelector(".c-bar i").style.width = (full ? 100 * e / full : 0) + "%";
    el.querySelector(".pr-n").textContent = "You painted " + C.painted;
    var w = C.H.root.querySelector("#c-empty");
    if (w) w.hidden = e > 0;
  }
  function score() {
    var el = C && C.H.root.querySelector("#pr-scorebox"); if (!el) return;
    var view = new Int8Array(C.own); Object.keys(C.mine).forEach(function (i) { view[i] = C.team; });
    var n = scoreOf(view);
    el.innerHTML = scoreBar(n, C.pair);
    lead(el, n, C.pair, C);
  }

  // ---- keys and buttons ------------------------------------------------------------
  function typing(ev) { return ev.target && ev.target.closest && ev.target.closest("input,select,textarea"); }
  document.addEventListener("keydown", function (ev) {
    if (!C || typing(ev)) return;
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { keys.l = true; ev.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { keys.r = true; ev.preventDefault(); }
    else if (k === " " || k === "ArrowUp" || k === "w" || k === "W") { ev.preventDefault(); if (!ev.repeat) jump(); }
    else if (k === "ArrowDown" || k === "s" || k === "S") { ev.preventDefault(); if (!ev.repeat) dropDown(); }
    else if (k === "f" || k === "F" || k === "e" || k === "E") { ev.preventDefault(); if (!ev.repeat) punch(); }
    else if (k === "PageDown" || k === "PageUp") ev.preventDefault();
  }, true);
  document.addEventListener("keyup", function (ev) {
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") keys.l = false;
    if (k === "ArrowRight" || k === "d" || k === "D") keys.r = false;
    if (C && k === " ") ev.preventDefault();
  }, true);
  window.addEventListener("blur", function () { keys.l = keys.r = false; });
  function holdBtn(b, on, off) {
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} on(); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { b.addEventListener(n, off); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  // ---- pupils -----------------------------------------------------------------------
  var busy = false, shownN = -1, stClock = null;
  function student(s, H) {
    if (s.phase === "done") return studentDone(s, H);
    var me = s.me || {};
    if (me.team !== 0 && me.team !== 1) { H.draw('<p class="gcard">Joining a team...</p>'); return; }
    if (!C || !H.root.querySelector("#c-cv")) {
      if (C) cancelAnimationFrame(C.raf);
      shownN = -1;
      H.draw((H.hostTop ? H.hostTop(s) + '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="c-watch">Show the class board</button></div>' : "") +
        '<div class="spread"><div id="c-hud" class="g-row c-hud"></div><span class="g-row"><span class="pill tabnum" id="tleft"></span>' +
        (H.root.requestFullscreen && !H.hostTop ? '<button type="button" class="gbtn g-ghost g-small" id="c-fs">' + H.ICO.full + "Full screen</button>" : "") + "</span></div>" +
        '<div class="c-grid"><div class="c-play"><div id="pr-scorebox"></div><div class="c-empty" id="c-empty" role="alert" hidden><b>Out of energy!</b> Answer a question to keep moving.</div>' +
        '<canvas id="c-cv" class="c-cv pr-cv" role="img" aria-label="The paint map. Use the arrow keys or the buttons to move and jump."></canvas>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="c-l" aria-label="Run left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="c-j" aria-label="Jump">' + ICO.jump + "Jump</button>" +
        '<button type="button" class="gbtn g-ghost" id="c-r" aria-label="Run right">' + ICO.right + "</button></div>" +
        (s.settings.pvp ? '<div class="g-row"><button type="button" class="gbtn pr-punch" id="pr-punch">Punch (' + PUNCH_COST + ' energy)</button><span class="gm g-small">Press F or E next to someone on the other team to knock them back. Anyone just punched is safe for 3 seconds.</span></div>' : "") +
        '<p class="gm g-small c-help">Run over squares to paint them your team\'s colour. Walls get painted when you touch them. Arrow keys or WASD to move, Space or W to jump, and again in the air to double jump. Down or S drops through a ledge. Running uses a little energy, each jump uses ' + JUMP_COST + ".</p></div>" +
        '<div class="c-q" id="c-q"></div></div>');
      start(s, H);
      try { H.root.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
      var wb = H.root.querySelector("#c-watch");
      if (wb) wb.onclick = function () { view = "watch"; stop(); hostKey = ""; H.refresh(); };
      var fs = H.root.querySelector("#c-fs");
      if (fs) fs.onclick = function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else H.root.requestFullscreen().catch(function () {});
        fs.blur();
      };
      holdBtn(H.root.querySelector("#c-l"), function () { keys.l = true; }, function () { keys.l = false; });
      holdBtn(H.root.querySelector("#c-r"), function () { keys.r = true; }, function () { keys.r = false; });
      H.root.querySelector("#c-j").addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
      var pb = H.root.querySelector("#pr-punch");
      if (pb) pb.addEventListener("pointerdown", function (e) { e.preventDefault(); punch(); });
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
      say("You're on Team " + C.pair[C.team].name + ". Paint the map!", 2600);
    }
    C.H = H; H.poll.every = POLL_MS;
    if ((s.quake || 0) > C.quake) { C.quake = s.quake; quake(); }
    if ((me.bounce || 0) > C.bounce) { C.bounce = me.bounce; bounce(); }
    if (me.hit && me.hit.n > C.hitN) { C.hitN = me.hit.n; punched(me.hit); }
    if (me.punchCost != null && !C.punchBusy) C.punchCost = Math.max(C.punchCost, me.punchCost);
    if (me.moved && me.moved.n > C.moved) { C.moved = me.moved.n; movedTo(me.moved.x, me.moved.y); }
    C.base = Math.max(C.base, me.base || 0);
    // The server's map: once it has a square you painted, stop holding it locally
    C.own = ownersOf(s);
    var nowMs = Date.now();
    Object.keys(C.mine).forEach(function (i) { if (C.own[i] === C.team || nowMs - C.mine[i] > 6000) delete C.mine[i]; });
    C.painted = Math.max(C.painted, me.painted || 0);
    C.miniAt = 0;
    var seen = {};
    (s.others || []).forEach(function (o) {
      if (o.x == null) return;
      seen[o.pid] = 1;
      var c = C.others[o.pid];
      if (!c) c = C.others[o.pid] = { dx: o.x, dy: o.y, img: spriteFor(o), nick: o.nick, at: Date.now() };
      if (c.x !== o.x || c.y !== o.y || c.vx !== (o.vx || 0)) c.at = Date.now() - 150;   // about how old the news is
      c.x = o.x; c.y = o.y; c.team = o.team === 1 ? 1 : 0; c.vx = o.vx || 0; c.vy = o.vy || 0; c.f = o.f || 1; c.g = o.g !== 0; c.safe = !!o.safe;
      // A classmate threw a punch, or got punched: show it
      if (c.pn != null && (o.pn || 0) > c.pn) c.punchAt = Date.now();
      if (c.hn != null && (o.hn || 0) > c.hn && !(c.powAt > Date.now() - 1500)) c.powAt = Date.now();
      c.pn = o.pn || 0; c.hn = o.hn || 0;
    });
    Object.keys(C.others).forEach(function (id) { if (!seen[id]) delete C.others[id]; });
    hud(); score();
    if (busy || s.n === shownN) return;
    shownN = s.n;
    var box = H.root.querySelector("#c-q");
    box.innerHTML = '<p class="g-lbl">Answer to earn energy</p><p class="g-big c-qtext g-qt">' + H.esc(s.q.q) + "</p>" +
      '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
      H.answersHTML(s.q, { buttons: true }) + '<div id="cfb"></div><p class="gm g-small">Click an answer, or press 1, 2, 3 or 4. Each right answer gives you ' +
      s.settings.energy + " energy.</p>";
    box.querySelector("#say").onclick = function () { H.speak(s.q); };
    box.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true;
      var i = +b.getAttribute("data-i");
      H.call("/game/answer", { code: H.poll.code, n: s.n, choice: i }).then(function (r) {
        if (r._status !== 200) { busy = false; shownN = -1; H.refresh(); return; }
        if (C) { C.base = Math.max(C.base, r.base); if (r.right) C.fullAt = 0; hud(); }
        if (r.right && C) zapTo(b, 3);
        box.querySelector(".ans").outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
          (r.right ? "Right! +" + r.got + " energy" : "Not this time.") + "</b>" +
          (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        if (r.right) say("+" + r.got + " energy!", 1200);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        function next() { busy = false; shownN = -1; H.refresh(); }
        var nx = box.querySelector("#nx");
        if (nx) nx.onclick = next; else setTimeout(next, 700);
      }).catch(function () { busy = false; });
    }; });
  }
  function winnerLine(s) {
    var pair = pairOf(s), n = scoreOf(ownersOf(s)), p = pct(n);
    return { pair: pair, n: n, p: p, text: n[0] === n[1] ? "It's a draw!" : "Team " + pair[n[0] > n[1] ? 0 : 1].name + " wins!" };
  }
  function studentDone(s, H) {
    stop();
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {}, w = winnerLine(s), won = (me.team === 0 && w.n[0] > w.n[1]) || (me.team === 1 && w.n[1] > w.n[0]);
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: won, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + t.painted + " squares</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up! ' + H.esc(w.text) + "</h2>" +
      (me.team === 0 || me.team === 1 ? '<p class="gm">You were on Team ' + H.esc(w.pair[me.team].name) + ".</p>" : "") + "</div>" +
      scoreBar(w.n, w.pair, true) +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + (me.painted || 0) + '</div><div class="gm">squares you painted</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      (s.settings.board && s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (top ? '<div class="gcard"><p class="g-lbl">Top painters</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }
  function stop() { clearInterval(stClock); if (C) { cancelAnimationFrame(C.raf); C.H.poll.every = POLL_NORMAL; } C = null; keys.l = keys.r = false; busy = false; shownN = -1; }

  // ---- the teacher's board: the whole map, to zoom into and move about ------------------
  // Zack (2026-12-08): the board could shrink to a tiny strip, so it now always fills its box, has a full
  // screen mode with the numbers down the side, zooms (wheel, pinch or the buttons) and pans (drag the map).
  // Click a player to bounce them; pick one up and drop them somewhere else to move them (/game/move).
  var hostKey = "", clock = null, view = "play", quakeReady = 0, B = null, hostFull = false;
  // A spot where a player can stand: nudged up out of any wall
  function freeSpot(x, y) {
    x = Math.max(PW / 2, Math.min(MW * TS - PW / 2, x)); y = Math.max(2 * TS, Math.min((MH - 3) * TS, y));
    var cc = cols(x);
    for (var n = 0; n < MH; n++) {
      var ok = true, r0 = Math.floor(y / TS), r1 = Math.floor((y + BH - 1) / TS);
      for (var c = cc[0]; c <= cc[1]; c++) for (var r = r0; r <= r1; r++) { var t = tile(c, r); if (t === WALL || t === BASE) ok = false; }
      if (ok || y >= (MH - 3) * TS) break;
      y = (Math.floor(y / TS) + 1) * TS;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }
  function makeBoard(cv, opt) {
    var b = { cv: cv, opt: opt || {}, s: null, own: null, pair: PAIRS[0], k: 0, cx: MW * TS / 2, cy: MH * TS / 2, fitted: true,
              ppl: {}, hold: {}, spots: [], dirty: true, ptrs: {}, act: null, raf: 0, w: 0, h: 0 };
    function fitK() { return Math.min(b.w / (MW * TS), b.h / (MH * TS)); }
    function clampCam() {
      var f = fitK(); b.k = Math.max(f, Math.min(3, b.k || f));
      var hw = b.w / 2 / b.k, hh = b.h / 2 / b.k;
      b.cx = hw * 2 >= MW * TS ? MW * TS / 2 : Math.max(hw, Math.min(MW * TS - hw, b.cx));
      b.cy = hh * 2 >= MH * TS ? MH * TS / 2 : Math.max(hh, Math.min(MH * TS - hh, b.cy));
      b.fitted = b.k <= f * 1.001; b.dirty = true;
    }
    function toWorld(px, py) { return { x: b.cx + (px - b.w / 2) / b.k, y: b.cy - (py - b.h / 2) / b.k }; }
    // Where the pointer is on the canvas, in its own pixels (also right when the page is zoomed to fit)
    function at(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (cv.clientWidth / (r.width || 1)), y: (e.clientY - r.top) * (cv.clientHeight / (r.height || 1)) }; }
    b.zoom = function (f, px, py) {
      if (px == null) { px = b.w / 2; py = b.h / 2; }
      var w = toWorld(px, py); b.k = (b.k || fitK()) * f; clampCam();
      b.cx = w.x - (px - b.w / 2) / b.k; b.cy = w.y + (py - b.h / 2) / b.k; clampCam();
    };
    b.whole = function () { b.k = fitK(); clampCam(); };
    b.set = function (s) {
      b.s = s; b.pair = pairOf(s); b.own = ownersOf(s);
      var seen = {};
      (s.top || []).forEach(function (p) {
        if (p.x == null || (p.team !== 0 && p.team !== 1)) return;
        seen[p.pid] = 1;
        var o = b.ppl[p.pid] || (b.ppl[p.pid] = { dx: p.x, dy: p.y });
        o.x = p.x; o.y = p.y; o.team = p.team; o.nick = String(p.nick || "").split(" ")[0]; o.img = spriteFor(p);
        if (o.pn != null && (p.pn || 0) > o.pn) o.punchAt = Date.now();
        if (o.hn != null && (p.hn || 0) > o.hn) o.powAt = Date.now();
        o.pn = p.pn || 0; o.hn = p.hn || 0;
        var h = b.hold[p.pid];   // just moved by the teacher: stay put there until the pupil's screen catches up
        if (h && (Date.now() > h.until || Math.hypot(p.x - h.x, p.y - h.y) < 3 * TS)) delete b.hold[p.pid];
      });
      Object.keys(b.ppl).forEach(function (id) { if (!seen[id]) delete b.ppl[id]; });
      b.dirty = true;
    };
    function draw() {
      var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
      if (!cw || !ch) return;
      if (cw !== b.w || ch !== b.h) { var keep = b.fitted; b.w = cw; b.h = ch; if (keep || !b.k) b.k = fitK(); clampCam(); }
      if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
      var x = cv.getContext("2d"), k = b.k, pair = b.pair, own = b.own || new Int8Array(MW * MH).fill(-1);
      var sx = function (wx) { return cw / 2 + (wx - b.cx) * k; }, sy = function (wy) { return ch / 2 - (wy - b.cy) * k; };
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#1f2a48"; x.fillRect(0, 0, cw, ch);
      var g = x.createLinearGradient(0, sy(MH * TS), 0, sy(0)); g.addColorStop(0, "#bfe0f5"); g.addColorStop(1, "#e9f3fb");
      x.fillStyle = g; x.fillRect(sx(0), sy(MH * TS), MW * TS * k, MH * TS * k);
      var w0 = toWorld(0, ch), w1 = toWorld(cw, 0);
      var c0 = Math.max(0, Math.floor(w0.x / TS)), c1 = Math.min(MW - 1, Math.ceil(w1.x / TS)), y0 = Math.max(0, Math.floor(w0.y / TS)), y1 = Math.min(MH - 1, Math.ceil(w1.y / TS));
      var sz = TS * k + 0.5;
      for (var yy = y0; yy <= y1; yy++) for (var c = c0; c <= c1; c++) {
        var i = yy * MW + c, t = MAP.T[i];
        if (t) square(x, i, t, Math.floor(sx(c * TS)), Math.floor(sy((yy + 1) * TS)), sz, own[i], pair);
      }
      x.strokeStyle = "rgba(31,42,72,.3)"; x.setLineDash([5, 6]); x.beginPath(); x.moveTo(sx(MW * TS / 2), sy(MH * TS)); x.lineTo(sx(MW * TS / 2), sy(0)); x.stroke(); x.setLineDash([]);
      if (k > 0.7) FLOORS.forEach(function (f, n) { tag(x, "Floor " + (n + 1), sx(MW * TS / 2), sy((f + 1) * TS) + 14, "rgba(31,42,72,.6)", "#fff"); });
      // Everyone, gliding to where they are, with their team colour round them and a name tag
      var pk = Math.max(0.55, Math.min(1.6, k * 1.1)), moving = false;
      b.spots = [];
      Object.keys(b.ppl).forEach(function (id) {
        var o = b.ppl[id], d = b.act && b.act.pid === id && b.act.moved ? b.act : null, h = b.hold[id];
        var tx = d ? d.wx : h ? h.x : o.x, ty = d ? d.wy : h ? h.y : o.y;
        if (d || Math.hypot(tx - o.dx, ty - o.dy) > 400) { o.dx = tx; o.dy = ty; }
        else { o.dx += (tx - o.dx) * 0.25; o.dy += (ty - o.dy) * 0.25; if (Math.abs(tx - o.dx) + Math.abs(ty - o.dy) > 0.5) moving = true; }
        var px = sx(o.dx), py = sy(o.dy), lift = d ? 1.15 : 1;
        if (px < -60 || px > cw + 60 || py < -20 || py > ch + 80) return;
        b.spots.push({ pid: id, nick: o.nick, x: px, y: py - 20 * pk });
        if (d) { x.fillStyle = "rgba(0,0,0,.25)"; x.beginPath(); x.ellipse(px, py + 2, 12 * pk, 4 * pk, 0, 0, 7); x.fill(); }
        x.save(); x.translate(px, py - (d ? 6 : 0)); x.scale(pk * lift, pk * lift); sprite(x, o.img, 0, 0, 1, 0, 0, !!d, pair[o.team].c);
        var bt = o.punchAt ? (Date.now() - o.punchAt) / 1000 / PUNCH_ANIM : 2;
        if (bt < 1) { punchArm(x, o.x > MW * TS / 2 ? -1 : 1, bt, pair[o.team].c); moving = true; }
        x.restore();
        var bw = o.powAt ? (Date.now() - o.powAt) / 1000 / POW_ANIM : 2;
        if (bw < 1) { pow(x, px, py - HH * pk * 0.5, bw, 22 * pk); moving = true; }
        tag(x, o.nick.slice(0, 9), px, py - (HH + 16) * pk * lift - (d ? 6 : 0), "rgba(31,42,72,.85)", "#fff");
        if (!(o.img.complete && o.img.naturalWidth)) moving = true;   // face still loading
      });
      b.dirty = moving;
    }
    function loop() {
      if (!cv.isConnected) { b.stop(); return; }
      if (b.dirty || cv.clientWidth !== b.w || cv.clientHeight !== b.h) draw();
      b.raf = requestAnimationFrame(loop);
    }
    b.stop = function () { cancelAnimationFrame(b.raf); document.removeEventListener("keydown", onKey); };
    function hit(p) { var best = null, bd = 30; b.spots.forEach(function (sp) { var d = Math.hypot(sp.x - p.x, sp.y - p.y); if (d < bd) { bd = d; best = sp; } }); return best; }
    function note(text, px, py) {
      var n = document.createElement("span"); n.className = "pr-boing"; n.textContent = text;
      n.style.left = (cv.offsetLeft + px) + "px"; n.style.top = (cv.offsetTop + py) + "px"; cv.parentNode.appendChild(n);
      setTimeout(function () { n.remove(); }, 1400);
    }
    cv.addEventListener("pointerdown", function (e) {
      var p = at(e); b.ptrs[e.pointerId] = p;
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      var ids = Object.keys(b.ptrs);
      if (ids.length === 2) {   // two fingers: pinch to zoom
        var q = b.ptrs[ids[0]], r = b.ptrs[ids[1]];
        b.act = { pinch: Math.hypot(q.x - r.x, q.y - r.y) || 1 }; return;
      }
      var who = b.opt.players ? hit(p) : null;
      b.act = who ? { pid: who.pid, nick: who.nick, x0: p.x, y0: p.y, moved: false } : { pan: true, x0: p.x, y0: p.y, cx: b.cx, cy: b.cy };
      cv.classList.toggle("pr-grabbing", true);
    });
    cv.addEventListener("pointermove", function (e) {
      var p = at(e);
      if (!b.act) { cv.classList.toggle("pr-over", !!(b.opt.players && hit(p))); return; }
      if (b.ptrs[e.pointerId]) b.ptrs[e.pointerId] = p;
      var a = b.act, ids = Object.keys(b.ptrs);
      if (a.pinch && ids.length === 2) {
        var q = b.ptrs[ids[0]], r = b.ptrs[ids[1]], d = Math.hypot(q.x - r.x, q.y - r.y) || 1;
        b.zoom(d / a.pinch, (q.x + r.x) / 2, (q.y + r.y) / 2); a.pinch = d; return;
      }
      if (a.pan) { b.cx = a.cx - (p.x - a.x0) / b.k; b.cy = a.cy + (p.y - a.y0) / b.k; clampCam(); return; }
      if (a.pid) {
        if (!a.moved && Math.hypot(p.x - a.x0, p.y - a.y0) < 6) return;
        a.moved = true;
        var w = toWorld(p.x, p.y + 18 * Math.max(0.55, Math.min(1.6, b.k * 1.1)));   // hold them by the head
        a.wx = w.x; a.wy = w.y; b.dirty = true;
      }
    });
    function up(e) {
      delete b.ptrs[e.pointerId];
      var a = b.act; if (!a) return;
      if (a.pinch) { if (!Object.keys(b.ptrs).length) b.act = null; return; }
      b.act = null; cv.classList.remove("pr-grabbing"); b.dirty = true;
      if (e.type === "pointercancel" || !a.pid) return;
      var H = b.opt.H, o = b.ppl[a.pid];
      if (!a.moved) {   // a click on a player: bounce them
        H.call("/game/bounce", { code: H.poll.code, pid: a.pid });
        if (o) note("Boing! " + a.nick, cv.width ? (o.dx - b.cx) * b.k + b.w / 2 : 0, b.h / 2 - (o.dy - b.cy) * b.k - 30);
        return;
      }
      var spot = freeSpot(a.wx, a.wy);
      b.hold[a.pid] = { x: spot.x, y: spot.y, until: Date.now() + 4000 };
      if (o) { o.dx = spot.x; o.dy = spot.y; }
      H.call("/game/move", { code: H.poll.code, pid: a.pid, x: spot.x, y: spot.y });
      var pt = { x: b.w / 2 + (spot.x - b.cx) * b.k, y: b.h / 2 - (spot.y - b.cy) * b.k - 30 };
      note("Moved " + a.nick, pt.x, pt.y);
    }
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, up); });
    cv.addEventListener("pointerleave", function () { cv.classList.remove("pr-over"); });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); var p = at(e); b.zoom(Math.pow(1.0018, -e.deltaY * (e.deltaMode ? 30 : 1)), p.x, p.y); }, { passive: false });
    cv.addEventListener("dblclick", function (e) { var p = at(e); if (!hit(p)) b.zoom(2, p.x, p.y); });
    // Keys while the board is showing: + and - zoom, 0 shows the whole map, Esc leaves full screen
    function onKey(e) {
      if (typing(e) || !cv.isConnected) return;
      if (e.key === "+" || e.key === "=") b.zoom(1.4);
      else if (e.key === "-" || e.key === "_") b.zoom(1 / 1.4);
      else if (e.key === "0") b.whole();
      else if (e.key === "Escape" && hostFull && b.opt.H) setFull(b.opt.H, false);
    }
    document.addEventListener("keydown", onKey);
    b.raf = requestAnimationFrame(loop);
    return b;
  }
  // The buttons that go on the board: zoom out, zoom in, whole map (and full screen for the live board)
  function zoomHTML(full) {
    return '<div class="pr-zoom" role="group" aria-label="Map view"><button type="button" class="gbtn g-ghost g-small" data-z="out" aria-label="Zoom out">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg></button>' +
      '<button type="button" class="gbtn g-ghost g-small" data-z="in" aria-label="Zoom in"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>' +
      '<button type="button" class="gbtn g-ghost g-small" data-z="all">Whole map</button>' +
      (full ? '<button type="button" class="gbtn g-small" data-z="full" id="pr-full"></button>' : "") + "</div>";
  }
  function wireZoom(root, b, H) {
    root.querySelectorAll(".pr-zoom [data-z]").forEach(function (btn) {
      btn.onclick = function () {
        var z = btn.getAttribute("data-z");
        if (z === "in") b.zoom(1.5); else if (z === "out") b.zoom(1 / 1.5); else if (z === "all") b.whole(); else setFull(H, !hostFull);
      };
    });
    fullLabel(H);
  }
  function fullLabel(H) {
    var fb = H.root.querySelector("#pr-full");
    if (fb) fb.innerHTML = hostFull ? "Exit full screen" : H.ICO.full + "Full screen";
  }
  // Full screen: the board fills the screen, with the score, clock, numbers and players down the side
  function setFull(H, on) {
    hostFull = !!on;
    var ph = H.root.querySelector(".pr-host");
    if (ph) ph.classList.toggle("pr-full", hostFull);
    document.documentElement.classList.toggle("pr-noscroll", hostFull);
    try {
      if (hostFull && !document.fullscreenElement && H.root.requestFullscreen) H.root.requestFullscreen().catch(function () {});
      else if (!hostFull && document.fullscreenElement) document.exitFullscreen().catch(function () {});
    } catch (e) {}
    fullLabel(H);
  }
  document.addEventListener("fullscreenchange", function () {
    // Esc in the browser's own full screen leaves our full screen view too
    if (!document.fullscreenElement && hostFull && B && B.opt.H) { hostFull = false; var ph = B.opt.H.root.querySelector(".pr-host"); if (ph) ph.classList.remove("pr-full"); document.documentElement.classList.remove("pr-noscroll"); fullLabel(B.opt.H); }
  });
  function playersHTML(s, H) {
    var list = s.top || [], pair = pairOf(s);
    if (!list.length) return '<div class="gcard"><p class="gm">No one is playing yet.</p></div>';
    return '<div class="gcard"><p class="g-lbl">Every player (' + list.length + ')</p><ol class="g-top c-plist">' + list.map(function (t) {
      var low = t.energy != null && t.energy < 5, T = pair[t.team] || null;
      return '<li><span class="pr-who">' + (T ? '<i class="pr-dot" style="background:' + T.c + '" title="Team ' + T.name + '"></i>' : "") + H.nameHTML(t) + "</span>" + '<span class="tabnum c-pstat">' + t.painted + " squares · " + t.right + "/" + t.n + " right" +
        (t.energy != null ? ' · <span class="' + (low ? "c-low" : "") + '">' + t.energy + " energy</span>" : "") + "</span></li>";
    }).join("") + "</ol></div>";
  }
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    if (s.joined && view === "play") { if (hostFull) setFull(H, false); hostKey = ""; clearInterval(clock); return student(s, H); }
    if (C) stop();
    H.poll.every = POLL_MS;
    var pair = pairOf(s), board = H.root.querySelector("#pr-board");
    // The page is built once; after that only the map, score, numbers and list change, so the buttons,
    // the shake and the "Boing!" notes aren't wiped by every update
    if (!board || hostKey === "" || !B || B.cv !== board) {
      H.draw(H.hostTop(s) + '<div class="pr-host' + (hostFull ? " pr-full" : "") + '"><div class="spread pr-head"><p class="g-big">Answer to earn energy. Paint the map!</p><p class="joincode tabnum" id="tleft" aria-label="Time left"></p></div>' +
        '<div id="pr-hscore"></div><div class="pr-boardwrap"><canvas id="pr-board" class="pr-board" role="img" aria-label="The whole map, with everyone on it. Scroll or pinch to zoom, drag to move around. Click a player to bounce them, or drag them to move them."></canvas>' +
        zoomHTML(true) + "</div>" +
        '<div class="pr-hcols"><div class="pr-side"><div id="pr-stats"></div>' +
        '<div class="gcard"><p class="g-lbl">Teacher powers</p><div class="g-row"><button type="button" class="gbtn" id="pr-quake">Earthquake</button></div>' +
        '<p class="gm g-small" style="margin-top:8px">Earthquake shakes everyone\'s screen and knocks them off the ledge they\'re on. Click a player on the map to bounce them, or drag them somewhere new. Scroll or pinch to zoom, drag the map to look around.</p></div>' +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button>' +
        (s.joined ? '<button type="button" class="gbtn g-small" id="c-me">Back to my game</button>' : "") + "</div></div>" +
        '<div id="pr-plist"></div></div></div>');
      board = H.root.querySelector("#pr-board");
      if (B) B.stop();
      B = makeBoard(board, { players: true, H: H });
      wireZoom(H.root, B, H);
      if (hostFull) document.documentElement.classList.add("pr-noscroll");
      var mb = H.root.querySelector("#c-me");
      if (mb) mb.onclick = function () { if (hostFull) setFull(H, false); view = "play"; hostKey = ""; H.refresh(); };
      var qb = H.root.querySelector("#pr-quake");
      if (Date.now() < quakeReady) { qb.disabled = true; setTimeout(function () { qb.disabled = false; }, quakeReady - Date.now()); }
      qb.onclick = function () {
        qb.disabled = true; quakeReady = Date.now() + 5000;
        H.call("/game/quake", { code: H.poll.code });
        board.classList.remove("pr-shake"); void board.offsetWidth; board.classList.add("pr-shake");
        if (window.MBZFX) MBZFX.cracks(board);
        setTimeout(function () { qb.disabled = false; }, 5000);
      };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
      hostKey = "built";
    }
    var key = [s.answered, s.players, (s.own || []).join("|"), (s.top || []).map(function (t) { return [t.pid, t.x, t.y, t.painted, t.energy, t.n].join(","); }).join()].join("|");
    if (key !== hostKey) {
      hostKey = key;
      var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0, ts = s.teamSize || [0, 0];
      H.root.querySelector("#pr-stats").innerHTML = '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + ts[0] + " v " + ts[1] + '</div><div class="gm">' + H.esc(pair[0].name) + " v " + H.esc(pair[1].name) + "</div></div></div>";
      H.root.querySelector("#pr-plist").innerHTML = playersHTML(s, H);
      B.set(s);
      var hs = H.root.querySelector("#pr-hscore"), hn = scoreOf(B.own);
      hs.innerHTML = scoreBar(hn, pair, true); lead(hs, hn, pair, hostLead);
    }
    clearInterval(clock);
    clock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); }, 250);
  }
  function hostDone(s, H) {
    if (hostFull) setFull(H, false);
    stop(); H.poll.every = POLL_NORMAL; clearInterval(clock); hostKey = ""; view = "play";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + t.painted + " squares · " + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var w = winnerLine(s);
    H.draw(H.hostTop(s) + '<div class="pr-host"><h2 class="g-big">Time\'s up! ' + H.esc(w.text) + "</h2>" + scoreBar(w.n, w.pair, true) +
      '<div class="pr-boardwrap"><canvas id="pr-board" class="pr-board pr-final" role="img" aria-label="The final map. Scroll or pinch to zoom, drag to move around."></canvas>' + zoomHTML(false) + "</div>" +
      '<div class="pr-hcols"><div class="pr-side">' +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top painters</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div>' + H.resultsCard(s.perQ) + "</div></div></div>");
    if (B) B.stop();
    B = makeBoard(H.root.querySelector("#pr-board"), { players: false, H: H });
    B.set(s); wireZoom(H.root, B, H);
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_PAINT = { student: student, host: host, art: art, MAP: MAP, PAIRS: PAIRS, peek: function () { return C; }, board: function () { return B; },
                       reset: function () { stop(); clearInterval(clock); hostKey = ""; view = "play"; hostLead = {}; if (B) { B.stop(); B = null; } hostFull = false; document.documentElement.classList.remove("pr-noscroll"); } };
})();
