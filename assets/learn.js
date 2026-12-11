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
  // One step on screen at a time (Zack, 2026-12-11): circles along the top; tap a ticked one to look back at it.
  les.classList.add("one");
  var view = -1, dots = document.createElement("div");
  dots.className = "lx-dots"; dots.setAttribute("role", "group"); dots.setAttribute("aria-label", "Steps");
  // 6-step lessons name each step (See it, Guess, Run it, Fix it, Make it, Check) with an icon under its circle
  var KIND = { see: ["eye", "See it"], guess: ["bulb", "Guess"], run: ["play", "Run it"], fix: ["wrench", "Fix it"], make: ["pen", "Make it"], check: ["checkcircle", "Check"] };
  var ICS = window.MBZ_CODE_ICONS || {};
  function kindOf(i) { return KIND[(cfg.steps[i] || {}).kind]; }
  function face(i) { var k = kindOf(i); return k && ICS[k[0]] ? ICS[k[0]] : "<span>" + (i + 1) + "</span>"; }
  dots.innerHTML = '<span class="lx-dh"></span>' + steps.map(function (li, i) { var k = kindOf(i); return '<span class="lx-dw"><button type="button" class="lx-dot" data-i="' + i + '" aria-label="Step ' + (i + 1) + (k ? ": " + k[1] : "") + '">' + face(i) + "</button>" + (k ? '<small>' + k[1] + "</small>" : "") + "</span>"; }).join("");
  if (kindOf(0)) dots.classList.add("named");
  les.querySelector(".lx-steps").insertAdjacentElement("beforebegin", dots);
  var tickIc = (window.MBZ_CODE_ICONS || {}).checkcircle || "✓";
  dots.querySelectorAll(".lx-dot").forEach(function (b) { b.onclick = function () { var i = +b.getAttribute("data-i"); if (i < at) { view = view === i ? -1 : i; show(); } }; });
  function show() {
    var v = view >= 0 && view < at ? view : at;
    steps.forEach(function (li, i) {
      li.classList.toggle("done", i < at); li.classList.toggle("now", i === at); li.classList.toggle("show", i === v);
      li.setAttribute("aria-current", i === at ? "step" : "false");
    });
    dots.querySelectorAll(".lx-dot").forEach(function (b, i) {
      b.classList.toggle("done", i < at); b.classList.toggle("now", i === at); b.classList.toggle("view", i === v && i < at);
      b.innerHTML = i < at ? tickIc : face(i);
      b.setAttribute("aria-current", i === at ? "step" : "false");
    });
    dots.querySelector(".lx-dh").textContent = at >= steps.length ? "All steps done" : (v < at ? "Looking back at step " + (v + 1) : "Step " + (at + 1) + " of " + steps.length);
    les.querySelector(".lx-done").hidden = at < steps.length;
    putStart();
  }
  // a step can bring its own starting code (e.g. Fix it brings a broken program), once
  function putStart() {
    var st = cfg.steps[at]; if (!st || !st.put || !ce.mbzSet) return;
    var k = KEY + "-put" + at; if (store.get(k, "")) return;
    store.set(k, "1"); ce.mbzSet(st.put);
  }
  ce.addEventListener("mbz:ready", function () { putStart(); });
  function say(msg) {
    toast.textContent = msg; toast.classList.add("on");
    clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove("on"); }, 2600);
  }
  function pass(i) {
    if (i !== at) return;
    at++; view = -1; store.set(KEY, String(at)); startRun = state.runs;
    show();
    if (at >= steps.length) {
      var d = doneMap(); d[cfg.id] = 1; store.set("mbz-learn-done", JSON.stringify(d));
      say("Lesson done. Well done!");
      les.querySelector(".lx-done").scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else {
      say("Step " + at + " done! On to step " + (at + 1) + ".");
    }
  }
  function test(re, text, ci) {
    if (text === null || text === undefined) return false;
    try { return new RegExp(re, ci ? "im" : "m").test(text); } catch (e) { return false; }
  }
  function check() {
    if (at >= steps.length) return;
    var lv = (cfg.steps[at] || {}).levels;
    if (lv) { for (var j = 0; j < lv.length; j++) if (meets(lv[j])) { pass(at); return; } return; }   // Make it: any level finishes the step
    var c = (cfg.steps[at] || {}).check;
    if (!c) return;
    if (meets(c)) pass(at);
  }
  function meets(c) {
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
    return ok;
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
  les.querySelector("[data-again]").onclick = function () { for (var q = 0; q < steps.length; q++) store.del(KEY + "-put" + q); at = 0; view = -1; store.set(KEY, "0"); startRun = state.runs; show(); dots.scrollIntoView({ block: "nearest", behavior: "smooth" }); };

  // Guess (pick what the code prints) and Check (a few quick questions): right answers go green, wrong ones shake
  steps.forEach(function (li, i) {
    var st = cfg.steps[i] || {};
    if (st.kind === "guess") li.querySelectorAll(".lx-opt").forEach(function (b) {
      b.onclick = function () {
        if (i !== at) return;
        var right = +b.getAttribute("data-opt") === st.a;
        b.classList.add(right ? "ok" : "no"); li.querySelector(".lx-nope").hidden = right;
        if (right) { li.querySelector(".lx-why").hidden = false; li.querySelectorAll(".lx-opt").forEach(function (o) { o.disabled = true; }); setTimeout(function () { pass(i); }, 2600); }
        else setTimeout(function () { b.classList.remove("no"); }, 900);
      };
    });
    if (st.kind === "check") li.querySelectorAll(".lx-quiz li").forEach(function (q, qi) {
      q.querySelectorAll(".lx-opt").forEach(function (b) {
        b.onclick = function () {
          if (i !== at || q.classList.contains("right")) return;
          if (+b.getAttribute("data-opt") === st.quiz[qi]) { b.classList.add("ok"); q.classList.add("right"); q.querySelectorAll(".lx-opt").forEach(function (o) { o.disabled = true; }); }
          else { b.classList.add("no"); setTimeout(function () { b.classList.remove("no"); }, 900); }
          if (li.querySelectorAll(".lx-quiz li.right").length === st.quiz.length) setTimeout(function () { pass(i); }, 900);
        };
      });
    });
  });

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
