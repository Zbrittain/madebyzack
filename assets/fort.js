/* Fort Fight: answer questions at your own pace for energy, roll snowballs (or fill water balloons in the
   summer look) and throw them at classmates. Forts block hits. The server (backend/api/fort.mjs) works out
   everything; game.js runs joining, the lobby and polling, then hands each state to
   MBZ_FORT.student(s, H) or MBZ_FORT.host(s, H). */
(function () {
  // The two looks. Same game, different words and colours.
  var LOOKS = {
    snow: { ball: "snowball", balls: "snowballs", roll: "Roll a snowball", forts: ["Snow wall", "Ice wall", "Igloo"],
            boost: "Blizzard", boostTip: "Every snowball rolled counts double for 30 seconds", shrink: "Thaw", shrinkTip: "Every fort melts to half its bricks",
            teams: ["Polar Bears", "Penguins"], brick: ["#ffffff", "#cfefff", "#e8f6ff"], edge: "#6f8fae", ballFill: "#ffffff" },
    summer: { ball: "water balloon", balls: "water balloons", roll: "Fill a water balloon", forts: ["Sand wall", "Sandcastle", "Beach fort"],
            boost: "Splash time", boostTip: "Every water balloon filled counts double for 30 seconds", shrink: "Big wave", shrinkTip: "A wave washes every fort down to half its bricks",
            teams: ["Crabs", "Seagulls"], brick: ["#f2d58f", "#e9c46a", "#f4a259"], edge: "#9a6f24", ballFill: "#5ec8f2" }
  };
  var lookOf = function (s) { return LOOKS[(s.settings && s.settings.look) || "snow"] || LOOKS.snow; };
  var BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
  function ballSVG(L, giant) {
    var r = giant ? 10 : 7;
    return '<svg class="f-ball' + (giant ? " f-giant" : "") + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="' + r + '" fill="' + L.ballFill + '" stroke="' + L.edge + '" stroke-width="2"/>' +
      '<circle cx="' + (12 - r / 3) + '" cy="' + (12 - r / 3) + '" r="' + r / 4 + '" fill="#fff" fill-opacity=".7"/></svg>';
  }
  // A fort: a row of bricks, taller with each level. Knocked out bricks show as faint outlines.
  function fortSVG(L, f, wide) {
    f = f || { lv: 0, bricks: 3, max: 3 };
    var per = f.max <= 3 ? 3 : f.max <= 5 ? 3 : 4, rows = Math.ceil(f.max / per), bw = 16, bh = 10, w = per * bw + 8, h = rows * bh + (f.lv === 2 ? 10 : 2), out = "";
    for (var i = 0; i < f.max; i++) {
      var row = Math.floor(i / per), col = i % per, x = 4 + col * bw + (row % 2 ? 4 : 0), y = h - (row + 1) * bh;
      var on = i < f.bricks;
      out += '<rect x="' + x + '" y="' + y + '" width="' + (bw - 2) + '" height="' + (bh - 2) + '" rx="2" fill="' + (on ? L.brick[f.lv] : "none") + '" stroke="' + L.edge + '"' + (on ? "" : ' stroke-dasharray="2 2" stroke-opacity=".6"') + "/>";
    }
    if (f.lv === 2) out += '<path d="M4 10 Q' + w / 2 + ' -6 ' + (w - 4) + ' 10" fill="none" stroke="' + L.edge + '" stroke-width="2"/>';
    return '<svg class="f-fort' + (wide ? " f-wide" : "") + '" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + L.forts[f.lv] + ", " + f.bricks + " of " + f.max + ' bricks">' + out + "</svg>";
  }
  function body(H, p) { return p.look && p.look !== "guest" && window.MBZA ? '<span class="f-body">' + window.MBZA.svg("3 -1 26 38", p.look) + "</span>" : '<span class="f-body f-headonly">' + H.face(p) + "</span>"; }
  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A snow fort and snowballs">' +
      '<path d="M40 130 Q100 40 160 130Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M84 130 v-22 a16 16 0 0 1 32 0 v22" fill="none" stroke="currentColor" stroke-width="5"/>' +
      '<path d="M60 104 h80 M50 118 h100" stroke="currentColor" stroke-width="3" stroke-opacity=".5"/>' +
      '<circle cx="168" cy="54" r="12" fill="#8fe3ff"/><circle cx="140" cy="30" r="8" fill="#8fe3ff" fill-opacity=".7"/><circle cx="30" cy="60" r="9" fill="#f2d58f"/></svg>';
  }
  function fmt(n) { return Math.round(n || 0).toLocaleString("en-GB"); }
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }
  var clock = null, shownN = -1, busy = false, parts = {}, Hcur = null;
  function tick(fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  // Only redraw a part when what it shows has changed, so buttons keep focus between polls
  function put(H, id, html) { if (parts[id] === html) return; var el = H.root.querySelector("#" + id); if (el) { el.innerHTML = html; parts[id] = html; } }
  function energyHTML(e) {
    return '<span class="c-energy' + (e <= 0 ? " c-zero" : "") + '"><span class="c-en tabnum">' + BOLT + "<b>" + fmt(e) + '</b></span><span class="c-bar" aria-hidden="true"><i style="width:' + Math.min(100, e) + '%"></i></span></span>';
  }
  function teamName(s, t) { return lookOf(s).teams[t] || "Team " + (t + 1); }
  function feedHTML(s, H, forHost) {
    var L = lookOf(s);
    return (s.feed || []).map(function (f) {
      if (f.k === "thaw") return '<div class="f-blk">' + L.shrink + "! Every fort lost half its bricks.</div>";
      var who = function (n, me) { return me && !forHost ? "you" : H.esc(n); };
      var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
      var giant = f.g ? "giant " : "";
      if (f.k === "hit") return '<div class="f-hit">' + cap(who(f.from, f.fromMe)) + " hit " + who(f.to, f.toMe) + " with a " + giant + L.ball + (f.lose ? ": -" + f.lose + " points" : "") + "</div>";
      return '<div class="f-blk">' + cap(who(f.to, f.toMe)) + (f.toMe && !forHost ? "r" : "'s") + " fort blocked " + who(f.from, f.fromMe) + (f.fromMe && !forHost ? "r" : "'s") + " " + giant + L.ball + "</div>";
    }).join("");
  }

  // ---- animations (2026-12-08) ---------------------------------------------------------
  // Balls fly in an arc and splat (or knock bricks off a fort), hits splat on your screen, energy zips into the bar,
  // and the teacher's board shows every throw. All short, no flashing, and none at all if the device asks for less motion.
  function still() { return document.hidden || document.documentElement.getAttribute("data-motion") === "reduce"; }   // the site's setting, not the computer's (see fx.js)
  function layer(H) {
    var el = H.root.querySelector(".fx-layer");
    if (!el) { el = document.createElement("div"); el.className = "fx-layer"; el.setAttribute("aria-hidden", "true"); H.root.appendChild(el); }
    return el;
  }
  function spot(el, dy) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + (dy || 0) * r.height }; }
  function spawn(H, html, at, cls) {
    var d = document.createElement("div"); d.className = "fx" + (cls ? " " + cls : ""); d.innerHTML = html;
    d.style.left = at.x + "px"; d.style.top = at.y + "px"; layer(H).appendChild(d); return d;
  }
  function play(el, frames, ms, easing, delay) {
    return new Promise(function (done) {
      var over = false, end = function () { if (over) return; over = true; el.remove(); done(); };
      if (!el.animate) return end();
      el.animate(frames, { duration: ms, easing: easing || "ease-out", delay: delay || 0, fill: "both" }).onfinish = end;
      setTimeout(end, ms + (delay || 0) + 200);
    });
  }
  function bump(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, 1200); }
  function fly(H, L, a, b, giant, scale) {
    var size = (giant ? 48 : 30) * (scale || 1), dx = b.x - a.x, dy = b.y - a.y, dist = Math.sqrt(dx * dx + dy * dy),
        lift = Math.min(240, 50 + dist * 0.35), frames = [];
    for (var i = 0; i <= 16; i++) {
      var t = i / 16;
      frames.push({ transform: "translate(" + (dx * t).toFixed(1) + "px," + (dy * t - lift * 4 * t * (1 - t)).toFixed(1) + "px) rotate(" + Math.round(t * (giant ? 280 : 520)) + "deg) scale(" + (1 + 0.3 * Math.sin(Math.PI * t)).toFixed(2) + ")" });
    }
    var el = spawn(H, '<span class="fx-sz" style="width:' + size + "px;height:" + size + 'px">' + ballSVG(L, giant) + "</span>", a, "fx-ball");
    return play(el, frames, (giant ? 800 : 540) + Math.min(260, dist * 0.3), "cubic-bezier(.35,.1,.65,1)");
  }
  function blob(L, size, drips) {
    var lobes = "";
    for (var i = 0; i < 8; i++) { var an = i * Math.PI / 4 + (i % 2) * 0.3, rr = 27 + (i % 3) * 4; lobes += '<circle cx="' + (Math.cos(an) * rr).toFixed(1) + '" cy="' + (Math.sin(an) * rr).toFixed(1) + '" r="' + (8 + (i % 3) * 3) + '"/>'; }
    if (drips) lobes += '<path d="M-14 20v24a5 5 0 0 0 10 0V20zM8 22v14a4 4 0 0 0 8 0V22z"/>';
    return '<span class="fx-sz" style="width:' + size + "px;height:" + size + "px;filter:drop-shadow(0 0 1.5px " + L.edge + ') drop-shadow(0 3px 4px rgba(0,0,0,.25))"><svg viewBox="-50 -50 100 100"><g fill="' + L.ballFill + '" fill-opacity=".95"><circle r="30"/>' + lobes + "</g></svg></span>";
  }
  function bits(H, L, at, n, reach, html) {
    var all = [];
    for (var i = 0; i < n; i++) {
      var an = Math.PI * 2 * i / n + Math.random() * 0.6, r = reach * (0.6 + Math.random() * 0.6), s = 5 + Math.random() * 6;
      var d = spawn(H, html ? html(i) : '<i class="fx-dot" style="width:' + s + "px;height:" + s + "px;background:" + L.ballFill + ";border-color:" + L.edge + '"></i>', at);
      all.push(play(d, [{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: "translate(" + (Math.cos(an) * r).toFixed(1) + "px," + (Math.sin(an) * r + reach * 0.5).toFixed(1) + "px) rotate(" + (html ? (i % 2 ? 1 : -1) * 240 : 0) + "deg)", opacity: 0 }],
        480 + Math.random() * 260, "cubic-bezier(.2,.7,.4,1)"));
    }
    return Promise.all(all);
  }
  function splat(H, L, at, giant, scale) {
    var sc = scale || 1, b = spawn(H, blob(L, (giant ? 96 : 60) * sc), at);
    if (giant) bump(H.root.querySelector(".f-field"), "fx-shake");
    return Promise.all([bits(H, L, at, giant ? 14 : 9, (giant ? 70 : 42) * sc),
      play(b, [{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(1.08)", opacity: 1, offset: 0.2 }, { transform: "scale(1)", opacity: 1, offset: 0.45 }, { transform: "scale(1) translateY(10px)", opacity: 0 }], 750)]);
  }
  function knock(H, L, at, lv, giant, scale) {   // a blocked ball: a puff, and bricks tumble off the fort
    var sc = scale || 1, brick = '<i class="fx-brick" style="width:' + 16 * sc + "px;height:" + 10 * sc + "px;background:" + L.brick[lv || 0] + ";border-color:" + L.edge + '"></i>';
    return Promise.all([bits(H, L, at, 6, 26 * sc), bits(H, L, at, giant ? 4 : 2, 46 * sc, function () { return brick; })]);
  }
  function floatText(H, at, text, cls) {
    var el = spawn(H, '<span class="fx-txt' + (cls ? " " + cls : "") + '">' + text + "</span>", at);
    return play(el, [{ transform: "translateY(6px) scale(.8)", opacity: 0 }, { transform: "translateY(-8px) scale(1.05)", opacity: 1, offset: 0.25 }, { transform: "translateY(-34px) scale(1)", opacity: 0 }], 1000);
  }
  function screenSplat(H, L) {   // something hit you: a splat lands on the glass and slides away (kept off the question)
    var area = H.root.querySelector(".f-right") || H.root, at = spot(area, -0.15);
    at.x += (Math.random() - 0.5) * 80;
    var el = spawn(H, blob(L, 200, true), at, "fx-glass");
    bits(H, L, at, 10, 90);
    return play(el, [{ transform: "scale(.3)", opacity: 0.95 }, { transform: "scale(1.06)", opacity: 0.95, offset: 0.1 }, { transform: "scale(1)", opacity: 0.9, offset: 0.2 },
      { transform: "scale(1) translateY(14px)", opacity: 0.85, offset: 0.55 }, { transform: "scale(.98) translateY(70px)", opacity: 0 }], 1700, "ease-in");
  }
  function stars(H, at) {
    for (var i = 0; i < 3; i++) {
      var el = spawn(H, '<span class="fx-star">★</span>', at), an = i * 2.1, frames = [];
      for (var k = 0; k <= 8; k++) { var a = an + k * 0.8; frames.push({ transform: "translate(" + (Math.cos(a) * 22).toFixed(1) + "px," + (Math.sin(a) * 7 - 4).toFixed(1) + "px)", opacity: k === 8 ? 0 : 1 }); }
      play(el, frames, 1200, "linear");
    }
  }
  function zap(H, from, to, n) {   // energy bolts fly from the answer into the energy bar
    var all = [];
    for (var i = 0; i < n; i++) {
      var el = spawn(H, '<span class="fx-bolt">' + BOLT + "</span>", from), dx = to.x - from.x + (i - 1) * 8, dy = to.y - from.y, side = (i - 1) * 60;
      all.push(play(el, [{ transform: "translate(0,0) scale(.6)", opacity: 0 }, { transform: "translate(" + (dx * 0.3 + side) + "px," + (dy * 0.3 - 40) + "px) scale(1.2)", opacity: 1, offset: 0.3 },
        { transform: "translate(" + dx + "px," + dy + "px) scale(.7)", opacity: 1, offset: 0.95 }, { transform: "translate(" + dx + "px," + dy + "px) scale(.4)", opacity: 0 }], 620, "ease-in-out", i * 90));
    }
    return Promise.all(all);
  }
  function melt(H, L) {   // Thaw / Big wave: every fort squishes down, and in summer a wave washes across
    H.root.querySelectorAll(".f-field .f-fort").forEach(function (f) { bump(f, "fx-melt"); });
    var fld = H.root.querySelector(".f-field");
    if (L === LOOKS.summer && fld) {
      var r = fld.getBoundingClientRect(), el = spawn(H, '<span class="fx-wave" style="width:' + r.width + "px;height:" + r.height + 'px"></span>', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      play(el, [{ transform: "translateX(-100%)", opacity: 0 }, { transform: "translateX(-30%)", opacity: 0.8, offset: 0.4 }, { transform: "translateX(100%)", opacity: 0 }], 1400, "ease-in-out");
    }
  }
  var fxSeen = {}, fxReady = false;
  // New things in the feed since last time (the first look just remembers what is already there)
  function fresh(s, list) {
    var out = [];
    (list || s.feed || []).forEach(function (f) {
      var key = (s.now - f.ago) + "|" + f.k + "|" + (f.fid || f.from || "");
      if (fxSeen[key]) return; fxSeen[key] = 1;
      if (fxReady && f.ago < 6000) out.push(f);
    });
    fxReady = true;
    return out.reverse();
  }

  // ---- the field (2026-12-08, Zack: "not a grid, spread out naturally") ---------------------
  // Players stand in staggered rows across the snow (or sand), each nudged a little by a wobble that comes from
  // their id, so nobody jumps about between polls. Fewer players spread wider and wobble more.
  function wob(id, k) { var h = 2166136261; id = String(id) + k; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000 - 0.5; }
  // 2026-12-11 (Zack: "loads of blank space", "have players move around"): in the full-screen game the players now
  // fill the whole field (fewer players = bigger players), each one wanders slowly inside their own patch (so they
  // never bunch up), there is themed scenery in the gaps and gentle weather. Reduce motion stops all the movement.
  var DECO = {
    snow: ['<svg viewBox="0 0 40 52"><path d="M20 3 8 20h6L5 33h8L3 46h34L27 33h8L26 20h6z" fill="#3f7d6a"/><path d="M20 3 14 12c4 2 8 2 12 0z" fill="#fff"/><path d="M11 24c6 3 12 3 18 0l3 4H8zM8 37c8 3 16 3 24 0l3 5H5z" fill="#fff" opacity=".85"/><rect x="17" y="46" width="6" height="5" fill="#7a5a3a"/></svg>',
           '<svg viewBox="0 0 40 52"><circle cx="20" cy="36" r="13" fill="#fff" stroke="#b9cfe3" stroke-width="2"/><circle cx="20" cy="16" r="9" fill="#fff" stroke="#b9cfe3" stroke-width="2"/><circle cx="17" cy="14" r="1.400" fill="#1f2a36"/><circle cx="23" cy="14" r="1.400" fill="#1f2a36"/><path d="M20 17l7 2-7 1z" fill="#f08a3c"/><path d="M11 7h18l-2-5H13z" fill="#3b4a6b"/><circle cx="20" cy="32" r="1.300" fill="#1f2a36"/><circle cx="20" cy="38" r="1.300" fill="#1f2a36"/></svg>',
           '<svg viewBox="0 0 40 52"><path d="M4 50c2-9 8-13 14-13 3-5 12-4 13 3 4 1 6 5 6 10z" fill="#c9d6e2"/><path d="M12 40c3-3 6-3 8-2M26 39c2 0 4 1 5 3" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>',
           '<svg viewBox="0 0 40 52"><rect x="18" y="20" width="4" height="30" fill="#7a5a3a"/><path d="M6 8h24l6 7-6 7H6z" fill="#e9b872" stroke="#7a5a3a" stroke-width="2"/><path d="M6 8c8-3 16-3 24 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/></svg>'],
    summer: ['<svg viewBox="0 0 40 52"><path d="M19 50c0-12 1-22 4-30" stroke="#9a6f3c" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M23 20C16 10 8 10 3 14c7-1 13 1 20 6zM23 20c2-11 9-15 15-14-6 3-11 7-15 14zM23 20C14 16 8 19 5 25c6-4 12-5 18-5zM23 20c8-3 13 0 15 6-5-4-10-6-15-6z" fill="#3f9a63"/></svg>',
             '<svg viewBox="0 0 40 52"><path d="M20 12v38" stroke="#8a6a44" stroke-width="3" stroke-linecap="round"/><path d="M3 22C5 10 13 6 20 6s15 4 17 16z" fill="#ef6f6c"/><path d="M12 22c1-9 4-14 8-16 4 2 7 7 8 16z" fill="#fff7e6"/></svg>',
             '<svg viewBox="0 0 40 52"><path d="M20 26l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1z" fill="#f08a5d" stroke="#c9663e" stroke-width="1.500" stroke-linejoin="round"/></svg>',
             '<svg viewBox="0 0 40 52"><path d="M6 48c0-11 6-18 14-18s14 7 14 18z" fill="#f7d9c4" stroke="#d9a688" stroke-width="2"/><path d="M20 30v18M13 33l-3 15M27 33l3 15" stroke="#d9a688" stroke-width="1.500" fill="none"/></svg>']
  };
  function scatter(H, sel, list, big, cardOf, opt) {
    opt = opt || {};
    var box = H.root.querySelector(sel), W = Math.max(260, (box ? box.clientWidth : 640) - 24), n = list.length;
    var cw = big ? 136 : 116, rh = big ? 168 : 142, k = 1, cols, rows, Hc;
    var full = box && document.documentElement.classList.contains("g-focus") ? (box.clientHeight - 24) / (opt.parts || 1) - (opt.head || 0) : 0;
    if (full > 120 && n) {   // fill the field: the grid that gives the biggest players
      var best = null;
      for (var c0 = 1; c0 <= n; c0++) { var r0 = Math.ceil(n / c0), k0 = Math.min(W / c0 / (cw * 1.1), full / r0 / (rh * 1.06)); if (!best || k0 > best.k + 0.01) best = { c: c0, k: k0 }; }
      cols = best.c; rows = Math.ceil(n / cols); k = Math.max(0.55, Math.min(big ? 1.8 : 1.45, best.k)); Hc = full;
    } else {
      var max = Math.max(1, Math.floor(W / (cw * 1.08)));
      cols = Math.min(max, n <= 4 ? n : Math.ceil(Math.sqrt(n * 2.2))); rows = Math.ceil(n / cols); Hc = rows * rh + (n <= cols ? 52 : 20);
    }
    var cellW = W / cols, cellH = Hc / rows, roomX = Math.max(0, (cellW - cw * k) / 2 - 4), roomY = Math.max(0, (cellH - rh * k) / 2 - 2), out = "", deco = "";
    var art = DECO[opt.look] || DECO.snow, ds = Math.max(34, Math.min(84, 30 + Math.min(roomX, roomY) * 1.2));
    if (roomX > 10) for (var gr = 0; gr <= rows; gr++) for (var gc = 0; gc <= cols; gc++) {   // scenery where four patches meet
      var hsh = wob(gr + "." + gc, n + "d"); if (hsh > 0.22) continue;
      var dx = Math.max(ds / 2, Math.min(W - ds / 2, gc * cellW + wob(gr + "." + gc, "x") * 20)), dy = Math.max(0, Math.min(Hc - ds * 1.3, gr * cellH - ds * 0.65 + wob(gr + "." + gc, "y") * 16));
      deco += '<span class="f-deco" aria-hidden="true" style="left:' + Math.round(dx) + "px;top:" + Math.round(dy) + "px;width:" + Math.round(ds) + 'px">' + art[Math.floor((hsh + 0.5) * 977) % art.length] + "</span>";
    }
    list.forEach(function (t, i) {
      var r = Math.floor(i / cols), c = i % cols, inRow = r === rows - 1 ? n - r * cols : cols;
      var slot = c + (cols - inRow) / 2 + (rows > 1 && inRow === cols && cols > 1 ? (r % 2 ? 0.2 : -0.2) : 0);
      var x = cellW * (slot + 0.5) + wob(t.pid, "x") * roomX, y = r * cellH + (cellH - rh * k) / 2 + wob(t.pid, "y") * roomY;
      x = Math.max(cw * k / 2 + roomX / 2, Math.min(W - cw * k / 2 - roomX / 2, x));
      out += '<div class="f-spot" style="left:' + Math.round(x) + "px;top:" + Math.round(y) + "px;z-index:" + (r + 1) + ";--k:" + k.toFixed(2) + ";--wx:" + Math.round(roomX * 0.5 / k) + "px;--wy:" + Math.round(roomY * 0.5 / k) + 'px">' +
        '<div class="f-walk" data-dur="' + Math.round(15000 + (wob(t.pid, "d") + 0.5) * 11000) + '" data-ph="' + Math.round((wob(t.pid, "p") + 0.5) * 20000) + '">' + cardOf(t) + "</div></div>";
    });
    return '<div class="f-scatter" style="height:' + Math.round(Hc) + 'px">' + deco + out + "</div>";
  }
  // Gentle weather over the field: slow snow, or a few drifting clouds' shadows on the sand
  function weatherHTML(look) {
    var out = "";
    for (var i = 0; i < 14; i++) out += '<i data-dur="' + (9000 + ((i * 37) % 7) * 1300) + '" data-ph="' + i * 1733 + '" style="left:' + ((i * 53 + 11) % 100) + "%;--s:" + (4 + (i % 3) * 2) + 'px"></i>';
    return '<div class="f-sky f-sky-' + (look === "summer" ? "summer" : "snow") + '" aria-hidden="true">' + out + "</div>";
  }
  // Everything that moves runs from the clock, not from when it was drawn, so redrawing the field (new points) doesn't make anyone jump
  function clockSync(H, sel) {
    [].forEach.call(H.root.querySelectorAll(sel + " [data-dur]:not([data-on])"), function (el) {
      var d = +el.getAttribute("data-dur"); el.style.animationDuration = d + "ms"; el.style.animationDelay = -((Date.now() + (+el.getAttribute("data-ph") || 0)) % d) + "ms"; el.setAttribute("data-on", "1");
    });
  }
  // A thrown ball needs something to hit: whoever it is aimed at stands still until it lands
  function hold(el) { var sp = el && el.closest(".f-spot"); if (!sp) return; sp.classList.add("f-hold"); setTimeout(function () { sp.classList.remove("f-hold"); }, 1500); }
  var sizes = {};
  function resized(H, sel, cache, id) { var b = H.root.querySelector(sel), key = b ? b.clientWidth + "x" + b.clientHeight + document.documentElement.className : ""; if (sizes[sel] !== key) { sizes[sel] = key; delete cache[id]; } }
  // When the window changes size, lay the field out again on the next update
  window.addEventListener("resize", function () { delete parts.ffield; delete hostParts.hfield; });

  // ---- pupils ---------------------------------------------------------------------
  function student(s, H) {
    Hcur = H;
    if (s.phase === "done") return studentDone(s, H);
    if (busy) return;
    var me = s.me || {}, L = lookOf(s);
    if (me.n !== shownN) {   // a new question (buying and throwing don't redraw it)
      shownN = me.n; parts = {};
      H.draw('<div class="spread"><span class="g-row"><span class="f-title">' + H.face(me) + "Fort Fight</span>" + (me.team != null ? '<span class="pill f-team f-t' + me.team + '">' + teamName(s, me.team) + "</span>" : "") + "</span>" +
        '<span class="g-row"><span id="frun"></span><span class="pill tabnum f-pts" id="fpts"></span><span id="fen"></span><span class="pill tabnum" id="fleft"></span></span></div>' +
        '<div id="fwx"></div>' +
        '<div class="f-grid"><div class="f-left c-q"><p class="g-lbl">Answer to earn energy</p><p class="g-big c-qtext g-qt">' + H.esc(s.q.q) + "</p>" +
        '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
        H.answersHTML(s.q, { buttons: true }) + '<div id="ffb"></div>' +
        '<div id="fshop"></div><p class="gm g-small">Press 1 to 4 to answer. Wrong answers lose nothing. 3 right in a row makes a giant ' + L.ball + ".</p></div>" +
        '<div class="f-right"><div class="f-field" id="ffield"></div><div class="f-mine" id="fme"></div><div class="f-feed" id="ffeed" aria-live="polite"></div></div></div>');
      H.root.querySelector("#say").onclick = function () { H.speak(s.q); };
      H.root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () { answer(s, H, +b.getAttribute("data-i")); }; });
      H.root.querySelector(".f-grid").addEventListener("click", function (ev) {
        var t = ev.target.closest("[data-buy],[data-to]");
        if (!t || t.disabled || busy) return;
        var last = H.poll.last || s;
        if (t.hasAttribute("data-to")) act(last, H, { item: "throw", to: t.getAttribute("data-to") }, t);
        else act(last, H, { item: t.getAttribute("data-buy") }, t);
      });
      tick(function () { var t = H.root.querySelector("#fleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)) + " left"; });
    }
    update(s, H);
  }
  function update(s, H) {
    var me = s.me || {}, L = lookOf(s), R = s.rules || {}, f = me.fort || {};
    put(H, "fpts", fmt(me.points) + " points");
    put(H, "fen", energyHTML(me.energy || 0));
    if (window.MBZFX && MBZFX.track) MBZFX.track("fort-en", me.energy || 0, function () { return H.root.querySelector("#fen .c-energy"); });
    put(H, "fwx", s.stopped ? '<p class="f-wx f-stop" role="status">Your teacher has stopped throwing for now. Keep answering!</p>' :
      s.blizzard > 0 ? '<p class="f-wx" role="status">' + L.boost + "! Every " + L.ball + " you make counts double.</p>" : "");
    var ammo = me.balls + me.giant, nb = me.nextFort;
    put(H, "fshop", '<div class="f-shop">' +
      '<button type="button" class="f-it" data-buy="roll"' + (me.energy < R.roll || me.balls >= R.maxBalls ? " disabled" : "") + ">" + ballSVG(L) + "<b>" + L.roll + '</b><span class="f-cost">' + BOLT + R.roll + '</span><span class="g-key">R</span></button>' +
      '<button type="button" class="f-it" data-buy="fix"' + (me.energy < R.fix || f.bricks >= f.max ? " disabled" : "") + ">" + fortSVG(L, { lv: f.lv, bricks: 2, max: 2 }) + "<b>Fix your fort</b>" + '<span class="f-cost">' + BOLT + R.fix + '</span><span class="g-key">F</span></button>' +
      '<button type="button" class="f-it" data-buy="fort"' + (nb == null || me.energy < nb ? " disabled" : "") + ">" + fortSVG(L, { lv: Math.min(2, (f.lv || 0) + 1), bricks: 3, max: 3 }) +
        "<b>" + (nb == null ? "Biggest fort" : L.forts[f.lv + 1]) + '</b><span class="f-cost">' + (nb == null ? "Done" : BOLT + nb) + '</span><span class="g-key">B</span></button></div>');
    // Everyone is on the field, you included (marked "You", with a ring), so you can see every throw land
    var everyone = (s.top || []).slice().sort(function (a, b) { return a.nick < b.nick ? -1 : 1; });
    if (me.pid && !everyone.some(function (t) { return t.pid === me.pid; })) everyone.push({ pid: me.pid, nick: me.nick, look: me.look, points: me.points, fort: me.fort, team: me.team, safe: me.safe });
    var others = everyone.filter(function (t) { return t.pid !== me.pid && (me.team == null || t.team !== me.team); });
    var canThrow = ammo > 0 && !s.stopped;
    var lookId = L === LOOKS.summer ? "summer" : "snow";
    resized(H, "#ffield", parts, "ffield");
    put(H, "ffield", weatherHTML(lookId) + '<p class="f-aim">' + (s.stopped ? "No throwing right now." : !ammo ? "Answer questions for energy, then make a " + L.ball + " to throw." :
        "Click a classmate to throw a " + (me.giant ? "giant " : "") + L.ball + " at them.") + "</p>" +
      (others.length ? scatter(H, "#ffield", everyone, 0, function (t) {
        var safe = t.safe > 0, fort = me.team != null ? (s.teamForts || [])[t.team] : t.fort;
        if (t.pid === me.pid || (me.team != null && t.team === me.team)) {
          var you = t.pid === me.pid;
          return '<div class="f-tgt f-static' + (you ? " f-you" : " f-mate") + '" data-pid="' + H.esc(t.pid) + '">' + (you ? '<span class="f-youtag">You</span>' : "") + body(H, t) + fortSVG(L, fort) +
            '<span class="f-nm">' + (you ? "You" : H.esc(t.nick)) + '</span><span class="f-pt tabnum">' + fmt(t.points) + "</span>" + (!you ? '<span class="f-safetag f-matetag">Team</span>' : "") + "</div>";
        }
        return '<button type="button" class="f-tgt' + (safe ? " f-safe" : "") + '" data-pid="' + H.esc(t.pid) + '" data-to="' + H.esc(t.pid) + '"' + (canThrow && !safe ? "" : " disabled") +
          ' aria-label="Throw at ' + H.esc(t.nick) + ", " + t.points + " points" + (safe ? ", safe for now" : "") + '">' + body(H, t) + fortSVG(L, me.team != null ? (s.teamForts || [])[t.team] : t.fort) +
          '<span class="f-nm">' + H.esc(t.nick) + '</span><span class="f-pt tabnum">' + fmt(t.points) + "</span>" + (safe ? '<span class="f-safetag">Safe</span>' : "") + "</button>";
      }, { look: lookId, head: 36 }) : '<p class="gm">Nobody to throw at yet.</p>'));
    clockSync(H, "#ffield");
    var myFort = me.team != null ? (s.teamForts || [])[me.team] : f;
    put(H, "fme", body(H, me) + '<div><b>' + (me.team != null ? "Your team's " : "Your ") + L.forts[(myFort || {}).lv || 0].toLowerCase() + "</b> " + fortSVG(L, myFort, true) +
      '<div class="g-row" style="margin-top:6px"><span class="pill tabnum">' + ballSVG(L) + me.balls + " " + (me.balls === 1 ? L.ball : L.balls) + "</span>" +
      (me.giant ? '<span class="pill">' + ballSVG(L, true) + me.giant + " giant</span>" : "") +
      (me.safe > 0 ? '<span class="pill f-safe-me">Safe for ' + Math.ceil(me.safe / 1000) + "s</span>" : "") +
      (s.teamPoints ? '<span class="pill tabnum">' + teamName(s, 0) + " " + fmt(s.teamPoints[0]) + " · " + teamName(s, 1) + " " + fmt(s.teamPoints[1]) + "</span>" : "") + "</div></div>");
    put(H, "ffeed", feedHTML(s, H, false));
    var meBox = H.root.querySelector("#fme"); if (meBox) meBox.classList.toggle("fx-shield", me.safe > 0);
    put(H, "frun", runHTML(me.run || 0));
    // Thrown at just now: a splat on the screen and dizzy stars, or bricks off your fort if it blocked
    fresh(s, s.field).forEach(function (f, i) {
      if (f.k === "thaw") { if (!still()) melt(H, L); return; }
      if (f.fromMe) return;   // your own throws already flew when you clicked
      if (still()) { if (f.toMe) personal(f); return; }
      setTimeout(function () {
        var a = H.root.querySelector('#ffield [data-pid="' + f.fid + '"]'), b = H.root.querySelector('#ffield [data-pid="' + f.tid + '"]');
        if (!a || !b) { if (f.toMe) personal(f); return; }
        hold(a); hold(b);
        var af = a.querySelector(".f-fort") || a, bf = b.querySelector(".f-fort") || b, bb = b.querySelector(".f-body") || b, lv = tgtFort(s, f.tid).lv;
        fly(H, L, spot(af), spot(f.k === "hit" ? bb : bf), f.g).then(function () {
          bump(H.root.querySelector('#ffield [data-pid="' + f.tid + '"]'), "fx-wob");
          if (f.k === "hit") { splat(H, L, spot(bb), f.g); if (f.lose && !f.toMe) floatText(H, { x: spot(bb).x, y: spot(bb).y - 30 }, "-" + f.lose, "fx-bad"); }
          else knock(H, L, spot(bf), lv, f.g);
          if (f.toMe) personal(f);
        });
      }, i * 300);
    });
    // Thrown at: a splat on your screen and dizzy stars, or bricks off your fort if it blocked
    function personal(f) {
      var pts = H.root.querySelector("#fpts");
      if (f.k === "hit") bump(pts, "f-ouch");
      if (still()) return;
      var bodyEl = H.root.querySelector("#fme .f-body"), fortEl = H.root.querySelector("#fme .f-fort");
      if (f.k === "hit") {
        screenSplat(H, L); bump(bodyEl, "fx-dizzy");
        if (bodyEl) stars(H, spot(bodyEl, -0.45));
        if (pts && f.lose) floatText(H, spot(pts), "-" + f.lose, "fx-bad");
      } else if (fortEl) { bump(fortEl, "fx-wob"); knock(H, L, spot(fortEl), myFort ? myFort.lv : 0, f.g); }
    }
  }
  // Three lights fill up as you get answers right in a row; the third makes a giant ball
  function runHTML(run) {
    var n = run % 3, out = "";
    for (var i = 0; i < 3; i++) out += '<i class="' + (i < n ? "on" : "") + '"></i>';
    return '<span class="fx-run" role="img" aria-label="' + n + ' of 3 right in a row">' + out + "</span>";
  }
  function tgtFort(s, pid) {
    var t = (s.top || []).filter(function (x) { return x.pid === pid; })[0] || {};
    return ((s.me || {}).team != null ? (s.teamForts || [])[t.team] : t.fort) || {};
  }
  function act(s, H, body, btn) {
    busy = true; if (btn) btn.disabled = true;
    var L0 = lookOf(s), me0 = s.me || {}, flight = null, aim = null, mineEl = H.root.querySelector("#ffield .f-you .f-fort") || H.root.querySelector("#fme .f-fort");
    if (body.item === "throw" && btn && mineEl && !still()) {   // the ball leaves straight away; the result shows when it lands
      var tf = btn.querySelector(".f-fort"), tb = btn.querySelector(".f-body"); hold(btn); hold(mineEl);
      aim = { fort: tf ? spot(tf) : spot(btn), body: tb ? spot(tb) : spot(btn), lv: tgtFort(s, body.to).lv, giant: me0.giant > 0 };
      flight = fly(H, L0, spot(mineEl), aim.fort, aim.giant);
    }
    if (body.item === "roll" && btn && !still()) {
      var bs = btn.querySelector(".f-ball"), pill = H.root.querySelector("#fme .pill");
      if (bs && pill) fly(H, L0, spot(bs), spot(pill), false, 0.8);
    }
    if ((body.item === "fix" || body.item === "fort") && !still()) setTimeout(function () { var f = H.root.querySelector("#fme .f-fort"); bump(f, "fx-build"); }, 450);
    H.call("/game/buy", Object.assign({ code: H.poll.code, n: (H.poll.last || s).n }, body)).then(function (r) {
      busy = false;
      if (flight) flight.then(function () {
        if (r._status !== 200) return bits(H, L0, aim.fort, 5, 20);
        var to = H.root.querySelector('[data-to="' + body.to + '"]');
        if (r.hit) { splat(H, L0, aim.body, aim.giant); bump(to, "fx-wob"); floatText(H, { x: aim.body.x, y: aim.body.y - 30 }, "+" + (aim.giant ? 20 : 10), "fx-good"); }
        else { knock(H, L0, aim.fort, aim.lv, aim.giant); bump(to, "fx-wob"); }
      });
      var fb = H.root.querySelector("#ffb"), L = lookOf(s);
      if (body.item === "throw" && fb) {
        if (r._status === 200) {
          if (btn && !flight) { btn.classList.add("f-splat"); }
          fb.innerHTML = '<div class="g-fb ' + (r.hit ? "g-ok" : "") + '" role="status"><b>' + (r.hit ? "Hit! " + H.esc(r.nick) + " lost " + r.lose + " points." : H.esc(r.nick) + "'s fort blocked it.") + "</b></div>";
        } else fb.innerHTML = '<div class="g-fb" role="status"><b>' + ({ safe: "They were just hit, so they're safe for a few seconds.", stopped: "Throwing is stopped for now.", no_balls: "Make a " + L.ball + " first.", same_team: "They're on your team!" }[r.error] || "That didn't work.") + "</b></div>";
      }
      H.refresh();
    }).catch(function () { busy = false; });
  }
  function answer(s, H, i) {
    if (busy) return; busy = true;
    H.call("/game/answer", { code: H.poll.code, n: (H.poll.last || s).n, choice: i }).then(function (r) {
      if (r._status !== 200) { busy = false; shownN = -1; H.refresh(); return; }
      var q = H.root.querySelector(".f-left .ans"), L = lookOf(s), pick = q.querySelector('[data-i="' + i + '"]');
      if (r.right && pick && !still()) {   // energy zips into the bar, points float up, and a giant ball if it was 3 in a row
        var from = spot(pick), bar = H.root.querySelector("#fen .c-bar"), pts = H.root.querySelector("#fpts");
        if (bar) zap(H, from, spot(bar), 3).then(function () { bump(H.root.querySelector("#fen"), "fx-zap"); });
        if (pts) floatText(H, spot(pts, 0.6), "+" + r.points, "fx-good");
        if (r.giant) { var mine = H.root.querySelector("#fme"); if (mine) { floatText(H, { x: from.x, y: from.y - 30 }, "Giant " + L.ball + "!", "fx-big"); fly(H, L, from, spot(mine), true, 0.9); } }
      }
      q.outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
      H.root.querySelector("#ffb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
        (r.right ? "Right! +" + r.energy + " energy and +" + r.points + " points" + (r.giant ? ". Three in a row: a giant " + L.ball + "!" : "") : "Not this time. You lose nothing.") + "</b>" +
        (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
      function next() { busy = false; shownN = -1; H.refresh(); }
      var nx = H.root.querySelector("#nx");
      if (nx) { nx.onclick = next; nx.focus(); } else setTimeout(next, 900);
    }).catch(function () { busy = false; });
  }
  // R, F and B for the shop, as well as 1 to 4 for answers (game.js)
  document.addEventListener("keydown", function (ev) {
    if (!Hcur || !Hcur.root.querySelector(".f-shop") || ev.target.closest("input,select,textarea") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var k = { r: "roll", f: "fix", b: "fort" }[String(ev.key).toLowerCase()];
    if (!k) return;
    var b = Hcur.root.querySelector('[data-buy="' + k + '"]');
    if (b && !b.disabled) b.click();
  });
  function awardsHTML(s, H) {
    var a = s.awards || {}, rows = [["aim", "Best aim", function (x) { return x.v ? Math.floor(x.v / 1000) + " hits" : ""; }],
      ["fort", "Strongest fort", function () { return ""; }], ["brain", "Most right answers", function (x) { return x.v + " right"; }]];
    var cards = rows.filter(function (r) { return a[r[0]]; }).map(function (r) {
      var x = a[r[0]]; return '<div class="gcard f-award"><p class="g-lbl">' + r[1] + "</p>" + H.nameHTML(x) + '<span class="gm g-small">' + r[2](x) + "</span></div>"; }).join("");
    return cards ? '<div class="f-awards">' + cards + "</div>" : "";
  }
  function teamResult(s) {
    if (!s.teamPoints) return "";
    var a = s.teamPoints[0], b = s.teamPoints[1];
    return '<p class="g-big">' + (a === b ? "It's a draw between the " + teamName(s, 0) + " and the " + teamName(s, 1) + "!" : "The " + teamName(s, a > b ? 0 : 1) + " win!") +
      ' <span class="gm tabnum">' + fmt(a) + " to " + fmt(b) + "</span></p>";
  }
  function studentDone(s, H) {
    clearInterval(clock); shownN = -1; parts = {}; fxSeen = {}; fxReady = false;
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: s.rank === 1, practice: false } })); } catch (e) {}
    var top = (s.top || []).slice(0, 3).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + " points</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up!</h2>' + teamResult(s) + "</div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + fmt(me.points) + '</div><div class="gm">points</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      '<div><div class="g-big tabnum">' + (me.hits || 0) + '</div><div class="gm">hits</div></div>' +
      (s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      awardsHTML(s, H) +
      (top ? '<div class="gcard"><p class="g-lbl">Top 3</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---- the teacher's board --------------------------------------------------------------
  var hostParts = {}, hostDrawn = false;
  function hput(H, id, html) { if (hostParts[id] === html) return; var el = H.root.querySelector("#" + id); if (el) { el.innerHTML = html; hostParts[id] = html; } }
  function host(s, H) {
    Hcur = H;
    if (s.phase === "done") return hostDone(s, H);
    var L = lookOf(s);
    if (!hostDrawn || !H.root.querySelector("#hfield")) {
      hostDrawn = true; hostParts = {};
      H.draw(H.hostTop(s) + '<div class="spread"><p class="g-big">Answer for energy. Make ' + L.balls + ", throw them, and protect your fort!</p>" +
        '<span class="joincode tabnum" id="fleft" aria-label="Time left"></span></div>' +
        '<div class="g-row f-wxbtns"><button type="button" class="gbtn g-small" id="wboost" title="' + L.boostTip + '">' + L.boost + '</button>' +
        '<button type="button" class="gbtn g-small" id="wshrink" title="' + L.shrinkTip + '">' + L.shrink + "</button>" +
        '<button type="button" class="gbtn g-ghost g-small" id="wstop"></button><span id="hwx"></span>' +
        '<button type="button" class="gbtn g-ghost g-small" id="end" style="margin-left:auto">End game</button></div>' +
        '<div class="f-board"><div class="f-field f-hfield" id="hfield"></div><div><div id="hteams"></div><p class="g-lbl">Points</p><ol class="g-top" id="htop"></ol>' +
        '<p class="g-lbl" style="margin-top:12px">Latest</p><div class="f-feed" id="hfeed"></div></div></div>');
      H.root.querySelector("#wboost").onclick = function () { H.act("/game/weather", { kind: "blizzard" }); };
      H.root.querySelector("#wshrink").onclick = function () { H.act("/game/weather", { kind: "thaw" }); };
      H.root.querySelector("#wstop").onclick = function () { var st = H.poll.last || s; H.act("/game/weather", { kind: st.stopped ? "go" : "stop" }); };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
      tick(function () { var t = H.root.querySelector("#fleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); });
    }
    var stop = H.root.querySelector("#wstop"); if (stop) stop.textContent = s.stopped ? "Let them throw again" : "Stop throwing";
    var boost = H.root.querySelector("#wboost"); if (boost) boost.disabled = s.blizzard > 0;
    hput(H, "hwx", s.stopped ? '<span class="pill">Throwing stopped</span>' : s.blizzard > 0 ? '<span class="pill">' + L.boost + " on</span>" : "");
    var all = (s.top || []).slice().sort(function (a, b) { return (a.team || 0) - (b.team || 0) || (a.nick < b.nick ? -1 : 1); });
    var card = function (t) {
      return '<div class="f-tgt f-static' + (t.safe > 0 ? " f-safe" : "") + (t.team != null ? " f-t" + t.team : "") + '" data-pid="' + H.esc(t.pid) + '">' + body(H, t) + fortSVG(L, t.team != null ? (s.teamForts || [])[t.team] : t.fort) +
        '<span class="f-nm">' + H.esc(t.nick) + '</span><span class="f-pt tabnum">' + fmt(t.points) + "</span></div>"; };
    var hlook = L === LOOKS.summer ? "summer" : "snow";
    resized(H, "#hfield", hostParts, "hfield");
    hput(H, "hfield", weatherHTML(hlook) + (s.teamPoints ? [0, 1].map(function (tm) {
      return '<div class="f-side"><p class="g-lbl">' + teamName(s, tm) + " · " + fmt(s.teamPoints[tm]) + ' points</p>' + scatter(H, "#hfield", all.filter(function (t) { return t.team === tm; }), 1, card, { look: hlook, parts: 2, head: 34 }) + "</div>"; }).join("")
      : scatter(H, "#hfield", all, 1, card, { look: hlook })));
    clockSync(H, "#hfield");
    hput(H, "hteams", s.teamPoints ? '<div class="gcard" style="margin-bottom:12px">' + [0, 1].map(function (tm) { return '<div class="spread"><b>' + teamName(s, tm) + '</b><span class="tabnum">' + fmt(s.teamPoints[tm]) + "</span></div>"; }).join("") + "</div>" : "");
    hput(H, "htop", (s.top || []).slice(0, 8).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + "</span></li>"; }).join(""));
    hput(H, "hfeed", feedHTML(s, H, true) || '<p class="gm g-small">Nothing yet.</p>');
    // The big screen: every throw flies across the board, one after another
    var news = fresh(s);
    if (still()) return;
    news.forEach(function (f, i) {
      setTimeout(function () {
        if (f.k === "thaw") return melt(H, L);
        var a = H.root.querySelector('#hfield [data-pid="' + f.fid + '"]'), b = H.root.querySelector('#hfield [data-pid="' + f.tid + '"]');
        if (!a || !b) return;
        hold(a); hold(b);
        var af = a.querySelector(".f-fort") || a, bf = b.querySelector(".f-fort") || b, bb = b.querySelector(".f-body") || b, lv = tgtFortHost(s, f.tid).lv;
        fly(H, L, spot(af), spot(f.k === "hit" ? bb : bf), f.g, 1.3).then(function () {
          var card = H.root.querySelector('#hfield [data-pid="' + f.tid + '"]');
          bump(card, "fx-wob");
          if (f.k === "hit") { splat(H, L, spot(f.k === "hit" ? bb : bf), f.g, 1.3); if (f.lose) floatText(H, { x: spot(bb).x, y: spot(bb).y - 40 }, "-" + f.lose, "fx-bad"); }
          else knock(H, L, spot(bf), lv, f.g, 1.3);
        });
      }, i * 350);
    });
  }
  function tgtFortHost(s, pid) {
    var t = (s.top || []).filter(function (x) { return x.pid === pid; })[0] || {};
    return (t.team != null ? (s.teamForts || [])[t.team] : t.fort) || {};
  }
  function hostDone(s, H) {
    clearInterval(clock); hostDrawn = false; hostParts = {}; fxSeen = {}; fxReady = false;
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + " points · " + t.right + " of " + t.n + " right · " + t.hits + " hits</span></li>"; };
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up!</h2>' + teamResult(s) + awardsHTML(s, H) +
      '<div class="gcard"><p class="g-lbl">Top 3</p><ol class="g-top">' + (s.top || []).slice(0, 3).map(row).join("") + "</ol></div>" +
      H.resultsCard(s.perQ) +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_FORT = { student: student, host: host, art: art, LOOKS: LOOKS,
    reset: function () { clearInterval(clock); shownN = -1; busy = false; parts = {}; hostParts = {}; hostDrawn = false; fxSeen = {}; fxReady = false; } };
})();
