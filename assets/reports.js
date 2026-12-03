/* Teacher reports. Teachers (signed in through /account/?teacher) get a small gold "Report" button at the bottom
   of every page. It opens a pop-up to record a bug, or an idea for something to add, on that page. Reports are
   saved by the sign-in API (backend/api/reports.mjs) and listed at /reports/, where they can be ticked off.
   If some text is highlighted when Report is pressed, it is saved with the report. */
(function () {
  var me = document.currentScript, API = String((me && me.getAttribute("data-api")) || "").replace(/\/+$/, "");
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  var u = load("mbz-user");
  if (!API || !u || u.role !== "teacher" || !load("mbz-session")) return;
  var I = {
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 11v9M7 12H3M21 12h-4M7 17l-3 2M17 17l3 2M7.5 9L5 6.5M16.5 9L19 6.5M9 7a3 3 0 0 1 6 0"/>',
    idea: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3M16 7l3 3M14 9l2 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    list: '<path d="M10 6h11M10 12h11M10 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7"/>'
  };
  function ico(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + I[n] + "</svg>"; }
  window.mbzReportIcon = ico;
  function call(path, body) {
    return fetch(API + path, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + load("mbz-session") }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  window.mbzReports = call;
  if (location.pathname.indexOf("/reports/") === 0) return;   // the list page has no Report button

  var fab = document.createElement("button");
  fab.type = "button"; fab.className = "rp-fab";
  fab.innerHTML = ico("flag") + "<span>Report</span>";
  fab.setAttribute("aria-label", "Teacher only: report a bug or an idea for this page");
  fab.addEventListener("mousedown", function (e) { e.preventDefault(); });   // keep any highlighted text
  document.body.appendChild(fab);

  // the heading of the part of the page in view (or around the highlighted text)
  function sectionAt(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    var sec = el && el.closest("section[id]");
    if (!sec) {
      var all = document.querySelectorAll("main section[id]"), best = null;
      for (var i = 0; i < all.length; i++) { if (all[i].getBoundingClientRect().top < window.innerHeight * 0.4) best = all[i]; }
      sec = best;
    }
    var h = sec && sec.querySelector("h2,h3");
    return h ? h.textContent.trim() : "";
  }

  var last = null;
  fab.addEventListener("click", function () {
    var s = window.getSelection(), quote = "", node = null;
    if (s && !s.isCollapsed && !(s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest(".rp-box"))) {
      quote = s.toString().trim().slice(0, 1500); node = s.anchorNode;
    }
    open(quote, sectionAt(node));
  });

  function open(quote, section) {
    last = document.activeElement;
    var h1 = document.querySelector("main h1");
    var pageName = (h1 ? h1.textContent : document.title.split(" · ")[0]).trim();
    var kind = "";
    var wrap = document.createElement("div");
    wrap.className = "rp-wrap";
    wrap.innerHTML =
      '<div class="rp-box" role="dialog" aria-modal="true" aria-labelledby="rp-h">' +
      '<div class="rp-top"><span class="tonly">' + ico("key") + 'Teacher only</span>' +
      '<button type="button" class="rp-x" aria-label="Close">' + ico("close") + "</button></div>" +
      '<h2 id="rp-h">Report on this page</h2>' +
      '<p class="rp-page"></p>' +
      '<fieldset class="rp-kinds"><legend>What is it?</legend>' +
      '<button type="button" class="rp-kind" data-kind="bug" aria-pressed="false">' + ico("bug") + "<b>A bug</b><span>Something is wrong or broken</span></button>" +
      '<button type="button" class="rp-kind" data-kind="idea" aria-pressed="false">' + ico("idea") + "<b>An addition</b><span>Something to add or improve</span></button></fieldset>" +
      '<p class="rp-sec" hidden><span>Part of the page:</span> <b></b> <button type="button" class="rp-unsec">Remove</button></p>' +
      '<blockquote class="rp-q" hidden></blockquote>' +
      '<label for="rp-text" class="rp-lbl">Describe it</label>' +
      '<textarea id="rp-text" rows="5" placeholder="What did you spot, or what should be added?"></textarea>' +
      '<p class="rp-msg" role="status" aria-live="polite"></p>' +
      '<div class="rp-row"><a class="rp-all" href="/reports/">' + ico("list") + "<span>See all reports</span></a>" +
      '<button type="button" class="stepbtn rp-cancel">Cancel</button>' +
      '<button type="button" class="stepbtn rp-save">Save report</button></div></div>';
    wrap.querySelector(".rp-page").textContent = pageName;
    if (section && section !== pageName) { var sp = wrap.querySelector(".rp-sec"); sp.hidden = false; sp.querySelector("b").textContent = section; }
    if (quote) { var q = wrap.querySelector(".rp-q"); q.hidden = false; q.textContent = quote; }
    document.body.appendChild(wrap);
    var ta = wrap.querySelector("textarea"), msg = wrap.querySelector(".rp-msg"), save = wrap.querySelector(".rp-save");
    var kinds = wrap.querySelectorAll(".rp-kind");
    kinds[0].focus();
    Array.prototype.forEach.call(kinds, function (b) {
      b.addEventListener("click", function () {
        kind = b.getAttribute("data-kind");
        Array.prototype.forEach.call(kinds, function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        msg.textContent = ""; ta.focus();
      });
    });
    wrap.querySelector(".rp-unsec").addEventListener("click", function () { section = ""; wrap.querySelector(".rp-sec").hidden = true; });
    function close() { wrap.remove(); document.removeEventListener("keydown", onKey, true); if (last && last.focus) last.focus(); }
    function onKey(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key === "Tab") {   // keep the keyboard inside the pop-up
        var f = wrap.querySelectorAll("button:not([hidden]),textarea,a[href]"), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    }
    document.addEventListener("keydown", onKey, true);
    wrap.querySelector(".rp-x").addEventListener("click", close);
    wrap.querySelector(".rp-cancel").addEventListener("click", close);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    save.addEventListener("click", function () {
      var text = ta.value.trim();
      if (!kind) { msg.textContent = "Pick A bug or An addition first."; kinds[0].focus(); return; }
      if (!text) { msg.textContent = "Type a few words about it first."; ta.focus(); return; }
      save.disabled = true; msg.textContent = "Saving...";
      call("/reports/add", { kind: kind, text: text, page: location.pathname + location.hash, title: pageName, section: section, quote: quote })
        .then(function (j) {
          if (j._status === 200) {
            wrap.querySelector(".rp-box").innerHTML =
              '<div class="rp-done">' + ico("tick") + "<h2>Report saved</h2><p>You can see it, and tick it off, on the reports list.</p>" +
              '<div class="rp-row"><a class="rp-all" href="/reports/">' + ico("list") + '<span>See all reports</span></a><button type="button" class="stepbtn rp-ok">Close</button></div></div>';
            var ok = wrap.querySelector(".rp-ok"); ok.addEventListener("click", close); ok.focus();
          } else {
            save.disabled = false;
            msg.textContent = j._status === 401 ? "You've been signed out. Sign in again as a teacher, then try again." :
              j._status === 403 ? "Only teachers can save reports." : "That didn't save. Please try again.";
          }
        }, function () { save.disabled = false; msg.textContent = "That didn't save. Check the internet connection and try again."; });
    });
  }
})();
