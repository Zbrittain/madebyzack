/* "Set for a class" on the Lessons page (Zack, 2026-12-11): pick one of your timetable classes, then one of its
   next lessons, and the lesson is attached to that class on that date and period (My day, tt.res "c|class|date|period").
   No dropdowns: a side panel with class buttons, then date buttons. Buttons carry data-assign (link or built:/mine: id)
   and data-at (title). Uses GET/POST /timetable. */
(function () {
  var A = window.MBZA, rows = null, offs = [], res = [], pick = null, cls = "", msg = "", box = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
  var mins = function (t) { var m = /(\d+):(\d+)/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : 0; };
  var off = function (d) { var k = iso(d); return (offs || []).some(function (o) { return o.from <= k && k <= o.to; }); };
  var classes = function () { var gs = []; (rows || []).forEach(function (r) { if (/\//.test(r.g || "") && gs.indexOf(r.g) < 0) gs.push(r.g); }); return gs.sort(); };
  var yr = function (g) { var m = /^(\d{1,2})/.exec(g || ""); return m ? Math.min(+m[1], 11) : 0; };
  function next(g) {   // the class's next 6 lessons from now
    var out = [], t = new Date(), nowM = t.getHours() * 60 + t.getMinutes();
    for (var k = 0; k < 90 && out.length < 6; k++) {
      var d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + k), wd = (d.getDay() + 6) % 7;
      if (off(d)) continue;
      (rows || []).filter(function (r) { return r.g === g && r.d === wd && (k > 0 || mins(r.e) > nowM); }).sort(function (a, b) { return mins(a.s) - mins(b.s); })
        .forEach(function (r) { if (out.length < 6) out.push({ d: d, p: r.p, s: r.s }); });
    }
    return out;
  }
  function draw() {
    if (!box) return;
    var h = '<div class="as-hd"><div><span class="as-k">Set for a class</span><h2>' + esc(pick.t) + '</h2></div><button type="button" class="as-x" data-asx aria-label="Close">Close</button></div>';
    var u = A && A.load && A.load("mbz-user");
    if (!u || u.role !== "teacher") h += '<p>Sign in as a teacher to set lessons for your classes.</p><p><a class="btn" href="/account/?teacher&back=%2Fteach%2F">Teacher sign in</a></p>';
    else if (rows === null) h += "<p>Loading your classes...</p>";
    else if (!classes().length) h += '<p>Your timetable has no classes yet. Add them on <a href="/my-day/">My day</a> with Edit, then come back.</p>';
    else {
      h += '<p class="as-q">1. Which class?</p><div class="as-chips">' + classes().map(function (g) { return '<button type="button" class="as-c y' + yr(g) + '" data-asg="' + esc(g) + '" aria-pressed="' + (g === cls) + '">' + esc(g) + "</button>"; }).join("") + "</div>";
      if (cls) {
        var n = next(cls);
        h += '<p class="as-q">2. Which lesson?</p>' + (n.length ? '<div class="as-dates">' + n.map(function (x, i) {
          return '<button type="button" class="as-d" data-asd="' + iso(x.d) + "|" + esc(x.p) + '"><b>' + (i === 0 ? "Next lesson" : DAYS[(x.d.getDay() + 6) % 7] + " " + x.d.getDate() + " " + MON[x.d.getMonth()]) + "</b><span>" + (i === 0 ? DAYS[(x.d.getDay() + 6) % 7] + " " + x.d.getDate() + " " + MON[x.d.getMonth()] + ", " : "") + "P" + esc(String(x.p).replace(/^P/, "")) + " at " + esc(x.s) + "</span></button>";
        }).join("") + "</div>" : "<p>No lessons for " + esc(cls) + " coming up.</p>");
      }
    }
    h += '<p class="as-msg" role="status">' + msg + "</p>";
    box.querySelector(".as-in").innerHTML = h;
  }
  function open(u, t) {
    pick = { u: u, t: t }; msg = ""; cls = cls && classes().indexOf(cls) >= 0 ? cls : "";
    if (!box) {
      box = document.createElement("div"); box.className = "as-wrap";
      box.innerHTML = '<div class="as-bg" data-asx></div><aside class="as-in" role="dialog" aria-label="Set for a class"></aside>';
      document.body.appendChild(box);
      box.addEventListener("click", click);
    }
    box.hidden = false; draw();
    var u0 = A && A.load && A.load("mbz-user");
    if (rows === null && u0 && u0.role === "teacher") A.call("GET", "/timetable").then(function (j) { var t2 = j && j.timetable || {}; rows = t2.rows || []; offs = t2.days || []; res = t2.res || []; draw(); }, function () { rows = []; draw(); });
  }
  function click(ev) {
    var b = ev.target.closest("[data-asx],[data-asg],[data-asd]"); if (!b) return;
    if (b.hasAttribute("data-asx")) { box.hidden = true; return; }
    if (b.dataset.asg) { cls = b.dataset.asg; msg = ""; draw(); return; }
    var dp = b.dataset.asd.split("|"), w = "c|" + cls + "|" + dp[0] + "|" + dp[1];
    var k = /^\/lessons\/|^\/teach\/lessons\/|^built:|^mine:/.test(pick.u) ? "lesson" : "link";
    var today = iso(new Date(Date.now() - 60 * 864e5));
    var keep = (res || []).filter(function (r) { var m = /^c\|.*\|(\d{4}-\d\d-\d\d)\|[^|]*$/.exec(r.w); return !(r.w === w && r.u === pick.u) && (!m || m[1] >= today); });
    msg = "Saving...";  draw();
    A.call("POST", "/timetable", { res: keep.concat([{ w: w, k: k, t: pick.t.slice(0, 100), u: pick.u }]) }).then(function (j) {
      if (j && j.saved) { res = j.timetable.res || []; var d = new Date(dp[0] + "T12:00"); msg = 'Done. Set for ' + esc(cls) + " on " + DAYS[(d.getDay() + 6) % 7] + " " + d.getDate() + " " + MON[d.getMonth()] + '. <a href="/my-day/">See it on My day</a>'; }
      else msg = "That didn't save. Try again.";
      draw();
    }, function () { msg = "That didn't save. Try again."; draw(); });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-assign]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    open(b.getAttribute("data-assign"), b.getAttribute("data-at") || "Lesson");
  }, true);
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && box) box.hidden = true; });
})();
