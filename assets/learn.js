// Code lessons. Two pages:
//  /code/ (Code home): pick a language tile, see its path of lessons; ticks on lessons done, "Start here" on the next one.
//  /code/<language>/<lesson>/: steps beside the real editor (code.js in lesson mode). Each step has a check
//  (what the code or the output must contain). When it passes, the step gets a green tick by itself and the next lights up.
(function () {
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function doneMap() { try { return JSON.parse(store.get("mbz-learn-done", "{}")) || {}; } catch (e) { return {}; } }

  // colour the example code like the editor does (code.js gives window.mbzCodeColour on lesson pages)
  function paintCode() {
    if (!window.mbzCodeColour) return;
    document.querySelectorAll("pre.lx-code").forEach(function (p) { if (!p.dataset.painted) { p.dataset.painted = "1"; p.innerHTML = window.mbzCodeColour(p.textContent, p.getAttribute("data-l")); } });
  }

  // ---- Code home and course pages (2026-12-11) --------------------------------------------------------------
  // Course cards and units show how many of their lessons are done (mbz-learn-done) and point at the next one.
  function nextOf(ids, done) { for (var i = 0; i < ids.length; i++) if (!done[ids[i]]) return ids[i]; return null; }
  function lessonUrl(id) { var k = id.indexOf("-"); return "/code/" + id.slice(0, k) + "/" + id.slice(k + 1) + "/"; }
  var home = document.querySelector(".cx-home");
  if (home) {
    var h = location.hash.slice(1);
    if (h === "python" || h === "html") { location.replace("/code/editor/#" + h); return; }   // old editor links
    var done = doneMap();
    home.querySelectorAll(".cx-card").forEach(function (a) {
      var ids = a.getAttribute("data-ids").split(" "), n = ids.filter(function (i) { return done[i]; }).length, nx = nextOf(ids, done);
      if (!n) return;
      a.querySelector(".cx-pr u").style.width = Math.round(n / ids.length * 100) + "%";
      a.querySelector(".cx-prt").textContent = n + " of " + ids.length + " lessons done";
      a.querySelector(".cx-go span").textContent = nx ? "Carry on" : "Done! Look again";
      a.classList.add("started");
      if (nx) a.href = lessonUrl(nx);
    });
    return;
  }
  var course = document.querySelector(".cx-course");
  if (course) {
    var dn = doneMap(), all = [], opened = false;
    course.querySelectorAll(".cx-unit").forEach(function (u) {
      var ids = u.getAttribute("data-ids").split(" "), n = ids.filter(function (i) { return dn[i]; }).length;
      all = all.concat(ids);
      u.querySelector(".cx-arc").setAttribute("stroke-dasharray", Math.round(n / ids.length * 100) + " 100");
      u.querySelector(".cx-uc").textContent = n === ids.length ? "All done" : n ? n + " of " + ids.length + " lessons done" : ids.length + " lessons";
      if (n === ids.length) u.classList.add("done");
      u.querySelectorAll(".cx-les").forEach(function (a) { if (dn[a.getAttribute("data-id")]) a.classList.add("done"); });
      if (!opened && n < ids.length && n) { u.open = true; opened = true; u.classList.add("now"); }
    });
    var nx = nextOf(all, dn), go = course.querySelector(".cx-next .cx-go");
    if (nx && nx !== all[0]) {
      var link = course.querySelector('.cx-les[data-id="' + nx + '"]');
      course.querySelector(".cx-nt").textContent = link ? link.querySelector("b").textContent : "";
      go.href = lessonUrl(nx); go.querySelector("span").textContent = "Carry on";
      if (link) link.classList.add("now");
      if (!opened) { var un = link && link.closest(".cx-unit"); if (un) { un.open = true; un.classList.add("now"); } }
    } else if (!nx) { course.querySelector(".cx-nextl").textContent = "You've done every lesson in this course. Well done!"; go.querySelector("span").textContent = "Do it again"; }
    return;
  }

  // ---- a lesson --------------------------------------------------------------------------------------------
  var les = document.querySelector(".lx-les"), cfg = window.MBZ_LESSON;
  if (!les || !cfg) return;
  var ce = document.getElementById("ce"), steps = [].slice.call(les.querySelectorAll(".lx-step")), toast = les.querySelector(".lx-toast");
  var KEY = "mbz-learn-" + cfg.id + "-step";
  var at = Math.min(+store.get(KEY, "0") || 0, steps.length);
  var state = { py: null, html: null, css: null, out: "", runs: 0 }, startRun = 0;

  (window.mbzReportInfo = window.mbzReportInfo || []).push(function () {   // for the gold Report pop-up (assets/reports.js)
    var li = steps[at];
    return "Code lesson " + cfg.id + ", step " + Math.min(at + 1, steps.length) + " of " + steps.length + (li ? ": " + li.textContent.trim().replace(/\s+/g, " ").slice(0, 200) : " (all done)");
  });
  function show() {
    steps.forEach(function (li, i) {
      li.classList.toggle("done", i < at); li.classList.toggle("now", i === at);
      li.setAttribute("aria-current", i === at ? "step" : "false");
    });
    les.querySelector(".lx-done").hidden = at < steps.length;
  }
  function say(msg) {
    toast.textContent = msg; toast.classList.add("on");
    clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove("on"); }, 2600);
  }
  function pass(i) {
    if (i !== at) return;
    at++; store.set(KEY, String(at)); startRun = state.runs;
    show();
    if (at >= steps.length) {
      var d = doneMap(); d[cfg.id] = 1; store.set("mbz-learn-done", JSON.stringify(d));
      say("Lesson done. Well done!");
      les.querySelector(".lx-done").scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else {
      say("Step " + at + " done!");
      steps[at].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }
  function test(re, text, ci) {
    if (text === null || text === undefined) return false;
    try { return new RegExp(re, ci ? "im" : "m").test(text); } catch (e) { return false; }
  }
  function check() {
    if (at >= steps.length) return;
    var c = (cfg.steps[at] || {}).check;
    if (!c) return;
    var ok = true;
    if (c.code) ok = ok && test(c.code, state.py);
    if (c.html) ok = ok && test(c.html, state.html, true);
    if (c.css) ok = ok && test(c.css, state.css, true);
    if (c.out || c.notout || c.file) {
      ok = ok && state.runs > startRun;   // the output must come from a run after this step lit up
      if (c.out) ok = ok && test(c.out, state.out);
      if (c.notout) ok = ok && !test(c.notout, state.out);
      if (c.file) Object.keys(c.file).forEach(function (n) { ok = ok && test(c.file[n], (state.files || {})[n]); });   // what a text file holds (Python Files tab)
    }
    if (ok) pass(at);
  }
  ce.addEventListener("mbz:typed", function (ev) { state.py = ev.detail.py; check(); });
  ce.addEventListener("mbz:ran", function (ev) { state.py = ev.detail.py; state.out = ev.detail.out || ""; state.files = ev.detail.files || {}; state.runs++; check(); });
  ce.addEventListener("mbz:page", function (ev) { state.html = ev.detail.html; state.css = ev.detail.css; check(); });
  ce.addEventListener("mbz:ready", function () {
    paintCode();
    var ta = ce.querySelector("textarea");
    if (ta && cfg.lang === "python") state.py = ta.value;
  });

  // Hint, Show me, I've done it (buttons change colour only when open, never size or place)
  steps.forEach(function (li, i) {
    var hb = li.querySelector("[data-hint]"), sb = li.querySelector("[data-show]"), db = li.querySelector("[data-did]"), pb = li.querySelector("[data-put]");
    function tog(btn, box) { var open = box.hidden; box.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    if (hb) { hb.setAttribute("aria-expanded", "false"); hb.onclick = function () { tog(hb, li.querySelector(".lx-hintbox")); }; }
    if (sb) { sb.setAttribute("aria-expanded", "false"); sb.onclick = function () { tog(sb, li.querySelector(".lx-showbox")); }; }
    if (db) db.onclick = function () { if (i === at) pass(i); };
    if (pb) pb.onclick = function () {
      var v = (cfg.steps[i] || {}).show; if (!v || !ce.mbzSet) return;
      say("It's in the code box. Now carry on with the step.");
      if (cfg.lang === "python") ce.mbzSet(v); else ce.mbzSet(v, cfg.file === "css" ? "css" : "html");
      var ta = ce.querySelector("textarea"); if (ta) ta.focus();
    };
  });
  les.querySelector("[data-again]").onclick = function () { at = 0; store.set(KEY, "0"); startRun = state.runs; show(); steps[0].scrollIntoView({ block: "nearest", behavior: "smooth" }); };

  // Read to me: the lesson's name, the intro and the step you are on
  var rb = les.querySelector("[data-read]");
  if (rb && "speechSynthesis" in window) {
    rb.hidden = false;
    rb.onclick = function () {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); rb.classList.remove("on"); return; }
      var t = les.querySelector("h1").textContent + ". " + les.querySelector(".lx-intro").textContent + " ";
      if (at < steps.length) t += "Step " + (at + 1) + ". " + steps[at].querySelector(".lx-st").textContent;
      else t += "You have done every step.";
      var u = new SpeechSynthesisUtterance(t); u.lang = "en-GB"; u.rate = 0.9;
      u.onend = u.onerror = function () { rb.classList.remove("on"); };
      rb.classList.add("on"); speechSynthesis.speak(u);
    };
  }
  show();
})();
