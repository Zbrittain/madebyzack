/* Admin page (/admin/): users overview (counts only) and Zack's site settings (Zack, 2026-12-12).
   API: GET /admin/overview, GET/POST /admin/settings, POST /admin/settings/undo|reset (backend/api/settings.mjs).
   Each card saves on its own, so Undo can say what it undoes ("Undo: Banner"). */
(function () {
  var A = window.MBZA, NUMS = document.getElementById("ad-nums"), APP = document.getElementById("ad-app");
  if (!APP || !A) return;
  var u = null; try { u = JSON.parse(localStorage.getItem("mbz-user") || "null"); } catch (e) {}
  if (!u || !u.admin) { APP.innerHTML = ""; if (NUMS) NUMS.innerHTML = ""; return; }

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function ago(t) {
    if (!t) return "";
    var m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  }
  var GAMES = [["bughunt", "Bug Hunt"], ["fort", "Fort Fight"], ["tycoon", "Server Tycoon"], ["paint", "Paint Rush"], ["bumper", "Bumper Ball"],
    ["climb", "Cloud Climb"], ["fish", "Data Fishing"], ["draw", "Pixel Pictures"], ["geo", "Pin Point"], ["race", "Class race"]];
  var KIND = { pct: "% off", gbp: "£ off", months: "free months" };

  // ---- users overview: numbers only ----
  if (NUMS) A.call("GET", "/admin/overview").then(function (r) {
    var o = r.overview; if (!o) { NUMS.innerHTML = '<p class="muted">Can\'t load the numbers right now.</p>'; return; }
    var tile = function (n, t) { return '<div class="ad-num"><b>' + n + "</b><span>" + t + "</span></div>"; };
    NUMS.innerHTML = tile(o.pupils, "Pupil accounts") + tile(o.teachers, "Teachers") + tile(o.waiting, "Teachers waiting") +
      tile(o.week, "Signed in this week") + tile(o.month, "Signed in this month") + tile(o.characters, "Made a character");
  }).catch(function () { NUMS.innerHTML = '<p class="muted">Can\'t load the numbers right now.</p>'; });

  // ---- settings ----
  // B = what the server has; S = what's on screen. Each card only saves its own keys, so unsaved edits in
  // other cards are kept (DIRTY) and never sent by mistake.
  var S = null, B = null, view = null, DIRTY = {};
  var KEYS = { banner: ["banner"], signin: ["sign_in"], games: ["games_off", "premium_games"], prices: ["prices"], limits: ["limits", "trial_days"], offer: ["school_offer"], codes: ["codes"] };
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function money(k, label) { return field(k, label, "£", 0.01); }
  function field(k, label, pre, step, post) {
    var v = k.split(".").reduce(function (o, p) { return o && o[p]; }, S);
    return '<label class="ad-f"><span>' + label + '</span><span class="ad-in">' + (pre ? "<i>" + pre + "</i>" : "") +
      '<input type="number" inputmode="decimal" min="0" step="' + (step || 1) + '" data-k="' + k + '" value="' + esc(v) + '">' + (post ? "<i>" + post + "</i>" : "") + "</span></label>";
  }
  function sw(k, label, on) {
    return '<div class="ad-row"><span>' + label + '</span><button type="button" class="ad-sw" role="switch" data-sw="' + k + '" aria-checked="' + !!on + '"><i></i><b>' + (on ? "On" : "Off") + "</b></button></div>";
  }
  function card(id, icon, title, inner, wide) {
    return '<form class="ad-card' + (wide ? " wide" : "") + '" data-card="' + id + '" data-what="' + esc(title) + '"><h3>' + title + "</h3>" + inner +
      '<div class="ad-foot"><button type="submit" class="btn" disabled>Save</button><span class="ad-msg" role="status"></span></div></form>';
  }
  function codesHTML() {
    var rows = S.codes.map(function (c, i) {
      return '<li><b>' + esc(c.code) + "</b><span>" + esc(c.kind === "gbp" ? "£" + c.amount : c.amount) + " " + KIND[c.kind] + (c.kind !== "months" && c.months ? " for " + c.months + " months" : "") +
        " · " + c.plans.map(function (p) { return p === "pro" ? "Pro" : "Teacher"; }).join(" + ") +
        (c.max_uses ? " · up to " + c.max_uses + " uses" : "") + (c.ends ? " · ends " + esc(c.ends) : "") + "</span>" +
        '<button type="button" class="ad-sw" role="switch" data-code-on="' + i + '" aria-checked="' + c.on + '"><i></i><b>' + (c.on ? "On" : "Off") + "</b></button>" +
        '<button type="button" class="btn ghost ad-del" data-code-del="' + i + '" aria-label="Delete code ' + esc(c.code) + '">Delete</button></li>';
    }).join("");
    return (rows ? '<ul class="ad-codes">' + rows + "</ul>" : '<p class="muted">No codes yet.</p>') +
      '<fieldset class="ad-new"><legend>Make a code</legend>' +
      '<label class="ad-f"><span>Code</span><span class="ad-in"><input type="text" id="nc-code" maxlength="20" placeholder="LAUNCH25" autocapitalize="characters"></span></label>' +
      '<label class="ad-f"><span>Type</span><span class="ad-in"><select id="nc-kind"><option value="pct">% off</option><option value="gbp">£ off</option><option value="months">Free months</option></select></span></label>' +
      '<label class="ad-f"><span>Amount</span><span class="ad-in"><input type="number" id="nc-amount" min="0" step="0.01" value="25"></span></label>' +
      '<label class="ad-f"><span>For how many months</span><span class="ad-in"><input type="number" id="nc-months" min="0" step="1" value="0" title="0 = only the first payment"></span></label>' +
      '<label class="ad-f"><span>Plans</span><span class="ad-in"><select id="nc-plans"><option value="pro,teacher">Pro and Teacher</option><option value="pro">Pro only</option><option value="teacher">Teacher only</option></select></span></label>' +
      '<label class="ad-f"><span>Most uses (0 = no limit)</span><span class="ad-in"><input type="number" id="nc-max" min="0" step="1" value="0"></span></label>' +
      '<label class="ad-f"><span>Ends on</span><span class="ad-in"><input type="date" id="nc-ends"></span></label>' +
      '<div class="ad-f ad-addf"><button type="button" class="btn ghost" id="nc-add">Add code</button></div></fieldset>';
  }
  function draw() {
    var g = GAMES.map(function (x) {
      var off = S.games_off.indexOf(x[0]) >= 0, prem = S.premium_games.indexOf(x[0]) >= 0;
      return '<li><span>' + x[1] + '</span><button type="button" class="ad-sw" role="switch" data-game="' + x[0] + '" aria-checked="' + !off + '" aria-label="' + x[1] + ' switched on"><i></i><b>' + (off ? "Off" : "On") + "</b></button>" +
        '<label class="ad-chk"><input type="checkbox" data-prem="' + x[0] + '"' + (prem ? " checked" : "") + "> Premium</label></li>";
    }).join("");
    var undo = view.canUndo ? '<button type="button" class="stepbtn" id="ad-undo">' + "Undo: " + esc(view.undo[0].what || "last change") + "</button>" : '<button type="button" class="stepbtn" id="ad-undo" disabled>Nothing to undo</button>';
    APP.innerHTML = '<div class="tbar ad-bar">' + undo + '<button type="button" class="stepbtn" id="ad-reset">Reset all to normal</button>' +
      '<span class="ad-saved">' + (view.saved ? "Last change: " + esc(view.saved.what) + ", " + ago(view.saved.at) : "Using the normal values") + "</span></div>" +
      '<div class="ad-grid">' +
      card("banner", "sound", "Banner message", sw("banner.on", "Show it on every page", S.banner.on) +
        '<label class="ad-f full"><span>Message (up to 160 letters)</span><span class="ad-in"><input type="text" data-t="banner.text" maxlength="160" value="' + esc(S.banner.text) + '" placeholder="Mock exams start on Monday. Good luck!"></span></label>' +
        '<label class="ad-f full"><span>Link (optional, a page like /exam/ or a full https:// address)</span><span class="ad-in"><input type="text" data-t="banner.link" maxlength="200" value="' + esc(S.banner.link) + '"></span></label>', true) +
      card("signin", "user", "Sign-in", sw("sign_in.students", "Pupils can sign in", S.sign_in.students) + sw("sign_in.nicknames", "Nickname and character changes", S.sign_in.nicknames) +
        '<p class="muted small">Changes reach each device within a few minutes.</p>') +
      card("offer", "building", "School opening offer", sw("school_offer.on", "Offer is running", S.school_offer.on) + '<div class="ad-fields">' +
        field("school_offer.pct", "Off the first year", "", 1, "%") + field("school_offer.first", "For the first", "", 1, "schools") + "</div>") +
      card("games", "play", "Games", '<p class="muted small">Off = no new games of it can start (use it if a game breaks in a lesson). Premium = Teacher and School plans only, once plans are built.</p><ul class="ad-games">' + g + "</ul>", true) +
      card("prices", "coin", "Prices", '<div class="ad-fields">' + money("prices.pro_m", "Pro a month") + money("prices.pro_y", "Pro a year") + money("prices.teacher_m", "Teacher a month") +
        money("prices.teacher_y", "Teacher a year") + money("prices.school_y", "School from, a year") + "</div>") +
      card("limits", "gauge", "Plan limits and trial", '<div class="ad-fields">' + field("limits.free_papers", "Free: papers a month") + field("limits.free_players", "Free: pupils per game") +
        field("limits.teacher_classes", "Teacher: classes") + field("limits.teacher_pupils", "Teacher: pupils") + field("trial_days", "Free trial", "", 1, "days") + "</div>") +
      card("codes", "tag", "Discount codes", codesHTML(), true) +
      "</div>" + '<p class="muted small ad-note">Prices, limits, trials, codes and Premium are only stored for now. They switch on when paid plans are built.</p>';
  }
  function get(k) { return k.split(".").reduce(function (o, p) { return o[p]; }, S); }
  function set(k, v) { var p = k.split("."), o = S; for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; }
  function dirty(el) { var f = el.closest("form"); if (f) { DIRTY[f.dataset.card] = 1; f.querySelector("[type=submit]").disabled = false; f.querySelector(".ad-msg").textContent = "Not saved yet"; } }
  function got(r, msg) {
    if (!r || !r.settings) { if (msg) msg.textContent = r && r.error === "bad_request" ? "Check the values: one isn't allowed." : r && r.error === "same_code" ? "Two codes have the same name." : "Couldn't save. Try again."; return; }
    var keep = S; view = r; B = r.settings; S = clone(B);
    document.dispatchEvent(new CustomEvent("mbz:adminview", { detail: r }));   // the Character style cards (avatar.js) follow Undo and Reset
    Object.keys(DIRTY).forEach(function (c) { KEYS[c].forEach(function (k) { S[k] = keep[k]; }); });
    draw();
    Object.keys(DIRTY).forEach(function (c) { var f = APP.querySelector('[data-card="' + c + '"]'); if (f) { f.querySelector("[type=submit]").disabled = false; f.querySelector(".ad-msg").textContent = "Not saved yet"; } });
  }
  // The Character style cards (avatar.js) save on their own: take the new copy so saving a card here can't undo them
  document.addEventListener("mbz:adminsettings", function (e) { if (B) got(e.detail); });
  function load() {
    A.call("GET", "/admin/settings").then(function (r) { if (r.settings) got(r); else APP.innerHTML = '<p class="muted">Can\'t load the settings right now. The site is using the normal values.</p>'; })
      .catch(function () { APP.innerHTML = '<p class="muted">Can\'t load the settings right now. The site is using the normal values.</p>'; });
  }
  function saveNow(card, what, msg) {
    var send = clone(B); KEYS[card].forEach(function (k) { send[k] = S[k]; });
    return A.call("POST", "/admin/settings", { settings: send, what: what }).then(function (r) {
      if (r.settings) delete DIRTY[card];
      got(r, msg);
      if (r.settings) { note("Saved: " + what); var f = APP.querySelector('[data-card="' + card + '"] .ad-msg'); if (f) f.textContent = "Saved"; }
    });
  }
  function note(t) { var el = APP.querySelector(".ad-saved"); if (el) el.textContent = t; try { localStorage.removeItem("mbz-cfg"); } catch (e) {} }

  APP.addEventListener("input", function (ev) {
    var el = ev.target;
    if (el.dataset.k) { set(el.dataset.k, el.value === "" ? 0 : Number(el.value)); dirty(el); }
    if (el.dataset.t) { set(el.dataset.t, el.value); dirty(el); }
  });
  APP.addEventListener("change", function (ev) {
    var el = ev.target;
    if (el.dataset.prem) {
      var id = el.dataset.prem, l = S.premium_games.filter(function (x) { return x !== id; });
      if (el.checked) l.push(id); S.premium_games = l; dirty(el);
    }
  });
  APP.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    var flip = function () { var on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); b.querySelector("b").textContent = on ? "On" : "Off"; return on; };
    if (b.dataset.sw) { set(b.dataset.sw, flip()); dirty(b); }
    if (b.dataset.game) { var on = flip(), id = b.dataset.game; S.games_off = S.games_off.filter(function (x) { return x !== id; }); if (!on) S.games_off.push(id); dirty(b); }
    if (b.dataset.codeOn) { S.codes[+b.dataset.codeOn].on = flip(); dirty(b); }
    if (b.dataset.codeDel) { S.codes.splice(+b.dataset.codeDel, 1); var f = b.closest("form"); var m = f.querySelector(".ad-msg"); saveNow("codes", "Discount codes", m); }
    if (b.id === "nc-add") {
      var v = function (id) { return document.getElementById(id).value; }, m2 = b.closest("form").querySelector(".ad-msg");
      var code = v("nc-code").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
      if (code.length < 3) { m2.textContent = "Give the code at least 3 letters or numbers."; return; }
      S.codes.push({ code: code, kind: v("nc-kind"), amount: Number(v("nc-amount")) || 0, months: Number(v("nc-months")) || 0, plans: v("nc-plans").split(","), max_uses: Number(v("nc-max")) || 0, ends: v("nc-ends"), on: true });
      saveNow("codes", "Discount codes", m2);
    }
    if (b.id === "ad-undo") A.call("POST", "/admin/settings/undo").then(function (r) { got(r); if (r.settings) note("Undone. " + (r.saved ? "Last change: " + r.saved.what : "Using the normal values")); });
    if (b.id === "ad-reset") {
      if (b.dataset.sure) A.call("POST", "/admin/settings/reset").then(function (r) { got(r); if (r.settings) note("Reset to normal. Press Undo to go back."); });
      else { b.dataset.sure = "1"; b.textContent = "Press again to reset"; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Reset all to normal"; } }, 4000); }
    }
  });
  APP.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = ev.target, m = f.querySelector(".ad-msg");
    m.textContent = "Saving...";
    saveNow(f.dataset.card, f.dataset.what, m).catch(function () { m.textContent = "Couldn't save. Try again."; });
  });
  load();
})();
