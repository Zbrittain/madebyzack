/* Cloud Climb: answer questions to earn energy, then climb a wide world up to the cloud.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_CLIMB.student(s, H) or MBZ_CLIMB.host(s, H).
   Every pupil climbs the same world (made from the game code). Walking is free, each jump
   (and each double jump in the air) uses one jump. Every 5 bits collected gives a free jump. The browser runs the climbing and tells the server where you are;
   the server checks you never use more energy than you earned. */
(function () {
  // ---- the world ------------------------------------------------------------------
  // A wide world (2400 units across, 10 units = 1 metre) that scrolls sideways and up. The route
  // winds across it: runs of ledges, then a climb at the edge, then back the other way.
  var JUMP_COST = 5, WALK_COST = 20, BIT_ENERGY = 3, LOW = 15;   // energy: the server (climb.mjs) uses the same numbers
  var WW = 2400, VW = 420, G = 1300, JV = Math.sqrt(2 * G * 78), JV2 = JV * 0.86, SPRING = JV * 1.55, WALK = 165, PW = 18, SW = 24, SH = 36;
  // Areas of the world, every 100 m (1000 units). After the Cloud comes space, forever.
  var ZONES = [
    { name: "Motherboard", bg: "#0f3b2c", bg2: "#14503b", acc: "#3ee6a8", deco: "chip" },
    { name: "Server room", bg: "#121a33", bg2: "#1b2650", acc: "#7aa2ff", deco: "rack" },
    { name: "Network cables", bg: "#2a1640", bg2: "#3a1f58", acc: "#c79bff", deco: "cable" },
    { name: "Open sky", bg: "#3d8fd6", bg2: "#7cbcf0", acc: "#ffffff", deco: "cloud" },
    { name: "The Cloud", bg: "#9fd3ff", bg2: "#e3f2ff", acc: "#2f7fd0", deco: "cloud" },
    { name: "Space", bg: "#070b1d", bg2: "#11183a", acc: "#ffd166", deco: "star" }
  ];
  function zi(y) { return Math.min(ZONES.length - 1, Math.max(0, Math.floor(y / 1000))); }
  function zoneAt(y) { return ZONES[zi(y)]; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Platforms: {x, y, w, kind} kind = ground | solid | move (slides sideways between ax and bx) |
  // lift (goes up and down between y and y + ly) | crumble | spring | check (checkpoint floor across the world)
  function World(seed, nets) {
    var r = rng("climb2:" + seed), P = [], B = [], F = [], buckets = {}, n = 0;
    var R = function (a, b) { return a + r() * (b - a); };
    var last = { x: WW / 2 - 70, y: 0, w: 140 }, dir = r() < 0.5 ? -1 : 1, nextCheck = 500;
    function bucket(p) {
      var lo = Math.floor((p.y - 20) / 200), hi = Math.floor((p.y + (p.ly || 0) + 20) / 200);
      for (var b = lo; b <= hi; b++) (buckets[b] = buckets[b] || []).push(p);
    }
    function add(p, noBit) {
      p.id = n++; p.x = Math.round(Math.max(8, Math.min(WW - 8 - p.w, p.x))); p.y = Math.round(p.y); p.w = Math.round(p.w);
      p.kind = p.kind || "solid"; p.cx = p.x; p.cy = p.y; p.seed = r();
      if (p.kind === "move") { p.ax = p.x; p.bx = Math.round(Math.max(8, Math.min(WW - 8 - p.w, p.bx))); p.per = R(3.2, 4.6); }
      if (p.kind === "lift") p.per = R(3.5, 5);
      P.push(p); bucket(p);
      if (!noBit && p.kind !== "check" && p.kind !== "ground" && r() < 0.32) bit(p);
      last = p.kind === "move" ? { x: p.bx, y: p.y, w: p.w } : p.kind === "lift" ? { x: p.x, y: p.y + p.ly, w: p.w } : p;
      return p;
    }
    function bit(p, at) { B.push({ id: B.length, x: Math.round(at != null ? at : p.x + p.w * R(0.25, 0.75)), y: p.y + 18 }); }
    // The next ledge beside the last one: gap from its edge, rising by dy, in direction d
    function beside(w, dy, gap, d, kind) { return { x: d > 0 ? last.x + last.w + gap : last.x - gap - w, y: last.y + dy, w: w, kind: kind }; }
    function room() { return dir > 0 ? WW - (last.x + last.w) : last.x; }
    var lv = function () { return Math.min(1, last.y / 5000); };
    // ---- the sections ----
    var S = {
      run: function () { for (var i = 0, k = 3 + (r() * 3 | 0); i < k && room() > 160; i++) add(beside(R(90, 230) * (1 - lv() * 0.45), R(-20, 30), R(24, 50 + lv() * 22), dir)); },
      stairs: function () { for (var i = 0, k = 3 + (r() * 3 | 0); i < k && room() > 120; i++) add(beside(R(60, 100), R(40, 58), R(0, 36 + lv() * 12), dir)); },
      pillars: function () { for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 120; i++) add(beside(R(34, 48), R(-10, 42), R(30, 60), dir)); },
      crumble: function () { for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 160; i++) add(beside(R(48, 62), R(-10, 22), R(30, 52), dir, "crumble")); if (room() > 150) add(beside(R(110, 150), R(0, 24), R(24, 44), dir)); },
      mover: function () {
        if (room() < 420) return S.run();
        var p = beside(72, R(-6, 18), R(14, 26), dir, "move"), span = R(170, 260);
        p.bx = p.x + dir * span; add(p, true);
        add(beside(R(120, 170), R(0, 26), R(14, 24), dir));
      },
      lift: function () {
        if (room() < 200) return S.stairs();
        var p = beside(70, R(0, 16), R(16, 30), dir, "lift"); p.ly = Math.round(R(110, 140)); add(p, true);
        add(beside(R(100, 150), 8, R(14, 24), dir));
      },
      spring: function () {
        if (room() < 200) return S.stairs();
        var s = add(beside(50, R(0, 20), R(20, 40), dir, "spring"), true);
        var w = R(110, 170);
        add({ x: s.x + s.w / 2 - w / 2 + dir * R(10, 60), y: s.y + R(135, 165), w: w });
        bit(last); bit(last);
      },
      // Needs a double jump: a high step up
      double: function () { for (var i = 0, k = 2 + (r() * 2 | 0); i < k && room() > 160; i++) add(beside(R(80, 120), R(85, 112), R(10, 40), dir)); },
      // Two ways up, joining at the top: an easy left way and a harder right way with bits
      split: function () {
        if (room() < 520) return S.stairs();
        var hub = add(beside(170, R(20, 40), R(10, 30), dir), true), y = hub.y, cxh = hub.x + hub.w / 2;
        var a = add({ x: cxh - 190, y: y + 48, w: 90 }, true), a2 = add({ x: cxh - 250, y: y + 96, w: 90 }, true);
        var b = add({ x: cxh + 120, y: y + 56, w: 44 }, true), b2 = add({ x: cxh + 200, y: y + 108, w: 40, kind: "crumble" }, true);
        bit(b); bit(b2); bit(b2);
        add({ x: cxh - 200, y: y + 150, w: 420 });
        void a; void a2;
      }
    };
    // At the edge of the world: zigzag up, then head back the other way
    function turn() {
      var n0 = P.length;
      for (var i = 0, k = 3 + (r() * 3 | 0); i < k; i++) {
        var d = i % 2 ? dir : -dir;
        add(beside(R(70, 110), R(42, 56), R(-34, 6), d));
      }
      add(beside(R(150, 200), R(30, 46), R(-60, -10), -dir));
      if (P[n0]) P[n0].sign = 2;   // "up" here
      dir = -dir;
    }
    function checkpoint() {
      var cx = last.x + last.w / 2;
      if (nets) { add({ x: 0, y: last.y + R(48, 56), w: WW, kind: "check" }); last = { x: cx - 70, y: last.y, w: 140 }; }
      else add({ x: cx - 80, y: last.y + R(40, 52), w: 160 });
      F.push({ x: Math.round(cx), y: last.y, m: Math.round(nextCheck / 10) });
      nextCheck += 500;
    }
    function more() {
      if (last.y >= nextCheck) return checkpoint();
      if (room() < 360) return turn();
      var L = lv(), pool = ["run", "run", "stairs", "stairs", "mover", "spring", "lift"];
      if (L > 0.05) pool.push("crumble", "split");
      if (L > 0.15) pool.push("double", "pillars", "mover");
      if (L > 0.4) pool.push("double", "crumble", "pillars");
      var y0 = last.y, n0 = P.length;
      S[pool[(r() * pool.length) | 0]]();
      if (P[n0] && P[n0].kind !== "check") P[n0].sign = dir;   // a signpost shows which way the route goes
      if (last.y <= y0 - 40) S.stairs();   // never drift downwards for long
    }
    add({ x: 0, y: 0, w: WW, kind: "ground" }, true);
    last = { x: WW / 2 - 70, y: 0, w: 140 };
    return {
      P: P, B: B, F: F,
      upTo: function (y) { var guard = 0; while (last.y < y && guard++ < 500) more(); },
      near: function (y0, y1) {
        var out = [], seen = {};
        for (var b = Math.floor(y0 / 200); b <= Math.floor(y1 / 200); b++) (buckets[b] || []).forEach(function (p) { if (!seen[p.id]) { seen[p.id] = 1; out.push(p); } });
        return out;
      }
    };
  }
  // Where moving platforms are at time t (seconds)
  function placeAt(p, t) {
    if (p.kind === "move") { var f = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / p.per + p.seed)); p.cx = p.ax + (p.bx - p.ax) * f; }
    else if (p.kind === "lift") { var g = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / p.per + p.seed)); p.cy = p.y + p.ly * g; }
  }
  function solid(p, now) { return p.kind !== "crumble" || !(p.goneUntil > now); }

  // ---- pictures of the players ------------------------------------------------------
  var imgs = {};
  var GUEST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#c9d3d1"/><path fill="#7d8b88" d="M5 3h6v1h1v5h-1v1h-1v1H6v-1H5V9H4V4h1z"/></svg>';
  function plain(c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" rx="3" fill="' + c + '"/><path fill="#111" d="M5 6h2v2H5zM9 6h2v2H9zM6 11h4v1H6z"/></svg>'; }
  function spriteFor(p) {
    var key = p.look === "guest" ? "guest" : p.look ? JSON.stringify(p.look) : "c" + (p.nick || "");
    if (imgs[key]) return imgs[key];
    // Their profile picture (the head from the character creator, drawn by the shared avatar.js), so changes there show here too
    var A = window.MBZA, svg = p.look && p.look !== "guest" && A ? A.svg(A.CROP.head, p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
      : p.look === "guest" ? GUEST : plain(["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c"][hash(p.nick || "") % 6]);
    var im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    imgs[key] = im; return im;
  }

  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A figure climbing ledges up to a cloud">' +
      '<path d="M120 30a14 14 0 0 1 27-6 12 12 0 0 1 16 12 10 10 0 0 1-2 20h-38a13 13 0 0 1-3-26z" fill="#e8f5ff" stroke="currentColor" stroke-width="4"/>' +
      '<rect x="20" y="136" width="70" height="10" rx="4" fill="#3ee6a8"/><rect x="80" y="104" width="50" height="10" rx="4" fill="#7aa2ff"/>' +
      '<rect x="40" y="72" width="46" height="10" rx="4" fill="#c79bff"/><rect x="98" y="62" width="34" height="8" rx="4" fill="#ffd166"/>' +
      '<g shape-rendering="crispEdges"><rect x="56" y="44" width="14" height="12" fill="#f2c9a0"/><rect x="54" y="40" width="18" height="6" fill="#5a3b22"/>' +
      '<rect x="53" y="56" width="20" height="10" fill="#ff6b6b"/><rect x="55" y="66" width="6" height="6" fill="#24313a"/><rect x="65" y="66" width="6" height="6" fill="#24313a"/>' +
      '<rect x="59" y="48" width="2" height="2" fill="#111"/><rect x="65" y="48" width="2" height="2" fill="#111"/></g>' +
      '<path d="M76 40c8-8 16-10 24-8" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 5" stroke-linecap="round"/></svg>';
  }
  var ICO = {
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    jump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14l7-7 7 7"/><path d="M5 20h14"/></svg>'
  };
  var m = function (y) { return Math.max(0, Math.floor(y / 10)); };
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }

  // ---- the climbing game itself (one per page) ----------------------------------------
  var C = null;
  var keys = { l: false, r: false };
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function start(s, H) {
    var me = s.me || {}, code = s.seed || s.code, got = {};
    try { got = JSON.parse(localStorage.getItem("mbz-climb-" + code) || "{}"); } catch (e) {}
    C = { H: H, code: code, world: World(code, s.settings.nets), base: me.base || 0, bits: me.bits || 0, got: got, others: {},
          me: { x: me.x != null ? me.x : WW / 2, y: me.y || 0, vx: 0, vy: 0, ground: true, on: null, spent: me.used || 0, best: me.best || 0,
                fallFrom: null, dbl: false, coyote: 0, face: 1, squash: 0 },
          cx: 0, cy: Math.max(0, (me.y || 0) - 150), sent: "", sending: false, sentAt: 0, msg: "", msgUntil: 0, raf: 0, t0: 0, last: 0, time: 0,
          buffer: 0, dust: [], seenCheck: {}, sprite: spriteFor(me) };
    C.cx = Math.max(0, Math.min(WW - VW, C.me.x - VW / 2));
    C.world.upTo(C.me.y + 1500);
    C.raf = requestAnimationFrame(frame);
  }
  // Energy: every right answer and every bit gives some. Any movement uses it: walking 1 for every
  // WALK_COST units, and a jump (or double jump) JUMP_COST. The server checks the total used.
  function earned() { return C.base + C.bits * BIT_ENERGY; }
  function energy() { return C ? Math.max(0, earned() - C.me.spent) : 0; }
  function used() { return Math.min(earned(), Math.ceil(C.me.spent - 1e-6)); }
  function spend(n) {
    var before = energy();
    C.me.spent = Math.min(earned(), C.me.spent + n);
    var now = energy();
    if (now <= 0 && before > 0) empty();
    else if (now < LOW && before >= LOW) say("Energy low. Answer a question soon!", 1800);
    if (Math.ceil(now) !== Math.ceil(before)) hud();
  }
  // Out of energy: say so straight away (not when the next jump fails), and point at the question
  function empty() { C.emptyAt = C.time; nudge(); hud(); }
  function say(text, ms) { if (!C) return; C.msg = text; C.msgUntil = Date.now() + (ms || 1800); }
  // Space or the Jump button: a jump from the ground (or just after leaving a ledge), or a double jump in the air
  function jump() {
    if (!C) return;
    var p = C.me;
    if (energy() <= 0) { empty(); return; }
    if (p.ground || p.coyote > 0) doJump(false);
    else if (!p.dbl) doJump(true);
    else C.buffer = 0.14;   // pressed just before landing: jump as soon as you land
  }
  function doJump(second) {
    var p = C.me, spring = p.ground && p.on && p.on.kind === "spring";
    p.vy = second ? JV2 : spring ? SPRING : JV;
    if (second) p.dbl = true;
    if (p.fallFrom == null || !second) p.fallFrom = null;
    p.ground = false; p.on = null; p.coyote = 0; C.buffer = 0;
    spend(Math.min(JUMP_COST, energy()));
    puff(p.x, p.y, second ? 8 : 5, second ? "#ffffff" : "#d0d8e0");
    if (spring) say("Boing!", 900);
    hud();
  }
  function nudge() { var q = C && C.H.root.querySelector(".c-q"); if (q) { q.classList.remove("c-nudge"); void q.offsetWidth; q.classList.add("c-nudge"); } }
  function puff(x, y, k, c) { if (calm) return; for (var i = 0; i < k; i++) C.dust.push({ x: x, y: y + 2, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 60, life: 0.5, c: c }); }

  function step(dt) {
    var p = C.me, now = Date.now(), t = C.time;
    C.world.upTo(p.y + 1500);
    var near = C.world.near(p.y - 260, p.y + 260);
    near.forEach(function (q) { placeAt(q, t); });
    // Walking: speed up and slow down quickly, a little slower to turn in the air
    var want = energy() > 0 ? ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * WALK : 0, acc = (p.ground ? 1900 : 1200) * dt;
    if ((keys.l || keys.r) && !want && C.time - (C.emptyAt || -9) > 3) { C.emptyAt = C.time; empty(); }
    p.vx = p.vx < want ? Math.min(want, p.vx + acc) : Math.max(want, p.vx - acc);
    if (want) p.face = want > 0 ? 1 : -1;
    var carry = 0;
    if (p.ground && p.on) {
      var q = p.on;
      if (q.kind === "move") { carry = q.cx - (q.lastX == null ? q.cx : q.lastX); }
      if (q.kind === "lift") { p.y = q.cy; p.best = Math.max(p.best, Math.round(p.y)); }
      if (q.kind === "crumble") { if (!q.touch) q.touch = now; if (now - q.touch > 750) { q.goneUntil = now + 3000; q.touch = 0; } }
    }
    near.forEach(function (q) { q.lastX = q.cx; });
    var x0 = p.x;
    p.x = Math.max(PW / 2, Math.min(WW - PW / 2, p.x + p.vx * dt));
    if (want && p.x !== x0) spend(Math.abs(p.x - x0) / WALK_COST);   // only your own walking uses energy, not being carried
    p.x = Math.max(PW / 2, Math.min(WW - PW / 2, p.x + carry));
    // Still standing on something?
    if (p.ground && p.on && (!solid(p.on, now) || p.x + PW / 2 <= p.on.cx || p.x - PW / 2 >= p.on.cx + p.on.w)) { p.ground = false; p.on = null; p.vy = 0; p.coyote = 0.1; }
    if (!p.ground) {
      p.coyote = Math.max(0, p.coyote - dt);
      if (p.fallFrom == null) p.fallFrom = p.y;
      var ny = p.y + p.vy * dt - G * dt * dt / 2;
      p.vy = Math.max(-900, p.vy - G * dt);
      if (p.vy <= 0) {
        var land = null;
        near.forEach(function (q) {
          if (!solid(q, now)) return;
          if (p.y >= q.cy - 3 && ny <= q.cy && p.x + PW / 2 > q.cx && p.x - PW / 2 < q.cx + q.w && (!land || q.cy > land.cy)) land = q;
        });
        if (land) { ny = land.cy; landOn(land); }
      }
      p.y = Math.max(0, ny);
    }
    if (C.buffer > 0) { C.buffer -= dt; if (p.ground && C.buffer > 0) doJump(false); }
    p.squash = Math.max(0, p.squash - dt * 4);
    // Bits: walk or jump into them
    C.world.B.forEach(function (b) {
      if (C.got[b.id] || Math.abs(b.y - p.y) > 60) return;
      if (Math.abs(b.x - p.x) < 15 && b.y > p.y - 4 && b.y < p.y + SH) {
        C.got[b.id] = 1; C.bits++;
        try { localStorage.setItem("mbz-climb-" + C.code, JSON.stringify(C.got)); } catch (e) {}
        puff(b.x, b.y, 6, "#ffd166");
        say("+" + BIT_ENERGY + " energy", 900);
        hud();
      }
    });
    C.dust = C.dust.filter(function (d) { d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 300 * dt; return d.life > 0; });
  }
  function landOn(q) {
    var p = C.me;
    p.vy = 0; p.ground = true; p.on = q; p.dbl = false; p.coyote = 0;
    var fell = (p.fallFrom == null ? q.cy : p.fallFrom) - q.cy;
    if (fell >= 150) say("Whoops! You fell " + m(fell) + " m. Don't look down!", 2200);
    if (fell > 30) { p.squash = 1; puff(p.x, q.cy, 6, "#d0d8e0"); }
    var before = p.best;
    p.best = Math.max(p.best, Math.round(q.cy));
    if (Math.floor(p.best / 1000) > Math.floor(before / 1000)) say("You reached " + zoneAt(p.best).name + "!", 2600);
    else if (q.kind === "check" && !C.seenCheck[q.id] && q.y > before) { C.seenCheck[q.id] = 1; say("Checkpoint: " + m(q.y) + " m", 1600); }
    p.fallFrom = null;
    // Springs bounce you up straight away, without using a jump
    if (q.kind === "spring") { p.vy = SPRING; p.ground = false; p.on = null; q.boing = Date.now(); say("Boing!", 900); puff(p.x, q.cy, 8, "#ff6b6b"); }
    hud();
  }
  function frame(ts) {
    if (!C) return;
    var dt = Math.min(1 / 30, C.last ? (ts - C.last) / 1000 : 0); C.last = ts; C.time += dt;
    var cv = C.H.root.querySelector("#c-cv");
    if (cv) { step(dt); paint(cv, dt); if (Date.now() - C.sentAt > 1000) send(); }
    C.raf = requestAnimationFrame(frame);
  }
  // Tell the server where we are (only when standing on something)
  function send() {
    var p = C.me; C.sentAt = Date.now();
    if (!p.ground || C.sending) return;
    var body = { code: C.H.poll.code, used: used(), x: Math.round(p.x), y: Math.round(p.y), best: Math.round(p.best), bits: C.bits };
    var key = [body.used, body.x, body.y, body.best, body.bits].join();
    if (key === C.sent) return;
    C.sending = true;
    C.H.call("/game/climb", body).then(function (r) {
      if (!C) return;
      C.sending = false;
      if (r._status === 200) C.sent = key;
      else if (r.error === "bad_move" && C.H.poll.last && C.H.poll.last.me) { var me = C.H.poll.last.me; C.me.spent = Math.max(C.me.spent, me.used); C.base = me.base; C.bits = Math.max(me.bits || 0, Math.min(C.bits, me.bits || 0)); }
    }).catch(function () { if (C) C.sending = false; });
  }

  // ---- drawing ---------------------------------------------------------------------
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function platform(x, q, t, now) {
    var Z = zi(q.cy), X = q.cx, Y = q.cy, w = q.w, h = 12;
    if (q.kind === "crumble") {
      if (q.goneUntil > now) { x.globalAlpha = 0.18; x.strokeStyle = "#fff"; x.setLineDash([4, 4]); x.strokeRect(X, Y - h, w, h); x.setLineDash([]); x.globalAlpha = 1; return; }
      if (q.touch) X += Math.sin(now / 25) * 1.5;
    }
    if (q.kind === "ground") {
      x.fillStyle = "#0b2a1f"; x.fillRect(0, -300, WW, 300);
      x.fillStyle = "#3ee6a8"; x.fillRect(0, -4, WW, 4);
      x.fillStyle = "rgba(62,230,168,.25)"; for (var gx = 20; gx < WW; gx += 60) x.fillRect(gx, -40, 2, 36);
      return;
    }
    if (q.kind === "check") {
      x.fillStyle = "#ffd166"; x.fillRect(0, Y - 10, WW, 10);
      x.fillStyle = "#2a1e00"; for (var sx = 0; sx < WW; sx += 24) { x.beginPath(); x.moveTo(sx, Y - 10); x.lineTo(sx + 12, Y); x.lineTo(sx + 19, Y); x.lineTo(sx + 7, Y - 10); x.fill(); }
      return;
    }
    // Tracks for moving platforms
    if (q.kind === "move") { x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(Math.min(q.ax, q.bx) + w / 2, Y - 6); x.lineTo(Math.max(q.ax, q.bx) + w / 2, Y - 6); x.stroke(); x.setLineDash([]); }
    if (q.kind === "lift") { x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(X + w / 2, q.y - 6); x.lineTo(X + w / 2, q.y + q.ly); x.stroke(); x.setLineDash([]); }
    if (q.sign && q.kind === "solid") signpost(x, X + Math.min(w - 8, Math.max(8, w * 0.8)), Y, q.sign);
    drawStyle(x, Z, Math.floor(q.seed * 4), X, Y, w, h, t, q);
    // The next ledge on the route glows gently, so it's clear where to go
    if (C.hint === q) { x.strokeStyle = "rgba(255,209,102," + (0.45 + 0.35 * Math.sin(t * 5)) + ")"; x.lineWidth = 2; x.setLineDash([5, 4]); rr(x, X - 3, Y - 16, w + 6, 20, 6); x.stroke(); x.setLineDash([]); }
    if (q.kind === "move" || q.kind === "lift") {   // chevrons show it moves
      x.fillStyle = "rgba(255,255,255,.85)";
      var cxm = X + w / 2;
      if (q.kind === "move") { tri(x, cxm - 10, Y - 6, -1, 0); tri(x, cxm + 10, Y - 6, 1, 0); } else { tri(x, cxm, Y - 3, 0, 1); }
    }
    if (q.kind === "crumble") { x.strokeStyle = "rgba(0,0,0,.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X + w * 0.3, Y); x.lineTo(X + w * 0.38, Y - 6); x.lineTo(X + w * 0.32, Y - h); x.moveTo(X + w * 0.7, Y); x.lineTo(X + w * 0.62, Y - 7); x.stroke(); }
    if (q.kind === "spring") {
      var on = q.boing && Date.now() - q.boing < 200, sq = on ? 4 : 0;
      x.strokeStyle = "#d0d8e0"; x.lineWidth = 2; x.beginPath();
      for (var k = 0; k < 4; k++) { x.moveTo(X + 12, Y + k * (5 - sq / 4)); x.lineTo(X + w - 12, Y + (k + 0.5) * (5 - sq / 4)); }
      x.stroke();
      x.fillStyle = "#ff6b6b"; rr(x, X + 6, Y + 18 - sq - 4, w - 12, 5, 2); x.fill();
    }
  }
  // Each area has four kinds of ledge, so the climb doesn't look the same all the way up.
  // Y is the top (where you stand); everything else hangs below it (y goes up).
  function drawStyle(x, Z, v, X, Y, w, h, t, q) {
    var i, c;
    if (Z === 0) {
      if (v === 0) {        // a chip with pins
        x.fillStyle = "#c7d0cc"; for (i = X + 5; i < X + w - 4; i += 8) x.fillRect(i, Y - h - 4, 3, 4);
        x.fillStyle = "#2c3e37"; rr(x, X, Y - h, w, h, 2); x.fill();
        x.fillStyle = "#3ee6a8"; x.fillRect(X, Y - 3, w, 3);
        x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.arc(X + 6, Y - h + 4, 1.6, 0, 7); x.fill();
      } else if (v === 1) { // a memory stick: green board, black chips, gold contacts
        x.fillStyle = "#1f7a4d"; rr(x, X, Y - 18, w, 18, 2); x.fill();
        x.fillStyle = "#e6b23c"; for (i = X + 3; i < X + w - 3; i += 5) x.fillRect(i, Y - 18, 3, 4);
        x.fillStyle = "#14181c"; for (i = X + 5; i < X + w - 14; i += 16) x.fillRect(i, Y - 12, 12, 8);
        x.fillStyle = "#3ee6a8"; x.fillRect(X, Y - 2, w, 2);
      } else if (v === 2) { // a metal plate on capacitors
        var n = Math.max(2, Math.round(w / 24));
        for (i = 0; i < n; i++) { c = X + (i + 0.5) * w / n; x.fillStyle = i % 2 ? "#2f6fd6" : "#8a3fd1"; x.fillRect(c - 6, Y - 24, 12, 20); x.fillStyle = "#c7d0cc"; x.fillRect(c - 6, Y - 26, 12, 3); }
        x.fillStyle = "#c7d0cc"; rr(x, X, Y - 5, w, 5, 2); x.fill();
        x.fillStyle = "#ffffff"; x.fillRect(X, Y - 1.5, w, 1.5);
      } else {              // a processor with a heatsink
        x.fillStyle = "#7d8892"; for (i = X + 3; i < X + w - 2; i += 6) x.fillRect(i, Y - 24, 3, 14);
        x.fillStyle = "#aab4bf"; rr(x, X, Y - 11, w, 11, 2); x.fill();
        x.fillStyle = "#e9eef2"; x.fillRect(X, Y - 2, w, 2);
        x.fillStyle = "#596570"; x.fillRect(X + w / 2 - 6, Y - 9, 12, 5);
      }
    } else if (Z === 1) {
      if (v === 0) {        // the top of a server rack, with blinking lights
        x.fillStyle = "#39456a"; rr(x, X, Y - h - 2, w, h + 2, 2); x.fill();
        x.fillStyle = "#7aa2ff"; x.fillRect(X, Y - 2, w, 2);
        for (i = X + 6, c = 0; i < X + w - 4; i += 10, c++) { x.fillStyle = ((t * 2 + c + q.seed * 9) | 0) % 3 ? "#3ee6a8" : "#ffd166"; x.fillRect(i, Y - 9, 3, 3); }
      } else if (v === 1) { // a hard drive
        x.fillStyle = "#c9d1da"; rr(x, X, Y - 14, w, 14, 3); x.fill();
        x.fillStyle = "#8d98a5"; x.beginPath(); x.arc(X + Math.min(14, w / 3), Y - 7, 5, 0, 7); x.fill();
        x.fillStyle = "#56606c"; x.fillRect(X + Math.min(14, w / 3) + 3, Y - 8, Math.max(6, w * 0.35), 2);
        x.fillStyle = "#ffffff"; x.fillRect(X, Y - 2, w, 2);
      } else if (v === 2) { // a cooling fan
        x.fillStyle = "#222a3f"; rr(x, X, Y - 16, w, 16, 3); x.fill();
        var fc = X + w / 2, a0 = t * 8;
        x.strokeStyle = "#7aa2ff"; x.lineWidth = 2;
        for (i = 0; i < 4; i++) { var a = a0 + i * Math.PI / 2; x.beginPath(); x.moveTo(fc, Y - 8); x.lineTo(fc + Math.cos(a) * 6, Y - 8 + Math.sin(a) * 6); x.stroke(); }
        x.fillStyle = "#7aa2ff"; x.fillRect(X, Y - 2, w, 2);
      } else {              // a thick bundle of cables
        x.fillStyle = "#1c2440"; rr(x, X, Y - 12, w, 12, 6); x.fill();
        ["#ff6b6b", "#ffd166", "#4cc9f0", "#3ee6a8"].forEach(function (col, k) { x.fillStyle = col; for (var s = X + 4 + k * 4; s < X + w - 6; s += 16) { x.beginPath(); x.moveTo(s, Y - 12); x.lineTo(s + 4, Y - 12); x.lineTo(s + 8, Y); x.lineTo(s + 4, Y); x.fill(); } });
      }
    } else if (Z === 2) {
      if (v === 0) {        // a cable tray
        x.fillStyle = "#2b1840"; rr(x, X, Y - h, w, h, 3); x.fill();
        ["#ff6b6b", "#ffd166", "#4cc9f0"].forEach(function (col, k) { x.fillStyle = col; x.fillRect(X + 3, Y - 4 - k * 3, w - 6, 2); });
        x.fillStyle = "#c79bff"; x.fillRect(X, Y - 1, w, 1); x.fillRect(X, Y - h, 2, h); x.fillRect(X + w - 2, Y - h, 2, h);
      } else if (v === 1) { // a router with aerials
        x.strokeStyle = "#e8e8f0"; x.lineWidth = 2; x.beginPath(); x.moveTo(X + 6, Y); x.lineTo(X + 2, Y + 12); x.moveTo(X + w - 6, Y); x.lineTo(X + w - 2, Y + 12); x.stroke();
        x.fillStyle = "#e8e8f0"; rr(x, X, Y - 12, w, 12, 4); x.fill();
        for (i = X + 8, c = 0; i < X + w - 6; i += 8, c++) { x.fillStyle = ((t * 3 + c) | 0) % 2 ? "#3ee6a8" : "#4cc9f0"; x.fillRect(i, Y - 8, 3, 3); }
      } else if (v === 2) { // a network switch full of ports
        x.fillStyle = "#15121f"; rr(x, X, Y - 12, w, 12, 2); x.fill();
        for (i = X + 4, c = 0; i < X + w - 7; i += 9, c++) { x.fillStyle = "#3d3550"; x.fillRect(i, Y - 10, 7, 6); x.fillStyle = ((t * 4 + c * 1.7) | 0) % 3 ? "#3ee6a8" : "#ffd166"; x.fillRect(i + 1, Y - 3, 2, 1.5); }
        x.fillStyle = "#c79bff"; x.fillRect(X, Y - 1.5, w, 1.5);
      } else {              // a glowing fibre-optic bundle with light pulses
        x.fillStyle = "#3a1f58"; rr(x, X, Y - 10, w, 10, 5); x.fill();
        x.fillStyle = "#c79bff"; x.fillRect(X + 3, Y - 6, w - 6, 2);
        x.fillStyle = "#ffffff"; for (i = 0; i < 2; i++) { var px2 = X + 4 + ((t * 70 + i * w / 2 + q.seed * 100) % (w - 8)); x.fillRect(px2, Y - 7, 4, 4); }
      }
    } else if (Z === 3) {
      if (v === 0 || v === 3) cloud(x, X, Y, w, "#ffffff", "#cfe4f6", q);
      else if (v === 1) {   // a drone
        x.fillStyle = "#2b3440"; rr(x, X, Y - 10, w, 10, 4); x.fill();
        x.fillStyle = "#ff6b6b"; x.fillRect(X + w / 2 - 3, Y - 8, 6, 4);
        x.strokeStyle = "#2b3440"; x.lineWidth = 2;
        [X + 6, X + w - 6].forEach(function (cx) { x.beginPath(); x.moveTo(cx, Y); x.lineTo(cx, Y + 5); x.stroke(); var sp = Math.abs(Math.sin(t * 20)) * 10 + 4; x.beginPath(); x.moveTo(cx - sp, Y + 6); x.lineTo(cx + sp, Y + 6); x.stroke(); });
      } else {              // a glider wing
        x.fillStyle = "#ff9f1c"; x.beginPath(); x.moveTo(X, Y - 2); x.lineTo(X + w, Y - 2); x.lineTo(X + w - 10, Y - 9); x.lineTo(X + 10, Y - 9); x.fill();
        x.fillStyle = "#ffffff"; x.fillRect(X, Y - 3, w, 3);
      }
    } else if (Z === 4) {
      if (v === 0 || v === 3) cloud(x, X, Y, w, "#d6ebff", "#a9cfee", q);
      else if (v === 1) {   // a folder
        x.fillStyle = "#e6b23c"; rr(x, X, Y - 14, w, 14, 3); x.fill(); rr(x, X, Y - 2, Math.min(28, w * 0.4), 5, 2); x.fill();
        x.fillStyle = "#ffd166"; rr(x, X, Y - 12, w, 10, 3); x.fill();
      } else {              // an upload button floating in the cloud
        x.fillStyle = "#2f7fd0"; rr(x, X, Y - 14, w, 14, 7); x.fill();
        x.fillStyle = "#ffffff"; var ux = X + w / 2; x.beginPath(); x.moveTo(ux, Y - 2); x.lineTo(ux - 5, Y - 7); x.lineTo(ux + 5, Y - 7); x.fill(); x.fillRect(ux - 1.5, Y - 12, 3, 6);
      }
    } else {
      if (v === 0) {        // a solar panel
        x.fillStyle = "#1b2a6b"; x.fillRect(X, Y - h, w, h);
        x.strokeStyle = "#ffd166"; x.lineWidth = 1; x.strokeRect(X + 0.5, Y - h + 0.5, w - 1, h - 1);
        for (i = X + 10; i < X + w; i += 10) { x.beginPath(); x.moveTo(i, Y - h); x.lineTo(i, Y); x.stroke(); }
      } else if (v === 1) { // an asteroid
        x.fillStyle = "#6b6f7a"; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + w, Y);
        x.lineTo(X + w - 4, Y - 10); x.lineTo(X + w * 0.7, Y - 18); x.lineTo(X + w * 0.35, Y - 16); x.lineTo(X + 5, Y - 9); x.fill();
        x.fillStyle = "#555963"; x.beginPath(); x.arc(X + w * 0.4, Y - 9, 3, 0, 7); x.arc(X + w * 0.7, Y - 8, 2, 0, 7); x.fill();
        x.fillStyle = "#9aa0ab"; x.fillRect(X, Y - 2, w, 2);
      } else if (v === 2) { // a satellite
        var b = Math.min(26, w * 0.4);
        x.fillStyle = "#1b2a6b"; x.fillRect(X, Y - 9, (w - b) / 2 - 2, 8); x.fillRect(X + (w + b) / 2 + 2, Y - 9, (w - b) / 2 - 2, 8);
        x.fillStyle = "#d9d9d9"; rr(x, X + (w - b) / 2, Y - 14, b, 14, 2); x.fill();
        x.fillStyle = "#ffd166"; x.fillRect(X, Y - 2, w, 2);
      } else {              // a metal girder
        x.fillStyle = "#8d98a5"; x.fillRect(X, Y - 3, w, 3); x.fillRect(X, Y - 14, w, 3);
        x.strokeStyle = "#8d98a5"; x.lineWidth = 2; x.beginPath();
        for (i = X; i < X + w - 8; i += 10) { x.moveTo(i, Y - 3); x.lineTo(i + 5, Y - 12); x.lineTo(i + 10, Y - 3); }
        x.stroke();
      }
    }
  }
  // A signpost with an arrow: d = 1 right, -1 left, 2 up
  function signpost(x, sx, Y, d) {
    x.fillStyle = "#8a6a43"; x.fillRect(sx - 1, Y, 2, 20);
    x.fillStyle = "#f5efe2"; rr(x, sx - 11, Y + 16, 22, 13, 3); x.fill();
    x.fillStyle = "#2a1e00"; x.beginPath();
    if (d === 2) { x.moveTo(sx, Y + 27); x.lineTo(sx - 5, Y + 21); x.lineTo(sx + 5, Y + 21); x.fill(); x.fillRect(sx - 1.5, Y + 18, 3, 4); }
    else { x.moveTo(sx + d * 8, Y + 22.5); x.lineTo(sx + d * 2, Y + 27); x.lineTo(sx + d * 2, Y + 18); x.fill(); x.fillRect(d > 0 ? sx - 7 : sx - 2, Y + 21, 9, 3); }
  }
  function cloud(x, X, Y, w, col, shade, q) {
    x.fillStyle = col;
    var bumps = Math.max(2, Math.round(w / 22));
    for (var b = 0; b < bumps; b++) { x.beginPath(); x.arc(X + (b + 0.5) * w / bumps, Y - 7, 8 + ((b * 7 + q.id) % 3) * 2, 0, 7); x.fill(); }
    x.fillRect(X + 2, Y - 10, w - 4, 10);
    x.fillStyle = shade; x.fillRect(X + 4, Y - 3, w - 8, 3);
  }
  function tri(x, cx, cy, dx, dy) {
    x.beginPath();
    if (dx) { x.moveTo(cx + dx * 4, cy); x.lineTo(cx - dx * 2, cy - 4); x.lineTo(cx - dx * 2, cy + 4); }
    else { x.moveTo(cx, cy + 5); x.lineTo(cx - 4, cy - 1); x.lineTo(cx + 4, cy - 1); }
    x.fill();
  }
  // A player: their profile picture with two little feet that walk
  var HW = 32, HH = 31;
  function sprite(x, im, px, py, face, squash, walk, air) {
    x.save(); x.translate(px, py); x.scale(face < 0 ? -1 : 1, -1);
    if (squash) x.scale(1 + 0.18 * squash, 1 - 0.18 * squash);
    var a = air ? 2 : walk ? Math.round(Math.sin(walk * 16) * 2) : 0;
    x.fillStyle = "#24262b";
    x.fillRect(-8, -6 + Math.min(0, a), 6, 6 - Math.min(0, a)); x.fillRect(2, -6 - Math.max(0, a), 6, 6 + Math.max(0, a));
    x.fillRect(-9, -2 + Math.min(0, a), 7, 2); x.fillRect(2, -2 - Math.max(0, a), 7, 2);
    if (im && im.complete && im.naturalWidth) x.drawImage(im, -HW / 2, -SH, HW, HH);
    else { x.fillStyle = "#ccc"; x.fillRect(-HW / 2, -SH, HW, HH); }
    x.restore();
  }
  function paint(cv, dt) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var vw = Math.min(VW, Math.max(260, cw * 0.6)), k = cw / vw, vh = ch / k, x = cv.getContext("2d"), p = C.me, now = Date.now(), t = C.time;
    // The camera follows you, a little ahead in the way you're facing
    var tx = Math.max(0, Math.min(WW - vw, p.x - vw / 2 + p.face * vw * 0.08)), ty = Math.max(-20, p.y - vh * 0.35);
    C.cx += (tx - C.cx) * Math.min(1, dt * 4); C.cy += (ty - C.cy) * Math.min(1, dt * 5);
    var cx = C.cx, cy = C.cy;
    x.setTransform(1, 0, 0, 1, 0, 0);
    // Background: the area's colours, blending into the next one
    var Z = zoneAt(cy + vh / 2), g = x.createLinearGradient(0, cv.height, 0, 0);
    g.addColorStop(0, zoneAt(cy).bg); g.addColorStop(1, zoneAt(cy + vh).bg2);
    x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
    // Far-away decorations move slower (parallax)
    var pcx = cx * 0.5, pcy = cy * 0.5, cell = 110;
    x.setTransform(dpr * k, 0, 0, -dpr * k, -dpr * k * pcx, dpr * (ch + pcy * k));
    for (var gy = Math.floor(pcy / cell) - 1; gy * cell < pcy + vh; gy++) for (var gx = Math.floor(pcx / cell) - 1; gx * cell < pcx + vw; gx++) {
      var Rn = rng(gx + ":" + gy), dx = gx * cell + Rn() * cell, dy = gy * cell + Rn() * cell;
      if (Rn() < 0.45) continue;
      x.globalAlpha = 0.16; x.fillStyle = x.strokeStyle = Z.acc; x.lineWidth = 2;
      if (Z.deco === "chip") { x.strokeRect(dx, dy, 22, 16); x.fillRect(dx + 7, dy + 5, 8, 6); x.fillRect(dx - 30, dy + 8, 30, 1.5); }
      else if (Z.deco === "rack") { x.strokeRect(dx, dy, 30, 42); for (var j = 0; j < 4; j++) x.strokeRect(dx + 4, dy + 4 + j * 9, 22, 6); }
      else if (Z.deco === "cable") { x.beginPath(); x.moveTo(dx - 60, dy); x.bezierCurveTo(dx - 20, dy + 26, dx + 20, dy - 26, dx + 60, dy); x.stroke(); }
      else if (Z.deco === "cloud") { x.globalAlpha = 0.3; x.fillStyle = "#fff"; [[0, 0, 12], [14, 4, 15], [30, 0, 11]].forEach(function (c) { x.beginPath(); x.arc(dx + c[0], dy + c[1], c[2], 0, 7); x.fill(); }); }
      else { x.globalAlpha = 0.8; x.fillStyle = "#fff"; x.fillRect(dx, dy, 1.5, 1.5); x.fillRect(dx + 40, dy + 30, 1, 1); }
    }
    x.globalAlpha = 1;
    // The world
    x.setTransform(dpr * k, 0, 0, -dpr * k, -dpr * k * cx, dpr * (ch + cy * k));
    x.imageSmoothingEnabled = false;
    var vis = C.world.near(cy - 40, cy + vh + 40);
    C.hint = p.ground && p.on ? C.world.P[p.on.id + 1] : null;
    vis.forEach(function (q) { if (q.cx + q.w >= cx - 20 && q.cx <= cx + vw + 20) platform(x, q, t, now); });
    // Checkpoint flags
    C.world.F.forEach(function (f) {
      if (f.y < cy - 60 || f.y > cy + vh || f.x < cx - 40 || f.x > cx + vw + 40) return;
      x.fillStyle = "#e8e8e8"; x.fillRect(f.x, f.y, 2, 46);
      x.fillStyle = "#ffd166"; x.beginPath(); x.moveTo(f.x + 2, f.y + 48); x.lineTo(f.x + 46, f.y + 48); x.lineTo(f.x + 40, f.y + 39); x.lineTo(f.x + 46, f.y + 30); x.lineTo(f.x + 2, f.y + 30); x.fill();
      label(x, f.m + " m", f.x + 6, f.y + 39, 10, "#2a1e00", "left");
    });
    // Bits to collect
    C.world.B.forEach(function (b) {
      if (C.got[b.id] || b.y < cy - 20 || b.y > cy + vh + 20 || b.x < cx - 20 || b.x > cx + vw + 20) return;
      var by = b.y + (calm ? 0 : Math.sin(t * 3 + b.id) * 2.5);
      x.fillStyle = "#ffd166"; rr(x, b.x - 6, by - 6, 12, 12, 3); x.fill();
      label(x, b.id % 2 ? "1" : "0", b.x, by, 9, "#2a1e00", "center");
    });
    // Classmates, faded, gliding to where they are now
    Object.keys(C.others).forEach(function (id) {
      var o = C.others[id];
      o.dx += (o.x - o.dx) * Math.min(1, dt * 4); o.dy += (o.y - o.dy) * Math.min(1, dt * 4);
      if (o.dy < cy - 40 || o.dy > cy + vh || o.dx < cx - 30 || o.dx > cx + vw + 30) return;
      x.globalAlpha = 0.45; sprite(x, o.img, o.dx, o.dy, 1, 0, 0, false); x.globalAlpha = 1;
    });
    // Dust
    C.dust.forEach(function (d) { x.globalAlpha = Math.max(0, d.life * 2); x.fillStyle = d.c; x.fillRect(d.x - 1.5, d.y - 1.5, 3, 3); });
    x.globalAlpha = 1;
    // You, with a marker above
    if (p.vx && p.ground) C.walk = (C.walk || 0) + dt; else C.walk = 0;
    sprite(x, C.sprite, p.x, p.y, p.face, p.squash, C.walk, !p.ground);
    x.fillStyle = "#ffd166"; x.beginPath(); x.moveTo(p.x - 5, p.y + SH + 10); x.lineTo(p.x + 5, p.y + SH + 10); x.lineTo(p.x, p.y + SH + 4); x.fill();
    // Screen overlays: height marks, the map, the way to the next checkpoint, messages
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.font = "700 11px Lexend, sans-serif"; x.textBaseline = "middle";
    for (var hm = Math.ceil(cy / 100) * 100; hm < cy + vh; hm += 100) {
      var sy = ch - (hm - cy) * k;
      x.fillStyle = "rgba(255,255,255,.55)"; x.fillRect(0, sy, hm % 500 ? 6 : 12, 2);
      if (hm % 500 === 0 && hm) { x.fillText(m(hm) + " m", 15, sy); }
    }
    miniMap(x, cw, ch, vh, vw);
    var next = C.world.F.filter(function (f) { return f.y > p.best + 10; })[0];
    if (next) {
      var fx = (next.x - cx) * k, fy = ch - (next.y - cy) * k;
      if (fx < 0 || fx > cw || fy < 0 || fy > ch) {
        var ax = Math.max(26, Math.min(cw - 26, fx)), ay = Math.max(70, Math.min(ch - 26, fy)), ang = Math.atan2(fy - ay, fx - ax);
        if (fx >= 0 && fx <= cw) ang = -Math.PI / 2;
        x.save(); x.translate(ax, ay); x.rotate(ang); x.fillStyle = "rgba(255,209,102,.9)";
        x.beginPath(); x.moveTo(14, 0); x.lineTo(-8, -10); x.lineTo(-3, 0); x.lineTo(-8, 10); x.fill(); x.restore();
      }
    }
    if (C.msg && now < C.msgUntil) {
      x.font = "700 " + Math.max(14, Math.min(20, cw / 24)) + "px Lexend, sans-serif"; x.textAlign = "center";
      var tw = Math.min(cw - 20, x.measureText(C.msg).width + 28);
      x.fillStyle = "rgba(0,0,0,.72)"; rr(x, (cw - tw) / 2, 14, tw, 38, 12); x.fill();
      x.fillStyle = "#fff"; x.fillText(C.msg, cw / 2, 33, cw - 36); x.textAlign = "left";
    }
  }
  function label(x, text, px, py, size, color, align) {
    x.save(); x.translate(px, py); x.scale(1, -1);
    x.font = "800 " + size + "px Lexend, sans-serif"; x.fillStyle = color; x.textAlign = align; x.textBaseline = "middle"; x.fillText(text, 0, 1);
    x.restore();
  }
  // A small map of the world around you: ledges, you and your classmates
  function miniMap(x, cw, ch, vh, vw) {
    var mw = Math.min(150, cw * 0.32), mh = mw * 0.62, mx = cw - mw - 10, my = 10, span = 1400, y0 = C.me.y - span * 0.4;
    var sx = mw / WW, sy = mh / span;
    x.fillStyle = "rgba(0,0,0,.45)"; rr(x, mx, my, mw, mh, 8); x.fill();
    x.save(); rr(x, mx, my, mw, mh, 8); x.clip();
    x.fillStyle = "rgba(255,255,255,.55)";
    C.world.near(y0, y0 + span).forEach(function (q) { x.fillRect(mx + q.cx * sx, my + mh - (q.cy - y0) * sy, Math.max(1.5, q.w * sx), 1.5); });
    x.fillStyle = "#ffd166";
    C.world.F.forEach(function (f) { if (f.y > y0 && f.y < y0 + span) x.fillRect(mx + f.x * sx - 1, my + mh - (f.y - y0) * sy - 5, 2, 5); });
    x.fillStyle = "rgba(255,255,255,.8)";
    Object.keys(C.others).forEach(function (id) { var o = C.others[id]; x.beginPath(); x.arc(mx + o.dx * sx, my + mh - (o.dy - y0) * sy, 2, 0, 7); x.fill(); });
    x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(mx + C.me.x * sx, my + mh - (C.me.y - y0) * sy, 3.5, 0, 7); x.fill();
    x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 1; x.strokeRect(mx + C.cx * sx, my + mh - (C.cy + vh - y0) * sy, vw * sx, vh * sy);
    x.restore();
  }

  // Energy (a bar and a number), bits, height and best, above the game. Built once, then updated in place
  // so it can change while walking. The out of energy warning sits over the game.
  function hud() {
    if (!C) return;
    var el = C.H.root.querySelector("#c-hud"); if (!el) return;
    if (!el.querySelector(".c-energy")) el.innerHTML = '<span class="c-energy"><span class="c-en tabnum">' + ICO.bolt + '<b></b></span><span class="c-bar" aria-hidden="true"><i></i></span></span>' +
      '<span class="pill tabnum c-bits"><i aria-hidden="true">1</i><b></b></span><span class="pill tabnum c-h"></span><span class="pill tabnum c-b"></span>';
    var e = Math.ceil(energy()), full = Math.max(C.fullAt || 0, e);
    C.fullAt = full;
    el.querySelector(".c-en b").textContent = e + " energy";
    el.querySelector(".c-energy").className = "c-energy" + (e <= 0 ? " c-zero" : e < LOW ? " c-low" : "");
    el.querySelector(".c-bar i").style.width = (full ? 100 * e / full : 0) + "%";
    el.querySelector(".c-bits b").textContent = C.bits + (C.bits === 1 ? " bit" : " bits");
    el.querySelector(".c-h").textContent = "Height " + m(C.me.y) + " m";
    el.querySelector(".c-b").textContent = "Best " + m(C.me.best) + " m";
    var w = C.H.root.querySelector("#c-empty");
    if (w) w.hidden = e > 0;
  }

  // ---- keys and buttons ------------------------------------------------------------
  function typing(ev) { return ev.target && ev.target.closest && ev.target.closest("input,select,textarea"); }
  document.addEventListener("keydown", function (ev) {
    if (!C || typing(ev)) return;
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { keys.l = true; ev.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { keys.r = true; ev.preventDefault(); }
    else if (k === " " || k === "ArrowUp" || k === "w" || k === "W") { ev.preventDefault(); if (!ev.repeat) jump(); }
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
    if (!C || !H.root.querySelector("#c-cv")) {
      if (C) cancelAnimationFrame(C.raf);
      shownN = -1;
      // The teacher playing along gets their usual top bar, and a button back to the class board
      H.draw((H.hostTop ? H.hostTop(s) + '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="c-watch">Show the class board</button></div>' : "") +
        '<div class="spread"><div id="c-hud" class="g-row c-hud"></div><span class="pill tabnum" id="tleft"></span></div>' +
        '<div class="c-grid"><div class="c-play"><div class="c-empty" id="c-empty" role="alert" hidden><b>Out of energy!</b> Answer a question to keep moving.</div><canvas id="c-cv" class="c-cv" role="img" aria-label="The climbing world. Use the arrow keys or the buttons to move and jump."></canvas>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="c-l" aria-label="Walk left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="c-j" aria-label="Jump">' + ICO.jump + "Jump</button>" +
        '<button type="button" class="gbtn g-ghost" id="c-r" aria-label="Walk right">' + ICO.right + "</button></div>" +
        '<p class="gm g-small c-help">Arrow keys (or A and D) to walk. Space to jump, and Space again in the air to double jump. Moving uses energy: walking uses a little, each jump uses ' + JUMP_COST + '. Bits give ' + BIT_ENERGY + ' energy each.</p></div>' +
        '<div class="c-q" id="c-q"></div></div>');
      start(s, H);
      try { H.root.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
      var wb = H.root.querySelector("#c-watch");
      if (wb) wb.onclick = function () { view = "watch"; stop(); hostKey = ""; H.refresh(); };
      holdBtn(H.root.querySelector("#c-l"), function () { keys.l = true; }, function () { keys.l = false; });
      holdBtn(H.root.querySelector("#c-r"), function () { keys.r = true; }, function () { keys.r = false; });
      H.root.querySelector("#c-j").addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
    }
    C.H = H;
    C.base = Math.max(C.base, me.base || 0);
    // Where classmates are now
    var seen = {};
    (s.others || []).forEach(function (o) {
      seen[o.pid] = 1;
      var c = C.others[o.pid];
      if (!c) c = C.others[o.pid] = { dx: o.x, dy: o.y, img: spriteFor(o) };
      c.x = o.x; c.y = o.y;
    });
    Object.keys(C.others).forEach(function (id) { if (!seen[id]) delete C.others[id]; });
    hud();
    if (busy || s.n === shownN) return;
    shownN = s.n;
    var box = H.root.querySelector("#c-q");
    box.innerHTML = '<p class="g-lbl">Answer to earn energy</p><p class="g-big c-qtext">' + H.esc(s.q.q) + "</p>" +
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
  function studentDone(s, H) {
    stop();
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: false, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + m(t.best) + " m</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up!</h2>' +
      '<p class="gm">You climbed to ' + m(me.best) + " m, in " + zoneAt(me.best || 0).name + ".</p></div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + m(me.best) + ' m</div><div class="gm">best height</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      (s.settings.board && s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (top ? '<div class="gcard"><p class="g-lbl">Top climbers</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }
  function stop() { clearInterval(stClock); if (C) cancelAnimationFrame(C.raf); C = null; keys.l = keys.r = false; busy = false; shownN = -1; }

  // ---- the teacher's board: everyone on the tower ---------------------------------------
  var hostKey = "", clock = null;
  function towerHTML(s, H) {
    var list = s.top || [], hi = Math.max(600, Math.max.apply(null, list.map(function (t) { return Math.max(t.y, t.best); }).concat(0)) * 1.15);
    var bands = "";
    for (var z = 0; z * 1000 < hi; z++) {
      var Z = zoneAt(z * 1000 + 1), b0 = 100 * z * 1000 / hi, b1 = Math.min(100, 100 * (z + 1) * 1000 / hi);
      bands += '<div class="c-band" style="bottom:' + b0 + "%;height:" + (b1 - b0) + "%;background:linear-gradient(0deg," + Z.bg + "," + Z.bg2 + ');color:' + Z.acc + '"><span>' + (z ? z * 100 + " m · " : "") + Z.name + "</span></div>";
    }
    var faces = list.map(function (t, i) {
      var lane = 4 + 92 * Math.max(0, Math.min(1, (t.x || 0) / WW));
      return '<span class="c-who" style="bottom:' + (100 * t.y / hi) + "%;left:" + lane + '%" title="' + H.esc(t.nick) + " · " + m(t.y) + ' m">' + H.face(t) + "</span>";
    }).join("");
    return '<div class="c-tower" aria-label="Everyone on the tower">' + bands + faces + "</div>";
  }
  var view = "play";   // a teacher playing along: "play" shows their own game, "watch" the class board
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    if (s.joined && view === "play") { hostKey = ""; clearInterval(clock); return student(s, H); }
    if (C) stop();
    var key = [s.answered, s.players, (s.top || []).map(function (t) { return t.pid + t.y + "," + t.best; }).join()].join("|");
    if (key !== hostKey) {
      hostKey = key;
      var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0;
      var leaders = s.settings.board ? (s.top || []).slice(0, 5).map(function (t) {
        return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + m(t.best) + " m</span></li>"; }).join("") : "";
      H.draw(H.hostTop(s) + '<div class="hostq c-host"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<p class="g-big">Answer questions to earn energy. Climb to the cloud!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p>' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + s.settings.energy + '</div><div class="gm">energy per right answer</div></div></div>' +
        (leaders ? '<div class="gcard"><p class="g-lbl">Top climbers (best height)</p><ol class="g-top">' + leaders + "</ol></div>" : "") +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button>' +
        (s.joined ? '<button type="button" class="gbtn g-small" id="c-me">Back to my climb</button>' : "") + "</div></div>" +
        towerHTML(s, H) + "</div>");
      var mb = H.root.querySelector("#c-me");
      if (mb) mb.onclick = function () { view = "play"; hostKey = ""; H.refresh(); };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); end.textContent = "Click again to end"; } };
    }
    clearInterval(clock);
    clock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); }, 250);
  }
  function hostDone(s, H) {
    stop(); clearInterval(clock); hostKey = ""; view = "play";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + m(t.best) + " m · " + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var rows = (s.perQ || []).filter(function (q) { return q.answered; }).map(function (q) {
      var pc = Math.round(100 * q.right / q.answered);
      return '<div class="qrow' + (pc < 60 ? " low" : "") + '"><span>' + H.esc(q.q) + ' <span class="gm g-small">' + H.subLink(q.t) + "</span></span>" +
        '<span class="g-bar"><i style="width:' + pc + '%"></i></span><span class="g-pc tabnum">' + pc + "%</span></div>"; }).join("");
    var best = (s.top || [])[0];
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up!' + (best && show.length ? " The highest climber reached " + m(best.best) + " m." : "") + "</h2>" +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top climbers</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      (rows ? '<div class="gcard"><p class="g-lbl">How the class did on each question</p><div class="g-bars">' + rows + "</div>" +
        '<p class="gm g-small" style="margin-top:8px">Red means fewer than 60% got it right: worth going over.</p></div>' : "") +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_CLIMB = { student: student, host: host, art: art, World: World, peek: function () { return C; }, reset: function () { stop(); clearInterval(clock); hostKey = ""; view = "play"; } };
})();
