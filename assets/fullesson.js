/* Full lessons (/teach/lessons/<sub>/<n>/, built by full_lessons.py): level tabs (Bronze, Silver, Gold),
   Hint and Model answer buttons, Show answers on the Rapid Recall and exit ticket, and Try it frames that size
   themselves so they never scroll. assets/lesson.js does Present (full screen, one slide at a time). */
(function () {
  var root = document.getElementById("ls");
  if (!root) return;
  function press(b, on) { b.setAttribute("aria-pressed", on ? "true" : "false"); }
  function fit() { window.dispatchEvent(new Event("mbz-fit")); }
  // on the document, not #ls: Present moves the slide into the full screen view
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("button");
    if (!b || !b.closest(".ls-s")) return;
    var s = b.closest(".ls-s"), on = b.getAttribute("aria-pressed") !== "true";
    if (b.classList.contains("fl-tab")) {
      s.querySelectorAll(".fl-tab").forEach(function (t) { press(t, t === b); });
      s.querySelectorAll(".fl-qs").forEach(function (q) { q.hidden = q.getAttribute("data-lv") !== b.getAttribute("data-lv"); });
    } else if (b.classList.contains("fl-bh") || b.classList.contains("fl-ba")) {
      var q = b.closest(".fl-q"), box = q.querySelector(b.classList.contains("fl-bh") ? ".fl-hint" : ".fl-ans");
      press(b, on); box.hidden = !on;
    } else if (b.classList.contains("fl-ffans")) {
      press(b, on); s.classList.toggle("fl-shown", on);
      s.querySelectorAll(".fl-why").forEach(function (w) { w.hidden = !on; });
    } else if (b.classList.contains("fl-exone")) {   // exit ticket: one answer at a time (Zack 2026-12-12)
      var nx = Array.prototype.filter.call(s.querySelectorAll(".fl-ans"), function (w) { return w.hidden; })[0];
      if (nx) nx.hidden = false;
    } else if (b.classList.contains("fl-exans")) {
      press(b, on); s.querySelectorAll(".fl-ans").forEach(function (w) { w.hidden = !on; });
    } else return;
    fit();
  });
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || !ev.data || !ev.data.mbzEmbed) return;
    document.querySelectorAll(".fl .ls-frame").forEach(function (f) { if (f.contentWindow === ev.source) f.style.height = ev.data.h + "px"; });
    fit();
  });
})();

/* 2026-12-11 (Zack): lesson stages with timings (50 or 60 minute version), a countdown for each stage with +1 min and
   pause, a progress strip; Rapid Recall answers gone over one at a time and a Change topic picker; activities
   (fill the gaps, match up, order, table, spot the mistake, exam question with self marking); goal ticks. */
