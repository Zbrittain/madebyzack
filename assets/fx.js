/* Shared game animations (2026-12-08): window.MBZFX, used by game.js, every game mode and Code Bot.
   - On its own it deals each new question in, ticks right answers, gently shakes wrong ones and keeps a
     streak flame in the "You are..." bar (it watches the page for .ans and .g-fb, so every game gets it).
   - game.js calls countdown() when a game starts, finale() when it ends, and the join/pick pops.
   - Each game calls the small effects (fly, burst, float, stamp, banner, frost, cracks...) at its own moments.
   Everything is short, never flashes, and does nothing at all with the site's Reduce motion setting on. */
(function () {
  function still() {
    // The site's own Reduce motion setting (or the teacher's calm option), not the computer's: school computers often
    // have animations switched off for everyone, and pupils lost all the game animations (Zack, 2026-12-09)
    return document.hidden || document.documentElement.getAttribute("data-motion") === "reduce" || !!document.querySelector(".game.calm");
  }
  // One layer over everything (inside the game when it's full screen, so effects still show)
  function layer() {
    var host = document.fullscreenElement || document.body, el = document.getElementById("mbz-fx");
    if (!el) { el = document.createElement("div"); el.id = "mbz-fx"; el.className = "mbzfx"; el.setAttribute("aria-hidden", "true"); }
    if (el.parentNode !== host) host.appendChild(el);
    return el;
  }
  // A point on screen: {x, y}, or the middle of an element (dy moves it up or down by a share of its height)
  function at(p, dy) {
    if (p && p.getBoundingClientRect) { var r = p.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + (dy || 0) * r.height }; }
    return p || { x: innerWidth / 2, y: innerHeight / 2 };
  }
  function spawn(html, p, cls) {
    var d = document.createElement("div"); d.className = "mf" + (cls ? " " + cls : ""); d.innerHTML = html;
    p = at(p); d.style.left = p.x + "px"; d.style.top = p.y + "px"; layer().appendChild(d); return d;
  }
  function play(el, frames, ms, easing, delay) {
    return new Promise(function (done) {
      var over = false, end = function () { if (over) return; over = true; el.remove(); done(); };
      if (!el.animate) return end();
      el.animate(frames, { duration: ms, easing: easing || "ease-out", delay: delay || 0, fill: "both" }).onfinish = end;
      setTimeout(end, ms + (delay || 0) + 300);
    });
  }
  // Restart a CSS animation class on an element
  function bump(el, cls, ms) {
    if (!el || still()) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el["_fx" + cls]); el["_fx" + cls] = setTimeout(function () { el.classList.remove(cls); }, ms || 1400);
  }
  var none = Promise.resolve();

  // ---- small effects ----------------------------------------------------------------------
  function float(p, text, cls) {
    if (still()) return none;
    var el = spawn('<span class="mf-txt' + (cls ? " " + cls : "") + '">' + text + "</span>", p);
    return play(el, [{ transform: "translateY(6px) scale(.8)", opacity: 0 }, { transform: "translateY(-10px) scale(1.06)", opacity: 1, offset: 0.22 },
      { transform: "translateY(-44px) scale(1)", opacity: 0 }], 1100);
  }
  // Round 4 (Zack 2026-12-12): one "it went down" signal for every game. Call track(key, value, element) each time a
  // game shows its energy or gems; when the number drops, a red "-4" drops off that pill and the pill flashes red.
  // Quick drops in a row (driving, running) are added up and shown as one. el can be a function that finds the element.
  var TR = {};
  function track(key, v, el, show) {
    v = +v || 0;
    var t = TR[key]; if (!t) { TR[key] = { v: v, d: 0 }; return; }
    if (v < t.v) {
      t.d += t.v - v; t.el = el; t.show = show;
      if (!t.t) t.t = setTimeout(function () {
        var d = t.d, e = typeof t.el === "function" ? t.el() : t.el; t.d = 0; t.t = 0;
        if (!e || !e.isConnected || d <= 0 || still()) return;
        var txt = t.show ? t.show(d) : Math.round(d).toLocaleString("en-GB");
        if (txt === "0") return;
        bump(e, "fx-spent", 600);
        var f = spawn('<span class="mf-txt mf-spend">-' + txt + "</span>", at(e, 0.6));
        play(f, [{ transform: "translateY(-6px) scale(.8)", opacity: 0 }, { transform: "translateY(8px) scale(1.08)", opacity: 1, offset: 0.2 }, { transform: "translateY(40px) scale(1)", opacity: 0 }], 1100);
      }, 350);
    }
    t.v = v;
  }
  function untrack(prefix) { Object.keys(TR).forEach(function (k) { if (!prefix || k.indexOf(prefix) === 0) { clearTimeout(TR[k].t); delete TR[k]; } }); }
  var COLS = ["#ffd166", "#4fd1c0", "#ff8fa3", "#b892f0", "#7ee081", "#7fb2ff"];
  // Bits fly out from a point. o: {n, reach, colours, html(i), ms, up}
  function burst(p, o) {
    if (still()) return none;
    o = o || {}; p = at(p);
    var n = o.n || 10, reach = o.reach || 50, cols = o.colours || COLS, all = [];
    for (var i = 0; i < n; i++) {
      var an = Math.PI * 2 * i / n + Math.random() * 0.5, r = reach * (0.55 + Math.random() * 0.6), s = 5 + Math.random() * 6;
      var d = spawn(o.html ? o.html(i) : '<i class="mf-dot" style="width:' + s + "px;height:" + s + "px;background:" + cols[i % cols.length] + '"></i>', p);
      all.push(play(d, [{ transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: "translate(" + (Math.cos(an) * r).toFixed(1) + "px," + (Math.sin(an) * r + (o.up ? -reach * 0.3 : reach * 0.4)).toFixed(1) + "px) rotate(" + (i % 2 ? 200 : -200) + "deg)", opacity: 0 }],
        (o.ms || 650) + Math.random() * 250, "cubic-bezier(.2,.7,.4,1)"));
    }
    return Promise.all(all);
  }
  function sparkle(p, n) { return burst(p, { n: n || 8, reach: 40, html: function (i) { return '<span class="mf-spark" style="color:' + COLS[i % COLS.length] + '">✦</span>'; } }); }
  // Things fly in an arc from one place to another (coins into a counter, bolts into a bar).
  // o: {n, ms, lift, stagger, spread, size}. The target gets a little bump as each one lands.
  function fly(from, to, html, o) {
    if (still()) return none;
    o = o || {};
    var a = at(from), target = to && to.getBoundingClientRect ? to : null, b = at(to), all = [];
    for (var i = 0; i < (o.n || 1); i++) (function (i) {
      var sx = (Math.random() - 0.5) * (o.spread || 30), sy = (Math.random() - 0.5) * (o.spread || 30) * 0.6;
      var dx = b.x - a.x - sx, dy = b.y - a.y - sy, lift = o.lift != null ? o.lift : Math.min(160, 40 + Math.sqrt(dx * dx + dy * dy) * 0.25), frames = [];
      for (var k = 0; k <= 12; k++) {
        var t = k / 12;
        frames.push({ transform: "translate(" + (sx + dx * t).toFixed(1) + "px," + (sy + dy * t - lift * 4 * t * (1 - t)).toFixed(1) + "px) scale(" + (t < 0.15 ? 0.5 + t * 3.3 : 1 - 0.35 * t).toFixed(2) + ")", opacity: t > 0.94 ? 0 : 1 });
      }
      var el = spawn(typeof html === "function" ? html(i) : html, a, "mf-fly");
      all.push(play(el, frames, o.ms || 700, "cubic-bezier(.4,.05,.6,1)", i * (o.stagger || 70)).then(function () { if (target) bump(target, "fx-got", 400); }));
    })(i);
    return Promise.all(all);
  }
  // A ring that spreads out from a point
  function ring(p, colour, size) {
    if (still()) return none;
    var el = spawn('<i class="mf-ring" style="border-color:' + (colour || "#4fd1c0") + ";width:" + (size || 60) + "px;height:" + (size || 60) + 'px"></i>', p);
    return play(el, [{ transform: "scale(.2)", opacity: 0.9 }, { transform: "scale(1.6)", opacity: 0 }], 650);
  }
  // A big word that pops in, holds and fades ("RARE!", "Saved!", "Ka-ching!")
  function stamp(text, p, cls, ms) {
    if (still()) return none;
    var el = spawn('<span class="mf-stamp' + (cls ? " " + cls : "") + '">' + text + "</span>", p);
    return play(el, [{ transform: "scale(2.2) rotate(-14deg)", opacity: 0 }, { transform: "scale(.92) rotate(-6deg)", opacity: 1, offset: 0.14 },
      { transform: "scale(1) rotate(-6deg)", opacity: 1, offset: 0.24 }, { transform: "scale(1) rotate(-6deg)", opacity: 1, offset: 0.8 }, { transform: "scale(1.06) rotate(-6deg)", opacity: 0 }], ms || 1500);
  }
  // A banner that whooshes across an element (a new area's name)
  function banner(text, el, sub) {
    if (still()) return none;
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, width: innerWidth, top: innerHeight / 3, height: 0 };
    var b = spawn('<span class="mf-banner">' + (sub ? "<small>" + sub + "</small>" : "") + text + "</span>", { x: r.left + r.width / 2, y: r.top + r.height * 0.32 });
    return play(b, [{ transform: "translateX(" + (-r.width * 0.7) + "px) skewX(-12deg)", opacity: 0 }, { transform: "translateX(0) skewX(-6deg)", opacity: 1, offset: 0.2 },
      { transform: "translateX(0) skewX(0)", opacity: 1, offset: 0.78 }, { transform: "translateX(" + r.width * 0.7 + "px) skewX(-12deg)", opacity: 0 }], 2400, "ease-in-out");
  }
  // Paper confetti falling from the top of the screen
  function confetti(n) {
    if (still()) return none;
    var all = [], w = innerWidth, h = innerHeight;
    for (var i = 0; i < (n || 60); i++) {
      var x = Math.random() * w, el = spawn('<i class="mf-conf" style="background:' + COLS[i % COLS.length] + ";width:" + (6 + Math.random() * 6) + "px;height:" + (9 + Math.random() * 8) + 'px"></i>', { x: x, y: -20 });
      var drift = (Math.random() - 0.5) * 160, spin = (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540);
      all.push(play(el, [{ transform: "translate(0,0) rotate(0)" }, { transform: "translate(" + drift * 0.5 + "px," + h * 0.5 + "px) rotate(" + spin / 2 + "deg)", offset: 0.5 },
        { transform: "translate(" + drift + "px," + (h + 40) + "px) rotate(" + spin + "deg)" }], 1900 + Math.random() * 1300, "cubic-bezier(.25,.4,.6,1)", Math.random() * 700));
    }
    return Promise.all(all);
  }
  // A number that counts up (or down) to its new value
  function countTo(el, from, to, ms, fmt) {
    if (!el) return;
    fmt = fmt || function (v) { return Math.round(v).toLocaleString("en-GB"); };
    if (still() || from === to || !window.requestAnimationFrame) { el.textContent = fmt(to); return; }
    var t0 = 0, run = el._fxRun = {};
    requestAnimationFrame(function step(ts) {
      if (el._fxRun !== run) return;
      t0 = t0 || ts; var t = Math.min(1, (ts - t0) / (ms || 700)), e = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(step);
    });
  }

  // A bug pops up and gets squashed flat (legs wiggle, then stop), with a splat
  function squash(p, bugHTML) {
    if (still()) return none;
    p = at(p);
    var el = spawn('<span class="mf-bug">' + bugHTML + "</span>", p);
    burst(p, { n: 9, reach: 46, colours: ["#ff6b6b", "#ff9b9b", "#ffd166"], ms: 500 });
    return play(el, [{ transform: "translateY(10px) scale(.4)", opacity: 0 }, { transform: "translateY(-6px) scale(1.05)", opacity: 1, offset: 0.18 },
      { transform: "translateY(0) scale(1)", opacity: 1, offset: 0.3 }, { transform: "translateY(8px) scale(1.35,.22)", opacity: 1, offset: 0.42 },
      { transform: "translateY(8px) scale(1.35,.22)", opacity: 1, offset: 0.8 }, { transform: "translateY(8px) scale(1.35,.22)", opacity: 0 }], 1200, "cubic-bezier(.3,.6,.3,1)");
  }

  // ---- bigger moments ----------------------------------------------------------------------
  // 3, 2, 1, GO! when a game starts. ms = how long until the server starts the clock, so GO lands
  // exactly then. Nothing can be clicked or typed until GO, so nobody gets a head start.
  var counting = 0;
  // (the "Go full screen" card can still be used: getting ready isn't a head start)
  function swallow(e) { if (Date.now() < counting && !(e.target && e.target.closest && e.target.closest(".g-fsgate"))) { e.preventDefault(); e.stopImmediatePropagation(); } }
  ["keydown", "keyup", "pointerdown", "mousedown", "click", "touchstart"].forEach(function (n) { window.addEventListener(n, swallow, true); });
  // While the Exit pop-up is open (game.js askExit), keys only work the pop-up: no casting, jumping or answering behind it
  ["keydown", "keyup"].forEach(function (n) { window.addEventListener(n, function (e) {
    var ask = document.querySelector(".g-exitask:not([hidden])"); if (!ask) return;
    if (n === "keydown" && e.key === "Escape") { ask.hidden = true; e.preventDefault(); }
    e.stopImmediatePropagation();
  }, true); });
  function countdown(ms) {
    ms = ms == null ? 3600 : Math.min(4500, ms);
    if (ms < 250) return none;
    counting = Date.now() + ms;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var quiet = still(), back = spawn('<i class="mf-dim' + (quiet ? " mf-still" : "") + '"></i>', { x: 0, y: 0 });
    var steps = ["3", "2", "1", "GO!"].map(function (t, i) {
      var at0 = ms - (3 - i) * 1000;   // 3 at ms-3s, 2 at ms-2s, 1 at ms-1s, GO at ms
      if (at0 < -200) return none;
      var el = spawn('<span class="mf-count' + (i === 3 ? " mf-go" : "") + '">' + t + "</span>", null);
      if (quiet) return play(el, [{ opacity: 1 }, { opacity: 1 }], i === 3 ? 600 : 900, "linear", Math.max(0, at0));
      return play(el, [{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(1.1)", opacity: 1, offset: 0.06 }, { transform: "scale(1)", opacity: 1, offset: 0.2 }, { transform: "scale(.96)", opacity: 1, offset: 0.8 },
        { transform: "scale(.7)", opacity: 0 }], i === 3 ? 700 : 900, "cubic-bezier(.2,.9,.3,1.2)", Math.max(0, at0));
    });
    play(back, [{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], ms + 500, "linear");
    return Promise.all(steps).then(function () { return burst(null, { n: 16, reach: 140, up: true }); });
  }
  // Ice creeps in from the edges (frozen), then cracks and falls away (thawed)
  function frost(on, el) {
    var f = document.getElementById("mbz-frost");
    if (on) {
      if (f || still()) return;
      f = document.createElement("div"); f.id = "mbz-frost"; f.className = "mf-frost"; f.setAttribute("aria-hidden", "true");
      layer().appendChild(f);
      if (el) ring(el, "#bfe9ff", 120);
      return;
    }
    if (!f) return;
    f.classList.add("mf-crack");
    for (var i = 0; i < 14; i++) (function (i) {
      var x = i % 2 ? Math.random() * 90 : innerWidth - Math.random() * 90, y = Math.random() * innerHeight;
      if (i % 4 > 1) { x = Math.random() * innerWidth; y = i % 4 === 2 ? Math.random() * 70 : innerHeight - Math.random() * 70; }
      var s = spawn('<i class="mf-shard" style="width:' + (12 + Math.random() * 18) + "px;height:" + (10 + Math.random() * 14) + 'px"></i>', { x: x, y: y });
      play(s, [{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: "translate(" + (Math.random() - 0.5) * 60 + "px," + (120 + Math.random() * 140) + "px) rotate(" + (Math.random() - 0.5) * 300 + "deg)", opacity: 0 }],
        900 + Math.random() * 400, "cubic-bezier(.5,0,.8,.6)", i * 30);
    })(i);
    setTimeout(function () { f.remove(); }, 700);
  }
  // Cracks spread across an element and dust falls (an earthquake)
  function cracks(el) {
    if (still() || !el) return none;
    var r = el.getBoundingClientRect(), paths = "";
    for (var k = 0; k < 3; k++) {
      var x = r.width * (0.2 + 0.3 * k + Math.random() * 0.1), y = 0, d = "M" + x.toFixed(0) + " 0";
      while (y < r.height) { y += 30 + Math.random() * 50; x += (Math.random() - 0.5) * 70; d += "L" + x.toFixed(0) + " " + y.toFixed(0); }
      paths += '<path d="' + d + '" pathLength="1"/>';
    }
    var c = spawn('<svg class="mf-cracks" width="' + r.width + '" height="' + r.height + '" viewBox="0 0 ' + r.width + " " + r.height + '">' + paths + "</svg>", { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    for (var i = 0; i < 26; i++) {
      var d0 = spawn('<i class="mf-dot" style="width:' + (3 + Math.random() * 5) + "px;height:" + (3 + Math.random() * 5) + 'px;background:#c8b89a"></i>', { x: r.left + Math.random() * r.width, y: r.top + 4 });
      play(d0, [{ transform: "translateY(0)", opacity: 0.9 }, { transform: "translateY(" + r.height * (0.4 + Math.random() * 0.6) + "px)", opacity: 0 }], 1300 + Math.random() * 900, "ease-in", Math.random() * 1600);
    }
    return play(c, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 3000, "linear");
  }

  // ---- the end of a game: a podium for the top 3, scores count up, confetti for the winner ----
  function finale(root, isHost, s) {
    if (!root) return;
    var list = [].filter.call(root.querySelectorAll("ol.g-top, ol.g-lb"), function (o) { return !o.closest("details") && o.children.length; })[0];
    // Big numbers count up from 0
    root.querySelectorAll(".g-big.tabnum").forEach(function (el) {
      var txt = el.textContent.trim(), m = txt.match(/^([\d,]+)(.*)$/);
      if (!m) return;
      var to = +m[1].replace(/,/g, ""), rest = m[2];
      countTo(el, 0, to, 1100, function (v) { return Math.round(v).toLocaleString("en-GB") + rest; });
    });
    var shown = podium(root, isHost, s);   // the big podium (with or without motion)
    if (still()) return;
    if (!list) { if (isHost && !shown) confetti(40); return; }
    var lis = [].slice.call(list.children);
    lis.forEach(function (li, i) { li.classList.add("fx-rank"); li.style.animationDelay = 0.2 + (Math.min(lis.length, 8) - 1 - Math.min(i, 7)) * 0.12 + "s"; });
    if (!isHost && !shown) {
      var mine = list.querySelector(".g-me"), li = mine && mine.closest("li"), pos = lis.indexOf(li);
      if (pos === 0) { confetti(70); stamp("Winner!", null, "mf-gold", 2000); }
      else if (pos > 0 && pos < 3) confetti(35);
      else sparkle(list, 10);
    }
  }

  // ---- the podium at the end (Zack, 2026-12-09, picked design A) ---------------------------------
  // s.podium (games.mjs / podium.mjs): up to three boards (each game's own score, most right, best accuracy), each
  // with its top 6. Characters stand on gold, silver and bronze steps and crowns in the same colours drop onto their
  // heads. The teacher switches boards with the buttons at the top. Pupils see the same podium and where they came
  // in each, or (teacher's setting endShow "board") a "Look at the board" screen. "See the results" hides it; a small
  // Podium button brings it back.
  var NAMES = { bughunt: "Most zaps", bounty: "Most gems", climb: "Highest climb", fish: "Most sold", tycoon: "Most gems", paint: "Most squares", race: "Fastest typists" };
  function kb(v) { var u = ["KB", "MB", "GB", "TB", "PB"], i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return (v >= 100 || Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1)) + " " + u[i]; }
  function big(v) { v = Math.round(v || 0); return v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "m" : v.toLocaleString("en-GB"); }
  function valText(mode, k, r) {
    if (k === "right") return r.right + " right";
    if (k === "acc") return Math.round(100 * r.right / r.n) + "%";
    var v = r.v || 0;
    if (mode === "bughunt") return v + (v === 1 ? " zap" : " zaps");
    if (mode === "bounty" || mode === "tycoon") return big(v) + (v === 1 ? " gem" : " gems");   // the games call them gems (game rules: never coins or bytes)
    if (mode === "climb") return Math.max(0, Math.floor(v / 10)) + " m";
    if (mode === "race") return v + " wpm";
    if (mode === "fish") return kb(v);
    if (mode === "paint") return v + (v === 1 ? " square" : " squares");
    return big(v) + (v === 1 ? " point" : " points");
  }
  function boardName(mode, b) { return b.k === "right" ? "Most right" : b.k === "acc" ? "Best accuracy" : NAMES[mode] || "Most points"; }
  function boardTip(mode, b) {
    return b.k === "right" ? "Who got the most questions right" : b.k === "acc" ? "Fewest mistakes (players who answered " + b.min + " or more)" : "Who scored the most";
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var MEDAL = { 1: ["#ffd166", "#fff1b8", "#c9902a"], 2: ["#e2e8ef", "#ffffff", "#98a5b5"], 3: ["#e59d63", "#f7c9a0", "#a6612b"] };
  // A pixel crown, drawn like the characters (outlined squares)
  function crownSVG(place) {
    var c = MEDAL[place], W = 13, H = 10, cells = {}, out = "";
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
      var sx = x - 1, sy = y - 1, on = sy >= 4;
      [1, 5, 9].forEach(function (cx) { if (sy < 4 && Math.abs(sx - cx) <= sy / 2 + 0.01) on = true; });
      if (on) cells[x + "," + y] = sy === 7 ? c[2] : sy <= 1 || sy === 4 ? c[1] : c[0];
    }
    cells["6,6"] = "#e0566b"; cells["3,6"] = cells["9,6"] = "#3fb8a9";   // gems
    for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
      var k = x2 + "," + y2, f = cells[k];
      if (!f && (cells[x2 + "," + (y2 - 1)] || cells[x2 + "," + (y2 + 1)] || cells[(x2 - 1) + "," + y2] || cells[(x2 + 1) + "," + y2])) f = "#2b2433";
      if (f) out += '<rect x="' + x2 + '" y="' + y2 + '" width="1" height="1" fill="' + f + '"/>';
    }
    return '<svg class="fx-crownpx" viewBox="0 0 13 10" shape-rendering="crispEdges" aria-hidden="true">' + out + "</svg>";
  }
  // The character, plus where the top of its head is (so the crown sits on it, whatever hat or hair it has)
  var VIEW = [3, -1, 26, 38];
  function figure(look) {
    var A = window.MBZA;
    if (!A) return { svg: "", top: 0.2, cx: 0.5 };
    if (!look || typeof look !== "object") look = {};   // no character picked (teacher playing along): the plain one
    if (A.style && A.style() !== "pixel") return { svg: A.svg(VIEW.join(" "), look), top: A.vtop(look), cx: 0.5 };   // flat characters (2026-12-12)
    var inner = A.draw(look), re = /<rect x="(\d+)" y="(\d+)" width="(\d+)"[^>]*fill="([^"]+)"/g, m, top = 99, rows = {};
    while ((m = re.exec(inner))) {
      var x = +m[1], y = +m[2], w = +m[3];
      if (x >= 29 || /rgba/.test(m[4])) continue;   // the pet's corner and the ground shadow
      if (y < top) top = y;
      (rows[y] = rows[y] || []).push([x, x + w]);
    }
    var xs = []; for (var yy = top; yy < top + 3; yy++) (rows[yy] || []).forEach(function (r) { xs.push(r[0], r[1]); });
    var cx = xs.length ? (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 : 16;
    return { svg: '<svg viewBox="' + VIEW.join(" ") + '" shape-rendering="crispEdges" aria-hidden="true">' + inner + "</svg>",
             top: (top - VIEW[1]) / VIEW[3], cx: (cx - VIEW[0]) / VIEW[2] };
  }
  function podiumHTML(s, k, me) {
    var P = s.podium, mode = P.mode, b = P.boards.filter(function (x) { return x.k === k; })[0] || P.boards[0], rows = b.rows;
    var tabs = P.boards.length > 1 ? '<div class="fx-pdtabs" role="group" aria-label="Choose an award">' + P.boards.map(function (x) {
      return '<button type="button" class="fx-pdtab" data-k="' + x.k + '" aria-pressed="' + (x.k === b.k) + '">' + boardName(mode, x) + "</button>"; }).join("") + "</div>" : "";
    var top3 = rows.filter(function (r) { return r.place <= 3; }).slice(0, 3);
    while (top3.length < 3) top3.push(null);
    var steps = [top3[1], top3[0], top3[2]].map(function (r, i) {
      var place = r ? Math.min(r.place, 3) : [2, 1, 3][i], f = r ? figure(r.look) : null, you = r && me && r.nick === me;
      if (!r) return '<div class="fx-pdcol fx-pd' + [2, 1, 3][i] + ' fx-pdnone"><div class="fx-pdstep"></div></div>';
      return '<div class="fx-pdcol fx-pd' + place + (you ? " fx-pdyou" : "") + '"><div class="fx-pdwho">' +
        '<div class="fx-pdfig">' + f.svg + '<span class="fx-pdcrown" style="left:' + (f.cx * 100).toFixed(1) + "%;top:" + (f.top * 100).toFixed(1) + '%">' + crownSVG(place) + "</span></div>" +
        '<span class="fx-pdname">' + esc(r.nick) + (you ? ' <b class="fx-pdme">You</b>' : "") + "</span>" +
        '<span class="fx-pdval tabnum">' + valText(mode, b.k, r) + "</span></div>" +
        '<div class="fx-pdstep"><b>' + place + "</b></div></div>";
    }).join("");
    var rest = rows.filter(function (r) { return r.place > 3 || top3.indexOf(r) < 0; }).filter(function (r) { return top3.indexOf(r) < 0; }).slice(0, 3);
    var next = rest.length ? '<div class="fx-pdnext"><span class="fx-pdlbl">Next up</span>' + rest.map(function (r) {
      var f = figure(r.look);
      return '<span class="fx-pdchip' + (me && r.nick === me ? " fx-pdyou" : "") + '"><span class="fx-pdmini">' + f.svg + "</span><b>" + r.place + "</b> " + esc(r.nick) + ' <span class="fx-pdsub tabnum">' + valText(mode, b.k, r) + "</span></span>";
    }).join("") + "</div>" : "";
    return { tabs: tabs, tip: boardTip(mode, b), steps: steps, next: next, k: b.k };
  }
  function ord(n) { var t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); }
  function podium(root, isHost, s) {
    if (!s || !s.podium || !s.podium.boards || !s.podium.boards.length || !s.podium.boards[0].rows.length) return false;
    if (s.settings && (s.settings.calm || s.settings.board === false)) return false;   // no rankings in calm mode or with the leaderboard off
    var old = root.querySelector(".fx-pdwrap"); if (old) old.remove();
    var me = !isHost && s.me ? s.me.nick : null, look = !isHost && s.endShow === "board";
    var wrap = document.createElement("div");
    wrap.className = "fx-pdwrap"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-label", look ? "Look at the board" : "The winners");
    var k = s.podium.boards[0].k;
    function mineHTML() {
      var mine = s.podium.mine; if (!mine) return "";
      var bits = s.podium.boards.filter(function (b) { return mine[b.k]; }).map(function (b) {
        return '<span class="fx-pdchip fx-pdmine"><span class="fx-pdlbl">' + boardName(s.podium.mode, b) + "</span><b>" + ord(mine[b.k]) + "</b></span>"; });
      return bits.length ? '<div class="fx-pdnext"><span class="fx-pdlbl">You came</span>' + bits.join("") + "</div>" : "";
    }
    function paint(again) {
      if (look) {
        var f = figure(s.me && s.me.look);
        wrap.innerHTML = '<div class="fx-pd fx-pdlook"><div class="fx-pdfig fx-pdbob">' + f.svg + '</div><h2 class="fx-pdh">Look at the board!</h2>' +
          '<p class="fx-pdtip">Your teacher is showing who won.</p><button type="button" class="gbtn g-ghost fx-pdclose">See my results</button></div>';
      } else {
        var h = podiumHTML(s, k, me);
        wrap.innerHTML = '<div class="fx-pd' + (again ? " fx-pdagain" : "") + '"><h2 class="fx-pdh">' + (isHost ? "Game over! Here are your winners" : "Game over!") + "</h2>" + h.tabs +
          '<p class="fx-pdtip">' + h.tip + '</p><div class="fx-pdpod">' + h.steps + "</div>" + h.next + (isHost ? "" : mineHTML()) +
          '<div class="fx-pdbtns"><button type="button" class="gbtn fx-pdclose">' + (isHost ? "See the full results" : "See my results") + "</button></div></div>";
      }
      wrap.querySelectorAll(".fx-pdtab").forEach(function (t) { t.onclick = function () { k = t.getAttribute("data-k"); paint(true); cheer(true); }; });
      wrap.querySelector(".fx-pdclose").onclick = function () { wrap.classList.add("fx-pdshut"); };
    }
    function cheer(again) {
      if (still() || look) return;
      setTimeout(function () { if (wrap.classList.contains("fx-pdshut")) return; var g = wrap.querySelector(".fx-pd1 .fx-pdcrown"); confetti(again ? 35 : 70); if (g) sparkle(g, 10); }, again ? 1300 : 2600);
    }
    paint(false);
    var open = document.createElement("button");
    open.type = "button"; open.className = "fx-pdopen"; open.textContent = look ? "Look at the board" : "Podium";
    open.onclick = function () { wrap.classList.remove("fx-pdshut"); if (!look) { paint(true); cheer(true); } };
    wrap.appendChild(open);
    root.appendChild(wrap);
    cheer(false);
    if (!isHost && !look && s.podium.mine && s.podium.mine.points === 1 && !still()) setTimeout(function () { stamp("Winner!", null, "mf-gold", 2000); }, 2800);
    return true;
  }

  // ---- the lobby ----------------------------------------------------------------------------
  // New names in the host's lobby drop in; a pupil who has picked a character gets a pop
  var seenPids = {}, seenLook = {};
  function lobby(root) {
    root.querySelectorAll("[data-pid]").forEach(function (b) {
      var pid = b.getAttribute("data-pid"), look = !b.querySelector(".g-q");
      if (!seenPids[pid]) { seenPids[pid] = 1; seenLook[pid] = look; if (!still()) { b.classList.add("fx-join"); setTimeout(function () { ring(b, null, 70); }, 250); } }
      else if (look && !seenLook[pid]) { seenLook[pid] = true; bump(b.querySelector(".av"), "fx-hop"); }
    });
  }
  // The pupil's pick screen: your new character jumps for joy, newly taken ones lock with a click
  var pickWas = null;
  function picks(root, mine, taken) {
    var key = { mine: mine, taken: (taken || []).slice() };
    if (pickWas) {
      if (mine != null && mine !== pickWas.mine) {
        var b = root.querySelector('[data-c="' + mine + '"]');
        bump(b, "fx-hop"); bump(root.querySelector(".g-pickme"), "fx-hop"); if (b) sparkle(b, 8);
      }
      key.taken.forEach(function (i) {
        if (pickWas.taken.indexOf(i) < 0 && i !== mine) bump(root.querySelector('[data-c="' + i + '"]'), "fx-locked", 900);
      });
    }
    pickWas = key;
  }

  // ---- questions, answers and streaks (works on its own in every game) ----------------------
  var role = "pupil", lastQ = "", lastFb = "", run = 0;
  function qSig(ans) {
    var box = ans.parentNode, q = box && box.querySelector(".g-big, .c-qtext");
    return (q ? q.textContent : "") + "|" + [].map.call(ans.children, function (c) { var t = c.children[1]; return t ? t.textContent : ""; }).join("|");
  }
  var TICK = '<svg class="mf-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
  var FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.4 1.2-3.8 2.4-5 .2 1.6.9 2.6 2 3-.6-3.2-.4-6 .6-9z" fill="#ff9f43"/><path d="M12 12c.6 1.8 2.6 2.6 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.3.7-2 1.4-2.6.1.7.5 1 1 1.2-.3-1.2-.2-2.2.2-3.2z" fill="#ffd166"/></svg>';
  function flame() {
    var you = document.querySelector(".game .g-you"); if (!you) return;
    var f = you.querySelector(".fx-flame");
    if (run < 3) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement("span"); f.className = "fx-flame"; you.appendChild(f); }
    var lv = run >= 10 ? 3 : run >= 5 ? 2 : 1;
    f.className = "fx-flame fx-f" + lv; f.innerHTML = FLAME + '<b class="tabnum">' + run + "</b>";
    f.setAttribute("title", run + " right in a row");
  }
  function answered(fb) {
    var ok = fb.classList.contains("g-ok"), sig = (fb.textContent || "") + "#" + lastQ;
    if (sig === lastFb) return;
    lastFb = sig;
    var box = fb.closest(".t-q, .c-q, #c-q, .game") || document, pick = box.querySelector(".ans .g-picked");
    if (ok) {
      if (!fb.querySelector(".mf-tick")) fb.insertAdjacentHTML("afterbegin", TICK);
      bump(fb, "fx-ok", 900);
      if (pick && pick.classList.contains("g-right")) { bump(pick, "fx-pop", 600); sparkle(pick, 8); }
      if (role === "pupil" && !fb.classList.contains("fx-nostreak")) {
        run++;
        if (run === 3 || run === 5 || run === 10 || (run > 10 && run % 5 === 0)) float(at(fb, -0.6), FLAME + " " + run + " in a row!", "mf-streak");
        flame();
      }
    } else {
      bump(fb, "fx-no", 700);
      if (pick) bump(pick, "fx-no", 700);
      if (role === "pupil" && !fb.classList.contains("fx-nostreak")) { run = 0; flame(); }
    }
  }
  function look(node) {
    if (node.nodeType !== 1) return;
    var found = node.matches(".ans, .g-fb") ? [node] : [];
    if (node.querySelectorAll) found = found.concat([].slice.call(node.querySelectorAll(".ans, .g-fb")));
    found.forEach(function (el) {
      if (!el.closest(".game")) return;
      if (el.classList.contains("ans")) {
        var sig = qSig(el);
        if (sig !== lastQ) { lastQ = sig; bump(el, "fx-deal", 1200); bump(el.parentNode.querySelector(".g-big, .c-qtext"), "fx-qin", 800); }
      } else answered(el);
    });
  }
  function watch() {
    if (!window.MutationObserver) return;
    new MutationObserver(function (list) { list.forEach(function (m) { m.addedNodes.forEach(look); }); })
      .observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) watch(); else document.addEventListener("DOMContentLoaded", watch);

  window.MBZFX = {
    still: still, at: at, spawn: spawn, play: play, bump: bump, float: float, track: track, untrack: untrack, burst: burst, sparkle: sparkle, fly: fly, ring: ring,
    stamp: stamp, banner: banner, squash: squash, confetti: confetti, countTo: countTo, countdown: countdown, frost: frost, cracks: cracks,
    finale: finale, lobby: lobby, picks: picks, flame: flame,
    role: function (r) { role = r; },
    reset: function () { run = 0; lastQ = ""; lastFb = ""; seenPids = {}; seenLook = {}; pickWas = null; flame(); }
  };
})();
