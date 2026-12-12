/* Game picker tiles (host page, 2026-12-09, Zack: "more interesting icons", "hovering shows gameplay").
   Each game has a little scene (SVG, viewBox 240 x 140) and 3 "how it plays" steps.
   The scene is still until the tile is hovered or focused; then it plays a short loop in 3 beats that match
   the 3 steps (CSS .gc-* in game.css, loop length --gc-t). Touch screens play the tile nearest the middle.
   Reduced motion: no animation, the 3 steps are listed instead.
   New game: add a SCENES entry and a STEPS entry with the same id as the GAMES line in game.js pickScreen. */
(function () {
  // Shared bits
  var INK = "#2a2340";
  // Little question card (top left). Beat 1: pops in and one answer goes green.
  function quiz(x, y) {
    return '<g transform="translate(' + (x || 8) + ',' + (y || 8) + ')"><g class="a-q">' +
      '<rect width="64" height="46" rx="8" fill="#fff" stroke="' + INK + '" stroke-opacity=".18"/>' +
      '<rect x="8" y="7" width="40" height="5" rx="2.5" fill="#c9c2dc"/>' +
      '<rect x="8" y="17" width="22" height="10" rx="3" fill="#e7e3f1"/><rect class="a-qok" x="34" y="17" width="22" height="10" rx="3" fill="#e7e3f1"/>' +
      '<rect x="8" y="31" width="22" height="10" rx="3" fill="#e7e3f1"/><rect x="34" y="31" width="22" height="10" rx="3" fill="#e7e3f1"/>' +
      '<path class="a-qtick" d="M40 22l3 3 6-6" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>';
  }
  // A small person: feet at (x, y). c = top colour, h = hat/hair colour
  function kid(x, y, c, h, cls) {
    return '<g transform="translate(' + x + ',' + y + ')"><g class="' + (cls || "") + '">' +
      '<rect x="-6" y="-14" width="12" height="12" rx="4" fill="' + c + '"/><rect x="-5" y="-3" width="4" height="4" rx="1.5" fill="' + INK + '"/><rect x="1" y="-3" width="4" height="4" rx="1.5" fill="' + INK + '"/>' +
      '<circle cx="0" cy="-20" r="7" fill="#f2c49b"/><path d="M-7 -21a7 7 0 0 1 14 0z" fill="' + h + '"/>' +
      '<circle cx="-2.5" cy="-19" r="1.1" fill="' + INK + '"/><circle cx="2.5" cy="-19" r="1.1" fill="' + INK + '"/></g></g>';
  }
  function txt(x, y, s, size, fill, cls, anchor) {
    return '<text class="' + (cls || "") + '" x="' + x + '" y="' + y + '" font-family="Lexend, sans-serif" font-weight="800" font-size="' + (size || 14) + '" fill="' + (fill || "#fff") +
      '" text-anchor="' + (anchor || "middle") + '" stroke="' + INK + '" stroke-opacity=".35" stroke-width="3" paint-order="stroke">' + s + "</text>";
  }
  function coin(x, y, cls) {
    return '<g transform="translate(' + x + ',' + y + ')"><g class="' + (cls || "") + '"><circle r="7" fill="#f5c842" stroke="#c78f00" stroke-width="2"/><path d="M0 -3.5v7" stroke="#c78f00" stroke-width="2" stroke-linecap="round"/></g></g>';
  }
  function bolt(x, y, s, cls) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + (s || 1) + ')"><g class="' + (cls || "") + '"><path d="M2 -9 -5 2h5l-2 8 7-11H0z" fill="#ffd23f" stroke="#b88600" stroke-width="1.4" stroke-linejoin="round"/></g></g>';
  }
  function svg(id, body, defs) {
    return '<svg class="gc gc-' + id + '" viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      (defs ? "<defs>" + defs + "</defs>" : "") + body + "</svg>";
  }
  function grad(id, a, b) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; }

  var SCENES = {
    // Bug Hunt: answer, coins pop out, zap the 404 bug (its health drops)
    bughunt: function () {
      var legs = '<g stroke="#ff6b6b" stroke-width="5" stroke-linecap="round" fill="none"><path d="M146 70l-20-12M144 86l-24 2M148 102l-18 16M194 70l20-12M196 86l24 2M192 102l18 16M162 42l-8-16M178 42l8-16"/></g>';
      return svg("bughunt",
        '<rect width="240" height="140" fill="url(#gcBugBg)"/>' +
        '<g stroke="#4a3f86" stroke-width="2" fill="none" opacity=".7"><path d="M0 30h40v30h30M240 120h-50v-14h-30M0 110h22v-20h26M120 0v14h40"/>' +
        '<circle cx="70" cy="60" r="3" fill="#4a3f86"/><circle cx="160" cy="14" r="3" fill="#4a3f86"/><circle cx="48" cy="90" r="3" fill="#4a3f86"/></g>' +
        '<g transform="translate(122,12)"><rect width="74" height="9" rx="4.5" fill="#3a2f6e"/><rect class="a-hp" width="74" height="9" rx="4.5" fill="#4fd1c0"/></g>' +
        '<g class="a-bug">' + legs + '<ellipse cx="170" cy="88" rx="27" ry="33" fill="#ff6b6b"/><path d="M170 58v62" stroke="rgba(0,0,0,.2)" stroke-width="3"/>' +
        '<circle cx="170" cy="50" r="15" fill="#ff6b6b"/><circle cx="164" cy="47" r="4.5" fill="#fff"/><circle cx="176" cy="47" r="4.5" fill="#fff"/><circle cx="165" cy="48" r="2.2" fill="' + INK + '"/><circle cx="177" cy="48" r="2.2" fill="' + INK + '"/>' +
        '<text x="170" y="96" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="800" font-size="14" fill="rgba(0,0,0,.3)">404</text></g>' +
        '<g class="a-zap"><path d="M64 100 96 84l-6 12 34-20-8 14 22-8" fill="none" stroke="#ffe066" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M64 100 96 84l-6 12 34-20-8 14 22-8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>' +
        '<g class="a-hit"><circle cx="160" cy="80" r="26" fill="#ffe066" opacity=".35"/></g>' +
        kid(52, 124, "#4fd1c0", "#6b3fa0") +
        coin(22, 126) + coin(34, 129) + coin(18, 116) +
        coin(76, 100, "a-c1") + coin(90, 92, "a-c2") + coin(104, 102, "a-c3") + txt(92, 78, "+30", 14, "#ffe066", "a-plus") +
        quiz(),
        grad("gcBugBg", "#2a2150", "#1a1433"));
    },
    // Fort Fight: answer, the wall grows, a snowball flies over and knocks a brick off
    fort: function () {
      var brick = function (x, y, cls) { return '<rect class="' + (cls || "") + '" x="' + x + '" y="' + y + '" width="15" height="9" rx="3" fill="#fff" stroke="#a8c8e6" stroke-width="1.5"/>'; };
      var wall = "", top = "";
      for (var i = 0; i < 4; i++) wall += brick(14 + i * 16, 109) + (i < 3 ? brick(22 + i * 16, 100) : "");
      top = brick(30, 91, "a-b1") + brick(46, 91, "a-b2");
      return svg("fort",
        '<rect width="240" height="140" fill="url(#gcFortSky)"/>' +
        '<g fill="#fff" opacity=".9"><circle cx="40" cy="70" r="1.6"/><circle cx="120" cy="40" r="1.4"/><circle cx="200" cy="22" r="1.8"/><circle cx="96" cy="66" r="1.2"/><circle cx="160" cy="58" r="1.5"/><circle cx="222" cy="70" r="1.2"/></g>' +
        '<path d="M0 112q60-14 120-4t120-6v38H0z" fill="#f4f9ff"/><path d="M0 124q80-10 160 0t80-2v18H0z" fill="#e3f0fb"/>' +
        kid(44, 104, "#e5484d", "#b02a2f", "a-me") + wall + top +
        '<g class="a-ig"><path d="M164 116a28 26 0 0 1 56 0z" fill="#fff" stroke="#a8c8e6" stroke-width="2"/><path d="M178 116a10 11 0 0 1 20 0z" fill="#a8c8e6"/>' +
        '<path d="M170 100h44M180 88h26" stroke="#cfe2f3" stroke-width="2"/></g>' +
        '<g class="a-brick">' + brick(190, 84) + "</g>" +
        kid(206, 96, "#0e9fb8", "#0b6c7d") +
        '<g class="a-bx"><g class="a-by"><circle cx="54" cy="76" r="7" fill="#fff" stroke="#6f9cc8" stroke-width="2"/></g></g>' +
        '<g class="a-splat"><path d="M196 80l4-9 3 8 8-5-4 8 9 1-8 4 5 7-8-3-2 8-3-8-7 4 3-7-8-2 8-3z" fill="#fff" stroke="#a8c8e6" stroke-width="1.2"/></g>' +
        bolt(92, 30, 1.3, "a-e1") + txt(110, 36, "+10", 13, "#ffd23f", "a-plus", "start") +
        quiz(),
        grad("gcFortSky", "#bfe1ff", "#eef7ff"));
    },
    // Server Tycoon: answer, bytes float up, a new server slides in
    tycoon: function () {
      var rack = function (x, h, cls) {
        var y = 118 - h, s = '<g class="' + (cls || "") + '"><rect x="' + x + '" y="' + y + '" width="34" height="' + h + '" rx="4" fill="#2f3f68" stroke="#4d64a3" stroke-width="2"/>';
        for (var yy = y + 8, n = 0; yy < 112; yy += 13, n++) s += '<rect x="' + (x + 5) + '" y="' + yy + '" width="18" height="6" rx="2" fill="#1d2848"/><circle class="a-led' + (n % 3) + '" cx="' + (x + 28) + '" cy="' + (yy + 3) + '" r="2.4" fill="' + ["#4fd1c0", "#ffd23f", "#4fd1c0"][n % 3] + '"/>';
        return s + "</g>"; };
      return svg("tycoon",
        '<rect width="240" height="140" fill="url(#gcTyBg)"/><path d="M0 118h240v22H0z" fill="#121a33"/><path d="M0 118h240" stroke="#3b4c80" stroke-width="2"/>' +
        '<g stroke="#2b3a66" stroke-width="1.5"><path d="M20 130h200M50 122l-10 18M120 122v18M190 122l10 18"/></g>' +
        rack(64, 64) + rack(104, 78) + rack(144, 52) + rack(190, 92, "a-new") +
        '<g class="a-spark" fill="#ffd23f"><path d="M207 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M226 34l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/></g>' +
        txt(81, 46, "+5 KB", 12, "#4fd1c0", "a-by1") + txt(121, 30, "+5 KB", 12, "#4fd1c0", "a-by2") + txt(161, 56, "+5 KB", 12, "#4fd1c0", "a-by3") +
        quiz(),
        grad("gcTyBg", "#1f2b52", "#16203f"));
    },
    // Paint Rush: answer, run along painting squares blue, jump up, paint more and punch the other team
    paint: function () {
      var sq = function (x, y, base, cls) { return '<rect class="' + (cls || "") + '" x="' + x + '" y="' + y + '" width="13" height="8" rx="1.5" fill="' + base + '"/>'; };
      var B = "#3e7bfa", O = "#ff9a1f", G = "#d7cfc4", row = "", i;
      for (i = 0; i < 16; i++) {
        var x = 16 + i * 13.5, c = i < 3 ? B : i > 11 ? O : G, cls = i >= 3 && i <= 5 ? "a-pa" : i >= 6 && i <= 8 ? "a-pb" : "";
        row += sq(x, 118, c, cls);
      }
      for (i = 0; i < 6; i++) row += sq(126 + i * 13.5, 76, i > 3 ? O : G, i < 3 ? "a-pc" : "");
      for (i = 0; i < 4; i++) row += sq(20 + i * 13.5, 70, B);
      return svg("paint",
        '<rect width="240" height="140" fill="url(#gcPaintBg)"/>' +
        '<g fill="#fff" opacity=".7"><ellipse cx="110" cy="24" rx="22" ry="8"/><ellipse cx="196" cy="40" rx="18" ry="6"/></g>' +
        '<rect x="12" y="126" width="224" height="14" fill="#8a7d6b"/><rect x="122" y="84" width="86" height="6" fill="#8a7d6b"/><rect x="16" y="78" width="58" height="6" fill="#8a7d6b"/>' +
        row +
        kid(186, 76, O, "#a35a00", "a-foe") +
        '<g class="a-run">' + kid(52, 118, B, "#1d4fb8") +
        '<g class="a-punch"><rect x="56" y="104" width="12" height="4" rx="2" fill="' + B + '"/><rect x="66" y="100" width="9" height="9" rx="3" fill="#f2c49b" stroke="' + INK + '" stroke-opacity=".5"/></g></g>' +
        '<g class="a-pow"><path d="M184 44l4-9 3 8 8-5-4 8 9 1-8 4 5 7-8-3-2 8-3-8-7 4 3-7-8-2 8-3z" fill="#ffd23f" stroke="#b88600" stroke-width="1.2"/></g>' +
        txt(186, 30, "POW!", 12, "#ffd23f", "a-pow") +
        bolt(92, 30, 1.3, "a-e1") + txt(110, 36, "+10", 13, "#ffd23f", "a-plus", "start") +
        quiz(),
        grad("gcPaintBg", "#ffe9cf", "#fff7ee"));
    },
    // Cloud Climb: answer, jump up the ledges, reach the cloud
    climb: function () {
      var ledge = function (x, y, w, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="7" rx="3.5" fill="' + c + '"/>'; };
      return svg("climb",
        '<rect width="240" height="140" fill="url(#gcClimbSky)"/>' +
        '<circle cx="30" cy="112" r="40" fill="#fff" opacity=".25"/>' +
        '<g class="a-cloud"><path d="M168 44a14 14 0 0 1 8-26 18 18 0 0 1 34 4 12 12 0 0 1 10 22z" fill="#fff" stroke="#9fd0f2" stroke-width="2"/>' +
        '<rect x="186" y="27" width="14" height="10" rx="2" fill="none" stroke="#5aa7dc" stroke-width="2"/><path d="M190 31h6M190 34h4" stroke="#5aa7dc" stroke-width="1.6"/></g>' +
        ledge(30, 120, 34, "#30a46c") + ledge(84, 98, 30, "#8e4ec6") + ledge(126, 74, 30, "#e5484d") + ledge(168, 50, 40, "#f3f8ff") +
        '<g class="a-jump">' + kid(46, 120, "#ff9a1f", "#7a3d00") + "</g>" +
        '<g class="a-spark" fill="#ffd23f"><path d="M150 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M226 56l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/></g>' +
        bolt(92, 30, 1.3, "a-e1") + txt(110, 36, "+10", 13, "#ffd23f", "a-plus", "start") +
        quiz(),
        grad("gcClimbSky", "#8fd0ff", "#e3f4ff"));
    },
    // Data Fishing: answer, cast the line down, pull up a big data fish
    fish: function () {
      var fish = function (x, y, c, s, cls) { return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')"><g class="' + (cls || "") + '"><path d="M0 0c8-9 22-9 28 0-6 9-20 9-28 0zM28 0l9-7v14z" fill="' + c + '"/><circle cx="7" cy="-1.5" r="1.6" fill="' + INK + '"/></g></g>'; };
      return svg("fish",
        '<rect width="240" height="140" fill="url(#gcFishSky)"/><circle cx="208" cy="30" r="14" fill="#ffd37a"/>' +
        '<rect y="56" width="240" height="84" fill="url(#gcFishSea)"/><path d="M0 56q15-5 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0" fill="none" stroke="#bfe6ff" stroke-width="2.5"/>' +
        '<g opacity=".55">' + fish(30, 92, "#7fdcc9", 0.6, "a-sw1") + fish(190, 112, "#ffb4a2", 0.7, "a-sw2") + fish(60, 124, "#ffe08a", 0.5, "a-sw1") + "</g>" +
        '<path d="M150 22l26-16" stroke="#6b4a2b" stroke-width="2.5" stroke-linecap="round"/>' +
        '<g class="a-line"><path d="M176 6v54" stroke="#fff" stroke-width="1.3"/></g>' +
        '<g class="a-catch">' + fish(176, 118, "#4fd1c0", 1.1) + txt(194, 104, "2 GB", 12, "#fff", "a-gb") + "</g>" +
        '<path d="M120 50h56l-8 12h-40z" fill="#c4703a"/><path d="M118 50h60" stroke="#8a4a22" stroke-width="3" stroke-linecap="round"/>' +
        kid(148, 50, "#e5484d", "#ffd23f") +
        bolt(92, 30, 1.3, "a-e1") + txt(110, 36, "+10", 13, "#ffd23f", "a-plus", "start") +
        quiz(),
        grad("gcFishSky", "#ffe3b8", "#ffd0c2") + grad("gcFishSea", "#3aa0d8", "#0b4f80"));
    },
    // Pixel Pictures: one pupil draws, the class guesses, the right guess scores
    draw: function () {
      var bub = function (x, y, w, s, cls, good) {
        return '<g class="' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="20" rx="10" fill="' + (good ? "#30a46c" : "#fff") + '" stroke="' + (good ? "#1f7a4d" : "#cfc8e0") + '" stroke-width="1.5"/>' +
          '<text x="' + (x + w / 2) + '" y="' + (y + 14) + '" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="700" font-size="11" fill="' + (good ? "#fff" : INK) + '">' + s + "</text></g>"; };
      var grid = "";
      for (var gx = 18; gx < 132; gx += 12) grid += '<path d="M' + gx + ' 14v112"/>';
      for (var gy = 14; gy < 128; gy += 12) grid += '<path d="M14 ' + gy + 'h116"/>';
      return svg("draw",
        '<rect width="240" height="140" fill="#efe8fb"/>' +
        '<rect x="10" y="10" width="124" height="120" rx="10" fill="#fff" stroke="#cfc4ea" stroke-width="2"/>' +
        '<g stroke="#efeaf8" stroke-width="1">' + grid + "</g>" +
        '<path class="a-ink" pathLength="1" d="M34 34h76v50H34zM72 84v16M54 104h36" fill="none" stroke="#8e4ec6" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<g class="a-pen"><g transform="translate(108,96) rotate(35)"><rect x="-4" y="-30" width="8" height="26" rx="2" fill="#ffd23f" stroke="' + INK + '" stroke-opacity=".3"/><path d="M-4 -4h8l-4 8z" fill="#f2c49b"/><rect x="-4" y="-34" width="8" height="6" rx="2" fill="#ff8fa3"/></g></g>' +
        bub(146, 20, 62, "Mouse?", "a-g1") + bub(158, 48, 70, "Laptop?", "a-g2") + bub(144, 78, 80, "Monitor!", "a-g3", true) +
        txt(188, 122, "+100", 15, "#ffd23f", "a-plus"),
        "");
    },
    // Pin Point: look at the street, drop a pin, see how close you were
    geo: function () {
      return svg("geo",
        '<rect width="240" height="140" fill="#dff1ff"/>' +
        '<g class="a-pan"><g fill="#a6b7d6"><rect x="-10" y="44" width="26" height="60"/><rect x="20" y="30" width="22" height="74"/><rect x="46" y="54" width="30" height="50"/><rect x="80" y="38" width="24" height="66"/><rect x="108" y="60" width="28" height="44"/><rect x="140" y="34" width="22" height="70"/></g>' +
        '<g fill="#fff" opacity=".7"><rect x="24" y="38" width="5" height="6"/><rect x="33" y="38" width="5" height="6"/><rect x="24" y="52" width="5" height="6"/><rect x="84" y="46" width="5" height="6"/><rect x="93" y="46" width="5" height="6"/><rect x="144" y="44" width="5" height="6"/><rect x="52" y="62" width="5" height="6"/></g>' +
        '<g fill="#30a46c"><circle cx="18" cy="96" r="9"/><circle cx="108" cy="96" r="8"/></g></g>' +
        '<path d="M0 104h132v36H0z" fill="#6f7a8c"/><path d="M8 122h18M44 122h18M80 122h18M116 122h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
        '<g fill="#fff" opacity=".9"><path d="M14 60a10 10 0 0 1 18-4 7 7 0 0 1 4 12H16a5 5 0 0 1-2-8z" transform="translate(70,-36)"/></g>' +
        '<rect x="126" y="12" width="106" height="116" rx="12" fill="#bfe3ff" stroke="#fff" stroke-width="4"/>' +
        '<path d="M140 40q14-14 32-6 12 6 10 20-4 12-20 10-14 8-22-6-4-10 0-18zM190 70q16-8 30 4 6 14-6 22-14 6-22-4-8-10-2-22zM148 92q10-4 16 6-2 12-12 12-10-4-4-18z" fill="#7fcf8f"/>' +
        '<g class="a-real"><circle cx="206" cy="84" r="5" fill="#ffd23f" stroke="#b88600" stroke-width="2"/></g>' +
        '<path class="a-dist" pathLength="1" d="M168 56L206 84" stroke="' + INK + '" stroke-width="2.5" stroke-dasharray=".07 .05" fill="none" stroke-linecap="round"/>' +
        '<g class="a-pin"><path d="M168 56c-8-10-10-14-10-18a10 10 0 0 1 20 0c0 4-2 8-10 18z" fill="#e5484d" stroke="#fff" stroke-width="2"/><circle cx="168" cy="38" r="3.5" fill="#fff"/></g>' +
        txt(200, 116, "300 km", 12, "#fff", "a-km"),
        "");
    },
    // Dotpath (/play/dotpath/, a "Play on your own" tile): read the code, press the arrows, reach the star.
    // Beat 1: the highlight reads down the 3 lines. Beats 2-3: each line runs again, its arrow key goes down and the bot moves.
    codebot: function () {
      var key = function (x, cls, d) {
        return '<g transform="translate(' + x + ',100)"><g class="' + cls + '"><rect width="26" height="24" rx="6" fill="#fff" stroke="#cfc4ea" stroke-width="2"/>' +
          '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></g>'; };
      var line = function (y, dot, word) {
        return '<circle cx="20" cy="' + y + '" r="4.5" fill="' + dot + '"/>' +
          '<text x="30" y="' + (y + 4.5) + '" font-family="ui-monospace, Menlo, Consolas, monospace" font-weight="700" font-size="13" fill="' + INK + '">' + word + "</text>"; };
      var cells = "";
      for (var cx = 0; cx < 3; cx++) for (var cy = 0; cy < 2; cy++)
        cells += '<rect x="' + (112 + cx * 44) + '" y="' + (30 + cy * 44) + '" width="40" height="40" rx="8" fill="' + ((cx + cy) % 2 ? "#e2daf4" : "#f7f4fc") + '"/>';
      return svg("codebot",
        '<rect width="240" height="140" fill="#efe8fb"/>' +
        '<rect x="6" y="8" width="96" height="78" rx="10" fill="#fff" stroke="#cfc4ea" stroke-width="2"/>' +
        '<rect class="a-hl" x="10" y="12" width="88" height="20" rx="6" fill="#ffe9a8"/>' +
        line(22, "#e5484d", "right()") + line(44, "#30a46c", "up()") + line(66, "#3e8ed0", "right()") +
        key(14, "a-kl", "M17 12H9m3-4-4 4 4 4") + key(42, "a-ku", "M13 17V8m-4 4 4-4 4 4") + key(70, "a-kr", "M9 12h8m-3-4 4 4-4 4") +
        cells +
        '<path d="M132 94h44v-44h44" fill="none" stroke="#b9aadf" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>' +
        '<g transform="translate(220,50)"><g class="a-goal"><path d="M0 -13l3.8 7.7 8.5 1.2-6.2 6 1.5 8.4L0 6.3l-7.6 4 1.5-8.4-6.2-6 8.5-1.2z" fill="#ffd23f" stroke="#b88600" stroke-width="1.6" stroke-linejoin="round"/></g></g>' +
        '<g transform="translate(132,94)"><g class="a-bot"><circle r="14" fill="#8e4ec6"/><rect x="-8" y="-6" width="16" height="9" rx="4" fill="#fff"/>' +
        '<circle cx="-3.5" cy="-1.5" r="2" fill="' + INK + '"/><circle cx="3.5" cy="-1.5" r="2" fill="' + INK + '"/></g></g>',
        "");
    },
    // Bumper Ball (/play/bumper-ball/, a "Play on your own" tile): kart drives into the big ball, it rolls into the goal
    bumper: function () {
      var kart = function (x, y, c, d) {
        return '<ellipse cx="' + x + '" cy="' + (y + 6) + '" rx="22" ry="12" fill="' + d + '"/><ellipse cx="' + x + '" cy="' + y + '" rx="22" ry="12" fill="' + c + '" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="' + x + '" cy="' + (y - 10) + '" r="10" fill="#f2c49b"/><path d="M' + (x - 10) + ' ' + (y - 11) + 'a10 10 0 0 1 20 0z" fill="' + INK + '"/>' +
          '<circle cx="' + (x - 3.5) + '" cy="' + (y - 9) + '" r="1.3" fill="' + INK + '"/><circle cx="' + (x + 3.5) + '" cy="' + (y - 9) + '" r="1.3" fill="' + INK + '"/>'; };
      return svg("bumper",
        '<rect width="240" height="140" fill="#3f8f63"/><rect width="240" height="22" fill="#4a54a0"/>' +
        '<rect x="0" y="22" width="40" height="118" fill="#3f7be0" fill-opacity=".14"/><rect x="200" y="22" width="40" height="118" fill="#f08c2e" fill-opacity=".14"/>' +
        '<path d="M120 22v118" stroke="#fff" stroke-opacity=".7" stroke-width="2.5"/>' +
        '<rect x="226" y="58" width="14" height="44" fill="#12152e"/><rect x="226" y="58" width="14" height="44" fill="#f08c2e" fill-opacity=".5"/><path d="M226 58v44" stroke="#f08c2e" stroke-width="4"/>' +
        '<g transform="translate(58,92)"><g class="a-kart">' + kart(0, 0, "#3f7be0", "#1f4a9a") + "</g></g>" +
        '<g transform="translate(118,84)"><g class="a-ball"><ellipse cx="0" cy="16" rx="15" ry="6" fill="#000" fill-opacity=".25"/><circle r="16" fill="#eef1ff" stroke="#5a62a8" stroke-width="2.5"/>' +
        '<path d="M-14 3q14 7 28 0" fill="none" stroke="#5a62a8" stroke-opacity=".5" stroke-width="2"/></g></g>' +
        kart(176, 52, "#f08c2e", "#a8580f") +
        txt(180, 128, "GOAL!", 16, "#ffd23f", "a-goal"),
        "");
    },
    // Typing game (coming soon, a "Play on your own" tile): keys light up, the word fills in, the car races to the flag
    typing: function () {
      var keys = "", lit = { "1,0": "a-k1", "2,5": "a-k2", "2,2": "a-k3" };   // r, a, m
      [[18, 10], [24, 9], [33, 7]].forEach(function (r, ri) {
        for (var i = 0; i < r[1]; i++) {
          var c = lit[ri + "," + i];
          keys += '<rect' + (c ? ' class="' + c + '"' : "") + ' x="' + (r[0] + i * 19) + '" y="' + (84 + ri * 17) + '" width="16" height="14" rx="3.5" fill="#fff" stroke="#bfe0d0" stroke-width="1.5"/>';
        }
      });
      var road = "", flag = "";
      for (var rx = 0; rx < 280; rx += 30) road += '<path d="M' + rx + ' 52h14"/>';
      for (var fy = 0; fy < 8; fy++) flag += '<rect x="' + (fy % 2 ? 3 : 0) + '" y="' + fy * 4 + '" width="3" height="4" fill="' + INK + '"/>';
      return svg("typing",
        '<rect width="240" height="140" fill="#e6f6ef"/>' +
        '<rect x="0" y="34" width="240" height="36" fill="#5d6779"/><g class="a-road" stroke="#fff" stroke-width="3" stroke-linecap="round">' + road + "</g>" +
        '<rect x="0" y="30" width="240" height="4" fill="#30a46c"/><rect x="0" y="70" width="240" height="4" fill="#30a46c"/>' +
        '<g transform="translate(222,36)"><rect width="6" height="32" fill="#fff"/>' + flag + "</g>" +
        '<g transform="translate(40,52)"><g class="a-car"><rect x="-22" y="-9" width="44" height="16" rx="7" fill="#e5484d"/><path d="M-10 -9l5-8h14l6 8z" fill="#ff8a8e"/><path d="M-6 -10l3-5h6v5zM5 -10v-5h3l4 5z" fill="#cdeefc"/>' +
        '<circle cx="-12" cy="8" r="5" fill="' + INK + '"/><circle cx="12" cy="8" r="5" fill="' + INK + '"/><circle cx="-12" cy="8" r="2" fill="#c9c2dc"/><circle cx="12" cy="8" r="2" fill="#c9c2dc"/></g></g>' +
        '<rect x="8" y="6" width="96" height="22" rx="8" fill="#fff" stroke="#bfe0d0" stroke-width="1.5"/>' +
        '<text x="18" y="22" font-family="ui-monospace, Menlo, Consolas, monospace" font-weight="700" font-size="15" fill="#b5acc9">ram</text>' +
        '<text x="18" y="22" font-family="ui-monospace, Menlo, Consolas, monospace" font-weight="700" font-size="15" fill="#1f7a4d"><tspan class="a-t1">r</tspan><tspan class="a-t2">a</tspan><tspan class="a-t3">m</tspan></text>' +
        '<rect x="12" y="78" width="204" height="58" rx="9" fill="#d2ecdf"/>' + keys +
        txt(124, 22, "+1 word", 13, "#ffd23f", "a-plus", "start"),
        "");
    }
  };
  var STEPS = {
    bughunt: ["Answer questions", "Earn gems", "Zap the 404 bug"],
    fort: ["Answer for energy", "Build your fort", "Throw snowballs"],
    tycoon: ["Answer questions", "Earn gems", "Buy more servers"],
    paint: ["Answer for energy", "Run, jump and paint", "Punch the other team"],
    climb: ["Answer for energy", "Jump up the ledges", "Reach the cloud"],
    fish: ["Answer for energy", "Cast your line", "Catch big data fish"],
    draw: ["One pupil draws", "Everyone guesses", "Fast guesses win"],
    geo: ["Look around", "Drop a pin", "Closest wins"],
    codebot: ["Read the code", "Press the arrows", "Reach the star"],
    typing: ["Learn the keys", "Type the words", "Race to the flag"],
    race: ["Type the text", "Fix any red letters", "First to finish wins"],
    bumper: ["Answer for boost", "Drive into the ball", "Score in their goal"]
  };

  // The art box for one tile: scene + "how it plays" strip
  function art(id) {
    var s = STEPS[id];
    if (!SCENES[id] || !s) return "";
    return SCENES[id]() +
      '<span class="gc-how">' + s.map(function (t, i) { return '<span class="gc-st gc-s' + (i + 1) + '"><i>' + (i + 1) + "</i>" + t + "</span>"; }).join("") +
      '<span class="gc-st gc-s0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>How it plays</span>' +
      '<span class="gc-dots"><i></i><i></i><i></i></span></span>';
  }
  function stepsText(id) { var s = STEPS[id]; return s ? "How it plays: " + s.map(function (t, i) { return (i + 1) + ". " + t; }).join(", ") + "." : ""; }

  // Touch screens can't hover: play the tile nearest the middle of the screen instead
  function wire(root) {
    if (!window.matchMedia || matchMedia("(hover: hover)").matches || !("IntersectionObserver" in window)) return;
    var tiles = [].slice.call(root.querySelectorAll(".g-tile")), seen = new Map(), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen.set(e.target, e.intersectionRatio); });
      var best = null, b = 0.6;
      tiles.forEach(function (t) { var r = seen.get(t) || 0; if (r > b) { b = r; best = t; } });
      tiles.forEach(function (t) { t.classList.toggle("gc-play", t === best); });
    }, { threshold: [0, 0.6, 0.8, 1] });
    tiles.forEach(function (t) { io.observe(t); });
  }

  window.MBZ_CARDS = { scene: function (id) { return SCENES[id] ? SCENES[id]() : ""; }, art: art, steps: stepsText, list: function (id) { return STEPS[id] || []; }, wire: wire, has: function (id) { return !!SCENES[id]; } };
})();