(function () {
  var root = document.getElementById("ls");
  if (!root) return;
  var slug = root.getAttribute("data-slug") || "";
  var ST = []; try { ST = JSON.parse(root.getAttribute("data-stages") || "[]"); } catch (e) {}
  var I = {
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5l11 7-11 7z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', tick: '<path d="M20 6L9 17l-5-5"/>'
  };
  function ico(d) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fit() { window.dispatchEvent(new Event("mbz-fit")); }
  function teacher() { return document.documentElement.classList.contains("is-teacher"); }

  // ---------------- stages, timer and progress ----------------
  if (ST.length) {
    var len = load("mbz-fl-len", 0) === 1 ? 1 : 0, cur = -1, left = 0, run = false, tick = null;
    document.documentElement.setAttribute("data-fl-len", len);   // the 60 minute lesson shows the Extra challenges (.fl-more60)
    var tl = document.getElementById("fl-tl");
    // "In this lesson": a side menu like the Study pages, showing where the lesson is (wide screens)
    var menu = document.createElement("nav");
    menu.className = "fl-menu"; menu.setAttribute("aria-label", "In this lesson");
    var wrap = document.createElement("div"); wrap.className = "fl-wrap";
    root.parentNode.insertBefore(wrap, root); wrap.appendChild(menu); wrap.appendChild(root);
    function jump(b) {
      var i = +b.getAttribute("data-i"), sec = root.querySelector('[data-st="' + i + '"]');
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      if (teacher()) { cur = -1; startStage(i); }
    }
    // the menu follows the page: the step nearest the top of the screen is "here"
    var here = 0;
    window.addEventListener("scroll", function () {
      var best = 0;
      root.querySelectorAll("[data-st]").forEach(function (sec) { if (sec.offsetParent && sec.getBoundingClientRect().top < 160) best = +sec.getAttribute("data-st"); });
      if (best !== here) { here = best; drawTl(); }
    }, { passive: true });
    menu.addEventListener("click", function (ev) {
      if (ev.target.closest(".fl-ovgo")) { var ov = document.getElementById("fl-ov"); if (ov) ov.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      var b = ev.target.closest("button[data-i]"); if (b) jump(b);
    });
    var ovb = document.getElementById("fl-ov");
    if (ovb) ovb.addEventListener("click", function (ev) {
      var b = ev.target.closest(".fl-ovtl button[data-i]"); if (b) jump(b);
    });
    var tm = document.createElement("div");
    tm.className = "fl-timer"; tm.hidden = true;
    tm.innerHTML = '<span class="fl-now" title="Time now"></span><span class="fl-tn2"></span><span class="fl-acts"></span><svg class="fl-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" pathLength="100"/><circle class="fl-ringv" cx="18" cy="18" r="15" pathLength="100"/></svg><span class="fl-tt" aria-live="off"></span>' +
      '<div class="fl-tbar"><i></i></div>';
    // I do / We do / You do (Zack 2026-12-11): Teach = I do, Try it = We do, activities and tasks = You do
    var ROLE = { explain: "I do", "try": "We do", act: "You do", task: "You do" };
    // today's date on the title slide (Zack 2026-12-11), e.g. Friday 11 December 2026
    document.querySelectorAll(".fl-date").forEach(function (d) { d.textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); });
    // Kinds (Zack 2026-12-12, pin 17): every stage is a Starter, Learn, Activity, Task or Check-in, each with its own
    // colour (--kind-* in site.css) on the Present top bar and the progress strip
    var KN = { starter: "starter", intro: "learn", explain: "learn", "try": "learn", act: "activity", task: "task", plenary: "check" };
    var KW = { starter: "Starter", learn: "Learn", activity: "Activity", task: "Task", check: "Check-in" };
    function kindOf(i) { return KN[(ST[i].id || "").replace(/\d+$/, "")] || "learn"; }
    var ACTS = []; ST.forEach(function (x, i) { if (/^act\d/.test(x.id)) ACTS.push(i); });
    function actsText() {
      var role = ROLE[(ST[cur].id || "").replace(/\d+$/, "")], k = ACTS.indexOf(cur), t;
      if (k >= 0) t = "Activity " + (k + 1) + " of " + ACTS.length;
      else { var nx = ACTS.filter(function (i) { return i > cur; }); t = nx.length ? nx.length + " of " + ACTS.length + " activities to go" : "All " + ACTS.length + " activities done"; }
      return (role ? "<b>" + role + "</b>" : "") + "<span>" + t + "</span>";
    }
    document.body.appendChild(tm);
    // the timer controls: inside the floating timer on the page; in Present they sit in the bottom bar between
    // Back and Next, with the Quiet meter (Zack 2026-12-12: the top bar was too busy)
    var ctl = document.createElement("div");
    ctl.className = "fl-ctl";
    ctl.innerHTML = '<button type="button" class="stepbtn fl-tp has-tip" data-tip="Pause (P)" aria-label="Pause">' + ico(I.pause) + '</button>' +
      '<button type="button" class="stepbtn fl-tm1 has-tip" data-tip="Take off 1 minute (-)" aria-label="Take off 1 minute">-1</button>' +
      '<button type="button" class="stepbtn fl-t1 has-tip" data-tip="Add 1 minute (+)" aria-label="Add 1 minute">+1</button>';
    tm.appendChild(ctl);
    var lt = document.createElement("span");
    lt.className = "fl-lt has-tip tip-up"; lt.setAttribute("data-tip", "Lesson time left"); lt.tabIndex = 0;
    // Whole-lesson progress bar (Zack 2026-12-11): sits along the bottom of the Present top bar, one piece per stage,
    // sized by its minutes and coloured teach / do / check, filling up as the lesson goes on
    var lp = document.createElement("div");
    lp.className = "fl-lprog"; lp.setAttribute("aria-hidden", "true");
    function drawLp() {
      if (!lp.firstChild || lp._len !== len) { lp._len = len; lp.innerHTML = ST.map(function (x, i) { return '<span class="fl-kd-' + kindOf(i) + '" style="flex:' + x.m[len] + '"><i></i></span>'; }).join(""); }
      lp.querySelectorAll("span").forEach(function (sp, i) {
        var f = i < cur ? 1 : i > cur ? 0 : 1 - Math.max(0, left) / Math.max(1, tm._full || 1);
        sp.firstChild.style.width = (100 * f) + "%";
      });
    }
    function mins(i) { return ST[i].m[len]; }
    function total() { return ST.reduce(function (a, x) { return a + x.m[len]; }, 0); }
    // The plan: one block per section of the lesson (Starter, each part, Plenary). Inside each block one bar, cut into
    // its steps and sized by their minutes: purple = teach, green = pupils do, gold = check (Zack 2026-12-11).
    var KI = { teach: '<path d="M4 5h16v11H4zM9 20h6M12 16v4"/>', "do": '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>', check: '<path d="M20 6L9 17l-5-5"/>' };
    function groups() {
      var G = [];
      ST.forEach(function (x, i) { var g = G[G.length - 1]; if (!g || g.n !== x.g) { g = { n: x.g || x.n, at: [] }; G.push(g); } g.at.push(i); });
      return G;
    }
    function drawTl() {
      var tot = total(), G = groups();
      if (tl) tl.innerHTML = '<div class="fl-tlh"><b>' + ico(I.clock) + "Lesson plan</b>" +
        '<span class="fl-len" role="group" aria-label="Lesson length"><button type="button" data-l="0" aria-pressed="' + (len === 0) + '">50 min</button><button type="button" data-l="1" aria-pressed="' + (len === 1) + '">60 min</button></span></div>' +
        '<ol class="fl-tlg">' + G.map(function (g) {
          var m = g.at.reduce(function (a, i) { return a + ST[i].m[len]; }, 0);
          return '<li style="flex:' + m + '"><p><b>' + esc(g.n.replace(/:.*/, "")) + "</b><span>" + m + ' min</span></p><div class="fl-tls">' + g.at.map(function (i) {
            var x = ST[i];
            // each step shows its own icon (activity type etc.); hover or focus shows what is in it (Zack's report 2026-12-11)
            return '<button type="button" class="fl-k-' + x.k + (i === cur ? " on" : "") + (i < cur ? " done" : "") + '" style="flex:' + x.m[len] + '" data-i="' + i + '" aria-label="' + esc(x.n + ", " + x.m[len] + " min. " + (x.d || "")) + '">' + (x.ic || ico(KI[x.k])) + "<span>" + esc(x.s || x.n) + '</span><em class="fl-tip"><span class="fl-tiph"><b>' + esc(x.L || x.n) + '</b><i class="fl-tipm">' + ico(I.clock) + x.m[len] + " min</i></span>" + esc(x.d || "") + "</em></button>";
          }).join("") + "</div></li>";
        }).join("") + "</ol>" +
        '<p class="fl-key"><span class="fl-k-teach">' + ico(KI.teach) + 'Teach</span><span class="fl-k-do">' + ico(KI["do"]) + 'Pupils do</span><span class="fl-k-check">' + ico(KI.check) + 'Check answers</span><span class="muted">' + tot + " minutes. Tap a step to jump to it.</span></p>";
      // the Lesson overview's timeline (stage 3b): one row per section with its minutes, for the chosen length
      var ovt = document.querySelector(".fl-ovtl");
      if (ovt) {
        var at0 = 0;
        // every step with its minutes, under a heading for each part
        ovt.innerHTML = G.map(function (g) {
          return (/^Part/.test(g.n) ? '<li class="fl-ovph">' + esc(g.n) + "</li>" : "") + g.at.map(function (i) {
            var from = at0; at0 += ST[i].m[len];
            return '<li><span class="fl-ovt">' + from + "-" + at0 + '</span><button type="button" class="fl-ms2 fl-kd-' + kindOf(i) + '" data-i="' + i + '">' + (ST[i].ic || "") + "<span>" + esc(ST[i].L || ST[i].n) + "</span></button></li>";
          }).join("");
        }).join("");
        document.querySelector(".fl-ovmin").textContent = "(" + tot + " minutes)";
      }
      if (menu) menu.innerHTML = '<p class="fl-mh">In this lesson</p><div class="fl-mg"><button type="button" class="fl-mgh fl-ovgo"><b>Overview</b></button></div>' + G.map(function (g) {
        var m = g.at.reduce(function (a, i) { return a + ST[i].m[len]; }, 0), on = g.at.indexOf(here) >= 0, done = here > g.at[g.at.length - 1];
        return '<div class="fl-mg' + (on ? " on" : "") + (done ? " done" : "") + '"><button type="button" class="fl-mgh" data-i="' + g.at[0] + '"><b>' + (done ? ico(I.tick) : "") + esc(g.n) + "</b><span>" + m + "</span></button>" +
          (g.at.length > 1 && on ? g.at.map(function (i) { var x = ST[i]; return '<button type="button" class="fl-ms2 fl-kd-' + kindOf(i) + (i === here ? " on" : "") + '" data-i="' + i + '">' + (x.ic || ico(KI[x.k])) + "<span>" + esc(x.L || x.s || x.n) + "</span><i>" + x.m[len] + "</i></button>"; }).join("") : "") + "</div>";
      }).join("") + '<p class="muted small">' + tot + " min. Tap to jump.</p>";
      fitTl();
    }
    var whole = false;   // the timer shows this step's time left, or (tapped) the whole lesson's (Zack 2026-12-12)
    function fitTl() { if (tl) tl.querySelectorAll(".fl-tls button").forEach(function (b) { b.classList.remove("ic"); var sp = b.querySelector("span"); if (sp && sp.scrollWidth > sp.clientWidth + 1) b.classList.add("ic"); }); }
    window.addEventListener("resize", fitTl);
    function fmt(t) { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
    function drawT() {
      if (cur < 0) { tm.hidden = true; return; }
      tm.hidden = false;
      var d = new Date(); tm.querySelector(".fl-now").textContent = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
      drawLp();
      (tm.querySelector(".fl-acts") || document.querySelector(".fl-acts")).innerHTML = actsText();
      tm.querySelector(".fl-tn2").textContent = (cur + 1) + "/" + ST.length + " " + ST[cur].n;
      var tt = tm.querySelector(".fl-tt");
      // Task time at the top, lesson time left quietly at the bottom (Zack 2026-12-12, pins 3 and 10)
      tt.innerHTML = "<small>Task time</small>" + (left > 0 ? fmt(left) : "Time!");
      tm.querySelector(".fl-ringv").style.strokeDasharray = (100 * Math.max(0, left) / (tm._full || 1)) + " 100";
      var rest = Math.max(0, left); for (var j = cur + 1; j < ST.length; j++) rest += mins(j) * 60;
      lt.innerHTML = ico(I.clock) + Math.ceil(rest / 60) + " min";
      tm.classList.toggle("fl-up", left <= 0);
      tm.classList.toggle("fl-low", left > 0 && left <= 30);
      var p = ctl.querySelector(".fl-tp");
      p.innerHTML = ico(run ? I.pause : I.play); p.setAttribute("aria-label", run ? "Pause" : "Start");
      tm.querySelector(".fl-tbar i").style.width = (100 * Math.max(0, left) / (tm._full || 1)) + "%";
    }
    function startStage(i) {
      if (i === cur) return;
      cur = i; left = mins(i) * 60; tm._full = left; run = true;
      clearInterval(tick); tick = setInterval(function () { if (run && left > 0) left--; drawT(); }, 1000);
      drawT(); drawTl();
    }
    function onTm(ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.classList.contains("fl-tp")) run = !run;
      else if (b.classList.contains("fl-tm1")) { left = Math.max(0, left - 60); }
      else if (b.classList.contains("fl-t1")) { left = Math.max(0, left) + 60; tm._full = Math.max(tm._full, left); run = true; }
      drawT();
    }
    tm.addEventListener("click", onTm);
    ctl.addEventListener("click", function (ev) { ev.stopPropagation(); onTm(ev); });
    if (tl) tl.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-l")) { len = +b.getAttribute("data-l"); save("mbz-fl-len", len); document.documentElement.setAttribute("data-fl-len", len); fit(); if (cur >= 0) { left = mins(cur) * 60; tm._full = left; } drawTl(); drawT(); return; }
      jump(b);
    });
    drawTl();
    // Teachers see the timer straight away, ready on the first stage and paused (Zack 2026-12-11: he couldn't find it)
    setTimeout(function () { if (teacher() && cur < 0) { startStage(0); run = false; drawT(); } }, 400);
    // Present: the kind chip and name on the top bar for each slide (lesson.js sends mbz-slide)
    document.addEventListener("mbz-slide", function (ev) {
      var pr = ev.target, s = ev.detail.s, kc = pr.querySelector(".pr-kind"), g = pr.querySelector(".pr-grp");
      var st = s.getAttribute("data-st"), part = s.getAttribute("data-part") || "";
      if (st == null) { kc.hidden = true; g.textContent = s.classList.contains("ls-title") ? (root.getAttribute("data-title") || part) : part; return; }
      var i = +st, k = kindOf(i);
      kc.hidden = false; kc.className = "pr-kind kind-" + k;
      kc.textContent = /^(act|task)\d/.test(ST[i].id) ? ST[i].s : KW[k];
      g.textContent = (/^act\d/.test(ST[i].id) ? ST[i].n : part).replace(/^(Starter|Activity \d+|Task \d+|Part \d+|Plenary):\s*/, "");
    }, true);
    // keys while presenting: P pause, + and - minutes, Q quiet meter
    document.addEventListener("keydown", function (ev) {
      if (!document.querySelector(".ls-pres:not([hidden])") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.target.closest && ev.target.closest("input,textarea,select")) return;
      var k = ev.key.toLowerCase(), b = null;
      if (k === "p") b = ".fl-tp"; else if (k === "+" || k === "=") b = ".fl-t1"; else if (k === "-" || k === "_") b = ".fl-tm1"; else if (k === "q") b = ".fl-noise";
      // the slide's own buttons (pin 30): N next answer, A show all, C check, H hint, B / S / G level
      else if (k === "n") b = ".ls-stage .fl-one:not([hidden]), .ls-stage .fl-ffnext";
      else if (k === "a") b = ".ls-stage .fl-show:not([hidden]), .ls-stage .fl-ffans";
      else if (k === "c") b = ".ls-stage .fl-chk";
      else if (k === "h") b = ".ls-stage .fl-qs:not([hidden]) .fl-bh[aria-pressed=false]";
      else if (k === "b" || k === "s" || k === "g") b = '.ls-stage .fl-tab[data-lv="' + { b: 1, s: 2, g: 3 }[k] + '"]';
      var el = b && Array.prototype.filter.call(document.querySelectorAll(".ls-pres " + b.split(", ").join(", .ls-pres ")), function (x) { return x.offsetParent !== null || x.closest(".pr-top,.pr-bar"); })[0];
      if (el) { ev.preventDefault(); el.click(); }
    });
    // Present mode: the timer follows the slide on screen (a new stage starts its countdown)
    var seen = null;
    setInterval(function () {
      var pres = document.querySelector(".ls-pres:not([hidden]) .ls-stage > .ls-s");
      tm.classList.toggle("fl-inpres", !!pres);
      // full screen only shows the Present box, so the timer has to live inside it
      if (pres) document.querySelector(".ls-pres").classList.add("fl-pres");
      var pr = document.querySelector(".ls-pres"), bar = pres && pr.querySelector(".pr-bar");
      if (pres) {   // timer and its buttons in the middle of the top bar; lesson time and the quiet meter at the bottom
        var mid = pr.querySelector(".pr-mid"), midb = pr.querySelector(".pr-midb");
        if (tm.parentNode !== mid) mid.appendChild(tm);
        if (ctl.parentNode !== tm) tm.appendChild(ctl);
        if (lt.parentNode !== midb) midb.appendChild(lt);
        var nb = ctl.querySelector(".fl-noise") || midb.querySelector(".fl-noise");
        if (nb && nb.parentNode !== midb) midb.appendChild(nb);
      } else {
        if (tm.parentNode !== document.body) document.body.appendChild(tm);
        var nb2 = document.querySelector(".ls-pres .fl-noise"); if (nb2) ctl.appendChild(nb2);
      }
      if (pres && lp.parentNode !== pr.querySelector(".pr-top")) pr.querySelector(".pr-top").appendChild(lp);
      if (pres && pres !== seen) { seen = pres; var k = pres.getAttribute("data-st"); if (k != null && teacher()) startStage(+k); }
      if (!pres) seen = null;
    }, 300);
  }

  // ---------------- Rapid Recall: go through the answers, change topic ----------------
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".fl-ffnext,.fl-ffchg,.fl-ffpick button");
    if (!b) return;
    var s = b.closest(".fl-ff");
    if (b.classList.contains("fl-ffnext")) {
      var qs = s.querySelectorAll(".fl-ffq"), at = +(s.getAttribute("data-at") || -1) + 1;
      if (at >= qs.length) { at = -1; s.classList.remove("fl-going"); }
      else s.classList.add("fl-going");
      qs.forEach(function (q, i) { q.classList.toggle("fl-now", i === at); q.classList.toggle("fl-done", i < at); q.querySelector(".fl-why").hidden = !(i <= at && at >= 0); });
      s.setAttribute("data-at", at);
      b.lastChild.textContent = at < 0 ? "Go through the answers" : (at === qs.length - 1 ? "Finish" : "Next answer (" + (at + 2) + " of " + qs.length + ")");
      fit();
    } else if (b.classList.contains("fl-ffchg")) {
      var pk = s.querySelector(".fl-ffpick");
      pk.hidden = !pk.hidden;
      if (!pk.hidden && !pk.innerHTML) {
        pk.innerHTML = '<p class="muted">Loading topics...</p>';
        fetch("/assets/fastfour-topics.json").then(function (r) { return r.json(); }).then(function (t) {
          pk.innerHTML = '<p><b>Pick last lesson\'s topic:</b></p><div class="fl-ffts">' + t.map(function (x) { return '<button type="button" data-c="' + esc(x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + "</div>";
          fit();
        });
      }
      fit();
    } else if (b.hasAttribute("data-c")) {
      ffTopic(s, b.getAttribute("data-c"), b.textContent, true);
    }
  });
  var bankP = null;
  function ffTopic(s, code, name, remember) {
    bankP = bankP || fetch("/assets/games/bank.json").then(function (r) { return r.json(); });
    bankP.then(function (bank) {
      var all = (bank[code] || []).slice().sort(function () { return Math.random() - 0.5; }).slice(0, 4);
      if (all.length < 4) return;
      var ol = s.querySelector(".fl-ffl");
      ol.innerHTML = all.map(function (q, i) {
        var opts = [q[1], q[2], q[3], q[4]].sort(function () { return Math.random() - 0.5; });
        return '<li class="fl-ffq"><p><b>' + (i + 1) + ".</b> " + esc(q[0]) + '</p><ol class="fl-opts" type="A">' +
          opts.map(function (o) { return "<li" + (o === q[1] ? " data-ok" : "") + ">" + esc(o) + "</li>"; }).join("") + "</ol>" +
          '<p class="fl-why" hidden>' + esc(q[5] || "") + "</p></li>";
      }).join("");
      var m = s.querySelector(".muted"); if (m) m.textContent = "Four quick questions on " + name + ".";
      s.querySelector(".fl-ffpick").hidden = true;
      s.removeAttribute("data-at"); s.classList.remove("fl-going", "fl-shown");
      var nb = s.querySelector(".fl-ffnext"); nb.lastChild.textContent = "Go through the answers";
      if (remember) save("mbz-fl-ff-" + slug, [code, name]);
      fit();
    });
  }
  var ffs = load("mbz-fl-ff-" + slug, null), ffSec = root.querySelector(".fl-ff");
  if (ffs && ffSec) ffTopic(ffSec, ffs[0], ffs[1], false);

  // ---------------- activities ----------------
  function res(sec, txt, ok) { var r = sec.querySelector(".fl-res"); if (r) { r.textContent = txt; r.className = "fl-res" + (ok ? " ok" : ""); } fit(); }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("button");
    if (!b) return;
    var sec = b.closest(".fl-act, .fl-rev");
    if (!sec) return;
    var t = (sec.className.match(/fl-a-(\w+)/) || [])[1];
    if (b.classList.contains("fl-goal") || b.classList.contains("fl-sc")) {
      if (b.classList.contains("fl-sc")) sec.querySelectorAll(".fl-sc").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" && b.classList.contains("fl-goal") ? "false" : "true");
      return;
    }
    if (b.classList.contains("fl-again")) {
      sec.querySelectorAll(".fl-gap").forEach(function (g) { g.textContent = ""; g.className = "fl-gap"; });
      sec.querySelectorAll(".fl-word").forEach(function (w) { w.disabled = false; });
      sec.querySelectorAll(".fl-ml,.fl-mr").forEach(function (x) { x.className = x.className.replace(/ ?(sel|ok|bad|m\d)/g, ""); x.removeAttribute("data-m"); x.querySelector("i").textContent = ""; });
      sec.querySelectorAll(".fl-order li").forEach(function (x) { x.className = ""; });
      sec.querySelectorAll(".fl-sl").forEach(function (x) { x.setAttribute("aria-pressed", "false"); x.className = "fl-sl"; });
      sec.querySelectorAll(".fl-fix").forEach(function (x) { x.hidden = true; });
      res(sec, ""); return;
    }
    if (b.classList.contains("fl-show")) {
      var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
      if (t === "table") sec.querySelectorAll(".fl-tans").forEach(function (x) { x.hidden = !on; });
      else if (t === "exam") { var bx = (b.closest(".fl-var") || sec).querySelector(".fl-ms"); bx.hidden = !on; bx.querySelectorAll("li").forEach(function (x) { x.hidden = false; }); }
      else if (on) { reveal(sec, t); }
      fit(); return;
    }
    if (b.classList.contains("fl-one") && !b.classList.contains("fl-exone")) { revealOne(b.closest(".fl-var") || sec, t); fit(); return; }
    if (b.classList.contains("fl-chk")) { check(sec, t); return; }
    if (t === "gaps") {
      if (b.classList.contains("fl-word")) {
        var g = Array.prototype.filter.call(sec.querySelectorAll(".fl-gap"), function (x) { return !x.textContent; })[0];
        if (g) { g.textContent = b.textContent; b.disabled = true; }
      } else if (b.classList.contains("fl-gap") && b.textContent) {
        var w = Array.prototype.filter.call(sec.querySelectorAll(".fl-word"), function (x) { return x.disabled && x.textContent === b.textContent; })[0];
        if (w) w.disabled = false; b.textContent = ""; b.className = "fl-gap";
      }
    } else if (t === "match") {
      if (!b.classList.contains("fl-ml") && !b.classList.contains("fl-mr")) return;
      var side = b.classList.contains("fl-ml") ? "fl-ml" : "fl-mr", other = side === "fl-ml" ? "fl-mr" : "fl-ml";
      if (b.hasAttribute("data-m")) {   // tap a matched one to undo it
        var m = b.getAttribute("data-m");
        sec.querySelectorAll('[data-m="' + m + '"]').forEach(function (x) { x.removeAttribute("data-m"); x.className = x.className.replace(/ ?(ok|bad|m\d)/g, ""); x.querySelector("i").textContent = ""; });
        return;
      }
      sec.querySelectorAll("." + side + ".sel").forEach(function (x) { if (x !== b) x.classList.remove("sel"); });
      b.classList.toggle("sel");
      var a = sec.querySelector("." + other + ".sel");
      if (a && b.classList.contains("sel")) {
        var n = 0; while (sec.querySelector('[data-m="' + n + '"]')) n++;
        [a, b].forEach(function (x) { x.classList.remove("sel"); x.setAttribute("data-m", n); x.classList.add("m" + (n % 6)); x.querySelector("i").textContent = n + 1; });
      }
    } else if (t === "order") {
      var li = b.closest("li"); if (!li) return;
      if (b.classList.contains("fl-up") && li.previousElementSibling) li.parentNode.insertBefore(li, li.previousElementSibling);
      if (b.classList.contains("fl-dn") && li.nextElementSibling) li.parentNode.insertBefore(li.nextElementSibling, li);
      sec.querySelectorAll(".fl-order li").forEach(function (x) { x.className = ""; });
    } else if (t === "spot" && b.classList.contains("fl-sl")) {
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    }
    fit();
  });
  function check(sec, t) {
    var right = 0, n = 0;
    if (t === "gaps") sec.querySelectorAll(".fl-gap").forEach(function (g) { n++; var ok = g.textContent === g.getAttribute("data-a"); if (ok) right++; g.className = "fl-gap " + (g.textContent ? (ok ? "ok" : "bad") : ""); });
    if (t === "match") sec.querySelectorAll(".fl-ml:not([hidden])").forEach(function (l) {
      n++; var m = l.getAttribute("data-m"); var r = m != null && sec.querySelector('.fl-mr[data-m="' + m + '"]');
      var ok = r && r.getAttribute("data-k") === l.getAttribute("data-k"); if (ok) right++;
      if (m != null) [l, r].forEach(function (x) { x.classList.remove("ok", "bad"); x.classList.add(ok ? "ok" : "bad"); });
    });
    if (t === "order") sec.querySelectorAll(".fl-order li:not([hidden])").forEach(function (li, i) { n++; var ok = +li.getAttribute("data-i") === i; if (ok) right++; li.className = ok ? "ok" : "bad"; });
    if (t === "spot") sec.querySelectorAll(".fl-sl").forEach(function (x) {
      n++; var on = x.getAttribute("aria-pressed") === "true", err = x.hasAttribute("data-err"), ok = on === err; if (ok) right++;
      x.className = "fl-sl " + (ok ? (err ? "ok" : "") : "bad");
      if (err && on) x.parentNode.querySelector(".fl-fix").hidden = false;
    });
    res(sec, right === n ? "All right. Well done!" : right + " out of " + n + " right. Have another go.", right === n);
  }
  // Next answer (Zack 2026-12-12): show one answer at a time, in order, so the class can be asked each one first
  function revealOne(sec, t) {
    function first(sel, test) { return Array.prototype.filter.call(sec.querySelectorAll(sel), function (x) { return !x.hidden && test(x); })[0]; }
    function unpair(x) { var m = x.getAttribute("data-m"); if (m == null) return; sec.querySelectorAll('[data-m="' + m + '"]').forEach(function (y) { y.removeAttribute("data-m"); y.className = y.className.replace(/ ?(sel|ok|bad|m\d)/g, ""); y.querySelector("i").textContent = ""; }); }
    if (t === "exam") {
      var ms = sec.querySelector(".fl-ms"), pts = ms.querySelectorAll("li");
      if (ms.hidden) { ms.hidden = false; pts.forEach(function (x) { x.hidden = true; }); }
      var np = Array.prototype.filter.call(pts, function (x) { return x.hidden; })[0]; if (np) np.hidden = false;
    }
    if (t === "table") { var a = Array.prototype.filter.call(sec.querySelectorAll(".fl-tans"), function (x) { return x.hidden; })[0]; if (a) a.hidden = false; }
    if (t === "gaps") {
      var g = first(".fl-gap", function (x) { return !x.classList.contains("ok"); });
      if (g) {
        if (g.textContent) { var old = first(".fl-word", function (w) { return w.disabled && w.textContent === g.textContent; }); if (old) old.disabled = false; }
        g.textContent = g.getAttribute("data-a"); g.className = "fl-gap ok";
        var w = first(".fl-word", function (x) { return !x.disabled && x.textContent === g.textContent; }); if (w) w.disabled = true;
      }
    }
    if (t === "match") {
      var l = first(".fl-ml", function (x) { return !x.classList.contains("ok"); });
      if (l) {
        var k = l.getAttribute("data-k"), r = sec.querySelector('.fl-mr[data-k="' + k + '"]');
        unpair(l); unpair(r); sec.querySelectorAll('[data-m="' + k + '"]:not(.ok)').forEach(unpair);
        [l, r].forEach(function (x) { x.setAttribute("data-m", k); x.className = x.className.replace(/ ?(sel|ok|bad|m\d)/g, "") + " ok m" + (k % 6); x.querySelector("i").textContent = +k + 1; });
      }
    }
    if (t === "order") {
      var ol = sec.querySelector(".fl-order"), items = Array.prototype.filter.call(ol.children, function (x) { return !x.hidden; });
      for (var i = 0; i < items.length; i++) {
        if (+items[i].getAttribute("data-i") === i && items[i].classList.contains("ok")) continue;
        var li = ol.querySelector('li[data-i="' + i + '"]'); if (!li) break;
        if (li !== items[i]) ol.insertBefore(li, items[i]);
        li.className = "ok"; break;
      }
    }
    if (t === "spot") {
      var x = first(".fl-sl", function (y) { return y.hasAttribute("data-err") && !y.classList.contains("ok"); });
      if (x) { x.setAttribute("aria-pressed", "true"); x.className = "fl-sl ok"; x.parentNode.querySelector(".fl-fix").hidden = false; }
    }
  }
  function reveal(sec, t) {
    if (t === "gaps") { sec.querySelectorAll(".fl-gap").forEach(function (g) { g.textContent = g.getAttribute("data-a"); g.className = "fl-gap ok"; }); sec.querySelectorAll(".fl-word").forEach(function (w) { w.disabled = true; }); }
    if (t === "match") {
      sec.querySelectorAll(".fl-ml,.fl-mr").forEach(function (x) { var k = x.getAttribute("data-k"); x.setAttribute("data-m", k); x.className = x.className.replace(/ ?(sel|ok|bad|m\d)/g, "") + " ok m" + (k % 6); x.querySelector("i").textContent = +k + 1; });
    }
    if (t === "order") { var ol = sec.querySelector(".fl-order"); Array.prototype.slice.call(ol.children).sort(function (a, b) { return a.getAttribute("data-i") - b.getAttribute("data-i"); }).forEach(function (li) { li.className = "ok"; ol.appendChild(li); }); }
    if (t === "spot") sec.querySelectorAll(".fl-sl").forEach(function (x) { var err = x.hasAttribute("data-err"); x.setAttribute("aria-pressed", err); x.className = "fl-sl " + (err ? "ok" : ""); if (err) x.parentNode.querySelector(".fl-fix").hidden = false; });
    res(sec, "");
  }
})();

