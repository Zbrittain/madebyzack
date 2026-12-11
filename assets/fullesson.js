/* Full lessons (/teach/lessons/<sub>/<n>/, built by full_lessons.py): level tabs (Bronze, Silver, Gold),
   Hint and Model answer buttons, Show answers on the Fast Four and exit ticket, and Try it frames that size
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
   pause, a progress strip; Fast Four answers gone over one at a time and a Change topic picker; activities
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
    var tl = document.getElementById("fl-tl");
    var tm = document.createElement("div");
    tm.className = "fl-timer"; tm.hidden = true;
    tm.innerHTML = '<span class="fl-tn2"></span><span class="fl-tt" aria-live="off"></span>' +
      '<button type="button" class="stepbtn fl-tp" aria-label="Pause">' + ico(I.pause) + '</button>' +
      '<button type="button" class="stepbtn fl-t1">' + ico(I.plus) + '<span>1 min</span></button>' +
      '<div class="fl-tbar"><i></i></div>';
    document.body.appendChild(tm);
    function mins(i) { return ST[i].m[len]; }
    function total() { return ST.reduce(function (a, x) { return a + x.m[len]; }, 0); }
    function drawTl() {
      if (!tl) return;
      var tot = total();
      tl.innerHTML = '<div class="fl-tlh"><b>' + ico(I.clock) + "Lesson plan</b>" +
        '<span class="fl-len" role="group" aria-label="Lesson length"><button type="button" data-l="0" aria-pressed="' + (len === 0) + '">50 min</button><button type="button" data-l="1" aria-pressed="' + (len === 1) + '">60 min</button></span></div>' +
        '<ol class="fl-tls">' + ST.map(function (x, i) {
          return '<li class="fl-k-' + x.k + (i === cur ? " on" : "") + (i < cur ? " done" : "") + '" style="flex:' + x.m[len] + '"><button type="button" data-i="' + i + '" title="' + esc(x.n) + '"><b>' + x.m[len] + "</b><span>" + esc(x.s || x.n) + "</span></button></li>";
        }).join("") + "</ol>" +
        '<p class="fl-key"><span class="fl-k-teach">Teach</span><span class="fl-k-do">Pupils do</span><span class="fl-k-check">Check</span><span class="muted">' + tot + " minutes. Tap a stage to jump to it.</span></p>";
    }
    function fmt(t) { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
    function drawT() {
      if (cur < 0) { tm.hidden = true; return; }
      tm.hidden = false;
      tm.querySelector(".fl-tn2").textContent = (cur + 1) + "/" + ST.length + " " + ST[cur].n;
      tm.querySelector(".fl-tt").textContent = left > 0 ? fmt(left) : "Time!";
      tm.classList.toggle("fl-up", left <= 0);
      tm.classList.toggle("fl-low", left > 0 && left <= 30);
      var p = tm.querySelector(".fl-tp");
      p.innerHTML = ico(run ? I.pause : I.play); p.setAttribute("aria-label", run ? "Pause" : "Start");
      tm.querySelector(".fl-tbar i").style.width = (100 * Math.max(0, left) / (tm._full || 1)) + "%";
    }
    function startStage(i) {
      if (i === cur) return;
      cur = i; left = mins(i) * 60; tm._full = left; run = true;
      clearInterval(tick); tick = setInterval(function () { if (run && left > 0) { left--; drawT(); } }, 1000);
      drawT(); drawTl();
    }
    tm.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.classList.contains("fl-tp")) run = !run;
      else if (b.classList.contains("fl-t1")) { left = Math.max(0, left) + 60; tm._full = Math.max(tm._full, left); run = true; }
      drawT();
    });
    if (tl) tl.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-l")) { len = +b.getAttribute("data-l"); save("mbz-fl-len", len); if (cur >= 0) { left = mins(cur) * 60; tm._full = left; } drawTl(); drawT(); return; }
      var i = +b.getAttribute("data-i"), sec = root.querySelector('[data-st="' + i + '"]');
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      if (teacher()) { cur = -1; startStage(i); }
    });
    drawTl();
    // Teachers see the timer straight away, ready on the first stage and paused (Zack 2026-12-11: he couldn't find it)
    setTimeout(function () { if (teacher() && cur < 0) { startStage(0); run = false; drawT(); } }, 400);
    // Present mode: the timer follows the slide on screen (a new stage starts its countdown)
    var seen = null;
    setInterval(function () {
      var pres = document.querySelector(".ls-pres:not([hidden]) .ls-stage > .ls-s");
      tm.classList.toggle("fl-inpres", !!pres);
      // full screen only shows the Present box, so the timer has to live inside it
      var home = pres ? document.querySelector(".ls-pres") : document.body;
      if (tm.parentNode !== home) home.appendChild(tm);
      if (pres && pres !== seen) { seen = pres; var k = pres.getAttribute("data-st"); if (k != null && teacher()) startStage(+k); }
      if (!pres) seen = null;
    }, 300);
  }

  // ---------------- Fast Four: go through the answers, change topic ----------------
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
      else if (t === "exam") sec.querySelector(".fl-ms").hidden = !on;
      else if (on) { reveal(sec, t); }
      fit(); return;
    }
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
    if (t === "match") sec.querySelectorAll(".fl-ml").forEach(function (l) {
      n++; var m = l.getAttribute("data-m"); var r = m != null && sec.querySelector('.fl-mr[data-m="' + m + '"]');
      var ok = r && r.getAttribute("data-k") === l.getAttribute("data-k"); if (ok) right++;
      if (m != null) [l, r].forEach(function (x) { x.classList.remove("ok", "bad"); x.classList.add(ok ? "ok" : "bad"); });
    });
    if (t === "order") sec.querySelectorAll(".fl-order li").forEach(function (li, i) { n++; var ok = +li.getAttribute("data-i") === i; if (ok) right++; li.className = ok ? "ok" : "bad"; });
    if (t === "spot") sec.querySelectorAll(".fl-sl").forEach(function (x) {
      n++; var on = x.getAttribute("aria-pressed") === "true", err = x.hasAttribute("data-err"), ok = on === err; if (ok) right++;
      x.className = "fl-sl " + (ok ? (err ? "ok" : "") : "bad");
      if (err && on) x.parentNode.querySelector(".fl-fix").hidden = false;
    });
    res(sec, right === n ? "All right. Well done!" : right + " out of " + n + " right. Have another go.", right === n);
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
