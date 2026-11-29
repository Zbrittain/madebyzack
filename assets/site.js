// Bigger text toggle (remembered on this device)
(function () {
  var b = document.getElementById("bigbtn");
  if (!b) return;
  var on = document.documentElement.classList.contains("big");
  b.setAttribute("aria-pressed", on);
  b.addEventListener("click", function () {
    on = !on;
    document.documentElement.classList.toggle("big", on);
    b.setAttribute("aria-pressed", on);
    try { localStorage.setItem("mbz-big", on ? "1" : "0"); } catch (e) {}
  });
})();

// Binary place-value widget: <div data-binary data-target="13"></div>
document.querySelectorAll("[data-binary]").forEach(function (box) {
  var values = [128, 64, 32, 16, 8, 4, 2, 1];
  var targets = (box.dataset.targets || "").split(",").filter(Boolean).map(Number);
  var ti = 0;
  var grid = document.createElement("div"); grid.className = "bits";
  var total = document.createElement("p"); total.className = "total"; total.setAttribute("aria-live", "polite");
  var task = document.createElement("p"); task.className = "task";
  var state = values.map(function () { return 0; });
  values.forEach(function (v, i) {
    var cell = document.createElement("div"); cell.className = "bit";
    var pv = document.createElement("span"); pv.className = "pv"; pv.textContent = v;
    var btn = document.createElement("button"); btn.type = "button"; btn.textContent = "0";
    btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", v + "s column");
    btn.addEventListener("click", function () {
      state[i] = 1 - state[i]; btn.textContent = state[i]; btn.setAttribute("aria-pressed", state[i] === 1); update();
    });
    cell.appendChild(pv); cell.appendChild(btn); grid.appendChild(cell);
  });
  function update() {
    var n = state.reduce(function (s, b, i) { return s + b * values[i]; }, 0);
    total.innerHTML = state.join("") + " in binary = <b>" + n + "</b> in denary";
    if (!targets.length) return;
    if (ti < targets.length && n === targets[ti]) {
      ti++;
      task.classList.add("done");
      task.textContent = ti < targets.length ? "Well done! Now make " + targets[ti] + "." : "Well done! You made all of them.";
    } else if (ti < targets.length) {
      task.classList.remove("done");
      task.textContent = "Can you make " + targets[ti] + "?";
    }
  }
  box.appendChild(grid); box.appendChild(total); if (targets.length) box.appendChild(task);
  update();
});

// Quick check quiz: <div class="q" data-answer="B"><p>..</p><div class="opts"><button>A</button>..</div><p class="fb"></p></div>
document.querySelectorAll(".q[data-answer]").forEach(function (q) {
  var fb = q.querySelector(".fb");
  q.querySelectorAll(".opts button").forEach(function (b) {
    b.type = "button";
    b.addEventListener("click", function () {
      var right = b.textContent.trim() === q.dataset.answer;
      q.querySelectorAll(".opts button").forEach(function (x) { x.classList.remove("wrong"); });
      b.classList.add(right ? "right" : "wrong");
      fb.textContent = right ? "Correct." : (q.dataset.hint || "Not quite. Try again.");
    });
  });
});

// Reading progress bar along the top
(function () {
  var bar = document.getElementById("progress");
  if (!bar) return;
  var ticking = false;
  function draw() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var r = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = "scaleX(" + r + ")";
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  window.addEventListener("resize", draw);
  draw();
})();

// "On this page": highlight the section you are reading
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll(".toc a[href^='#']"));
  if (!links.length) return;
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var ticking = false;
  function update() {
    var line = window.innerHeight * 0.3, current = 0;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top <= line) current = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = targets.length - 1;
    links.forEach(function (a, i) { a.setAttribute("aria-current", i === current ? "true" : "false"); });
    ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

// GCSE page: browse by theme or by OCR spec (remembered on this device)
(function () {
  var btns = document.querySelectorAll(".viewswitch button");
  if (!btns.length) return;
  function show(v) {
    btns.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.view === v); });
    document.getElementById("view-themes").hidden = v !== "themes";
    document.getElementById("view-spec").hidden = v !== "spec";
  }
  var v = "themes";
  try { v = localStorage.getItem("mbz-view") || v; } catch (e) {}
  if (location.hash === "#spec" || location.hash === "#themes") v = location.hash.slice(1);
  show(v);
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      show(b.dataset.view);
      try { localStorage.setItem("mbz-view", b.dataset.view); } catch (e) {}
    });
  });
})();