/* 2026-12-11 (Zack): Bronze / Silver / Gold level for the class, slide numbers in the corner, and drag and drop for
   fill the gaps, match up and put in order (tapping still works for pupils who can't drag). */
(function () {
  var root = document.getElementById("ls");
  if (!root) return;
  var slug = root.getAttribute("data-slug") || "";
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fit() { window.dispatchEvent(new Event("mbz-fit")); }

  // ---------------- slide numbers ----------------
  root.querySelectorAll(".ls-s").forEach(function (s, i) { s.setAttribute("data-no", i + 1); });

  // ---------------- level for the class ----------------
  // Bronze: hints showing, Bronze task first, at most 4 items in order and match. Silver: as written. Gold: Gold task first.
  function tier(t) {
    root.setAttribute("data-tier", t); document.documentElement.setAttribute("data-fl-tier", t);
    document.querySelectorAll(".fl-tier-b").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-tier") === String(t)); });
    root.querySelectorAll(".fl-task").forEach(function (s) { var b = s.querySelector('.fl-tab[data-lv="' + t + '"]'); if (b) b.click(); });
    root.querySelectorAll(".fl-hint").forEach(function (h) { h.hidden = t !== 1; });
    root.querySelectorAll(".fl-bh").forEach(function (b) { b.setAttribute("aria-pressed", t === 1); });
    root.querySelectorAll(".fl-a-order .fl-order li").forEach(function (li) { li.hidden = t === 1 && +li.getAttribute("data-i") >= 4; });
    root.querySelectorAll(".fl-a-match .fl-ml,.fl-a-match .fl-mr").forEach(function (x) { x.hidden = t === 1 && +x.getAttribute("data-k") >= 4; });
    fit();
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".fl-tier-b");
    if (!b) return;
    var t = +b.getAttribute("data-tier"); save("mbz-fl-tier-" + slug, t); tier(t);
  });
  tier(load("mbz-fl-tier-" + slug, 2));

  // ---------------- drag and drop ----------------
  var drag = null, eat = false;
  document.addEventListener("pointerdown", function (ev) {
    var el = ev.target.closest && ev.target.closest(".fl-word:not(:disabled), .fl-ml, .fl-mr, .fl-order li");
    if (!el || ev.button > 0 || ev.target.closest(".fl-up,.fl-dn")) return;
    drag = { el: el, x: ev.clientX, y: ev.clientY, on: false, ghost: null };
  });
  document.addEventListener("pointermove", function (ev) {
    if (!drag) return;
    if (!drag.on) {
      if (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) < 8) return;
      drag.on = true;
      var r = drag.el.getBoundingClientRect(), g = drag.el.cloneNode(true);
      // in Present the slide is zoomed: the ghost gets the same zoom (and the same list around it) so it looks the same
      var zs = drag.el.closest(".ls-s"), z = (zs && parseFloat(zs.style.zoom)) || 1, host = drag.el.closest(".ls-pres") || document.body;
      if (drag.el.tagName === "LI") { var wr = document.createElement(drag.el.parentNode.tagName); wr.className = drag.el.parentNode.className + " fl-ghostwrap"; wr.appendChild(g); g = wr; }
      g.className += " fl-ghost"; g.style.zoom = z; g.style.width = (r.width / z) + "px"; g.style.height = (r.height / z) + "px";
      drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; drag.z = z;
      host.appendChild(g); drag.ghost = g;
      drag.el.classList.add("fl-dragging");
    }
    ev.preventDefault();
    drag.ghost.style.left = ((ev.clientX - drag.dx) / drag.z) + "px"; drag.ghost.style.top = ((ev.clientY - drag.dy) / drag.z) + "px";
    document.querySelectorAll(".fl-over").forEach(function (x) { x.classList.remove("fl-over"); });
    var t = target(ev); if (t) t.classList.add("fl-over");
  });
  function target(ev, d) {
    d = d || drag;
    d.ghost.style.display = "none";
    var at = document.elementFromPoint(ev.clientX, ev.clientY);
    d.ghost.style.display = "";
    if (!at) return null;
    var sec = d.el.closest(".fl-act"), el = d.el, t = null;
    if (el.classList.contains("fl-word")) t = at.closest(".fl-gap");
    else if (el.classList.contains("fl-ml")) t = at.closest(".fl-mr");
    else if (el.classList.contains("fl-mr")) t = at.closest(".fl-ml");
    else t = at.closest(".fl-order li");
    return t && t !== el && sec.contains(t) ? t : null;
  }
  document.addEventListener("pointerup", function (ev) {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.on) return;
    eat = true; setTimeout(function () { eat = false; }, 50);
    var t = target(ev, d);
    d.ghost.remove(); d.el.classList.remove("fl-dragging");
    document.querySelectorAll(".fl-over").forEach(function (x) { x.classList.remove("fl-over"); });
    if (!t) return;
    var sec = d.el.closest(".fl-act");
    if (d.el.classList.contains("fl-word")) {
      if (t.textContent) { var old = Array.prototype.filter.call(sec.querySelectorAll(".fl-word"), function (x) { return x.disabled && x.textContent === t.textContent; })[0]; if (old) old.disabled = false; }
      t.textContent = d.el.textContent; t.className = "fl-gap"; d.el.disabled = true;
    } else if (d.el.tagName === "LI") {
      var r = t.getBoundingClientRect();
      t.parentNode.insertBefore(d.el, ev.clientY > r.top + r.height / 2 ? t.nextSibling : t);
      sec.querySelectorAll(".fl-order li").forEach(function (x) { x.className = ""; });
    } else {
      [d.el, t].forEach(function (x) { if (x.hasAttribute("data-m")) x.click(); });   // undo an old pair first
      sec.querySelectorAll(".sel").forEach(function (x) { x.classList.remove("sel"); });
      d.el.click(); t.click();   // synthetic clicks: not eaten (only real clicks are)
    }
    fit();
  });
  document.addEventListener("pointercancel", function () { if (drag && drag.ghost) { drag.ghost.remove(); drag.el.classList.remove("fl-dragging"); } drag = null; });
  // a drag ends with a click on the same thing: don't let that click count as a tap
  document.addEventListener("click", function (ev) { if (eat && ev.isTrusted) { ev.stopPropagation(); ev.preventDefault(); } }, true);
})();
// close the Downloads menu when clicking anywhere else
document.addEventListener("click", function (ev) {
  document.querySelectorAll(".fl-dl[open]").forEach(function (d) { if (!d.contains(ev.target)) d.removeAttribute("open"); });
});
// Cover mode: show the fuller teacher guide on every slide (remembered on this device)
(function () {
  var on = false; try { on = localStorage.getItem("mbz-fl-cover") === "1"; } catch (e) {}
  function set(v) {
    on = v; document.documentElement.classList.toggle("fl-cover-on", v);
    document.querySelectorAll(".fl-coverb").forEach(function (b) { b.setAttribute("aria-pressed", v ? "true" : "false"); });
    try { localStorage.setItem("mbz-fl-cover", v ? "1" : "0"); } catch (e) {}
  }
  document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest(".fl-coverb")) set(!on); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { set(on); }); else set(on);
})();

