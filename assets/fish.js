/* Data Fishing: answer questions to earn energy, then sail out and cast into a sea of data.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_FISH.student(s, H) or MBZ_FISH.host(s, H).
   The server (backend/api/fish.mjs) rolls every catch, keeps the bag and the score, and sends
   the list of fish, zones and unlocks (s.dex). This file draws the sea, the boat (with the
   pupil's own character in it), the fish and the cards, and sends casts and sales.
   Sizes are in kilobytes, and 1 MB = 1000 KB. */
(function () {
  var WW = 3950, DOCK = 170, SPEEDS = [170, 250, 340];
  // Where each zone starts, left to right (the harbour is at the far left). 5 zones since 2026-12-09.
  var ZX = [DOCK, 950, 1700, 2450, 3200], NZ = ZX.length;
  var ZNAMES = ["Coral reef", "Kelp forest", "Open sea", "Shipwreck", "Deep trench"];
  var ZCOL = [{ top: "#29c5d6", deep: "#0d7d92", bed: "#f0d9a0" }, { top: "#1fa58c", deep: "#0b5e4a", bed: "#c9b98a" }, { top: "#1e7fd0", deep: "#0b3f80", bed: "#7a8aa8" },
              { top: "#185a8c", deep: "#08263f", bed: "#4d5566" }, { top: "#123f78", deep: "#050d24", bed: "#2a2f45" }];
  function zS(z) { return z === 0 ? 0 : ZX[z]; }
  function zE(z) { return z >= NZ - 1 ? WW : ZX[z + 1]; }
  var TIER_COL = ["#cfd8dc", "#7ee081", "#4cc9f0", "#c79bff", "#ff5fd2", "#ffd166"];

  // Sizes: Data (KB, MB...) or, if the teacher picked it, Weight (g, kg, tonnes) with the same numbers (Zack, 2026-12-11)
  var UNIT = "data";
  function fmt(kb) {
    var w = UNIT === "weight", u = w ? ["g", "kg", "tonnes"] : ["KB", "MB", "GB", "TB", "PB"], i = 0;
    while (kb >= 1000 && i < u.length - 1) { kb /= 1000; i++; }
    var v = kb >= 100 || Math.abs(kb - Math.round(kb)) < 0.05 ? Math.round(kb).toLocaleString("en-GB") : kb.toFixed(1);
    return v + " " + (w && i === 2 && v === "1" ? "tonne" : u[i]);
  }
  function ofWhat() { return UNIT === "weight" ? "of fish" : "of data"; }
  // Sell points out at sea (teacher switch): a buyer near the start of each place after the reef (server: fish.mjs SELL_X)
  var SELLX = [0, ZX[1] + 70, ZX[2] + 70, ZX[3] + 70, ZX[4] + 70];
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function zoneOf(x) { for (var z = NZ - 1; z > 0; z--) if (x >= ZX[z]) return z; return 0; }

  // ---- drawing fish (each kind has its own shape and colours) --------------------------------
  // Drawn facing right, centred on 0,0, about 40 units long
  function ell(x, cx, cy, rx, ry, c) { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); }
  function tail(x, bx, h, c) { x.fillStyle = c; x.beginPath(); x.moveTo(bx + 2, 0); x.lineTo(bx - 9, -h); x.lineTo(bx - 9, h); x.closePath(); x.fill(); }
  function eye(x, ex, ey, r) { ell(x, ex, ey, r, r, "#fff"); ell(x, ex + r * 0.25, ey, r * 0.55, r * 0.55, "#111"); }
  function fishShape(x, body, belly, l, h) {
    tail(x, -l, h * 0.9, body); ell(x, 0, 0, l, h, body); x.save(); x.beginPath(); x.ellipse(0, 0, l, h, 0, 0, 7); x.clip(); ell(x, 0, h * 0.7, l, h * 0.6, belly); x.restore();
  }
  function drawFish(x, id, cx, cy, s, dir, t) {
    t = t || 0;
    x.save(); x.translate(cx, cy); x.scale(s * (dir || 1), s);
    var wob = Math.sin(t * 6) * 0.06;
    x.rotate(wob);
    if (id === 0) {   // shrimp: a pink curl with feelers
      x.strokeStyle = "#ff8fa3"; x.lineWidth = 7; x.lineCap = "round"; x.beginPath(); x.arc(0, 0, 11, Math.PI * 0.15, Math.PI * 1.3); x.stroke();
      x.strokeStyle = "#ffc2cd"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(9, -6); x.quadraticCurveTo(22, -16, 26, -4); x.stroke(); eye(x, 8, -5, 2);
    } else if (id === 1) { fishShape(x, "#9fb3c8", "#e6eef5", 16, 4.5); eye(x, 11, -1, 2); }
    else if (id === 2) { fishShape(x, "#3d6fa8", "#d7e3ef", 16, 6); x.fillStyle = "#2a4f7a"; for (var i = -8; i < 10; i += 5) x.fillRect(i, -4, 2, 2); eye(x, 11, -1.5, 2.2); }
    else if (id === 3) {   // crab
      x.strokeStyle = "#c8442b"; x.lineWidth = 2.5; x.lineCap = "round";
      for (var j = -1; j <= 1; j += 2) for (var k = 0; k < 3; k++) { x.beginPath(); x.moveTo(j * 8, 3); x.lineTo(j * (15 + k * 2), 8 + k * 3); x.stroke(); }
      for (j = -1; j <= 1; j += 2) { x.beginPath(); x.moveTo(j * 9, -3); x.lineTo(j * 16, -10); x.stroke(); ell(x, j * 17, -12, 4.5, 3.5, "#e85d3f"); }
      ell(x, 0, 0, 13, 8, "#e85d3f"); eye(x, -4, -8, 2); eye(x, 4, -8, 2);
    } else if (id === 4) {   // jellyfish
      x.strokeStyle = "rgba(220,170,255,.8)"; x.lineWidth = 1.6;
      for (j = -8; j <= 8; j += 4) { x.beginPath(); x.moveTo(j, 2); x.quadraticCurveTo(j + Math.sin(t * 4 + j) * 4, 12, j, 22); x.stroke(); }
      x.fillStyle = "rgba(199,155,255,.85)"; x.beginPath(); x.arc(0, 2, 13, Math.PI, 0); x.closePath(); x.fill(); eye(x, -4, -3, 1.8); eye(x, 4, -3, 1.8);
    } else if (id === 5) { fishShape(x, "#2f9e8f", "#e8f4ef", 18, 6); x.strokeStyle = "#1c5f56"; x.lineWidth = 1.5; for (i = -10; i < 8; i += 4) { x.beginPath(); x.moveTo(i, -6); x.lineTo(i + 3, -1); x.stroke(); } eye(x, 12, -1.5, 2.2); }
    else if (id === 6) {   // clownfish: orange with white bands
      fishShape(x, "#ff8c1a", "#ffa94d", 15, 8);
      x.save(); x.beginPath(); x.ellipse(0, 0, 15, 8, 0, 0, 7); x.clip();
      [[-7, 3], [3, 3.5]].forEach(function (b) { x.fillStyle = "#222"; x.fillRect(b[0] - 1, -9, b[1] + 2, 18); x.fillStyle = "#fff"; x.fillRect(b[0], -9, b[1], 18); });
      x.restore(); eye(x, 10, -2, 2.4);
    } else if (id === 7) {   // pufferfish: round and spiky
      x.strokeStyle = "#c9a227"; x.lineWidth = 1.8;
      for (i = 0; i < 14; i++) { var a = i / 14 * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); x.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); x.stroke(); }
      tail(x, -11, 5, "#e8c547"); ell(x, 0, 0, 12, 12, "#ffd84d"); ell(x, 0, 5, 9, 5, "#fff2b3"); eye(x, 5, -3, 2.6);
    } else if (id === 8) {   // octopus
      x.strokeStyle = "#a45cc8"; x.lineWidth = 4; x.lineCap = "round";
      for (j = -9; j <= 9; j += 6) { x.beginPath(); x.moveTo(j * 0.7, 4); x.quadraticCurveTo(j * 1.4 + Math.sin(t * 3 + j) * 3, 14, j * 1.2, 20); x.stroke(); }
      ell(x, 0, -3, 12, 11, "#b86ddc"); eye(x, -4, -2, 2.4); eye(x, 4, -2, 2.4);
    } else if (id === 9) {   // turtle
      ell(x, 14, 0, 5, 4, "#7cc46a"); ["#7cc46a"].forEach(function (c) { ell(x, 6, 8, 6, 3, c); ell(x, -7, 8, 5, 3, c); ell(x, 6, -8, 6, 3, c); });
      ell(x, 0, 0, 13, 9, "#4a8a3c"); x.strokeStyle = "#2f5e26"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-8, 0); x.lineTo(8, 0); x.moveTo(0, -8); x.lineTo(0, 8); x.stroke(); eye(x, 16, -1, 1.6);
    } else if (id === 10) { fishShape(x, "#2b5fae", "#c9daf2", 18, 5.5); x.fillStyle = "#2b5fae"; x.beginPath(); x.moveTo(16, -1.5); x.lineTo(34, 0); x.lineTo(16, 1.5); x.fill(); x.beginPath(); x.moveTo(-2, -5); x.lineTo(4, -14); x.lineTo(8, -4); x.fill(); eye(x, 12, -1.5, 2); }
    else if (id === 11) {   // manta ray
      x.fillStyle = "#2f3f5c"; x.beginPath(); x.moveTo(14, 0); x.quadraticCurveTo(0, -24, -10, -20); x.quadraticCurveTo(-4, -4, -14, 0); x.quadraticCurveTo(-4, 4, -10, 20); x.quadraticCurveTo(0, 24, 14, 0); x.fill();
      x.strokeStyle = "#2f3f5c"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-14, 0); x.lineTo(-30, 2); x.stroke(); ell(x, 2, 0, 6, 4, "#5a6d91"); eye(x, 10, -3, 1.6);
    } else if (id === 12) {   // shark
      fishShape(x, "#7d8fa3", "#eef2f6", 20, 7);
      x.fillStyle = "#7d8fa3"; x.beginPath(); x.moveTo(-4, -6); x.lineTo(2, -17); x.lineTo(6, -6); x.fill();
      x.strokeStyle = "#4a5866"; x.lineWidth = 1; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(8 + i * 2, -3); x.lineTo(8 + i * 2, 2); x.stroke(); }
      x.fillStyle = "#3a1d24"; x.beginPath(); x.moveTo(20, 1); x.lineTo(11, 3.5); x.lineTo(19, 4); x.fill();   // great white: a toothy grin
      x.fillStyle = "#fff"; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(13 + i * 2, 3.3); x.lineTo(14 + i * 2, 2); x.lineTo(15 + i * 2, 3.5); x.fill(); }
      eye(x, 14, -2, 1.7);
    } else if (id === 13) {   // anglerfish with a glowing lure
      x.strokeStyle = "#5c4a3a"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(4, -10); x.quadraticCurveTo(14, -22, 20, -12); x.stroke();
      ell(x, 20, -11, 3.5 + Math.sin(t * 5), 3.5 + Math.sin(t * 5), "#ffe066");
      tail(x, -12, 7, "#3b2f28"); ell(x, 0, 0, 14, 11, "#4a3b30");
      x.fillStyle = "#1a1210"; x.beginPath(); x.moveTo(14, 0); x.lineTo(4, 3); x.lineTo(14, 7); x.fill();
      x.fillStyle = "#fff"; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(6 + i * 3, 3); x.lineTo(7.5 + i * 3, 6); x.lineTo(9 + i * 3, 3); x.fill(); }
      eye(x, 6, -5, 2.6);
    } else if (id === 14) {   // glitch fish: a fish made of shifted blocks
      var cols = ["#ff5fd2", "#2de2e6", "#ffffff", "#7a00ff"];
      for (i = -14; i < 14; i += 4) for (j = -8; j < 8; j += 4) {
        if ((i * i) / 196 + (j * j) / 64 > 1) continue;
        var off = Math.floor(Math.sin(t * 9 + j) * 2);
        x.fillStyle = cols[(i + j + 40 + Math.floor(t * 4)) % 4]; x.fillRect(i + off, j, 4, 4);
      }
      x.fillStyle = "#2de2e6"; x.fillRect(-20, -5, 5, 10); x.fillStyle = "#111"; x.fillRect(8, -3, 2.5, 2.5);
    } else if (id === 15) {   // orca
      fishShape(x, "#16181d", "#f4f6f8", 24, 9);
      x.fillStyle = "#16181d"; x.beginPath(); x.moveTo(-4, -8); x.lineTo(-1, -24); x.lineTo(6, -8); x.fill();
      ell(x, 13, -3.5, 4.5, 2.2, "#f4f6f8"); ell(x, 16, -2, 1.4, 1.4, "#111");
    }
    // ---- more creatures (2026-12-09), each with its own movement ----
    else if (id === 16) {   // starfish: turns slowly
      x.rotate(t * 0.8 - wob); x.fillStyle = "#ff8a5c"; x.beginPath();
      for (i = 0; i < 10; i++) { var ra = i % 2 ? 6 : 15, an = i / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(an) * ra, Math.sin(an) * ra); }
      x.closePath(); x.fill(); x.fillStyle = "#ffc4a8"; for (i = 0; i < 5; i++) { an = i / 5 * Math.PI * 2 - Math.PI / 2; ell(x, Math.cos(an) * 8, Math.sin(an) * 8, 1.3, 1.3, "#ffd8c4"); }
      eye(x, -2.5, -1, 1.6); eye(x, 2.5, -1, 1.6);
    } else if (id === 17) {   // seahorse: stands up and bobs, its back fin fluttering
      x.rotate(-wob); x.translate(0, Math.sin(t * 3) * 2);
      x.strokeStyle = "#f2b632"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(2, -10); x.quadraticCurveTo(-6, 0, 0, 8); x.quadraticCurveTo(4, 16, -2, 17); x.stroke();
      x.lineWidth = 3; x.beginPath(); x.arc(-3, 16, 3.5, -0.5, Math.PI * 1.6); x.stroke();
      ell(x, 3, -12, 6, 5, "#f2b632"); x.fillStyle = "#f2b632"; x.fillRect(6, -13, 9, 3.5);
      x.fillStyle = "rgba(255,230,150,.9)"; x.beginPath(); x.moveTo(-3, -4); x.lineTo(-9 - Math.sin(t * 14) * 2, 0); x.lineTo(-4, 4); x.fill(); eye(x, 4, -13, 1.8);
    } else if (id === 18) {   // sea slug: a frilly, wiggly purple and orange slug
      x.fillStyle = "#ff9f1c";
      for (i = -12; i <= 10; i += 4) { x.beginPath(); x.arc(i, -4 + Math.sin(t * 6 + i) * 1.5, 3.2, 0, 7); x.fill(); }
      ell(x, 0, 0, 15, 5.5, "#8e44ad"); x.strokeStyle = "#fff"; x.lineWidth = 1; x.beginPath(); x.moveTo(-13, 1); x.lineTo(13, 1); x.stroke();
      x.strokeStyle = "#ff9f1c"; x.lineWidth = 2; x.lineCap = "round"; [[10, -10], [14, -9]].forEach(function (h) { x.beginPath(); x.moveTo(11, -4); x.lineTo(h[0], h[1]); x.stroke(); });
    } else if (id === 19) {   // flying fish: big wing fins that flap
      var fl = 0.4 + 0.6 * Math.abs(Math.sin(t * 9));
      x.fillStyle = "rgba(160,210,255,.85)"; x.beginPath(); x.moveTo(2, -2); x.lineTo(-10, -2 - 16 * fl); x.lineTo(-12, -1); x.fill();
      fishShape(x, "#2e86de", "#dff0ff", 15, 4.5); x.fillStyle = "rgba(200,230,255,.9)"; x.beginPath(); x.moveTo(3, 0); x.lineTo(-8, 13 * fl); x.lineTo(-10, 1); x.fill(); eye(x, 10, -1, 2);
    } else if (id === 20) {   // electric eel: a long wavy body that sparks
      x.strokeStyle = "#556b2f"; x.lineWidth = 7; x.lineCap = "round"; x.beginPath();
      for (i = -22; i <= 16; i += 2) { var ey2 = Math.sin(i / 6 + t * 7) * 3; if (i === -22) x.moveTo(i, ey2); else x.lineTo(i, ey2); } x.stroke();
      x.strokeStyle = "#c9d96f"; x.lineWidth = 2; x.stroke(); eye(x, 14, Math.sin(16 / 6 + t * 7) * 3 - 1, 1.8);
      if (Math.sin(t * 11) > 0.2) { x.strokeStyle = "#fff35c"; x.lineWidth = 1.6; [[-10, -12], [2, 12], [10, -13]].forEach(function (z) { x.beginPath(); x.moveTo(z[0], z[1] * 0.4); x.lineTo(z[0] + 3, z[1] * 0.7); x.lineTo(z[0] - 2, z[1] * 0.8); x.lineTo(z[0] + 2, z[1]); x.stroke(); }); }
    } else if (id === 21) {   // hammerhead
      fishShape(x, "#8296a8", "#eef2f6", 20, 6.5);
      x.fillStyle = "#8296a8"; x.beginPath(); x.moveTo(-3, -6); x.lineTo(2, -18); x.lineTo(7, -6); x.fill();
      rr(x, 15, -10, 6, 20, 3); x.fill(); eye(x, 18, -9, 1.7); eye(x, 18, 9, 1.7);
    } else if (id === 22) {   // blobfish: a sad pink blob that squishes
      var sq = 1 + Math.sin(t * 3) * 0.08; x.scale(sq, 2 - sq);
      tail(x, -12, 4, "#e89aa6"); ell(x, 0, 0, 14, 11, "#f4b6c2"); ell(x, 8, 3, 6, 4.5, "#e89aa6");
      eye(x, 3, -4, 1.6); eye(x, 10, -4, 1.6); x.strokeStyle = "#a4505f"; x.lineWidth = 1.2; x.beginPath(); x.arc(6, 10, 3, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    } else if (id === 23) {   // giant squid: tentacles writhe out in front
      x.strokeStyle = "#c0392b"; x.lineWidth = 2.6; x.lineCap = "round";
      for (i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(6, i * 1.5); x.quadraticCurveTo(16, i * 3 + Math.sin(t * 5 + i) * 5, 26 + Math.abs(i) * 2, i * 4 + Math.sin(t * 4 + i * 2) * 4); x.stroke(); }
      ell(x, -6, 0, 16, 7, "#e74c3c"); x.fillStyle = "#e74c3c"; x.beginPath(); x.moveTo(-20, 0); x.lineTo(-28, -8); x.lineTo(-26, 8); x.fill(); eye(x, 4, -2, 3);
    } else if (id === 24) {   // gulper eel: a huge mouth that opens and shuts, and a glowing tail
      var jaw = 0.15 + 0.45 * Math.abs(Math.sin(t * 2.5));
      x.strokeStyle = "#1d1d2b"; x.lineWidth = 3.5; x.lineCap = "round"; x.beginPath(); x.moveTo(0, 0);
      for (i = 0; i >= -30; i -= 3) x.lineTo(i, Math.sin(i / 5 + t * 5) * 2.5); x.stroke();
      ell(x, -31, Math.sin(-6 + t * 5) * 2.5, 2.2 + Math.sin(t * 6), 2.2 + Math.sin(t * 6), "#ff5fd2");
      x.fillStyle = "#2c2c40"; x.beginPath(); x.moveTo(0, 0); x.lineTo(20, -18 * jaw - 3); x.lineTo(20, -1); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(0, 2); x.lineTo(20, 18 * jaw + 4); x.lineTo(20, 2); x.closePath(); x.fill(); eye(x, 4, -3, 1.6);
    } else if (id === 25) {   // kraken: the legend of the deep, with glowing eyes
      x.scale(0.72, 0.72); x.translate(0, -6);
      x.strokeStyle = "#3d2a5c"; x.lineWidth = 5; x.lineCap = "round";
      for (i = 0; i < 8; i++) { var ka = Math.PI * (0.15 + i * 0.1); x.beginPath(); x.moveTo(Math.cos(ka) * 8, 6); x.quadraticCurveTo(Math.cos(ka) * 24 + Math.sin(t * 3 + i) * 6, 18, Math.cos(ka) * 30 + Math.sin(t * 2 + i) * 8, 30 + Math.sin(t * 4 + i) * 4); x.stroke(); }
      ell(x, 0, -6, 20, 16, "#4b3470"); ell(x, -6, -12, 6, 4, "#6c4fa0");
      var gl = 2.6 + Math.sin(t * 4) * 0.6; ell(x, -6, -3, gl + 1.5, gl + 1.5, "rgba(255,230,80,.35)"); ell(x, 8, -3, gl + 1.5, gl + 1.5, "rgba(255,230,80,.35)");
      ell(x, -6, -3, gl, gl, "#ffe066"); ell(x, 8, -3, gl, gl, "#ffe066"); ell(x, -6, -3, 0.9, 2, "#111"); ell(x, 8, -3, 0.9, 2, "#111");
    } else if (id === 26) {   // rubber duck: someone lost it in the sea
      x.rotate(-wob + Math.sin(t * 4) * 0.12);
      ell(x, -2, 4, 14, 8, "#ffd23f"); ell(x, 7, -7, 7.5, 7, "#ffd23f"); x.fillStyle = "#ff8c1a"; x.beginPath(); x.moveTo(13, -7); x.lineTo(20, -5); x.lineTo(13, -3); x.fill();
      ell(x, -4, 2, 6, 3.5, "#f5bd1f"); eye(x, 9, -9, 1.6);
    }
    // ---- round 3 (2026-12-09): a third shark and stranger creatures ----
    else if (id === 27) {   // tiger shark: dark stripes, tail sweeping
      x.rotate(Math.sin(t * 5) * 0.05);
      fishShape(x, "#7f8c7a", "#eef0e6", 20, 6.5);
      x.save(); x.beginPath(); x.ellipse(0, 0, 20, 6.5, 0, 0, 7); x.clip(); x.fillStyle = "rgba(40,45,35,.55)";
      for (i = -14; i < 10; i += 5) { x.beginPath(); x.moveTo(i, -7); x.lineTo(i + 2.5, -7); x.lineTo(i + 1, 1); x.fill(); } x.restore();
      x.fillStyle = "#7f8c7a"; x.beginPath(); x.moveTo(-4, -6); x.lineTo(1, -17); x.lineTo(6, -6); x.fill();
      x.strokeStyle = "#4a5440"; x.lineWidth = 1; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(8 + i * 2, -3); x.lineTo(8 + i * 2, 2); x.stroke(); }
      eye(x, 14, -2, 1.7);
    } else if (id === 28) {   // lionfish: stripes and spiky fins that fan out and back
      var fan = 0.7 + 0.3 * Math.sin(t * 4);
      x.strokeStyle = "#ffd6cc"; x.lineWidth = 1.3;
      for (i = 0; i < 7; i++) { var la = -Math.PI * (0.25 + i * 0.09); x.beginPath(); x.moveTo(-2 + i, -4); x.lineTo(-2 + i + Math.cos(la) * 16 * fan, -4 + Math.sin(la) * 16 * fan); x.stroke(); }
      for (i = 0; i < 4; i++) { la = Math.PI * (0.55 + i * 0.12); x.beginPath(); x.moveTo(2, 4); x.lineTo(2 + Math.cos(la) * 15 * fan, 4 + Math.sin(la) * 15 * fan); x.stroke(); }
      fishShape(x, "#d64933", "#f6d5cc", 14, 6.5);
      x.save(); x.beginPath(); x.ellipse(0, 0, 14, 6.5, 0, 0, 7); x.clip(); x.fillStyle = "#fff4ee"; for (i = -10; i < 12; i += 5) x.fillRect(i, -7, 1.8, 14); x.restore();
      eye(x, 9, -1.5, 2);
    } else if (id === 29) {   // moray eel: green and spotty, mouth opening and shutting
      var mo = Math.abs(Math.sin(t * 3)) * 0.35;
      x.strokeStyle = "#3f7d3a"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath();
      for (i = -26; i <= 6; i += 2) { var my = Math.sin(i / 7 + t * 4) * 3; if (i === -26) x.moveTo(i, my); else x.lineTo(i, my); } x.stroke();
      x.fillStyle = "#d4e157"; for (i = -22; i < 4; i += 5) ell(x, i, Math.sin(i / 7 + t * 4) * 3 + (i % 2 ? -2 : 2), 1.2, 1.2, "#d4e157");
      x.save(); x.translate(6, Math.sin(6 / 7 + t * 4) * 3);
      x.fillStyle = "#3f7d3a"; x.beginPath(); x.moveTo(0, -4.5); x.lineTo(13, -2 - mo * 8); x.lineTo(13, 0); x.lineTo(0, 0); x.fill();
      x.beginPath(); x.moveTo(0, 0); x.lineTo(13, 0.5); x.lineTo(13, 2 + mo * 8); x.lineTo(0, 4.5); x.fill();
      x.fillStyle = "#fff"; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(5 + i * 3, -1 - mo * 3); x.lineTo(6 + i * 3, 1); x.lineTo(7 + i * 3, -1 - mo * 3); x.fill(); }
      eye(x, 4, -3, 1.5); x.restore();
    } else if (id === 30) {   // sunfish: a huge flat round fish, top and bottom fins flapping in turn
      var sf = Math.sin(t * 3) * 0.3;
      x.fillStyle = "#9aa7b4";
      x.save(); x.rotate(sf); x.beginPath(); x.moveTo(-6, -10); x.lineTo(-2, -26); x.lineTo(4, -10); x.fill(); x.restore();
      x.save(); x.rotate(-sf); x.beginPath(); x.moveTo(-6, 10); x.lineTo(-2, 26); x.lineTo(4, 10); x.fill(); x.restore();
      ell(x, 0, 0, 16, 14, "#aab6c2"); x.fillStyle = "#8d99a6"; x.beginPath(); x.moveTo(-14, -8); x.quadraticCurveTo(-22, 0, -14, 8); x.fill();
      ell(x, 2, 4, 12, 7, "#c9d3dc"); eye(x, 9, -4, 2.2); ell(x, 15, 1, 1.5, 1.2, "#5d6975");
    } else if (id === 31) {   // lanternfish: a little dark fish with a row of glowing lights
      fishShape(x, "#2d3a55", "#45557a", 13, 4.5);
      var lg = 0.5 + 0.5 * Math.sin(t * 5);
      for (i = -9; i <= 7; i += 4) { ell(x, i, 2.5, 2.4, 2.4, "rgba(100,220,255," + (0.25 * lg) + ")"); ell(x, i, 2.5, 1.1, 1.1, "rgba(150,240,255," + (0.6 + 0.4 * lg) + ")"); }
      ell(x, 11, -2, 2.6, 2.6, "rgba(100,220,255," + (0.3 * lg) + ")"); eye(x, 9, -1.5, 1.8);
    } else if (id === 32) {   // barreleye: a see-through head, with green eyes that turn to look up
      fishShape(x, "#3b2e4a", "#5a4870", 16, 5.5);
      x.fillStyle = "rgba(200,240,255,.25)"; x.strokeStyle = "rgba(220,250,255,.7)"; x.lineWidth = 1;
      x.beginPath(); x.ellipse(8, -6, 9, 8, 0, Math.PI, 0); x.fill(); x.stroke();
      var look = Math.sin(t * 1.5) > 0 ? -1 : 0;
      ell(x, 6, -5 + look * 2, 2.2, 3, "#5cff8a"); ell(x, 11, -5 + look * 2, 2.2, 3, "#5cff8a"); ell(x, 6, -6 + look * 3, 1, 1, "#0b3d1a"); ell(x, 11, -6 + look * 3, 1, 1, "#0b3d1a");
      ell(x, 15, 0, 1.4, 1, "#a99bc0");
    } else if (id === 33) {   // treasure chest: the lid opens and gold shines out
      x.rotate(-wob); var lid = 0.2 + 0.5 * Math.abs(Math.sin(t * 2));
      x.fillStyle = "rgba(255,215,0," + (0.25 + lid * 0.4) + ")"; x.beginPath(); x.moveTo(-12, -6); x.lineTo(-20, -24); x.lineTo(20, -24); x.lineTo(12, -6); x.fill();
      x.fillStyle = "#ffd166"; ell(x, -4, -7, 4, 2.5, "#ffd166"); ell(x, 4, -8, 4, 2.5, "#ffc233");
      x.fillStyle = "#8a5a2b"; rr(x, -14, -6, 28, 16, 3); x.fill(); x.fillStyle = "#c9a227"; x.fillRect(-14, -1, 28, 2.5); x.fillRect(-2, -6, 4, 16);
      x.save(); x.translate(-14, -6); x.rotate(-lid); x.fillStyle = "#6b4420"; rr(x, 0, -8, 28, 8, 4); x.fill(); x.fillStyle = "#c9a227"; x.fillRect(12, -8, 4, 8); x.restore();
    } else if (id === 34) {   // leafy sea dragon: a seahorse cousin covered in waving leaves
      x.rotate(-wob);
      x.strokeStyle = "#c8b13c"; x.lineWidth = 4.5; x.lineCap = "round"; x.beginPath(); x.moveTo(14, -6); x.quadraticCurveTo(0, 2, -10, 0); x.quadraticCurveTo(-20, -2, -22, 6); x.stroke();
      ell(x, 15, -7, 4.5, 3.5, "#d8c24a"); x.fillStyle = "#d8c24a"; x.fillRect(17, -8, 8, 2.5);
      x.fillStyle = "#8bc34a";
      [[6, -2, -1], [0, 1, 1], [-8, 0, -1], [-16, 0, 1], [-4, 1, -1], [10, -4, 1]].forEach(function (L, k) {
        var wv = Math.sin(t * 3 + k) * 0.35; x.save(); x.translate(L[0], L[1]); x.rotate(L[2] * (0.9 + wv)); x.beginPath(); x.ellipse(0, -7, 2.6, 6.5, 0, 0, 7); x.fill(); x.restore(); });
      eye(x, 16, -8, 1.5);
    }
    x.restore();
  }
  // A small picture of a fish, as an <canvas> data URL (for the catch card and the fish book)
  var picCache = {};
  function fishPic(id, hidden) {
    var key = id + (hidden ? "h" : "");
    if (picCache[key]) return picCache[key];
    var c = document.createElement("canvas"); c.width = 120; c.height = 90;
    var x = c.getContext("2d");
    drawFish(x, id, 62, 45, 2, 1, 0.3);
    if (hidden) { x.globalCompositeOperation = "source-in"; x.fillStyle = "rgba(160,180,200,.55)"; x.fillRect(0, 0, 120, 90); }
    return (picCache[key] = c.toDataURL());
  }

  // ---- people ------------------------------------------------------------------------
  var imgs = {};
  var GUEST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="#c9d3d1"/><path fill="#7d8b88" d="M5 3h6v1h1v5h-1v1h-1v1H6v-1H5V9H4V4h1z"/></svg>';
  function plain(c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" rx="3" fill="' + c + '"/><path fill="#111" d="M5 6h2v2H5zM9 6h2v2H9zM6 11h4v1H6z"/></svg>'; }
  // The player's profile picture (the head from the character creator, drawn by the shared avatar.js)
  function spriteFor(p) {
    var key = p.look === "guest" ? "guest" : p.look ? JSON.stringify(p.look) : "c" + (p.nick || "");
    if (imgs[key]) return imgs[key];
    var A = window.MBZA, svg = p.look && p.look !== "guest" && A ? A.svg(A.CROP.head, p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" ')
      : p.look === "guest" ? GUEST : plain(["#ff6b6b", "#ffd166", "#06d6a0", "#4cc9f0", "#b388eb", "#ff9f1c"][hash(p.nick || "") % 6]);
    var im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    return (imgs[key] = im);
  }
  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A boat on the sea with a fishing line and a fish below">' +
      '<rect x="0" y="70" width="200" height="90" rx="10" fill="#1e7fd0"/><path d="M0 74q25-10 50 0t50 0 50 0 50 0" fill="none" stroke="#e8f5ff" stroke-width="4"/>' +
      '<path d="M40 60h70l-10 18H52z" fill="#c8813b" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>' +
      '<g shape-rendering="crispEdges"><rect x="66" y="36" width="16" height="14" fill="#f2c9a0"/><rect x="64" y="32" width="20" height="6" fill="#5a3b22"/><rect x="70" y="42" width="2" height="2" fill="#111"/><rect x="76" y="42" width="2" height="2" fill="#111"/><rect x="64" y="50" width="20" height="10" fill="#ff6b6b"/></g>' +
      '<path d="M84 50l50-30" stroke="#5a3b22" stroke-width="3"/><path d="M134 20v100" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 3"/>' +
      '<g transform="translate(126 128)"><path d="M14 0l-9-7v14z" fill="#ff8c1a"/><ellipse cx="0" cy="0" rx="14" ry="8" fill="#ff8c1a"/><rect x="-5" y="-8" width="4" height="16" fill="#fff"/><circle cx="-10" cy="-2" r="2" fill="#111"/></g></svg>';
  }
  var ICO = {
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9h14l-1.5 11h-11z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/></svg>',
    bigleft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    cast: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20L18 4"/><path d="M18 4v12"/><circle cx="18" cy="18" r="2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v13"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }

  // ---- the fishing game itself (one per page) ------------------------------------------
  var F = null, keys = { l: false, r: false }, view = "play";
  var calm = document.documentElement.getAttribute("data-motion") === "reduce";   // the site's Reduce motion setting, not the computer's (see fx.js)
  function start(s, H) {
    var me = s.me || {};
    F = { H: H, dex: s.dex, me: { x: Math.max(DOCK - 2, me.x == null ? DOCK : me.x), face: 1, vx: 0 }, gear: me.gear || { bag: 64000, rod: 0, boat: 0, zone: 0 },
          energy: me.energy || 0, bag: me.bag || 0, sold: me.sold || 0, casts: me.casts || 0, book: me.book || {}, sprite: spriteFor(me),
          others: {}, line: null, splash: [], bookSeen: Object.assign({}, me.book || {}), msg: "", msgUntil: 0, busy: false, raf: 0, last: 0, time: 0, seenNews: {}, selling: false, sentX: null, fishes: [],
          wallet: me.wallet || 0, owned: me.owned || [], all: !!me.all, zoom: 1, startX: me.x || 0,
          sea: s.sea || [], off: s.offset || 0, seenSea: {}, biteSeen: me.bite ? me.bite.at : 0, sharkUntil: 0, chomp: 0 };
    // Events already going on when the page opens don't get a banner again
    F.sea.forEach(function (e) { F.seenSea[e.k + e.at] = 1; });
    // Fish swimming in the sea, just for show
    var R = rng("sea");
    // Fish swimming about: only kinds that can really be caught in that part of the sea, and they stay there
    for (var i = 0; i < 12 * NZ; i++) { var z = i % NZ, a = zoneL(z), b = zoneR(z); F.fishes.push({ z: z, a: a, b: b, x: a + R() * (b - a), d: 0.35 + R() * 0.55, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 20), id: pickDeco(z, R) }); }
    F.raf = requestAnimationFrame(frame);
  }
  function zoneL(z) { return z === 0 ? DOCK + 40 : ZX[z] + 15; }
  function zoneR(z) { return z >= NZ - 1 ? WW - 20 : ZX[z + 1] - 15; }
  // A fish for the scenery, as likely as it is to bite there (from the server's own table, dex.bites)
  function pickDeco(z, R) {
    var b = (F && F.dex && F.dex.bites && F.dex.bites[z]) || { 0: 1, 1: 1, 2: 1 }, ids = Object.keys(b), tot = 0, r;
    ids.forEach(function (k) { tot += b[k]; }); r = R() * tot;
    for (var j = 0; j < ids.length; j++) { r -= b[ids[j]]; if (r < 0) return Number(ids[j]); }
    return Number(ids[0]);
  }
  function say(t, ms) { if (F) { F.msg = t; F.msgUntil = Date.now() + (ms || 2000); } }
  function stop() { clearInterval(stClock); if (F) cancelAnimationFrame(F.raf); F = null; keys.l = keys.r = false; busy = false; shownN = -1; }
  function lim() { return DOCK + 25; }
  // Sea events (frenzy, lucky tide, shark): times are the server's, so add the clock offset
  function seaNow() { return Date.now() + ((F && F.off) || 0); }
  function seaOn(k) { var t = seaNow(); return !!F && (F.sea || []).some(function (e) { return e.k === k && e.at <= t && t < e.until; }); }
  function costOf(z) { var c = zones()[z].cost; return seaOn("frenzy") ? Math.ceil(c / 2) : c; }
  function toast(html, ms) {
    var el = F && F.H.root.querySelector("#f-toast"); if (!el) return;
    el.innerHTML = html; el.hidden = false; if (window.MBZFX) MBZFX.bump(el, "fx-pop", 600);
    clearTimeout(F.toastT); F.toastT = setTimeout(function () { if (el) el.hidden = true; }, ms || 4500);
  }
  function zones() { return (F && F.dex && F.dex.zones) || ZNAMES.map(function (n) { return { name: n, cost: 4, need: 0 }; }); }

  function frame(ts) {
    if (!F) return;
    var dt = Math.min(1 / 30, F.last ? (ts - F.last) / 1000 : 0); F.last = ts; F.time += dt;
    var cv = F.H.root.querySelector("#f-cv");
    if (cv) { step(dt); paint(cv); holdTick(ts); }
    F.raf = requestAnimationFrame(frame);
  }
  function step(dt) {
    var p = F.me, lim = DOCK + 25, maxX = zE(F.gear.zone) - 40;
    var want = F.line ? 0 : ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * SPEEDS[F.gear.boat || 0];
    p.vx += (want - p.vx) * Math.min(1, dt * 6);
    if (want) p.face = want > 0 ? 1 : -1;
    var nx = Math.max(DOCK - 2, Math.min(maxX, p.x + p.vx * dt));   // the boat stops beside the dock
    if (nx >= maxX && want > 0 && !F.lockSaid) { F.lockSaid = true; var z = zones()[F.gear.zone + 1]; if (z) say("Locked: buy " + z.name + " in the beach shop (" + fmt(z.need) + ").", 2600); }
    if (nx < maxX - 30) F.lockSaid = false;
    p.x = nx;
    // At the dock: sell everything in the bag
    // At the harbour: the Hold to sell and Hold to open shop buttons appear (selling is no longer automatic)
    harbourButtons();
    guide();
    F.fishes.forEach(function (f) { f.x += f.v * dt; if ((f.x < f.a && f.v < 0) || (f.x > f.b && f.v > 0)) f.v = -f.v; });
    if (F.line) { F.line.t += dt; }
  }

  // Cast (Space or the Cast button): uses energy, the server picks the fish
  function cast() {
    if (!F || F.busy || F.line) return;
    var p = F.me;
    if (p.x < lim()) { say("Sail out a little to fish. On the beach, hold Sell or Shop.", 1800); return; }
    var z = zoneOf(p.x), Z = zones()[z];
    if (F.energy < costOf(z)) { empty(costOf(z)); return; }
    if (F.bag >= F.gear.bag) { fullPop(true); return; }
    F.busy = true; F.line = { t: 0, z: z, got: null };
    hideCard();
    F.H.call("/game/cast", { code: F.H.poll.code, n: F.casts, zone: z, x: Math.round(p.x) }).then(function (r) {
      if (!F) return;
      if (r._status !== 200) {
        F.busy = false; F.line = null;
        if (r.error === "no_energy") empty(costOf(z));
        else if (r.error === "locked") say("That zone is still locked.");
        else if (r.error === "already_cast" && F.H.poll.last && F.H.poll.last.me) { F.casts = F.H.poll.last.me.casts; say("Try that again."); }
        else if (r.error === "too_late") say("Time's up!");
        return;
      }
      r.before = F.bag; r.cap = F.gear.bag;
      F.casts = r.casts; F.energy = r.energy; F.bag = r.bag; F.sold = r.sold; F.sentX = p.x;
      if (r.kept === "bag_full") F.lostFull = r.bag || 1;
      if (r.got) F.fullAt = 0;
      if (!r.bottle) { r.isNew = F.book[r.f] == null; F.book[r.f] = Math.max(F.book[r.f] || 0, r.size); }
      // Let the bobber sit a moment, then the fish comes up
      var wait = Math.max(0, (calm ? 0.2 : 0.9) - F.line.t);
      // Epic, Bonus and Legendary catches fight on the line first
      // Legendary (the orca and the kraken) fight longest: the sea goes dark and shakes, then it rises in golden light
      var legend = !r.bottle && r.tier >= 5, fight = !r.bottle && r.tier >= 3 && !calm ? (legend ? 2.8 : 1.4) : 0;
      if (fight) say(legend ? "Something ENORMOUS is on the line! Hold on..." : "It's a big one! Reeling in...", fight * 1000 + 300);
      if (legend && !calm) F.shakeUntil = Date.now() + fight * 1000;
      setTimeout(function () { if (!F) return; F.line.got = r; F.line.t = 0; F.line.fight = fight; F.line.legend = legend && !calm; setTimeout(function () { if (!F) return; F.line = null; F.busy = false; showCard(r); hud(); if (F.popLater) { F.popLater = false; setTimeout(function () { if (F) fullPop(false); }, 1800); } }, (calm ? 100 : legend ? 1300 : 650) + fight * 1000); }, wait * 1000);
      hud();
    }).catch(function () { if (F) { F.busy = false; F.line = null; } });
  }
  function empty(cost) {
    if (F.energy <= 0) { hud(); nudge(); return; }
    say("Not enough energy to cast here (" + cost + " needed). Answer a question, or fish nearer the beach.", 2600); nudge();
  }
  // Hold to sell / hold to open the shop: the button's border fills clockwise while it's held (Zack, 2026-12-09)
  var HOLD_MS = 700;
  // How full the bag is: "nearly" from 75%, "full" when it is full or the last fish didn't fit (Zack, 2026-12-10:
  // pupils didn't know to go back, so a pop-up and a big arrow point them to the dock)
  function bagState() {
    var r = F.gear.bag ? F.bag / F.gear.bag : 0, st = F.bag > 0 && (r >= 1 || (F.lostFull && F.bag >= F.lostFull)) ? "full" : r >= 0.75 ? "nearly" : "";
    var t = F.H.root.querySelector(".f-bag"); if (t && t.getAttribute("data-st") !== st) t.setAttribute("data-st", st);
    if (st === "full" && F.bagSt !== "full") { if (F.busy) F.popLater = true; else fullPop(false); }   // after the catch card has had a moment
    F.bagSt = st;
  }
  function fullPop(again, title, text) {
    var el = F.H.root.querySelector("#f-full"); if (!el) return;
    if (again && !el.hidden) return;
    el.querySelector("b").textContent = title || "Your bag is full!";
    el.querySelector("span:last-child").textContent = text || (F.sellPts ? "Sail to a fish buyer and sell your fish for gems to make room." : "Sail back to the beach and sell your fish for gems to make room.");
    el.classList.toggle("f-full-low", !!title);
    if (!title) hideCard();
    el.hidden = false;
    // Round 2 (Zack: "not clear this links to the bag"): the message hangs from the "Your catch" box, pointing at the bag
    var cb = F.H.root.querySelector(".f-catch .f-bag"), op = el.offsetParent;
    if (cb && op) {
      var r = cb.getBoundingClientRect(), o = op.getBoundingClientRect(), z = parseFloat(getComputedStyle(op).zoom) || 1;
      el.classList.add("f-full-at"); el.style.left = Math.max(8, (r.left + r.width / 2 - o.left) / z) + "px"; el.style.top = "10px";
    }
    if (window.MBZFX) MBZFX.bump(el, "fx-pop", 600);
    clearTimeout(F.fullT); F.fullT = setTimeout(function () { el.hidden = true; }, 4200);
  }
  // A step-by-step tutorial over the sea (Zack, 2026-12-10). Each step goes away once it's done, and after the last one
  // the line disappears: "the rest is up to them". Progress is kept in this browser for this game code.
  // Steps 4-6 make pupils buy these first, in order (the shop locks everything else): a new place, a bigger bag, a better rod.
  var TUT_STEPS = 6;
  function tutKey() { return "mbz-fish-tut:" + F.H.poll.code + ":" + (F.me.nick || ""); }
  function tutLoad() { try { return Number(localStorage.getItem(tutKey())) || 0; } catch (e) { return 0; } }
  function tutSave() { try { localStorage.setItem(tutKey(), String(F.tut)); } catch (e) {} }
  // The shop item the tutorial wants bought now (an index into dex.unlocks), or -1
  function tutTarget() {
    if (!F || F.all || F.tut >= TUT_STEPS || !F.dex || !F.dex.unlocks) return -1;
    var U = F.dex.unlocks, want = [function (u) { return u.kind === "zone"; }, function (u) { return u.kind === "bag" && u.need; }, function (u) { return u.kind === "rod" && u.need; }];
    for (var w = Math.max(0, F.tut - 3); w < 3; w++) { var i = -1; for (var j = 0; j < U.length; j++) if (want[w](U[j])) { i = j; break; } if (i >= 0 && better(U[i])) return i; }
    return -1;
  }
  function tutDone(g) {
    var cap = F.gear.bag || 1;
    return [
      function () { return F.casts > 0 && F.moved; },
      function () { return F.bagSt === "full" || F.bag >= 0.9 * cap || F.soldOnce; },
      function () { return F.soldOnce; },
      function () { return F.gear.zone >= 1; },
      function () { return F.gear.bag > 4000; },
      function () { return F.gear.rod > 0; },
    ][g]();
  }
  function tutText(g) {
    var U = (F.dex && F.dex.unlocks) || [], ti = tutTarget(), item = ti >= 0 ? U[ti] : null, need = item ? item.need - F.wallet : 0;
    var buy = function (what) { return need > 0 ? "Catch and sell <b>" + fmt(need) + "</b> more, then buy " + what + " in the shop" : atHarbour() ? "Hold <b>Shop</b> and buy " + what : "Sail <b>left</b> to the beach and buy " + what + " in the shop"; };
    return [
      "Press <b>Space</b> to cast. Sail with the <b>arrow keys</b> or <b>A</b> and <b>D</b>",
      "Keep fishing until your bag is full",
      atHarbour() || atSell() ? "Hold <b>Sell</b> to sell your fish to the fish buyer" : F.sellPts ? "Sail to a <b>fish buyer</b> (on the beach, or at the start of each place) and sell your fish" : "Sail <b>left</b> to the beach and sell your fish",
      buy("the <b>Kelp forest</b>, a new place to fish"),
      buy("a <b>bigger bag</b>"),
      buy("a <b>better rod</b> (rarer fish bite)"),
    ][g];
  }
  function guide() {
    var el = F.H.root.querySelector("#f-next"), go = F.H.root.querySelector("#f-goback"); if (!el) return;
    var port = atHarbour() || atSell();
    if (Math.abs(F.me.x - F.startX) > 40) F.moved = true;
    var show = F.bagSt === "full" && !port;
    if (go && go.hidden === show) go.hidden = !show;
    if (F.tut == null) F.tut = tutLoad();
    if (F.all) { if (!el.hidden) el.hidden = true; return; }
    // Tick off finished steps (several can finish at once, e.g. after a reload)
    var was = F.tut;
    while (F.tut < TUT_STEPS && tutDone(F.tut)) F.tut++;
    if (F.tut !== was) {
      tutSave();
      if (window.MBZFX) { MBZFX.sparkle(el, 10); MBZFX.bump(el, "fx-pop", 500); }
      if (F.tut >= TUT_STEPS) { el.setAttribute("data-k", "end"); el.innerHTML = '<span class="f-nextl">Done</span><span>That\'s the basics! The rest is up to you.</span>'; clearTimeout(F.tutT); F.tutT = setTimeout(function () { if (el) el.hidden = true; }, 4500); return; }
    }
    if (F.tut >= TUT_STEPS) return;
    var t = tutText(F.tut), k = F.tut + "|" + t;
    if (el.getAttribute("data-k") !== k) { el.setAttribute("data-k", k); el.innerHTML = '<span class="f-nextl">Step ' + (F.tut + 1) + " of " + TUT_STEPS + "</span><span>" + t + "</span>"; }
    if (el.hidden) el.hidden = false;
  }
  function harbourButtons() {
    var w = F.H.root.querySelector("#f-harbour"); if (!w) return;
    var here = (atHarbour() || atSell()) && !F.line, beach = atHarbour();
    // The sell button now always shows (it fills up with the bag); away from a buyer it just says where to go
    if (w.hidden !== !!F.line) w.hidden = !!F.line;
    w.classList.toggle("f-away", !here);
    var shb = w.querySelector("#f-shopb"); if (shb && shb.hidden === beach) shb.hidden = !beach;
    if (!here && F.hold) holdEnd(F.hold.kind);
    var full = F.bag > 0 && F.bag >= F.gear.bag * 0.999;
    var sb = w.querySelector("#f-sellb"), v = !here ? (full ? "Bag full! Sail to a fish buyer" : "Sell at a fish buyer") : full ? "Bag full! Hold to sell now" : F.bag > 0 ? "Hold to sell your fish (" + fmt(F.bag) + ")" : "Nothing to sell yet";
    // Round 3 (Zack 2026-12-12): the button fills up as the bag fills, so it clearly goes with the bag
    var pc = Math.max(0, Math.min(100, F.gear.bag ? F.bag / F.gear.bag * 100 : 0)).toFixed(1) + "%";
    if (sb.style.getPropertyValue("--fill") !== pc) sb.style.setProperty("--fill", pc);
    sb.classList.toggle("f-sellnow", full);
    var lab = sb.querySelector("b"); if (lab.textContent !== v) lab.textContent = v;
    sb.setAttribute("aria-disabled", here && F.bag > 0 && !F.selling ? "false" : "true");
  }
  function holdStart(kind) {
    if (!F || F.hold || !(kind === "sell" ? atHarbour() || atSell() : atHarbour())) return;
    if (kind === "sell" && (F.bag <= 0 || F.selling)) { say(F.bag > 0 ? "Selling..." : "Your bag is empty. Go and catch some fish!", 1600); return; }
    F.hold = { kind: kind, t0: performance.now() };
  }
  function holdEnd(kind) { if (F && F.hold && (!kind || F.hold.kind === kind)) { ring(F.hold.kind, 0); F.hold = null; } }
  function ring(kind, v) { var b = F && F.H.root.querySelector(kind === "sell" ? "#f-sellb" : "#f-shopb"); if (b) b.style.setProperty("--p", v); }
  function holdTick(ts) {
    if (!F.hold) return;
    var pr = Math.min(1, (performance.now() - F.hold.t0) / HOLD_MS); ring(F.hold.kind, pr);
    if (pr >= 1) { var k = F.hold.kind; F.hold = null; setTimeout(function () { ring(k, 0); }, 150); if (k === "sell") sell(); else panel("shop"); }
  }
  function sell() {
    F.selling = true;
    var was = F.bag;
    F.H.call("/game/sell", { code: F.H.poll.code, x: Math.round(F.me.x) }).then(function (r) {
      if (!F) return;
      F.selling = false;
      if (r._status !== 200) return;
      F.soldOnce = true;
      F.bag = 0; F.sold = r.total; if (r.wallet != null) F.wallet = r.wallet; F.lostFull = false;
      toast("<b>Sold " + fmt(r.sold || was) + " of fish for " + gemsTxt(r.sold || was) + "!</b> Spend gems in the shop.", 3000);
      var sb = F.H.root.querySelector("#f-sellb"), bank = F.H.root.querySelector(".f-bank");
      if (window.MBZFX && sb && bank) MBZFX.fly(sb, bank, '<span class="f-coin mf-fcoin"></span>', { n: 6, ms: 700, stagger: 70 });
      var cv = F.H.root.querySelector("#f-cv") || F.H.root.querySelector("canvas");
      if (window.MBZFX && cv) { MBZFX.stamp("Sold!", MBZFX.at(cv, -0.15), "mf-gold mf-small", 1100); MBZFX.sparkle(MBZFX.at(cv, -0.15), 10); }
      hud(); if (shopOpen()) panel("shop");
    }).catch(function () { if (F) F.selling = false; });
  }
  function bought(name) {
    toast("<b>Bought!</b> " + F.H.esc(name));
    var cv = F.H.root.querySelector("#f-cv");
    if (window.MBZFX && cv) MBZFX.sparkle(MBZFX.at(cv, -0.3), 14);
  }
  function nudge() { var q = F && F.H.root.querySelector(".c-q"); if (q) { q.classList.remove("c-nudge"); void q.offsetWidth; q.classList.add("c-nudge"); } }

  // The card for each catch, over the sea
  var BOTTLE_SVG = '<svg viewBox="0 0 64 48" width="96" height="72" aria-hidden="true"><g transform="rotate(-20 32 24)"><rect x="14" y="16" width="32" height="18" rx="8" fill="#7fd4a8" opacity=".9"/><rect x="44" y="20" width="10" height="10" rx="2" fill="#7fd4a8"/><rect x="53" y="21" width="5" height="8" rx="1" fill="#a0522d"/><rect x="20" y="20" width="18" height="10" rx="2" fill="#fff6d5"/><path d="M23 24h12M23 27h8" stroke="#8a6d3b" stroke-width="1.5"/></g></svg>';
  function showCard(r) {
    var el = F.H.root.querySelector("#f-card"); if (!el) return;
    if (r.bottle) {
      el.className = "f-card f-t1";
      el.innerHTML = BOTTLE_SVG + '<div><span class="f-tier" style="color:#7ee081">Lucky find</span><b class="g-big">Message in a bottle</b><b class="f-size tabnum">+' + r.got + ' energy</b><span class="gm g-small">It says: "Free energy! Keep fishing."</span></div>';
      el.hidden = false; clearTimeout(F.cardT); F.cardT = setTimeout(hideCard, 3000);
      var bar = F.H.root.querySelector(".c-bar"); if (window.MBZFX && bar) MBZFX.fly(el, bar, '<span class="mf-bolt">' + ICO.bolt + "</span>", { n: 3, ms: 620, stagger: 90 });
      return;
    }
    var tiers = (F.dex && F.dex.tiers) || [], note = { bag: "Added to your bag.", sold: "Too big for any bag, so it's sold straight away!",
      too_big: "Too big for your " + fmt(F.gear.bag) + " bag, so it got away!",
      bag_full: "No room left in your bag, so it got away!" }[r.kept];
    var lost = r.kept === "too_big" || r.kept === "bag_full";
    el.className = "f-card f-t" + r.tier + (lost ? " f-lost" : "");
    el.innerHTML = '<img src="' + fishPic(r.f) + '" alt="">' + '<div><span class="f-tier" style="color:' + TIER_COL[r.tier] + '">' + F.H.esc(tiers[r.tier] || "") + "</span>" +
      '<b class="g-big">' + F.H.esc(r.name) + '</b><b class="f-size tabnum">' + fmt(r.size) + '</b><span class="gm g-small">' + note + "</span></div>";
    el.hidden = lost;   // a fish that won't fit gets the big "It won't fit!" message instead, so only one thing pops up
    clearTimeout(F.cardT); F.cardT = setTimeout(hideCard, r.tier >= 3 ? 4200 : 2600);
    if (F.maths) mathsSum(r);
    // It won't fit (Zack, 2026-12-11): the fish bounces off the boat, the bag shakes red and a big message says what to do
    if (r.kept === "too_big" || r.kept === "bag_full") {
      F.bounce = { f: r.f, t0: Date.now(), face: F.me.face };
      var bt = F.H.root.querySelector(".f-bag"); if (bt) { bt.classList.remove("f-shake"); void bt.offsetWidth; bt.classList.add("f-shake"); }
      var nm = "This " + fmt(r.size) + " " + (r.name || "fish") + " got away. ";
      if (r.kept === "too_big") fullPop(false, "Too big for your bag!", nm + "It is bigger than your whole " + fmt(F.gear.bag) + " bag. Get a bigger bag in the shop.");
      else fullPop(false, "It won't fit!", nm + (F.sellPts ? "Bag full: sail to a fish buyer and sell, or get a bigger bag." : "Bag full: sail back to the beach and sell, or get a bigger bag."));
    }
    // Rare catches: a glow, a big stamp and a ripple across the sea. New kinds: a note about the fish book
    var FX = window.MBZFX, cv = F.H.root.querySelector("canvas");
    if (FX && cv && r.tier >= 5) { FX.banner("LEGENDARY!", cv, "You caught " + (r.name || "a legend") + "!"); FX.confetti(120); setTimeout(function () { FX.confetti(80); }, 700); }
    if (FX && cv && r.tier >= 3 && r.kept !== "too_big" && r.kept !== "bag_full") {
      FX.bump(el, "fx-rare", 2600);
      FX.stamp(F.H.esc(String(tiers[r.tier] || "Rare")).toUpperCase() + "!", FX.at(cv, 0.15), r.tier >= 5 ? "mf-gold" : "mf-pink", 2000);
      FX.ring(cv, TIER_COL[r.tier], 160); setTimeout(function () { FX.ring(cv, TIER_COL[r.tier], 260); }, 220);
      FX.sparkle(el, 14);
    }
    if (FX && cv && r.isNew && r.kept !== "too_big") setTimeout(function () { FX.float(FX.at(cv, 0.35), "New in your Fish book!"); }, 700);
  }
  // "Show the maths" (teacher switch, Zack 2026-12-11): a quick sum by the bag for about a second, never in the way
  function mathsSum(r) {
    var el = F.H.root.querySelector("#f-sum"); if (!el || r.before == null) return;
    var t = r.kept === "bag" ? fmt(r.before) + " + " + fmt(r.size) + " = <b>" + fmt(r.bag) + "</b> <i>(" + fmt(Math.max(0, r.cap - r.bag)) + " left)</i>" :
      r.kept === "too_big" ? fmt(r.size) + " &gt; <b>" + fmt(r.cap) + "</b> bag" :
      r.kept === "bag_full" ? fmt(r.size) + " &gt; <b>" + fmt(Math.max(0, r.cap - r.before)) + "</b> space left" : "";
    if (!t) return;
    el.innerHTML = t; el.className = "f-sum" + (r.kept === "bag" ? "" : " f-sumno"); el.hidden = false;
    clearTimeout(F.sumT); F.sumT = setTimeout(function () { el.hidden = true; }, 1300);
  }
  function hideCard() { var el = F && F.H.root.querySelector("#f-card"); if (el) el.hidden = true; }

  // ---- drawing the sea ---------------------------------------------------------------------
  function paint(cv) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var vw = Math.min(WW, Math.min(520, Math.max(300, cw * 0.7)) / (F.zoom || 1)), k = cw / vw, vh = ch / k, x = cv.getContext("2d"), p = F.me, t = F.time, now = Date.now();
    var cx = Math.max(0, Math.min(WW - vw, p.x - vw / 2));
    F.cx = F.cx == null ? cx : F.cx + (cx - F.cx) * 0.12; cx = F.cx;
    var sea = vh * 0.36; F.seaY = sea;   // the water line, from the top (the sea bed sits low, so most of the view is sky, boat and water: Zack 2026-12-11)
    var shk = F.shakeUntil > now && !calm ? 3 * dpr * Math.min(1, (F.shakeUntil - now) / 600 + 0.3) : 0;
    x.setTransform(dpr * k, 0, 0, dpr * k, -dpr * k * cx + (Math.random() - 0.5) * shk * 2, (Math.random() - 0.5) * shk * 2);
    // Sky
    var g = x.createLinearGradient(0, 0, 0, sea); g.addColorStop(0, "#8fd3ff"); g.addColorStop(1, "#d9f2ff");
    x.fillStyle = g; x.fillRect(cx, 0, vw, sea);
    x.fillStyle = "rgba(255,255,255,.85)";
    for (var c = Math.floor(cx * 0.4 / 260) - 1; c < (cx * 0.4 + vw) / 260 + 1; c++) { var R = rng("c" + c), ccx = c * 260 + R() * 120 + cx * 0.6, ccy = 10 + R() * sea * 0.4;
      [[0, 0, 12], [14, 3, 15], [30, 0, 11]].forEach(function (b) { x.beginPath(); x.arc(ccx + b[0], ccy + b[1], b[2], 0, 7); x.fill(); }); }
    // Water: each zone darker and deeper than the one before
    for (var z = 0; z < NZ; z++) {
      var x0 = zS(z), x1 = zE(z);
      if (x1 < cx || x0 > cx + vw) continue;
      var wg = x.createLinearGradient(0, sea, 0, vh); wg.addColorStop(0, ZCOL[z].top); wg.addColorStop(1, ZCOL[z].deep);
      x.fillStyle = wg; x.fillRect(x0, sea, x1 - x0, vh - sea);
      if (z > F.gear.zone) { x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(x0, sea, x1 - x0, vh - sea); }
    }
    // Sea bed, deeper further out
    x.fillStyle = ZCOL[0].bed; x.beginPath(); x.moveTo(cx - 10, vh + 2);
    for (var bx = Math.floor(cx / 20) * 20 - 20; bx <= cx + vw + 20; bx += 20) x.lineTo(bx, bedY(bx, sea, vh));
    x.lineTo(cx + vw + 10, vh + 2); x.closePath();
    var bg = x.createLinearGradient(cx, 0, cx + vw, 0); bg.addColorStop(0, ZCOL[zoneOf(cx)].bed); bg.addColorStop(1, ZCOL[zoneOf(cx + vw)].bed);
    x.fillStyle = bg; x.fill();
    // Coral and weed on the reef
    for (var q = Math.floor(cx / 70); q < (cx + vw) / 70 + 1; q++) {
      var qx = q * 70 + rng("q" + q)() * 40; if (qx < DOCK || qx > ZX[1]) continue;
      var qy = bedY(qx, sea, vh), col = ["#ff7aa2", "#ffb347", "#9b6bff", "#43d18b"][q % 4];
      x.strokeStyle = col; x.lineWidth = 4; x.lineCap = "round";
      x.beginPath(); x.moveTo(qx, qy); x.lineTo(qx, qy - 22); x.moveTo(qx, qy - 10); x.lineTo(qx - 8, qy - 20); x.moveTo(qx, qy - 14); x.lineTo(qx + 7, qy - 26); x.stroke();
    }
    // Kelp forest: tall swaying kelp
    for (q = Math.floor(cx / 46); q < (cx + vw) / 46 + 1; q++) {
      var kx = q * 46 + rng("k" + q)() * 30; if (kx < ZX[1] + 20 || kx > ZX[2] - 60) continue;
      var ky = bedY(kx, sea, vh), kh = (ky - sea) * (0.55 + rng("kh" + q)() * 0.35), sw2 = calm ? 0 : Math.sin(t * 1.3 + q) * 8;
      x.strokeStyle = q % 2 ? "#2e8b57" : "#3cb371"; x.lineWidth = 5; x.lineCap = "round";
      x.beginPath(); x.moveTo(kx, ky); x.quadraticCurveTo(kx + sw2, ky - kh / 2, kx + sw2 * 1.6, ky - kh); x.stroke();
      x.fillStyle = "#3cb371"; for (var lf = 1; lf < 5; lf++) { var lt = lf / 5, lx = kx + sw2 * 1.6 * lt * lt, ly = ky - kh * lt; x.beginPath(); x.ellipse(lx + (lf % 2 ? 6 : -6), ly, 7, 3, lf % 2 ? 0.5 : -0.5, 0, 7); x.fill(); }
    }
    // Shipwreck: a sunken ship on the sea bed, with barrels and a treasure glint
    var wx0 = ZX[3] + 260;
    if (wx0 > cx - 260 && wx0 < cx + vw + 60) {
      var wy0 = bedY(wx0, sea, vh);
      x.save(); x.translate(wx0, wy0 + 4); x.rotate(-0.12);
      x.fillStyle = "#5b3a24"; x.beginPath(); x.moveTo(-110, -30); x.lineTo(110, -38); x.lineTo(84, 6); x.lineTo(-90, 6); x.closePath(); x.fill();
      x.strokeStyle = "#3d2616"; x.lineWidth = 2; for (var pl = -24; pl < 6; pl += 9) { x.beginPath(); x.moveTo(-100, pl); x.lineTo(100, pl - 5); x.stroke(); }
      x.fillStyle = "#1c120a"; [[-50, -16], [-10, -18], [30, -20]].forEach(function (h) { x.beginPath(); x.arc(h[0], h[1], 5, 0, 7); x.fill(); });
      x.fillStyle = "#4a2f1d"; x.fillRect(-8, -110, 7, 76); x.save(); x.rotate(0.5); x.fillRect(30, -100, 5, 52); x.restore();
      x.fillStyle = "rgba(220,220,200,.35)"; x.beginPath(); x.moveTo(-1, -104); x.lineTo(40, -80); x.lineTo(-1, -50); x.fill();
      x.restore();
      x.fillStyle = "#6b4420"; rr(x, wx0 + 120, wy0 - 14, 14, 16, 3); x.fill(); rr(x, wx0 - 150, wy0 - 12, 14, 16, 3); x.fill();
      if (!calm && Math.sin(t * 2) > 0.7) { x.fillStyle = "#ffe066"; x.beginPath(); x.arc(wx0 + 60, wy0 - 30, 2 + Math.sin(t * 9), 0, 7); x.fill(); }
    }
    // Deep trench: glowing specks in the dark
    if (cx + vw > ZX[4]) for (q = 0; q < 40; q++) {
      var R3 = rng("d" + q), dx = ZX[4] + R3() * (WW - ZX[4]); if (dx < cx || dx > cx + vw) continue;
      var dy = sea + (vh - sea) * (0.3 + R3() * 0.6), gl = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + R3()) + q));
      x.fillStyle = "rgba(120,255,230," + (calm ? 0.5 : gl * 0.7) + ")"; x.beginPath(); x.arc(dx, dy, 1.6, 0, 7); x.fill();
    }
    // Fish swimming about
    F.fishes.forEach(function (f) {
      if (f.x < cx - 40 || f.x > cx + vw + 40) return;
      var fy = sea + (bedY(f.x, sea, vh) - sea) * f.d;
      x.globalAlpha = 0.55; drawFish(x, f.id, f.x, fy, 0.75, f.v > 0 ? 1 : -1, t + f.d * 9); x.globalAlpha = 1;
    });
    // Zone signs and locked buoys
    zones().forEach(function (Z, i) {
      var zx = ZX[i]; if (zx < cx - 120 || zx > cx + vw + 40) return;
      if (i > F.gear.zone) {
        x.strokeStyle = "#ff6b6b"; x.setLineDash([6, 6]); x.lineWidth = 2; x.beginPath(); x.moveTo(zx, sea); x.lineTo(zx, vh); x.stroke(); x.setLineDash([]);
        for (var by = 0; by < 1; by++) { x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(zx, sea - 2, 7, 0, 7); x.fill(); x.fillStyle = "#fff"; x.fillRect(zx - 7, sea - 4, 14, 3); }
      }
      x.fillStyle = "rgba(10,20,40,.55)"; var label = Z.name + (i > F.gear.zone ? " (locked: buy it in the shop)" : " · " + costOf(i) + " energy a cast" + (seaOn("frenzy") ? " (frenzy!)" : ""));
      x.font = "600 11px Lexend, system-ui, sans-serif"; var tw = x.measureText(label).width + 14;
      rr(x, zx + 6, sea + 8, tw, 20, 8); x.fill(); x.fillStyle = "#fff"; x.fillText(label, zx + 13, sea + 22);
    });
    // The beach (Zack, 2026-12-11, replaces the fish dealer's stall): sand, palm trees, a beach shop and the fish buyer in sunglasses
    if (cx < DOCK + 140) beach(x, sea, t, vh);
    // Sell points out at sea (teacher switch): the same buyer on a raft, a trawler, a dive boat and a submarine
    if (F.sellPts) for (var sp = 1; sp < NZ; sp++) if (SELLX[sp] > cx - 80 && SELLX[sp] < cx + vw + 80) sellPoint(x, sp, SELLX[sp], sea, t);
    // Waves along the top of the water
    x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 2; x.beginPath();
    for (var wx = Math.floor(cx / 24) * 24; wx < cx + vw + 24; wx += 24) { var wy = sea + Math.sin(wx / 30 + t * 2) * 1.5; if (wx === Math.floor(cx / 24) * 24) x.moveTo(wx, wy); else x.lineTo(wx, wy); }
    x.stroke();
    // Classmates' boats (faded)
    Object.keys(F.others).forEach(function (id) {
      var o = F.others[id]; o.dx = o.dx == null ? o.x : o.dx + (o.x - o.dx) * 0.05;
      if (o.dx < cx - 60 || o.dx > cx + vw + 60) return;
      x.globalAlpha = 0.45; boat(x, o.dx, sea, o.boat || 0, 1, o.img, t + o.dx); x.globalAlpha = 1;
    });
    // Shark attack: fins circle across the sea, and one leaps at your boat if it bit you
    if (now < F.sharkUntil) {
      for (var si = 0; si < 4; si++) {
        var sxp = cx + ((si * 157 + t * (60 + si * 15)) % (vw + 80)) - 40, dirS = si % 2 ? -1 : 1;
        if (dirS < 0) sxp = cx + vw - (sxp - cx);
        drawFin(x, sxp, sea, dirS);
      }
    }
    if (now < F.chomp) {
      var cu = 1 - (F.chomp - now) / 1800;
      if (calm) drawShark(x, p.x - 40, sea + 18, 1, true);
      else drawShark(x, p.x - 70 + cu * 140, sea + 20 - 46 * Math.sin(Math.min(1, cu) * Math.PI), 1, cu > 0.3 && cu < 0.7);
    }
    // You, with the line if you've cast
    boat(x, p.x, sea, F.gear.boat || 0, p.face, F.sprite, t);
    // A fish that won't fit bounces off the boat and back into the sea, with a red cross over the bag
    if (F.bounce) {
      var bu = (now - F.bounce.t0) / 1500, bf = F.bounce.face || 1;
      if (bu >= 1) F.bounce = null;
      else {
        var hx0 = p.x + bf * 40, bx2, by2;
        if (bu < 0.3) { var v0 = bu / 0.3; bx2 = hx0 + (p.x - hx0) * v0; by2 = sea - 20 - 26 * Math.sin(v0 * Math.PI / 2); }
        else { var v1 = (bu - 0.3) / 0.7; bx2 = p.x + bf * 90 * v1; by2 = sea - 46 - 40 * Math.sin(v1 * Math.PI * 0.6) + 120 * v1 * v1; }
        if (bu >= 0.3 && !F.bounce.hit) { F.bounce.hit = 1; ripple(p.x, sea - 30, 6, "#ff6b6b"); }
        if (by2 > sea && !F.bounce.sp) { F.bounce.sp = 1; ripple(bx2, sea, 10, "#bfe9ff"); }
        if (by2 < sea + 6) { x.save(); x.translate(bx2, by2); if (!calm) x.rotate(bu * 9 * bf); drawFish(x, F.bounce.f, 0, 0, 0.9, bf, t); x.restore(); }
        if (bu > 0.25 && bu < 0.85) {
          var cxp = p.x, cyp = sea - 64; x.fillStyle = "rgba(230,57,70,.95)"; x.beginPath(); x.arc(cxp, cyp, 11, 0, 7); x.fill();
          x.strokeStyle = "#fff"; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.moveTo(cxp - 5, cyp - 5); x.lineTo(cxp + 5, cyp + 5); x.moveTo(cxp + 5, cyp - 5); x.lineTo(cxp - 5, cyp + 5); x.stroke();
        }
      }
    }
    // A shark bite: fish fly out of the boat and splash back into the sea
    if (F.lostFish && F.lostFish.length) {
      F.lostFish = F.lostFish.filter(function (f) { f.life -= 1 / 60; f.x += f.vx / 60; f.y += f.vy / 60; f.vy += 260 / 60; if (f.y > sea + 4 && !f.sp) { f.sp = 1; ripple(f.x, sea, 5, "#bfe9ff"); } return f.life > 0 && f.y < sea + 30; });
      F.lostFish.forEach(function (f) { x.save(); x.translate(f.x, f.y); x.rotate(f.vx > 0 ? f.vy / 300 : -f.vy / 300); drawFish(x, f.id, 0, 0, 0.7, f.vx > 0 ? 1 : -1, t); x.restore(); });
    }
    if (F.line) {
      var tipX = p.x + p.face * 30, tipY = sea - 46, depth = sea + (bedY(p.x + p.face * 40, sea, vh) - sea) * 0.7;
      var L = F.line, hx = p.x + p.face * 40, CT = calm ? 0.01 : 0.35;
      x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = 1.2;
      if (!L.got) {
        // The cast: the float flies out in an arc, lands with a ripple, then bobs while the hook sinks
        var c = Math.min(1, L.t / CT), bx = tipX + (hx - tipX) * c, by = tipY + (sea - tipY) * c - 34 * 4 * c * (1 - c);
        var hookY = sea + (depth - sea) * Math.max(0, Math.min(1, (L.t - CT) / 0.5));
        if (c >= 1 && !L.landed) { L.landed = true; ripple(hx, sea, 4, "rgba(255,255,255,.8)"); }
        x.beginPath(); x.moveTo(tipX, tipY); x.lineTo(bx, by); if (c >= 1) x.lineTo(hx, hookY); x.stroke();
        x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(bx, (c >= 1 ? sea - 1 + Math.sin(t * 8) * 1.5 : by), 3.5, 0, 7); x.fill();
      } else {
        // A big fish fights first: the line jerks about, the fish thrashes just under the water and splashes
        if (L.fight && L.t < L.fight && L.legend) {
          // A legend: everything dims, a giant shadow circles under the boat, the line strains
          var lt2 = L.t / L.fight, ang = L.t * 2.2, gx = hx + Math.cos(ang) * 60, gy = sea + 50 + Math.sin(ang) * 18;
          x.fillStyle = "rgba(0,0,30," + (0.35 * Math.min(1, lt2 * 2)) + ")"; x.fillRect(cx, 0, vw, vh);
          x.beginPath(); x.moveTo(tipX + Math.sin(L.t * 40) * 2, tipY + 6); x.lineTo(gx, gy); x.stroke();
          x.save(); x.globalAlpha = 0.45; x.translate(gx, gy); x.scale(2.4, 2.4); x.filter = "brightness(0)";
          drawFish(x, L.got.f, 0, 0, 1, Math.sin(ang) > 0 ? -1 : 1, t); x.restore(); x.filter = "none";
          if (Math.random() < 0.5) F.splash.push({ x: hx + (Math.random() - 0.5) * 120, y: sea, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0.6, c: "#bfe9ff" });
          if (!L.rings || L.t - L.rings > 0.25) { L.rings = L.t; ripple(gx, sea, 5, "rgba(255,255,255,.8)"); }
        } else if (L.fight && L.t < L.fight) {
          var ft = L.t, sx = hx + Math.sin(ft * 17) * 14 + Math.sin(ft * 5) * 8, sy = sea + 14 + Math.sin(ft * 11) * 4;
          x.beginPath(); x.moveTo(tipX + Math.sin(ft * 30) * 1.5, tipY + Math.abs(Math.sin(ft * 13)) * 4); x.lineTo(sx, sy); x.stroke();
          if (Math.random() < 0.35) F.splash.push({ x: sx + (Math.random() - 0.5) * 20, y: sea, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 80, life: 0.5, c: "#bfe9ff" });
          if (!L.rings || ft - L.rings > 0.3) { L.rings = ft; ripple(sx, sea, 3, "rgba(255,255,255,.8)"); }
          x.save(); x.translate(sx, sy); x.rotate(Math.sin(ft * 21) * 0.7); x.globalAlpha = 0.8;
          drawFish(x, L.got.f, 0, 0, 0.9, Math.sin(ft * 3) > 0 ? 1 : -1, t * 2); x.restore();
        } else {
        // A bite: the float dips under, then the fish comes up and leaps out with a splash
        var u = (L.t - (L.fight || 0)) / (L.legend ? 1.8 : 1), dip = u < 0.15 ? 6 * Math.sin(u / 0.15 * Math.PI) : 0, rise = Math.min(1, u / 0.35);
        var fy = u < 0.35 || calm ? depth - (depth - sea + 10) * rise : sea - 10 - 34 * Math.sin(Math.min(1, (u - 0.35) / 0.3) * Math.PI);
        if (u >= 0.35 && !L.splashed && !calm) { L.splashed = true; ripple(hx, sea, 12, "#bfe9ff"); }
        x.beginPath(); x.moveTo(tipX, tipY); x.lineTo(hx, Math.min(sea, fy)); x.lineTo(hx, fy); x.stroke();
        if (u < 0.35) { x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(hx, sea - 1 + dip, 3.5, 0, 7); x.fill(); }
        if (L.legend) {   // golden light rays behind the legend as it comes up
          x.save(); x.translate(hx, Math.min(sea, fy)); x.rotate(t * 0.6);
          for (var ry = 0; ry < 12; ry++) { x.rotate(Math.PI / 6); x.fillStyle = "rgba(255,215,90," + (0.22 * Math.min(1, u * 3)) + ")"; x.beginPath(); x.moveTo(0, 0); x.lineTo(-14, -170); x.lineTo(14, -170); x.fill(); }
          x.restore();
        }
        x.save(); x.translate(hx, fy + 8); if (L.legend) x.scale(1.7, 1.7); if (u >= 0.35 && !calm) x.rotate(p.face * (0.6 - Math.min(1, (u - 0.35) / 0.3) * 1.2));
        if (L.got.bottle) drawBottle(x); else drawFish(x, L.got.f, 0, 0, 0.9, p.face, t);
        x.restore();
        }
      }
    }
    // Splashes and ripples on the water
    F.splash = F.splash.filter(function (d) { d.life -= 1 / 60; return d.life > 0; });
    F.splash.forEach(function (d) {
      if (d.ring) { x.strokeStyle = d.c; x.globalAlpha = d.life / 0.7; x.lineWidth = 1.2; x.beginPath(); x.ellipse(d.x, d.y, 4 + (0.7 - d.life) * 40, 1.5 + (0.7 - d.life) * 6, 0, 0, 7); x.stroke(); }
      else { d.x += d.vx / 60; d.y += d.vy / 60; d.vy += 300 / 60; x.globalAlpha = Math.min(1, d.life * 2); x.fillStyle = d.c; x.beginPath(); x.arc(d.x, d.y, 1.8, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    });
    // Messages at the top: yours first, then big catches by anyone
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var msg = F.msg && now < F.msgUntil ? F.msg : "";
    if (!msg && F.news && F.news.until > now) msg = F.news.text;
    if (!msg && seaOn("frenzy")) msg = "Fish frenzy! Casting costs half.";
    if (!msg && seaOn("lucky")) msg = "Lucky tide! Rare fish are biting more.";
    if (msg) {
      x.font = "600 15px Lexend, system-ui, sans-serif"; x.textAlign = "center";
      var mw = Math.min(cw - 20, x.measureText(msg).width + 28);
      x.fillStyle = "rgba(10,20,40,.85)"; rr(x, cw / 2 - mw / 2, 12, mw, 32, 12); x.fill();
      x.fillStyle = "#fff"; x.fillText(msg, cw / 2, 33, cw - 36); x.textAlign = "left";
    }
    // Where you are on the whole sea: a strip along the bottom
    var sw = Math.min(cw - 24, 260), sx = cw - sw - 12, sy = ch - 18;
    x.fillStyle = "rgba(10,20,40,.55)"; rr(x, sx - 4, sy - 6, sw + 8, 14, 7); x.fill();
    for (z = 0; z < NZ; z++) { var a = zS(z) / WW * sw, b = zE(z) / WW * sw; x.fillStyle = z > F.gear.zone ? "#555" : ZCOL[z].top; x.fillRect(sx + a, sy - 2, b - a, 6); }
    x.fillStyle = "#ffd166"; x.fillRect(sx, sy - 2, DOCK / WW * sw, 6);
    if (F.sellPts) for (z = 1; z < NZ; z++) { x.beginPath(); x.arc(sx + SELLX[z] / WW * sw, sy + 1, 2.6, 0, 7); x.fill(); }
    x.fillStyle = "#fff"; x.beginPath(); x.arc(sx + p.x / WW * sw, sy + 1, 4, 0, 7); x.fill();
  }
  // The fish buyer: the same chap everywhere, in sunglasses and a flowery shirt. bx, by = his feet. wave = arm up
  function buyer(x, bx, by, t, half) {
    var wv = calm ? 0 : Math.sin(t * 3) * 3;
    if (!half) {
      x.fillStyle = "#e0a96d"; x.fillRect(bx - 5, by - 9, 3.5, 9); x.fillRect(bx + 1.5, by - 9, 3.5, 9);
      x.fillStyle = "#ff9f1c"; rr(x, bx - 6.5, by - 15, 13, 7, 2); x.fill();
    }
    x.fillStyle = "#2ec4b6"; rr(x, bx - 7, by - 28, 14, 14, 3); x.fill();
    x.fillStyle = "#fff6a8"; [[-4, -24], [3, -20], [-2, -17], [4, -26]].forEach(function (d) { x.beginPath(); x.arc(bx + d[0], by + d[1], 1.4, 0, 7); x.fill(); });
    x.strokeStyle = "#e0a96d"; x.lineWidth = 3; x.lineCap = "round";
    x.beginPath(); x.moveTo(bx - 6, by - 25); x.lineTo(bx - 10, by - 16); x.stroke();
    x.beginPath(); x.moveTo(bx + 6, by - 25); x.lineTo(bx + 12, by - 34 + wv); x.stroke();
    drawFish(x, 2, bx + 14, by - 38 + wv, 0.32, 1, 0);
    ell(x, bx, by - 35, 6.5, 6.5, "#e0a96d");
    x.fillStyle = "#5a3418"; x.beginPath(); x.arc(bx, by - 37, 6.8, Math.PI * 1.05, Math.PI * 1.95); x.fill();
    x.fillStyle = "#111"; rr(x, bx - 6, by - 37, 5.2, 3.4, 1.2); x.fill(); rr(x, bx + 0.8, by - 37, 5.2, 3.4, 1.2); x.fill(); x.fillRect(bx - 1, by - 36.5, 2, 1);
    x.strokeStyle = "#7a3b1e"; x.lineWidth = 1; x.beginPath(); x.arc(bx, by - 32, 2.4, 0.2, Math.PI - 0.2); x.stroke();
  }
  function sign(x, sx, sy, txt) {
    x.font = "800 8px Lexend, system-ui, sans-serif"; var w = x.measureText(txt).width + 10;
    x.fillStyle = "#ffd166"; rr(x, sx - w / 2, sy - 10, w, 12, 4); x.fill(); x.fillStyle = "#2a1e00"; x.textAlign = "center"; x.fillText(txt, sx, sy - 1.5); x.textAlign = "left";
  }
  function palm(x, px, py, h, t, lean) {
    var sw = calm ? 0 : Math.sin(t * 1.2 + px) * 1.5;
    x.strokeStyle = "#9c6b3c"; x.lineWidth = 5; x.lineCap = "round";
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + lean * 0.4, py - h * 0.6, px + lean + sw, py - h); x.stroke();
    var tx = px + lean + sw, ty = py - h;
    [[-1, -0.3], [-0.8, 0.4], [0, -0.9], [0.8, 0.4], [1, -0.3]].forEach(function (l, i) {
      x.strokeStyle = i % 2 ? "#2e9e4f" : "#3cbf63"; x.lineWidth = 4;
      x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + l[0] * 14, ty + l[1] * 10 - 8, tx + l[0] * 26, ty + l[1] * 14 + 4); x.stroke();
    });
    ell(x, tx - 2, ty + 3, 2.6, 2.6, "#7a4a1d"); ell(x, tx + 3, ty + 4, 2.6, 2.6, "#7a4a1d");
  }
  function beach(x, sea, t, vh) {
    // Sand sloping gently down under the water into the reef, and a little wooden jetty for the boat
    var ex = DOCK + 120, ey = bedY(ex, sea, vh);
    x.fillStyle = ZCOL[0].bed; x.beginPath(); x.moveTo(-20, vh + 4); x.lineTo(-20, sea - 14); x.lineTo(96, sea - 14);
    x.quadraticCurveTo(122, sea - 12, 140, sea + 4); x.quadraticCurveTo(170, sea + (ey - sea) * 0.6, ex, ey); x.lineTo(ex, vh + 4); x.closePath(); x.fill();
    x.fillStyle = "#f3dca0"; x.beginPath(); x.moveTo(-20, sea + 2); x.lineTo(-20, sea - 14); x.lineTo(96, sea - 14); x.quadraticCurveTo(122, sea - 12, 140, sea + 2); x.closePath(); x.fill();
    x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(-20, sea - 14, 116, 2);
    x.fillStyle = "#8a5a2b"; x.fillRect(96, sea - 10, 50, 4); for (var j = 100; j < 146; j += 14) x.fillRect(j, sea - 6, 3, 18);
    palm(x, 6, sea - 13, 62, t, 6); palm(x, 84, sea - 13, 52, t + 1, -8);
    // (No shop hut or SHOP sign any more, Zack 2026-12-11 round 2: it sat right next to FISH BUYER. The shop is the Shop button.)
    // The fish buyer under a striped umbrella, with a cool box
    x.strokeStyle = "#ddd"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(122, sea - 12); x.lineTo(122, sea - 62); x.stroke();
    for (var ui = 0; ui < 6; ui++) { x.fillStyle = ui % 2 ? "#fff" : "#ff6b6b"; x.beginPath(); x.moveTo(122, sea - 66); x.arc(122, sea - 54, 22, Math.PI + ui * Math.PI / 6, Math.PI + (ui + 1) * Math.PI / 6); x.closePath(); x.fill(); }
    x.fillStyle = "#4cc9f0"; rr(x, 82, sea - 22, 14, 10, 2); x.fill(); x.fillStyle = "#fff"; x.fillRect(82, sea - 22, 14, 3);
    buyer(x, 110, sea - 10, t);
    sign(x, 112, sea - 70, "FISH BUYER");
  }
  function sellPoint(x, z, sx, sea, t) {
    var bob = calm ? 0 : Math.sin(t * 1.6 + z) * 1.5, y = sea + bob;
    if (z === 1) {   // kelp forest: a log raft with a little flag
      x.fillStyle = "#8a5a2b"; rr(x, sx - 30, y - 6, 60, 9, 3); x.fill(); x.strokeStyle = "#5e3c1b"; x.lineWidth = 1; for (var i = -18; i <= 18; i += 12) { x.beginPath(); x.moveTo(sx + i, y - 6); x.lineTo(sx + i, y + 3); x.stroke(); }
      x.fillStyle = "#43d18b"; x.fillRect(sx - 26, y - 40, 2, 34); x.beginPath(); x.moveTo(sx - 24, y - 40); x.lineTo(sx - 10, y - 35); x.lineTo(sx - 24, y - 30); x.fill();
      buyer(x, sx + 4, y - 6, t);
    } else if (z === 2) {   // open sea: a little trawler with a cabin and a net
      x.fillStyle = "#264653"; x.beginPath(); x.moveTo(sx - 40, y - 12); x.lineTo(sx + 42, y - 12); x.lineTo(sx + 32, y + 6); x.lineTo(sx - 34, y + 6); x.closePath(); x.fill();
      x.fillStyle = "#e63946"; x.fillRect(sx - 40, y - 13, 82, 3);
      x.fillStyle = "#f1faee"; x.fillRect(sx + 10, y - 36, 24, 24); x.fillStyle = "#4cc9f0"; x.fillRect(sx + 14, y - 32, 7, 6); x.fillRect(sx + 24, y - 32, 7, 6);
      x.fillStyle = "#e63946"; x.fillRect(sx + 8, y - 39, 28, 4);
      x.strokeStyle = "#ccc"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx - 34, y - 12); x.lineTo(sx - 34, y - 50); x.lineTo(sx - 10, y - 14); x.stroke();
      buyer(x, sx - 12, y - 12, t);
    } else if (z === 3) {   // shipwreck: an orange dive boat with the diving flag; the buyer has his snorkel up
      x.fillStyle = "#ff8c1a"; rr(x, sx - 32, y - 10, 64, 13, 6); x.fill(); x.fillStyle = "#333"; x.fillRect(sx - 26, y - 4, 52, 2);
      x.fillStyle = "#ddd"; x.fillRect(sx + 22, y - 44, 2, 34); x.fillStyle = "#e63946"; x.fillRect(sx + 24, y - 44, 18, 12);
      x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(sx + 24, y - 44); x.lineTo(sx + 42, y - 32); x.stroke();
      buyer(x, sx - 4, y - 8, t);
      x.strokeStyle = "#ffd166"; x.lineWidth = 2; x.beginPath(); x.moveTo(sx - 9, y - 40); x.lineTo(sx - 9, y - 50); x.stroke();
    } else {   // deep trench: a yellow submarine, the buyer pops out of the hatch
      x.fillStyle = "#ffd166"; x.beginPath(); x.ellipse(sx, y + 2, 40, 12, 0, 0, 7); x.fill();
      x.fillStyle = "#e0b040"; x.fillRect(sx - 10, y - 18, 20, 12); x.fillStyle = "#4cc9f0"; [-22, 0, 22].forEach(function (o) { x.beginPath(); x.arc(sx + o, y + 2, 4, 0, 7); x.fill(); });
      x.fillStyle = "#e0b040"; x.fillRect(sx - 44, y - 4, 6, 12);
      x.save(); x.beginPath(); x.rect(sx - 30, y - 70, 60, 52); x.clip(); buyer(x, sx, y - 4, t, true); x.restore();
    }
    sign(x, sx, y - (z === 2 ? 62 : z === 4 ? 60 : 58), "SELL");
  }
  function drawBottle(x) {
    x.save(); x.rotate(-0.4);
    x.fillStyle = "rgba(127,212,168,.9)"; rr(x, -12, -6, 20, 12, 5); x.fill(); x.fillRect(7, -3, 7, 6);
    x.fillStyle = "#a0522d"; x.fillRect(13, -2.5, 4, 5); x.fillStyle = "#fff6d5"; x.fillRect(-8, -3, 11, 6);
    x.restore();
  }
  // A shark: a grey fin that circles (fin only) or a whole shark leaping with its mouth open (chomp)
  function drawFin(x, fx, sea, dir) {
    x.fillStyle = "#5d6d7e"; x.beginPath(); x.moveTo(fx - 9 * dir, sea + 1); x.quadraticCurveTo(fx - 2 * dir, sea - 10, fx + 6 * dir, sea - 18); x.lineTo(fx + 8 * dir, sea + 1); x.closePath(); x.fill();
    x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = 1; x.beginPath(); x.moveTo(fx - 16, sea + 2); x.lineTo(fx + 16, sea + 2); x.stroke();
  }
  function drawShark(x, cx, cy, dir, open) {
    x.save(); x.translate(cx, cy); x.scale(dir, 1);
    x.fillStyle = "#6c7a89"; x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(-6, -16, 30, -2); x.lineTo(30, 4); x.quadraticCurveTo(0, 14, -34, 2); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-30, 1); x.lineTo(-44, -12); x.lineTo(-40, 1); x.lineTo(-44, 12); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-6, -8); x.lineTo(2, -22); x.lineTo(8, -6); x.closePath(); x.fill();
    x.fillStyle = "#dfe6ec"; x.beginPath(); x.moveTo(-20, 4); x.quadraticCurveTo(4, 11, 28, 3); x.lineTo(10, 3); x.closePath(); x.fill();
    if (open) { x.fillStyle = "#7a1f2b"; x.beginPath(); x.moveTo(30, 0); x.lineTo(16, 3); x.lineTo(30, 8); x.closePath(); x.fill();
      x.fillStyle = "#fff"; for (var i = 0; i < 3; i++) { x.beginPath(); x.moveTo(18 + i * 4, 2); x.lineTo(20 + i * 4, 5); x.lineTo(22 + i * 4, 2); x.fill(); } }
    ell(x, 20, -3, 1.8, 1.8, "#111");
    x.restore();
  }
  function bedY(xx, sea, vh) {
    // Each zone deeper than the one before, with a slope down into the next
    var DEP = [0.7, 0.77, 0.84, 0.9, 0.96], z = zoneOf(xx), d = xx < DOCK ? 0.55 : DEP[z] + (z === 0 ? 0.04 * Math.sin(xx / 90) : 0);
    if (z < NZ - 1 && xx >= ZX[z + 1] - 120) d = DEP[z] + (DEP[z + 1] - DEP[z]) * (xx - ZX[z + 1] + 120) / 120;
    return sea + (vh - sea) * d + Math.sin(xx / 37) * 3;
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  // A boat with the player's face in it. level: 0 rowing boat, 1 speedboat, 2 hover boat
  function boat(x, bx, sea, level, face, img, t) {
    var bob = calm ? 0 : Math.sin(t * 2.2) * 1.5, y = sea + bob;
    x.save(); x.translate(bx, y);
    if (img && img.complete && img.naturalWidth) { x.imageSmoothingEnabled = !!(window.MBZA && MBZA.style && MBZA.style() !== "pixel"); x.drawImage(img, -14, -44, 28, 28); x.imageSmoothingEnabled = true; }
    else { x.fillStyle = "#ffd166"; x.fillRect(-12, -42, 24, 24); }
    // The rod
    x.strokeStyle = level >= 2 ? "#7fd4ff" : level >= 1 ? "#ffd166" : "#6b4420"; x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(face * 8, -22); x.lineTo(face * 30, -46); x.stroke();
    var hull = ["#c8813b", "#e9eef5", "#5a6cff"][level] || "#c8813b", trim = ["#8a5a2b", "#ff6b6b", "#2de2e6"][level] || "#8a5a2b";
    x.fillStyle = hull; x.beginPath();
    if (level === 1) { x.moveTo(-30 * face, -14); x.lineTo(34 * face, -14); x.lineTo(22 * face, 4); x.lineTo(-26 * face, 4); }
    else if (level === 2) { x.moveTo(-30, -16); x.lineTo(30, -16); x.quadraticCurveTo(36, -4, 26, 2); x.lineTo(-26, 2); x.quadraticCurveTo(-36, -4, -30, -16); }
    else { x.moveTo(-28, -14); x.lineTo(28, -14); x.lineTo(20, 4); x.lineTo(-20, 4); }
    x.closePath(); x.fill(); x.fillStyle = trim; x.fillRect(-26, -15, 52, 3);
    if (level === 2) { x.fillStyle = "rgba(45,226,230,.5)"; x.fillRect(-24, 3, 48, 3); }
    x.restore();
  }

  // ---- energy, bag and score above the game --------------------------------------------------
  // Gems (round 2, Zack: "the bank could be gems, and you sell your fish for gems"): the server still counts in KB;
  // pupils see 1 gem for every 4 KB sold (the smallest shrimp is 4 KB). The score is still data sold.
  var GEM_KB = 4;
  function gemsNum(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n.toLocaleString("en-GB"); }
  function gemsTxt(kb) { var n = Math.floor((kb || 0) / GEM_KB); return gemsNum(n) + (n === 1 ? " gem" : " gems"); }
  function hud() {
    if (!F) return;
    var el = F.H.root.querySelector("#f-hud"); if (!el) return;
    // Three clear chunks, each with a label saying what it is for (Zack, 2026-12-10: pupils mixed up the bag and the bank)
    if (!el.querySelector(".c-energy")) el.innerHTML =
      '<span class="f-tile f-tenergy"><span class="f-tl">Energy <i>to cast</i></span><span class="c-energy"><span class="c-en tabnum">' + ICO.bolt + '<b></b></span><span class="c-bar" aria-hidden="true"><i></i></span></span></span>' +
      // Round 2 (Zack): the bag and the bank are ONE "Your catch" box: fish fill the bag, selling turns them into gems
      '<span class="f-tile f-catch" title="Your catch: fish fill your bag. Sell them at a fish buyer for gems, then spend gems in the shop.">' +
        '<span class="f-bag" data-st="">' + ICO.bag + '<b class="tabnum"></b><span class="c-bar f-bagbar" aria-hidden="true"><i></i></span></span>' +
        '<span class="f-csep" aria-hidden="true"></span><span class="f-bank"><span class="f-coin" aria-hidden="true"></span><b class="tabnum"></b></span></span>';
    var e = F.energy, full = Math.max(F.fullAt || 0, e); F.fullAt = full;
    el.querySelector(".c-en b").textContent = e;
    if (window.MBZFX && MBZFX.track) { MBZFX.track("fish-en", e, el.querySelector(".c-energy")); MBZFX.track("fish-gems", Math.floor((F.wallet || 0) / GEM_KB), el.querySelector(".f-bank"), gemsNum); }
    el.querySelector(".c-energy").className = "c-energy" + (e <= 0 ? " c-zero" : e < 8 ? " c-low" : "");
    el.querySelector(".c-energy .c-bar i").style.width = (full ? 100 * e / full : 0) + "%";
    el.querySelector(".f-bag b").textContent = fmt(F.bag) + " of " + fmt(F.gear.bag);
    el.querySelector(".f-bagbar i").style.width = Math.min(100, 100 * F.bag / F.gear.bag) + "%";
    bagState();
    // Pupils see their bank (what they can spend), not their running total (Zack, 2026-12-09)
    var bk = el.querySelector(".f-bank b"), bv = gemsTxt(F.wallet);
    if (bk.textContent !== bv) { bk.textContent = bv; if (F.bankShown != null && window.MBZFX) MBZFX.bump(el.querySelector(".f-bank"), "fx-pop", 500); F.bankShown = bv; }
    var w = F.H.root.querySelector("#f-empty"); if (w) w.hidden = e > 0;
    var bk = F.H.root.querySelector("#f-book b"); if (bk) bk.textContent = Object.keys(F.book).length + "/" + ((F.dex && F.dex.fish.length) || 16);
    // Redraw an open shop or fish book only when something in it changed (so buttons don't flicker)
    var pn = F.H.root.querySelector("#f-panel");
    if (pn && !pn.hidden) { var pk = [pn.getAttribute("data-show"), F.wallet, atHarbour(), F.all, F.tut, F.gear.bag, F.gear.zone, F.gear.rod, F.gear.boat, Object.keys(F.book).length].join("|"); if (pn._k !== pk) { pn._k = pk; panel(pn.getAttribute("data-show")); } }
  }
  function ripple(px, py, k, c) {
    if (calm || !F) return;
    F.splash.push({ ring: 1, x: px, y: py, life: 0.7, c: c });
    for (var i = 0; i < k; i++) F.splash.push({ x: px, y: py, vx: (Math.random() - 0.5) * 70, vy: -50 - Math.random() * 70, life: 0.6, c: c });
  }
  // The fish book and the harbour shop: a window over the sea (not a list under it), with a Close button
  var KIND_SAY = { bag: "holds more data", rod: "rarer fish bite more", boat: "sails faster", zone: "a new place to fish" };
  function atHarbour() { return F && F.me.x < 230; }
  function atSell() { return !!F && !!F.sellPts && SELLX.some(function (sx, z) { return z > 0 && Math.abs(F.me.x - sx) <= 90; }); }
  function shopOpen() { var el = F && F.H.root.querySelector("#f-panel"); return !!el && !el.hidden && el.getAttribute("data-show") === "shop"; }
  function better(u) { var g = F.gear; return u.kind === "bag" ? u.size > g.bag : u.kind === "zone" ? u.zone > g.zone : u.level > g[u.kind]; }
  // A picture for each shop item: the water and creatures of a place, or a bag, rod or boat (bigger and brighter each level)
  function shopPic(u) {
    var lv = u.kind === "bag" ? Math.round(Math.log(u.size / 4000) / Math.log(8)) : u.level || 0, col = lv === 0.5 ? "#c8a165" : ["#a3b1c2", "#4cc9f0", "#c79bff", "#ffd166", "#ff5fd2", "#7ee081"][Math.min(5, Math.round(lv))];
    if (u.kind === "zone") {
      var b = (F.dex && F.dex.bites && F.dex.bites[u.zone]) || {}, ids = Object.keys(b).map(Number).filter(function (id) { return F.dex.fish[id] && F.dex.fish[id][2] < 4; });
      ids.sort(function (p, q) { return F.dex.fish[q][2] - F.dex.fish[p][2]; });
      return '<div class="f-ipic" style="background:linear-gradient(' + ZCOL[u.zone].top + "," + ZCOL[u.zone].deep + ')">' + ids.slice(0, 3).map(function (id) { return '<img src="' + fishPic(id) + '" alt="">'; }).join("") + "</div>";
    }
    var svg = u.kind === "bag" ? '<path d="M14 18h20l3 22H11z" fill="' + col + '"/><path d="M18 18c0-6 12-6 12 0" fill="none" stroke="' + col + '" stroke-width="3"/><text x="24" y="34" text-anchor="middle" font-size="7" font-weight="800" fill="#1b2a3a">' + fmt(u.size).replace(" ", "") + "</text>" :
      u.kind === "rod" ? '<path d="M10 40L38 8" stroke="' + col + '" stroke-width="4" stroke-linecap="round"/><path d="M38 8v22" stroke="#fff" stroke-width="1"/><circle cx="16" cy="34" r="4" fill="#1b2a3a"/><circle cx="38" cy="31" r="2.5" fill="#ff6b6b"/>' :
      '<path d="M6 28h36l-6 10H12z" fill="' + col + '"/><rect x="18" y="18" width="12" height="10" rx="2" fill="#fff"/>' + (lv >= 2 ? '<ellipse cx="24" cy="41" rx="16" ry="2.5" fill="#7ee0ff" opacity=".8"/>' : lv >= 1 ? '<path d="M42 30l5-2v6z" fill="#fff"/>' : '<path d="M30 20l10 6" stroke="#8a5a2b" stroke-width="2"/>');
    return '<div class="f-ipic f-ipic-' + u.kind + '"><svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">' + svg + "</svg></div>";
  }
  function panel(which) {
    var el = F.H.root.querySelector("#f-panel"), esc = F.H.esc, dex = F.dex || { fish: [], unlocks: [], tiers: [] };
    var ob = el.querySelector(".f-pbody"), keep = el.getAttribute("data-show") === which && ob ? ob.scrollTop : 0;
    el.setAttribute("data-show", which);
    var head = function (t) { return '<div class="spread f-phead"><p class="g-lbl">' + t + '</p><button type="button" class="gbtn g-small f-pclose" data-close>Close <kbd>Esc</kbd></button></div>'; };
    if (which === "book") el.innerHTML = head("Fish book: every kind you've caught, and your biggest") + '<div class="f-book">' + dex.fish.map(function (f) {
      var got = F.book[f[0]] != null, fresh = got && F.bookSeen[f[0]] == null;
      if (got) F.bookSeen[f[0]] = 1;
      var where = dex.bites ? dex.bites.map(function (b, z) { return b[f[0]] ? zones()[z].name : ""; }).filter(Boolean).join(", ") : "";
      return '<div class="f-page' + (got ? "" : " f-unknown") + (fresh ? " fx-newpage" : "") + '"><img src="' + fishPic(f[0], !got) + '" alt=""><b>' + (got ? esc(f[1]) : "???") + "</b>" +
        '<span class="gm g-small" style="color:' + TIER_COL[f[2]] + '">' + esc(dex.tiers[f[2]] || "") + "</span>" +
        '<span class="gm g-small tabnum">' + (got ? "Best " + fmt(F.book[f[0]]) : fmt(f[3]) + " to " + fmt(f[4])) + "</span>" +
        (where ? '<span class="gm g-small">' + esc(where) + "</span>" : "") + "</div>"; }).join("") + "</div>";
    else {
      // The shop: picture cards in groups. Places to fish show their water and the best creatures found there.
      var here = atHarbour(), host = !!F.H.hostTop;
      var groups = [["zone", "Places to fish"], ["bag", "Bags: carry more"], ["rod", "Rods: rarer fish bite"], ["boat", "Boats: sail faster"]];
      el.innerHTML = head("Beach shop") +
        '<div class="f-shophead"><span class="f-coin" aria-hidden="true"></span><span>You have <b class="tabnum">' + gemsTxt(F.wallet) + "</b></span>" +
        (here ? "" : '<span class="pill g-small">Sail back to the beach to buy</span>') + "</div>" +
        '<div class="f-groups">' + groups.map(function (g) {
          var items = dex.unlocks.map(function (u, i) { return { u: u, i: i }; }).filter(function (o) { return o.u.kind === g[0] && o.u.need > 0; });
          return '<div class="f-group"><p class="g-lbl f-sgroup">' + g[1] + '</p><div class="f-items">' + items.map(function (o) {
            var u = o.u, up = better(u), tgt = tutTarget(), locked = tgt >= 0 && o.i !== tgt, can = up && here && F.wallet >= u.need && !locked;
            var foot = !up ? '<span class="f-own">&#10003; ' + (F.owned.indexOf(o.i) >= 0 ? "Bought" : "You have this") + "</span>" :
              locked ? '<span class="gm g-small" title="Buy the ' + esc(dex.unlocks[tgt].name) + ' first">Locked</span>' :
              '<button type="button" class="gbtn g-small" data-buy="' + o.i + '"' + (can ? "" : " disabled") + ">" + (F.wallet >= u.need ? "Buy" : gemsNum(Math.ceil((u.need - F.wallet) / GEM_KB)) + " more") + "</button>";
            return '<div class="f-item' + (up ? "" : " f-owned") + (o.i === tutTarget() ? " f-target" : "") + (locked && up ? " f-locked" : "") + '">' + shopPic(u) + "<b>" + esc(u.name) + '</b><span class="f-price tabnum">' + gemsNum(Math.ceil(u.need / GEM_KB)) + "</span>" + foot + "</div>";
          }).join("") + "</div></div>";
        }).join("") + "</div>" +
        (host ? '<div class="f-teach"><span><b>Teacher test</b><br><span class="gm g-small">Give your own boat everything, to try every part of the sea. Pupils are not affected.</span></span>' +
          '<button type="button" class="gbtn g-small' + (F.all ? "" : " g-ghost") + '" id="f-testall" aria-pressed="' + F.all + '">' + (F.all ? "On" : "Off") + "</button></div>" : "");
      el.querySelectorAll("[data-buy]").forEach(function (b) { b.onclick = function () { buy(Number(b.getAttribute("data-buy")), b); }; });
      el.querySelectorAll("[data-buy]:not([disabled])").forEach(function (b, i) { if (i < 9) b.insertAdjacentHTML("beforeend", " <kbd>" + (i + 1) + "</kbd>"); });
      var ta = el.querySelector("#f-testall");
      if (ta) ta.onclick = function () { ta.disabled = true; F.H.call("/game/testall", { code: F.H.poll.code, on: !F.all }).then(function (r) { if (!F) return; if (r.ok) F.all = r.on; F.H.refresh(); setTimeout(function () { if (F) panel("shop"); }, 600); }); };
    }
    el.querySelector("[data-close]").onclick = function () { el.hidden = true; var c = F.H.root.querySelector("#f-c"); if (c) c.focus(); };
    // Round 3 (Zack 2026-12-12): everything under the title sits in a box that moves with floating Up / Down buttons
    // (and the Up / Down arrow keys), which only show when there's more to see. No scroll bar.
    var body = document.createElement("div"); body.className = "f-pbody";
    [].slice.call(el.children).forEach(function (c) { if (!c.classList.contains("f-phead")) body.appendChild(c); });
    el.appendChild(body);
    el.insertAdjacentHTML("beforeend", '<div class="f-pnav"><button type="button" class="gbtn g-small" data-pmove="-1" aria-label="Up">' + ICO.up + '</button><button type="button" class="gbtn g-small" data-pmove="1" aria-label="Down">' + ICO.down + "</button></div>");
    el.querySelectorAll("[data-pmove]").forEach(function (b) { b.onclick = function () { panelMove(+b.getAttribute("data-pmove")); }; });
    body.addEventListener("scroll", panelNav);
    el.hidden = false; body.scrollTop = keep; panelNav();
  }
  function panelMove(d) { var b = F && F.H.root.querySelector("#f-panel:not([hidden]) .f-pbody"); if (!b) return false; b.scrollBy({ top: d * b.clientHeight * 0.6, behavior: "smooth" }); return true; }
  function panelNav() {
    var el = F && F.H.root.querySelector("#f-panel"), b = el && el.querySelector(".f-pbody"); if (!b) return;
    var up = el.querySelector('[data-pmove="-1"]'), dn = el.querySelector('[data-pmove="1"]'), more = b.scrollHeight > b.clientHeight + 4;
    el.querySelector(".f-pnav").hidden = !more;
    up.disabled = b.scrollTop < 4; dn.disabled = b.scrollTop + b.clientHeight >= b.scrollHeight - 4;
  }
  function buy(i, b) {
    if (!F || F.buying) return;
    F.buying = true; if (b) b.disabled = true;
    F.H.call("/game/buy", { code: F.H.poll.code, i: i, x: Math.round(F.me.x) }).then(function (r) {
      if (!F) return; F.buying = false;
      if (r._status !== 200) { say(({ not_at_harbour: "Sail back to the beach to shop.", too_dear: "You need to sell more fish first.", have_it: "You already have that or better." })[r.error] || "That didn't work. Try again.", 2200); panel("shop"); return; }
      F.gear = r.gear; F.wallet = r.wallet; F.owned = r.owned || F.owned;
      bought(r.name); hud(); panel("shop");
    }).catch(function () { if (F) { F.buying = false; panel("shop"); } });
  }

  // ---- keys and buttons ---------------------------------------------------------------------
  function typing(ev) { return ev.target && ev.target.closest && ev.target.closest("input,select,textarea"); }
  document.addEventListener("keydown", function (ev) {
    if (!F || typing(ev)) return;
    var k = ev.key;
    var pOpen = F.H.root.querySelector("#f-panel:not([hidden])");
    if (pOpen && (k === "ArrowUp" || k === "ArrowDown")) { ev.preventDefault(); panelMove(k === "ArrowUp" ? -1 : 1); return; }
    if (k === "ArrowLeft" || k === "a" || k === "A") { keys.l = true; ev.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { keys.r = true; ev.preventDefault(); }
    else if (k === " " || k === "ArrowDown" || k === "s" || k === "S" || (k === "Enter" && ev.target && ev.target.id === "f-sellb")) { ev.preventDefault(); if (!ev.repeat) { if (atHarbour() && !shopOpen()) holdStart("sell"); else cast(); } }
    else if ((k === "b" || k === "B" || (k === "Enter" && ev.target && ev.target.id === "f-shopb")) && !ev.repeat) { ev.preventDefault(); if (shopOpen()) F.H.root.querySelector("#f-panel").hidden = true; else if (atHarbour()) holdStart("shop"); else panel("shop"); }
    else if (k === "+" || k === "=") zoomBy(1.15);
    else if (k === "-" || k === "_") zoomBy(1 / 1.15);
    else if (k === "Escape") { var pn = F.H.root.querySelector("#f-panel"); if (pn) pn.hidden = true; }
    // In the shop, 1 to 9 buy the item with that number on its Buy button
    else if (/^[1-9]$/.test(k) && shopOpen()) { var bb = F.H.root.querySelectorAll("#f-panel [data-buy]:not([disabled])")[+k - 1]; if (bb) { ev.preventDefault(); bb.click(); } }
  }, true);
  document.addEventListener("keyup", function (ev) {
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") keys.l = false;
    if (k === "ArrowRight" || k === "d" || k === "D") keys.r = false;
    if (F && k === " ") ev.preventDefault();
    if (F && (k === " " || k === "ArrowDown" || k === "s" || k === "S" || k === "Enter")) holdEnd("sell");
    if (F && (k === "b" || k === "B" || k === "Enter")) holdEnd("shop");
  }, true);
  window.addEventListener("blur", function () { keys.l = keys.r = false; });
  // Zoom in and out of your boat: the mouse wheel over the sea, the + and - keys, or the buttons on the sea
  function zoomBy(f) { if (F) F.zoom = Math.max(0.5, Math.min(2.2, (F.zoom || 1) * f)); }
  function holdBtn(b, on, off) {
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} on(); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { b.addEventListener(n, off); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  // ---- pupils (and the teacher playing along) -------------------------------------------------
  var busy = false, shownN = -1, stClock = null;
  function student(s, H) {
    UNIT = (s.settings && s.settings.units) || "data";
    if (s.phase === "done") return studentDone(s, H);
    var me = s.me || {};
    if (!F || !H.root.querySelector("#f-cv")) {
      if (F) cancelAnimationFrame(F.raf);
      shownN = -1;
      H.draw((H.hostTop ? H.hostTop(s) + '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="f-watch">Show the class board</button></div>' : "") +
        '<div class="spread"><div id="f-hud" class="g-row c-hud"></div><span class="g-row"><span class="pill tabnum" id="tleft"></span>' +
        (H.root.requestFullscreen && !H.hostTop ? '<button type="button" class="gbtn g-ghost g-small" id="c-fs">' + H.ICO.full + "Full screen</button>" : "") + "</span></div>" +
        '<div class="c-grid"><div class="c-play"><div class="c-empty" id="f-empty" role="alert" hidden><b>Out of energy!</b> Answer a question to keep fishing.</div>' +
        '<div class="f-toast" id="f-toast" role="status" hidden></div>' +
        '<div class="f-stage"><canvas id="f-cv" class="c-cv f-cv" role="img" aria-label="The sea. Use the arrow keys or the buttons to sail, and Space or Cast to fish."></canvas>' +
        '<div class="f-zoom"><button type="button" class="gbtn g-ghost g-small" id="f-zin" aria-label="Zoom in">+</button><button type="button" class="gbtn g-ghost g-small" id="f-zout" aria-label="Zoom out">&minus;</button>' +
        '<button type="button" class="gbtn g-ghost g-small f-bookbtn" id="f-book" aria-label="Fish book">' + ICO.book + "<b></b></button></div>" +
        '<div class="f-next" id="f-next" role="status"></div>' +
        '<div class="f-goback" id="f-goback" hidden aria-hidden="true">' + ICO.bigleft + '<span>Sell</span></div>' +
        '<div class="f-full" id="f-full" role="alert" hidden><span class="f-fullico">' + ICO.bag + '</span><b>Your bag is full!</b>' +
        '<span>Sail to a fish buyer and sell your fish for gems to make room.</span></div>' +
        '<div class="f-sum" id="f-sum" aria-hidden="true" hidden></div>' +
        '<button type="button" class="f-shark" id="f-shark" hidden></button>' +
        '<div class="f-harbour" id="f-harbour" hidden><button type="button" class="f-hold" id="f-sellb">' + ICO.bag + '<b>Hold to sell</b><kbd>Space</kbd></button>' +
        '<button type="button" class="f-hold f-hold2" id="f-shopb">' + ICO.lock + "<b>Hold to open shop</b><kbd>B</kbd></button></div>" +
        '<div class="gcard f-panel" id="f-panel" hidden></div></div>' +
        '<div class="f-card" id="f-card" role="status" hidden></div>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="f-l" aria-label="Sail left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="f-c">' + ICO.cast + "Cast</button>" +
        '<button type="button" class="gbtn g-ghost" id="f-r" aria-label="Sail right">' + ICO.right + "</button></div>" +
        "</div>" +
        '<div class="c-q" id="c-q"></div></div>');
      start(s, H);
      try { H.root.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
      var wb = H.root.querySelector("#f-watch");
      if (wb) wb.onclick = function () { view = "watch"; stop(); hostKey = ""; H.refresh(); };
      var fs = H.root.querySelector("#c-fs");
      if (fs) fs.onclick = function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else H.root.requestFullscreen().catch(function () {});
        fs.blur();   // so Space casts instead of pressing the button again
      };
      holdBtn(H.root.querySelector("#f-l"), function () { keys.l = true; }, function () { keys.l = false; });
      holdBtn(H.root.querySelector("#f-r"), function () { keys.r = true; }, function () { keys.r = false; });
      H.root.querySelector("#f-c").addEventListener("pointerdown", function (e) { e.preventDefault(); cast(); });
      var toggle = function (which) { var pn = H.root.querySelector("#f-panel"); if (!pn.hidden && pn.getAttribute("data-show") === which) pn.hidden = true; else panel(which); };
      H.root.querySelector("#f-book").onclick = function () { toggle("book"); };
      [["#f-sellb", "sell"], ["#f-shopb", "shop"]].forEach(function (hb) {
        var b = H.root.querySelector(hb[0]);
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} holdStart(hb[1]); });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { b.addEventListener(n, function () { holdEnd(hb[1]); }); });
        b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      });
      var cvz = H.root.querySelector("#f-cv");
      cvz.addEventListener("wheel", function (ev) { ev.preventDefault(); zoomBy(ev.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
      H.root.querySelector("#f-zin").onclick = function () { zoomBy(1.2); };
      H.root.querySelector("#f-zout").onclick = function () { zoomBy(1 / 1.2); };
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
    }
    F.H = H;
    if (s.dex) F.dex = s.dex;
    F.sellPts = !!s.settings.sellPoints; F.maths = !!s.settings.maths;
    // The server's numbers win when nothing is on the way
    if (!F.busy && !F.selling) {
      F.energy = me.energy != null ? me.energy : F.energy; F.bag = me.bag != null ? me.bag : F.bag; F.sold = Math.max(F.sold, me.sold || 0);
      if (me.gear) F.gear = me.gear; if (me.casts != null) F.casts = Math.max(F.casts, me.casts);
      if (me.wallet != null && !F.buying) F.wallet = me.wallet; if (me.owned) F.owned = me.owned; F.all = !!me.all;
    }
    var seen = {};
    (s.others || []).forEach(function (o) {
      seen[o.pid] = 1;
      var c = F.others[o.pid] || (F.others[o.pid] = { img: spriteFor(o) });
      c.x = o.x; c.boat = o.boat;
    });
    Object.keys(F.others).forEach(function (id) { if (!seen[id]) delete F.others[id]; });
    // Big catches by anyone in the class
    (s.news || []).forEach(function (n) {
      var key = n.nick + n.at; if (F.seenNews[key]) return; F.seenNews[key] = 1;
      var f = (F.dex && F.dex.fish[n.f]) || [0, "fish"];
      F.news = { text: (n.f === 15 ? "LEGENDARY! " : "") + n.nick + " caught a " + fmt(n.size) + " " + f[1] + "!", until: Date.now() + (n.f === 15 ? 6000 : 3500) };
    });
    seaEvents(s, me, H);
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
        if (F && r.right) { F.energy += r.got; F.fullAt = 0; hud(); say("+" + r.got + " energy!", 1200);
          var bar = H.root.querySelector(".c-bar"); if (window.MBZFX && bar) MBZFX.fly(b, bar, '<span class="mf-bolt">' + ICO.bolt + "</span>", { n: 3, ms: 620, stagger: 90 }); }
        box.querySelector(".ans").outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        box.querySelector("#cfb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
          (r.right ? "Right! +" + r.got + " energy" : "Not this time.") + "</b>" +
          (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        function next() { busy = false; shownN = -1; H.refresh(); }
        var nx = box.querySelector("#nx");
        if (nx) nx.onclick = next; else setTimeout(next, 700);
      }).catch(function () { busy = false; });
    }; });
  }
  // The shark card (Zack, 2026-12-11: at school the shark "did not seem to work", it was too easy to miss).
  // A bite stays on screen until tapped; "swam past" and "empty bag" go by themselves after a few seconds.
  var SHARK_SVG = '<svg viewBox="0 0 64 40" width="84" height="52" aria-hidden="true"><path d="M4 22Q22 6 52 18L60 14 58 24 60 32 52 28Q24 38 4 24z" fill="#6c7a89"/><path d="M26 12L32 2 36 14z" fill="#6c7a89"/><path d="M10 25Q28 31 48 26L30 25z" fill="#dfe6ec"/><path d="M6 22L14 20 8 25z" fill="#7a1f2b"/><circle cx="16" cy="18" r="1.8" fill="#111"/></svg>';
  function sharkCard(bit, html) {
    var el = F.H.root.querySelector("#f-shark"); if (!el) return;
    el.className = "f-shark" + (bit ? " f-shkbit" : " f-shkok");
    el.innerHTML = '<em>Shark attack!</em>' + SHARK_SVG + "<span>" + html + "</span>" + (bit ? '<i class="f-shkok2">Tap to carry on</i>' : "");
    el.hidden = false; if (window.MBZFX) MBZFX.bump(el, "fx-pop", 600);
    el.onclick = function () { el.hidden = true; };
    clearTimeout(F.sharkT); if (!bit) F.sharkT = setTimeout(function () { el.hidden = true; }, 4500);
  }
  // New sea events: a banner for everyone, and a chomp if a shark bit your bag
  function seaEvents(s, me, H) {
    F.sea = s.sea || []; F.off = s.offset || 0;
    var cv = H.root.querySelector("#f-cv"), n = 0;
    var FX = window.MBZFX && { banner: function (a, b, c) { setTimeout(function () { window.MBZFX.banner(a, b, c); }, 2600 * n++); } };
    var bitNow = me.bite && me.bite.at !== F.biteSeen;
    F.sea.forEach(function (e) {
      var key = e.k + e.at; if (F.seenSea[key]) return; F.seenSea[key] = 1;
      if (e.k === "shark") {
        F.sharkUntil = Date.now() + 4500;
        var bit = me.bite && me.bite.at === e.at;
        if (!bit) sharkCard(false, F.bag > 0 ? "<b>A shark swam right past you. Phew!</b>Sell your fish soon: sold fish are always safe." : "<b>Sharks about!</b>Your bag is empty, so they leave you alone.");
      }
      if (e.k === "frenzy") { if (FX && cv) FX.banner("Fish frenzy!", cv, "Casting costs half for 25 seconds"); }
      if (e.k === "lucky") { if (FX && cv) FX.banner("Lucky tide!", cv, "Rare fish bite more for 25 seconds"); }
    });
    if (bitNow) {
      F.biteSeen = me.bite.at; F.chomp = Date.now() + 1800; F.sharkUntil = Math.max(F.sharkUntil, Date.now() + 3000);
      sharkCard(true, "<b>A shark took " + fmt(me.bite.lost) + " from your bag!</b>" + (F.sellPts ? "Sell more often at a fish buyer" : "Sell more often on the beach") + " to keep your catch safe. Sold fish are always safe.");
      // Fish leap out of the boat as the shark goes past, and the bag shakes
      F.lostFish = F.lostFish || [];
      var ids = Object.keys(F.book).map(Number); if (!ids.length) ids = [1, 2];
      for (var i = 0; i < (calm ? 0 : 6); i++) F.lostFish.push({ id: ids[i % ids.length], x: F.me.x + (Math.random() - 0.5) * 20, y: (F.seaY || 100) - 24, vx: (i % 2 ? 1 : -1) * (30 + Math.random() * 70), vy: -150 - Math.random() * 80, life: 2.5 });
      var bt = H.root.querySelector(".f-bag"); if (bt) { bt.classList.remove("f-shake"); void bt.offsetWidth; bt.classList.add("f-shake"); }
      if (window.MBZFX && cv) { setTimeout(function () { MBZFX.stamp("CHOMP!", MBZFX.at(cv, 0.1), "mf-pink", 1400); }, 500); }
    }
  }
  function studentDone(s, H) {
    stop();
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {}, book = me.book || {}, best = null;
    Object.keys(book).forEach(function (k) { if (!best || book[k] > book[best]) best = k; });
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: s.rank === 1, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.sold) + "</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up!</h2>' +
      '<p class="gm">You sold ' + fmt(me.sold || 0) + " " + ofWhat() + (me.caught ? ", from " + me.caught + " catches" : "") + ".</p></div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + fmt(me.sold || 0) + '</div><div class="gm">sold</div></div>' +
      '<div><div class="g-big tabnum">' + Object.keys(book).length + '</div><div class="gm">kinds of fish</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      (s.settings.board && s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (best != null ? '<div class="gcard g-row" style="justify-content:center;gap:14px"><img src="' + fishPic(+best) + '" alt="" width="96" height="72"><span>Your biggest catch: <b>' + fmt(book[best]) + "</b></span></div>" : "") +
      (top ? '<div class="gcard"><p class="g-lbl">Top fishers</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---- the teacher's board: every boat on the sea --------------------------------------------
  var hostKey = "", clock = null;
  // The sea is drawn once; boats are added, moved (they glide, see .f-who in game.css) or removed in place
  var sellOn = false;
  function seaHTML() {
    var bands = ZX.map(function (zx, z) {
      var a = (z === 0 ? DOCK : ZX[z]) / WW * 100, b = zE(z) / WW * 100;
      return '<div class="f-zone" style="left:' + a + "%;width:" + (b - a) + "%;background:linear-gradient(" + ZCOL[z].top + "," + ZCOL[z].deep + ')"><span>' + ZNAMES[z] + "</span></div>"; }).join("");
    var sells = sellOn ? SELLX.slice(1).map(function (sx) { return '<span class="f-sellmk" style="left:' + (sx / WW * 100) + '%">Sell</span>'; }).join("") : "";
    return '<div class="f-sea f-wide"><div class="f-dock"><span>Beach</span></div>' + bands + sells + "</div>";
  }
  function updateSea(sea, s, H) {
    var have = {}, seen = {};
    sea.querySelectorAll(".f-who").forEach(function (el) { have[el.getAttribute("data-pid")] = el; });
    (s.boats || []).forEach(function (b) {
      seen[b.pid] = 1;
      var el = have[b.pid];
      if (!el) {
        el = document.createElement("span"); el.className = "f-who"; el.setAttribute("data-pid", b.pid); el.title = b.nick; el.innerHTML = H.face(b);
        el.style.top = hash(b.pid) % 2 ? "calc(40% - 78px)" : "calc(40% - 40px)";   // two rows, so boats in the same spot don't hide each other
        sea.appendChild(el);
      }
      var l = (2 + 96 * Math.min(1, b.x / WW)) + "%";
      if (el.style.left !== l) el.style.left = l;
    });
    Object.keys(have).forEach(function (id) { if (!seen[id]) have[id].remove(); });
  }
  // Every player, for the teacher: cards in a strip across the bottom of the board, most data sold first
  function playersHTML(s, H) {
    var list = s.top || [];
    if (!list.length) return '<div class="gcard"><p class="gm">No one is fishing yet.</p></div>';
    return '<div class="gcard"><p class="g-lbl">Every player (' + list.length + ')</p><ol class="f-pstrip">' + list.map(function (t, i) {
      var low = t.energy != null && t.energy < 4;
      return '<li class="f-pcard' + (low ? " f-plow" : "") + '"><span class="f-prank tabnum">#' + (i + 1) + "</span>" + H.nameHTML(t) +
        '<b class="tabnum">' + fmt(t.sold) + " sold</b>" +
        '<span class="gm g-small tabnum">' + (t.bag != null ? "Bag " + fmt(t.bag) + " · " : "") + t.caught + (t.caught === 1 ? " catch" : " catches") + "</span>" +
        '<span class="gm g-small tabnum">' + t.right + "/" + t.n + " right" + (t.energy != null ? ' · <span class="' + (low ? "c-low" : "") + '">' + t.energy + " energy</span>" : "") + "</span>" +
        (t.lost ? '<span class="gm g-small tabnum">Sharks took ' + fmt(t.lost) + "</span>" : "") + "</li>";
    }).join("") + "</ol></div>";
  }
  // The teacher's sea powers
  var seaReady = {}, hostSea = {};
  var SEA_NAMES = { shark: "Shark attack", frenzy: "Fish frenzy", lucky: "Lucky tide" };
  function seaPowersHTML(s) {
    return '<div class="gcard"><p class="g-lbl">Sea powers</p><div class="g-row">' +
      '<button type="button" class="gbtn" data-sea="shark">Shark attack</button>' +
      '<button type="button" class="gbtn g-ghost" data-sea="frenzy">Fish frenzy</button>' +
      '<button type="button" class="gbtn g-ghost" data-sea="lucky">Lucky tide</button></div>' +
      '<p class="gm g-small" style="margin-top:8px">Shark attack: sharks bite boats with fish still in their bag (about 7 in 10 boats lose 30 to 60% of it). Sold data is always safe. Fish frenzy: casting costs half for 25 seconds. Lucky tide: rare fish bite more for 25 seconds.' +
      (s.settings.surprises ? " Sea surprises are on, so these also happen by themselves every minute or two." : "") + "</p>" +
      '<p class="g-small" id="f-seanow" role="status"></p></div>';
  }
  function hostSeaFX(s, H) {
    var sea = H.root.querySelector(".f-sea"), n = 0; if (!sea) return;
    (s.sea || []).forEach(function (e) {
      var key = e.k + e.at; if (hostSea[key]) return; hostSea[key] = 1;
      if (window.MBZFX) setTimeout(function () { MBZFX.banner(SEA_NAMES[e.k] + "!", sea, e.by === "sea" ? "A sea surprise" : ""); }, 2600 * n++);
      if (e.k !== "shark") return;
      for (var i = 0; i < 3; i++) {
        var fin = document.createElement("span");
        fin.className = "f-fin" + (i % 2 ? " f-finback" : ""); fin.style.top = "calc(40% - 19px + " + (i * 5) + "px)"; fin.style.animationDelay = (i * 0.5) + "s";
        if (calm) fin.style.left = (20 + i * 30) + "%";
        sea.appendChild(fin);
        setTimeout(function (f) { return function () { f.remove(); }; }(fin), 5000);
      }
    });
  }
  function host(s, H) {
    UNIT = (s.settings && s.settings.units) || "data"; sellOn = !!(s.settings && s.settings.sellPoints);
    if (s.phase === "done") return hostDone(s, H);
    if (s.joined && view === "play") { hostKey = ""; clearInterval(clock); return student(s, H); }
    if (F) stop();
    // Build the board only when needed; after that, change just the parts that changed, so nothing flickers
    var key = [s.joined ? 1 : 0, s.settings.energy, s.players].join("|");
    if (key !== hostKey || !H.root.querySelector(".f-sea")) {
      hostKey = key;
      // The sea is a wide strip across the top, then the numbers and sea powers, then every player across the bottom
      H.draw(H.hostTop(s) + '<div class="f-hhost"><div class="spread"><p class="g-big">Answer questions to earn energy. Cast into the sea of data!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p></div>' + seaHTML() +
        '<div class="f-hcols"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum" id="f-ans"></div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum" id="f-pc"></div><div class="gm">right</div></div><div><div class="g-big tabnum" id="f-tot"></div><div class="gm">caught by the class</div></div></div>' +
        '<div id="f-news"></div>' +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button>' +
        (s.joined ? '<button type="button" class="gbtn g-small" id="f-me">Back to my fishing</button>' : "") + "</div></div>" +
        seaPowersHTML(s) + '</div><div id="f-players"></div></div>');
      H.root.querySelectorAll("[data-sea]").forEach(function (b) {
        var k = b.getAttribute("data-sea"), wait = (seaReady[k] || 0) - Date.now();
        if (wait > 0) { b.disabled = true; setTimeout(function () { b.disabled = false; }, wait); }
        b.onclick = function () {
          b.disabled = true; seaReady[k] = Date.now() + 5000; setTimeout(function () { b.disabled = false; }, 5000);
          H.call("/game/sea", { code: H.poll.code, k: k }).then(function () { H.refresh(); });
        };
      });
      var mb = H.root.querySelector("#f-me");
      if (mb) mb.onclick = function () { view = "play"; hostKey = ""; H.refresh(); };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
    }
    var set = function (sel, v) { var e = H.root.querySelector(sel); if (e && e.textContent !== String(v)) e.textContent = v; };
    var html = function (sel, v) { var e = H.root.querySelector(sel); if (e && e.getAttribute("data-h") !== v) { var sc = e.querySelector(".f-pstrip"), top = sc ? sc.scrollTop : 0; e.setAttribute("data-h", v); e.innerHTML = v; sc = e.querySelector(".f-pstrip"); if (sc) sc.scrollTop = top; } };
    set("#f-ans", s.answered || 0);
    set("#f-pc", (s.answered ? Math.round(100 * s.right / s.answered) : 0) + "%");
    set("#f-tot", fmt(s.total || 0));
    var news = (s.news || []).slice(-3).map(function (n) { return "<li><b>" + H.esc(n.nick) + "</b> caught a <b>" + fmt(n.size) + "</b> " + H.esc(((s.dex && s.dex.fish[n.f]) || [0, "fish"])[1]) + "!</li>"; }).join("");
    // Who the shark just bit (Zack, 2026-12-11), for 30 seconds after each bite
    var bitten = (s.top || []).filter(function (t) { return t.bite && t.bite.lost && (s.now || Date.now()) - t.bite.at < 30000; })
      .map(function (t) { return "<li><b>" + H.esc(t.nick) + "</b> lost <b>" + fmt(t.bite.lost) + "</b></li>"; }).join("");
    html("#f-news", (bitten ? '<div class="gcard f-bitten"><p class="g-lbl">Shark bites</p><ul class="f-news">' + bitten + "</ul></div>" : "") +
      (news ? '<div class="gcard"><p class="g-lbl">Big catches</p><ul class="f-news">' + news + "</ul></div>" : ""));
    html("#f-players", playersHTML(s, H));
    var sea = H.root.querySelector(".f-sea");
    if (sea) updateSea(sea, s, H);
    hostSeaFX(s, H);
    clearInterval(clock);
    var tick = function () {
      var t = H.root.querySelector("#tleft"), L = H.poll.last; if (!t || !L) return;
      var v = H.mmss(left(L)); if (t.textContent !== v) t.textContent = v;
      var sn = H.root.querySelector("#f-seanow"), tn = Date.now() + (L.offset || 0);
      var on = (L.sea || []).filter(function (e) { return e.k !== "shark" && e.at <= tn && tn < e.until; }).map(function (e) { return SEA_NAMES[e.k] + " (" + Math.ceil((e.until - tn) / 1000) + " s left)"; }).join(", ");
      var txt = on ? "Now: " + on : "";
      if (sn && sn.textContent !== txt) sn.textContent = txt;
    };
    tick(); clock = setInterval(tick, 250);
  }
  function hostDone(s, H) {
    stop(); clearInterval(clock); hostKey = ""; view = "play"; hostSea = {};
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.sold) + " · " + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var rows = H.resultsCard(s.perQ);
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up! The class caught ' + fmt(s.total || 0) + " " + ofWhat() + ".</h2>" +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top fishers</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      rows +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_FISH = { student: student, host: host, art: art, fmt: fmt, drawFish: drawFish, peek: function () { return F; },
                      reset: function () { stop(); clearInterval(clock); hostKey = ""; view = "play"; } };
})();
