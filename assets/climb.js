/* Cloud Climb: answer questions to earn energy, then climb a wide world up to the cloud.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_CLIMB.student(s, H) or MBZ_CLIMB.host(s, H).
   Every pupil climbs the same world (made from the game code). Any movement uses energy: walking
   a little, each jump more, and a double jump twice as much. Bits give a little energy back. The browser runs the climbing and tells the server where you are;
   the server checks you never use more energy than you earned. */
(function () {
  // ---- the world ------------------------------------------------------------------
  // A wide world (2400 units across, 10 units = 1 metre) that scrolls sideways and up. The route
  // winds across it: runs of ledges, then a climb at the edge, then back the other way.
  var JUMP_COST = 5, DOUBLE_COST = 10, WALK_COST = 20, BIT_ENERGY = 3, LOW = 20;   // energy: the server (climb.mjs) uses the same numbers
  var CHECK = 1000;   // a checkpoint every 100 m, at the start of each new area
  var WW = 2400, VW = 420, G = 1300, JV = Math.sqrt(2 * G * 78), JV2 = JV * 0.86, SPRING = JV * 1.55, WALK = 165, PW = 18, SW = 24, SH = 36;
  // Areas of the world, every 100 m (1000 units). After the Cloud comes space, forever.
  var ZONES = [
    { name: "Motherboard", bg: "#0f3b2c", bg2: "#14503b", acc: "#3ee6a8", deco: "chip" },
    { name: "Server room", bg: "#121a33", bg2: "#1b2650", acc: "#7aa2ff", deco: "rack" },
    { name: "Network cables", bg: "#2a1640", bg2: "#3a1f58", acc: "#c79bff", deco: "cable" },
    { name: "Open sky", bg: "#3d8fd6", bg2: "#7cbcf0", acc: "#ffffff", deco: "cloud" },
    { name: "The Cloud", bg: "#7fbff5", bg2: "#c9e4ff", acc: "#2f7fd0", deco: "cloud" },
    { name: "Space", bg: "#070b1d", bg2: "#11183a", acc: "#ffd166", deco: "star" }
  ];
  function zi(y) { return Math.min(ZONES.length - 1, Math.max(0, Math.floor(y / 1000))); }
  function zoneAt(y) { return ZONES[zi(y)]; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- jump physics, used to build the world so every ledge is the right distance away ----
  // A jump rises 78 units (7.8 m), a double jump about 136 (13.6 m). reach(kind, dy) is how far sideways
  // you can travel and still land dy higher (or lower): "single" = one jump, "jump" = jump plus double jump,
  // "spring" = bounced by a spring (no double jump after a spring, so it can't fling you past ledges),
  // "fan" = floating at the top of a fan's air, where you can still double jump. -1 if you can't get that high at all.
  var RISE1 = 78, RISE2 = 78 + JV2 * JV2 / (2 * G), TAB = {};
  function table(kind) {
    if (TAB[kind]) return TAB[kind];
    var out = [], v0 = kind === "spring" ? SPRING : kind === "fan" ? JV2 : JV, dt = 1 / 240;
    for (var td = kind === "jump" ? 0 : -1; td <= 1.2; td += 0.01) {
      var y = 0, vy = v0, t = 0, dbl = td < 0, pi = -1;
      while (y > -700 && t < 4) {
        if (!dbl && t >= td) { vy = JV2; dbl = true; pi = -1; }
        y += vy * dt - G * dt * dt / 2; vy = Math.max(-900, vy - G * dt); t += dt;
        if (vy <= 0) {
          var i = Math.round((y + 700) / 4), a = pi < 0 ? i : Math.min(i, pi), b = pi < 0 ? i : Math.max(i, pi);
          for (var j = Math.max(0, a); j <= b; j++) out[j] = Math.max(out[j] || 0, WALK * t);
          pi = i;
        }
      }
      if (kind !== "jump") break;
    }
    return (TAB[kind] = out);
  }
  function reach(kind, dy) { if (dy < -690) return 1e4; var v = table(kind)[Math.round((dy + 700) / 4)]; return v == null ? -1 : v; }
  // Sideways gap between two spans, edge to edge (negative if they overlap)
  function gapOf(a, b) { return Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w); }
  // Can you get from route spot a onto ledge b? margin > 0 is generous (for "can't skip"), < 0 strict (for "easy to reach")
  function can(a, b, margin, kind) {
    var r = reach(kind || a.k, b.y - a.y);
    return r >= 0 && gapOf(a, b) < r + PW + margin;
  }

  // Platforms: {x, y, w, kind} kind = ground | solid | move (slides sideways between ax and bx) |
  // lift (goes up and down between y and y + ly) | crumble | spring | check (checkpoint floor across the world) |
  // belt (a conveyor belt that carries you along) | blink (switches on and off in turn) | fan (a cooling fan that floats you up fh)
  // The route (R) is ONE path, in order: every ledge is on it, so the game can always show the next one.
  // Rules (Zack, 2026-12-09: "consistency with spacing and jump heights", "platforms can be missed entirely"):
  //  - a step is always a single jump (4.8 to 6.2 m up), a high step always needs a double jump (9.6 to 11 m up)
  //  - you can never jump straight past a ledge to the one after it (checked with the physics above)
  //  - nothing sits within 4 m of a checkpoint floor
  function World(seed, nets) {
    var r = rng("climb3:" + seed), P = [], B = [], F = [], R = [], buckets = {}, n = 0;
    var Rn = function (a, b) { return a + r() * (b - a); };
    var last = { x: WW / 2 - 70, y: 0, w: 140 }, dir = r() < 0.5 ? -1 : 1, nextCheck = CHECK, floorY = -999, sinceTurn = 0, hiTop = 0;
    function bucket(p) {
      var lo = Math.floor((p.y - 20) / 200), hi = Math.floor((p.y + (p.ly || 0) + (p.fh || 0) + 20) / 200);
      for (var b = lo; b <= hi; b++) (buckets[b] = buckets[b] || []).push(p);
    }
    // Put a platform in the world and on the route. spot = where you stand to take the next jump.
    function add(p, noBit) {
      p.kind = p.kind || "solid";
      p.id = n++; p.w = Math.round(p.w); p.x = Math.round(Math.max(8, Math.min(WW - 8 - p.w, p.x)));
      p.y = Math.round(p.kind === "ground" ? 0 : Math.max(20, p.y));
      if (p.kind !== "check" && p.kind !== "ground" && p.y < floorY + 44) p.y = Math.round(floorY + 44);   // never through a checkpoint floor
      p.cx = p.x; p.cy = p.y; p.seed = r();
      if (p.kind === "move") { p.ax = p.x; p.bx = Math.round(Math.max(8, Math.min(WW - 8 - p.w, p.bx))); p.per = Rn(3.2, 4.6); }
      if (p.kind === "lift") p.per = Rn(3.5, 5);
      if (p.kind === "blink") p.per = 3.6;
      var spot = p.kind === "move" ? { x: Math.min(p.ax, p.bx), y: p.y, w: Math.abs(p.bx - p.ax) + p.w }
        : p.kind === "lift" ? { x: p.x, y: p.y + p.ly, w: p.w }
        : p.kind === "fan" ? { x: p.x - 6, y: p.y + p.fh, w: p.w + 12 }
        : { x: p.x, y: p.y, w: p.w };
      spot.k = p.kind === "spring" ? "spring" : p.kind === "fan" ? "fan" : "jump"; spot.p = p; spot.full = p.kind === "ground" || p.kind === "check";
      p.ri = R.length; R.push(spot); P.push(p); bucket(p);
      if (!spot.full) hiTop = Math.max(hiTop, p.y + (p.ly || 0) + (p.fh || 0));
      if (!noBit && !spot.full && r() < 0.3) bit(p);
      last = p.kind === "move" ? { x: p.bx, y: p.y, w: p.w } : p.kind === "lift" || p.kind === "fan" ? { x: spot.x, y: spot.y, w: spot.w } : p;
      return p;
    }
    // Is any ledge two or more back on the route close enough to jump straight to p (skipping the ones between)?
    function skips(p) {
      // (a safety floor in between doesn't count: you can walk anywhere on it)
      for (var j = R.length - 2; j >= Math.max(0, R.length - 7) && !R[j + 1].full; j--) if (!R[j].full && can(R[j], p, 8)) return true;
      return false;
    }
    // Moves p further along (or a little higher) until it can't be skipped to, keeping it easy to reach from the last ledge
    function fair(p, kind) {
      var prev = R[R.length - 1], k = prev.k === "jump" ? kind : prev.k;
      for (var tries = 0; tries < 60 && skips(p); tries++) {
        var q = { x: p.x + p.d * 6, y: p.y, w: p.w };
        if (q.x >= 8 && q.x + q.w <= WW - 8 && can(prev, q, -20, k)) { p.x = q.x; continue; }
        q = { x: p.x, y: p.y + 4, w: p.w };
        if (q.y - prev.y <= (k === "single" ? 64 : 114) && can(prev, q, -20, k)) { p.y = q.y; continue; }
        q = { x: p.x, y: p.y, w: p.w - 6 };
        if (q.w >= 40) { if (p.d < 0) q.x += 6; p.w = q.w; p.x = q.x; continue; }
        break;
      }
      return p;
    }
    function bit(p, at) { B.push({ id: B.length, x: Math.round(at != null ? at : p.x + p.w * Rn(0.25, 0.75)), y: p.y + 18 }); }
    // The next ledge beside the last one: gap from its edge, rising by dy, in direction d
    function beside(w, dy, gap, d, kind) { return { x: d > 0 ? last.x + last.w + gap : last.x - gap - w, y: last.y + dy, w: w, kind: kind, d: d }; }
    function room() { return dir > 0 ? WW - (last.x + last.w) : last.x; }
    // How hard the climb is here: 0 at the bottom, 1 at the top of The Cloud (500 m). Ledges get narrower
    // going up; rises and gaps stay in the same bands everywhere so jumps feel the same.
    var lv = function () { return Math.min(1, last.y / 5000); };
    var E = function (a, b) { return (a + (b - a) * lv()) * Rn(0.92, 1.08); };
    // One beat: a ledge you reach with ONE jump (hop = about level, step = up 4.8 to 6.2 m) or a DOUBLE jump (up 9.6 to 11 m)
    function beat(type, w, kind, far) {
      var dy = type === "hop" ? Rn(-6, 14) : type === "step" ? Rn(48, 62) : Rn(96, 110);
      var single = type !== "double", k = single ? "single" : "jump";
      var gap = far ? (type === "hop" ? Rn(100, 108) : Rn(76, 84)) : type === "hop" ? Rn(56, 84) : type === "step" ? Rn(40, 62) : Rn(14, 40);
      var pk = R[R.length - 1].k === "jump" ? k : R[R.length - 1].k, p = beside(w, dy, gap, dir, kind);
      if (!can(R[R.length - 1], p, -20, pk)) p = beside(w, dy, type === "hop" ? 40 : 20, dir, kind);
      return add(fair(p, k));
    }
    // ---- the sections ----
    var S = {
      run: function () { for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 260; i++) beat("hop", E(190, 100)); },
      stairs: function () { for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 220; i++) beat("step", E(130, 76)); },
      pillars: function () { for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 220; i++) beat(r() < 0.5 ? "hop" : "step", E(56, 40), null, true); },   // narrow, so they're spaced wide
      crumble: function () { for (var i = 0, k = 2 + (lv() * 2 | 0); i < k && room() > 240; i++) { var cw = E(80, 52); beat(i % 2 ? "step" : "hop", cw, "crumble", cw < 72); } if (room() > 240) beat("hop", Rn(110, 150)); },
      double: function () { for (var i = 0, k = 2 + (r() * 2 | 0); i < k && room() > 220; i++) beat("double", E(130, 84)); },
      // Conveyor belts carry you along (Network cables: data streams)
      belt: function () {
        for (var i = 0, k = 2 + (r() * 2 | 0); i < k && room() > 320; i++) { var b = beat("hop", E(200, 150), "belt"); b.belt = dir * Rn(55, 75); }
        if (room() > 240) beat("hop", Rn(100, 140));
      },
      // Blocks that switch on and off in turn: wait for the next one to appear
      blink: function () {
        for (var i = 0, k = 3 + (r() * 2 | 0); i < k && room() > 240; i++) { var b = beat("hop", E(80, 60), "blink"); b.ph = i % 2; }
        if (room() > 240) beat("hop", Rn(110, 150));
      },
      // Moving platforms only where you need one: the gap is too wide even for a double jump
      mover: function () {
        if (room() < 520 || R[R.length - 1].full) return S.run();   // not straight after a safety floor: you could walk across that
        var p = fair(beside(72, Rn(-6, 14), Rn(14, 22), dir, "move"), "single"), span = Rn(220, 270);
        p.bx = p.x + dir * span; add(p, true);
        add(beside(Rn(120, 170), Rn(0, 20), Rn(14, 22), dir));
      },
      lift: function () {
        if (room() < 260) return S.stairs();
        var p = fair(beside(70, Rn(0, 12), Rn(16, 30), dir, "lift"), "single"); p.ly = Math.round(Rn(175, 200)); add(p, true);
        add(beside(Rn(110, 150), 8, Rn(14, 24), dir));
      },
      // A cooling fan blows you up; walk off the top onto the ledge beside it
      fan: function () {
        if (room() < 260) return S.stairs();
        var p = fair(beside(56, Rn(0, 10), Rn(30, 50), dir, "fan"), "single"); p.fh = Math.round(Rn(170, 190)); add(p, true);
        add(beside(Rn(110, 150), -14, Rn(2, 10), dir));
      },
      spring: function () {
        if (room() < 260) return S.stairs();
        var s = add(fair(beside(50, Rn(0, 12), Rn(30, 50), dir, "spring"), "single"), true);
        var w = Rn(120, 160);
        add({ x: s.x + s.w / 2 - w / 2 + dir * Rn(30, 60), y: s.y + Rn(146, 160), w: w });
        bit(last); bit(last);
      }
    };
    // At the edge of the world: a spring bounces you up, then the route heads back the other way
    function turn() {
      var s = add(fair(beside(50, Rn(36, 50), Rn(24, 36), dir, "spring"), "single"), true), w = Rn(140, 180);
      dir = -dir;
      var l = add({ x: s.x + s.w / 2 - w / 2 + dir * Rn(50, 70), y: s.y + Rn(146, 160), w: w });
      l.sign = dir; s.sign = 2; s.turn = 1;
      sinceTurn = 0;
    }
    function checkpoint() {
      var cx = last.x + last.w / 2;
      if (nets) { add({ x: 0, y: Math.max(last.y + Rn(50, 58), hiTop + 48), w: WW, kind: "check" }); floorY = last.y; last = { x: cx - 70, y: last.y, w: 140 }; }
      else { add(fair(beside(160, Rn(48, 56), Rn(36, 56), dir), "single")); cx = last.x + 80; }
      F.push({ x: Math.round(cx), y: last.y, m: Math.round(nextCheck / 10) });
      nextCheck += CHECK;
    }
    // What each area is made of. New things arrive one area at a time:
    // Motherboard: walking, steps and springs. Server room: + cooling fans, crumbling ledges, double jumps, lifts.
    // Network cables: + conveyor belts, narrow pillars, moving platforms. Open sky and up: + blinking blocks.
    var POOLS = [
      ["run", "stairs", "stairs", "run", "spring", "stairs"],
      ["run", "stairs", "stairs", "fan", "crumble", "double", "lift", "fan"],
      ["run", "stairs", "crumble", "double", "belt", "pillars", "mover", "lift", "belt", "fan"],
      ["stairs", "crumble", "blink", "double", "pillars", "mover", "spring", "blink", "belt", "fan"],
      ["stairs", "crumble", "blink", "double", "pillars", "mover", "lift", "belt", "fan", "blink"]
    ];
    var lastSec = "";
    function more() {
      if (last.y >= nextCheck) return checkpoint();
      if (room() < 380) return turn();
      var pool = POOLS[Math.min(POOLS.length - 1, zi(last.y))], name = pool[(r() * pool.length) | 0];
      if (name === lastSec && r() < 0.7) name = pool[(r() * pool.length) | 0];   // not the same thing twice in a row, mostly
      lastSec = name;
      var n0 = P.length, y0 = last.y;
      S[name]();
      if (P[n0] && P[n0].kind !== "check" && !P[n0].sign) P[n0].sign = dir;   // a signpost shows which way the route goes
      if (P.length === n0) S.stairs();
      if (last.y <= y0 + 10) S.stairs();   // always keep climbing
      sinceTurn++;
    }
    add({ x: 0, y: 0, w: WW, kind: "ground" }, true);
    last = { x: WW / 2 - 70, y: 0, w: 140 };
    return {
      P: P, B: B, F: F, R: R,
      upTo: function (y) { var guard = 0; while (last.y < y && guard++ < 800) more(); },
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
  // Blinking blocks: on for 65% of each 3.6 s turn; the two sets take turns, so there's always a moment both are on
  function blinkAt(p, t) { return ((t / p.per + p.ph * 0.5) % 1 + 1) % 1; }
  function solid(p, now, t) {
    if (p.kind === "crumble") return !(p.goneUntil > now);
    if (p.kind === "blink") return blinkAt(p, t || 0) < 0.65;
    return p.kind !== "fan";   // a fan's air blows you up: you can't stand on the fan itself
  }

  // ---- pictures of the players ------------------------------------------------------
  var imgs = {};
  var GUEST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#c9d3d1"/><path fill="#7d8b88" d="M5 3h6v1h1v5h-1v1h-1v1H6v-1H5V9H4V4h1z"/></svg>';
  function plain(c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" rx="3" fill="' + c + '"/><path fill="#111" d="M5 6h2v2H5zM9 6h2v2H9zM6 11h4v1H6z"/></svg>'; }
  function spriteFor(p) {
    var key = p.look === "guest" ? "guest" : p.look ? JSON.stringify(p.look) : "c" + (p.nick || "");
    if (imgs[key]) return imgs[key];
    // Their profile picture (the head from the character creator, drawn by the shared avatar.js), so changes there show here too
    var A = window.MBZA, svg = p.look && p.look !== "guest" && A ? A.svg(A.CROP.head, p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" ')
      : p.look === "guest" ? GUEST : plain(["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c"][hash(p.nick || "") % 6]);
    var im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    var lg = p.look && p.look !== "guest" && A && A.legs ? A.legs(p.look) : null;   // flat characters: legs in their trouser and shoe colours
    if (lg) { im.leg = lg.leg; im.shoe = lg.shoe; im.arm = lg.arm; im.hand = lg.hand; }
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
  // Movement effects follow the site's own Reduce motion setting (and the teacher's calm option), not the computer's:
  // school computers often have animations switched off for everyone (Zack, 2026-12-09: "animations don't work in school").
  var calm = false;
  function motion() { calm = document.documentElement.getAttribute("data-motion") === "reduce" || !!document.querySelector(".game.calm"); }
  function start(s, H) {
    var me = s.me || {}, code = s.seed || s.code, got = {};
    try { got = JSON.parse(localStorage.getItem("mbz-climb-" + code) || "{}"); } catch (e) {}
    C = { H: H, code: code, world: World(code, s.settings.nets), base: me.base || 0, bits: me.bits || 0, got: got, others: {},
          me: { x: me.x != null ? me.x : WW / 2, y: me.y || 0, vx: 0, vy: 0, ground: true, on: null, spent: me.used || 0, best: me.best || 0,
                fallFrom: null, dbl: false, coyote: 0, face: 1, squash: 0, kx: 0 },
          bounce: me.bounce || 0, moved: me.moved ? me.moved.n : 0, wind: null, windN: s.wind ? s.wind.n : 0, offset: s.offset || 0,
          cx: 0, cy: Math.max(0, (me.y || 0) - 150), sent: "", sending: false, sentAt: 0, msg: "", msgUntil: 0, raf: 0, t0: 0, last: 0, time: 0,
          buffer: 0, dust: [], seenCheck: {}, sprite: spriteFor(me) };
    C.cx = Math.max(0, Math.min(WW - VW, C.me.x - VW / 2));
    C.world.upTo(C.me.y + 1500);
    motion();
    // Where you are on the route: the route ledge you're standing on (or the nearest one below you)
    var R = C.world.R, bestI = 0, bestD = 1e9;
    for (var i = 0; i < R.length && R[i].y <= C.me.y + 4; i++) {
      var e = R[i], d = (C.me.y - e.y) * 3 + Math.max(0, gapOf(e, { x: C.me.x, w: 0 }));
      if (d < bestD) { bestD = d; bestI = i; }
    }
    C.ri = bestI;
    C.raf = requestAnimationFrame(frame);
  }
  // Energy: every right answer and every bit gives some. Any movement uses it: walking 1 for every
  // WALK_COST units, a jump JUMP_COST and a double jump DOUBLE_COST. The server checks the total used.
  function earned() { return C.base + C.bits * BIT_ENERGY; }
  function energy() { return C ? Math.max(0, earned() - C.me.spent) : 0; }
  function used() { return Math.min(earned(), Math.ceil(C.me.spent - 1e-6)); }
  function spend(n) {
    var before = energy();
    C.me.spent = Math.min(earned(), C.me.spent + n);
    var now = energy();
    if (now <= 0 && before > 0) empty();
    else if (now < LOW && before >= LOW) { say("Energy low. Answer a question soon!", 1800); nudge(); }   // warn before it runs out (Zack, 2026-12-09)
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
    if (second) { p.dbl = true; if (!calm) p.spin = 1; }
    if (p.fallFrom == null || !second) p.fallFrom = null;
    p.ground = false; p.on = null; p.coyote = 0; C.buffer = 0;
    spend(Math.min(second ? DOUBLE_COST : JUMP_COST, energy()));   // a double jump costs double (Zack, 2026-12-09)
    puff(p.x, p.y, second ? 8 : 5, second ? "#ffffff" : "#d0d8e0");
    if (spring) say("Boing!", 900);
    hud();
  }
  function nudge() { var q = C && C.H.root.querySelector(".c-q"); if (q) { q.classList.remove("c-nudge"); void q.offsetWidth; q.classList.add("c-nudge"); } }
  // A crumbling ledge breaks into falling bits
  function rubble(q) {
    if (calm) return;
    for (var i = 0; i < 12; i++) C.dust.push({ x: q.cx + Math.random() * q.w, y: q.cy - Math.random() * 10, vx: (Math.random() - 0.5) * 80, vy: Math.random() * 40, life: 0.9, c: i % 3 ? "#e0703f" : "#8a3e1c", big: 1 });
  }
  // Energy bolts zip from an answer into the energy bar, and bits fly from the game into it
  function zapTo(from, n) { var F = window.MBZFX, bar = C && C.H.root.querySelector(".c-bar"); if (F && from && bar) F.fly(from, bar, '<span class="mf-bolt">' + ICO.bolt + "</span>", { n: n || 3, ms: 620, stagger: 90 }); }
  function screenAt(wx, wy) {
    var cv = C && C.H.root.querySelector("#c-cv"); if (!cv || !C.cam) return null;
    var r = cv.getBoundingClientRect(); return { x: r.left + (wx - C.cam.cx) * C.cam.k, y: r.top + C.cam.ch - (wy - C.cam.cy) * C.cam.k };
  }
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
    // Pushes that cost no energy: the teacher's wind, and a bounce from the teacher (slides you along, slowing down)
    var carry = 0, wd = windDir();
    p.kx *= Math.pow(0.2, dt); if (Math.abs(p.kx) < 5) p.kx = 0;
    carry += (p.kx + wd * WIND) * dt;
    if (p.ground && p.on) {
      var q = p.on;
      if (q.kind === "move") { carry += q.cx - (q.lastX == null ? q.cx : q.lastX); }
      if (q.kind === "belt") carry += q.belt * dt;
      if (q.kind === "lift") { p.y = q.cy; p.best = Math.max(p.best, Math.round(p.y)); }
      if (q.kind === "crumble") { if (!q.touch) q.touch = now; if (now - q.touch > 750) { q.goneUntil = now + 3000; q.touch = 0; rubble(q); } }
    }
    near.forEach(function (q) { q.lastX = q.cx; });
    var x0 = p.x;
    p.x = Math.max(PW / 2, Math.min(WW - PW / 2, p.x + p.vx * dt));
    if (want && p.x !== x0) spend(Math.abs(p.x - x0) / WALK_COST);   // only your own walking uses energy, not being carried
    p.x = Math.max(PW / 2, Math.min(WW - PW / 2, p.x + carry));
    // Still standing on something?
    if (p.ground && p.on && (!solid(p.on, now, t) || p.x + PW / 2 <= p.on.cx || p.x - PW / 2 >= p.on.cx + p.on.w)) { p.ground = false; p.on = null; p.vy = 0; p.coyote = 0.1; }
    if (!p.ground) {
      p.coyote = Math.max(0, p.coyote - dt);
      if (p.fallFrom == null) p.fallFrom = p.y;
      // Inside a fan's air: blown upwards, strongest at the bottom, so you float near the top
      var fan = null;
      near.forEach(function (q) { if (q.kind === "fan" && p.x > q.x - 6 && p.x < q.x + q.w + 6 && p.y >= q.y - 4 && p.y < q.y + q.fh) fan = q; });
      if (fan) {
        var h = (p.y - fan.y) / fan.fh;
        p.vy += (G + 1100 * (1 - h)) * dt; p.vy *= 1 - 2.2 * dt; p.vy = Math.min(260, p.vy);
        p.dbl = false; p.fallFrom = null; p.best = Math.max(p.best, Math.round(Math.min(p.y, fan.y + fan.fh)));
        if (!C.fanMsg || C.time - C.fanMsg > 8) { C.fanMsg = C.time; say("Whoosh! Float up, then walk onto the ledge", 1600); }
      }
      var ny = p.y + p.vy * dt - G * dt * dt / 2;
      p.vy = Math.max(-900, p.vy - G * dt);
      if (p.vy <= 0) {
        var land = null;
        near.forEach(function (q) {
          if (!solid(q, now, t)) return;
          if (p.y >= q.cy - 3 && ny <= q.cy && p.x + PW / 2 > q.cx && p.x - PW / 2 < q.cx + q.w && (!land || q.cy > land.cy)) land = q;
        });
        if (land) { ny = land.cy; landOn(land); }
      }
      p.y = Math.max(0, ny);
    }
    if (C.buffer > 0) { C.buffer -= dt; if (p.ground && C.buffer > 0) doJump(false); }
    p.squash = Math.max(0, p.squash - dt * 3.5);   // the knee bend after a landing
    p.spin = Math.max(0, (p.spin || 0) - dt * 2.6);
    // Bits: walk or jump into them
    C.world.B.forEach(function (b) {
      if (C.got[b.id] || Math.abs(b.y - p.y) > 60) return;
      if (Math.abs(b.x - p.x) < 15 && b.y > p.y - 4 && b.y < p.y + SH) {
        C.got[b.id] = 1; C.bits++;
        try { localStorage.setItem("mbz-climb-" + C.code, JSON.stringify(C.got)); } catch (e) {}
        puff(b.x, b.y, 6, "#ffd166");
        var bp = screenAt(b.x, b.y), Fx = window.MBZFX, bar = C.H.root.querySelector(".c-bar");
        if (Fx && bp && bar) Fx.fly(bp, bar, '<span class="mf-bits">' + (b.id % 2 ? "1" : "0") + "</span>", { ms: 560, lift: 50 });
        say("+" + BIT_ENERGY + " energy", 900);
        hud();
      }
    });
    C.dust = C.dust.filter(function (d) { d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 300 * dt; return d.life > 0; });
  }
  // The teacher's wind: -1 blowing left, 1 right, 0 none
  var WIND = 70;
  function windDir() { var w = C.wind; return w && Date.now() + C.offset < w.until ? w.dir : 0; }
  // The teacher clicked you on their board: a big bounce to one side
  function bounced() {
    var p = C.me, d = Math.random() < 0.5 ? -1 : 1;
    p.kx = d * (260 + Math.random() * 160); p.vy = JV * (1 + Math.random() * 0.3); p.ground = false; p.on = null; p.dbl = false; p.coyote = 0;
    p.fallFrom = null;
    say("Boing! Your teacher bounced you!", 2000); puff(p.x, p.y, 12, "#ffd166");
  }
  // The teacher picked you up and dropped you somewhere else: you fall onto the ledge below
  function movedTo(x, y) {
    var p = C.me;
    p.x = Math.max(PW / 2, Math.min(WW - PW / 2, x)); p.y = y + 20; p.vx = p.vy = p.kx = 0; p.ground = false; p.on = null; p.dbl = false; p.coyote = 0;
    p.fallFrom = -1e9; p.best = Math.max(p.best, Math.round(y));
    C.world.upTo(p.y + 1500);
    C.cx = Math.max(0, Math.min(WW - VW, p.x - VW / 2)); C.cy = Math.max(0, p.y - 150);
    say("Whoosh! Your teacher moved you!", 2200); puff(p.x, p.y, 12, "#8fd3ff");
    C.sentAt = 0;
  }
  function landOn(q) {
    var p = C.me;
    p.vy = 0; p.ground = true; p.on = q; p.dbl = false; p.coyote = 0;
    var fell = (p.fallFrom == null || p.fallFrom < -1e8 ? q.cy : p.fallFrom) - q.cy;
    if (fell >= 150) say("Whoops! You fell " + m(fell) + " m. Don't look down!", 2200);
    if (fell > 12) p.squash = Math.min(1, fell / 60);
    if (fell > 30) { p.squash = 1; puff(p.x, q.cy, 6, "#d0d8e0"); }
    var before = p.best;
    p.best = Math.max(p.best, Math.round(q.cy));
    if (q.ri != null) C.ri = q.ri;   // where you are on the route, so the next ledge can glow
    var FX = window.MBZFX, cvs = C.H.root.querySelector("#c-cv");
    if (Math.floor(p.best / 1000) > Math.floor(before / 1000)) {
      if (FX && !FX.still() && cvs) FX.banner(zoneAt(p.best).name, cvs, "You reached"); else say("You reached " + zoneAt(p.best).name + "!", 2600);
      C.flagY = q.cy; C.flagT = C.time;
    }
    else if (q.kind === "check" && !C.seenCheck[q.id] && q.y > before) {
      C.seenCheck[q.id] = 1; say("Checkpoint: " + m(q.y) + " m", 1600);
      C.flagY = q.cy; C.flagT = C.time;
      if (FX && cvs) FX.stamp("Saved!", FX.at(cvs, -0.1), "mf-green mf-small", 1200);
    }
    p.fallFrom = null;
    // Springs bounce you up straight away, without using a jump
    if (q.kind === "spring") { p.vy = SPRING; p.ground = false; p.on = null; p.dbl = true; q.boing = Date.now(); say("Boing!", 900); puff(p.x, q.cy, 8, "#ff6b6b"); }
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
    if (q.kind === "blink" && blinkAt(q, t) >= 0.65) {   // switched off: a faint outline that fills up until it comes back
      var back = (blinkAt(q, t) - 0.65) / 0.35;
      x.globalAlpha = 0.45; x.strokeStyle = "#8fe3ff"; x.lineWidth = 1.5; x.setLineDash([4, 4]); x.strokeRect(X, Y - h, w, h); x.setLineDash([]);
      x.fillStyle = "#8fe3ff"; x.fillRect(X + 2, Y - h + 2, (w - 4) * back, 3); x.globalAlpha = 1;
      if (C.hint === q) hintBox(x, X, Y, w, t);
      return;
    }
    if (q.kind === "fan") {   // a cooling fan in a vent, with air blowing up
      x.fillStyle = "#596570"; rr(x, X, Y - 10, w, 10, 3); x.fill();
      x.fillStyle = "#1f262f"; x.fillRect(X + 4, Y - 3, w - 8, 3);
      var spinA = calm ? 0 : t * 12;
      x.fillStyle = "#cfe8ff";
      for (var bl = 0; bl < 3; bl++) { var ang = spinA + bl * 2.1, fx0 = X + w / 2; x.fillRect(fx0 + Math.cos(ang) * 9 - 6, Y - 7, 12 * Math.abs(Math.sin(ang)) + 2, 3); }
      x.strokeStyle = "rgba(207,232,255,.45)"; x.lineWidth = 2;
      for (var wl = 0; wl < 3; wl++) {
        var wx = X + 10 + wl * (w - 20) / 2, off = calm ? 0 : (t * 90 + wl * 40) % 60;
        x.setLineDash([10, 14]); x.lineDashOffset = -off; x.beginPath(); x.moveTo(wx, Y + 4); x.lineTo(wx, Y + q.fh - 20); x.stroke();
      }
      x.setLineDash([]); x.lineDashOffset = 0;
      if (C.hint === q) hintBox(x, X, Y, w, t);
      return;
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
    if (q.sign && q.kind !== "fan") signpost(x, X + Math.min(w - 8, Math.max(8, w * 0.8)), Y, q.sign);
    drawStyle(x, Z, X, Y, w, h, t, q);
    // The next ledge on the route glows gently, so it's clear where to go
    if (C.hint === q) hintBox(x, X, Y, w, t);
    if (q.kind === "blink") {   // a bar along the top runs down before it switches off
      var left = 1 - blinkAt(q, t) / 0.65;
      x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(X + 3, Y - h + 3, w - 6, 3);
      x.fillStyle = "#ffffff"; x.fillRect(X + 3, Y - h + 3, (w - 6) * left, 3);
    }
    if (q.kind === "belt") {   // rollers and moving stripes show which way it carries you
      var dirB = q.belt > 0 ? 1 : -1, sh = calm ? 0 : ((t * q.belt) % 16 + 16) % 16;
      x.fillStyle = "rgba(255,255,255,.75)";
      for (var bx = X + 6 + sh; bx < X + w - 8; bx += 16) tri(x, bx, Y - 6, dirB, 0);
    }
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
  // Every ledge in an area looks the same, so it's clear what you can stand on. Special ledges look the
  // same in every area: crumbling ones are cracked orange blocks, moving ones are dark pads with a yellow
  // stripe and arrows, springs are red. Y is the top (where you stand); everything else hangs below it (y goes up).
  function drawStyle(x, Z, X, Y, w, h, t, q) {
    var i, c;
    if (q.kind === "crumble") {
      x.fillStyle = "#8a5220"; rr(x, X, Y - h, w, h, 3); x.fill();
      x.fillStyle = "#e09a4c"; rr(x, X, Y - h, w, h - 3, 3); x.fill();
      x.fillStyle = "#ffd9a8"; x.fillRect(X + 2, Y - 2, w - 4, 2);
      return;
    }
    if (q.kind === "blink") {
      x.fillStyle = "#1d6f8f"; rr(x, X, Y - h, w, h, 3); x.fill();
      x.fillStyle = "#8fe3ff"; x.fillRect(X + 2, Y - 2, w - 4, 2);
      return;
    }
    if (q.kind === "belt") {
      x.fillStyle = "#30343b"; rr(x, X, Y - h, w, h, 6); x.fill();
      x.fillStyle = "#596570"; for (var ro = X + 6; ro < X + w - 4; ro += 14) { x.beginPath(); x.arc(ro, Y - h / 2, 3, 0, 7); x.fill(); }
      x.fillStyle = "#3ee6a8"; x.fillRect(X + 2, Y - 2, w - 4, 2);
      return;
    }
    if (q.kind === "move" || q.kind === "lift") {
      x.fillStyle = "#1f262f"; rr(x, X, Y - h, w, h, 4); x.fill();
      x.fillStyle = "#ffd166"; x.fillRect(X + 2, Y - 3, w - 4, 3);
      return;
    }
    if (q.kind === "spring") {
      x.fillStyle = "#596570"; rr(x, X, Y - 8, w, 8, 3); x.fill();
      x.fillStyle = "#aab4bf"; x.fillRect(X + 2, Y - 2, w - 4, 2);
      return;
    }
    if (Z === 0) {          // a chip with pins
      x.fillStyle = "#c7d0cc"; for (i = X + 5; i < X + w - 4; i += 8) x.fillRect(i, Y - h - 4, 3, 4);
      x.fillStyle = "#2c3e37"; rr(x, X, Y - h, w, h, 2); x.fill();
      x.fillStyle = "#3ee6a8"; x.fillRect(X, Y - 3, w, 3);
      x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.arc(X + 6, Y - h + 4, 1.6, 0, 7); x.fill();
    } else if (Z === 1) {   // the top of a server rack, with blinking lights
      x.fillStyle = "#39456a"; rr(x, X, Y - h - 2, w, h + 2, 2); x.fill();
      x.fillStyle = "#7aa2ff"; x.fillRect(X, Y - 2, w, 2);
      for (i = X + 6, c = 0; i < X + w - 4; i += 10, c++) { x.fillStyle = ((t * 2 + c + q.seed * 9) | 0) % 3 ? "#3ee6a8" : "#ffd166"; x.fillRect(i, Y - 9, 3, 3); }
    } else if (Z === 2) {   // a network switch full of ports
      x.fillStyle = "#15121f"; rr(x, X, Y - h, w, h, 2); x.fill();
      for (i = X + 4, c = 0; i < X + w - 7; i += 9, c++) { x.fillStyle = "#3d3550"; x.fillRect(i, Y - 10, 7, 6); x.fillStyle = ((t * 4 + c * 1.7) | 0) % 3 ? "#3ee6a8" : "#ffd166"; x.fillRect(i + 1, Y - 3, 2, 1.5); }
      x.fillStyle = "#c79bff"; x.fillRect(X, Y - 2, w, 2);
    } else if (Z === 3) cloud(x, X, Y, w, "#ffffff", "#cfe4f6", "#2b6cb0", q);
    else if (Z === 4) cloud(x, X, Y, w, "#ffffff", "#cfe4f6", "#1f4f8a", q);
    else {                  // a solar panel
      x.fillStyle = "#1b2a6b"; x.fillRect(X, Y - h, w, h);
      x.strokeStyle = "#ffd166"; x.lineWidth = 1; x.strokeRect(X + 0.5, Y - h + 0.5, w - 1, h - 1);
      for (i = X + 10; i < X + w; i += 10) { x.beginPath(); x.moveTo(i, Y - h); x.lineTo(i, Y); x.stroke(); }
      x.fillStyle = "#ffd166"; x.fillRect(X, Y - 2, w, 2);
    }
  }
  // The next ledge on the route glows gently, so it's clear where to go
  function hintBox(x, X, Y, w, t) {
    x.strokeStyle = "rgba(255,209,102," + (calm ? 0.8 : 0.55 + 0.3 * Math.sin(t * 4)) + ")"; x.lineWidth = 2.5; x.setLineDash([6, 4]);
    rr(x, X - 4, Y - 17, w + 8, 22, 7); x.stroke(); x.setLineDash([]);
  }
  // A signpost with an arrow: d = 1 right, -1 left, 2 up
  function signpost(x, sx, Y, d) {
    x.fillStyle = "#8a6a43"; x.fillRect(sx - 1.5, Y, 3, 26);
    x.fillStyle = "#ffd166"; rr(x, sx - 16, Y + 22, 32, 19, 4); x.fill();
    x.strokeStyle = "#2a1e00"; x.lineWidth = 1.5; rr(x, sx - 16, Y + 22, 32, 19, 4); x.stroke();
    x.fillStyle = "#2a1e00"; x.beginPath();
    if (d === 2) { x.moveTo(sx, Y + 38); x.lineTo(sx - 8, Y + 30); x.lineTo(sx + 8, Y + 30); x.fill(); x.fillRect(sx - 2.5, Y + 25, 5, 6); }
    else { x.moveTo(sx + d * 12, Y + 31.5); x.lineTo(sx + d * 3, Y + 38); x.lineTo(sx + d * 3, Y + 25); x.fill(); x.fillRect(d > 0 ? sx - 10 : sx - 3, Y + 29.5, 13, 4); }
  }
  // A cloud ledge, with a dark outline so it stands out from the pale sky and the clouds far behind
  function cloud(x, X, Y, w, col, shade, line, q) {
    var bumps = Math.max(2, Math.round(w / 22)), pass, b;
    for (pass = 0; pass < 2; pass++) {
      var o = pass ? 0 : 2;
      x.fillStyle = pass ? col : line;
      for (b = 0; b < bumps; b++) { x.beginPath(); x.arc(X + (b + 0.5) * w / bumps, Y - 7, 8 + ((b * 7 + q.id) % 3) * 2 + o, 0, 7); x.fill(); }
      x.fillRect(X + 2 - o, Y - 10 - o, w - 4 + 2 * o, 10 + o);
    }
    x.fillStyle = shade; x.fillRect(X + 4, Y - 6, w - 8, 4);
    x.fillStyle = line; x.fillRect(X + 2, Y - 2, w - 4, 2);
  }
  function tri(x, cx, cy, dx, dy) {
    x.beginPath();
    if (dx) { x.moveTo(cx + dx * 4, cy); x.lineTo(cx - dx * 2, cy - 4); x.lineTo(cx - dx * 2, cy + 4); }
    else { x.moveTo(cx, cy + 5); x.lineTo(cx - 4, cy - 1); x.lineTo(cx + 4, cy - 1); }
    x.fill();
  }
  // A player: their profile picture with two little feet that walk
  var HW = 32, HH = 31;
  function sprite(x, im, px, py, face, land, walk, air, spin, vy) {
    x.save(); x.translate(px, py); x.scale(face < 0 ? -1 : 1, -1);
    if (spin) { x.translate(0, -SH / 2); x.rotate(-spin); x.translate(0, SH / 2); }
    // Walk cycle, round 3 (Zack, 2026-12-12: "still looks like Scratch"): legs swing from the hips with the feet planted,
    // the body bobs and leans into the walk, arms swing against the legs, the knees bend on landing (no squish),
    // the legs tuck going up and reach down coming down, and the head sways a little after a landing.
    // Reduce motion: legs and arms stay still, no bob, lean or sway.
    var still = calm, ph = walk && !still ? walk * 11 : 0, sw = ph ? Math.sin(ph) * 0.75 : 0;
    var bob = ph && !air ? Math.abs(Math.cos(ph)) * 2.2 : 0;   // highest as the legs pass each other
    var knee = still ? 0 : (land || 0) * 3.5, up = air && (vy || 0) > 0;
    var A = air ? (still ? [0, 0] : up ? [-0.75, 0.4] : [0.25, -0.2]) : [sw, -sw], L = air ? (up ? 5 : 8) : 7 - knee * 0.6;
    var hip = -7 - bob + knee;
    [[-4.5, A[0], 1], [4.5, A[1], 0]].forEach(function (g) {
      x.save(); x.translate(g[0], hip); x.rotate(g[1]);
      if (im && im.leg) {   // flat characters: rounded legs in their trousers, shoes in their shoe colour, the far leg a shade darker
        x.fillStyle = im.leg; rr(x, -3, -1, 6, L + 1, 2.5); x.fill(); x.fillStyle = im.shoe; rr(x, -3.5, L - 3.5, 9, 4, 2); x.fill();
        if (g[2]) { x.fillStyle = "rgba(0,0,0,.14)"; rr(x, -3, -1, 6, L + 1, 2.5); x.fill(); }
      } else { x.fillStyle = "#24262b"; x.fillRect(-3, 0, 6, L); x.fillRect(-3, L - 2.5, 8, 2.5); }
      x.restore(); });
    x.save();
    if (!still) x.rotate((ph && !air ? 0.08 : 0) + (air ? (up ? -0.05 : 0.04) : 0) + Math.sin((land || 0) * Math.PI * 2) * 0.05);
    var top = -SH - bob + knee;
    if (im && im.complete && im.naturalWidth) { x.imageSmoothingEnabled = !!(window.MBZA && MBZA.style && MBZA.style() !== "pixel"); x.drawImage(im, -HW / 2, top, HW, HH); x.imageSmoothingEnabled = false; }
    else { x.fillStyle = "#ccc"; x.fillRect(-HW / 2, top, HW, HH); }
    // arms at the shoulders, swinging against the legs (up in the air when jumping)
    if (im && im.arm) [[-8.5, -sw * 0.9], [8.5, sw * 0.9]].forEach(function (g, i) {
      var r = still ? 0 : air ? (up ? (i ? -2.3 : 2.3) : (i ? -0.9 : 0.9)) : g[1];
      x.save(); x.translate(g[0], top + HH - 7); x.rotate(r);
      x.fillStyle = im.arm; rr(x, -2.5, -1, 5, 8, 2.5); x.fill(); x.fillStyle = im.hand; x.beginPath(); x.arc(0, 7.5, 2.6, 0, Math.PI * 2); x.fill();
      x.restore(); });
    x.restore();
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
    C.cam = { cx: cx, cy: cy, k: k, ch: ch };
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
    // The next ledge on the route (from the last route ledge you stood on), glowing, with a dotted path to it
    var R = C.world.R, ri = Math.min(C.ri || 0, R.length - 2), here = R[ri], aim = R[ri + 1], aim2 = R[ri + 2];
    C.hint = aim ? aim.p : null; C.aim = aim;
    vis.forEach(function (q) { if (q.cx + q.w >= cx - 20 && q.cx <= cx + vw + 20) platform(x, q, t, now); });
    if (aim) trail(x, here, aim, aim2, t);
    // Checkpoint flags
    C.world.F.forEach(function (f) {
      if (f.y < cy - 60 || f.y > cy + vh || f.x < cx - 40 || f.x > cx + vw + 40) return;
      // A flag you've just reached shoots up the pole; every flag waves gently
      var up = C.flagY != null && Math.abs(f.y - C.flagY) < 90 ? Math.min(1, (t - C.flagT) / 0.5) : 1, ease = 1 - Math.pow(1 - up, 3), lift = (1 - ease) * 30;
      var wv = calm ? 0 : Math.sin(t * 4 + f.x) * 2.5;
      x.fillStyle = "#e8e8e8"; x.fillRect(f.x, f.y, 2, 46);
      x.fillStyle = "#ffd166"; x.beginPath(); x.moveTo(f.x + 2, f.y + 48 - lift); x.quadraticCurveTo(f.x + 24, f.y + 48 - lift + wv, f.x + 46, f.y + 48 - lift - wv * 0.5);
      x.lineTo(f.x + 40, f.y + 39 - lift); x.lineTo(f.x + 46, f.y + 30 - lift - wv * 0.5); x.quadraticCurveTo(f.x + 24, f.y + 30 - lift + wv, f.x + 2, f.y + 30 - lift); x.fill();
      label(x, f.m + " m", f.x + 6, f.y + 39 - lift, 10, "#2a1e00", "left");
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
      var ox = o.dx;
      o.dx += (o.x - o.dx) * Math.min(1, dt * 4); o.dy += (o.y - o.dy) * Math.min(1, dt * 4);
      // Their legs walk while they glide sideways, and they face the way they're going
      var vx = (o.dx - ox) / Math.max(dt, 0.001); if (Math.abs(vx) > 8) o.face = vx > 0 ? 1 : -1;
      o.walk = Math.abs(vx) > 20 ? (o.walk || 0) + dt : 0;
      if (o.dy < cy - 40 || o.dy > cy + vh || o.dx < cx - 30 || o.dx > cx + vw + 30) return;
      x.globalAlpha = 0.45; sprite(x, o.img, o.dx, o.dy, o.face || 1, 0, o.walk, false); x.globalAlpha = 1;
    });
    // Dust
    C.dust.forEach(function (d) { x.globalAlpha = Math.max(0, d.life * 2); x.fillStyle = d.c; var z = d.big ? 6 : 3; x.fillRect(d.x - z / 2, d.y - z / 2, z, z); });
    x.globalAlpha = 1;
    // You, with a marker above
    if (p.vx && p.ground) C.walk = (C.walk || 0) + dt; else C.walk = 0;
    sprite(x, C.sprite, p.x, p.y, p.face, p.squash, C.walk, !p.ground, p.spin ? (1 - p.spin) * Math.PI * 2 : 0, p.vy);
    x.fillStyle = "#ffd166"; x.beginPath(); x.moveTo(p.x - 5, p.y + SH + 10); x.lineTo(p.x + 5, p.y + SH + 10); x.lineTo(p.x, p.y + SH + 4); x.fill();
    // Screen overlays: height marks, the map, the way to the next checkpoint, messages
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.font = "700 11px Lexend, sans-serif"; x.textBaseline = "middle";
    for (var hm = Math.ceil(cy / 100) * 100; hm < cy + vh; hm += 100) {
      var sy = ch - (hm - cy) * k;
      x.fillStyle = "rgba(255,255,255,.55)"; x.fillRect(0, sy, hm % 500 ? 6 : 12, 2);
      if (hm % 500 === 0 && hm) { x.fillText(m(hm) + " m", 15, sy); }
    }
    // Wind: streaks blowing across the screen
    var wdir = windDir();
    if (wdir) {
      x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 2; x.lineCap = "round";
      for (var wi = 0; wi < 14; wi++) {
        var wy = ((wi * 97.3) % 1) * 0 + (wi + 0.5) * ch / 14, len = 40 + (wi * 37) % 50, sp = calm ? 0 : t * 420 * (0.7 + (wi % 3) * 0.2);
        var wx = (((wi * 211 + sp * wdir) % (cw + 200)) + cw + 200) % (cw + 200) - 100;
        x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + wdir * len, wy + Math.sin(wi) * 3); x.stroke();
      }
      x.lineCap = "butt";
    }
    miniMap(x, cw, ch, vh, vw);
    // The next ledge is off the screen: a big arrow at the edge points to it
    if (aim) {
      var ap = aim.p, ax0 = aim.full ? p.x : ap.cx + ap.w / 2, fx = (ax0 - cx) * k, fy = ch - (aimY(aim) - cy) * k;
      if (fx < 10 || fx > cw - 10 || fy < 10 || fy > ch - 10) {
        var ax = Math.max(34, Math.min(cw - 34, fx)), ay = Math.max(84, Math.min(ch - 34, fy)), ang = Math.atan2(fy - ay, fx - ax);
        x.save(); x.translate(ax, ay); x.rotate(ang);
        x.fillStyle = "rgba(255,209,102,.95)"; x.strokeStyle = "#2a1e00"; x.lineWidth = 2;
        x.beginPath(); x.moveTo(22, 0); x.lineTo(-10, -16); x.lineTo(-3, 0); x.lineTo(-10, 16); x.closePath(); x.fill(); x.stroke(); x.restore();
      }
      // Gone the wrong way (far from the next ledge, on the ground or a safety floor): say so
      if (p.ground && Math.abs(p.x - ax0) > 520 && (!C.wrongAt || C.time - C.wrongAt > 7)) { C.wrongAt = C.time; say("Wrong way! Follow the yellow arrow and the glowing dots.", 2600); }
    }
    if (C.msg && now < C.msgUntil) {
      x.font = "700 " + Math.max(14, Math.min(20, cw / 24)) + "px Lexend, sans-serif"; x.textAlign = "center";
      var tw = Math.min(cw - 20, x.measureText(C.msg).width + 28);
      x.fillStyle = "rgba(0,0,0,.72)"; rr(x, (cw - tw) / 2, 14, tw, 38, 12); x.fill();
      x.fillStyle = "#fff"; x.fillText(C.msg, cw / 2, 33, cw - 36); x.textAlign = "left";
    }
  }
  // Glowing dots from where you are to the next ledge (and fainter to the one after), with a tip for special moves
  function trail(x, here, aim, aim2, t) {
    var p = C.me, ap = aim.p, ay = aimY(aim);
    var sx = here.full ? p.x : Math.max(here.x + 6, Math.min(here.x + here.w - 6, p.ground && p.on === here.p ? p.x : aim.x + aim.w / 2));
    var sy = here.full || !(p.ground && p.on === here.p) ? (p.ground ? p.y : here.y) : p.y;
    var ex = Math.max(ap.cx + 8, Math.min(ap.cx + ap.w - 8, sx));
    if (Math.abs(ex - sx) < 30 && ay > sy + 20) ex = ap.cx + ap.w / 2;
    dots(x, sx, sy + 8, ex, ay + 8, 1, t);
    if (aim2 && !aim2.full && ap.kind !== "move" && ap.kind !== "lift" && ap.kind !== "fan" && ap.kind !== "spring") {
      var a2 = aim2.p, ex2 = a2.cx + a2.w / 2;
      dots(x, Math.max(ap.cx + 6, Math.min(ap.cx + ap.w - 6, ex2)), ay + 8, Math.max(a2.cx + 8, Math.min(a2.cx + a2.w - 8, ap.cx + ap.w / 2)), aim2.y + 8, 0.45, t);
    }
    // A short tip above the next ledge
    var tip = ap.kind === "spring" ? "Bounce!" : ap.kind === "fan" ? "Float up" : ap.kind === "move" || ap.kind === "lift" ? "Ride it" :
      ap.kind === "blink" ? "Wait for it" : ay - sy > RISE1 - 4 && !here.full && here.k === "jump" ? "Double jump" : "";
    if (tip) {
      x.save(); x.translate(ap.cx + ap.w / 2, ay + 46); x.scale(1, -1);
      x.font = "800 11px Lexend, sans-serif"; var tw = x.measureText(tip).width + 14;
      x.fillStyle = "rgba(0,0,0,.7)"; rr(x, -tw / 2, -9, tw, 18, 9); x.fill();
      x.fillStyle = "#ffd166"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(tip, 0, 1); x.restore();
    }
  }
  function aimY(e) { return e.p.kind === "lift" ? e.p.cy : e.p.kind === "fan" ? e.p.y : e.y; }
  function dots(x, ax, ay, bx, by, a, t) {
    var top = Math.max(ay, by) + 34, cxp = (ax + bx) / 2, cyp = 2 * top - (ay + by) / 2, len = Math.hypot(bx - ax, by - ay) + 40;
    var n = Math.max(4, Math.min(16, Math.round(len / 18))), shift = calm ? 0 : (t * 1.5) % 1;
    for (var i = 0; i <= n; i++) {
      var u = (i + shift) / (n + 1), px = (1 - u) * (1 - u) * ax + 2 * u * (1 - u) * cxp + u * u * bx, py = (1 - u) * (1 - u) * ay + 2 * u * (1 - u) * cyp + u * u * by;
      x.globalAlpha = a * (0.55 + 0.45 * u); x.fillStyle = "#ffd166"; x.beginPath(); x.arc(px, py, 2.6, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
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
    // The way to go: a yellow line through the next ledges on the route
    var R = C.world.R, ri = C.ri || 0;
    x.strokeStyle = "#ffd166"; x.lineWidth = 2; x.beginPath();
    for (var i = ri, first = true; i < Math.min(R.length, ri + 14); i++) {
      var e = R[i], ex = i === ri && e.full ? C.me.x : e.p.cx + e.p.w / 2;
      if (e.y > y0 + span) break;
      if (first) x.moveTo(mx + ex * sx, my + mh - (e.y - y0) * sy); else x.lineTo(mx + ex * sx, my + mh - (e.y - y0) * sy);
      first = false;
    }
    x.stroke();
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
    if (window.MBZFX && MBZFX.track) MBZFX.track("climb-en", e, el.querySelector(".c-energy"));
    el.querySelector(".c-energy").className = "c-energy" + (e <= 0 ? " c-zero" : e < LOW ? " c-low" : "");
    el.querySelector(".c-bar i").style.width = (full ? 100 * e / full : 0) + "%";
    el.querySelector(".c-bits b").textContent = C.bits + (C.bits === 1 ? " bit" : " bits");
    el.querySelector(".c-h").textContent = "Height " + m(C.me.y) + " m";
    el.querySelector(".c-b").textContent = "Best " + m(C.me.best) + " m";
    var lw = C.H.root.querySelector("#c-lowwarn");
    if (lw) { lw.hidden = !(e > 0 && e < LOW); var ls = lw.querySelector("span"); if (ls.textContent !== String(e)) ls.textContent = e; }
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
    else if (k === "ArrowDown" || k === "PageDown" || k === "PageUp" || k === "s" || k === "S") ev.preventDefault();   // these would scroll the page away from the game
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
        '<div class="spread"><div id="c-hud" class="g-row c-hud"></div><span class="g-row"><span class="pill tabnum" id="tleft"></span>' +
        (H.root.requestFullscreen && !H.hostTop ? '<button type="button" class="gbtn g-ghost g-small" id="c-fs">' + H.ICO.full + "Full screen</button>" : "") + "</span></div>" +
        '<div class="c-grid"><div class="c-play"><div class="c-empty" id="c-empty" role="alert" hidden><b>Out of energy!</b> Answer a question to keep moving.</div><div class="c-empty c-lowwarn" id="c-lowwarn" role="status" hidden><b>Energy low: <span class="tabnum"></span> left.</b> Answer a question to top up.</div><canvas id="c-cv" class="c-cv" role="img" aria-label="The climbing world. Use the arrow keys or the buttons to move and jump."></canvas>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="c-l" aria-label="Walk left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="c-j" aria-label="Jump">' + ICO.jump + "Jump</button>" +
        '<button type="button" class="gbtn g-ghost" id="c-r" aria-label="Walk right">' + ICO.right + "</button></div>" +
        '<p class="gm g-small c-help">Arrow keys (or A and D) to walk. Space to jump, and Space again in the air to double jump. Follow the glowing dots to the next ledge. Moving uses energy: walking uses a little, a jump uses ' + JUMP_COST + ' and a double jump ' + DOUBLE_COST + '. Bits give ' + BIT_ENERGY + ' energy each.</p></div>' +
        '<div class="c-q" id="c-q"></div></div>');
      start(s, H);
      try { H.root.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
      var wb = H.root.querySelector("#c-watch");
      if (wb) wb.onclick = function () { view = "watch"; stop(); hostKey = ""; H.refresh(); };
      var fs = H.root.querySelector("#c-fs");
      if (fs) fs.onclick = function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else H.root.requestFullscreen().catch(function () {});
        fs.blur();   // so Space jumps instead of pressing the button again
      };
      holdBtn(H.root.querySelector("#c-l"), function () { keys.l = true; }, function () { keys.l = false; });
      holdBtn(H.root.querySelector("#c-r"), function () { keys.r = true; }, function () { keys.r = false; });
      H.root.querySelector("#c-j").addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
    }
    C.H = H;
    C.base = Math.max(C.base, me.base || 0);
    // The teacher's powers
    C.offset = s.offset || 0;
    if ((me.bounce || 0) > C.bounce) { C.bounce = me.bounce; bounced(); }
    if (me.moved && me.moved.n > C.moved) { C.moved = me.moved.n; movedTo(me.moved.x, me.moved.y); }
    if (s.wind && s.wind.n > C.windN) { C.windN = s.wind.n; C.wind = s.wind; if (windDir()) say("Wind! It's blowing you " + (s.wind.dir < 0 ? "left" : "right") + ". Hold on!", 2600); }
    else if (s.wind) C.wind = s.wind;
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
  // The map zooms to the highest climber (at least 30 m tall), with a line every 10 m (every 100 m once it's tall),
  // and players standing in the same spot are spread out so each face can be seen.
  // It is built once and then updated in place (Zack, 2026-12-09: the full screen board flickered every time the
  // timer or a climber changed, because the whole screen was redrawn each second).
  function towerHi(list) { var top = Math.max.apply(null, list.map(function (t) { return Math.max(t.y, t.best); }).concat(0)); return Math.max(300, Math.ceil((top * 1.2 + 60) / 100) * 100); }
  function bandsHTML(hi) {
    var bands = "", lines = "";
    for (var z = 0; z * 1000 < hi; z++) {
      var Z = zoneAt(z * 1000 + 1), b0 = 100 * z * 1000 / hi, b1 = Math.min(100, 100 * (z + 1) * 1000 / hi);
      bands += '<div class="c-band" style="bottom:' + b0 + "%;height:" + (b1 - b0) + "%;background:linear-gradient(0deg," + Z.bg + "," + Z.bg2 + ');color:' + Z.acc + '"><span>' + (z ? z * 100 + " m · " : "") + Z.name + "</span></div>";
    }
    var step = hi > 2000 ? 1000 : 100;
    for (var y = step; y < hi; y += step) if (y % 1000) lines += '<div class="c-line" style="bottom:' + (100 * y / hi) + '%"><span>' + m(y) + " m</span></div>";
    return bands + lines;
  }
  function towerHTML(s, H) { return '<div class="c-tower" aria-label="Everyone on the map"><div class="c-bands"></div></div>'; }
  var hostWind = null, hold = {};
  // The wind buttons: off while a gust is blowing, with the seconds left
  function windTick(H) {
    var pill = H.root.querySelector("#c-wind"), off = H.poll.last ? H.poll.last.offset || 0 : 0;
    if (!pill) return;
    var secs = hostWind ? Math.ceil((hostWind.until - Date.now() - off) / 1000) : 0, on = secs > 0;
    H.root.querySelector("#c-wl").disabled = H.root.querySelector("#c-wr").disabled = on;
    pill.hidden = !on;
    var txt = on ? "Blowing " + (hostWind.dir < 0 ? "left" : "right") + ": " + secs + " s" : "";
    if (pill.textContent !== txt) pill.textContent = txt;
  }
  // Click a face to bounce that player; drag it to drop them somewhere new
  function dragTower(el, H) {
    var a = null;
    el.addEventListener("pointerdown", function (e) {
      var who = e.target.closest(".c-who"); if (!who) return;
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {}
      a = { who: who, pid: who.getAttribute("data-pid"), x0: e.clientX, y0: e.clientY, moved: false };
    });
    el.addEventListener("pointermove", function (e) {
      if (!a) return;
      if (!a.moved && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 6) return;
      a.moved = true; a.who.classList.add("c-drag");
      var r = el.getBoundingClientRect();
      a.fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); a.fy = Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height));
      a.who.style.left = (a.fx * 100) + "%"; a.who.style.bottom = (a.fy * 100) + "%";
    });
    function up() {
      if (!a) return;
      var d = a; a = null; d.who.classList.remove("c-drag");
      if (!d.moved) { H.call("/game/bounce", { code: H.poll.code, pid: d.pid }); d.who.classList.remove("c-boing"); void d.who.offsetWidth; d.who.classList.add("c-boing"); return; }
      var hi = +el.getAttribute("data-hi") || 300, x = Math.round(((d.fx * 100 - 6) / 88) * WW), y = Math.round(d.fy * hi);
      x = Math.max(10, Math.min(WW - 10, x));
      hold[d.pid] = { x: x, y: y, until: Date.now() + 8000 };
      d.who.removeAttribute("data-l");
      H.call("/game/move", { code: H.poll.code, pid: d.pid, x: x, y: y });
    }
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }
  function updateTower(el, s, H) {
    var list = s.top || [], hi = towerHi(list), bandsEl = el.querySelector(".c-bands");
    if (el.getAttribute("data-hi") !== String(hi)) { el.setAttribute("data-hi", hi); bandsEl.innerHTML = bandsHTML(hi); }
    var spot = {}, keep = {};
    list.forEach(function (t) {
      var hd = hold[t.pid];   // just dropped by the teacher: stay there until the pupil's screen catches up
      if (hd && (Date.now() > hd.until || Math.abs(t.y - hd.y) < 60 && Math.abs(t.x - hd.x) < 200)) { delete hold[t.pid]; hd = null; }
      if (hd) t = { pid: t.pid, nick: t.nick, look: t.look, x: hd.x, y: hd.y };
      var lane = 6 + 88 * Math.max(0, Math.min(1, (t.x || 0) / WW)), up = 100 * (t.y || 0) / hi;
      var k = Math.round(lane / 4) + "|" + Math.round(up / 3), n = spot[k] = (spot[k] || 0) + 1;
      var shift = n === 1 ? 0 : (n % 2 ? -1 : 1) * Math.floor(n / 2) * 42;   // 2nd to the right, 3rd to the left...
      var id = "cw-" + String(t.pid).replace(/[^\w-]/g, ""), who = el.querySelector("#" + id);
      keep[id] = 1;
      if (!who) {
        who = document.createElement("span"); who.className = "c-who"; who.id = id; who.setAttribute("data-pid", t.pid);
        who.innerHTML = H.face(t) + '<b class="c-tag">' + H.esc(String(t.nick).split(" ")[0].slice(0, 7)) + "</b>";
        el.appendChild(who);
      }
      var b = up + "%", l = "calc(" + lane + "% + " + shift + "px)";
      if (who.classList.contains("c-drag")) return;
      if (who.style.bottom !== b) who.style.bottom = b;
      if (who.getAttribute("data-l") !== l) { who.setAttribute("data-l", l); who.style.left = l; }
      who.title = t.nick + " · " + m(t.y) + " m";
    });
    [].slice.call(el.querySelectorAll(".c-who")).forEach(function (w) { if (!keep[w.id]) w.remove(); });
  }
  // Every player for the teacher: where they are now, their best, answers and energy left
  function playersHTML(s, H) {
    var list = s.top || [];
    if (!list.length) return '<div class="gcard"><p class="gm">No one is climbing yet.</p></div>';
    return '<div class="gcard"><p class="g-lbl">Every player (' + list.length + ')</p><ol class="g-top c-plist">' + list.map(function (t) {
      var low = t.energy != null && t.energy < 5;
      return "<li>" + H.nameHTML(t) + '<span class="tabnum c-pstat">' + m(t.y) + " m now · best " + m(t.best) + " m · " + t.right + "/" + t.n + " right" +
        (t.energy != null ? ' · <span class="' + (low ? "c-low" : "") + '">' + t.energy + " energy</span>" : "") + "</span></li>";
    }).join("") + "</ol></div>";
  }
  var view = "play";   // a teacher playing along: "play" shows their own game, "watch" the class board
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    if (s.joined && view === "play") { hostKey = ""; clearInterval(clock); return student(s, H); }
    if (C) stop();
    // Build the board only when needed; after that, change just the parts that changed, so nothing flickers
    var key = [s.joined ? 1 : 0, s.settings.energy, s.players].join("|");
    if (key !== hostKey || !H.root.querySelector(".c-tower")) {
      hostKey = key;
      H.draw(H.hostTop(s) + '<div class="hostq c-host"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<p class="g-big">Answer questions to earn energy. Climb to the cloud!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p>' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum" id="c-ans"></div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum" id="c-pc"></div><div class="gm">right</div></div><div><div class="g-big tabnum">' + s.settings.energy + '</div><div class="gm">energy per right answer</div></div></div>' +
        '<div class="gcard"><p class="g-lbl">Teacher powers</p><div class="g-row"><button type="button" class="gbtn" id="c-wl" style="white-space:nowrap">' + ICO.left + 'Wind left</button>' +
        '<button type="button" class="gbtn" id="c-wr" style="white-space:nowrap">Wind right' + ICO.right + '</button><span class="pill tabnum" id="c-wind" hidden></span></div>' +
        '<p class="gm g-small" style="margin-top:8px">Wind blows everyone one way for 20 seconds. Click a player on the map to bounce them, or drag them somewhere new.</p></div>' +
        '<div id="c-players"></div>' +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button>' +
        (s.joined ? '<button type="button" class="gbtn g-small" id="c-me">Back to my climb</button>' : "") + "</div></div>" +
        towerHTML(s, H) + "</div>");
      var mb = H.root.querySelector("#c-me");
      if (mb) mb.onclick = function () { view = "play"; hostKey = ""; H.refresh(); };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
      [["#c-wl", -1], ["#c-wr", 1]].forEach(function (b) {
        H.root.querySelector(b[0]).onclick = function () {
          H.call("/game/wind", { code: H.poll.code, dir: b[1] }).then(function (r) { if (r && r.wind) { hostWind = r.wind; windTick(H); } });
        };
      });
      dragTower(H.root.querySelector(".c-tower"), H);
    }
    if (s.wind) hostWind = s.wind;
    windTick(H);
    var set = function (sel, v) { var e = H.root.querySelector(sel); if (e && e.textContent !== String(v)) e.textContent = v; };
    set("#c-ans", s.answered);
    set("#c-pc", (s.answered ? Math.round(100 * s.right / s.answered) : 0) + "%");
    var pl = H.root.querySelector("#c-players"), ph = playersHTML(s, H);
    if (pl && pl.getAttribute("data-h") !== ph) { var sc = pl.querySelector(".c-plist"), top = sc ? sc.scrollTop : 0; pl.setAttribute("data-h", ph); pl.innerHTML = ph; sc = pl.querySelector(".c-plist"); if (sc) sc.scrollTop = top; }
    var tw = H.root.querySelector(".c-tower");
    if (tw) updateTower(tw, s, H);
    clearInterval(clock);
    var tick = function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) { var v = H.mmss(left(H.poll.last)); if (t.textContent !== v) t.textContent = v; } windTick(H); };
    tick(); clock = setInterval(tick, 250);
  }
  function hostDone(s, H) {
    stop(); clearInterval(clock); hostKey = ""; view = "play";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + m(t.best) + " m · " + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var rows = H.resultsCard(s.perQ);
    var best = (s.top || [])[0];
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up!' + (best && show.length ? " The highest climber reached " + m(best.best) + " m." : "") + "</h2>" +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top climbers</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      rows +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_CLIMB = { student: student, host: host, art: art, World: World, physics: { reach: reach, can: can, gapOf: gapOf, RISE1: RISE1, RISE2: RISE2, DOUBLE_COST: DOUBLE_COST, JUMP_COST: JUMP_COST }, peek: function () { return C; }, reset: function () { stop(); clearInterval(clock); hostKey = ""; view = "play"; hostWind = null; hold = {}; } };
})();
