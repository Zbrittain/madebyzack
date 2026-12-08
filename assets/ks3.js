// KS3 section: year filter, skill cards shown one step at a time, done ticks, and the HTML editor.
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
    showYear(store.get("mbz-ks3-year", ""));
  }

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

  // One step at a time
  var wrap = document.querySelector("[data-k3card]");
  if (wrap) {
    var key = wrap.getAttribute("data-k3card");
    var panels = wrap.querySelectorAll(".k3-step"), links = wrap.querySelectorAll("[data-k3go]");
    var last = panels.length, prog = store.get("mbz-ks3-step", {});
    wrap.classList.add("is-live");
    var go = function (n, focus) {
      n = Math.max(1, Math.min(last, n));
      panels.forEach(function (p) { p.hidden = +p.getAttribute("data-step") !== n; });
      links.forEach(function (a) {
        var i = +a.getAttribute("data-k3go");
        a.classList.toggle("is-on", i === n);
        a.classList.toggle("is-done", i < n || n === last);
        if (i === n) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current");
      });
      prog[key] = n; store.set("mbz-ks3-step", prog);
      if (n === last) { done[key] = 1; store.set("mbz-ks3-done", done); }
      if (focus) {
        var h = panels[n - 1].querySelector("h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
        var top = wrap.getBoundingClientRect().top + window.scrollY - 90;
        if (window.scrollY > top) window.scrollTo({ top: top, behavior: "smooth" });
      }
    };
    links.forEach(function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); go(+a.getAttribute("data-k3go"), true); }); });
    wrap.querySelectorAll("[data-k3-next]").forEach(function (b) { b.addEventListener("click", function () { go(+b.closest(".k3-step").getAttribute("data-step") + 1, true); }); });
    wrap.querySelectorAll("[data-k3-prev]").forEach(function (b, i) {
      if (i === 0) b.disabled = true;
      b.addEventListener("click", function () { go(+b.closest(".k3-step").getAttribute("data-step") - 1, true); });
    });
    var saved = prog[key] || 1;
    go(saved >= last ? 1 : saved, false);
  }

  // HTML editor: one saved page per card, shared by every step of that card
  var startEl = document.querySelector("[data-k3start]");
  var startCode = startEl ? startEl.getAttribute("data-k3start") : "";
  var eds = document.querySelectorAll("[data-k3-ed]");
  if (eds.length) {
    var ek = "mbz-ks3-html-" + eds[0].getAttribute("data-k3-ed");
    var code = store.get(ek, startCode);
    var paint = function (ed) {
      var ta = ed.querySelector("textarea"), fr = ed.querySelector("iframe");
      if (ta.value !== code) ta.value = code;
      fr.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;margin:12px}</style></head><body>' + code + "</body></html>";
    };
    eds.forEach(function (ed) {
      var ta = ed.querySelector("textarea");
      paint(ed);
      ta.addEventListener("input", function () {
        code = ta.value; store.set(ek, code);
        clearTimeout(ed._t); ed._t = setTimeout(function () { eds.forEach(paint); }, 250);
      });
      ta.addEventListener("keydown", function (ev) {
        if (ev.key === "Tab") { ev.preventDefault(); var s = ta.selectionStart; ta.setRangeText("  ", s, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
      });
      var r = ed.querySelector("[data-k3-reset]");
      if (r) r.addEventListener("click", function () {
        if (r.dataset.sure !== "1") { r.dataset.sure = "1"; r.textContent = "Press again to wipe your code"; return; }
        r.dataset.sure = ""; r.textContent = "Start again"; code = startCode; store.set(ek, code); eds.forEach(paint);
      });
      var d = ed.querySelector("[data-k3-dl]");
      if (d) d.addEventListener("click", function () {
        var blob = new Blob(['<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>My page</title>\n</head>\n<body>\n' + code + "\n</body>\n</html>\n"], { type: "text/html" });
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "my-page.html"; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      });
    });
  }
})();
