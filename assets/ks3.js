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
  var calm = document.documentElement.getAttribute("data-motion") === "reduce" || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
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
    var links = wrap.querySelectorAll(".k3-slist a");
    if ("IntersectionObserver" in window && links.length) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (!en.isIntersecting) return;
          var id = en.target.id;
          links.forEach(function (a) { a.classList.toggle("is-on", a.getAttribute("href") === "#" + id); });
        });
      }, { rootMargin: "-30% 0px -60% 0px" });
      wrap.querySelectorAll(".k3-step").forEach(function (s) { io.observe(s); });
    }
  }
})();
