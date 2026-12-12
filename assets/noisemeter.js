/* Quiet meter (Zack 2026-12-12): a clean class noise meter built into full lessons, for silent tasks such as exam
   questions. Online only (uses the teacher's microphone, nothing is recorded or sent anywhere). A "Quiet meter" button
   sits with the lesson timer; on exam and task slides it glows to suggest itself. The meter is a strip above the
   slide buttons: bouncing balls that jump higher as the room gets louder, a level bar with a limit the teacher drags,
   and a "too loud" count. */
(function () {
  "use strict";
  if (!document.getElementById("ls")) return;
  var MIC = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var COLS = ["#6a3fb0", "#2f62a8", "#0f7a72", "#1a7a57", "#d9ad2b", "#e07a2f", "#b0372f", "#c0549c"];
  var btn = null, box = null, cv = null, ctx = null, an = null, stream = null, data = null, raf = 0;
  var level = 0, limit = 45, over = 0, overSince = 0, loud = false, balls = [];
  try { limit = +localStorage.getItem("mbz-quiet-limit") || 45; } catch (e) {}

  function addButton() {
    var tm = document.querySelector(".fl-ctl");
    if (!tm || btn) return;
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "stepbtn fl-noise has-tip tip-up"; btn.setAttribute("data-tip", "Quiet meter (Q)"); btn.setAttribute("aria-label", "Quiet meter");
    btn.innerHTML = MIC;   // an icon only (Zack 2026-12-12), named in its hover pop-up
    btn.addEventListener("click", function () { if (box) stop(); else start(); });
    tm.appendChild(btn);
  }

  function start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { alertBox("This browser can't use a microphone."); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
      stream = s;
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
      an = ac.createAnalyser(); an.fftSize = 1024; data = new Uint8Array(an.fftSize);
      ac.createMediaStreamSource(s).connect(an);
      an._ac = ac;
      open();
    }).catch(function () { alertBox("The microphone is blocked. Allow it in the browser's address bar, then try again."); });
  }

  function alertBox(msg) {
    var p = document.createElement("div"); p.className = "nm nm-msg"; p.textContent = msg;
    (document.querySelector(".ls-pres:not([hidden])") || document.body).appendChild(p);
    setTimeout(function () { p.remove(); }, 4000);
  }

  function open() {
    box = document.createElement("div"); box.className = "nm"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "Quiet meter");
    box.innerHTML = '<canvas class="nm-cv" aria-hidden="true"></canvas>' +
      '<div class="nm-side"><p class="nm-say">Quiet please</p>' +
      '<div class="nm-bar"><i></i><b title="Drag to set the limit"></b></div>' +
      '<label class="nm-lim">Limit <input type="range" min="10" max="90" value="' + limit + '" aria-label="Noise limit"></label>' +
      '<p class="nm-count">Too loud: <b>0</b></p></div>' +
      '<button type="button" class="stepbtn nm-x" aria-label="Turn off the quiet meter">' + MIC + '<span>Off</span></button>';
    place();
    cv = box.querySelector("canvas"); ctx = cv.getContext("2d");
    box.querySelector(".nm-x").addEventListener("click", stop);
    box.querySelector("input").addEventListener("input", function () { limit = +this.value; try { localStorage.setItem("mbz-quiet-limit", limit); } catch (e) {} });
    balls = []; for (var i = 0; i < 34; i++) balls.push({ x: Math.random(), y: 0, vy: 0, r: 0.5 + Math.random() * 0.5, c: COLS[i % COLS.length] });
    over = 0; btn && btn.classList.add("on");
    var pr = document.querySelector(".ls-pres"); if (pr) pr.classList.add("nm-on");
    setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 60);
    loop();
  }

  function place() {
    var pr = document.querySelector(".ls-pres:not([hidden])"), bar = pr && pr.querySelector(".pr-bar");
    if (bar) { if (box.parentNode !== pr || box.nextSibling !== bar) pr.insertBefore(box, bar); box.classList.add("nm-in"); }
    else if (box.parentNode !== document.body) { document.body.appendChild(box); box.classList.remove("nm-in"); }
  }

  function stop() {
    cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    if (an && an._ac) an._ac.close();
    if (box) box.remove();
    box = null; stream = null; an = null;
    btn && btn.classList.remove("on");
    var pr = document.querySelector(".ls-pres"); if (pr) pr.classList.remove("nm-on", "nm-alarm");
    setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 60);
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!box) return;
    // follow the Present box in and out of full screen
    place();
    an.getByteTimeDomainData(data);
    var sum = 0; for (var i = 0; i < data.length; i++) { var v = (data[i] - 128) / 128; sum += v * v; }
    var rms = Math.sqrt(sum / data.length);
    var lv = Math.min(100, Math.max(0, (20 * Math.log10(rms + 1e-6) + 60) * 1.8));   // about -60 dB = 0, -5 dB = 100
    level += (lv - level) * (lv > level ? 0.35 : 0.08);
    var now = Date.now();
    if (level > limit) { if (!overSince) overSince = now; if (!loud && now - overSince > 1200) { loud = true; over++; } }
    else { overSince = 0; if (loud && level < limit - 6) loud = false; }
    box.classList.toggle("nm-loud", loud);
    var prl = document.querySelector(".ls-pres"); if (prl) prl.classList.toggle("nm-alarm", loud);
    box.querySelector(".nm-say").innerHTML = loud ? "Too loud!" : level > limit * 0.75 ? "Getting louder..." : "Nice and quiet";
    box.setAttribute("data-st", loud ? "loud" : level > limit * 0.75 ? "warn" : "ok");
    box.querySelector(".nm-bar i").style.width = level + "%";
    box.querySelector(".nm-bar b").style.left = limit + "%";
    box.querySelector(".nm-count b").textContent = over;
    draw();
  }

  function draw() {
    var w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    var R = Math.max(9, Math.min(22, h / 6)), push = level / 100, i, j;
    balls.forEach(function (b) {
      if (b.px == null) { b.px = 20 + b.x * (w - 40); b.py = h - R; b.vx = (Math.random() - .5) * 2; b.vy = 0; }
      b.rad = R * (0.65 + b.r * 0.45);
      b.vy += 0.5;                                     // gravity (screen y goes down)
      if (b.py >= h - b.rad - 0.5 && push > 0.05 && Math.random() < 0.25) { b.vy = -push * (4 + Math.random() * 9) * (h / 110); b.vx += (Math.random() - .5) * push * 3; }
      b.vx *= 0.99; b.px += b.vx; b.py += b.vy;
      if (b.py > h - b.rad) { b.py = h - b.rad; b.vy *= -0.35; if (Math.abs(b.vy) < 0.6) b.vy = 0; }
      if (b.py < b.rad) { b.py = b.rad; b.vy = Math.abs(b.vy) * 0.5; }
      if (b.px < b.rad) { b.px = b.rad; b.vx = Math.abs(b.vx) * 0.8; }
      if (b.px > w - b.rad) { b.px = w - b.rad; b.vx = -Math.abs(b.vx) * 0.8; }
    });
    for (i = 0; i < balls.length; i++) for (j = i + 1; j < balls.length; j++) {   // balls bump into each other
      var A = balls[i], B = balls[j], dx = B.px - A.px, dy = B.py - A.py, d = Math.sqrt(dx * dx + dy * dy) || 0.01, m = A.rad + B.rad;
      if (d < m) {
        var nx = dx / d, ny = dy / d, ov = (m - d) / 2;
        A.px -= nx * ov; A.py -= ny * ov; B.px += nx * ov; B.py += ny * ov;
        var rv = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (rv < 0) { var k = -rv * 0.9; A.vx -= nx * k / 2; A.vy -= ny * k / 2; B.vx += nx * k / 2; B.vy += ny * k / 2; }
      }
    }
    balls.forEach(function (b) {
      ctx.beginPath(); ctx.arc(b.px, Math.min(b.py, h - b.rad), b.rad, 0, Math.PI * 2);
      ctx.fillStyle = loud ? "#d0453b" : b.c; ctx.fill();
    });
  }

  // glow on silent slides (exam questions and tasks) to suggest the meter
  setInterval(function () {
    addButton();
    if (!btn) return;
    var s = document.querySelector(".ls-pres:not([hidden]) .ls-stage > .ls-s");
    btn.classList.toggle("nm-hint", !!s && !box && (s.classList.contains("fl-a-exam") || s.classList.contains("fl-task")));
    btn.hidden = !document.querySelector(".ls-pres:not([hidden])") && !box;
  }, 500);
})();
