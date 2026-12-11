/* /reports/: every teacher report (bugs and additions), newest first, with a tick to mark each one done.
   Uses window.mbzReports from assets/reports.js. */
(function () {
  var box = document.getElementById("rpl");
  if (!box) return;
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  var u = load("mbz-user");
  if (!window.mbzReports || (!window.mbzPreview && (!u || u.role !== "teacher" || !(u.admin || u.owner) || !load("mbz-session")))) {
    box.innerHTML = '<p class="rpl-empty">This page is for the site admin. <a href="/account/?teacher">Sign in</a> to see the reports.</p>';
    return;
  }
  var ico = window.mbzReportIcon, call = window.mbzReports;
  var all = [], show = { kind: "all", state: "todo" }, shots = {}, big = {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function when(ms) {
    var d = new Date(ms);
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + ", " +
      d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  function count(kind, state) {
    return all.filter(function (r) { return (kind === "all" || r.kind === kind) && (state === "all" || (state === "done") === !!r.done); }).length;
  }
  function filters() {
    var k = [["all", "All"], ["bug", "Bugs"], ["idea", "Additions"]], s = [["todo", "To do"], ["done", "Done"], ["all", "Everything"]];
    return '<div class="rpl-bar" role="group" aria-label="Show">' + k.map(function (x) {
      return '<button type="button" class="rpl-f" data-k="' + x[0] + '" aria-pressed="' + (show.kind === x[0]) + '">' +
        (x[0] !== "all" ? ico(x[0]) : "") + x[1] + ' <span class="n">' + count(x[0], show.state) + "</span></button>";
    }).join("") + "</div>" +
      '<div class="rpl-bar" role="group" aria-label="Which ones">' + s.map(function (x) {
        return '<button type="button" class="rpl-f" data-s="' + x[0] + '" aria-pressed="' + (show.state === x[0]) + '">' + x[1] +
          ' <span class="n">' + count(show.kind, x[0]) + "</span></button>";
      }).join("") + "</div>";
  }
  function row(r) {
    var label = r.kind === "bug" ? "Bug" : "Addition";
    return '<li data-id="' + esc(r.id) + '"' + (r.done ? ' class="done"' : "") + ">" +
      '<button type="button" class="rpl-tick" aria-pressed="' + !!r.done + '" aria-label="' + (r.done ? "Done. Tap to mark as not done" : "Mark as done") + '">' + ico("tick") + "</button>" +
      "<div>" +
      '<div class="rpl-meta"><span class="rpl-kind ' + esc(r.kind) + '">' + ico(r.kind) + label + "</span>" +
      '<a class="rpl-page" href="' + esc(r.page || "/") + '">' + esc(r.title || r.page || "Home") + "</a>" +
      (r.section ? "<span>" + esc(r.section) + "</span>" : "") + "</div>" +
      '<p class="rpl-text">' + esc(r.text) + "</p>" +
      (r.quote ? '<p class="rpl-q">' + esc(r.quote) + "</p>" : "") +
      (r.where ? '<p class="rpl-where">' + esc(r.where) + "</p>" : "") +
      (r.shot ? (shots[r.id] ? '<button type="button" class="rpl-pic' + (big[r.id] ? " big" : "") + '" aria-label="' + (big[r.id] ? "Make the picture smaller" : "Make the picture bigger") + '"><img alt="Picture of the page when it was reported" src="' + esc(shots[r.id]) + '"></button>' :
        '<p><button type="button" class="stepbtn rpl-show">Show picture of the page</button></p>') : "") +
      '<div class="rpl-meta"><span>' + esc(when(r.at)) + (r.by ? " by " + esc(r.by) : "") + "</span>" +
      (r.done && r.doneAt ? "<span>Done " + esc(when(r.doneAt)) + "</span>" : "") +
      '<button type="button" class="rpl-del">Delete</button></div></div></li>';
  }
  function paint() {
    var list = all.filter(function (r) { return (show.kind === "all" || r.kind === show.kind) && (show.state === "all" || (show.state === "done") === !!r.done); });
    box.innerHTML = filters() + (list.length ? '<p class="rpl-copyrow"><button type="button" class="rpl-f rpl-copy">' + ico("list") + 'Copy this list for Claude</button> <button type="button" class="rpl-f rpl-sheet">' + ico("list") + 'Copy the Google Sheet formula</button> <span class="rpl-copied" role="status" aria-live="polite"></span></p>' : "") + (list.length ? '<ul class="rpl">' + list.map(row).join("") + "</ul>" :
      '<p class="rpl-empty">' + (all.length ? "Nothing here." : "No reports yet. On any page, press Alt+T (Option+T on a Mac), or use Report in the settings gear, to add one.") + "</p>");
  }
  function find(id) { for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; }
  box.addEventListener("click", function (e) {
    if (e.target.closest(".rpl-copy")) { copyList(); return; }
    if (e.target.closest(".rpl-sheet")) { copySheet(); return; }
    var f = e.target.closest(".rpl-f");
    if (f) { if (f.dataset.k) show.kind = f.dataset.k; if (f.dataset.s) show.state = f.dataset.s; paint(); return; }
    var li = e.target.closest("li[data-id]"); if (!li) return;
    var r = find(li.getAttribute("data-id")); if (!r) return;
    if (e.target.closest(".rpl-pic")) { big[r.id] = !big[r.id]; paint(); return; }
    var sb = e.target.closest(".rpl-show");
    if (sb) {
      sb.disabled = true; sb.textContent = "Loading picture...";
      call("/reports/shot", { id: r.id }).then(function (j) {
        if (j._status === 200 && j.img) { shots[r.id] = j.img; paint(); } else { sb.disabled = false; sb.textContent = "Picture not found. Try again"; }
      }, function () { sb.disabled = false; sb.textContent = "Couldn't load. Try again"; });
      return;
    }
    if (e.target.closest(".rpl-tick")) {
      var to = !r.done;
      r.done = to ? 1 : 0; r.doneAt = to ? Date.now() : 0; paint();
      call("/reports/done", { id: r.id, done: to }).then(function (j) { if (j._status !== 200) { r.done = to ? 0 : 1; paint(); msg("That didn't save. Please try again."); } });
      return;
    }
    var del = e.target.closest(".rpl-del");
    if (del) {
      if (del.getAttribute("data-sure") !== "1") { del.setAttribute("data-sure", "1"); del.textContent = "Tap again to delete for good"; return; }
      all = all.filter(function (x) { return x !== r; }); paint();
      call("/reports/delete", { id: r.id }).then(function (j) { if (j._status !== 200) { msg("That didn't delete. Please refresh the page."); } });
    }
  });
  // the formula for cell A1 of Zack's Google Sheet: it pulls in every report and refreshes about once an hour
  function copySheet() {
    var out = box.querySelector(".rpl-copied");
    call("/reports/sheetlink", {}).then(function (j) {
      if (j._status !== 200 || !j.link) { if (out) out.textContent = "Couldn't get the sheet link. Please try again."; return; }
      copyText('=IMPORTDATA("' + j.link + '")', "Copied. Paste it into cell A1 of the Google Sheet.");
    }, function () { if (out) out.textContent = "Couldn't get the sheet link. Please try again."; });
  }
  function copyText(txt, okMsg) {
    var out = box.querySelector(".rpl-copied");
    function done(ok) { if (out) out.textContent = ok ? okMsg : "Couldn't copy. Please try again."; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(false); });
    else { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { done(document.execCommand("copy")); } catch (e) { done(false); } t.remove(); }
  }
  // plain text of the reports on show, with full page links, to paste into a Claude chat
  function copyList() {
    var list = all.filter(function (r) { return (show.kind === "all" || r.kind === show.kind) && (show.state === "all" || (show.state === "done") === !!r.done); });
    var txt = "MadeByZack teacher reports (" + list.length + ")\n\n" + list.map(function (r, i) {
      return (i + 1) + ". " + (r.kind === "bug" ? "BUG" : "ADDITION") + (r.done ? " (done)" : "") + "\n   Page: " + (r.title || "") + " " + location.origin + (r.page || "/") +
        (r.section ? "\n   Part of page: " + r.section : "") + (r.quote ? "\n   Highlighted: \"" + r.quote.replace(/\s+/g, " ") + "\"" : "") +
        (r.where ? "\n   On screen: " + r.where.replace(/\n/g, "\n     ") : "") + (r.view ? "\n   Screen size: " + r.view : "") + (r.shot ? "\n   (Has a screenshot on the reports page)" : "") +
        "\n   " + r.text.replace(/\n/g, "\n   ") + "\n   Reported: " + when(r.at);
    }).join("\n\n");
    var out = box.querySelector(".rpl-copied");
    function done(ok) { if (out) out.textContent = ok ? "Copied. Paste it into the chat." : "Couldn't copy. Select the list and copy it instead."; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(false); });
    else { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { done(document.execCommand("copy")); } catch (e) { done(false); } t.remove(); }
  }
  function msg(t) { var m = document.getElementById("rpl-msg"); if (m) { m.textContent = t; m.hidden = false; } }
  box.innerHTML = '<p class="rpl-empty">Loading reports...</p>';
  call("/reports/list").then(function (j) {
    if (j._status === 200) { all = j.reports || []; paint(); }
    else if (j._status === 401) box.innerHTML = '<p class="rpl-empty">You\'ve been signed out. <a href="/account/?teacher">Sign in as a teacher</a> again.</p>';
    else box.innerHTML = '<p class="rpl-empty">Reports could not be loaded. Please refresh the page.</p>';
  }, function () { box.innerHTML = '<p class="rpl-empty">Reports could not be loaded. Check the internet connection and refresh.</p>'; });
})();
