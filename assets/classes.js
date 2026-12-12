/* Sign-up (/join/), classes (/classes/) and teacher sign-up checks (/settings/). Zack, 2026-12-11.
   Tiles look like the host game picker: tinted picture panel, coloured label, title, chips; they lift on hover
   and the picture moves a little. API: backend/api/classes.mjs + /teacher/details + /admin/signups. */
(function () {
  var A = window.MBZA;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var user = function () { return A && A.load ? A.load("mbz-user") : null; };
  var signed = function () { return !!(A && A.load && A.load("mbz-session")); };
  var ART = {
    teacher: '<svg viewBox="0 0 300 150" aria-hidden="true"><rect x="62" y="22" width="150" height="92" rx="8" fill="#fff" stroke="#0c726d" stroke-width="4"/><path d="M84 46h60M84 62h40" stroke="#0c726d" stroke-width="5" stroke-linecap="round"/><g class="mv up"><rect x="160" y="70" width="12" height="30" rx="3" fill="#f2b632"/><rect x="178" y="56" width="12" height="44" rx="3" fill="#e0643a"/><rect x="142" y="82" width="12" height="18" rx="3" fill="#6b3fc4"/></g><path d="M110 114l-10 22M164 114l10 22" stroke="#0c726d" stroke-width="4" stroke-linecap="round"/><g class="mv tilt"><circle cx="238" cy="62" r="17" fill="#f6c7a1"/><path d="M221 58a17 17 0 0 1 34 0c-6-8-26-8-34 0z" fill="#5a3b2a"/><path d="M214 132c2-24 12-36 24-36s22 12 24 36z" fill="#0c726d"/></g><path class="sp" d="M232 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f2b632"/></svg>',
    student: '<svg viewBox="0 0 300 150" aria-hidden="true"><g class="mv up"><rect x="118" y="28" width="64" height="58" rx="14" fill="#f6c7a1"/><rect x="118" y="24" width="64" height="20" rx="10" fill="#6b3fc4"/><rect x="134" y="54" width="8" height="10" rx="2" fill="#1d1a24"/><rect x="158" y="54" width="8" height="10" rx="2" fill="#1d1a24"/><path d="M140 72q10 8 20 0" stroke="#1d1a24" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="126" y="88" width="48" height="40" rx="10" fill="#6b3fc4"/></g><g class="mv pop"><circle cx="222" cy="62" r="20" fill="#f2b632"/><path d="M214 62l6 6 11-12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><g class="mv pop"><circle cx="78" cy="96" r="15" fill="#3a6fc4"/><text x="78" y="102" text-anchor="middle" font-size="16" font-weight="700" fill="#fff" font-family="Lexend,sans-serif">+5</text></g><path class="sp" d="M88 34l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f2b632"/></svg>',
    over: '<svg viewBox="0 0 300 150" aria-hidden="true"><rect x="70" y="30" width="160" height="96" rx="12" fill="#fff" stroke="#6b3fc4" stroke-width="4"/><circle cx="110" cy="70" r="18" fill="#efe8fc"/><circle cx="110" cy="64" r="7" fill="#6b3fc4"/><path d="M98 84q12-12 24 0" fill="#6b3fc4"/><path d="M140 62h64M140 78h44" stroke="#c9bfe0" stroke-width="6" stroke-linecap="round"/><g class="mv rt"><circle cx="150" cy="103" r="8" fill="#4285F4"/><circle cx="172" cy="103" r="8" fill="#34A853"/><circle cx="194" cy="103" r="8" fill="#FBBC05"/></g></svg>',
    under: '<svg viewBox="0 0 300 150" aria-hidden="true"><circle cx="118" cy="48" r="17" fill="#f6c7a1"/><path d="M96 130c2-30 10-48 22-48s20 18 22 48z" fill="#b0601a"/><g class="mv up"><circle cx="180" cy="74" r="13" fill="#f6c7a1"/><path d="M164 130c2-22 8-36 16-36s14 14 16 36z" fill="#6b3fc4"/></g><path class="mv pop" d="M149 36c-4-8-16-4-12 5l12 11 12-11c4-9-8-13-12-5z" fill="#e0643a"/></svg>',
    code: '<svg viewBox="0 0 300 150" aria-hidden="true"><rect x="54" y="26" width="192" height="86" rx="10" fill="#1d4a3e"/><g class="mv up" font-family="Lexend,sans-serif" font-weight="700" font-size="30" fill="#fff" text-anchor="middle"><text x="96" y="80">K</text><text x="132" y="80">7</text><text x="168" y="80">P</text><text x="204" y="80">4</text></g><path d="M110 112l-10 22M190 112l10 22" stroke="#1d4a3e" stroke-width="4" stroke-linecap="round"/><path class="sp" d="M240 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#f2b632"/></svg>'
  };
  var IC = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', tick: '<path d="M5 12l5 5 9-10"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-2 3-2s3 .8 3 2-1.3 1.7-3 2-3 1-3 2.2 1.3 2 3 2 3-1 3-2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    no: '<path d="M6 6l12 12M18 6L6 18"/>',
    badge: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 21l5-3 5 3-1.5-7"/>'
  };
  var ic = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg>"; };
  var chip = function (i, t, c) { return '<span class="jt-chip' + (c ? " " + c : "") + '">' + ic(i) + esc(t) + "</span>"; };
  function tile(tag, attrs, k, art, lb, title, d, chips, sm) {
    return "<" + tag + ' class="jt-tile' + (sm ? " sm" : "") + '" style="--k:' + k + '" ' + attrs + '><span class="jt-art">' + ART[art] + '</span><span class="jt-lb">' + lb +
      "</span><b>" + title + '</b><span class="jt-d">' + d + '</span><span class="jt-chips">' + (chips || "") + "</span></" + tag + ">";
  }
  var TEAL = "#0c726d", PURPLE = "#6b3fc4", ORANGE = "#b0601a";
  var signInTeacher = function (back) { return "/account/?teacher&join&back=" + encodeURIComponent(back); };
  var signInPupil = function (back) { return "/account/?back=" + encodeURIComponent(back); };

  // ---------------------------------------------------------------- /join/
  var J = document.getElementById("join-app");
  if (J) {
    var q = new URLSearchParams(location.search), step = q.get("step") || (q.get("code") ? "code" : "");
    var go = function (s) { history.pushState(null, "", "/join/" + (s ? "?step=" + s : "")); step = s; drawJ(); window.scrollTo(0, 0); };
    window.addEventListener("popstate", function () { step = new URLSearchParams(location.search).get("step") || ""; drawJ(); });
    var KEEP = {
      start: ["What we keep", ["Teachers: name, email, school", "Students: a made-up nickname, coins and badges"], ["Students' real names or emails", "Adverts or tracking cookies"], "Stored in London, UK, encrypted."],
      teacher: ["What we keep about teachers", ["Your name", "Your email (from Google)", "Your school and what you teach"], ["Your password: Google looks after it", "Anything you don't type in"], "Used to check you're a teacher and to contact you about your account."],
      student: ["What we keep about students", ["A made-up nickname", "Brittcoins, badges and progress", "Which class you're in"], ["Your real name", "Your email", "Your age (only used once)"], "Your teacher sees your nickname and progress, nothing else."]
    };
    var KS = [["Primary", "KS1 and KS2"], ["KS3", "Years 7 to 9"], ["KS4", "GCSE"], ["KS5", "A level"]];
    var back = '<p class="jt-back"><button type="button" class="btn ghost" data-step="">Back</button></p>';
    var drawJ = function () {
      var u = user(), h = "";
      if (!step) {
        h = '<h1>Join MadeByZack</h1><p class="lede">Free. Pick the one that fits you.</p>' +
          (u && u.role === "teacher" ? '<p class="jt-ok">You already have a teacher account. <a href="/classes/">Go to your classes</a></p>' : "") +
          (u && u.role === "pending" ? '<p class="jt-wait">Your teacher account is waiting for a check. <a href="/join/?step=details">See or change your details</a></p>' : "") +
          '<div class="jt-tiles">' +
          tile("a", 'href="' + signInTeacher("/join/?step=details") + '"', TEAL, "teacher", "Teachers", "I'm a teacher", "Host games, set exams, plan lessons and see your classes.", chip("user", "Sign in with Google") + chip("clock", "2 minutes")) +
          tile("button", 'type="button" data-step="student"', PURPLE, "student", "Students", "I'm a student", "Save your Brittcoins and badges, and join your teacher's class.", chip("lock", "No real name kept") + chip("key", "Class code")) +
          "</div>" +
          '<div class="jt-mini"><a class="jt-mtile" href="/account/">' + ic("user") + '<span><b>Already have an account?</b>Sign in</span></a>' +
          '<a class="jt-mtile" href="/join/?step=code">' + ic("key") + '<span><b>Got a class code?</b>Type it here</span></a></div>';
      } else if (step === "student") {
        h = '<h1>How old are you?</h1><p class="lede">We ask so we follow the rules for keeping children safe online.</p><div class="jt-tiles">' +
          tile("a", 'href="' + signInPupil("/join/?step=code") + '"', PURPLE, "over", "Age 13 and over", "13 or over", "Sign in with your Google account. We only keep a made-up nickname.", chip("user", "Nickname only"), 1) +
          tile("button", 'type="button" data-step="under"', ORANGE, "under", "Age 12 and under", "12 or under", "You need a parent, carer or your school to say yes first.", chip("clock", "Coming soon"), 1) +
          "</div>" + back;
      } else if (step === "under") {
        h = '<h1>Not quite yet</h1><div class="jt-card"><p>Under-13 accounts need a parent or carer (or your school) to say yes. That part is coming soon.</p>' +
          '<p>Until then you can use every page and play every game as a guest. Nothing about you is saved.</p><p><a class="btn" href="/play/">Play a game</a> <a class="btn ghost" href="/">Home</a></p></div>' + back;
      } else if (step === "code") {
        var code = (q.get("code") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
        if (!signed() || !u) {
          h = '<h1>Join your class</h1><div class="jt-card"><p>First sign in, so your teacher can see your progress. Only a made-up nickname is kept.</p>' +
            '<p><a class="btn" href="' + signInPupil("/join/?step=code" + (code ? "&code=" + code : "")) + '">Sign in with Google</a></p><p class="muted">12 or under? <a href="/join/?step=under">Read this first</a>.</p></div>' + back;
        } else if (u.role === "teacher" || u.role === "pending") {
          h = '<h1>Class codes are for pupils</h1><div class="jt-card"><p>You are signed in as a teacher. Make your own classes on the <a href="/classes/">Classes</a> page.</p></div>' + back;
        } else {
          h = '<h1>Join your class</h1><form class="jt-card" id="jt-codef"><label for="jt-code"><b>Class code</b></label><p class="muted">Your teacher shows it on the board. Six letters and numbers.</p>' +
            '<input id="jt-code" class="jt-codein" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(code) + '" placeholder="K7P4XQ">' +
            '<p class="jt-msg" id="jt-cmsg" role="status"></p><p><button class="btn" type="submit">Join class</button></p></form><div id="jt-mine"></div>' + back;
        }
      } else if (step === "details") {
        if (!signed() || !u || (u.role !== "pending" && u.role !== "teacher")) {
          h = '<h1>Teacher sign-up</h1><div class="jt-card"><p>Sign in with your school Google account first.</p><p><a class="btn" href="' + signInTeacher("/join/?step=details") + '">Sign in with Google</a></p></div>' + back;
        } else {
          var t = u.tinfo || {}, ks = t.ks || ["KS3", "KS4"];
          h = '<h1>About you</h1><p class="lede">So we know who you are and which school you teach at.</p><form class="jt-card jt-form" id="jt-det">' +
            '<label for="jt-name"><b>Your name</b></label><input id="jt-name" maxlength="60" autocomplete="name" value="' + esc(t.name) + '" placeholder="e.g. Sam Taylor">' +
            '<div class="jt-two"><div><label for="jt-sch"><b>Your school</b></label><input id="jt-sch" maxlength="100" value="' + esc(t.school) + '" placeholder="e.g. Oakfield Academy"></div>' +
            '<div><label for="jt-town"><b>Town</b></label><input id="jt-town" maxlength="40" value="' + esc(t.town) + '" placeholder="e.g. Leeds"></div></div>' +
            '<b class="jt-lab">What do you teach?</b><p class="muted">Tap all that fit. The site only has KS3 and KS4 for now.</p><div class="jt-seg">' +
            KS.map(function (k) { return '<button type="button" class="jt-sg" data-ks="' + k[0] + '" aria-pressed="' + (ks.indexOf(k[0]) >= 0) + '">' + k[0] + " <small>" + k[1] + "</small></button>"; }).join("") + "</div>" +
            '<p class="muted">We keep your name, email, school and what you teach, so we can check you are a teacher and contact you about your account. <a href="/privacy/">Privacy</a></p>' +
            '<p class="jt-msg" id="jt-dmsg" role="status"></p><p><button class="btn" type="submit">Save</button></p></form>' +
            (u.role === "pending" ? '<p class="jt-wait"><b>Nearly there.</b> We check every new teacher once, usually within a day. Until then you can use the site as a guest.</p>' : '<p class="jt-ok">Your teacher account is ready. <a href="/classes/">Make a class</a></p>');
        }
      }
      var k = KEEP[step === "details" ? "teacher" : step === "student" || step === "under" || step === "code" ? "student" : "start"];
      J.innerHTML = '<div class="jt-lay"><div>' + h + '</div><aside class="jt-keep"><h2>' + ic("lock") + k[0] + "</h2><ul>" +
        k[1].map(function (x) { return '<li class="y">' + ic("tick") + "<span>" + x + "</span></li>"; }).join("") +
        k[2].map(function (x) { return '<li class="n">' + ic("no") + "<span>" + x + "</span></li>"; }).join("") +
        '</ul><p>' + k[3] + ' <a href="/privacy/">Privacy</a></p></aside></div>';
      var mine = document.getElementById("jt-mine");
      if (mine) A.call("GET", "/classes").then(function (r) { if (r.joined && r.joined.length) mine.innerHTML = '<div class="jt-card"><b>Your classes</b><ul class="jt-list">' + r.joined.map(function (c) { return "<li>" + esc(c.name) + ' <span class="muted">' + esc(c.teacher) + "</span></li>"; }).join("") + '</ul><p><a class="btn ghost" href="/homework/">See my homework</a></p></div>'; });
    };
    J.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-step]");
      if (b) { ev.preventDefault(); go(b.getAttribute("data-step")); return; }
      var k = ev.target.closest("[data-ks]");
      if (k) k.setAttribute("aria-pressed", k.getAttribute("aria-pressed") !== "true");
    });
    J.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (ev.target.id === "jt-codef") {
        var m = document.getElementById("jt-cmsg"), c = document.getElementById("jt-code").value;
        m.textContent = "Joining...";
        A.call("POST", "/classes/join", { code: c }).then(function (r) {
          if (r.joined) { q = new URLSearchParams(); drawJ(); m = document.getElementById("jt-cmsg"); m.className = "jt-msg ok"; m.textContent = "You're in " + r.joined.name + (r.joined.teacher ? " with " + r.joined.teacher : "") + "."; }
          else m.textContent = { no_class: "That code doesn't match a class. Check it with your teacher.", class_full: "That class is full. Tell your teacher.", too_many: "You're in lots of classes already. Leave one first." }[r.error] || "That didn't work. Try again.";
        }, function () { m.textContent = "Couldn't connect. Try again."; });
      }
      if (ev.target.id === "jt-det") {
        var dm = document.getElementById("jt-dmsg"), val = function (id) { return document.getElementById(id).value.trim(); };
        var ks = Array.prototype.map.call(J.querySelectorAll('[data-ks][aria-pressed="true"]'), function (x) { return x.getAttribute("data-ks"); });
        if (!val("jt-name") || !val("jt-sch")) { dm.textContent = "Please type your name and your school."; return; }
        dm.textContent = "Saving...";
        A.call("POST", "/teacher/details", { name: val("jt-name"), school: val("jt-sch"), town: val("jt-town"), ks: ks }).then(function (r) {
          if (r.user) { drawJ(); var n = document.getElementById("jt-dmsg"); if (n) { n.className = "jt-msg ok"; n.textContent = "Saved."; } }
          else dm.textContent = "That didn't save. Try again.";
        }, function () { dm.textContent = "Couldn't connect. Try again."; });
      }
    });
    drawJ();
    if (signed()) A.call("GET", "/me").then(function () { if (step === "details" || !step) drawJ(); });   // fresh role after a check
  }

  // ---------------------------------------------------------------- /classes/
  // Since 2026-12-12 the Classes page is drawn by myday.js (one page per class); it mounts the pupils part with
  // window.MBZCL.mount(el, code). #classes-app still works on its own (old layout) if a page uses it.
  var CACHE = null;
  var board = function (c) {
    var o = document.createElement("div");
    o.className = "cl-board"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Class code");
    o.innerHTML = '<p>Go to <b>MadeByZack.co.uk/join</b></p><p class="cl-bcode">' + c.code + '</p><p>' + esc(c.name) + '</p><button type="button" class="btn">Close</button>';
    o.addEventListener("click", function () { o.remove(); });
    document.body.appendChild(o);
    o.querySelector("button").focus();
  };
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") { var o = document.querySelector(".cl-board"); if (o) o.remove(); } });
  var listClasses = function (cb) {
    A.call("GET", "/classes").then(function (r) { if (!r.error) CACHE = r.classes || []; cb(r.error ? null : CACHE); }, function () { cb(null); });
  };
  window.MBZCL = {
    mount: function (el, code) { initC(el, code); },
    cached: function () { return CACHE; },
    list: listClasses,
    make: function (name, cb) { A.call("POST", "/classes/new", { name: name }).then(function (r) { listClasses(function () { cb && cb(r.class || null, r.error); }); }); },
    del: function (code, cb) { A.call("POST", "/classes/delete", { code: code }).then(function () { listClasses(function () { cb && cb(); }); }); },
    board: board,
    post: function (path, body, cb) { A.call("POST", path, body).then(function (r) { listClasses(function () { cb && cb(r || {}); }); }, function () { cb && cb({ error: "net" }); }); }
  };
  var C0 = document.getElementById("classes-app");
  if (C0) initC(C0);
  function initC(C, fixed) {
    var S = { list: CACHE, at: fixed || "", pupil: null, filt: "all", adding: false, err: "", ask: "" };
    var today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
    var daysAgo = function (d) { return d ? Math.round((Date.parse(today) - Date.parse(d)) / 864e5) : 999; };
    var seen = function (d) { var n = daysAgo(d); return n === 0 ? "today" : n === 1 ? "yesterday" : n < 999 ? n + " days ago" : "not yet"; };
    var face = function (look) { return A.svg(A.CROP.head, look); };
    var niceDay = function (d) { var q = new Date(d + "T12:00:00"); return q.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
    var missed = function (c, p) { var due = (c.hw || []).filter(function (h) { return h.due < today; }).sort(function (x, y) { return x.due < y.due ? 1 : -1; }).slice(0, 2); return due.length === 2 && due.every(function (h) { return h.d.indexOf(p.pid) < 0; }); };
    var cur = function () { return (S.list || []).filter(function (c) { return c.code === S.at; })[0]; };
    var load = function () {
      A.call("GET", "/classes").then(function (r) {
        if (r.error) { S.err = r.error; drawC(); return; }
        S.list = CACHE = r.classes || [];
        if (!cur() && S.list.length) S.at = S.list[0].code;
        drawC();
      }, function () { S.err = "net"; drawC(); });
    };
    var newForm = '<form class="jt-card jt-new" id="cl-new"><label for="cl-name"><b>Class name</b></label><div class="jt-row"><input id="cl-name" maxlength="40" placeholder="e.g. 8x/Cp1" autocomplete="off"><button class="btn" type="submit">Make class</button></div></form>';
    var drawC = function () {
      var u = user(), h = "";
      if (!u || u.role !== "teacher") {
        C.innerHTML = '<h1>Classes</h1><div class="jt-card"><p>' + (u && u.role === "pending" ? "Your teacher account is waiting for a check. You can make classes once it's done." : "Classes are for teachers. Sign in, or sign up for a free teacher account.") +
          '</p><p><a class="btn" href="/account/?teacher&back=%2Fclasses%2F">Teacher sign in</a> <a class="btn ghost" href="/join/">Sign up</a></p></div>';
        return;
      }
      if (S.err) { C.innerHTML = '<h1>Classes</h1><div class="jt-card"><p>Couldn\'t load your classes. Check your internet and try again.</p></div>'; return; }
      if (!S.list) { C.innerHTML = '<h1>Classes</h1><p class="muted">Loading...</p>'; return; }
      var c = cur();
      if (S.pupil && c) {
        var p = c.pupils.filter(function (x) { return x.pid === S.pupil; })[0];
        if (p) { C.innerHTML = pupilView(c, p); return; }
        S.pupil = null;
      }
      if (fixed) h = ""; else h = '<div class="cl-head"><h1>Classes</h1><div class="jt-seg">' + S.list.map(function (x) { return '<button type="button" class="jt-sg" data-cls="' + x.code + '" aria-pressed="' + (x.code === S.at) + '">' + esc(x.name) + "</button>"; }).join("") +
        '<button type="button" class="jt-sg add" data-add="1">+ New class</button></div></div>';
      if (!fixed && (S.adding || !S.list.length)) h += (S.list.length ? "" : '<p class="lede">Make your first class. You get a code for pupils to type at MadeByZack.co.uk/join.</p>') + newForm;
      if (c) {
        var link = location.origin + "/join/?code=" + c.code;
        var pupils = c.pupils.slice().sort(function (a, b) { return a.nick.localeCompare(b.nick); }).filter(function (p) { return S.filt === "all" || daysAgo(p.day) >= 7; });
        h += (fixed ? "" : '<div class="cl-code"><div><span class="muted">Class code</span><span class="cl-big">' + c.code + '</span></div><span class="cl-how">Pupils go to <b>MadeByZack.co.uk/join</b>, sign in and type this code. Pupils aged 12 or under can\'t join yet.</span>' +
          '<button type="button" class="btn" data-board="1">Show on board</button><button type="button" class="btn ghost" data-copy="' + esc(link) + '">Copy link</button></div>') +
          '<div class="jt-seg">' + [["all", "Everyone (" + c.pupils.length + ")"], ["quiet", "Not seen this week"]].map(function (f) { return '<button type="button" class="jt-sg" data-filt="' + f[0] + '" aria-pressed="' + (S.filt === f[0]) + '">' + f[1] + "</button>"; }).join("") + "</div>" +
          (c.pupils.length ? '<div class="jt-tiles pupils">' + (pupils.length ? pupils.map(function (p) {
            return '<button type="button" class="jt-tile pt' + (missed(c, p) ? " miss" : "") + '" style="--k:' + TEAL + '" data-pup="' + esc(p.pid) + '"' + (missed(c, p) ? ' title="Missed the last two pieces of homework"' : "") + '><span class="jt-art">' + face(p.look) + "</span><b>" + esc(p.nick) + '</b><span class="jt-d">Seen ' + seen(p.day) + '</span><span class="jt-chips">' +
              chip("coin", p.coins + " coins") + chip("badge", p.badges.length + " badges") + "</span></button>";
          }).join("") : '<p class="muted">Everyone has been on this week.</p>') + "</div>" : '<div class="jt-card cl-empty"><b>Nobody here yet</b><p class="muted">Show the code on the board, or send the link. Pupils appear here as soon as they join.</p></div>') +
          (fixed ? "" : '<details class="cl-set"><summary>Class settings</summary><form id="cl-ren" class="jt-row"><input id="cl-rn" maxlength="40" value="' + esc(c.name) + '" aria-label="Class name"><button class="btn ghost" type="submit">Rename</button></form>' +
          (S.ask === "del" ? '<p>Delete ' + esc(c.name) + '? Pupils leave the class; their accounts stay. <button type="button" class="btn danger" data-del="1">Yes, delete it</button> <button type="button" class="btn ghost" data-ask="">No</button></p>'
            : '<p><button type="button" class="linkbtn" data-ask="del">Delete this class</button></p>') + "</details>");
      }
      C.innerHTML = h;
    };
    var pupilView = function (c, p) {
      var pr = p.progress || {}, stars = 0; Object.keys(pr.code || {}).forEach(function (k) { stars += pr.code[k] || 0; });
      var stat = function (n, l) { return '<div class="cl-stat"><b>' + n + "</b><span>" + l + "</span></div>"; };
      var later = function (t, d) { return '<div class="cl-later"><b>' + t + "</b><span>" + d + "</span></div>"; };
      var hw = (c.hw || []).slice().sort(function (x, y) { return x.due < y.due ? 1 : -1; }), doneN = hw.filter(function (h) { return h.d.indexOf(p.pid) >= 0; }).length;
      var hwBox = hw.length ? '<h2 class="cl-h2">Homework</h2><ul class="cl-hw">' + hw.slice(0, 8).map(function (h) {
        var ok = h.d.indexOf(p.pid) >= 0, late = !ok && h.due < today;
        return '<li class="' + (ok ? "ok" : late ? "late" : "") + '"><b>' + esc(h.t) + '</b><span>Due ' + esc(niceDay(h.due)) + '</span><em>' + (ok ? "Done" : late ? "Missed" : "Not yet") + "</em></li>";
      }).join("") + "</ul>" : "";
      return '<p><button type="button" class="btn ghost" data-pup="">Back to ' + esc(c.name) + "</button></p>" +
        '<div class="cl-phead"><span class="cl-av">' + face(p.look) + '</span><div><h1>' + esc(p.nick) + '</h1><p class="muted">' + esc(c.name) + " · seen " + seen(p.day) + (p.streak > 1 ? " · " + p.streak + " day streak" : "") + "</p></div></div>" +
        '<div class="cl-stats">' + stat(p.coins, "Brittcoins") + stat(p.badges.length, "Badges") + stat((pr.pages || []).length, "Topic pages read") + stat(pr.exams || 0, "Mark schemes checked") + stat(pr.games || 0, "Games finished") + stat(stars, "Code Bot stars") + (hw.length ? stat(doneN + " of " + hw.length, "Homework done") : "") + "</div>" + hwBox +
        '<h2 class="cl-h2">Coming later</h2><div class="cl-lgrid">' + later("Lesson progress", "Which lessons they have done") + later("Test scores", "Marks from exams on the site") + later("Weak topics", "What to go over again") + "</div>" +
        '<div class="cl-acts">' + (S.ask === "rm" ? "<p>Take " + esc(p.nick) + ' out of this class? Their account stays. <button type="button" class="btn danger" data-rm="' + esc(p.pid) + '">Yes, remove</button> <button type="button" class="btn ghost" data-ask="">No</button></p>'
          : '<button type="button" class="linkbtn" data-ask="rm">Remove from class</button>') + "</div>";
    };
    C.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      var d = b.dataset, c = cur();
      if (d.cls) { S.at = d.cls; S.adding = false; S.ask = ""; drawC(); }
      else if (d.add) { S.adding = !S.adding; drawC(); var n = document.getElementById("cl-name"); if (n) n.focus(); }
      else if (d.filt) { S.filt = d.filt; drawC(); }
      else if (d.pup != null) { S.pupil = d.pup || null; S.ask = ""; drawC(); window.scrollTo(0, 0); }
      else if (d.board && c) board(c);
      else if (d.copy) { (navigator.clipboard ? navigator.clipboard.writeText(d.copy) : Promise.reject()).then(function () { b.textContent = "Copied"; }, function () { b.textContent = d.copy; }); }
      else if (d.ask != null) { S.ask = d.ask; drawC(); }
      else if (d.del && c) A.call("POST", "/classes/delete", { code: c.code }).then(function () { S.ask = ""; S.at = ""; load(); });
      else if (d.rm && c) A.call("POST", "/classes/remove", { code: c.code, pid: d.rm }).then(function () { S.ask = ""; S.pupil = null; load(); });
    });
    C.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (ev.target.id === "cl-new") {
        var n = document.getElementById("cl-name").value.trim(); if (!n) return;
        A.call("POST", "/classes/new", { name: n }).then(function (r) { if (r.class) { S.at = r.class.code; S.adding = false; load(); } });
      }
      if (ev.target.id === "cl-ren") {
        var nm = document.getElementById("cl-rn").value.trim(), c = cur(); if (!nm || !c) return;
        A.call("POST", "/classes/rename", { code: c.code, name: nm }).then(function () { load(); });
      }
    });
    drawC();
    if (user() && user().role === "teacher") load();
  }

  // ---------------------------------------------------------------- /homework/ (pupils, 2026-12-12)
  var H = document.getElementById("hw-app");
  if (H) {
    var hday = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
    var hnice = function (d) { return new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); };
    var drawH = function (joined, err) {
      var u = user(), h = "<h1>Homework</h1>";
      if (!signed() || !u) h += '<div class="jt-card"><p>Sign in to see homework from your teacher.</p><p><a class="btn" href="' + signInPupil("/homework/") + '">Sign in</a></p></div>';
      else if (u.role === "teacher") h += '<div class="jt-card"><p>This page is for pupils. Set homework on your <a href="/classes/">Classes</a> page.</p></div>';
      else if (err) h += '<div class="jt-card"><p>Couldn\'t load your homework. Check your internet and try again.</p></div>';
      else if (!joined) h += '<p class="muted">Loading...</p>';
      else if (!joined.length) h += '<div class="jt-card"><p>You aren\'t in a class yet. Ask your teacher for the class code.</p><p><a class="btn" href="/join/?step=code">Type a class code</a></p></div>';
      else {
        var all = [];
        joined.forEach(function (c) { (c.hw || []).forEach(function (x) { all.push({ c: c, h: x }); }); });
        all.sort(function (a, b) { return a.h.done - b.h.done || (a.h.due < b.h.due ? -1 : 1); });
        var todo = all.filter(function (x) { return !x.h.done; }).length;
        h += '<p class="lede">' + (all.length ? (todo ? todo + (todo === 1 ? " thing" : " things") + " to do." : "All done. Nice work.") : "Nothing set at the moment.") + '</p><div class="hw-list">' + all.map(function (x) {
          var late = !x.h.done && x.h.due < hday;
          return '<div class="hw-it' + (x.h.done ? " done" : late ? " late" : "") + '"><div class="hw-tx"><b>' + esc(x.h.t) + '</b><span>' + esc(x.c.name) + " · due " + esc(hnice(x.h.due)) + (late ? " · late" : "") + "</span></div>" +
            (x.h.u ? '<a class="btn" href="' + esc(x.h.u) + '">Open</a>' : "") + '<button type="button" class="btn ghost hw-tick" data-hw="' + esc(x.c.code + "|" + x.h.id) + '" aria-pressed="' + !!x.h.done + '">' + ic("tick") + (x.h.done ? "Done" : "I've done it") + "</button></div>";
        }).join("") + "</div>";
      }
      H.innerHTML = h;
    };
    var loadH = function () { A.call("GET", "/classes").then(function (r) { r.error ? drawH(null, 1) : drawH(r.joined || []); }, function () { drawH(null, 1); }); };
    H.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-hw]"); if (!b) return;
      var k = b.dataset.hw.split("|");
      A.call("POST", "/classes/hw/done", { code: k[0], id: k[1], done: b.getAttribute("aria-pressed") !== "true" }).then(loadH);
    });
    drawH(null);
    if (signed() && user() && user().role !== "teacher") loadH();
  }

  // ---------------------------------------------------------------- /settings/ teacher sign-ups
  var G = document.getElementById("signups");
  if (G) {
    var drawG = function (list) {
      if (!list) { G.innerHTML = ""; return; }
      var wait = list.filter(function (t) { return !t.approved; }), ok = list.filter(function (t) { return t.approved; });
      var row = function (t) {
        return '<li><div><b>' + esc(t.name || "(no name yet)") + "</b> <span class=\"muted\">" + esc(t.email) + "</span><br>" + esc(t.school || "(no school yet)") + (t.town ? ", " + esc(t.town) : "") +
          ((t.ks || []).length ? ' · ' + esc(t.ks.join(", ")) : "") + '</div><div class="jt-row">' + (t.approved ? "" : '<button type="button" class="btn" data-ok="' + esc(t.uid) + '">Approve</button>') +
          '<button type="button" class="btn ghost" data-no="' + esc(t.uid) + '">' + (t.approved ? "Remove" : "Decline") + "</button></div></li>";
      };
      G.innerHTML = '<h2>Teacher sign-ups</h2>' + (wait.length ? '<ul class="su-list">' + wait.map(row).join("") + "</ul>" : '<p class="muted">Nobody waiting.</p>') +
        (ok.length ? '<details><summary>Approved (' + ok.length + ')</summary><ul class="su-list">' + ok.map(row).join("") + "</ul></details>" : "");
    };
    var u0 = user();
    if (u0 && u0.admin && signed()) A.call("GET", "/admin/signups").then(function (r) { drawG(r.signups); });
    G.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.ok) A.call("POST", "/admin/signups", { uid: b.dataset.ok, ok: true }).then(function (r) { drawG(r.signups); });
      if (b.dataset.no) A.call("POST", "/admin/signups", { uid: b.dataset.no, ok: false }).then(function (r) { drawG(r.signups); });
    });
  }
})();
