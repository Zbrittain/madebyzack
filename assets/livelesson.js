/* Live lessons (Zack, 2026-12-11). A full lesson hosted like a game: backend/api/lesson.mjs.
   Teacher, on the lesson page: Host live (setup, then the lobby with the code), then Present as usual: the slide and the
   stage timer go to every pupil. A slim live bar has Control panel (opens in a second tab: ?panel=CODE), Reveal answers
   and End. The control panel also works as a phone remote (Back / Next reach the Present tab in the same browser).
   Pupils join at /play/ with the code (the shared game lobby), then land here with ?live=CODE: only the current slide,
   full screen, the teacher's timer, Gems for activities that mark themselves, "I'm stuck", and the help the teacher
   switched on for them. */
(function () {
  var root = document.getElementById("ls");
  if (!root) return;
  var API = String(root.getAttribute("data-api") || "").replace(/\/+$/, "");
  if (!API) return;
  var slug = root.getAttribute("data-slug") || "", title = root.getAttribute("data-title") || "Lesson";
  var ST = []; try { ST = JSON.parse(root.getAttribute("data-stages") || "[]"); } catch (e) {}
  var Q = new URLSearchParams(location.search), LIVE = Q.get("live"), PANEL = Q.get("panel");
  var slides = Array.prototype.slice.call(root.querySelectorAll(".ls-s"));
  var I = {
    live: '<path d="M3 12h4l3-7 4 14 3-7h4"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.9 2.6 2.6 3 5.2"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M8 5l11 7-11 7z"/>',
    gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    speak: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>', dl: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
    s: '<path d="M4 6h16M4 12h10M4 18h7"/>', w: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
    e: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
    r: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>', t: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 2h6M4 4l16 18"/>'
  };
  function ico(d, c) { return '<svg class="ico' + (c ? " " + c : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function teacher() { return document.documentElement.classList.contains("is-teacher"); }
  // the same token as the games: signed-in, or this browser's guest (the host keeps its own guest token)
  function token(host) { return load("mbz-session", null) || load(host ? "mbz-host-guest" : "mbz-guest", null); }
  function call(path, body, host) {
    var h = { "content-type": "application/json" }, t = token(host);
    if (t) h.authorization = "Bearer " + t;
    return fetch(API + path, { method: "POST", headers: h, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); })
      .catch(function () { return { _status: 0, error: "offline" }; });
  }
  function fmt(t) { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
  function secsLeft(s, off) { return s.paused ? s.left : Math.max(0, (s.ends - (Date.now() + off)) / 1000); }
  var HELP = [["s", "Sentence starters"], ["w", "Word bank"], ["e", "EAL key words"], ["r", "Read aloud"], ["t", "Hide timer"]];
  function face(look) { return window.MBZA && MBZA.svg ? MBZA.svg(MBZA.CROP.head, look, "fl-face") : ""; }

  if (LIVE && /^\d{6}$/.test(LIVE)) return pupil(LIVE);
  if (PANEL && /^\d{6}$/.test(PANEL) && teacher()) return panel(PANEL);
  if (teacher()) hostButton();

  // ======================================================== teacher: host
  function hostButton() {
    var bar = document.querySelector(".ls-bar");
    if (!bar) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "stepbtn fl-hostbtn"; b.innerHTML = ico(I.live) + "<span>Host live</span>";
    var pr0 = bar.querySelector(".stepbtn.main"); bar.insertBefore(b, pr0 ? pr0.nextSibling : bar.firstChild);   // second, after Present
    b.addEventListener("click", setup);
    var was = null; try { was = JSON.parse(sessionStorage.getItem("mbz-fl-live-" + slug)); } catch (e) {}
    if (was && was.code) liveBar(was.code);
    if (Q.get("host") === "1") setup();
  }
  function setup() {
    var o = load("mbz-fl-host", { pace: "teacher", full: true, timer: true, gems: true });
    var tier = load("mbz-fl-tier-" + slug, 2);
    var box = document.createElement("div");
    box.className = "fl-host"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Host this lesson live");
    function card(name, val, on, icon, head, text, off) {
      return '<button type="button" class="fl-hc' + (off ? " off" : "") + '" data-k="' + name + '" data-v="' + val + '" aria-pressed="' + !!on + '"' + (off ? " disabled" : "") + ">" + ico(icon) + "<b>" + head + "</b><span>" + text + "</span></button>";
    }
    function sw(k, label, info) {
      return '<label class="fl-sw"><input type="checkbox" data-o="' + k + '"' + (o[k] ? " checked" : "") + "><i></i><span>" + label + '</span><button type="button" class="fl-info" aria-label="What is this?" data-info="' + esc(info) + '">i</button></label>';
    }
    box.innerHTML = '<div class="fl-hin"><div class="fl-hhead">' + ico(I.live, "lg") + '<div><p class="muted">' + esc(title) + '</p><h2>Host this lesson live</h2></div>' +
      '<button type="button" class="stepbtn fl-hx">' + ico(I.x) + "<span>Cancel</span></button></div>" +
      '<div class="fl-hgrid"><section><h3><b>1</b>How do pupils join?</h3><div class="fl-hcs">' +
      card("join", "code", true, I.users, "Code + nickname", "Like the games. Nothing is saved after the lesson.") +
      card("join", "named", false, I.star, "Signed-in pupils", "Off for now, until the school agrees.", true) + "</div></section>" +
      '<section><h3><b>2</b>Who sets the pace?</h3><div class="fl-hcs">' +
      card("pace", "teacher", o.pace !== "self", I.live, "Teacher led", "Pupils' screens follow your slide.") +
      card("pace", "self", o.pace === "self", I.right, "Pupil pace", "Pupils move through the slides you have reached.") + "</div></section>" +
      '<section><h3><b>3</b>Level for this class</h3><div class="fl-hcs fl-h3">' +
      [[1, "Bronze", "More help"], [2, "Silver", "The core lesson"], [3, "Gold", "Hardest tasks"]].map(function (t) {
        return '<button type="button" class="fl-hc fl-lv' + t[0] + '" data-k="tier" data-v="' + t[0] + '" aria-pressed="' + (tier === t[0]) + '">' + ico(I.star) + "<b>" + t[1] + "</b><span>" + t[2] + "</span></button>";
      }).join("") + "</div></section>" +
      '<section><h3><b>4</b>Options</h3>' +
      sw("full", "Stay in full screen", "Pupils join in full screen. If they leave it, you are told on the control panel and they lose 5 Gems.") +
      sw("timer", "Timer on pupils' screens", "Your stage timer shows on every pupil's screen. You can still hide it for one pupil (the T switch).") +
      sw("gems", "Gems for activities", "Pupils earn Gems for activities that mark themselves. At the end, signed-in pupils turn them into Brittcoins.") +
      '<p class="fl-infobox" hidden></p></section></div>' +
      '<div class="fl-hfoot"><span class="muted">Model answers stay hidden until you press Reveal answers.</span><button type="button" class="stepbtn main fl-hgo">' + ico(I.play) + "<span>Get the join code</span></button></div></div>";
    document.body.appendChild(box);
    document.documentElement.classList.add("fl-hosting");
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.classList.contains("fl-hx")) { box.remove(); document.documentElement.classList.remove("fl-hosting"); return; }
      if (b.classList.contains("fl-info")) { ev.preventDefault(); var ib = box.querySelector(".fl-infobox"); ib.textContent = b.getAttribute("data-info"); ib.hidden = false; return; }
      if (b.hasAttribute("data-k")) { box.querySelectorAll('[data-k="' + b.getAttribute("data-k") + '"]').forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); return; }
      if (b.classList.contains("fl-hgo")) start();
    });
    function start() {
      var pick = function (k) { var b = box.querySelector('[data-k="' + k + '"][aria-pressed="true"]'); return b ? b.getAttribute("data-v") : null; };
      box.querySelectorAll("[data-o]").forEach(function (c) { o[c.getAttribute("data-o")] = c.checked; });
      o.pace = pick("pace") || "teacher"; save("mbz-fl-host", o);
      var t = +(pick("tier") || 2); save("mbz-fl-tier-" + slug, t);
      var tb = document.querySelector('.fl-tier-b[data-tier="' + t + '"]'); if (tb) tb.click();
      var go = box.querySelector(".fl-hgo"); go.disabled = true;
      call("/game/create", { mode: "lesson", names: "random", guard: { full: o.full }, settings: { url: location.pathname, title: title, pace: o.pace, tier: t, full: o.full, timer: o.timer, gems: o.gems, slides: slides.length } }, true)
        .then(function (r) {
          go.disabled = false;
          if (!r.code) { box.querySelector(".fl-hfoot .muted").textContent = r._status === 401 ? "Please sign in as a teacher first." : "Couldn't start the lesson. Please try again."; return; }
          lobby(box, r.code);
        });
    }
  }
  function lobby(box, code) {
    var link = "https://madebyzack.co.uk/play/?code=" + code;
    box.querySelector(".fl-hin").innerHTML = '<div class="fl-hhead">' + ico(I.live, "lg") + '<div><p class="muted">' + esc(title) + '</p><h2>Pupils, join now</h2></div>' +
      '<button type="button" class="stepbtn fl-hx">' + ico(I.x) + "<span>Cancel</span></button></div>" +
      '<div class="fl-lob"><div class="fl-code"><p>Go to <b>MadeByZack.co.uk/play</b> and type</p><p class="fl-jcode">' + code.slice(0, 3) + " " + code.slice(3) + "</p>" +
      (window.MBZQR ? '<div class="fl-qr">' + MBZQR(link) + "<span>or scan</span></div>" : "") + "</div>" +
      '<div class="fl-who"><p><b class="fl-n">0</b> joined</p><ul class="fl-names"></ul></div></div>' +
      '<div class="fl-tell"></div><div class="fl-hfoot"><span class="muted">Pupils pick a character while they wait.</span><button type="button" class="stepbtn main fl-hstart">' + ico(I.play) + "<span>Start the lesson</span></button></div>";
    if (window.MBZA && MBZA.tellClass) MBZA.tellClass(box.querySelector(".fl-tell"), code, title);
    var poll = setInterval(function () {
      if (!document.body.contains(box)) return clearInterval(poll);
      call("/game/state", { code: code }, true).then(function (s) {
        if (!s.names) return;
        box.querySelector(".fl-n").textContent = s.names.length;
        // redraw only when someone joins, leaves or changes character: rewriting the list every poll replayed the pop-in animation, so names flashed
        var ul = box.querySelector(".fl-names"), have = {};
        Array.prototype.forEach.call(ul.children, function (li) { have[li.getAttribute("data-k")] = li; });
        var want = s.names.map(function (n) { return { k: n.nick + "|" + JSON.stringify(n.look || ""), n: n }; });
        want.forEach(function (w, i) {
          var li = have[w.k];
          if (!li) { li = document.createElement("li"); li.setAttribute("data-k", w.k); li.innerHTML = face(w.n.look) + "<span>" + esc(w.n.nick) + "</span>"; }
          delete have[w.k];
          if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
        });
        Object.keys(have).forEach(function (k) { have[k].remove(); });
      });
    }, 1500);
    box.onclick = null;
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.classList.contains("fl-hx")) { call("/game/end", { code: code }, true); if (window.MBZA && MBZA.tellEnd) MBZA.tellEnd(code); clearInterval(poll); box.remove(); document.documentElement.classList.remove("fl-hosting"); }
      if (b.classList.contains("fl-hstart")) {
        call("/game/next", { code: code }, true).then(function () {
          clearInterval(poll); box.remove(); document.documentElement.classList.remove("fl-hosting");
          try { sessionStorage.setItem("mbz-fl-live-" + slug, JSON.stringify({ code: code })); } catch (e) {}
          liveBar(code);
          var pr = Array.prototype.filter.call(document.querySelectorAll(".ls-bar .stepbtn"), function (x) { return /Present/.test(x.textContent); })[0];
          if (pr) pr.click();
        });
      }
    }, true);
  }
  // While live: send the slide on the board and the stage timer to the pupils; a slim bar with the code and controls
  function liveBar(code) {
    var bar = document.createElement("div");
    bar.className = "fl-livebar";
    bar.innerHTML = '<span class="fl-lv-dot"></span><b>Live</b><span class="fl-lv-code" title="Join code">' + code + '</span><span class="fl-lv-n">' + ico(I.users) + '<i>0</i></span><span class="fl-lv-stuck" hidden></span>' +
      // icon buttons; what each one does pops up in a bubble on hover or keyboard focus (Zack 2026-12-12: the long bar was messy)
      '<button type="button" class="stepbtn fl-ib fl-lv-panel" aria-label="Control panel" data-tip="Control panel: opens in a new tab with every pupil\'s progress">' + ico(I.panel) + "<span>Control panel</span></button>" +
      '<button type="button" class="stepbtn fl-ib fl-lv-rev" aria-label="Reveal answers" data-tip="Reveal answers: shows this slide\'s answers on pupils\' screens">' + ico(I.eye) + "<span>Reveal answers</span></button>" +
      '<button type="button" class="stepbtn fl-ib fl-lv-end" aria-label="End the lesson" data-tip="End the lesson for everyone (click twice)">' + ico(I.x) + "<span>End</span></button>";
    document.body.appendChild(bar);
    var sent = { slide: -1, st: -1 }, home = null;
    // Live results on the board (Zack 2026-12-12): on an activity slide in Present, how many pupils have checked it,
    // how many items were right, and the most missed item. Never any names.
    var RES = {}, RESN = 0;
    function drawRes() {
      var mid = document.querySelector(".ls-pres:not([hidden]) .pr-midb"); if (!mid) return;
      var el = mid.querySelector(".fl-lres");
      if (!el) { el = document.createElement("span"); el.className = "fl-lres"; el.setAttribute("aria-live", "polite"); mid.insertBefore(el, mid.firstChild); }
      var r = RES[onSlide()];
      el.hidden = !r;
      if (!r) return;
      el.innerHTML = "<b>" + r.d + " of " + RESN + "</b> done<i></i><b>" + Math.round(100 * r.r / Math.max(1, r.n)) + "%</b> right" +
        (r.m ? "<i></i>Most missed: <b>" + esc(r.m[0]) + "</b>" : "");
    }
    document.addEventListener("mbz-slide", function () { setTimeout(drawRes, 0); }, true);
    function onSlide() { var s = document.querySelector(".ls-pres:not([hidden]) .ls-stage > .ls-s"); return s ? +s.getAttribute("data-no") - 1 : -1; }
    setInterval(function () {
      // the bar lives inside the Present box while presenting (full screen only shows that box)
      var pres = document.querySelector(".ls-pres:not([hidden])"), h = pres || document.body;
      if (bar.parentNode !== h) h.appendChild(bar);
      var i = onSlide();
      if (i < 0 || i === sent.slide) return;
      var sec = slides[i], st = sec && sec.getAttribute("data-st"), body = { code: code, slide: i };
      if (st != null && +st !== sent.st) { var len = load("mbz-fl-len", 0) === 1 ? 1 : 0; body.st = +st; body.mins = ST[+st] ? ST[+st].m[len] : 3; sent.st = +st; }
      sent.slide = i;
      call("/game/lesson/go", body, true);
    }, 400);
    // the teacher's own timer buttons (fullesson.js) also change every pupil's timer
    document.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest(".fl-timer button");
      if (!b) return;
      setTimeout(function () {
        if (b.classList.contains("fl-t1")) call("/game/lesson/time", { code: code, add: 1 }, true);
        else if (b.classList.contains("fl-tm1")) call("/game/lesson/time", { code: code, sub: 1 }, true);
        else if (b.classList.contains("fl-tp")) call("/game/lesson/time", /Start/.test(b.getAttribute("aria-label")) ? { code: code, pause: 1 } : { code: code, play: 1 }, true);
      }, 30);
    });
    // Back / Next from the control panel or a phone in the same browser
    try { var bc = new BroadcastChannel("mbz-fl-" + code); bc.onmessage = function (m) {
      if (m.data && m.data.key) document.dispatchEvent(new KeyboardEvent("keydown", { key: m.data.key, bubbles: true }));
      if (m.data && m.data.end) endLesson();
    }; } catch (e) {}
    bar.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.classList.contains("fl-lv-panel")) window.open(location.pathname + "?panel=" + code, "mbz-panel-" + code);
      if (b.classList.contains("fl-lv-rev")) { var i = onSlide(); if (i < 0) i = sent.slide; call("/game/lesson/reveal", { code: code, slide: Math.max(0, i) }, true); b.classList.add("fl-did"); setTimeout(function () { b.classList.remove("fl-did"); }, 1200); }
      if (b.classList.contains("fl-lv-end")) { if (!b.hasAttribute("data-sure")) { b.setAttribute("data-sure", "1"); if (window.mbzSure) mbzSure(b); else b.lastChild.textContent = "Click again to end"; return; } endLesson(); }
    });
    function endLesson() {
      if (window.MBZA && MBZA.tellEnd) MBZA.tellEnd(code);
      call("/game/end", { code: code }, true).then(function () {
        try { sessionStorage.removeItem("mbz-fl-live-" + slug); } catch (e) {}
        bar.remove();
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        call("/game/state", { code: code }, true).then(function (s) { endScreen(s, true); });
      });
    }
    var tick = setInterval(function () {
      call("/game/state", { code: code }, true).then(function (s) {
        if (s.phase === "done") { clearInterval(tick); bar.remove(); try { sessionStorage.removeItem("mbz-fl-live-" + slug); } catch (e) {} return; }
        if (!s.board) return;
        bar.querySelector(".fl-lv-n i").textContent = s.board.length;
        RES = s.res || {}; RESN = s.board.length; drawRes();
        var st = s.board.filter(function (p) { return p.stuck; }).length, el = bar.querySelector(".fl-lv-stuck");
        el.hidden = !st; el.textContent = st + " stuck";
      });
    }, 3000);
  }

  // ======================================================== teacher: control panel (second tab or phone)
  function panel(code) {
    document.documentElement.classList.add("fl-panelmode");
    var box = document.createElement("div");
    box.className = "fl-panel";
    box.innerHTML = '<div class="fl-pnow"><div><p class="muted fl-pst">Starting...</p><p class="fl-ptime">0:00</p></div><div class="fl-pchips"></div>' +
      '<div class="fl-pbtns">' +
      '<button type="button" class="stepbtn" data-a="ArrowLeft" title="Back">' + ico(I.left) + "<span>Back</span></button>" +
      '<button type="button" class="stepbtn fl-gold" data-a="add" title="Add a minute">' + ico(I.plus) + "<span>1 min</span></button>" +
      '<button type="button" class="stepbtn" data-a="pause" title="Pause or play">' + ico(I.pause) + "<span>Pause</span></button>" +
      '<button type="button" class="stepbtn" data-a="reveal" title="Reveal answers">' + ico(I.eye) + "<span>Reveal</span></button>" +
      '<button type="button" class="stepbtn main" data-a="ArrowRight" title="Next">' + ico(I.right) + "<span>Next</span></button></div></div>" +
      '<div class="fl-ptabs" role="group"><button type="button" data-tab="live" aria-pressed="true">' + ico(I.users) + 'Pupils</button><button type="button" data-tab="mark" aria-pressed="false">' + ico(I.star) + 'Marking</button></div>' +
      '<div class="fl-tab-live"><p class="fl-pkey">' + HELP.map(function (h) { return '<span class="fl-hf fl-hf-' + h[0] + '">' + ico(I[h[0]]) + h[1] + "</span>"; }).join("") + '<span class="muted">Tap to switch help on or off for a pupil.</span></p>' +
      '<div class="fl-pgrid"></div></div><div class="fl-tab-mark" hidden></div>';
    var main = document.querySelector("main") || document.body;
    main.insertBefore(box, main.firstChild);
    var bc = null; try { bc = new BroadcastChannel("mbz-fl-" + code); } catch (e) {}
    var S = null, off = 0;
    function draw() {
      if (!S) return;
      var st = ST[S.st], left = secsLeft(S, off);
      box.querySelector(".fl-pst").textContent = S.phase === "done" ? "The lesson has ended" : "Slide " + (S.slide + 1) + (st ? " · " + st.n : "");
      box.querySelector(".fl-ptime").textContent = S.st < 0 ? "--:--" : fmt(left);
      box.querySelector('[data-a="pause"]').innerHTML = S.paused ? ico(I.play) + "<span>Play</span>" : ico(I.pause) + "<span>Pause</span>";
    }
    function refresh() {
      call("/game/state", { code: code }, true).then(function (s) {
        if (!s.board) { box.querySelector(".fl-pst").textContent = s._status === 403 || s._status === 401 ? "Open this on the computer that is hosting the lesson." : "Can't find that lesson."; return; }
        S = s; off = s.now - Date.now();
        var b = s.board, done = b.filter(function (p) { return p.at >= s.slide && p.acts; }).length, stuck = b.filter(function (p) { return p.stuck; }), gone = b.filter(function (p) { return p.left; });
        box.querySelector(".fl-pchips").innerHTML = '<span class="fl-chip">' + ico(I.users) + b.length + " in</span>" + (stuck.length ? '<span class="fl-chip bad">' + ico(I.help) + stuck.length + " stuck</span>" : "") +
          (gone.length ? '<span class="fl-chip warn">' + ico(I.x) + gone.length + " left the page</span>" : "") + '<span class="fl-chip">Code ' + code + "</span>";
        box.querySelector(".fl-pgrid").innerHTML = b.sort(function (x, y) { return (y.stuck - x.stuck) || (y.left - x.left) || x.nick.localeCompare(y.nick); }).map(function (p) {
          var cls = p.stuck ? "stuck" : p.left ? "gone" : p.at > s.slide ? "ahead" : "";
          return '<div class="fl-pp ' + cls + '" data-pid="' + esc(p.pid) + '">' + face(p.look) + '<div class="fl-ppt"><b>' + esc(p.nick) + "</b><span>" +
            (p.stuck ? "Stuck" : p.left ? "Left the page ×" + p.left : p.acts ? p.right + "/" + p.n + " right" : "Working") + " · " + ico(I.gem, "gem") + p.gems + "</span></div>" +
            '<div class="fl-pph">' + HELP.map(function (h) { var on = p.help.indexOf(h[0]) >= 0; return '<button type="button" class="fl-hf fl-hf-' + h[0] + '" data-h="' + h[0] + '" aria-pressed="' + on + '" title="' + h[1] + '">' + ico(I[h[0]]) + "</button>"; }).join("") + "</div></div>";
        }).join("") || '<p class="muted">Nobody has joined yet.</p>';
        draw();
      });
    }
    refresh(); setInterval(function () { if (!box.querySelector(".fl-tab-live").hidden) refresh(); else { call("/game/state", { code: code }, true).then(function (s) { if (s.board) { S = s; off = s.now - Date.now(); } }); } }, 2500); setInterval(draw, 500);
    setInterval(function () { if (!box.querySelector(".fl-tab-mark").hidden && !box.querySelector(".fl-mc2:hover")) loadMarks(); }, 6000);
    // ---- marking: one question at a time for the whole class, with a suggested mark from the key words
    var QS = [];
    slides.forEach(function (sec, i) {
      sec.querySelectorAll(".ls-lines").forEach(function (l, q) {
        var item = l.closest(".fl-q"), qt, model, m;
        if (item) { qt = (item.querySelector("p") || {}).textContent; model = (item.querySelector(".fl-ans") || {}).textContent || ""; m = Math.max(1, Math.min(4, +l.getAttribute("data-n") || 2)); }
        else { var bx = l.closest(".fl-act") || sec; qt = (bx.querySelector(".fl-eq") || {}).textContent; model = Array.prototype.map.call(bx.querySelectorAll(".fl-ms li"), function (x) { return x.textContent; }).join(" "); m = Math.max(1, sec.querySelectorAll(".fl-sc").length - 1); }
        QS.push({ key: i + "." + q, slide: i, q: (qt || "").trim(), model: model.trim(), m: m, part: sec.getAttribute("data-part") || "" });
      });
    });
    var STOP = " that this with from have they their them then than when what which will would there these those because about into your also only some more most such very just been were each other where while ";
    function kw(t) { var o = {}; (t.toLowerCase().match(/[a-z][a-z-]{3,}/g) || []).forEach(function (w) { if (STOP.indexOf(" " + w + " ") < 0) o[w.replace(/s$/, "")] = 1; }); return Object.keys(o); }
    function suggest(q, ans) {
      if (!ans || ans.trim().length < 3) return 0;
      var k = kw(q.model), a = " " + ans.toLowerCase() + " ", hit = k.filter(function (w) { return a.indexOf(w) >= 0; }).length;
      return Math.min(q.m, Math.round(q.m * Math.min(1, hit / Math.max(2, k.length * 0.35))));
    }
    var MK = { at: null, data: null };
    var COMMENTS = ["Well done", "Add more detail", "Use the key words", "Explain why", "See me"];
    function drawMark() {
      var t = box.querySelector(".fl-tab-mark"), d = MK.data || [];
      var counts = {}; d.forEach(function (p) { Object.keys(p.ans).forEach(function (k) { if (p.ans[k].trim()) counts[k] = (counts[k] || 0) + 1; }); });
      var list = QS.filter(function (q) { return counts[q.key]; });
      if (!list.length) { t.innerHTML = '<p class="muted">No written answers yet. They appear here as pupils type.</p>'; return; }
      if (!MK.at || !counts[MK.at]) MK.at = list[0].key;
      var q = QS.filter(function (x) { return x.key === MK.at; })[0];
      t.innerHTML = '<div class="fl-mq">' + list.map(function (x, i) {
        var done = d.filter(function (p) { return p.ans[x.key] && p.marks[x.key]; }).length;
        return '<button type="button" data-q="' + x.key + '" aria-pressed="' + (x.key === MK.at) + '"><b>Q' + (i + 1) + "</b><span>" + esc(x.q.slice(0, 60)) + "</span><i>" + done + "/" + counts[x.key] + " marked</i></button>";
      }).join("") + "</div>" +
        '<div class="fl-mbody"><div class="fl-mhead"><p class="muted">' + esc(q.part) + '</p><h3>' + esc(q.q) + ' <span class="fl-mm">[' + q.m + "]</span></h3>" +
        '<p class="fl-model">' + ico(I.eye) + "<span><b>Model answer:</b> " + esc(q.model) + "</span></p></div>" +
        '<div class="fl-mcards">' + d.filter(function (p) { return p.ans[q.key] && p.ans[q.key].trim(); }).map(function (p) {
          var got = p.marks[q.key], sg = suggest(q, p.ans[q.key]), btns = "";
          for (var n = 0; n <= q.m; n++) btns += '<button type="button" class="fl-mb' + (n === sg ? " sg" : "") + '" data-m="' + n + '" aria-pressed="' + !!(got && got[0] === n) + '">' + n + "</button>";
          return '<div class="fl-mc2' + (got ? " done" : "") + '" data-pid="' + esc(p.pid) + '"><div class="fl-mwho">' + face(p.look) + "<b>" + esc(p.nick) + '</b><span class="fl-sg">Suggested ' + sg + "</span></div>" +
            '<p class="fl-mans">' + esc(p.ans[q.key]) + '</p><div class="fl-mbs">' + btns + '</div><div class="fl-mcs">' + COMMENTS.map(function (c) {
              return '<button type="button" class="fl-mcm" aria-pressed="' + !!(got && got[1] === c) + '">' + c + "</button>"; }).join("") + "</div></div>";
        }).join("") + "</div></div>";
    }
    function loadMarks() { call("/game/lesson/answers", { code: code }, true).then(function (r) { if (r.pupils) { MK.data = r.pupils; drawMark(); } }); }
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-tab")) {
        box.querySelectorAll("[data-tab]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        var mk = b.getAttribute("data-tab") === "mark"; box.querySelector(".fl-tab-live").hidden = mk; box.querySelector(".fl-tab-mark").hidden = !mk;
        if (mk) loadMarks(); return;
      }
      if (b.hasAttribute("data-q")) { MK.at = b.getAttribute("data-q"); drawMark(); return; }
      var card = b.closest(".fl-mc2");
      if (card && (b.classList.contains("fl-mb") || b.classList.contains("fl-mcm"))) {
        var pid = card.getAttribute("data-pid"), p = MK.data.filter(function (x) { return x.pid === pid; })[0], cur = p.marks[MK.at] || [null, ""];
        if (b.classList.contains("fl-mb")) cur = [+b.getAttribute("data-m"), cur[1]];
        else cur = [cur[0] == null ? suggest(QS.filter(function (x) { return x.key === MK.at; })[0], p.ans[MK.at]) : cur[0], cur[1] === b.textContent ? "" : b.textContent];
        p.marks[MK.at] = cur; drawMark();
        call("/game/lesson/mark", { code: code, pid: pid, key: MK.at, m: cur[0], c: cur[1] }, true);
        return;
      }
      var a = b.getAttribute("data-a");
      if (a === "ArrowLeft" || a === "ArrowRight") { if (bc) bc.postMessage({ key: a }); }
      else if (a === "add") call("/game/lesson/time", { code: code, add: 1 }, true).then(refresh);
      else if (a === "pause") call("/game/lesson/time", S && S.paused ? { code: code, play: 1 } : { code: code, pause: 1 }, true).then(refresh);
      else if (a === "reveal" && S) call("/game/lesson/reveal", { code: code, slide: S.slide }, true);
      else if (b.hasAttribute("data-h")) {
        var pp = b.closest(".fl-pp"), on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
        var help = Array.prototype.filter.call(pp.querySelectorAll("[data-h]"), function (x) { return x.getAttribute("aria-pressed") === "true"; }).map(function (x) { return x.getAttribute("data-h"); }).join("");
        call("/game/lesson/help", { code: code, pid: pp.getAttribute("data-pid"), help: help }, true);
      }
    });
  }

  // ======================================================== pupils
  function pupil(code) {
    var H = document.documentElement;
    H.classList.add("fl-live");
    H.classList.remove("is-teacher");
    var top = document.createElement("div");
    top.className = "fl-ptop";
    top.innerHTML = '<span class="fl-pt">' + esc(title) + '</span><span class="fl-dots"></span>' +
      '<span class="fl-gems" title="Gems">' + ico(I.gem) + "<b>0</b></span>" +
      '<span class="fl-ptimer" hidden>0:00</span>' +
      '<button type="button" class="stepbtn fl-say" hidden>' + ico(I.speak) + "<span>Read aloud</span></button>" +
      '<button type="button" class="stepbtn fl-stuckb" aria-pressed="false">' + ico(I.help) + "<span>I'm stuck</span></button>";
    var nav = document.createElement("div");
    nav.className = "fl-pnav"; nav.hidden = true;
    nav.innerHTML = '<button type="button" class="stepbtn fl-pb">' + ico(I.left) + '<span>Back</span></button><button type="button" class="stepbtn main fl-pn"><span>Next</span>' + ico(I.right) + "</button>";
    var gate = document.createElement("div");
    gate.className = "fl-gate";
    var words = document.createElement("div");
    words.className = "fl-words"; words.hidden = true;
    var kws = Array.prototype.map.call(root.querySelectorAll(".fl-kw"), function (k) { return [k.querySelector("h3").textContent.trim(), (k.querySelector("p") || {}).textContent || ""]; });
    var wrap = document.createElement("div"); wrap.className = "fl-pwrap";
    root.parentNode.insertBefore(wrap, root);
    wrap.appendChild(top); wrap.appendChild(root); wrap.appendChild(nav); wrap.appendChild(words); document.body.appendChild(gate);
    var S = null, off = 0, at = 0, mine = 0, helpWas = null, ended = false, inFull = false, warned = false;
    // written answers: a box to type in instead of the lines, saved as they type, marked on the teacher's marking screen
    slides.forEach(function (sec, i) {
      sec.querySelectorAll(".ls-lines").forEach(function (l, q) {
        var key = i + "." + q, ta = document.createElement("textarea"), mk = document.createElement("p"), t = null;
        ta.className = "fl-ta"; ta.rows = Math.max(2, Math.min(6, +l.getAttribute("data-n") || 3)); ta.placeholder = "Type your answer here"; ta.setAttribute("data-key", key);
        mk.className = "fl-mk2"; mk.hidden = true; mk.setAttribute("data-key", key);
        l.parentNode.insertBefore(ta, l); l.parentNode.insertBefore(mk, l); l.hidden = true;
        ta.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { call("/game/lesson/ans", { code: code, key: key, text: ta.value }); }, 1200); });
        ta.addEventListener("blur", function () { clearTimeout(t); call("/game/lesson/ans", { code: code, key: key, text: ta.value }); });
      });
    });

    function fullOn() { var f = wrap.requestFullscreen || wrap.webkitRequestFullscreen; if (f) { try { var p = f.call(wrap); if (p && p.catch) p.catch(function () {}); } catch (e) {} } }
    function showGate(kind) {
      gate.hidden = false;
      gate.innerHTML = kind === "back"
        ? '<div class="fl-gcard warn">' + ico(I.full, "lg") + "<h2>Come back to the lesson</h2><p>You left full screen. Your teacher has been told.</p>" + '<button type="button" class="stepbtn main fl-gfull">' + ico(I.full) + "<span>Back to the lesson</span></button></div>"
        : '<div class="fl-gcard">' + ico(I.live, "lg") + "<h2>" + esc(title) + "</h2><p>Your teacher is ready.</p>" + '<button type="button" class="stepbtn main fl-gfull">' + ico(I.full) + "<span>Join in full screen</span></button></div>";
    }
    gate.addEventListener("click", function (ev) { if (ev.target.closest(".fl-gfull")) { gate.hidden = true; if (S && S.settings.full) fullOn(); } });
    document.addEventListener("fullscreenchange", function () {
      if (document.fullscreenElement) { inFull = true; return; }
      if (inFull && !ended && S && S.settings.full) { inFull = false; call("/game/lesson/left", { code: code }); showGate("back"); }
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden && !ended && S && S.phase === "live") call("/game/lesson/left", { code: code }); });
    // right click is off in a live lesson (Zack: stop look-ups); the copy of the slide stays on screen
    document.addEventListener("contextmenu", function (ev) { if (!ended) ev.preventDefault(); });

    function apply() {
      var self = S.settings.pace === "self", max = S.slide;
      if (!self) at = S.slide; else at = Math.min(Math.max(at, 0), max);
      slides.forEach(function (s, i) { s.classList.toggle("fl-on", i === at); s.classList.toggle("fl-shownans", S.shown.indexOf(i) >= 0); });
      nav.hidden = !self;
      nav.querySelector(".fl-pb").disabled = at <= 0; nav.querySelector(".fl-pn").disabled = at >= max;
      top.querySelector(".fl-dots").innerHTML = slides.map(function (s, i) { return '<i class="' + (i < at ? "d" : i === at ? "n" : "") + '"></i>'; }).join("");
      if (at !== mine) { mine = at; call("/game/lesson/at", { code: code, slide: at, stuck: false }); stuck(false); window.scrollTo(0, 0); window.dispatchEvent(new Event("mbz-fit")); }
      var help = (S.me && S.me.help) || "";
      if (help !== helpWas) {
        helpWas = help;
        H.classList.toggle("fl-help-s", help.indexOf("s") >= 0);
        top.querySelector(".fl-say").hidden = help.indexOf("r") < 0;
        words.hidden = help.indexOf("w") < 0 && help.indexOf("e") < 0;
        words.innerHTML = "<b>" + (help.indexOf("e") >= 0 ? "Key words" : "Word bank") + ":</b> " + kws.map(function (k) { return "<span>" + esc(k[0]) + (help.indexOf("e") >= 0 ? " <small>" + esc(k[1]) + "</small>" : "") + "</span>"; }).join("");
        root.querySelectorAll(".fl-hint").forEach(function (h) { if (help.indexOf("s") >= 0) h.hidden = false; });
      }
      var hideT = !S.settings.timer || help.indexOf("t") >= 0 || S.st < 0;
      top.querySelector(".fl-ptimer").hidden = hideT;
      if (S.me) top.querySelector(".fl-gems b").textContent = S.me.gems;
      if (S.me && S.me.marks) root.querySelectorAll(".fl-mk2").forEach(function (m) {
        var v = S.me.marks[m.getAttribute("data-key")]; m.hidden = !v;
        if (v) m.innerHTML = ico(I.star) + "<b>Your teacher: " + v[0] + " mark" + (v[0] === 1 ? "" : "s") + "</b>" + (v[1] ? " · " + esc(v[1]) : "");
      });
      top.querySelector(".fl-gems").hidden = !S.settings.gems;
    }
    function timer() {
      if (!S || S.st < 0) return;
      var t = secsLeft(S, off), el = top.querySelector(".fl-ptimer");
      el.textContent = t > 0 ? fmt(t) : "Time!"; el.classList.toggle("low", t > 0 && t <= 30); el.classList.toggle("up", t <= 0);
    }
    function poll() {
      call("/game/state", { code: code }).then(function (s) {
        if (s._status === 410 || s.error === "removed") { ended = true; gate.hidden = false; gate.innerHTML = '<div class="fl-gcard warn"><h2>You were removed from this lesson</h2></div>'; return; }
        if (!s.phase) return;
        var first = !S; S = s; off = s.now - Date.now();
        if (s.phase === "lobby") { location.href = "/play/?code=" + code; return; }
        if (s.phase === "done") { ended = true; if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); endScreen(s, false); return; }
        if (!s.joined) { location.href = "/play/?code=" + code; return; }
        if (first) {
          var tb = document.querySelector('.fl-tier-b[data-tier="' + s.settings.tier + '"]'); if (tb) tb.click();
          showGate("join");
          if (s.settings.pace === "self") at = s.slide;
        }
        apply(); timer();
      });
    }
    poll(); var pt = setInterval(function () { if (ended) return clearInterval(pt); poll(); }, 1500); setInterval(timer, 500);
    function stuck(on) { var b = top.querySelector(".fl-stuckb"); b.setAttribute("aria-pressed", on); b.lastChild.textContent = on ? "Help is coming" : "I'm stuck"; }
    top.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.classList.contains("fl-stuckb")) { var on = b.getAttribute("aria-pressed") !== "true"; stuck(on); call("/game/lesson/at", { code: code, slide: at, stuck: on }); }
      if (b.classList.contains("fl-say") && window.speechSynthesis) {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance((slides[at].innerText || "").replace(/\s+/g, " ").slice(0, 1500)); u.lang = "en-GB"; u.rate = 0.95; speechSynthesis.speak(u);
      }
    });
    nav.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b || !S) return;
      at += b.classList.contains("fl-pn") ? 1 : -1; apply();
    });
    // Gems: the first Check on an activity (or the mark you give your exam answer) counts
    document.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest(".fl-chk, .fl-sc");
      if (!b || !S) return;
      var sec = b.closest(".ls-s"), i = slides.indexOf(sec);
      if (i < 0 || (S.me && S.me.done.indexOf(i) >= 0)) return;
      setTimeout(function () {
        var right, n;
        if (b.classList.contains("fl-sc")) { right = +b.textContent; n = sec.querySelectorAll(".fl-sc").length - 1; }
        else {
          var box = b.closest(".fl-act") || sec;   // the version of the activity this pupil's level shows
          var txt = (box.querySelector(".fl-res") || {}).textContent || "", m = txt.match(/(\d+) out of (\d+)/);
          n = box.querySelectorAll(".fl-gap, .fl-ml:not([hidden]), .fl-order li:not([hidden]), .fl-sl").length;
          right = m ? +m[1] : /All right/.test(txt) ? n : 0; if (m) n = +m[2];
        }
        // the items this pupil got wrong (the right answer for a gap, the item text otherwise), for the board's "most missed"
        var miss = [];
        if (!b.classList.contains("fl-sc")) (b.closest(".fl-act") || sec).querySelectorAll(".bad").forEach(function (x) {
          var t = x.getAttribute("data-a") || ((x.querySelector("span") || x).textContent || "");
          t = t.replace(/\s+/g, " ").trim().slice(0, 40); if (t && miss.indexOf(t) < 0 && miss.length < 8) miss.push(t);
        });
        call("/game/lesson/done", { code: code, slide: i, right: right, n: n, miss: miss }).then(function (r) {
          if (!r.ok) return;
          if (S.me) { S.me.done.push(i); S.me.gems = r.total; }
          top.querySelector(".fl-gems b").textContent = r.total;
          if (r.gems) { var f = document.createElement("span"); f.className = "fl-gemfly"; f.innerHTML = ico(I.gem) + "+" + r.gems; top.querySelector(".fl-gems").appendChild(f); setTimeout(function () { f.remove(); }, 1600); }
        });
      }, 60);
    });
  }

  // ======================================================== the end: no podium in lessons (Zack 2026-12-12, site check 33 + T6)
  // Board: the class result, how each activity went and the most missed items (never names). Pupil: only their own result.
  function endScreen(s, host) {
    var box = document.createElement("div");
    box.className = "fl-end" + (host ? " fl-endh" : "");
    var pct = function (r, n) { return Math.round(100 * r / Math.max(1, n)); };
    var body = "";
    if (host) {
      var all = s.top || [], res = s.res || {}, R = 0, N = 0, miss = [];
      all.forEach(function (p) { R += p.right; N += p.n; });
      var rows = Object.keys(res).map(Number).sort(function (x, y) { return x - y; }).map(function (k) {
        var r = res[k], sec = slides[k], h = sec && sec.querySelector("h2,h3"), nm = h ? h.textContent.trim() : "Slide " + (k + 1), p = pct(r.r, r.n);
        if (r.m) miss.push([r.m[0], r.m[1]]);
        return '<li><span class="fl-erow-n">' + esc(nm) + '</span><span class="fl-ebar" role="img" aria-label="' + p + '% right"><i style="width:' + p + '%"></i></span><b>' + p + "%</b>" +
          '<span class="fl-erow-d">' + r.d + " of " + all.length + " done</span></li>";
      }).join("");
      miss.sort(function (x, y) { return y[1] - x[1]; });
      var csv = "Name,Gems,Activities right,Activities out of,Written answer marks\n" + all.map(function (p) { return '"' + p.nick.replace(/"/g, "") + '",' + p.gems + "," + p.right + "," + p.n + "," + (p.marked || 0); }).join("\n");
      body = '<h2>' + ico(I.star) + "Lesson finished</h2>" +
        '<div class="fl-estats"><div><b>' + all.length + "</b><span>pupils joined</span></div><div><b>" + pct(R, N) + "%</b><span>answers right</span></div><div><b>" + R + " of " + N + "</b><span>activity answers</span></div></div>" +
        '<div class="fl-ecols"><section><h3>How each activity went</h3>' + (rows ? '<ul class="fl-erows">' + rows + "</ul>" : '<p class="muted">No activities were checked.</p>') + "</section>" +
        "<section><h3>Most missed</h3>" + (miss.length ? '<ol class="fl-emiss">' + miss.slice(0, 6).map(function (m) { return "<li><span>" + esc(m[0]) + "</span><b>" + m[1] + " missed</b></li>"; }).join("") + "</ol><p class=\"muted\">Go over these next lesson, or set them as homework.</p>" : '<p class="muted">Nothing was missed by more than one pupil.</p>') + "</section></div>" +
        '<div class="fl-ebtns"><a class="stepbtn main" download="' + esc(slug) + '-marks.csv" href="data:text/csv;charset=utf-8,' + encodeURIComponent(csv) + '">' + ico(I.dl) + "<span>Download marks</span></a>" +
        '<button type="button" class="stepbtn fl-endx">' + ico(I.x) + "<span>Close</span></button></div>";
    } else {
      var me = s.me || { gems: 0 }, pz = s.prize || {};
      body = (me.look ? '<div class="fl-eface">' + face(me.look) + "</div>" : "") + "<h2>Well done" + (me.nick ? ", " + esc(me.nick) : "") + "!</h2>" +
        '<div class="fl-estats">' + (me.n ? "<div><b>" + me.right + " of " + me.n + "</b><span>answers right</span></div>" : "") + "<div><b>" + ico(I.gem) + me.gems + "</b><span>Gems earned</span></div>" +
        (pz.coins ? "<div><b>" + (window.MBZA && MBZA.coin ? MBZA.coin() : "") + "+" + pz.coins + "</b><span>Brittcoins" + (pz.pb ? " (new best!)" : "") + "</span></div>" : "") + "</div>" +
        (pz.guest ? '<p class="muted">Signed-in pupils turn their Gems into Brittcoins.</p>' : "") +
        '<p class="muted">Only you can see this.</p><div class="fl-ebtns"><button type="button" class="stepbtn main fl-endx">' + ico(I.x) + "<span>Close</span></button></div>";
    }
    box.innerHTML = '<div class="fl-endin">' + body + "</div>";
    document.body.appendChild(box);
    box.querySelector(".fl-endx").addEventListener("click", function () { box.remove(); if (!host) location.href = "/"; });
  }
})();
