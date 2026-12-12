/* Sign-in for MadeByZack.
   Asks Google only for "openid": no name, email or photo is shared.
   The sign-in API (AWS) turns the account number into a scrambled ID and
   gives back a nickname. This browser keeps the sign-in token and nickname. */
(function () {
  var CFG = window.MBZ_AUTH || {};
  var KEY_TOKEN = "mbz-session", KEY_USER = "mbz-user", KEY_PENDING = "mbz-signin";
  function get(store, k) { try { return JSON.parse(store.getItem(k) || "null"); } catch (e) { return null; } }
  function set(store, k, v) { try { v == null ? store.removeItem(k) : store.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // Student sign-in switched off (content/auth.json "student_sign_in"): sign students out on this
  // device. A signed-in teacher stays signed in (hosting games, Report button, Present mode).
  // Zack's Admin setting (assets/sitecfg.js sets MBZ_SIGNIN / MBZ_PROFILE) wins over the built-in value.
  var OFF = typeof window.MBZ_SIGNIN === "boolean" ? !window.MBZ_SIGNIN : CFG.student_sign_in === false;
  var PROFILE = typeof window.MBZ_PROFILE === "boolean" ? window.MBZ_PROFILE : CFG.profile_changes !== false;
  if (OFF) {
    var u0 = get(localStorage, KEY_USER);
    if (!(u0 && u0.role === "teacher")) { set(localStorage, KEY_TOKEN, null); set(localStorage, KEY_USER, null); }
  }
  function rand() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }

  // ---- toolbar: show the nickname once signed in (every page) -----------------
  function paintToolbar() {
    var u = get(localStorage, KEY_USER), el = document.getElementById("acctool");
    if (!el) return;
    // The nickname is not shown in the top bar (Zack's choice): just the person icon with a green dot.
    var lbl = el.querySelector(".lbl"), signed = !!(u && u.nick);
    var off = OFF && !signed;   // student sign-in off: the button is the teacher login
    if (lbl) lbl.textContent = signed ? "Your account" : off ? "Teacher login" : "Sign in";
    el.title = signed ? "Your account" : off ? "Teacher login" : "Sign in";
    el.classList.toggle("in", signed);
    el.hidden = false;
    var who = document.getElementById("whoami"), nick = document.getElementById("whoami-nick");
    if (who && nick) { who.hidden = !signed; nick.textContent = signed ? u.nick : ""; }
    if (window.MBZA) window.MBZA.paint();   // character face + XP (avatar.js)
  }
  paintToolbar();

  var root = document.getElementById("account");
  if (!root) return;
  var api = String(CFG.api || "").replace(/\/+$/, "");

  function call(method, path, body) {
    var t = get(localStorage, KEY_TOKEN), h = {};
    if (body) h["content-type"] = "application/json";
    if (t) h.authorization = "Bearer " + t;
    return fetch(api + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }

  function show(state, extra) {
    root.querySelectorAll("[data-state]").forEach(function (el) { el.hidden = el.getAttribute("data-state") !== state; });
    if (extra) Object.keys(extra).forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = extra[id]; });
  }
  function nickConfirm(open) {
    var c = document.getElementById("acc-nickconfirm"), b = document.getElementById("acc-btns");
    if (c) c.hidden = !open;
    if (b) b.hidden = open;
  }
  function signedIn(user) {
    set(localStorage, KEY_USER, user);
    paintToolbar();
    show("in", { "acc-nick": user.nick, "acc-role": user.admin ? "Admin" : user.role === "teacher" ? "Teacher" : user.role === "pending" ? "Teacher (waiting for a check)" : user.role === "parent" ? "Parent" : "Student" });
    root.classList.add("wide");   // signed in: card and "What we keep" side by side (admin tools are on /admin/)
    nickConfirm(false);
    var tn = document.getElementById("acc-tname");   // teachers type their own name for games
    if (tn) { tn.hidden = user.role !== "teacher"; var ti = document.getElementById("acc-tname-in"); if (ti && !ti.value) ti.value = user.nick; }
  }
  function signedOut(msg) {
    set(localStorage, KEY_TOKEN, null); set(localStorage, KEY_USER, null);
    paintToolbar();
    show("out");
    root.classList.remove("wide");
    var m = document.getElementById("acc-msg");
    if (m) { m.textContent = msg || ""; m.hidden = !msg; }
  }

  if (!api) { show("soon"); return; }

  var redirect = location.origin + "/account/";
  // Teacher sign-in lives at /account/?teacher: it also asks Google for the
  // email, which the API checks against the teacher list and then forgets.
  var teacherView = /[?&]teacher\b/.test(location.search);
  var joinView = /[?&]join\b/.test(location.search);   // teacher sign-up from /join/: not on the list yet, so Zack checks them
  if (OFF && !teacherView && !get(localStorage, KEY_TOKEN) && !/(^#|&)(id_token|error)=/.test(location.hash)) { show("off"); return; }
  root.querySelectorAll("[data-view]").forEach(function (el) { el.hidden = el.getAttribute("data-view") !== (teacherView ? "teacher" : "student"); });
  if (joinView && teacherView) root.querySelectorAll('[data-view="teacher"]').forEach(function (el) {
    el.textContent = el.tagName === "H1" ? "Teacher sign-up" : "Sign in with your school Google or Microsoft account. Next you'll tell us your name and school, and we check new teachers once.";
  });
  var URLS = {
    google: "https://accounts.google.com/o/oauth2/v2/auth",
    microsoft: "https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize"   // school / work accounts (teachers), 2026-12-12
  };
  var IDS = { google: CFG.google_client_id, microsoft: teacherView ? CFG.microsoft_client_id : "" };
  root.querySelectorAll("[data-provider]").forEach(function (b) {
    var p = b.getAttribute("data-provider");
    if (!IDS[p]) { b.hidden = true; return; }
    b.hidden = false;
    b.addEventListener("click", function () {
      var back = new URLSearchParams(location.search).get("back") || "";
      var pending = { provider: p, state: rand(), nonce: rand(), teacher: teacherView, signup: teacherView && joinView, back: /^\/[^\/\\]/.test(back) ? back : "" };
      set(sessionStorage, KEY_PENDING, pending);
      var q = new URLSearchParams({ client_id: IDS[p], redirect_uri: redirect, response_type: "id_token", scope: !teacherView ? "openid" : p === "microsoft" ? "openid profile email" : "openid email",
        nonce: pending.nonce, state: pending.state, prompt: "select_account" });
      location.assign(URLS[p] + "?" + q.toString());
    });
  });

  var FRIENDLY = {
    access_denied: "Sign-in was cancelled. You can try again.",
    admin_policy_enforced: "That Google account can't sign in here. Try your own Google account.",
    consent_required: "That Google account can't sign in here. Try your own Google account.",
    not_teacher: "That Google account isn't a teacher account yet. New here? Sign up at madebyzack.co.uk/join",
    no_email: "Google didn't share a checked email address, so we can't make a teacher account with it.",
    expired: "That took too long. Please try again."
  };

  // Coming back from Google
  var hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has("id_token") || hash.has("error")) {
    history.replaceState(null, "", location.pathname);   // don't leave the token in the address bar
    var pending = get(sessionStorage, KEY_PENDING);
    set(sessionStorage, KEY_PENDING, null);
    if (hash.has("error")) { signedOut(FRIENDLY[hash.get("error")] || "Sign-in didn't work. Please try again."); return; }
    if (!pending || pending.state !== hash.get("state")) { signedOut("Sign-in didn't work. Please try again."); return; }
    show("busy");
    call("POST", "/login", { provider: pending.provider, id_token: hash.get("id_token"), nonce: pending.nonce, teacher: !!pending.teacher, signup: !!pending.signup }).then(function (r) {
      if (!r.token) { signedOut(FRIENDLY[r.error] || "Sign-in didn't work. Please try again."); return; }
      set(localStorage, KEY_TOKEN, r.token);
      signedIn(r.user);
      if (pending.back) { location.replace(pending.back); return; }   // e.g. back to the game they were joining
      var hi = document.getElementById("acc-new"); if (hi) hi.hidden = !r.isNew;
    }, function () { signedOut("Couldn't reach the sign-in service. Check your internet and try again."); });
  } else if (get(localStorage, KEY_TOKEN)) {
    var cached = get(localStorage, KEY_USER);
    if (cached) signedIn(cached); else show("busy");
    call("GET", "/me").then(function (r) { if (r.user) signedIn(r.user); else if (r._status === 401) signedOut(); }, function () {});
  } else {
    signedOut();
  }

  function on(id, fn) { var el = document.getElementById(id); if (el) el.addEventListener("click", fn); }
  var rr = document.getElementById("acc-reroll"); if (rr) rr.hidden = !PROFILE;   // nickname changes switch
  on("acc-reroll", function () { nickConfirm(true); });
  on("acc-nick-no", function () { nickConfirm(false); });
  on("acc-nick-yes", function () {
    call("POST", "/nickname").then(function (r) { if (r.user) signedIn(r.user); });
  });
  var tform = document.getElementById("acc-tname");
  if (tform) tform.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var m = document.getElementById("acc-tname-msg"), v = document.getElementById("acc-tname-in").value;
    call("POST", "/nickname", { name: v }).then(function (r) {
      if (r.user) signedIn(r.user);
      if (m) { m.hidden = false; m.textContent = r.user ? "Saved. Pupils will see this name when you play along." : "Use letters, spaces, full stops or dashes (2 to 24)."; }
    });
  });
  on("acc-signout", function () { signedOut("You're signed out on this device."); });
  on("acc-delete", function () {
    var c = document.getElementById("acc-confirm"); if (c) c.hidden = false;
  });
  on("acc-delete-no", function () { var c = document.getElementById("acc-confirm"); if (c) c.hidden = true; });
  on("acc-delete-yes", function () {
    call("DELETE", "/me").then(function (r) {
      if (r.deleted) signedOut("Done. Everything we held for you has been deleted.");
    });
  });
})();
