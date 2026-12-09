/* Data Fishing: answer questions to earn energy, then sail out and cast into a sea of data.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_FISH.student(s, H) or MBZ_FISH.host(s, H).
   The server (backend/api/fish.mjs) rolls every catch, keeps the bag and the score, and sends
   the list of fish, zones and unlocks (s.dex). This file draws the sea, the boat (with the
   pupil's own character in it), the fish and the cards, and sends casts and sales.
   Sizes are in kilobytes, and 1 MB = 1000 KB. */
(function () {
  var WW = 3000, DOCK = 170, SPEEDS = [150, 210, 280];
  // Where each zone starts, left to right (the dock is at the far left)
  var ZX = [DOCK, 1150, 2150];
  var ZCOL = [{ top: "#29c5d6", deep: "#0d7d92", bed: "#f0d9a0" }, { top: "#1e7fd0", deep: "#0b3f80", bed: "#7a8aa8" }, { top: "#123f78", deep: "#050d24", bed: "#2a2f45" }];
  var TIER_COL = ["#cfd8dc", "#7ee081", "#4cc9f0", "#c79bff", "#ff5fd2", "#ffd166"];

  function fmt(kb) {
    var u = ["KB", "MB", "GB", "TB", "PB"], i = 0;
    while (kb >= 1000 && i < 4) { kb /= 1000; i++; }
    var v = kb >= 100 || Math.abs(kb - Math.round(kb)) < 0.05 ? String(Math.round(kb)) : kb.toFixed(1);
    return v + " " + u[i];
  }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function zoneOf(x) { return x < ZX[1] ? 0 : x < ZX[2] ? 1 : 2; }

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
    var A = window.MBZA, svg = p.look && p.look !== "guest" && A ? A.svg(A.CROP.head, p.look).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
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
          wallet: me.wallet || 0, owned: me.owned || [], all: !!me.all, zoom: 1,
          sea: s.sea || [], off: s.offset || 0, seenSea: {}, biteSeen: me.bite ? me.bite.at : 0, sharkUntil: 0, chomp: 0 };
    if (me.selling) F.sale = { amount: me.selling.amount, end: me.selling.until - F.off, ms: me.selling.until - me.selling.at };
    // Events already going on when the page opens don't get a banner again
    F.sea.forEach(function (e) { F.seenSea[e.k + e.at] = 1; });
    // Fish swimming in the sea, just for show
    var R = rng("sea");
    // Fish swimming about: only kinds that can really be caught in that part of the sea, and they stay there
    for (var i = 0; i < 36; i++) { var z = i % 3, a = zoneL(z), b = zoneR(z); F.fishes.push({ z: z, a: a, b: b, x: a + R() * (b - a), d: 0.35 + R() * 0.55, v: (R() < 0.5 ? -1 : 1) * (14 + R() * 20), id: pickDeco(z, R) }); }
    F.raf = requestAnimationFrame(frame);
  }
  function zoneL(z) { return z === 0 ? DOCK + 40 : ZX[z] + 15; }
  function zoneR(z) { return z === 2 ? WW - 20 : ZX[z + 1] - 15; }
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
  function zones() { return (F && F.dex && F.dex.zones) || [{ name: "Coral reef", cost: 4, need: 0 }, { name: "Open sea", cost: 8, need: 0 }, { name: "Deep trench", cost: 14, need: 0 }]; }

  function frame(ts) {
    if (!F) return;
    var dt = Math.min(1 / 30, F.last ? (ts - F.last) / 1000 : 0); F.last = ts; F.time += dt;
    var cv = F.H.root.querySelector("#f-cv");
    if (cv) { step(dt); paint(cv); }
    F.raf = requestAnimationFrame(frame);
  }
  function step(dt) {
    var p = F.me, lim = DOCK + 25, maxX = (F.gear.zone >= 2 ? WW : ZX[F.gear.zone + 1]) - 40;
    var want = F.line ? 0 : ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * SPEEDS[F.gear.boat || 0];
    p.vx += (want - p.vx) * Math.min(1, dt * 6);
    if (want) p.face = want > 0 ? 1 : -1;
    var nx = Math.max(DOCK - 2, Math.min(maxX, p.x + p.vx * dt));   // the boat stops beside the dock
    if (nx >= maxX && want > 0 && !F.lockSaid) { F.lockSaid = true; var z = zones()[F.gear.zone + 1]; if (z) say("Locked: buy " + z.name + " in the harbour shop (" + fmt(z.need) + ").", 2600); }
    if (nx < maxX - 30) F.lockSaid = false;
    // Selling takes a few seconds: the boat waits at the dock until the dealer has finished
    if (F.sale && nx > lim - 2) { nx = lim - 2; p.vx = 0; if (keys.r && !F.waitSaid) { F.waitSaid = true; say("Wait for the fish dealer to finish!", 1500); } }
    if (!keys.r) F.waitSaid = false;
    p.x = nx;
    // At the dock: sell everything in the bag
    if (p.x < lim && F.bag > 0 && !F.selling && !F.sale) sell();
    if (F.sale && Date.now() >= F.sale.end) saleDone();
    F.fishes.forEach(function (f) { f.x += f.v * dt; if ((f.x < f.a && f.v < 0) || (f.x > f.b && f.v > 0)) f.v = -f.v; });
    if (F.line) { F.line.t += dt; }
  }

  // Cast (Space or the Cast button): uses energy, the server picks the fish
  function cast() {
    if (!F || F.busy || F.line) return;
    var p = F.me;
    if (p.x < lim()) { say("Sail out a little to fish. This is the dock, where you sell.", 1800); return; }
    if (F.sale) { say("Wait for the fish dealer to finish!", 1500); return; }
    var z = zoneOf(p.x), Z = zones()[z];
    if (F.energy < costOf(z)) { empty(costOf(z)); return; }
    if (F.bag >= F.gear.bag) { say("Your bag is full! Sail back to the dock to sell.", 2400); return; }
    F.busy = true; F.line = { t: 0, z: z, got: null };
    hideCard();
    F.H.call("/game/cast", { code: F.H.poll.code, n: F.casts, zone: z, x: Math.round(p.x) }).then(function (r) {
      if (!F) return;
      if (r._status !== 200) {
        F.busy = false; F.line = null;
        if (r.error === "no_energy") empty(costOf(z));
        else if (r.error === "locked") say("That zone is still locked.");
        else if (r.error === "selling") say("Wait for the fish dealer to finish!");
        else if (r.error === "already_cast" && F.H.poll.last && F.H.poll.last.me) { F.casts = F.H.poll.last.me.casts; say("Try that again."); }
        else if (r.error === "too_late") say("Time's up!");
        return;
      }
      F.casts = r.casts; F.energy = r.energy; F.bag = r.bag; F.sold = r.sold; F.sentX = p.x;
      if (r.got) F.fullAt = 0;
      if (!r.bottle) { r.isNew = F.book[r.f] == null; F.book[r.f] = Math.max(F.book[r.f] || 0, r.size); }
      // Let the bobber sit a moment, then the fish comes up
      var wait = Math.max(0, (calm ? 0.2 : 0.9) - F.line.t);
      // Epic, Bonus and Legendary catches fight on the line first
      var fight = !r.bottle && r.tier >= 3 && !calm ? 1.4 : 0;
      if (fight) say(r.tier >= 5 ? "Something HUGE is on the line! Hold on..." : "It's a big one! Reeling in...", fight * 1000 + 300);
      setTimeout(function () { if (!F) return; F.line.got = r; F.line.t = 0; F.line.fight = fight; setTimeout(function () { if (!F) return; F.line = null; F.busy = false; showCard(r); hud(); }, (calm ? 100 : 650) + fight * 1000); }, wait * 1000);
      hud();
    }).catch(function () { if (F) { F.busy = false; F.line = null; } });
  }
  function empty(cost) {
    if (F.energy <= 0) { hud(); nudge(); return; }
    say("Not enough energy to cast here (" + cost + " needed). Answer a question, or fish nearer the dock.", 2600); nudge();
  }
  // Selling: the bag goes to the dealer now, and the data counts once the sale is done (2 to 7 seconds)
  function sell() {
    F.selling = true;
    F.H.call("/game/sell", { code: F.H.poll.code, x: Math.round(F.me.x) }).then(function (r) {
      if (!F) return;
      F.selling = false;
      if (r._status !== 200) return;
      F.bag = 0; F.sale = { amount: r.amount, end: Date.now() + r.ms, ms: r.ms };
      say("The fish dealer is weighing " + fmt(r.amount) + "...", r.ms);
      hud();
    }).catch(function () { if (F) F.selling = false; });
  }
  function saleDone() {
    var amt = F.sale.amount; F.sale = null;
    F.sold += amt; F.wallet += amt;
    say("The fish dealer paid you " + fmt(amt) + "! Spend it in the shop.", 2200);
    {
      var cv = F.H.root.querySelector("#f-cv") || F.H.root.querySelector("canvas");
      if (window.MBZFX && cv) { MBZFX.stamp("Sold!", MBZFX.at(cv, -0.15), "mf-gold mf-small", 1100); MBZFX.sparkle(MBZFX.at(cv, -0.15), 10); }
      hud(); if (shopOpen()) panel("shop");
    }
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
      too_big: "Too big for your " + fmt(F.gear.bag) + " bag, so it got away! Buy a bigger bag in the harbour shop.",
      bag_full: "Not enough space left in your bag, so it got away! Sail back to the dock to sell." }[r.kept];
    el.className = "f-card f-t" + r.tier + (r.kept === "too_big" || r.kept === "bag_full" ? " f-lost" : "");
    el.innerHTML = '<img src="' + fishPic(r.f) + '" alt="">' + '<div><span class="f-tier" style="color:' + TIER_COL[r.tier] + '">' + F.H.esc(tiers[r.tier] || "") + "</span>" +
      '<b class="g-big">' + F.H.esc(r.name) + '</b><b class="f-size tabnum">' + fmt(r.size) + '</b><span class="gm g-small">' + note + "</span></div>";
    el.hidden = false;
    clearTimeout(F.cardT); F.cardT = setTimeout(hideCard, r.tier >= 3 ? 4200 : 2600);
    // Rare catches: a glow, a big stamp and a ripple across the sea. New kinds: a note about the fish book
    var FX = window.MBZFX, cv = F.H.root.querySelector("canvas");
    if (FX && cv && r.tier >= 3 && r.kept !== "too_big" && r.kept !== "bag_full") {
      FX.bump(el, "fx-rare", 2600);
      FX.stamp(F.H.esc(String(tiers[r.tier] || "Rare")).toUpperCase() + "!", FX.at(cv, 0.15), r.tier >= 5 ? "mf-gold" : "mf-pink", 2000);
      FX.ring(cv, TIER_COL[r.tier], 160); setTimeout(function () { FX.ring(cv, TIER_COL[r.tier], 260); }, 220);
      FX.sparkle(el, 14);
    }
    if (FX && cv && r.isNew && r.kept !== "too_big") setTimeout(function () { FX.float(FX.at(cv, 0.35), "New in your Fish book!"); }, 700);
  }
  function hideCard() { var el = F && F.H.root.querySelector("#f-card"); if (el) el.hidden = true; }

  // ---- drawing the sea ---------------------------------------------------------------------
  function paint(cv) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
    var vw = Math.min(WW, Math.min(520, Math.max(300, cw * 0.7)) / (F.zoom || 1)), k = cw / vw, vh = ch / k, x = cv.getContext("2d"), p = F.me, t = F.time, now = Date.now();
    var cx = Math.max(0, Math.min(WW - vw, p.x - vw / 2));
    F.cx = F.cx == null ? cx : F.cx + (cx - F.cx) * 0.12; cx = F.cx;
    var sea = vh * 0.34;   // the water line, from the top
    x.setTransform(dpr * k, 0, 0, dpr * k, -dpr * k * cx, 0);
    // Sky
    var g = x.createLinearGradient(0, 0, 0, sea); g.addColorStop(0, "#8fd3ff"); g.addColorStop(1, "#d9f2ff");
    x.fillStyle = g; x.fillRect(cx, 0, vw, sea);
    x.fillStyle = "rgba(255,255,255,.85)";
    for (var c = Math.floor(cx * 0.4 / 260) - 1; c < (cx * 0.4 + vw) / 260 + 1; c++) { var R = rng("c" + c), ccx = c * 260 + R() * 120 + cx * 0.6, ccy = 10 + R() * sea * 0.4;
      [[0, 0, 12], [14, 3, 15], [30, 0, 11]].forEach(function (b) { x.beginPath(); x.arc(ccx + b[0], ccy + b[1], b[2], 0, 7); x.fill(); }); }
    // Water: each zone darker and deeper than the one before
    for (var z = 0; z < 3; z++) {
      var x0 = z === 0 ? 0 : ZX[z], x1 = z === 2 ? WW : ZX[z + 1];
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
    // The harbour: a quay with the fish dealer's stall (where you sell) and the shop (where you spend)
    if (cx < DOCK + 20) {
      x.fillStyle = "#9aa5ad"; x.fillRect(0, sea - 10, DOCK - 28, 10);   // stone quay
      x.fillStyle = "#7d8790"; for (var qi = 0; qi < DOCK - 28; qi += 16) x.fillRect(qi, sea - 10, 1.5, 10);
      for (var pi = 10; pi < DOCK - 30; pi += 34) { x.fillStyle = "#6b4420"; x.fillRect(pi, sea, 6, 40); }
      // Fish dealer: a stall with a striped awning, a crate of fish and the dealer
      x.fillStyle = "#e9dcc3"; x.fillRect(8, sea - 40, 58, 30);
      for (var ai = 0; ai < 6; ai++) { x.fillStyle = ai % 2 ? "#fff" : "#e63946"; x.fillRect(4 + ai * 11, sea - 50, 11, 10); }
      x.fillStyle = "#e63946"; for (ai = 0; ai < 6; ai++) { x.beginPath(); x.arc(9.5 + ai * 11, sea - 40, 5.5, 0, Math.PI); x.fillStyle = ai % 2 ? "#fff" : "#e63946"; x.fill(); }
      x.fillStyle = "#8a5a2b"; x.fillRect(10, sea - 22, 54, 12);   // counter
      drawFish(x, 2, 22, sea - 25, 0.45, 1, 0); drawFish(x, 5, 36, sea - 26, 0.45, -1, 0);
      ell(x, 52, sea - 32, 5, 5, "#f1c27d"); x.fillStyle = "#2b59c3"; x.fillRect(47, sea - 27, 10, 6); x.fillStyle = "#333"; x.fillRect(47, sea - 39, 10, 3);   // the dealer
      ell(x, 53.5, sea - 32, 0.9, 0.9, "#111");
      x.fillStyle = "#1d3557"; rr(x, 8, sea - 64, 58, 13, 4); x.fill(); x.fillStyle = "#fff"; x.font = "800 8px Lexend, system-ui, sans-serif";
      if (!F.sale) x.fillText("FISH DEALER", 11, sea - 55);
      else {
        // A sale going on: the sign becomes a bar filling up, and crates of data go from the boat to the stall
        var sp = Math.max(0, Math.min(1, 1 - (F.sale.end - now) / F.sale.ms));
        x.fillStyle = "#06d6a0"; rr(x, 10, sea - 62, Math.max(6, 54 * sp), 9, 3); x.fill();
        x.fillStyle = "#fff"; x.font = "800 7px Lexend, system-ui, sans-serif"; x.textAlign = "center"; x.fillText("SELLING " + Math.max(1, Math.ceil((F.sale.end - now) / 1000)) + " s", 37, sea - 55); x.textAlign = "left";
        for (var cr = 0; cr < 3; cr++) { var crx = 140 - ((cr / 3 + (calm ? 0 : t * 0.45)) % 1) * 70; x.fillStyle = ["#4cc9f0", "#ffd166", "#7ee081"][cr]; rr(x, crx, sea - 20, 10, 10, 2); x.fill(); }
      }
      // The shop hut
      x.fillStyle = "#4cc9f0"; rr(x, 76, sea - 42, 50, 32, 4); x.fill(); x.fillStyle = "#1d3557"; x.beginPath(); x.moveTo(71, sea - 40); x.lineTo(101, sea - 58); x.lineTo(131, sea - 40); x.fill();
      x.fillStyle = "#fff6d5"; x.fillRect(84, sea - 34, 14, 12); x.fillStyle = "#8a5a2b"; x.fillRect(104, sea - 32, 12, 22);
      x.fillStyle = "#ffd166"; rr(x, 80, sea - 70, 42, 12, 4); x.fill(); x.fillStyle = "#2a1e00"; x.font = "800 8px Lexend, system-ui, sans-serif"; x.fillText("SHOP", 91, sea - 61);
      if (p.x < 230 && !F.busy) { x.fillStyle = "rgba(10,20,40,.6)"; rr(x, 70, sea + 22, 100, 18, 8); x.fill(); x.fillStyle = "#fff"; x.font = "600 9px Lexend, system-ui, sans-serif"; x.fillText("Press B for the shop", 77, sea + 34); }
    }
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
        if (L.fight && L.t < L.fight) {
          var ft = L.t, sx = hx + Math.sin(ft * 17) * 14 + Math.sin(ft * 5) * 8, sy = sea + 14 + Math.sin(ft * 11) * 4;
          x.beginPath(); x.moveTo(tipX + Math.sin(ft * 30) * 1.5, tipY + Math.abs(Math.sin(ft * 13)) * 4); x.lineTo(sx, sy); x.stroke();
          if (Math.random() < 0.35) F.splash.push({ x: sx + (Math.random() - 0.5) * 20, y: sea, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 80, life: 0.5, c: "#bfe9ff" });
          if (!L.rings || ft - L.rings > 0.3) { L.rings = ft; ripple(sx, sea, 3, "rgba(255,255,255,.8)"); }
          x.save(); x.translate(sx, sy); x.rotate(Math.sin(ft * 21) * 0.7); x.globalAlpha = 0.8;
          drawFish(x, L.got.f, 0, 0, 0.9, Math.sin(ft * 3) > 0 ? 1 : -1, t * 2); x.restore();
        } else {
        // A bite: the float dips under, then the fish comes up and leaps out with a splash
        var u = L.t - (L.fight || 0), dip = u < 0.15 ? 6 * Math.sin(u / 0.15 * Math.PI) : 0, rise = Math.min(1, u / 0.35);
        var fy = u < 0.35 || calm ? depth - (depth - sea + 10) * rise : sea - 10 - 34 * Math.sin(Math.min(1, (u - 0.35) / 0.3) * Math.PI);
        if (u >= 0.35 && !L.splashed && !calm) { L.splashed = true; ripple(hx, sea, 12, "#bfe9ff"); }
        x.beginPath(); x.moveTo(tipX, tipY); x.lineTo(hx, Math.min(sea, fy)); x.lineTo(hx, fy); x.stroke();
        if (u < 0.35) { x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(hx, sea - 1 + dip, 3.5, 0, 7); x.fill(); }
        x.save(); x.translate(hx, fy + 8); if (u >= 0.35 && !calm) x.rotate(p.face * (0.6 - Math.min(1, (u - 0.35) / 0.3) * 1.2));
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
    for (z = 0; z < 3; z++) { var a = (z === 0 ? 0 : ZX[z]) / WW * sw, b = (z === 2 ? WW : ZX[z + 1]) / WW * sw; x.fillStyle = z > F.gear.zone ? "#555" : ZCOL[z].top; x.fillRect(sx + a, sy - 2, b - a, 6); }
    x.fillStyle = "#ffd166"; x.fillRect(sx, sy - 2, DOCK / WW * sw, 6);
    x.fillStyle = "#fff"; x.beginPath(); x.arc(sx + p.x / WW * sw, sy + 1, 4, 0, 7); x.fill();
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
    var d = xx < DOCK ? 0.35 : xx < ZX[1] ? 0.45 + 0.1 * Math.sin(xx / 90) * 0.5 : xx < ZX[2] ? 0.7 : 0.93;
    if (xx >= ZX[1] - 120 && xx < ZX[1]) d = 0.45 + (0.25 * (xx - ZX[1] + 120) / 120);
    if (xx >= ZX[2] - 120 && xx < ZX[2]) d = 0.7 + (0.23 * (xx - ZX[2] + 120) / 120);
    return sea + (vh - sea) * d + Math.sin(xx / 37) * 3;
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  // A boat with the player's face in it. level: 0 rowing boat, 1 speedboat, 2 hover boat
  function boat(x, bx, sea, level, face, img, t) {
    var bob = calm ? 0 : Math.sin(t * 2.2) * 1.5, y = sea + bob;
    x.save(); x.translate(bx, y);
    if (img && img.complete && img.naturalWidth) { x.imageSmoothingEnabled = false; x.drawImage(img, -14, -44, 28, 28); x.imageSmoothingEnabled = true; }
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
  function hud() {
    if (!F) return;
    var el = F.H.root.querySelector("#f-hud"); if (!el) return;
    if (!el.querySelector(".c-energy")) el.innerHTML = '<span class="c-energy"><span class="c-en tabnum">' + ICO.bolt + '<b></b></span><span class="c-bar" aria-hidden="true"><i></i></span></span>' +
      '<span class="pill tabnum f-bag"><span class="c-bar f-bagbar" aria-hidden="true"><i></i></span><b></b></span><span class="pill tabnum f-sold"></span>';
    var e = F.energy, full = Math.max(F.fullAt || 0, e); F.fullAt = full;
    el.querySelector(".c-en b").textContent = e + " energy";
    el.querySelector(".c-energy").className = "c-energy" + (e <= 0 ? " c-zero" : e < 8 ? " c-low" : "");
    el.querySelector(".c-energy .c-bar i").style.width = (full ? 100 * e / full : 0) + "%";
    el.querySelector(".f-bag b").textContent = "Bag " + fmt(F.bag) + " of " + fmt(F.gear.bag);
    el.querySelector(".f-bagbar i").style.width = Math.min(100, 100 * F.bag / F.gear.bag) + "%";
    el.querySelector(".f-sold").textContent = "Sold " + fmt(F.sold) + " · " + fmt(F.wallet) + " to spend";
    var w = F.H.root.querySelector("#f-empty"); if (w) w.hidden = e > 0;
    var bk = F.H.root.querySelector("#f-book b"); if (bk) bk.textContent = Object.keys(F.book).length + " of " + ((F.dex && F.dex.fish.length) || 16);
    // Redraw an open shop or fish book only when something in it changed (so buttons don't flicker)
    var pn = F.H.root.querySelector("#f-panel");
    if (pn && !pn.hidden) { var pk = [pn.getAttribute("data-show"), F.wallet, atHarbour(), F.gear.bag, F.gear.zone, F.gear.rod, F.gear.boat, Object.keys(F.book).length].join("|"); if (pn._k !== pk) { pn._k = pk; panel(pn.getAttribute("data-show")); } }
  }
  function ripple(px, py, k, c) {
    if (calm || !F) return;
    F.splash.push({ ring: 1, x: px, y: py, life: 0.7, c: c });
    for (var i = 0; i < k; i++) F.splash.push({ x: px, y: py, vx: (Math.random() - 0.5) * 70, vy: -50 - Math.random() * 70, life: 0.6, c: c });
  }
  // The fish book and the harbour shop: a window over the sea (not a list under it), with a Close button
  var KIND_SAY = { bag: "holds more data", rod: "rarer fish bite more", boat: "sails faster", zone: "a new place to fish" };
  function atHarbour() { return F && F.me.x < 230; }
  function shopOpen() { var el = F && F.H.root.querySelector("#f-panel"); return !!el && !el.hidden && el.getAttribute("data-show") === "shop"; }
  function better(u) { var g = F.gear; return u.kind === "bag" ? u.size > g.bag : u.kind === "zone" ? u.zone > g.zone : u.level > g[u.kind]; }
  function panel(which) {
    var el = F.H.root.querySelector("#f-panel"), esc = F.H.esc, dex = F.dex || { fish: [], unlocks: [], tiers: [] };
    var keep = el.getAttribute("data-show") === which ? el.scrollTop : 0;
    el.setAttribute("data-show", which);
    var head = function (t) { return '<div class="spread f-phead"><p class="g-lbl">' + t + '</p><button type="button" class="gbtn g-ghost g-small" data-close>Close</button></div>'; };
    if (which === "book") el.innerHTML = head("Fish book: every kind you've caught, and your biggest") + '<div class="f-book">' + dex.fish.map(function (f) {
      var got = F.book[f[0]] != null, fresh = got && F.bookSeen[f[0]] == null;
      if (got) F.bookSeen[f[0]] = 1;
      var where = dex.bites ? dex.bites.map(function (b, z) { return b[f[0]] ? zones()[z].name : ""; }).filter(Boolean).join(", ") : "";
      return '<div class="f-page' + (got ? "" : " f-unknown") + (fresh ? " fx-newpage" : "") + '"><img src="' + fishPic(f[0], !got) + '" alt=""><b>' + (got ? esc(f[1]) : "???") + "</b>" +
        '<span class="gm g-small" style="color:' + TIER_COL[f[2]] + '">' + esc(dex.tiers[f[2]] || "") + "</span>" +
        '<span class="gm g-small tabnum">' + (got ? "Best " + fmt(F.book[f[0]]) : fmt(f[3]) + " to " + fmt(f[4])) + "</span>" +
        (where ? '<span class="gm g-small">' + esc(where) + "</span>" : "") + "</div>"; }).join("") + "</div>";
    else {
      var here = atHarbour();
      el.innerHTML = head("Harbour shop") +
        '<p class="f-wallet"><b class="tabnum">' + fmt(F.wallet) + "</b> to spend" + (F.all ? ' <span class="gm g-small">(Teacher test: you have everything)</span>' : "") + "</p>" +
        (here ? "" : '<p class="gm g-small">Sail back to the harbour on the left to buy things.</p>') +
        '<ul class="f-shop">' + dex.unlocks.map(function (u, i) {
          if (!u.need) return "";
          var up = better(u), can = up && here && F.wallet >= u.need;
          var btn = !up ? '<span class="f-own">&#10003; ' + (F.owned.indexOf(i) >= 0 ? "Bought" : "You have this or better") + "</span>" :
            '<button type="button" class="gbtn g-small" data-buy="' + i + '"' + (can ? "" : " disabled") + ">Buy " + fmt(u.need) + "</button>";
          var short = up && F.wallet < u.need ? '<span class="gm g-small tabnum">' + fmt(u.need - F.wallet) + " more needed</span>" : "";
          return '<li class="' + (up ? "" : "f-got") + '"><span><b>' + esc(u.name) + '</b> <span class="gm g-small">' + KIND_SAY[u.kind] + "</span></span>" +
            '<span class="g-row" style="gap:8px">' + short + btn + "</span></li>"; }).join("") + "</ul>";
      el.querySelectorAll("[data-buy]").forEach(function (b) { b.onclick = function () { buy(Number(b.getAttribute("data-buy")), b); }; });
    }
    el.querySelector("[data-close]").onclick = function () { el.hidden = true; var c = F.H.root.querySelector("#f-c"); if (c) c.focus(); };
    el.hidden = false; el.scrollTop = keep;
  }
  function buy(i, b) {
    if (!F || F.buying) return;
    F.buying = true; if (b) b.disabled = true;
    F.H.call("/game/buy", { code: F.H.poll.code, i: i, x: Math.round(F.me.x) }).then(function (r) {
      if (!F) return; F.buying = false;
      if (r._status !== 200) { say(({ not_at_harbour: "Sail back to the harbour to shop.", too_dear: "You need to sell more fish first.", have_it: "You already have that or better." })[r.error] || "That didn't work. Try again.", 2200); panel("shop"); return; }
      F.gear = r.gear; F.wallet = r.wallet; F.owned = r.owned || F.owned;
      bought(r.name); hud(); panel("shop");
    }).catch(function () { if (F) { F.buying = false; panel("shop"); } });
  }

  // ---- keys and buttons ---------------------------------------------------------------------
  function typing(ev) { return ev.target && ev.target.closest && ev.target.closest("input,select,textarea"); }
  document.addEventListener("keydown", function (ev) {
    if (!F || typing(ev)) return;
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { keys.l = true; ev.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { keys.r = true; ev.preventDefault(); }
    else if (k === " " || k === "ArrowDown" || k === "s" || k === "S") { ev.preventDefault(); if (!ev.repeat) cast(); }
    else if ((k === "b" || k === "B") && !ev.repeat) { if (shopOpen()) F.H.root.querySelector("#f-panel").hidden = true; else panel("shop"); }
    else if (k === "+" || k === "=") zoomBy(1.15);
    else if (k === "-" || k === "_") zoomBy(1 / 1.15);
    else if (k === "Escape") { var pn = F.H.root.querySelector("#f-panel"); if (pn) pn.hidden = true; }
  }, true);
  document.addEventListener("keyup", function (ev) {
    var k = ev.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") keys.l = false;
    if (k === "ArrowRight" || k === "d" || k === "D") keys.r = false;
    if (F && k === " ") ev.preventDefault();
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
        '<div class="f-zoom"><button type="button" class="gbtn g-ghost g-small" id="f-zin" aria-label="Zoom in">+</button><button type="button" class="gbtn g-ghost g-small" id="f-zout" aria-label="Zoom out">&minus;</button></div>' +
        '<div class="gcard f-panel" id="f-panel" hidden></div></div>' +
        '<div class="f-card" id="f-card" role="status" hidden></div>' +
        '<div class="c-pad"><button type="button" class="gbtn g-ghost" id="f-l" aria-label="Sail left">' + ICO.left + "</button>" +
        '<button type="button" class="gbtn" id="f-c">' + ICO.cast + "Cast</button>" +
        '<button type="button" class="gbtn g-ghost" id="f-r" aria-label="Sail right">' + ICO.right + "</button></div>" +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="f-book">' + ICO.book + "Fish book <b></b></button>" +
        '<button type="button" class="gbtn g-ghost g-small" id="f-gear">' + ICO.lock + "Shop</button></div>" +
        '<p class="gm g-small c-help">Arrow keys (or A and D) to sail. Space to cast. Each cast uses energy: more in deeper water. Sail back to the harbour on the left: the fish dealer buys your catch (it takes a few seconds), then spend it in the shop (B) on bigger bags, better rods, faster boats and new places to fish. Scroll or press + and - to zoom.</p></div>' +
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
      H.root.querySelector("#f-gear").onclick = function () { toggle("shop"); };
      var cvz = H.root.querySelector("#f-cv");
      cvz.addEventListener("wheel", function (ev) { ev.preventDefault(); zoomBy(ev.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
      H.root.querySelector("#f-zin").onclick = function () { zoomBy(1.2); };
      H.root.querySelector("#f-zout").onclick = function () { zoomBy(1 / 1.2); };
      clearInterval(stClock);
      stClock = setInterval(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last && H.poll.last.phase === "live") t.textContent = H.mmss(left(H.poll.last)) + " left"; }, 250);
    }
    F.H = H;
    if (s.dex) F.dex = s.dex;
    // The server's numbers win when nothing is on the way
    if (!F.busy && !F.selling) {
      F.energy = me.energy != null ? me.energy : F.energy; F.bag = me.bag != null ? me.bag : F.bag; F.sold = Math.max(F.sold, me.sold || 0);
      if (me.gear) F.gear = me.gear; if (me.casts != null) F.casts = Math.max(F.casts, me.casts);
      if (me.wallet != null && !F.buying && !F.sale) F.wallet = me.wallet;
      // A sale this screen didn't start (the page was reloaded): carry on showing it
      if (me.selling && !F.sale && me.selling.until - F.off > Date.now()) F.sale = { amount: me.selling.amount, end: me.selling.until - F.off, ms: me.selling.until - me.selling.at }; if (me.owned) F.owned = me.owned; F.all = !!me.all;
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
  // New sea events: a banner for everyone, and a chomp if a shark bit your bag
  function seaEvents(s, me, H) {
    F.sea = s.sea || []; F.off = s.offset || 0;
    var cv = H.root.querySelector("#f-cv"), n = 0;
    var FX = window.MBZFX && { banner: function (a, b, c) { setTimeout(function () { window.MBZFX.banner(a, b, c); }, 2600 * n++); } };
    F.sea.forEach(function (e) {
      var key = e.k + e.at; if (F.seenSea[key]) return; F.seenSea[key] = 1;
      if (e.k === "shark") {
        F.sharkUntil = Date.now() + 4500;
        if (FX && cv) FX.banner("Shark attack!", cv, "Sharks are after the fish in your bag");
        var bit = me.bite && me.bite.at === e.at;
        if (!bit) say(F.bag > 0 ? "A shark swam right past you. Phew!" : "Sharks! Your bag is empty, so they leave you alone.", 3000);
      }
      if (e.k === "frenzy") { if (FX && cv) FX.banner("Fish frenzy!", cv, "Casting costs half for 25 seconds"); }
      if (e.k === "lucky") { if (FX && cv) FX.banner("Lucky tide!", cv, "Rare fish bite more for 25 seconds"); }
    });
    if (me.bite && me.bite.at !== F.biteSeen) {
      F.biteSeen = me.bite.at; F.chomp = Date.now() + 1800; F.sharkUntil = Math.max(F.sharkUntil, Date.now() + 3000);
      toast("<b>Chomp!</b> A shark took " + fmt(me.bite.lost) + " from your bag. Sell at the dock to keep your fish safe.", 5000);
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
      '<p class="gm">You sold ' + fmt(me.sold || 0) + " of data" + (me.caught ? ", from " + me.caught + " catches" : "") + ".</p></div>" +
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
  function seaHTML() {
    var bands = [0, 1, 2].map(function (z) {
      var a = (z === 0 ? DOCK : ZX[z]) / WW * 100, b = (z === 2 ? WW : ZX[z + 1]) / WW * 100;
      return '<div class="f-zone" style="left:' + a + "%;width:" + (b - a) + "%;background:linear-gradient(" + ZCOL[z].top + "," + ZCOL[z].deep + ')"><span>' + ["Coral reef", "Open sea", "Deep trench"][z] + "</span></div>"; }).join("");
    return '<div class="f-sea f-wide"><div class="f-dock"><span>Dock</span></div>' + bands + "</div>";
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
    html("#f-news", news ? '<div class="gcard"><p class="g-lbl">Big catches</p><ul class="f-news">' + news + "</ul></div>" : "");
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
      '<h2 class="g-big">Time\'s up! The class caught ' + fmt(s.total || 0) + " of data.</h2>" +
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