/* One part at a time (Zack 2026-12-12, site check 19 + T4): the lesson page showed all ~20 slides in one long scroll.
   Tabs above the slides (Start, Part 1, Part 2, ..., End) show one part; Present still runs the whole lesson, and the
   page follows it (closing Present lands on the right part). Print plan prints the Lesson overview. */
(function () {
  var root = document.getElementById("ls");
  if (!root || !root.classList.contains("fl")) return;
  var secs = Array.prototype.slice.call(root.querySelectorAll(":scope > .ls-s"));
  function key(s) { var p = s.getAttribute("data-part") || "", m = p.match(/^Part (\d+)/); return m ? "p" + m[1] : /^(Plenary|Play)/.test(p) ? "end" : "start"; }
  var order = [], names = {};
  secs.forEach(function (s) {
    var k = key(s), p = s.getAttribute("data-part") || "";
    s.setAttribute("data-grp", k);
    if (order.indexOf(k) < 0) { order.push(k); names[k] = k === "start" ? ["Start", "Starter and goals"] : k === "end" ? ["End", "Plenary"] : [p.split(":")[0], (p.split(":")[1] || "").trim()]; }
  });
  if (order.length < 3) return;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var nav = document.createElement("div");
  nav.className = "fl-pnav"; nav.setAttribute("role", "tablist"); nav.setAttribute("aria-label", "Parts of the lesson");
  nav.innerHTML = order.map(function (k) { return '<button type="button" role="tab" data-g="' + k + '"><b>' + esc(names[k][0]) + "</b><span>" + esc(names[k][1]) + "</span></button>"; }).join("");
  root.insertBefore(nav, root.firstChild);
  var foot = document.createElement("div");
  foot.className = "fl-pfoot";
  foot.innerHTML = '<button type="button" class="stepbtn fl-pback"></button><button type="button" class="stepbtn main fl-pnext"></button>';
  root.appendChild(foot);
  var cur = "";
  function show(k, scroll) {
    if (order.indexOf(k) < 0 || k === cur) return;
    cur = k;
    secs.forEach(function (s) { s.classList.toggle("fl-off", s.getAttribute("data-grp") !== k); });
    nav.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-g") === k ? "true" : "false"); });
    var i = order.indexOf(k), nx = order[i + 1], bk = order[i - 1];
    var bb = foot.querySelector(".fl-pback"), nb = foot.querySelector(".fl-pnext");
    bb.hidden = !bk; nb.hidden = !nx;
    if (bk) { bb.setAttribute("data-g", bk); bb.innerHTML = '<span>Back: ' + esc(names[bk][0]) + "</span>"; }
    if (nx) { nb.setAttribute("data-g", nx); nb.innerHTML = '<span>Next: ' + esc(names[nx][0]) + (names[nx][1] && nx !== "end" ? " (" + esc(names[nx][1]) + ")" : "") + "</span>"; }
    window.dispatchEvent(new Event("mbz-fit"));
    if (scroll) nav.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function showFor(el, scroll) { var s = el && el.closest && el.closest(".ls-s[data-grp]"); if (s) show(s.getAttribute("data-grp"), scroll); }
  nav.addEventListener("click", function (ev) { var b = ev.target.closest("button[data-g]"); if (b) show(b.getAttribute("data-g"), false); });
  foot.addEventListener("click", function (ev) { var b = ev.target.closest("button[data-g]"); if (b) show(b.getAttribute("data-g"), true); });
  // keyboard: arrows move between tabs
  nav.addEventListener("keydown", function (ev) {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    var i = order.indexOf(cur) + (ev.key === "ArrowRight" ? 1 : -1);
    if (order[i]) { show(order[i], false); nav.querySelector('[data-g="' + order[i] + '"]').focus(); ev.preventDefault(); }
  });
  // jumps from the side menu, the timeline and the overview open the right part first (capture: before they scroll)
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".fl-menu [data-i], #fl-tl [data-i], #fl-ov [data-i]");
    if (b) showFor(root.querySelector('[data-st="' + b.getAttribute("data-i") + '"]'), false);
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href").length > 1) { try { showFor(document.querySelector(a.getAttribute("href")), false); } catch (e) {} }
  }, true);
  // Present runs every slide: the page follows along, so closing Present lands on the same part
  document.addEventListener("mbz-slide", function () { setTimeout(function () { showFor(document.querySelector(".ls-pres:not([hidden]) .ls-stage > .ls-s"), false); }, 0); }, true);
  // Print plan
  document.addEventListener("click", function (ev) {
    if (!(ev.target.closest && ev.target.closest(".fl-print"))) return;
    document.documentElement.classList.add("fl-printov"); window.print();
    setTimeout(function () { document.documentElement.classList.remove("fl-printov"); }, 500);
  });
  var h = location.hash && location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  show(h && h.closest(".ls-s[data-grp]") ? h.closest(".ls-s").getAttribute("data-grp") : order[0], false);
})();
