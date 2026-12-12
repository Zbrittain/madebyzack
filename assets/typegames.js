/* Type Trek games (typegames.js): window.MBZ_TG. Played from /type/#games (type.js), on your own.
   Key Hunt (letters on balloons), Word Rain (words fall from the sky), Fruit Slice (type the word to slice the fruit),
   Zombie Defence (type the word to bonk the zombie before it reaches your fort) and Ghost Race (race your car against
   a ghost car going at your best speed). The word games only use the letters the pupil has learned (opts.keys).
   Typing: start a word by typing its first letter (the most urgent word with that letter is picked), then finish it.
   A wrong letter shakes the box. Backspace or Esc lets go of the word. Drawn on a canvas, 960 x 540, cartoon style. */
(function () {
  var TK = window.MBZ_TK;
  if (!TK) return;
  var W = 960, H = 540, reduce = false;
  try { reduce = document.documentElement.getAttribute("data-motion") === "reduce"; } catch (e) {}
  var esc = TK.esc, cur = null;   // the game running now
  // Top bar icons, the same shapes as the hosted games' buttons
  var TI = function (d) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var TICO = { how: TI('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6M12 17h.01"/>'),
    full: TI('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), exit: TI('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>') };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function circ(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
  // A word in a white pill; the typed part goes purple
  function label(c, w, typed, x, y, active) {
    c.font = "700 22px 'JetBrains Mono', ui-monospace, monospace";
    var tw = c.measureText(w).width, pw = tw + 22;
    x = Math.max(pw / 2 + 6, Math.min(W - pw / 2 - 6, x));
    c.fillStyle = active ? "#fff7c2" : "rgba(255,255,255,.95)"; rr(c, x - pw / 2, y - 17, pw, 34, 12); c.fill();
    if (active) { c.lineWidth = 3; c.strokeStyle = "#6d4aff"; c.stroke(); }
    c.textBaseline = "middle"; c.textAlign = "left";
    var a = w.slice(0, typed), b = w.slice(typed), sx = x - tw / 2;
    c.fillStyle = "#6d4aff"; c.fillText(a, sx, y + 1);
    c.fillStyle = "#1e1b2e"; c.fillText(b, sx + c.measureText(a).width, y + 1);
  }
  // Little bits that fly out (pops, juice, stars)
  function burst(G, x, y, cols, n, sp, grav) {
    if (reduce) n = Math.min(n, 4);
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * (sp || 220); G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.7 + Math.random() * 0.4, t: 0, r: 3 + Math.random() * 4, col: cols[i % cols.length], g: grav == null ? 500 : grav }); }
  }
  function drawParts(G, c, dt) {
    G.parts = G.parts.filter(function (p) { p.t += dt; return p.t < p.life; });
    G.parts.forEach(function (p) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.max(0, 1 - p.t / p.life); circ(c, p.x, p.y, p.r, p.col); });
    c.globalAlpha = 1;
    G.texts = (G.texts || []).filter(function (t) { t.t += dt; return t.t < 0.9; });
    G.texts.forEach(function (t) { c.globalAlpha = 1 - t.t / 0.9; c.font = "800 26px Lexend, sans-serif"; c.textAlign = "center"; c.fillStyle = t.col || "#fff"; c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 4; c.strokeText(t.s, t.x, t.y - t.t * 50); c.fillText(t.s, t.x, t.y - t.t * 50); });
    c.globalAlpha = 1;
  }
  function heart(c, x, y, s, on) {
    c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-10, -2, -6, -12, 0, -6); c.bezierCurveTo(6, -12, 10, -2, 0, 6); c.closePath();
    c.fillStyle = on ? "#ff5d73" : "rgba(255,255,255,.25)"; c.fill(); c.restore();
  }
  function hud(G, c) {
    c.font = "700 22px Lexend, sans-serif"; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillStyle = "rgba(0,0,0,.35)"; rr(c, 12, 12, 220, 40, 12); c.fill();
    c.fillStyle = "#fff"; c.fillText("Score " + G.score, 26, 33);
    if (G.len && G.len.k === "t") { c.fillStyle = "rgba(0,0,0,.35)"; rr(c, W - 132, 12, 120, 40, 12); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; var l = Math.max(0, Math.ceil(G.len.v - G.time)); c.fillText(Math.floor(l / 60) + ":" + ("0" + l % 60).slice(-2), W - 72, 33); c.textAlign = "left"; }
    else if (G.len && G.len.k === "p") { c.fillStyle = "rgba(0,0,0,.35)"; rr(c, W - 192, 12, 180, 40, 12); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText("Goal " + G.len.v, W - 102, 33); c.textAlign = "left"; }
    else for (var i = 0; i < G.maxLives; i++) heart(c, W - 30 - i * 30, 32, 1.2, i < G.lives);
    if (G.combo > 1) { c.fillStyle = "#ffd166"; c.fillText("Combo x" + G.combo, 250, 33); }
  }

  // ---- words -----------------------------------------------------------------------------------------------
  // Fun word topics (Zack, 2026-12-11: computing words are good, but other topics too)
  var FUN = {
    animals: "cat dog cow pig hen fox owl bat bee ant rat yak emu elk ape bear lion wolf frog duck goat deer seal swan crab mole hare lamb toad moth puma tiger zebra horse sheep mouse panda koala camel shark whale snake eagle otter llama rhino squid robin heron moose bison donkey monkey rabbit turtle parrot spider beaver badger ferret hamster penguin giraffe dolphin octopus leopard gorilla buffalo kangaroo elephant flamingo crocodile hedgehog squirrel butterfly",
    food: "egg jam pie bun tea ham pea fig nut rice cake soup corn milk pear plum lime kiwi bean meat fish chip taco apple bread pasta pizza toast mango lemon melon grape bacon salad sushi curry olive onion honey cream donut peach berry carrot banana cheese butter cookie muffin noodle orange potato tomato pepper waffle yogurt burger pancake sausage biscuit popcorn sandwich broccoli cucumber pineapple chocolate spaghetti",
    sport: "run ski bat net cap goal ball kick swim golf race jump team club lane pass shot dive surf yoga judo polo puck pool rugby relay coach score tennis hockey boxing cycling rowing skate sprint medal match pitch serve squad karate archery netball cricket stadium referee football marathon champion trophy dribble javelin",
    space: "sun sky orb moon star mars ring dust nova comet orbit space earth venus pluto alien laser solar lunar probe saturn jupiter uranus neptune mercury rocket galaxy planet meteor gravity crater nebula eclipse cosmos capsule shuttle station asteroid universe astronaut satellite telescope spaceship"
  };
  function funWords(cat, min, max) {
    var all = FUN[cat].split(" "), w = all.filter(function (x) { return x.length >= min && x.length <= max; });
    return w.length >= 10 ? w : all;
  }
  function wordPool(keys, min, max, cat) {
    var w;
    if (FUN[cat]) return funWords(cat, min, max);
    if (cat === "ks3" || cat === "gcse") {   // words from the KS3 or GCSE topic pages
      var seen = {}; w = [];
      ((TK.D() || {}).packs || []).forEach(function (p) { if (p.group === cat) (p.w || []).forEach(function (x) { if (!seen[x] && x.length >= Math.max(3, min) && x.length <= max) { seen[x] = 1; w.push(x); } }); });
      if (w.length >= 12) return w;
    }
    w = TK.wordsFrom(cat === "mine" ? keys || "" : "", min, max);
    if (w.length < 12) w = w.concat(TK.nonsense(keys || "asdfjkl", 30, TK.rng(Date.now())));
    return w;
  }

  // ---- the word games share this: targets that move, typed by their first letter ----------------------------
  function wordGame(spec) {
    return function (G) {
      G.targets = []; G.active = null; G.spawnT = 0.4; G.time = 0; G.combo = 1; G.lastHit = -9;
      G.pool = wordPool(G.keys, G.wmin || spec.min || 2, Math.min(G.wmax || 99, spec.max || 7) + (G.wmax > 8 ? 3 : 0), G.cat);
      G.key = function (ch) {
        var t = G.active;
        if (!t) {
          var c = G.targets.filter(function (x) { return !x.dead && x.w[0] === ch; }).sort(spec.urgent);
          if (!c.length) return G.miss();
          t = G.active = c[0]; t.typed = 0;
        }
        if (t.w[t.typed] === ch) {
          t.typed++; G.right++;
          if (t.typed >= t.w.length) {
            t.dead = true; G.active = null;
            G.combo = G.time - G.lastHit < 1.6 ? Math.min(5, G.combo + 1) : 1; G.lastHit = G.time;
            var pts = t.w.length * 10 * G.combo; G.score += pts; G.words++;
            G.texts.push({ s: "+" + pts, x: t.x, y: t.y - 30, t: 0, col: "#ffe17a" });
            spec.hit(G, t);
          }
        } else G.miss();
      };
      G.letGo = function () { if (G.active) G.active.typed = 0; G.active = null; };
      G.step = function (dt, c) {
        G.time += dt;
        var lvl = 1 + G.time / 40;   // gets faster bit by bit
        G.spawnT -= dt;
        var max = spec.maxOn ? spec.maxOn(G) : 6;
        if (G.spawnT <= 0 && G.targets.filter(function (t) { return !t.dead; }).length < max) {
          var used = {}; G.targets.forEach(function (t) { if (!t.dead) used[t.w[0]] = 1; });
          var pick = G.pool.filter(function (w) { return !used[w[0]]; });
          var w = (pick.length ? pick : G.pool)[Math.floor(Math.random() * (pick.length ? pick.length : G.pool.length))];
          G.targets.push(spec.make(G, w, lvl));
          G.spawnT = (spec.gap || 2.2) / Math.sqrt(lvl) / G.speed;
        }
        spec.draw(G, c, dt, lvl);
        G.targets = G.targets.filter(function (t) { return !t.gone; });
      };
    };
  }

  // Word Rain: words fall in raindrops; pop them before they splash on the grass
  var rain = wordGame({
    max: 6, gap: 2.4,
    urgent: function (a, b) { return b.y - a.y; },
    make: function (G, w, lvl) { return { w: w, typed: 0, x: 80 + Math.random() * (W - 160), y: -30, v: (34 + Math.random() * 16) * Math.sqrt(lvl) * G.speed }; },
    hit: function (G, t) { burst(G, t.x, t.y, ["#9fd8ff", "#cfeaff", "#ffffff"], 16, 200); t.gone = true; },
    draw: function (G, c, dt) {
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#5b8fd6"); g.addColorStop(1, "#a9d2f5"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      [[120, 70], [420, 50], [760, 80]].forEach(function (p, i) { var x = (p[0] + G.time * (8 + i * 3)) % (W + 200) - 100; c.fillStyle = "rgba(255,255,255,.8)"; circ(c, x, p[1], 28, "rgba(255,255,255,.8)"); circ(c, x + 30, p[1] + 6, 22, "rgba(255,255,255,.8)"); circ(c, x - 28, p[1] + 8, 20, "rgba(255,255,255,.8)"); });
      c.fillStyle = "#6fc26a"; c.fillRect(0, H - 50, W, 50); c.fillStyle = "#5aad57"; for (var i = 0; i < W; i += 18) { c.beginPath(); c.moveTo(i, H - 50); c.lineTo(i + 6, H - 62); c.lineTo(i + 12, H - 50); c.fill(); }
      G.targets.forEach(function (t) {
        if (t.dead) return;
        t.y += t.v * dt;
        c.save(); c.translate(t.x, t.y - 30);
        c.beginPath(); c.moveTo(0, -26); c.bezierCurveTo(16, -4, 18, 8, 0, 14); c.bezierCurveTo(-18, 8, -16, -4, 0, -26); c.fillStyle = "#3a8fe0"; c.fill();
        circ(c, -5, 0, 4, "rgba(255,255,255,.6)"); c.restore();
        label(c, t.w, t.typed, t.x, t.y, t === G.active);
        if (t.y > H - 50) { t.gone = true; if (G.active === t) G.active = null; G.hurt(); burst(G, t.x, H - 50, ["#3a8fe0", "#9fd8ff"], 10, 160); }
      });
    }
  });

  // Fruit Slice: fruit is thrown up; type its word to slice it before it falls
  var FRUITS = [
    { k: "apple", c: "#e23b3b", in: "#fff4d6", r: 34 }, { k: "orange", c: "#ff9a1f", in: "#ffc16b", r: 34 }, { k: "melon", c: "#2f9e4f", in: "#ff5a6e", r: 44 },
    { k: "lemon", c: "#ffd93b", in: "#fff3a6", r: 30 }, { k: "plum", c: "#7b3fa0", in: "#f2c46b", r: 28 }, { k: "kiwi", c: "#8a5a2b", in: "#7cc142", r: 28 }];
  function fruitShape(c, f, half) {
    c.save();
    if (half) { c.beginPath(); c.rect(half < 0 ? -60 : 0, -60, 60, 120); c.clip(); }
    if (f.k === "lemon") { c.beginPath(); c.ellipse(0, 0, f.r * 1.2, f.r, 0, 0, Math.PI * 2); c.fillStyle = f.c; c.fill(); }
    else if (f.k === "melon") { c.beginPath(); c.ellipse(0, 0, f.r * 1.15, f.r, 0, 0, Math.PI * 2); c.fillStyle = f.c; c.fill(); c.strokeStyle = "#1f7a3a"; c.lineWidth = 5; for (var i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(i * 12, 0, 4, f.r * 0.95, 0, 0, Math.PI * 2); c.stroke(); } }
    else circ(c, 0, 0, f.r, f.c);
    if (half) {   // the cut face
      c.beginPath(); c.ellipse(0, 0, 8, f.r * 0.92, 0, 0, Math.PI * 2); c.fillStyle = f.in; c.fill();
      if (f.k === "melon" || f.k === "kiwi") { c.fillStyle = "#222"; for (var j = -2; j <= 2; j++) circ(c, 0, j * 10, 2, "#222"); }
    } else {
      circ(c, -f.r * 0.35, -f.r * 0.35, f.r * 0.22, "rgba(255,255,255,.35)");
      if (f.k === "apple" || f.k === "orange" || f.k === "plum") { c.strokeStyle = "#5a3a1a"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -f.r + 2); c.lineTo(2, -f.r - 10); c.stroke(); c.beginPath(); c.ellipse(9, -f.r - 6, 9, 4, -0.5, 0, Math.PI * 2); c.fillStyle = "#4caf50"; c.fill(); }
    }
    c.restore();
  }
  var fruit = wordGame({
    max: 6, gap: 2.1,
    urgent: function (a, b) { return (b.vy > 0 ? b.y + 400 : b.y) - (a.vy > 0 ? a.y + 400 : a.y); },
    maxOn: function () { return 4; },
    make: function (G, w, lvl) {
      // Thrown so the highest point stays on screen (word and all), and it's in the air for 3 to 4 seconds
      var f = FRUITS[Math.floor(Math.random() * FRUITS.length)], x = 140 + Math.random() * (W - 280);
      var g = 230 * G.speed * Math.min(1.7, Math.sqrt(lvl)), top = 110 + Math.random() * 120;
      var up = Math.sqrt(2 * g * (H + 40 - top)), t = 2 * up / g, land = 140 + Math.random() * (W - 280);
      return { w: w, typed: 0, f: f, x: x, y: H + 40, vx: (land - x) / t, vy: -up, g: g, rot: 0, vr: (Math.random() - 0.5) * 2 };
    },
    hit: function (G, t) {
      G.halves.push({ f: t.f, x: t.x, y: t.y, vx: -90, vy: t.vy * 0.3 - 80, rot: t.rot, vr: -3, side: -1, t: 0 }, { f: t.f, x: t.x, y: t.y, vx: 90, vy: t.vy * 0.3 - 80, rot: t.rot, vr: 3, side: 1, t: 0 });
      G.splats.push({ x: t.x, y: t.y, c: t.f.in, t: 0, r: t.f.r * 1.3 });
      G.slash = { x: t.x, y: t.y, t: 0 };
      burst(G, t.x, t.y, [t.f.in, t.f.c], 14, 240); t.gone = true;
    },
    draw: function (G, c, dt) {
      G.halves = G.halves || []; G.splats = G.splats || [];
      c.fillStyle = "#7a4a2a"; c.fillRect(0, 0, W, H);
      for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#845232" : "#6f4326"; c.fillRect(0, i * 90, W, 90); c.fillStyle = "rgba(0,0,0,.15)"; c.fillRect(0, i * 90 + 88, W, 2); }
      G.splats = G.splats.filter(function (s) { s.t += dt; return s.t < 4; });
      G.splats.forEach(function (s) { c.globalAlpha = 0.45 * (1 - s.t / 4); circ(c, s.x, s.y, s.r, s.c); circ(c, s.x + s.r * 0.8, s.y + 10, s.r * 0.3, s.c); circ(c, s.x - s.r * 0.7, s.y - 12, s.r * 0.25, s.c); });
      c.globalAlpha = 1;
      G.halves = G.halves.filter(function (h) { h.t += dt; return h.y < H + 80; });
      G.halves.forEach(function (h) { h.vy += 600 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; c.save(); c.translate(h.x, h.y); c.rotate(h.rot); fruitShape(c, h.f, h.side); c.restore(); });
      G.targets.forEach(function (t) {
        if (t.dead) return;
        t.vy += t.g * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vr * dt;
        c.save(); c.translate(t.x, t.y); c.rotate(t.rot); fruitShape(c, t.f, 0); c.restore();
        label(c, t.w, t.typed, t.x, t.y - t.f.r - 26, t === G.active);
        if (t.vy > 0 && t.y > H + 50) { t.gone = true; if (G.active === t) G.active = null; G.hurt(); }
      });
      if (G.slash) { G.slash.t += dt; var s = G.slash, a = Math.min(1, s.t / 0.1); c.strokeStyle = "rgba(255,255,255," + (1 - s.t / 0.35) + ")"; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(s.x - 70, s.y + 50); c.lineTo(s.x - 70 + 140 * a, s.y + 50 - 100 * a); c.stroke(); if (s.t > 0.35) G.slash = null; }
    }
  });

  // Zombie Defence: friendly cartoon zombies shuffle towards your fort; type their word to bonk them
  function zombieShape(c, z, t) {
    var step = Math.sin(t * 6 + z.ph) * 6;
    c.save(); c.translate(z.x, z.y);
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(0, 4, 26, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#4a4a6a"; c.fillRect(-12 + step * 0.5, -30, 9, 32); c.fillRect(3 - step * 0.5, -30, 9, 32);
    c.fillStyle = z.shirt; rr(c, -18, -72, 36, 46, 10); c.fill();
    c.fillStyle = "#8fc27a"; c.fillRect(-40, -66 + step * 0.3, 26, 10); c.fillRect(-40, -52 - step * 0.3, 24, 10);
    circ(c, 0, -90, 22, "#8fc27a");
    circ(c, -8, -94, 6, "#fff"); circ(c, 8, -92, 7, "#fff"); circ(c, -9, -93, 2.5, "#222"); circ(c, 7, -91, 3, "#222");
    c.strokeStyle = "#3d5a33"; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, -78); c.lineTo(8, -80); c.stroke();
    c.fillStyle = "#6a9a58"; c.fillRect(-16, -112, 8, 6); c.fillRect(2, -114, 10, 5);
    c.restore();
  }
  var zombie = wordGame({
    max: 7, gap: 2.6,
    urgent: function (a, b) { return a.x - b.x; },
    make: function (G, w, lvl) {
      // the path with the most room at the right, so two zombies (and their words) never start on top of each other
      var lanes = TK.shuffle([300, 380, 460], Math.random), y = lanes[0], room = -1;
      lanes.forEach(function (ly) { var r = Math.min.apply(null, [999].concat(G.targets.filter(function (t) { return !t.dead && t.y === ly; }).map(function (t) { return W - t.x; }))); if (r > room) { room = r; y = ly; } });
      return { w: w, typed: 0, x: W + 10, y: y, v: (24 + Math.random() * 10) * Math.sqrt(lvl) * G.speed, ph: Math.random() * 6, shirt: ["#c2418c", "#3b82c4", "#e0662b", "#7a9a1e", "#8e5cc9"][Math.floor(Math.random() * 5)] };
    },
    hit: function (G, t) { burst(G, t.x, t.y - 80, ["#ffd166", "#ffffff", "#8fc27a"], 18, 230, 200); G.texts.push({ s: "BONK!", x: t.x, y: t.y - 130, t: 0, col: "#ffd166" }); t.gone = true; },
    draw: function (G, c, dt) {
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#26305e"); g.addColorStop(0.55, "#4a5a8c"); g.addColorStop(0.56, "#5f8a4e"); g.addColorStop(1, "#4b7340"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      circ(c, 820, 86, 52, "rgba(255,246,207,.12)"); circ(c, 820, 86, 36, "#fff6cf"); circ(c, 808, 78, 7, "rgba(0,0,0,.06)"); circ(c, 830, 98, 5, "rgba(0,0,0,.06)");
      [[100, 60], [300, 110], [520, 50], [650, 130], [900, 160]].forEach(function (s) { circ(c, s[0], s[1], 2, "#fff"); });
      // the fort
      c.fillStyle = "#9a8f84"; c.fillRect(0, 200, 120, H - 200); for (var i = 0; i < 4; i++) c.fillRect(i * 32, 180, 22, 22);
      c.strokeStyle = "rgba(0,0,0,.15)"; c.lineWidth = 2; for (var y = 220; y < H; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(120, y); c.stroke(); }
      var cracks = G.maxLives - G.lives; c.strokeStyle = "#3d3630"; c.lineWidth = 3;
      for (var k = 0; k < cracks; k++) { c.beginPath(); c.moveTo(118, 260 + k * 80); c.lineTo(96, 280 + k * 80); c.lineTo(106, 300 + k * 80); c.lineTo(86, 318 + k * 80); c.stroke(); }
      // you, on the fort
      circ(c, 60, 150, 20, "#f2c6a0"); c.fillStyle = "#6d4aff"; rr(c, 40, 168, 40, 14, 6); c.fill(); c.fillStyle = "#3b82c4"; c.beginPath(); c.arc(60, 145, 21, Math.PI, 0); c.fill();
      circ(c, 66, 150, 3, "#222");
      G.targets.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (t) {
        if (t.dead) return;
        t.x -= t.v * dt;
        zombieShape(c, t, G.time);
        label(c, t.w, t.typed, t.x, t.y - 136, t === G.active);
        if (t.x < 150) { t.gone = true; if (G.active === t) G.active = null; G.hurt(); burst(G, 130, t.y - 60, ["#9a8f84", "#6a6058"], 12, 180); }
      });
    }
  });

  // Key Hunt: letters on balloons float up; press the letter to pop it
  function keyhunt(G) {
    G.targets = []; G.spawnT = 0.5; G.time = 0; G.combo = 1; G.lastHit = -9;
    var letters = (G.cat === "mine" && G.keys ? G.keys : "abcdefghijklmnopqrstuvwxyz").replace(/[^a-z]/g, "").split("");
    var cols = ["#e2425c", "#e07b16", "#2e9e5b", "#2f7fd0", "#8a55e6", "#c2418c"];
    G.key = function (ch) {
      var c = G.targets.filter(function (t) { return !t.dead && t.w === ch; }).sort(function (a, b) { return a.y - b.y; });
      if (!c.length) return G.miss();
      var t = c[0]; t.dead = true; G.right++;
      G.combo = G.time - G.lastHit < 1.2 ? Math.min(5, G.combo + 1) : 1; G.lastHit = G.time;
      G.score += 10 * G.combo; G.words++;
      burst(G, t.x, t.y, [t.c, "#fff"], 14, 220); G.texts.push({ s: "POP!", x: t.x, y: t.y - 40, t: 0, col: "#fff" });
      t.gone = true;
    };
    G.letGo = function () {};
    G.step = function (dt, c) {
      G.time += dt;
      var lvl = 1 + G.time / 30;
      G.spawnT -= dt;
      if (G.spawnT <= 0 && G.targets.length < 7) {
        G.targets.push({ w: letters[Math.floor(Math.random() * letters.length)], x: 80 + Math.random() * (W - 160), y: H + 50, v: (55 + Math.random() * 20) * Math.sqrt(lvl) * G.speed, c: cols[Math.floor(Math.random() * cols.length)], ph: Math.random() * 6 });
        G.spawnT = 1.6 / Math.sqrt(lvl) / G.speed;
      }
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#ffd9a8"); g.addColorStop(1, "#ffeedd"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = "#f5c38a"; for (var i = 0; i < 8; i++) { c.beginPath(); c.arc(i * 140 + 40, H + 30, 90, 0, Math.PI * 2); c.fill(); }
      G.targets.forEach(function (t) {
        if (t.dead) return;
        t.y -= t.v * dt; var sx = t.x + Math.sin(G.time * 2 + t.ph) * 10;
        c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx, t.y + 38); c.quadraticCurveTo(sx - 8, t.y + 60, sx, t.y + 80); c.stroke();
        c.beginPath(); c.ellipse(sx, t.y, 32, 38, 0, 0, Math.PI * 2); c.fillStyle = t.c; c.fill();
        c.beginPath(); c.moveTo(sx - 5, t.y + 42); c.lineTo(sx + 5, t.y + 42); c.lineTo(sx, t.y + 36); c.fill();
        circ(c, sx - 11, t.y - 14, 7, "rgba(255,255,255,.45)");
        c.font = "800 34px Lexend, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 4;
        c.strokeText(t.w.toUpperCase(), sx, t.y + 2); c.fillText(t.w.toUpperCase(), sx, t.y + 2);
        if (t.y < -50) { t.gone = true; G.hurt(); }
      });
      G.targets = G.targets.filter(function (t) { return !t.gone; });
    };
  }

  // ---- the frame every canvas game runs in --------------------------------------------------------------------
  // Choices first (words, difficulty, length: Zack's report 2026-12-10), then the game. The picture always keeps its
  // 16:9 shape and fits the window (it was squashed on short laptop screens); Full screen fills the screen.
  // Difficulty is word length and speed together (Zack picked this, 2026-12-11)
  var SPEEDS = [["easy", "Easy", 0.7, "Short and slow", 2, 5], ["normal", "Normal", 1, "Medium words", 3, 7], ["hard", "Hard", 1.35, "Long and fast", 5, 11]];
  var LENGTHS = [["lives", "Lives", "Until they run out"], ["t60", "1 minute", "Timed"], ["t120", "2 minutes", "Timed"], ["t300", "5 minutes", "Timed"], ["p300", "300 points", "Race to it"], ["p1000", "1000 points", "Race to it"]];
  function opts() { try { return JSON.parse(localStorage.getItem("mbz-type-game") || "{}"); } catch (e) { return {}; } }
  function runCanvas(id, el, o, setup) {
    var g = byId[id], lives = id === "keys" || id === "rain" ? 5 : 3, raf = 0, G = null, paused = false, last = 0;
    var cfg = Object.assign({ cat: o.keys ? "mine" : "every", sp: "normal", len: "lives" }, opts());
    if (!o.keys && cfg.cat === "mine") cfg.cat = "every";
    var cats = id === "keys" ? [["mine", "My letters", "Just the keys you've learned"], ["every", "All letters", "Every key"]] :
      [["mine", "My letters", "Words from your keys"], ["every", "Everyday", "Common words"], ["animals", "Animals", "Cat, panda, zebra"], ["food", "Food", "Pizza, mango, toast"],
       ["sport", "Sport", "Goal, tennis, relay"], ["space", "Space", "Moon, rocket, comet"], ["ks3", "KS3", "Computing words"], ["gcse", "GCSE", "Computing words"]];
    if (!o.keys) cats = cats.filter(function (c) { return c[0] !== "mine"; });
    if (!cats.some(function (c) { return c[0] === cfg.cat; })) cfg.cat = cats[0][0];
    function keyName() { return cfg.len === "lives" ? id : id + "-" + cfg.len; }
    function bestText() {
      var b = (o.bestFor && o.bestFor(keyName())) || 0;
      if (!b) return "No best score yet for this choice.";
      return cfg.len.charAt(0) === "p" ? "Quickest to " + cfg.len.slice(1) + " points: " + Math.floor(b / 60) + ":" + ("0" + b % 60).slice(-2) : "Best: " + b + " points";
    }
    function tiles(list, cur, k) { return '<div class="tt-tiles" style="--n:' + list.length + '">' + list.map(function (x) { return '<button type="button" class="tt-tile" data-' + k + '="' + x[0] + '" aria-pressed="' + (x[0] === cur) + '"><b>' + esc(x[1]) + "</b>" + (x[3] || x[2] && typeof x[2] === "string" ? "<span>" + esc(typeof x[2] === "string" ? x[2] : x[3]) + "</span>" : "") + "</button>"; }).join("") + "</div>"; }
    // 1. the choices (Zack, 2026-12-11): a banner, three rows of big tiles, and a huge Play button with your best score.
    // The last choice is remembered.
    function menu() {
      stopGame();
      el.innerHTML = '<div class="tt-banner tt-bn-' + id + '"><span class="tt-bart" aria-hidden="true">' + g.art() + '</span><div class="tt-btxt"><span class="tt-badge">Solo</span><h1>' + esc(g.name) + "</h1><p>" + esc(g.how) + "</p></div></div>" +
        '<div class="tt-trows">' +
        '<div class="tt-trow"><p class="g-lbl">' + (id === "keys" ? "Letters" : "Words") + "</p>" + tiles(cats, cfg.cat, "cat") + "</div>" +
        '<div class="tt-trow2"><div class="tt-trow tt-tsp"><p class="g-lbl">Difficulty</p>' + tiles(SPEEDS, cfg.sp, "sp") + "</div>" +
        '<div class="tt-trow tt-tlen"><p class="g-lbl">How long</p>' + tiles(LENGTHS, cfg.len, "len") + "</div>" +
        // Round 3 (Zack 2026-12-12): Play lines up with the tiles (a blank label above it) and "press Enter" sits inside it
        '<div class="tt-playcol"><p class="g-lbl" aria-hidden="true">&nbsp;</p><button type="button" class="tt-bigplay" id="tg-go"><b>Play</b><span>' + esc(bestText()) + '</span><span class="tt-enter">or press <kbd>Enter</kbd></span></button></div></div></div>';
      el.querySelectorAll("[data-cat],[data-sp],[data-len]").forEach(function (b) {
        b.onclick = function () { ["cat", "sp", "len"].forEach(function (k) { if (b.hasAttribute("data-" + k)) cfg[k] = b.getAttribute("data-" + k); }); try { localStorage.setItem("mbz-type-game", JSON.stringify(cfg)); } catch (e) {} menu(); };
      });
      el.querySelector("#tg-go").onclick = play;
      document.addEventListener("keydown", ent, true);
    }
    function ent(e) { if (e.key === "Enter" && !G) { e.preventDefault(); play(); } }
    // 2. the game
    var cv, c, over, buf, wrap;
    function play() {
      document.removeEventListener("keydown", ent, true);
      // The score, hearts and time sit in a bar above the game, never over it; the words on screen are listed, still, beside it
      // Round 3 (Zack 2026-12-12): the same top buttons as every other game (time left, Full screen, How to play, Exit);
      // the hearts sit in the bottom corner of the game picture, on the grass, away from the falling words
      var fsOK = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false);
      el.innerHTML = '<div class="tt-gwrap" id="tg-wrap"><div class="tt-gbar tt-hud"><b>' + esc(g.name) + '</b><span class="tt-hs" id="tg-score">Score 0</span><span class="tt-hs tt-combo" id="tg-combo" hidden></span>' +
        '<span style="flex:1"></span><span class="g-cbtn tt-cpill" id="tg-time" hidden></span>' +
        (fsOK ? '<button type="button" class="g-cbtn" id="tg-fs"></button>' : "") +
        '<button type="button" class="g-cbtn" id="tg-how">' + TICO.how + '<span>How to play</span></button>' +
        '<button type="button" class="g-cbtn g-cexit" id="tg-menu">' + TICO.exit + '<span>Exit</span></button></div>' +
        '<div class="tt-playgrid"><div class="tt-stage"><canvas width="' + W + '" height="' + H + '" aria-label="' + esc(g.name) + ' game"></canvas><div class="tt-lives" id="tg-life" hidden></div>' +
        '<div class="tt-howov" id="tg-howov" hidden><div><p class="tt-howt">How to play <b>' + esc(g.name) + '</b></p><p>' + esc(g.how) + '</p><p class="gm">Press any key to carry on.</p></div></div><div class="tt-over" id="tg-over" hidden></div></div>' +
        '<div class="tt-wside"><p class="g-lbl">' + (id === "keys" ? "Letters" : "Words") + '</p><ol class="tt-wlist" id="tg-words"></ol></div></div>' +
        '<p class="tt-buf" id="tg-buf" aria-live="polite"></p></div>';
      wrap = el.querySelector("#tg-wrap"); cv = el.querySelector("canvas"); c = cv.getContext("2d"); over = el.querySelector("#tg-over"); buf = el.querySelector("#tg-buf");
      var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; c.scale(dpr, dpr);
      el.querySelector("#tg-menu").onclick = menu;
      var fsb = el.querySelector("#tg-fs"), fsRoot = el.closest(".game") || document.documentElement;
      function fsLab() { if (fsb) fsb.innerHTML = TICO.full + "<span>" + (document.fullscreenElement ? "Exit full screen" : "Full screen") + "</span>"; }
      fsLab(); document.addEventListener("fullscreenchange", fsLab);
      if (fsb) fsb.onclick = function () { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); else fsRoot.requestFullscreen().catch(function () {}); fsb.blur(); };
      el.querySelector("#tg-how").onclick = function () { if (G && !G.over) { paused = true; el.querySelector("#tg-howov").hidden = false; } this.blur(); };
      el.querySelector("#tg-howov").onclick = function () { paused = false; };
      cv.onclick = function () { paused = false; };
      try {   // the game at the top of the window (or of the full screen box)
        var fsEl = document.fullscreenElement;
        if (fsEl) fsEl.scrollTop += wrap.getBoundingClientRect().top - 8; else window.scrollTo(0, wrap.getBoundingClientRect().top + window.scrollY - 8);
      } catch (e) {}
      start();
    }
    function start() {
      var lv = cfg.len.charAt(0) === "t" ? { k: "t", v: +cfg.len.slice(1) } : cfg.len.charAt(0) === "p" ? { k: "p", v: +cfg.len.slice(1) } : null;
      var spd = SPEEDS.filter(function (x) { return x[0] === cfg.sp; })[0];
      G = { keys: o.keys, cat: cfg.cat, len: lv, speed: spd[2], wmin: spd[4], wmax: spd[5], score: 0, lives: lives, maxLives: lives, right: 0, wrong: 0, words: 0, missed: 0, parts: [], texts: [], over: false };
      G.miss = function () { G.wrong++; G.combo = 1; buf.classList.remove("bad"); void buf.offsetWidth; buf.classList.add("bad"); };
      G.hurt = function () { G.combo = 1; G.missed++; if (G.len) { G.score = Math.max(0, G.score - 20); return; } G.lives--; if (G.lives <= 0) end(); };
      setup(G);
      over.hidden = true; last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      document.addEventListener("keydown", onKey, true);
    }
    function frame(ts) {
      if (!G || G.over) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      if (paused) dt = 0;
      G.step(dt, c); drawParts(G, c, dt); hudBar(); wordList();
      var a = G.active; buf.textContent = a ? a.w.slice(0, a.typed) : "";
      var hov = el.querySelector("#tg-howov"); if (!paused && hov && !hov.hidden) hov.hidden = true;
      if (paused && (!hov || hov.hidden)) { c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(0, 0, W, H); c.fillStyle = "#fff"; c.font = "800 40px Lexend, sans-serif"; c.textAlign = "center"; c.fillText("Paused: press a key to carry on", W / 2, H / 2); }
      if (G.len && G.len.k === "t" && G.time >= G.len.v) return end();
      if (G.len && G.len.k === "p" && G.score >= G.len.v) return end();
      raf = requestAnimationFrame(frame);
    }
    function setH(id2, html) { var e2 = el.querySelector(id2); if (e2 && e2._h !== html) { e2._h = html; e2.innerHTML = html; } return e2; }
    function hudBar() {
      setH("#tg-score", "Score <b>" + G.score + "</b>");
      var cb = setH("#tg-combo", "Combo x" + G.combo); if (cb) cb.hidden = !(G.combo > 1);
      var l = "", h = "";
      if (G.len && G.len.k === "t") { var sl = Math.max(0, Math.ceil(G.len.v - G.time)); l = Math.floor(sl / 60) + ":" + ("0" + sl % 60).slice(-2) + " left"; }
      else if (G.len && G.len.k === "p") l = "Goal " + G.len.v + " points";
      else for (var i = 0; i < G.maxLives; i++) h += '<i class="tt-heart' + (i < G.lives ? "" : " tt-hoff") + '"></i>';
      var te = setH("#tg-time", l); if (te && te.hidden === !!l) te.hidden = !l;
      var he = setH("#tg-life", h); if (he && he.hidden === !!h) he.hidden = !h;
    }
    // The still list: words stay in the order they came, the one you're typing is lit up, and its typed letters crack
    function wordList() {
      var live = (G.targets || []).filter(function (t) { return !t.dead && !t.gone; }).slice(0, 8);
      setH("#tg-words", live.length ? live.map(function (t) {
        var on = t === G.active, n = on ? t.typed : 0;
        return '<li' + (on ? ' class="tt-won"' : "") + ">" + t.w.split("").map(function (ch, k) { return '<span' + (k < n ? ' class="tt-crack"' : "") + ">" + esc(ch) + "</span>"; }).join("") + "</li>";
      }).join("") : '<li class="tt-wnone">Words appear here</li>');
    }
    function onKey(e) {
      if (!G || G.over || e.ctrlKey || e.metaKey || e.altKey) return;
      if (paused) { paused = false; e.preventDefault(); return; }
      if (e.key === "Backspace" || e.key === "Escape") { if (e.key === "Backspace") e.preventDefault(); G.letGo(); return; }
      var k = e.key.length === 1 ? e.key.toLowerCase() : "";
      if (!k) return;
      e.preventDefault();
      if (/[a-z;,./']/.test(k)) G.key(k);
    }
    function end() {
      G.over = true; cancelAnimationFrame(raf); document.removeEventListener("keydown", onKey, true);
      var acc = G.right + G.wrong ? Math.round(100 * G.right / (G.right + G.wrong)) : 100;
      var goal = G.len && G.len.k === "p", secs = Math.round(G.time), t = Math.floor(secs / 60) + ":" + ("0" + secs % 60).slice(-2);
      // Points goal: the best is the quickest time (stored as seconds, smaller is better)
      var best = o.onEnd ? o.onEnd(goal ? secs : G.score, keyName(), goal) : G.score;
      var isBest = goal ? best === secs : G.score >= best && G.score > 0;
      over.hidden = false;
      over.innerHTML = "<div><h2>" + (goal ? "Goal reached!" : G.len ? "Time's up!" : "Game over") + "</h2>" +
        '<p style="font-size:2rem;font-weight:800">' + (goal ? t : G.score) + "</p>" + (isBest ? '<p class="tt-stat" style="color:#ffd166">New best!</p>' : '<p class="g-small">Best: ' + (goal ? Math.floor(best / 60) + ":" + ("0" + best % 60).slice(-2) : best) + "</p>") +
        "<p>" + G.words + " " + (id === "keys" ? "balloons popped" : "words") + " · " + acc + "% right" + (G.len && G.missed ? " · " + G.missed + " missed" : "") + "</p>" +
        '<div class="tt-row" style="justify-content:center"><button type="button" class="gbtn" id="tg-again">Play again</button><button type="button" class="gbtn" id="tg-ch" style="background:transparent;color:#fff;border:2px solid #fff">Change game</button></div></div>';
      over.querySelector("#tg-again").onclick = function () { start(); };
      over.querySelector("#tg-ch").onclick = menu;
    }
    function stopGame() { cancelAnimationFrame(raf); if (G) G.over = true; G = null; document.removeEventListener("keydown", onKey, true); }
    function vis() { if (document.hidden && G && !G.over) paused = true; }
    document.addEventListener("visibilitychange", vis);
    menu();
    return function () { stopGame(); document.removeEventListener("keydown", ent, true); document.removeEventListener("visibilitychange", vis); };
  }

  // ---- Ghost Race: your car against a ghost going at your best speed ---------------------------------------------
  function ghostRace(el, o) {
    var ride = o.ride || 0, pace = 0, stopper = null, lvl = 3;
    var ghostWpm = o.best || 0;
    function pick() {
      var paces = (ghostWpm ? [[ghostWpm, "Your best: " + ghostWpm + " wpm"]] : []).concat([[10, "Steady: 10 wpm"], [15, "Quick: 15 wpm"], [20, "Fast: 20 wpm"], [30, "Speedy: 30 wpm"], [40, "Turbo: 40 wpm"]]);
      if (!pace) pace = paces[0][0];
      // A small pick of rides (2 of each kind), and the Race button where you can always see it (Zack, 2026-12-11)
      var few = [0, 1, 15, 16, 30, 31, 45, 46]; if (few.indexOf(ride) < 0) few[7] = ride;
      el.innerHTML = '<div class="tt-banner tt-bn-ghost"><span class="tt-bart" aria-hidden="true">' + byId.ghost.art() + '</span><div class="tt-btxt"><span class="tt-badge">Solo</span><h1>Ghost Race</h1><p>Pick your ride and the ghost to race. Type the words to drive. Finish first!</p></div>' +
        '<button type="button" class="tt-bigplay tt-bpsm" id="go"><b>Race!</b><span>' + (ghostWpm ? "Your best: " + ghostWpm + " wpm" : "No best yet") + "</span></button></div>" +
        '<div class="gcard"><p class="g-lbl">Race against</p><div class="tt-chips">' + paces.map(function (p) { return '<button type="button" class="tt-chip" data-p="' + p[0] + '" aria-pressed="' + (p[0] === pace) + '">' + esc(p[1]) + "</button>"; }).join("") + "</div>" +
        '<p class="g-lbl" style="margin-top:12px">Text level</p><div class="tt-chips">' + [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<button type="button" class="tt-chip" data-l="' + n + '" aria-pressed="' + (n === lvl) + '">' + n + "</button>"; }).join("") + "</div></div>" +
        '<div class="gcard"><p class="g-lbl">Your ride</p><div class="tt-rides tt-rides8">' + few.map(function (i) {
          return '<button type="button" class="tt-ridebtn" data-r="' + i + '" aria-pressed="' + (i === ride) + '">' + TK.ride(i, 96) + "<span>" + esc(TK.RIDE_NAME(i)) + "</span></button>"; }).join("") + "</div></div>";
      el.querySelectorAll("[data-p]").forEach(function (b) { b.onclick = function () { pace = +b.getAttribute("data-p"); pick(); }; });
      el.querySelectorAll("[data-l]").forEach(function (b) { b.onclick = function () { lvl = +b.getAttribute("data-l"); pick(); }; });
      el.querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () { ride = +b.getAttribute("data-r"); if (o.setRide) o.setRide(ride); el.querySelectorAll("[data-r]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); }; });
      el.querySelector("#go").onclick = race;
    }
    function race() {
      var text = lvl <= 2 && o.keys ? TK.wordLine(o.keys, 30, Date.now(), 2, 6) : TK.passage({ level: lvl, words: 40, seed: Date.now() });
      if (lvl > 2) text = text.split(" ").slice(0, 40).join(" ");
      var chars = text.length, ghostMs = chars / 5 / pace * 60000, t0 = 0, raf = 0, done = false;
      el.innerHTML = '<div class="tt-h"><h1>Ghost Race</h1><span class="tt-pill tabnum" id="gr-t">Start typing to go!</span></div>' +
        '<div class="tt-race"><div class="tt-lane"><div class="tt-car" id="gr-me">' + TK.ride(ride, 86) + "<span>You</span></div></div>" +
        '<div class="tt-lane"><div class="tt-car ghost" id="gr-gh">' + TK.ride((ride + 7) % TK.RIDES, 86) + "<span>Ghost " + pace + " wpm</span></div></div></div>" +
        '<div id="gr-ty"></div><div class="tt-row"><button type="button" class="gbtn g-ghost g-small" id="gr-quit">Stop</button></div>';
      var me = el.querySelector("#gr-me"), gh = el.querySelector("#gr-gh"), tl = el.querySelector("#gr-t");
      function place(car, f) { car.style.left = "calc(" + (Math.min(1, f) * 100) + "% - " + Math.min(1, f) * 130 + "px)"; }
      var ty = TK.typer(el.querySelector("#gr-ty"), text, {
        onKey: function (st) { if (!t0) { t0 = st.t0; tick(); } place(me, st.pos / chars); },
        onDone: function (st) { finish(st); }
      });
      function tick() {
        if (done) return;
        var f = (Date.now() - t0) / ghostMs; place(gh, f);
        var s = Math.floor((Date.now() - t0) / 1000); tl.textContent = Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2);
        raf = requestAnimationFrame(tick);
      }
      function finish(st) {
        done = true; cancelAnimationFrame(raf); place(me, 1);
        var won = st.ms < ghostMs, best = o.onEnd ? o.onEnd(st.wpm) : st.wpm;
        ghostWpm = best;
        if (window.MBZFX && won && MBZFX.confetti) try { MBZFX.confetti(); } catch (e) {}
        el.insertAdjacentHTML("beforeend", '<div class="gcard tt-done"><h2>' + (won ? "You beat the ghost!" : "The ghost won this time.") + '</h2><p class="g-big tabnum">' + st.wpm + " wpm · " + st.acc + "% right</p>" +
          '<p class="gm">Your best: ' + best + ' wpm. Next time the ghost can race at your best speed.</p><div class="tt-row" style="justify-content:center"><button type="button" class="gbtn" id="gr-again">Race again</button><a class="gbtn g-ghost" href="#games">All games</a></div></div>');
        el.querySelector("#gr-again").onclick = function () { pace = best; pick(); };
      }
      el.querySelector("#gr-quit").onclick = function () { done = true; cancelAnimationFrame(raf); ty.stop(); pick(); };
      stopper = function () { done = true; cancelAnimationFrame(raf); ty.stop(); };
    }
    pick();
    return function () { if (stopper) stopper(); };
  }

  // ---- little pictures for the game cards ----------------------------------------------------------------------
  function svgWrap(bg, inner) { return '<svg viewBox="0 0 240 130" width="100%" height="130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="240" height="130" fill="' + bg + '"/>' + inner + "</svg>"; }
  function pill(x, y, t, on) { var w = t.length * 9 + 16; return '<rect x="' + (x - w / 2) + '" y="' + (y - 11) + '" width="' + w + '" height="22" rx="8" fill="' + (on ? "#fff7c2" : "#fff") + '"' + (on ? ' stroke="#6d4aff" stroke-width="2"' : "") + '/><text x="' + x + '" y="' + (y + 5) + '" font-family="monospace" font-weight="700" font-size="14" text-anchor="middle" fill="#1e1b2e">' + t + "</text>"; }
  var ART = {
    keys: function () { return svgWrap("#ffe6c7", [[60, 60, "#ff5d73", "F"], [120, 45, "#4fb3ff", "J"], [180, 70, "#6fcf74", "K"]].map(function (b) { return '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="22" ry="26" fill="' + b[2] + '"/><path d="M' + b[0] + " " + (b[1] + 26) + "q-6 14 0 30" + '" stroke="#0005" fill="none"/><text x="' + b[0] + '" y="' + (b[1] + 8) + '" font-family="Lexend,sans-serif" font-weight="800" font-size="24" text-anchor="middle" fill="#fff">' + b[3] + "</text>"; }).join("")); },
    rain: function () { return svgWrap("#7fb2e8", '<rect y="108" width="240" height="22" fill="#6fc26a"/><path d="M70 30c8 12 10 18 0 22c-10-4-8-10 0-22z" fill="#3a8fe0"/><path d="M170 50c8 12 10 18 0 22c-10-4-8-10 0-22z" fill="#3a8fe0"/>' + pill(70, 68, "sad") + pill(170, 88, "flask", true)); },
    fruit: function () { return svgWrap("#7a4a2a", '<circle cx="80" cy="64" r="26" fill="#e23b3b"/><path d="M80 38l2-10" stroke="#5a3a1a" stroke-width="4"/><ellipse cx="90" cy="30" rx="8" ry="4" fill="#4caf50"/><g transform="translate(170 70) rotate(-20)"><path d="M0-30a30 30 0 0 0 0 60z" fill="#2f9e4f"/><ellipse cx="0" cy="0" rx="7" ry="27" fill="#ff5a6e"/></g><path d="M130 100l70-60" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>' + pill(80, 112, "apple")); },
    zombie: function () { return svgWrap("#3a4a7c", '<rect y="90" width="240" height="40" fill="#5f8a4e"/><rect x="0" y="40" width="40" height="90" fill="#9a8f84"/><g transform="translate(150 118)"><rect x="-12" y="-30" width="9" height="30" fill="#4a4a6a"/><rect x="3" y="-30" width="9" height="30" fill="#4a4a6a"/><rect x="-18" y="-70" width="36" height="44" rx="9" fill="#c2418c"/><rect x="-40" y="-64" width="26" height="9" fill="#8fc27a"/><rect x="-40" y="-50" width="24" height="9" fill="#8fc27a"/><circle cy="-88" r="20" fill="#8fc27a"/><circle cx="-7" cy="-92" r="5" fill="#fff"/><circle cx="7" cy="-90" r="6" fill="#fff"/><circle cx="-8" cy="-91" r="2" fill="#222"/><circle cx="6" cy="-89" r="2.5" fill="#222"/></g>' + pill(150, 14, "brains")); },
    ghost: function () { return svgWrap("#7ec27b", '<rect y="20" width="240" height="40" fill="#55525f"/><rect y="70" width="240" height="40" fill="#55525f"/><g transform="translate(40 18) scale(.6)">' + TK.ride(0, 100).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g><g opacity=".5" transform="translate(110 68) scale(.6)">' + TK.ride(17, 100).replace(/^<svg[^>]*>|<\/svg>$/g, "") + "</g>"); }
  };
  var list = [
    { id: "keys", name: "Key Hunt", line: "Pop the balloons by pressing their letter.", how: "Press the letter on a balloon to pop it before it floats away.", unit: "points", art: ART.keys, run: keyhunt },
    { id: "rain", name: "Word Rain", line: "Pop the raindrops before they land.", how: "Type the word on a raindrop to pop it before it splashes on the grass.", unit: "points", art: ART.rain, run: rain },
    { id: "fruit", name: "Fruit Slice", line: "Type the word to slice the fruit in the air.", how: "Fruit flies up. Type its word to slice it before it drops. Quick slices make combos.", unit: "points", art: ART.fruit, run: fruit },
    { id: "zombie", name: "Zombie Defence", line: "Bonk the silly zombies before they reach your fort.", how: "Zombies shuffle towards your fort. Type the word above a zombie to bonk it.", unit: "points", art: ART.zombie, run: zombie },
    { id: "ghost", name: "Ghost Race", line: "Pick a car or motorbike and race a ghost.", how: "Type to drive. Beat the ghost car to the finish.", unit: "wpm", art: ART.ghost }
  ];
  var byId = {}; list.forEach(function (g) { byId[g.id] = g; });
  var stopper = null;
  function stop() { if (stopper) { try { stopper(); } catch (e) {} stopper = null; } }
  function play(id, el, o) {
    stop();
    var g = byId[id];
    if (!g) return;
    stopper = id === "ghost" ? ghostRace(el, o || {}) : runCanvas(id, el, o || {}, g.run);
  }
  function doorArt() {
    return '<svg viewBox="0 0 240 150" width="240" aria-hidden="true"><rect y="86" width="240" height="44" fill="#55525f"/><path d="M0 108h240" stroke="#fff" stroke-width="3" stroke-dasharray="20 14"/>' +
      '<g transform="translate(26 70) scale(.9)">' + TK.ride(2, 100).replace(/^<svg[^>]*>|<\/svg>$/g, "") + "</g>" + pill(160, 40, "zoom", true) + pill(80, 30, "apple") + "</svg>";
  }
  window.MBZ_TG = { list: list, get: function (id) { return byId[id]; }, play: play, stop: stop, doorArt: doorArt };
})();
