/* Cloud Climb: answer questions to earn jumps, then climb a computer tower up to the cloud.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_CLIMB.student(s, H) or MBZ_CLIMB.host(s, H).
   Every pupil climbs the same tower (made from the game code). Walking is free, each jump
   uses one jump. The browser runs the climbing and tells the server where you are;
   the server checks you never use more jumps than you earned. */
(function () {
  // ---- the tower ------------------------------------------------------------------
  var W = 360, G = 1100, JUMP = 72, JV = Math.sqrt(2 * G * JUMP), WALK = 150, PW = 18, SW = 24, SH = 36;
  // Areas of the tower, every 100 m (1000 units). After the Cloud comes space, forever.
  var ZONES = [
    { name: "Motherboard", bg: "#0f3b2c", bg2: "#14503b", plat: "#3ee6a8", ink: "#0b2a1f", deco: "chip" },
    { name: "Server room", bg: "#121a33", bg2: "#1b2650", plat: "#7aa2ff", ink: "#0d1530", deco: "rack" },
    { name: "Network cables", bg: "#2a1640", bg2: "#3a1f58", plat: "#c79bff", ink: "#1d0f2e", deco: "cable" },
    { name: "Open sky", bg: "#3d8fd6", bg2: "#6fb3ec", plat: "#ffffff", ink: "#1d4f7a", deco: "cloud" },
    { name: "The Cloud", bg: "#bfe3ff", bg2: "#e8f5ff", plat: "#4c9be8", ink: "#123a63", deco: "cloud" },
    { name: "Space", bg: "#070b1d", bg2: "#11183a", plat: "#ffd166", ink: "#2a1e00", deco: "star" }
  ];
  function zoneAt(y) { return ZONES[Math.min(ZONES.length - 1, Math.max(0, Math.floor(y / 1000)))]; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Platforms go up the tower, each one reachable from the one before. Higher up they get narrower
  // and further apart. With safety floors on, a full-width floor every 50 m stops long falls.
  function Tower(seed, nets) {
    var r = rng("climb" + seed), P = [{ x: 0, y: 0, w: W, floor: true }], last = P[0], nextNet = 500;
    function more() {
      var lvl = Math.min(1, last.y / 4000);
      var y = Math.round(last.y + 34 + r() * 14 + lvl * 14);
      if (nets && y >= nextNet) { last = { x: 0, y: y, w: W, floor: true }; P.push(last); nextNet += 500; return; }
      var w = Math.round(Math.max(46, 112 - lvl * 60 + r() * 20));
      var gap = -40 + r() * (60 + lvl * 32), dir = r() < 0.5 ? -1 : 1;
      var x = dir > 0 ? last.x + last.w + gap : last.x - gap - w;
      if (x < 4 || x + w > W - 4) x = dir > 0 ? last.x - gap - w : last.x + last.w + gap;
      x = Math.round(Math.max(4, Math.min(W - 4 - w, x)));
      last = { x: x, y: y, w: w };
      P.push(last);
    }
    return { P: P, upTo: function (y) { while (last.y < y) more(); } };
  }

  // ---- pictures of the players ------------------------------------------------------
  var imgs = {};
  var GUEST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 18" shape-rendering="crispEdges"><path fill="#7d8b88" d="M3 1h6v6H3zM2 8h8v6H2zM3 14h2v4H3zM7 14h2v4H7z"/><path fill="#c9d3d1" d="M4 3h1v1H4zM7 3h1v1H7z"/></svg>';
  function plain(c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 18" shape-rendering="crispEdges"><path fill="' + c + '" d="M3 1h6v6H3zM2 8h8v6H2zM3 14h2v4H3zM7 14h2v4H7z"/><path fill="#111" d="M4 3h1v1H4zM7 3h1v1H7z"/></svg>'; }
  function spriteFor(p) {
    var key = p.look === "guest" ? "guest" : p.look ? JSON.stringify(p.look) : "c" + (p.nick || "");
    if (imgs[key]) return imgs[key];
    var svg = p.look === "guest" ? GUEST : p.look && window.MBZA ? window.MBZA.svg("4 0 24 36", p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
      : plain(["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c"][hash(p.nick || "") % 6]);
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
    jump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14l7-7 7 7"/><path d="M5 20h14"/></svg>'
  };
  var m = function (y) { return Math.max(0, Math.floor(y / 10)); };
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }

  // ---- the climbing game itself (one per page) ----------------------------------------
  var C = null;   // { H, tower, me: {x, y, vx, vy, ground, used, best, fallFrom}, earned, others, ... }
  var keys = { l: false, r: false };
  function start(s, H) {
    var me = s.me || {};
    C = { H: H, tower: Tower(s.seed || s.code, s.settings.nets), earned: me.earned || 0, others: {}, me: {
      x: me.x != null ? me.x : W / 2, y: me.y || 0, vx: 0, vy: 0, ground: true, used: me.used || 0, best: me.best || 0, fallFrom: null },
      cam: Math.max(0, (me.y || 0) - 120), sent: "", sending: false, msg: "", msgUntil: 0, raf: 0, t: 0, sprite: spriteFor(me) };
    C.sentAt = 0;
    C.raf = requestAnimationFrame(frame);
  }
  function jumpsLeft() { return C ? Math.max(0, C.earned - C.me.used) : 0; }
  function say(text, ms) { if (!C) return; C.msg = text; C.msgUntil = Date.now() + (ms || 1800); }
  function jump() {
    if (!C) return;
    var p = C.me;
    if (!p.ground) return;
    if (jumpsLeft() <= 0) { say("No jumps left. Answer a question to earn more!"); nudge(); return; }
    p.vy = JV; p.ground = false; p.used++; hud();
  }
  // Point at the question when you're out of jumps
  function nudge() { var q = C && C.H.root.querySelector(".c-q"); if (q) { q.classList.remove("c-nudge"); void q.offsetWidth; q.classList.add("c-nudge"); } }
  function platformUnder(x, y) {
    var P = C.tower.P;
    for (var i = 0; i < P.length; i++) { var p = P[i]; if (p.y === y && x + PW / 2 > p.x && x - PW / 2 < p.x + p.w) return p; }
    return null;
  }
  function step(dt) {
    var p = C.me, P = C.tower.P;
    C.tower.upTo(p.y + 1200);
    p.vx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    p.x = Math.max(PW / 2, Math.min(W - PW / 2, p.x + p.vx * WALK * dt));
    if (p.ground && !platformUnder(p.x, p.y)) { p.ground = false; p.vy = 0; }
    if (!p.ground) {
      if (p.fallFrom == null) p.fallFrom = p.y;
      var ny = p.y + p.vy * dt - G * dt * dt / 2;
      p.vy -= G * dt;
      if (p.vy <= 0) {
        var land = null;
        for (var i = 0; i < P.length; i++) {
          var q = P[i];
          if (p.y >= q.y && ny <= q.y && p.x + PW / 2 > q.x && p.x - PW / 2 < q.x + q.w && (!land || q.y > land.y)) land = q;
        }
        if (land) {
          ny = land.y; p.vy = 0; p.ground = true;
          var fell = p.fallFrom - land.y;
          if (fell >= 150) say("Whoops! You fell " + m(fell) + " m. Don't look down!", 2200);
          var before = p.best;
          p.best = Math.max(p.best, land.y);
          if (Math.floor(p.best / 1000) > Math.floor(before / 1000)) say("You reached " + zoneAt(p.best).name + "!", 2600);
          p.fallFrom = null;
          hud();
        }
      }
      p.y = Math.max(0, ny);
      if (p.y === 0 && !p.ground) { p.ground = true; p.vy = 0; p.fallFrom = null; hud(); }
    }
  }
  function frame(t) {
    if (!C) return;
    var dt = Math.min(1 / 30, C.t ? (t - C.t) / 1000 : 0); C.t = t;
    var cv = C.H.root.querySelector("#c-cv");
    if (!cv) { C.raf = requestAnimationFrame(frame); return; }
    step(dt);
    paint(cv, dt);
    if (Date.now() - C.sentAt > 1000) send();
    C.raf = requestAnimationFrame(frame);
  }
  // Tell the server where we are (only when standing on something)
  function send() {
    var p = C.me; C.sentAt = Date.now();
    if (!p.ground || C.sending) return;
    var body = { code: C.H.poll.code, used: p.used, x: Math.round(p.x), y: Math.round(p.y), best: Math.round(p.best) };
    var key = [body.used, body.x, body.y, body.best].join();
    if (key === C.sent) return;
    C.sending = true;
    C.H.call("/game/climb", body).then(function (r) {
      C && (C.sending = false);
      if (!C) return;
      if (r._status === 200) C.sent = key;
      else if (r.error === "bad_move" && C.H.poll.last && C.H.poll.last.me) { var me = C.H.poll.last.me; C.me.used = Math.max(C.me.used, me.used); C.earned = me.earned; }
    }).catch(function () { if (C) C.sending = false; });
  }

  function paint(cv, dt) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var k = cw / W, vh = ch / k, x = cv.getContext("2d"), p = C.me;
    var target = Math.max(0, p.y - vh * 0.32);
    C.cam += (target - C.cam) * Math.min(1, dt * 5);
    var cam = C.cam;
    x.setTransform(dpr * k, 0, 0, -dpr * k, 0, dpr * ch);   // tower units, with y going up
    x.translate(0, -cam);
    x.imageSmoothingEnabled = false;
    // Background, one band per area
    for (var z = Math.floor(cam / 1000); z * 1000 < cam + vh; z++) {
      var Z = zoneAt(z * 1000 + 1), y0 = Math.max(cam, z * 1000), y1 = Math.min(cam + vh, z * 1000 + 1000);
      var g = x.createLinearGradient(0, z * 1000, 0, z * 1000 + 1000); g.addColorStop(0, Z.bg); g.addColorStop(1, Z.bg2);
      x.fillStyle = g; x.fillRect(0, y0, W, y1 - y0 + 1);
    }
    // Decorations, made from the height so they're the same each time
    for (var b = Math.floor(cam / 60) - 1; b * 60 < cam + vh; b++) {
      var R = rng("d" + b), Z2 = zoneAt(b * 60), dx = R() * (W - 40) + 10, dy = b * 60 + R() * 50;
      x.globalAlpha = 0.18; x.fillStyle = x.strokeStyle = Z2.plat; x.lineWidth = 2;
      if (Z2.deco === "chip") { x.strokeRect(dx, dy, 22, 16); x.fillRect(dx + 7, dy + 5, 8, 6); for (var i = 0; i < 4; i++) { x.fillRect(dx + 3 + i * 5, dy - 4, 2, 4); x.fillRect(dx + 3 + i * 5, dy + 16, 2, 4); } }
      else if (Z2.deco === "rack") { x.strokeRect(dx, dy, 30, 40); for (var j = 0; j < 4; j++) { x.strokeRect(dx + 4, dy + 4 + j * 9, 22, 6); x.fillStyle = j % 2 ? "#3ee6a8" : "#ffd166"; x.fillRect(dx + 6, dy + 6 + j * 9, 2, 2); x.fillStyle = Z2.plat; } }
      else if (Z2.deco === "cable") { x.beginPath(); x.moveTo(0, dy); x.bezierCurveTo(W * 0.3, dy + 30, W * 0.6, dy - 30, W, dy + 10); x.stroke(); }
      else if (Z2.deco === "cloud") { x.globalAlpha = 0.35; x.fillStyle = "#fff"; x.beginPath(); x.arc(dx, dy, 12, 0, 7); x.arc(dx + 14, dy + 4, 15, 0, 7); x.arc(dx + 30, dy, 11, 0, 7); x.fill(); }
      else { x.globalAlpha = 0.7; x.fillStyle = "#fff"; for (var n = 0; n < 5; n++) x.fillRect(R() * W, b * 60 + R() * 60, 1.5, 1.5); }
      x.globalAlpha = 1;
    }
    // Height marks up the left side, and a line where each area starts
    x.save(); x.scale(1, -1);
    x.font = "700 10px Lexend, sans-serif"; x.textBaseline = "middle";
    for (var hm = Math.ceil(cam / 100) * 100; hm < cam + vh; hm += 100) {
      var Zm = zoneAt(hm); x.fillStyle = Zm.plat; x.globalAlpha = hm % 1000 ? 0.45 : 1;
      x.fillRect(0, -hm, hm % 500 ? 6 : 10, 1.5);
      if (hm % 500 === 0 && hm) { x.fillText(m(hm) + " m", 12, -hm); }
      if (hm % 1000 === 0 && hm) { x.fillRect(0, -hm, W, 1); x.font = "800 13px Lexend, sans-serif"; x.textAlign = "right"; x.fillText(zoneAt(hm).name, W - 8, -hm - 10); x.textAlign = "left"; x.font = "700 10px Lexend, sans-serif"; }
    }
    x.globalAlpha = 1; x.restore();
    // Platforms
    C.tower.P.forEach(function (q) {
      if (q.y < cam - 20 || q.y > cam + vh + 20) return;
      var Zp = zoneAt(q.y);
      if (q.floor) {
        x.fillStyle = q.y ? "#ffd166" : Zp.plat; x.fillRect(q.x, q.y - 10, q.w, 10);
        if (q.y) { x.fillStyle = "#2a1e00"; for (var sx = 0; sx < W; sx += 20) { x.beginPath(); x.moveTo(sx, q.y - 10); x.lineTo(sx + 10, q.y); x.lineTo(sx + 16, q.y); x.lineTo(sx + 6, q.y - 10); x.fill(); } }
      } else {
        x.fillStyle = Zp.plat; rr(x, q.x, q.y - 9, q.w, 9, 3); x.fill();
        x.fillStyle = Zp.ink; x.globalAlpha = 0.35; x.fillRect(q.x + 3, q.y - 8, q.w - 6, 3); x.globalAlpha = 1;
      }
    });
    // Classmates, faded, gliding to where they are now
    Object.keys(C.others).forEach(function (id) {
      var o = C.others[id];
      o.dx += (o.x - o.dx) * Math.min(1, dt * 4); o.dy += (o.y - o.dy) * Math.min(1, dt * 4);
      if (o.dy < cam - 40 || o.dy > cam + vh) return;
      x.globalAlpha = 0.35; sprite(x, o.img, o.dx, o.dy); x.globalAlpha = 1;
    });
    // You, with a marker above
    sprite(x, C.sprite, p.x, p.y);
    x.fillStyle = "#ffd166"; x.beginPath(); x.moveTo(p.x - 5, p.y + SH + 10); x.lineTo(p.x + 5, p.y + SH + 10); x.lineTo(p.x, p.y + SH + 4); x.fill();
    // A message across the middle
    if (C.msg && Date.now() < C.msgUntil) {
      x.save(); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.font = "700 " + Math.max(14, Math.min(20, cw / 24)) + "px Lexend, sans-serif"; x.textAlign = "center";
      var tw = Math.min(cw - 20, x.measureText(C.msg).width + 28);
      x.fillStyle = "rgba(0,0,0,.72)"; rr(x, (cw - tw) / 2, 14, tw, 38, 12); x.fill();
      x.fillStyle = "#fff"; x.textBaseline = "middle"; x.fillText(C.msg, cw / 2, 33, cw - 36); x.restore();
    }
  }
  function sprite(x, im, px, py) {
    x.save(); x.translate(px, py); x.scale(1, -1);
    if (im && im.complete && im.naturalWidth) x.drawImage(im, -SW / 2, -SH, SW, SH);
    else { x.fillStyle = "#ccc"; x.fillRect(-PW / 2, -SH, PW, SH); }
    x.restore();
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  // Jumps, height and best, above the game
  function hud() {
    if (!C) return;
    var el = C.H.root.querySelector("#c-hud"); if (!el) return;
    var j = jumpsLeft();
    el.innerHTML = '<span class="c-jumps tabnum' + (j ? "" : " c-zero") + '">' + ICO.jump + j + " jump" + (j === 1 ? "" : "s") + "</span>" +
      '<span class="pill tabnum">Height ' + m(C.me.y) + " m</span>" + '<span class="pill tabnum">Best ' + m(C.me.best) + " m</span>";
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
      H.draw('<div class="spread"><div id="c-hud" class="g-row c-hud" aria-live="polite"></div><span class="pill tabnum" id="tleft"></span></div>' +
        '<div class="c-grid"><div class="c-play"><canvas id="c-cv" class="c-cv" role="img" aria-label="The climbing tower. Use the arrow keys or the buttons to move and jump."></canvas>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="c-l" aria-label="Walk left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="c-j" aria-label="Jump">' + ICO.jump + "Jump</button>" +
        '<button type="button" class="gbtn g-ghost" id="c-r" aria-label="Walk right">' + ICO.right + "</button></div>" +
        '<p class="gm g-small c-help">Arrow keys (or A and D) to walk. Space or Up to jump. Walking is free, each jump uses one.</p></div>' +
        '<div class="c-q" id="c-q"></div></div>');
      start(s, H);
      try { H.root.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
      holdBtn(H.root.querySelector("#c-l"), function () { keys.l = true; }, function () { keys.l = false; });
      holdBtn(H.root.querySelector("#c-r"), function () { keys.r = true; }, function () { keys.r = false; });
      H.root.querySelector("#c-j").addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
    }
    C.H = H;
    C.earned = Math.max(C.earned, me.earned || 0);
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
    box.innerHTML = '<p class="g-lbl">Answer to earn jumps</p><p class="g-big c-qtext">' + H.esc(s.q.q) + "</p>" +
      '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
      H.answersHTML(s.q, { buttons: true }) + '<div id="cfb"></div><p class="gm g-small">Click an answer, or press 1, 2, 3 or 4. Each right answer gives you ' +
      s.settings.per + " jump" + (s.settings.per === 1 ? "" : "s") + ".</p>";
    box.querySelector("#say").onclick = function () { H.speak(s.q); };
    box.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true;
      var i = +b.getAttribute("data-i");
      H.call("/game/answer", { code: H.poll.code, n: s.n, choice: i }).then(function (r) {
        if (r._status !== 200) { busy = false; shownN = -1; H.refresh(); return; }
        if (C) { C.earned = Math.max(C.earned, r.earned); hud(); }
        box.querySelector(".ans").outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
          (r.right ? "Right! +" + r.got + " jump" + (r.got === 1 ? "" : "s") : "Not this time.") + "</b>" +
          (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        if (r.right) say("+" + r.got + " jump" + (r.got === 1 ? "" : "s") + "!", 1200);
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
      bands += '<div class="c-band" style="bottom:' + b0 + "%;height:" + (b1 - b0) + "%;background:linear-gradient(0deg," + Z.bg + "," + Z.bg2 + ');color:' + Z.plat + '"><span>' + (z ? z * 100 + " m · " : "") + Z.name + "</span></div>";
    }
    var faces = list.map(function (t, i) {
      var lane = 12 + ((i * 37) % 77);
      return '<span class="c-who" style="bottom:' + (100 * t.y / hi) + "%;left:" + lane + '%" title="' + H.esc(t.nick) + " · " + m(t.y) + ' m">' + H.face(t) + "</span>";
    }).join("");
    return '<div class="c-tower" aria-label="Everyone on the tower">' + bands + faces + "</div>";
  }
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    var key = [s.answered, s.players, (s.top || []).map(function (t) { return t.pid + t.y + "," + t.best; }).join()].join("|");
    if (key !== hostKey) {
      hostKey = key;
      var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0;
      var leaders = s.settings.board ? (s.top || []).slice(0, 5).map(function (t) {
        return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + m(t.best) + " m</span></li>"; }).join("") : "";
      H.draw(H.hostTop(s) + '<div class="hostq c-host"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<p class="g-big">Answer questions to earn jumps. Climb to the cloud!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p>' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + s.settings.per + '</div><div class="gm">jumps per right answer</div></div></div>' +
        (leaders ? '<div class="gcard"><p class="g-lbl">Top climbers (best height)</p><ol class="g-top">' + leaders + "</ol></div>" : "") +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div>' +
        towerHTML(s, H) + "</div>");
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); end.textContent = "Click again to end"; } };
    }
    clearInterval(clock);
    clock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); }, 250);
  }
  function hostDone(s, H) {
    clearInterval(clock); hostKey = "";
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

  window.MBZ_CLIMB = { student: student, host: host, art: art, Tower: Tower, peek: function () { return C; }, reset: function () { stop(); clearInterval(clock); hostKey = ""; } };
})();
