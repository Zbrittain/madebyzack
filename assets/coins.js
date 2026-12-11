/* /coins/: the Brittcoin log, teachers only. Adds up every student's Brittcoins by where they came from and what
   they were spent on (backend/api/rewards.mjs coinSummary), so prices and rewards can be kept balanced.
   The full list of award rules is in docs/brittcoins.md. Uses window.mbzReports (assets/reports.js) to call the API. */
(function () {
  var box = document.getElementById("coins");
  if (!box) return;
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  var u = load("mbz-user");
  if (!window.mbzReports || (!window.mbzPreview && (!u || u.role !== "teacher" || !(u.admin || u.owner) || !load("mbz-session")))) {
    box.innerHTML = '<p class="cl-empty">This page is for the site admin. <a href="/account/?teacher">Sign in</a> to see the Brittcoin log.</p>';
    return;
  }
  var GAMES = { bughunt: "Bug Hunt", bounty: "Bug Hunt (own pace)", draw: "Pixel Pictures", tycoon: "Server Tycoon", climb: "Cloud Climb",
                fish: "Data Fishing", geo: "Pin Point", fort: "Fort Fight", paint: "Paint Rush" };
  var NAMES = { daily: "Visiting on a new day", streak: "3 days in a row bonus", page: "Reading a topic page", exam: "Opening mark schemes",
                code: "Dotpath stars", gift: "Teacher gifts (badges)", game: "Games (old rule, before 9 Dec 2026)" };
  var SHOP = { hat: "Hats", pet: "Pets", top: "Tops", bottom: "Bottoms", shoes: "Shoes", glasses: "Glasses", gadget: "Gadgets", hair: "Hair", eyes: "Eyes", mouth: "Mouths" };
  function nameOf(k) {
    if (k.indexOf("prize:") === 0) return "Game prize: " + (GAMES[k.slice(6)] || k.slice(6));
    return NAMES[k] || k;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function n(x) { return Number(x || 0).toLocaleString("en-GB"); }
  function bars(obj, label) {
    var rows = Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    if (!rows.length) return '<p class="cl-empty">Nothing yet.</p>';
    var max = rows[0][1] || 1, total = rows.reduce(function (a, r) { return a + r[1]; }, 0);
    return '<ul class="cl-bars">' + rows.map(function (r) {
      return '<li><span class="cl-name">' + esc(label(r[0])) + '</span><span class="cl-track"><span class="cl-fill" style="width:' +
        Math.max(2, Math.round(100 * r[1] / max)) + '%"></span></span><span class="cl-num tabnum">' + n(r[1]) +
        ' <small>(' + Math.round(100 * r[1] / total) + '%)</small></span></li>';
    }).join("") + "</ul>";
  }
  function last30(recent) {
    var by = {};
    recent.forEach(function (l) { if (l[2] > 0) by[l[1]] = (by[l[1]] || 0) + l[2]; });
    return by;
  }
  function rules(X) {
    var list = [["Game prize", "+" + X.prizeTop + " for 1st place or the winning team, down to +" + X.prizeLow + " for last. Up to " + X.prizeDay + " a day. Signed-in players only."],
                ["Reading a topic page", "+" + X.page + ", once per page"], ["Visiting on a new day", "+" + X.daily],
                ["3 days in a row", "+" + X.streak3 + " bonus"], ["Dotpath", "+" + X.codeStar + " per new star, up to " + X.codeDay + " a day"],
                ["Teacher gift (badge)", "+25"]];
    return "<h2>The rules right now</h2><ul class=\"cl-rules\">" + list.map(function (r) { return "<li><b>" + esc(r[0]) + "</b> " + esc(r[1]) + "</li>"; }).join("") + "</ul>";
  }
  box.innerHTML = '<p class="cl-empty" role="status">Loading...</p>';
  window.mbzReports("/coins/summary", {}).then(function (j) {
    if (j._status !== 200 || !j.summary) { box.innerHTML = '<p class="cl-empty">The log didn\'t load. Please try again.</p>'; return; }
    var s = j.summary, earned = Object.keys(s.earned).reduce(function (a, k) { return a + s.earned[k]; }, 0),
        spent = Object.keys(s.spentOn).reduce(function (a, k) { return a + s.spentOn[k]; }, 0);
    box.innerHTML =
      '<div class="cl-tiles">' +
        '<div class="cl-tile"><b class="tabnum">' + n(s.students) + '</b><span>students with an account</span></div>' +
        '<div class="cl-tile"><b class="tabnum">' + n(s.active30) + '</b><span>earned in the last 30 days</span></div>' +
        '<div class="cl-tile"><b class="tabnum">' + n(earned) + '</b><span>Brittcoins given out (logged)</span></div>' +
        '<div class="cl-tile"><b class="tabnum">' + n(spent) + '</b><span>Brittcoins spent in the shop</span></div>' +
        '<div class="cl-tile"><b class="tabnum">' + n(s.unspent) + '</b><span>Brittcoins not spent yet</span></div>' +
      "</div>" +
      "<h2>Last 30 days, by where they came from</h2>" + bars(last30(s.recent || []), nameOf) +
      "<h2>All time, by where they came from</h2>" + bars(s.earned, nameOf) +
      (s.before ? '<p class="muted">Plus ' + n(s.before) + " Brittcoins earned before the log started on 9 December 2026.</p>" : "") +
      "<h2>What they were spent on</h2>" + bars(s.spentOn, function (k) { return SHOP[k] || k; }) +
      rules(j.catalog || {}) +
      '<p class="muted">Teachers are left out of these numbers. Every rule for giving Brittcoins is listed in the site\'s notes (docs/brittcoins.md).</p>';
  }).catch(function () { box.innerHTML = '<p class="cl-empty">The log didn\'t load. Please try again.</p>'; });
})();
