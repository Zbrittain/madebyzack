/* Home page (2026-12-12, version B): fills the pupil and teacher parts of build_home() in build.py.
   #hp data-who = guest | pupil | teacher (set by the little script in the page, before it is drawn).
   The code box takes game, live lesson and class codes: 6 digits = a game or live lesson (/play/?code=),
   letters and numbers = a class (/join/?code=). */
(function () {
  var hp = document.getElementById("hp"); if (!hp) return;
  var who = hp.getAttribute("data-who"), A = window.MBZA;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var load = function (k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  var $ = function (s) { return hp.querySelector(s); }, $$ = function (s) { return hp.querySelectorAll(s); };

  // The code box
  var f = $("[data-code-form]");
  if (f) f.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var c = f.code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""), msg = f.querySelector(".hp-msg");
    if (c.length !== 6) { msg.textContent = "Codes have 6 letters or numbers. Check the board and try again."; f.code.focus(); return; }
    location.href = /^\d{6}$/.test(c) ? "/play/?code=" + c : "/join/?code=" + c;
  });

  // The featured game's animated banner + its 3 "how it plays" steps (assets/gamecards.js)
  var C = window.MBZ_CARDS;
  $$("[data-scene]").forEach(function (el) {
    if (!C || !C.has(el.getAttribute("data-scene"))) return;
    el.innerHTML = '<span class="game"><span class="g-tile gc-play" style="display:block">' + C.scene(el.getAttribute("data-scene")) + "</span></span>";
  });
  $$("[data-steps]").forEach(function (el) {
    var l = C ? C.list(el.getAttribute("data-steps")) : [];
    el.innerHTML = l.map(function (t, i) { return "<span>" + (i + 1) + " " + esc(t) + "</span>"; }).join("");
  });

  var u = load("mbz-user");
  $$("[data-nick]").forEach(function (el) { el.textContent = (u && u.nick) || "there"; });
  if (who === "pupil") pupil(u || {});
  if (who === "teacher") teacher();

  function pupil(u) {
    var paint = function (u) {
      var c = $("[data-coins]"); if (c) c.textContent = (u.coins || 0).toLocaleString("en-GB");
      var b = $("[data-badges]"); if (b) b.textContent = (u.badges || []).length;
      var k = $("[data-coin]"); if (k && A && !k.firstChild) k.innerHTML = A.coin();
      var av = $("[data-av]"); if (av && A) av.innerHTML = A.svg(A.CROP.head, u.look || {});
    };
    paint(u);
    document.addEventListener("mbz:user", function (ev) { if (ev.detail && ev.detail.user) paint(ev.detail.user); });
    // Lesson is live: a teacher hosting a game or live lesson told this pupil's class (POST /classes/live)
    if (A) A.call("GET", "/classes").then(function (j) {
      var l = ((j && j.joined) || []).filter(function (c) { return c.live && c.live.g; })[0], box = $("[data-live]");
      if (!l || !box) return;
      A.call("POST", "/game/state", { code: l.live.g }).then(function (s) {   // only while the game is still running
        if (!s || s._status === 404 || s.phase === "done") return;
        box.href = "/play/?code=" + l.live.g;
        box.querySelector("[data-live-t]").textContent = (l.live.by || l.teacher || "Your teacher") + " is hosting " + (l.live.t || "a live game") + " now";
        box.querySelector("[data-live-l]").textContent = "For " + l.name + ". Tap to join.";
        box.hidden = false;
      }).catch(function () {});
    }).catch(function () {});
    // Your weakest topic: from the exam papers this pupil marked on /revise/ (revise.js keeps mbz-weak)
    var wk = load("mbz-weak"), tot = {};
    ((wk && wk.p) || []).forEach(function (p) { Object.keys(p.s || {}).forEach(function (c) { var v = p.s[c]; tot[c] = tot[c] || [0, 0]; tot[c][0] += v[0]; tot[c][1] += v[1]; }); });
    var worst = Object.keys(tot).filter(function (c) { return tot[c][1] >= 3; }).sort(function (a, b) { return tot[a][0] / tot[a][1] - tot[b][0] / tot[b][1]; })[0], wb = $("[data-weak]");
    if (worst && wb && tot[worst][0] / tot[worst][1] < 0.8) {
      var nm = (wk.n || {})[worst] || [];
      wb.querySelector("[data-weak-t]").textContent = worst + " " + (nm[0] || "");
      wb.querySelector("[data-weak-l]").textContent = "You got " + tot[worst][0] + " out of " + tot[worst][1] + " marks on this topic in your marked papers.";
      var go = wb.querySelector("[data-weak-go]"); if (nm[1]) go.href = nm[1]; else go.remove();
      wb.hidden = false;
    }
    // Carry on where you left off (site.js remembers the last topic page in mbz-last)
    var last = load("mbz-last"), box = $("[data-carry]");
    if (last && last.u && /^\/(gcse|ks3)\//.test(last.u) && box) {
      box.innerHTML = '<p class="hp-cap">Carry on where you left off</p><div class="hp-row">' + (box.querySelector(".ib") ? box.querySelector(".ib").outerHTML : "") +
        '<div class="hp-grow"><b class="hp-big"></b><span class="hp-small">Pick up from the page you read last.</span></div><a class="hp-btn">Carry on</a></div>';
      box.querySelector(".hp-big").textContent = last.t || last.u;
      box.querySelector("a.hp-btn").href = last.u;
    }
  }

  function teacher() {
    if (!A) return;
    // Today: the next class on your timetable (My day keeps a copy in mbz-tt)
    var show = function (tt) {
      var rows = (tt && tt.rows) || [], now = new Date(), d = (now.getDay() + 6) % 7, m = now.getHours() * 60 + now.getMinutes();
      var mins = function (t) { var x = /(\d+):(\d+)/.exec(t || ""); return x ? +x[1] * 60 + +x[2] : 0; };
      var today = rows.filter(function (r) { return r.d === d && /\//.test(r.g || "") && mins(r.e) > m; }).sort(function (a, b) { return mins(a.s) - mins(b.s); });
      var r = today[0], t = $("[data-tt-title]"), l = $("[data-tt-line]");
      if (!t) return;
      if (!rows.length) { t.textContent = "Your day"; l.textContent = "Add your timetable to see your next lesson here."; return; }
      if (!r) { t.textContent = "No more lessons today"; l.textContent = "Open My day to plan the next one."; return; }
      var on = mins(r.s) <= m;
      t.textContent = (on ? "Now: " : "Next: ") + (r.p ? r.p + " · " : "") + r.g + (r.r ? " · Room " + r.r : "");
      l.textContent = r.s + " to " + r.e + (on ? " · on now" : "");
      var go = $("[data-tt-go]"); if (go) go.textContent = "Start lesson";
    };
    var tt = load("mbz-tt"); if (tt) show(tt);
    A.call("GET", "/timetable").then(function (j) { if (j && j.timetable) show(j.timetable); }).catch(function () {});
    // Class codes for the board
    A.call("GET", "/classes").then(function (j) {
      var l = (j && j.classes) || [], box = $("[data-classes]");
      if (!box || !l.length) return;
      box.innerHTML = "<ul>" + l.slice(0, 4).map(function (c) { return "<li><span>" + esc(c.name) + "</span><b>" + esc(c.code) + "</b></li>"; }).join("") + "</ul>";
    }).catch(function () {});
  }
})();
