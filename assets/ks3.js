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

  // Worked examples: one step at a time, then the answer
  document.querySelectorAll("[data-k3ex]").forEach(function (box) {
    var btn = box.querySelector(".k3-exbtn"), lab = btn.querySelector("span"), steps = box.querySelectorAll("ol li"), ans = box.querySelector(".k3-exa"), n = 0;
    btn.addEventListener("click", function () {
      if (n < steps.length) { steps[n].hidden = false; n++; }
      else if (ans.hidden) { ans.hidden = false; }
      else { steps.forEach(function (li) { li.hidden = true; }); ans.hidden = true; n = 0; }
      lab.textContent = n === 0 ? "Show the first step" : (n < steps.length ? "Show the next step" : (ans.hidden ? "Show the answer" : "Start again"));
      box.classList.toggle("is-done", !ans.hidden);
    });
  });

  // Done ticks on the card lists
  document.querySelectorAll("[data-k3done]").forEach(function (a) {
    if (done[a.getAttribute("data-k3done")]) a.classList.add("is-done");
  });

  // Stuck? buttons
  document.querySelectorAll(".k3-stuckbtn").forEach(function (b) {
    b.addEventListener("click", function () {
      var box = b.nextElementSibling, open = box.hidden;
      box.hidden = !open; b.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });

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
