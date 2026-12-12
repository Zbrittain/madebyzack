// KS3 section: year filter, Stuck? boxes, Read to me, done ticks, and the step list that follows your place.
(function () {
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var done = store.get("mbz-ks3-done", {});

  // Year filter on /ks3/ (remembered)
  var yb = document.querySelectorAll("[data-k3yr]");
  function showYear(y) {
    yb.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-k3yr") === y ? "true" : "false"); });
    document.querySelectorAll("[data-k3y]").forEach(function (li) {
      li.hidden = !!y && (" " + li.getAttribute("data-k3y") + " ").indexOf(" " + y + " ") < 0;
    });
    store.set("mbz-ks3-year", y);
  }
  if (yb.length) {
    yb.forEach(function (b) { b.addEventListener("click", function () { showYear(b.getAttribute("data-k3yr")); }); });
    var want = store.get("mbz-ks3-year", "");
    // Learn pages (data-k3only) show one year at a time: use the remembered year if this topic has it, else the first
    if (document.querySelector("[data-k3only]")) {
      var have = Array.prototype.map.call(yb, function (b) { return b.getAttribute("data-k3yr"); });
      if (have.indexOf(want) < 0) want = have[0];
    }
    showYear(want);
  }

  // Worked examples: all steps show at once; they gently play in, one after another, when you scroll to them
  var exs = document.querySelectorAll("[data-k3ex]");
  var calm = document.documentElement.getAttribute("data-motion") === "reduce";
  if (exs.length && "IntersectionObserver" in window && !calm) {
    var eo = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("play"); eo.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -15% 0px" });
    exs.forEach(function (x) { x.classList.add("anim"); eo.observe(x); });
  }

  // Done ticks on the card lists
  document.querySelectorAll("[data-k3done]").forEach(function (a) {
    if (done[a.getAttribute("data-k3done")]) a.classList.add("is-done");
  });

  // Lesson tabs on a card set (Zack, 2026-12-10): pick a lesson, see only its cards. Progress shows as dots.
  var ltabs = document.querySelectorAll("[data-k3part]");
  if (ltabs.length) {
    var setKey = "mbz-ks3-part:" + location.pathname;
    ltabs.forEach(function (t) {
      var pr = t.querySelector("[data-k3prog]"), ids = (pr.getAttribute("data-k3prog") || "").split(" ").filter(Boolean);
      var got = ids.filter(function (k) { return done[k]; }).length;
      pr.innerHTML = ids.map(function (k) { return '<i class="' + (done[k] ? "on" : "") + '"></i>'; }).join("");
      pr.setAttribute("aria-label", got + " of " + ids.length + " cards done");
      if (ids.length && got === ids.length) t.classList.add("all-done");
    });
    var pickPart = function (j, push) {
      ltabs.forEach(function (t) {
        var on = t.getAttribute("data-k3part") === String(j);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.classList.toggle("on", on);
        document.getElementById("part-" + t.getAttribute("data-k3part")).hidden = !on;
      });
      store.set(setKey, String(j));
      if (push && history.replaceState) history.replaceState(null, "", "#part-" + j);
    };
    ltabs.forEach(function (t) { t.addEventListener("click", function (ev) { ev.preventDefault(); pickPart(t.getAttribute("data-k3part"), true); }); });
    var hm = /^#part-(\d+)$/.exec(location.hash), saved = store.get(setKey, null);
    pickPart(hm ? hm[1] : (saved && document.getElementById("part-" + saved) ? saved : ltabs[0].getAttribute("data-k3part")), false);
  }

  // Stuck? and Show me: open on top of the page, so the step never changes size. Close, tap outside or Esc.
  var openPop = null;
  function closePop() { if (!openPop) return; var b = openPop.btn; openPop.el.hidden = true; openPop = null; document.body.style.overflow = ""; b.focus(); }
  document.querySelectorAll(".k3-popbtn").forEach(function (b) {
    var pop = b.nextElementSibling;
    document.body.appendChild(pop);   // out of the step, so nothing inside it moves
    b.addEventListener("click", function () { closePop(); pop.hidden = false; openPop = { el: pop, btn: b }; document.body.style.overflow = "hidden"; pop.querySelector(".k3-popx").focus(); });
    pop.addEventListener("click", function (ev) { if (ev.target === pop || ev.target.closest(".k3-popx")) closePop(); });
  });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closePop(); });

  // Screen pictures: put the "Click here" label above or to the side when the ring is near an edge
  function placeHot() {
    document.querySelectorAll(".sc-box [data-hot]").forEach(function (h) {
      var box = h.closest(".sc-box").getBoundingClientRect(), r = h.getBoundingClientRect();
      if (!box.height) return;
      h.classList.toggle("up", (r.bottom - box.top) / box.height > 0.78);
      var fs = parseFloat(getComputedStyle(h).fontSize) || 12, lw = (h.getAttribute("data-hot").length * 0.62 + 1.6) * fs;
      var menu = !!h.closest(".sc-menu");
      h.classList.toggle("lft", menu ? r.right + lw + fs > box.right : r.left + r.width / 2 + lw / 2 > box.right - 4);
      h.classList.toggle("rgt", !menu && r.left + r.width / 2 - lw / 2 < box.left + 4);
    });
  }
  placeHot(); window.addEventListener("load", placeHot);

  // Read to me (uses the device's own voice; hidden where there isn't one)
  if ("speechSynthesis" in window) {
    document.querySelectorAll("[data-k3say]").forEach(function (b) {
      b.hidden = false;
      b.addEventListener("click", function () {
        var talking = b.classList.contains("on");
        speechSynthesis.cancel();
        document.querySelectorAll(".k3-say.on").forEach(function (x) { x.classList.remove("on"); });
        if (talking) return;
        var u = new SpeechSynthesisUtterance(b.getAttribute("data-k3say"));
        u.lang = "en-GB"; u.rate = 0.9;
        u.onend = u.onerror = function () { b.classList.remove("on"); };
        b.classList.add("on"); speechSynthesis.speak(u);
      });
    });
  }

  // Card page: mark done, and light up the step you are reading in the list
  var wrap = document.querySelector("[data-k3card]");
  if (wrap) {
    var key = wrap.getAttribute("data-k3card");
    var mk = wrap.querySelector("[data-k3mark]");
    var paint = function () {
      if (!mk) return;
      mk.classList.toggle("is-done", !!done[key]);
      mk.querySelector("span").textContent = done[key] ? "Done! Tap to untick" : "Tick this card as done";
    };
    if (mk) mk.addEventListener("click", function () { if (done[key]) delete done[key]; else done[key] = 1; store.set("mbz-ks3-done", done); paint(); });
    paint();
    // One step at a time (Zack, 2026-12-10: the long list was hard to follow). Back / Next buttons, the step names
    // across the top (ticked once seen), arrow keys, and "Show all the steps on one page" for printing or teachers.
    var links = wrap.querySelectorAll(".k3-slist a");
    var panels = Array.prototype.slice.call(wrap.querySelectorAll(".k3-step, .k3-donebox"));
    var nav = wrap.querySelector(".k3-stepnav"), back = wrap.querySelector(".k3-back"), next = wrap.querySelector(".k3-next");
    var allp = wrap.querySelector(".k3-allp"), all = false, cur = 0, seen = {};
    function idx(id) { for (var i = 0; i < panels.length; i++) if (panels[i].id === id) return i; return -1; }
    function show(i, focus) {
      cur = Math.max(0, Math.min(panels.length - 1, i));
      seen[cur] = 1;
      panels.forEach(function (p, j) { p.hidden = !all && j !== cur; });
      links.forEach(function (a, j) { a.classList.toggle("is-on", j === cur); a.classList.toggle("seen", !!seen[j] && j !== cur); a.setAttribute("aria-current", j === cur ? "step" : "false"); });
      back.disabled = cur === 0;
      next.hidden = cur === panels.length - 1;
      var last = cur === panels.length - 2;
      next.querySelector("span").textContent = last ? "Finish" : "Next";
      if (window.speechSynthesis) { speechSynthesis.cancel(); document.querySelectorAll(".k3-say.on").forEach(function (x) { x.classList.remove("on"); }); }
      if (!all && focus && history.replaceState) history.replaceState(null, "", "#" + panels[cur].id);
      if (focus) {
        var top = wrap.getBoundingClientRect().top + window.scrollY - 80;
        if (window.scrollY > top) window.scrollTo(0, top);
        var h = panels[cur].querySelector("h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      }
      if (typeof placeHot === "function") placeHot();
    }
    function setAll(on) {
      all = on;
      wrap.classList.toggle("k3-allon", on);
      nav.hidden = on;
      allp.querySelector("button").textContent = on ? "Show one step at a time" : "Show all the steps on one page";
      if (on) panels.forEach(function (p) { p.hidden = false; }); else show(cur);
    }
    if (panels.length && nav) {
      wrap.classList.add("k3-one");
      nav.hidden = false; allp.hidden = false;
      back.onclick = function () { show(cur - 1, true); };
      next.onclick = function () { show(cur + 1, true); };
      allp.querySelector("button").onclick = function () { setAll(!all); };
      links.forEach(function (a, j) { a.addEventListener("click", function (ev) { if (all) return; ev.preventDefault(); show(j, true); }); });
      document.addEventListener("keydown", function (ev) {
        if (all || ev.altKey || ev.ctrlKey || ev.metaKey || document.querySelector(".k3-pop:not([hidden])")) return;
        var t = ev.target; if (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) return;
        if (ev.key === "ArrowRight") { show(cur + 1, true); ev.preventDefault(); }
        else if (ev.key === "ArrowLeft") { show(cur - 1, true); ev.preventDefault(); }
      });
      var start = idx((location.hash || "").slice(1));
      show(start < 0 ? 0 : start, false);
      window.addEventListener("beforeprint", function () { if (!all) { setAll(true); window.addEventListener("afterprint", function f() { setAll(false); window.removeEventListener("afterprint", f); }); } });
    }
  }
})();

// Zoomed screenshots: the small corner picture swaps between the zoomed part and the whole screen
document.addEventListener('click', function (ev) {
  var b = ev.target.closest && ev.target.closest('.shot-mini');
  if (!b) return;
  ev.preventDefault();
  var f = b.closest('.sc.shot');
  var on = f.classList.toggle('whole');
  b.setAttribute('aria-label', on ? 'Zoom in again' : 'Show the whole screen');
});
