/* /reports/: every teacher report (bugs and additions), newest first. Admins only.
   Each report: a tick box to pick it, a Done button, Edit (kind, words, part of the page), Archive and Delete.
   Pick several with the tick boxes (or "Pick all on show"), then Copy for Claude, Mark done, Archive or Delete them
   together (2026-12-12, Zack). Archived reports are kept but only show under Archived and Everything.
   Uses window.mbzReports from assets/reports.js. */
(function () {
  var box = document.getElementById("rpl");
  if (!box) return;
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  var u = load("mbz-user");
  if (!window.mbzReports || (!window.mbzPreview && (!u || u.role !== "teacher" || !(u.admin || u.owner) || !load("mbz-session")))) {
    box.innerHTML = '<p class="rpl-empty">Sorry, this page is not available.</p>';
    return;
  }
  var ico = window.mbzReportIcon, call = window.mbzReports;
  var all = [], show = { kind: "all", state: "todo" }, shots = {}, big = {}, picked = {}, editing = null, sureDel = false, note = "";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function when(ms) {
    var d = new Date(ms);
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + ", " +
      d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  function inState(r, state) {
    if (state === "all") return true;
    if (state === "archived") return !!r.archived;
    return !r.archived && (state === "done") === !!r.done;
  }
  function shown(kind, state) {
    kind = kind || show.kind; state = state || show.state;
    return all.filter(function (r) { return (kind === "all" || r.kind === kind) && inState(r, state); });
  }
  function pickedList() { return all.filter(function (r) { return picked[r.id]; }); }
  function filters() {
    var k = [["all", "All"], ["bug", "Bugs"], ["idea", "Additions"]], s = [["todo", "To do"], ["done", "Done"], ["archived", "Archived"], ["all", "Everything"]];
    return '<div class="rpl-bar" role="group" aria-label="Show">' + k.map(function (x) {
      return '<button type="button" class="rpl-f" data-k="' + x[0] + '" aria-pressed="' + (show.kind === x[0]) + '">' +
        (x[0] !== "all" ? ico(x[0]) : "") + x[1] + ' <span class="n">' + shown(x[0], show.state).length + "</span></button>";
    }).join("") + "</div>" +
      '<div class="rpl-bar" role="group" aria-label="Which ones">' + s.map(function (x) {
        return '<button type="button" class="rpl-f" data-s="' + x[0] + '" aria-pressed="' + (show.state === x[0]) + '">' + x[1] +
          ' <span class="n">' + shown(show.kind, x[0]).length + "</span></button>";
      }).join("") + "</div>";
  }
  // the bar for the picked reports
  function actions(list) {
    var p = pickedList(), n = p.length, allOn = list.length && list.every(function (r) { return picked[r.id]; });
    var anyArch = p.some(function (r) { return r.archived; }), allDone = n && p.every(function (r) { return r.done; });
    return '<div class="rpl-act' + (n ? " on" : "") + '" role="group" aria-label="Picked reports">' +
      '<label class="rpl-all"><input type="checkbox" class="rpl-allbox"' + (allOn ? " checked" : "") + "> Pick all on show</label>" +
      '<span class="rpl-count">' + (n ? n + " picked" : "Tick reports to pick them") + "</span>" +
      (n ? '<button type="button" class="rpl-f rpl-a" data-a="copy">' + ico("copy") + "Copy for Claude</button>" +
        '<button type="button" class="rpl-f rpl-a" data-a="done">' + ico("tick") + (allDone ? "Mark not done" : "Mark complete") + "</button>" +
        '<button type="button" class="rpl-f rpl-a" data-a="archive">' + ico("box") + (anyArch ? "Take out of archive" : "Archive") + "</button>" +
        '<button type="button" class="rpl-f rpl-a rpl-bad" data-a="delete">' + ico("bin") + (sureDel ? "Tap again to delete " + n + " for good" : "Delete") + "</button>" +
        '<button type="button" class="rp-unsec rpl-a" data-a="clear">Untick all</button>' : "") +
      '<span class="rpl-copied" role="status" aria-live="polite">' + esc(note) + "</span></div>";
  }
  function editForm(r) {
    return '<div class="rpl-edit"><div class="rpl-bar" role="group" aria-label="What is it?">' +
      [["bug", "A bug"], ["idea", "An addition"]].map(function (x) {
        return '<button type="button" class="rpl-f rpl-ek" data-ek="' + x[0] + '" aria-pressed="' + (editing.kind === x[0]) + '">' + ico(x[0]) + x[1] + "</button>";
      }).join("") + "</div>" +
      '<label class="rp-lbl" for="rpl-et">Describe it</label><textarea id="rpl-et" rows="4">' + esc(editing.text) + "</textarea>" +
      '<label class="rp-lbl" for="rpl-es">Part of the page</label><input id="rpl-es" type="text" maxlength="200" value="' + esc(editing.section) + '">' +
      '<div class="rp-row"><span class="rpl-emsg" role="status"></span><button type="button" class="stepbtn rpl-ecancel">Cancel</button>' +
      '<button type="button" class="stepbtn rp-save rpl-esave">Save changes</button></div></div>';
  }
  function row(r) {
    var label = r.kind === "bug" ? "Bug" : "Addition";
    var cls = (r.done ? "done " : "") + (r.archived ? "arch " : "") + (picked[r.id] ? "picked" : "");
    var ed = editing && editing.id === r.id;
    return '<li data-id="' + esc(r.id) + '" class="' + cls.trim() + '">' +
      '<label class="rpl-pick"><input type="checkbox" class="rpl-box"' + (picked[r.id] ? " checked" : "") + ' aria-label="Pick this report"></label>' +
      '<div class="rpl-main">' +
      '<div class="rpl-meta"><span class="rpl-kind ' + esc(r.kind) + '">' + ico(r.kind) + label + "</span>" +
      '<a class="rpl-page" href="' + esc(r.page || "/") + '">' + esc(r.title || r.page || "Home") + "</a>" +
      (r.section ? "<span>" + esc(r.section) + "</span>" : "") + (r.archived ? '<span class="rpl-chip">Archived</span>' : "") +
      '<button type="button" class="rpl-tick" aria-pressed="' + !!r.done + '">' + ico("tick") + (r.done ? "Done" : "Mark done") + "</button></div>" +
      (ed ? editForm(r) : '<p class="rpl-text">' + esc(r.text) + "</p>") +
      (r.quote ? '<p class="rpl-q">' + esc(r.quote) + "</p>" : "") +
      (r.where ? '<p class="rpl-where">' + esc(r.where) + "</p>" : "") +
      (r.area ? '<p class="rpl-where rpl-area">' + esc(r.area) + "</p>" : "") +
      (r.shot ? (shots[r.id] ? '<button type="button" class="rpl-pic' + (big[r.id] ? " big" : "") + '" aria-label="' + (big[r.id] ? "Make the picture smaller" : "Make the picture bigger") + '"><img alt="Picture of the page when it was reported" src="' + esc(shots[r.id]) + '"></button>' :
        '<p><button type="button" class="stepbtn rpl-show">Show picture' + (r.area ? " of the picked area" : " of the page") + "</button></p>") : "") +
      '<div class="rpl-meta"><span>' + esc(when(r.at)) + (r.by ? " by " + esc(r.by) : "") + "</span>" +
      (r.editedAt ? "<span>Edited " + esc(when(r.editedAt)) + "</span>" : "") +
      (r.done && r.doneAt ? "<span>Done " + esc(when(r.doneAt)) + "</span>" : "") +
      '<span class="rpl-tools">' + (ed ? "" : '<button type="button" class="rpl-lnk rpl-editb">' + ico("edit") + "Edit</button>") +
      '<button type="button" class="rpl-lnk rpl-arch">' + ico("box") + (r.archived ? "Take out of archive" : "Archive") + "</button>" +
      '<button type="button" class="rpl-lnk rpl-del">' + ico("bin") + "Delete</button></span></div></div></li>";
  }
  function paint() {
    var list = shown(), keep = document.activeElement && document.activeElement.id;
    box.innerHTML = filters() + (all.length ? '<p class="rpl-copyrow"><button type="button" class="rpl-f rpl-copy">' + ico("copy") + 'Copy all on show for Claude</button> <button type="button" class="rpl-f rpl-sheet">' + ico("list") + "Copy the Google Sheet formula</button> <button type=\"button\" class=\"rpl-f rpl-claude\">" + ico("key") + "Copy the link for Claude</button></p>" + actions(list) : "") +
      (list.length ? '<ul class="rpl">' + list.map(row).join("") + "</ul>" :
      '<p class="rpl-empty">' + (all.length ? "Nothing here." : "No reports yet. On any page, press Alt+T (Option+T on a Mac), or use Report in the settings gear, to add one.") + "</p>");
    if (keep && document.getElementById(keep)) document.getElementById(keep).focus();
  }
  function say(t) { note = t; var o = box.querySelector(".rpl-copied"); if (o) o.textContent = t; }
  function find(id) { for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; }
  function reload(t) {
    return call("/reports/list").then(function (j) { if (j._status === 200) { all = j.reports || []; } say(t || ""); paint(); });
  }
  // send one change for one or more reports; on a failure the list is loaded again from the server
  function send(path, body, okText) {
    call(path, body).then(function (j) { if (j._status === 200) { say(okText || ""); } else reload("That didn't save. Please try again."); },
      function () { reload("That didn't save. Check the internet connection."); });
  }
  function bulk(a) {
    var p = pickedList(), ids = p.map(function (r) { return r.id; });
    if (a !== "delete") sureDel = false;
    if (a === "clear") { picked = {}; note = ""; paint(); return; }
    if (!ids.length) return;
    if (a === "copy") { copyText(fmt(p), "Copied " + p.length + ". Paste it into the chat."); return; }
    if (a === "done") {
      var to = !p.every(function (r) { return r.done; }), now = Date.now();
      p.forEach(function (r) { r.done = to ? 1 : 0; r.doneAt = to ? now : 0; });
      note = ""; paint(); send("/reports/done", { ids: ids, done: to }, (to ? "Marked complete: " : "Marked not done: ") + ids.length);
      return;
    }
    if (a === "archive") {
      var arch = !p.some(function (r) { return r.archived; });
      p.forEach(function (r) { r.archived = arch ? 1 : 0; });
      picked = {}; note = ""; paint(); send("/reports/archive", { ids: ids, archived: arch }, (arch ? "Archived: " : "Taken out of archive: ") + ids.length);
      return;
    }
    if (a === "delete") {
      if (!sureDel) { sureDel = true; paint(); return; }
      sureDel = false; all = all.filter(function (r) { return !picked[r.id]; }); picked = {}; note = ""; paint();
      send("/reports/delete", { ids: ids }, "Deleted: " + ids.length);
    }
  }
  box.addEventListener("change", function (e) {
    if (e.target.classList.contains("rpl-allbox")) {
      var on = e.target.checked; shown().forEach(function (r) { if (on) picked[r.id] = 1; else delete picked[r.id]; });
      sureDel = false; note = ""; paint(); return;
    }
    if (e.target.classList.contains("rpl-box")) {
      var li = e.target.closest("li[data-id]"), id = li && li.getAttribute("data-id");
      if (e.target.checked) picked[id] = 1; else delete picked[id];
      sureDel = false; note = ""; paint();
      var again = box.querySelector('li[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"] .rpl-box'); if (again) again.focus();
    }
  });
  box.addEventListener("click", function (e) {
    if (e.target.closest(".rpl-copy")) { copyText(fmt(shown()), "Copied. Paste it into the chat."); return; }
    if (e.target.closest(".rpl-sheet")) { copySheet(); return; }
    if (e.target.closest(".rpl-claude")) { copyClaude(); return; }
    var a = e.target.closest(".rpl-a"); if (a) { bulk(a.getAttribute("data-a")); return; }
    var f = e.target.closest(".rpl-f:not(.rpl-ek)");
    if (f && (f.dataset.k || f.dataset.s)) { if (f.dataset.k) show.kind = f.dataset.k; if (f.dataset.s) show.state = f.dataset.s; sureDel = false; paint(); return; }
    var li = e.target.closest("li[data-id]"); if (!li) return;
    var r = find(li.getAttribute("data-id")); if (!r) return;
    if (e.target.closest(".rpl-ek")) { editing.kind = e.target.closest(".rpl-ek").getAttribute("data-ek"); keepEdit(li); paint(); return; }
    if (e.target.closest(".rpl-editb")) { editing = { id: r.id, kind: r.kind, text: r.text, section: r.section || "" }; paint(); var t = document.getElementById("rpl-et"); if (t) t.focus(); return; }
    if (e.target.closest(".rpl-ecancel")) { editing = null; paint(); return; }
    if (e.target.closest(".rpl-esave")) {
      keepEdit(li);
      var text = editing.text.trim();
      if (!text) { li.querySelector(".rpl-emsg").textContent = "Type a few words first."; return; }
      var before = { kind: r.kind, text: r.text, section: r.section };
      r.kind = editing.kind; r.text = text; r.section = editing.section.trim(); r.editedAt = Date.now(); editing = null; paint();
      call("/reports/edit", { id: r.id, kind: r.kind, text: r.text, section: r.section }).then(function (j) {
        if (j._status !== 200) { Object.assign(r, before); paint(); say("That didn't save. Please try again."); } else say("Changes saved.");
      }, function () { Object.assign(r, before); paint(); say("That didn't save. Check the internet connection."); });
      return;
    }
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
      send("/reports/done", { id: r.id, done: to });
      return;
    }
    if (e.target.closest(".rpl-arch")) {
      r.archived = r.archived ? 0 : 1; delete picked[r.id]; paint();
      send("/reports/archive", { id: r.id, archived: !!r.archived }, r.archived ? "Archived. See it under Archived." : "Taken out of archive.");
      return;
    }
    var del = e.target.closest(".rpl-del");
    if (del) {
      if (del.getAttribute("data-sure") !== "1") { del.setAttribute("data-sure", "1"); del.lastChild.textContent = "Tap again to delete for good"; return; }
      all = all.filter(function (x) { return x !== r; }); delete picked[r.id]; paint();
      send("/reports/delete", { id: r.id });
    }
  });
  function keepEdit(li) {
    var t = li.querySelector("#rpl-et"), s = li.querySelector("#rpl-es");
    if (editing && t) editing.text = t.value; if (editing && s) editing.section = s.value;
  }
  // the formula for cell A1 of Zack's Google Sheet: it pulls in every report and refreshes about once an hour
  function copySheet() {
    call("/reports/sheetlink", {}).then(function (j) {
      if (j._status !== 200 || !j.link) { say("Couldn't get the sheet link. Please try again."); return; }
      copyText('=IMPORTDATA("' + j.link + '")', "Copied. Paste it into cell A1 of the Google Sheet.");
    }, function () { say("Couldn't get the sheet link. Please try again."); });
  }
  // a private link that lets Claude read every report (with pictures) and tick them off, so nothing needs copying.
  // Paste it into a Claude chat once; Claude keeps it in the project's private memory.
  function copyClaude() {
    call("/reports/claudelink", {}).then(function (j) {
      if (j._status !== 200 || !j.link) { say("Couldn't get the link. Please try again."); return; }
      copyText("Reports link for Claude (private, keep it in project memory): " + j.link, "Copied. Paste it into a Claude chat once.");
    }, function () { say("Couldn't get the link. Please try again."); });
  }
  function copyText(txt, okMsg) {
    function done(ok) { say(ok ? okMsg : "Couldn't copy. Please try again."); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(false); });
    else { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { done(document.execCommand("copy")); } catch (e) { done(false); } t.remove(); }
  }
  // plain text of some reports, with full page links and the picked area, to paste into a Claude chat
  function fmt(list) {
    return "MadeByZack teacher reports (" + list.length + ")\n\n" + list.map(function (r, i) {
      return (i + 1) + ". " + (r.kind === "bug" ? "BUG" : "ADDITION") + (r.done ? " (done)" : "") + (r.archived ? " (archived)" : "") +
        "\n   Page: " + (r.title || "") + " " + location.origin + (r.page || "/") +
        (r.section ? "\n   Part of page: " + r.section : "") + (r.quote ? "\n   Highlighted: \"" + r.quote.replace(/\s+/g, " ") + "\"" : "") +
        (r.where ? "\n   On screen: " + r.where.replace(/\n/g, "\n     ") : "") + (r.view ? "\n   Screen size: " + r.view : "") +
        (r.area ? "\n   " + r.area.replace(/\n/g, "\n   ") : "") +
        (r.shot ? "\n   (Has a screenshot" + (r.area ? " of the picked area" : "") + " on the reports page)" : "") +
        "\n   " + r.text.replace(/\n/g, "\n   ") + "\n   Reported: " + when(r.at) + (r.editedAt ? ", edited " + when(r.editedAt) : "");
    }).join("\n\n");
  }
  box.innerHTML = '<p class="rpl-empty">Loading reports...</p>';
  call("/reports/list").then(function (j) {
    if (j._status === 200) { all = j.reports || []; paint(); }
    else if (j._status === 401) box.innerHTML = '<p class="rpl-empty">You\'ve been signed out. <a href="/account/?teacher">Sign in as a teacher</a> again.</p>';
    else box.innerHTML = '<p class="rpl-empty">Reports could not be loaded. Please refresh the page.</p>';
  }, function () { box.innerHTML = '<p class="rpl-empty">Reports could not be loaded. Check the internet connection and refresh.</p>'; });
})();
