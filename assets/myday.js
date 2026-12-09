/* My timetable (/my-day/), Zack only (html.is-owner). See build_my_day() in build.py.
   The timetable lives on Zack's account (GET/POST /timetable), never in the public site files.
   Rows: {d: 0-4 Mon-Fri, p: period ("1", "Form AM", "Break PM"...), s/e: "HH:MM", g: class or job, r: room}.
   Today = a list of the day that fits the screen (mockup B). Week = a board of the whole week (mockup C). */
(function () {
  var root = document.getElementById("md");
  if (!root) return;
  var C = window.MBZ_MD || {}, I = C.ico || {};
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var ORDER = ["Pre-School", "Form AM", "1", "2", "Break AM", "3", "4", "Form PM", "Break PM", "5", "6", "Post-School"];
  var KEY = "mbz-tt", VIEW = "mbz-tt-view";
  var rows = null, view = "today", editing = false, msg = "";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function owner() { var u = load("mbz-user"); return !!(u && u.role === "teacher" && u.owner); }
  function mins(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : 0; }
  function nowMins() { var d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }

  // ---- what a row is ----
  function isBreak(r) { return /break|lunch/i.test(r.p); }
  function label(p) {
    if (/^\d+$/.test(p)) return "Period " + p;
    if (/^pre/i.test(p)) return "Before school";
    if (/^post/i.test(p)) return "After school";
    if (/^form/i.test(p)) return "Form";
    if (/break\s*pm|lunch/i.test(p)) return "Lunch";
    if (/break/i.test(p)) return "Break";
    return p;
  }
  function short(p) { return /^\d+$/.test(p) ? "P" + p : label(p).replace("Before school", "Before").replace("After school", "After"); }
  function year(g) { var m = /^(\d{1,2})[a-z]*\//i.exec(g || ""); return m ? +m[1] : 0; }
  function kind(r) {
    var g = (r.g || "").trim();
    if (!g) return "brk";
    if (/^(ppa|sup|free)$/i.test(g)) return "free";
    var y = year(g);
    return y >= 7 && y <= 13 ? "y" + Math.min(y, 11) : "misc";
  }
  function name(g) { return { PPA: "PPA (planning)", SUP: "Support", Duty: "Break duty" }[g] || g; }
  function plain(g) { var y = year(g); return y ? "Year " + y + " Computing" : ""; }
  function room(r) { return r.r && !/^(n\/a|venue)$/i.test(r.r) ? "Room " + r.r : ""; }
  function shown(r) { return !(/^(pre|post)/i.test(r.p) && !(r.g || "").trim()); }   // empty before/after school slots are left out
  function dayRows(d) { return (rows || []).filter(function (r) { return r.d === d && shown(r); }).sort(function (a, b) { return mins(a.s) - mins(b.s); }); }

  // Which school day to show: today, or the next school day at weekends / after school ends
  function schoolDay() {
    var t = new Date(), wd = (t.getDay() + 6) % 7, add = 0;   // 0 = Monday
    if (wd <= 4) {
      var list = dayRows(wd), last = list.length ? mins(list[list.length - 1].e) : 0;
      if (nowMins() < last || !list.length) return { d: wd, date: t, today: true };
      add = wd === 4 ? 3 : 1;
    } else add = 7 - wd;
    var n = new Date(t.getTime() + add * 864e5);
    return { d: (n.getDay() + 6) % 7, date: n, today: false };
  }

  // ---- reading what Zack pastes from his Google Sheet (Week_Calendar: Day, Period, S-Time, E-Time, Group, Room) ----
  function parse(text) {
    var out = [];
    text.split(/\r?\n/).forEach(function (line) {
      var c = line.split("\t").map(function (x) { return x.trim(); });
      var at = -1;
      c.forEach(function (x, i) { if (at < 0 && DAYS.indexOf(x.charAt(0).toUpperCase() + x.slice(1).toLowerCase()) >= 0) at = i; });
      if (at < 0) return;
      var d = DAYS.indexOf(c[at].charAt(0).toUpperCase() + c[at].slice(1).toLowerCase());
      var p = c[at + 1] || "", s = c[at + 2] || "", e = c[at + 3] || "";
      if (!/^\d{1,2}:\d{2}/.test(s) || !/^\d{1,2}:\d{2}/.test(e)) return;
      out.push({ d: d, p: p, s: s, e: e, g: c[at + 4] || "", r: c[at + 5] || "" });
    });
    return out;
  }

  // ---- drawing ----
  function head(sd) {
    var title = view === "week" ? "My week" : DAYS[sd.d];
    var sub = view === "week" ? "" : (sd.today ? "Today, " : "Next school day, ") + sd.date.getDate() + " " + MONTHS[sd.date.getMonth()];
    return '<div class="md-hd"><div><h1>' + esc(title) + "</h1>" + (sub ? '<p class="md-sub">' + esc(sub) + "</p>" : "") + "</div>" +
      '<div class="md-tog" role="group" aria-label="Show">' +
      '<button type="button" data-v="today" aria-pressed="' + (view === "today") + '">Today</button>' +
      '<button type="button" data-v="week" aria-pressed="' + (view === "week") + '">Week</button></div>' +
      (view === "week" ? nowBar() : "") +
      '<span class="md-priv" title="Only you can see this">' + (I.eye || "") + (view === "week" ? "Only you" : "Only you can see this") + "</span>" +
      '<button type="button" class="md-edit" data-act="edit" title="Change my timetable">' + (I.pen || "") + '<span class="sr">Change my timetable</span></button></div>';
  }
  function current() {   // {now, next} for today, if school is on
    var t = new Date(), wd = (t.getDay() + 6) % 7;
    if (wd > 4) return {};
    var list = dayRows(wd), n = nowMins(), now = null, next = null;
    list.forEach(function (r) {
      if (mins(r.s) <= n && n < mins(r.e)) now = r;
      else if (!next && mins(r.s) > n && !isBreak(r)) next = r;
    });
    return { now: now, next: next };
  }
  function nowBar() {
    var c = current();
    if (!c.now && !c.next) return "";
    var h = '<div class="md-ban ' + (c.now ? kind(c.now) : "free") + '">';
    if (c.now) h += "<b>Now: " + esc(c.now.g ? name(c.now.g) : label(c.now.p)) + "</b><span>" + esc([room(c.now), Math.ceil(mins(c.now.e) - nowMins()) + " min left"].filter(Boolean).join(" · ")) + "</span>";
    if (c.next) h += '<span class="md-nx">Next: ' + esc(name(c.next.g) || label(c.next.p)) + " at " + esc(c.next.s) + "</span>";
    return h + "</div>";
  }

  function today() {
    var sd = schoolDay(), list = dayRows(sd.d), n = sd.today ? nowMins() : -1;
    if (!list.length) return head(sd) + '<p class="md-none">Nothing on your timetable for ' + DAYS[sd.d] + ".</p>";
    var h = '<div class="md-list" style="grid-template-rows:' + list.map(function (r) {
      var now = mins(r.s) <= n && n < mins(r.e);
      return now ? "minmax(0,2.4fr)" : kind(r) === "brk" ? "minmax(0,.55fr)" : "minmax(0,1fr)";
    }).join(" ") + '">';
    list.forEach(function (r) {
      var k = kind(r), past = n >= mins(r.e), now = mins(r.s) <= n && n < mins(r.e);
      if (k === "brk") {
        h += '<div class="md-br' + (past ? " past" : "") + (now ? " now" : "") + '"><span>' + esc(r.s) + "</span><i></i><em>" + esc(label(r.p)) + (now ? ", now" : "") + "</em><i></i></div>";
        return;
      }
      var left = Math.ceil(mins(r.e) - n), frac = Math.max(0, Math.min(1, (n - mins(r.s)) / Math.max(1, mins(r.e) - mins(r.s))));
      h += '<div class="md-it ' + k + (past ? " past" : "") + (now ? " now" : "") + '">' +
        '<div class="md-t"><b>' + esc(r.s) + "</b><span>" + esc(r.e) + "</span></div>" +
        '<div class="md-pl">' + esc(label(r.p)) + "</div>" +
        '<div class="md-g"><div><b>' + esc(name(r.g)) + "</b>" + (plain(r.g) ? "<span>" + esc(plain(r.g)) + "</span>" : "") + "</div>" +
        (now ? '<div class="md-bar"><i style="width:' + Math.round(frac * 100) + '%"></i></div><p class="md-left">' + left + " minute" + (left === 1 ? "" : "s") + " left</p>" : "") + "</div>" +
        '<div class="md-rm">' + esc(room(r)) + "</div>" +
        (now ? '<span class="md-tag">Now</span>' : past ? '<span class="md-done">' + (I.checkcircle || "") + "Done</span>" : "<span></span>") + "</div>";
    });
    return head(sd) + h + "</div>";
  }

  function week() {
    var sd = schoolDay(), keys = [];
    ORDER.forEach(function (p) { if ((rows || []).some(function (r) { return r.p.toLowerCase() === p.toLowerCase() && shown(r); })) keys.push(p); });
    (rows || []).forEach(function (r) { if (shown(r) && !keys.some(function (k) { return k.toLowerCase() === r.p.toLowerCase(); })) keys.push(r.p); });
    var thin = function (p) { return !/^\d+$/.test(p); };
    var t = new Date(), wd = (t.getDay() + 6) % 7, c = current();
    var h = '<div class="md-wk" style="grid-template-rows:auto ' + keys.map(function (p) { return thin(p) ? "minmax(0,.6fr)" : "minmax(0,1fr)"; }).join(" ") + '">';
    h += "<div></div>" + DAYS.map(function (n, i) { return '<div class="md-dh' + (i === sd.d ? " td" : "") + '">' + n + (i === sd.d ? "<small>" + (sd.today ? "Today" : "Next") + "</small>" : "") + "</div>"; }).join("");
    keys.forEach(function (p) {
      h += '<div class="md-sl">' + esc(short(p)) + "</div>";
      DAYS.forEach(function (n, d) {
        var r = (rows || []).filter(function (x) { return x.d === d && x.p.toLowerCase() === p.toLowerCase(); })[0];
        if (!r || !shown(r)) { h += "<div></div>"; return; }
        var k = kind(r), now = c.now === r && d === wd, past = d < wd || (d === wd && nowMins() >= mins(r.e));
        if (wd > 4) past = false;
        h += '<div class="md-c ' + k + (thin(p) ? " thin" : "") + (d === sd.d ? " td" : "") + (now ? " now" : "") + (past ? " past" : "") + '">' +
          (r.g ? "<b>" + esc(name(r.g)) + "</b>" : "") + (thin(p) ? "" : "<span>" + esc(r.s) + (room(r) ? " · " + esc(r.r) : "") + "</span>") +
          (now ? "<em>Now</em>" : "") + "</div>";
      });
    });
    return head(sd) + h + "</div>";
  }

  function editor() {
    return '<div class="md-set"><h1>Add my timetable</h1>' +
      '<p class="md-sub">Your timetable is saved on your account. It never goes into the public website files.</p>' +
      '<ol class="md-steps"><li><b>Open your Master Dashboard sheet</b><span>Go to the <b>Week_Calendar</b> tab.</span></li>' +
      "<li><b>Copy the whole table</b><span>Click <b>Monday</b> in the Day column, drag down to the last <b>Room</b> cell on Friday, then press Ctrl+C.</span></li>" +
      "<li><b>Paste it here</b><span>Click the box below and press Ctrl+V, then Save.</span></li></ol>" +
      '<textarea id="md-paste" rows="5" placeholder="Paste your timetable here" aria-label="Paste your timetable here"></textarea>' +
      '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
      '<div class="md-btns"><button type="button" class="tc-btn" data-act="save">' + (I.checkcircle || "") + "<span>Save my timetable</span></button>" +
      (rows && rows.length ? '<button type="button" class="md-cancel" data-act="cancel">Cancel</button>' : "") + "</div></div>";
  }

  function fit() {   // the views fill the screen below the header, so there is no scroll bar
    var box = root.querySelector(".md-list, .md-wk");
    if (!box) return;
    if (window.innerWidth <= 760) { box.style.height = ""; box.style.gridTemplateRows = "none"; box.style.gridAutoRows = "auto"; return; }   // phones: the list just runs down the page
    var top = box.getBoundingClientRect().top + window.scrollY;
    box.style.height = Math.max(view === "week" ? 420 : 380, window.innerHeight - top - 14) + "px";
  }
  function draw() {
    if (!owner()) { document.documentElement.classList.remove("is-owner"); root.innerHTML = ""; return; }
    document.documentElement.classList.add("is-owner");
    var focus = document.activeElement && document.activeElement.id === "md-paste";
    if (editing || !rows || !rows.length) { if (!focus) root.innerHTML = editor(); return; }
    root.innerHTML = view === "week" ? week() : today();
    fit();
  }

  root.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.v) { view = b.dataset.v; save(VIEW, view); draw(); return; }
    var act = b.dataset.act;
    if (act === "edit") { editing = true; msg = ""; draw(); return; }
    if (act === "cancel") { editing = false; draw(); return; }
    if (act === "save") {
      var got = parse(document.getElementById("md-paste").value || ""), m = document.getElementById("md-msg");
      if (!got.length) { m.textContent = "I couldn't find any lessons in that. Copy from the Day column to the Room column and try again."; return; }
      m.textContent = "Saving " + got.length + " rows...";
      window.MBZA.call("POST", "/timetable", { rows: got }).then(function (j) {
        if (j && j.saved) { rows = j.timetable.rows; save(KEY, j.timetable); editing = false; msg = ""; draw(); }
        else m.textContent = "That didn't save. Check you're signed in as a teacher, then try again.";
      }, function () { m.textContent = "That didn't save. Check you're signed in, then try again."; });
    }
  });

  // One-time link from Claude: /my-day/#tt=<rows> (the timetable rides in the # part, which never reaches any server
  // and is not in the site files). It is kept on this device until Zack is signed in as owner, then saved to his account.
  var m0 = /#tt=([\w-]+)/.exec(location.hash);
  if (m0) {
    try {
      var got0 = JSON.parse(decodeURIComponent(escape(atob(m0[1].replace(/-/g, "+").replace(/_/g, "/")))));
      if (Array.isArray(got0)) save("mbz-tt-pending", got0.map(function (r) { return { d: r[0], p: r[1], s: r[2], e: r[3], g: r[4], r: r[5] }; }));
    } catch (e) {}
    history.replaceState(null, "", location.pathname);
  }
  function pending() {
    var p = load("mbz-tt-pending");
    if (!p || !owner() || !window.MBZA) return false;
    window.MBZA.call("POST", "/timetable", { rows: p }).then(function (j) {
      if (j && j.saved) { save("mbz-tt-pending", null); rows = j.timetable.rows; save(KEY, j.timetable); editing = false; draw(); }
    });
    return true;
  }
  view = load(VIEW) === "week" ? "week" : "today";
  var cached = load(KEY);
  if (cached && Array.isArray(cached.rows)) rows = cached.rows;
  draw();
  window.addEventListener("resize", fit);
  setInterval(function () { if (!editing) draw(); }, 30000);   // keep "now" and minutes left up to date
  function sync() {
    if (!owner() || !window.MBZA) return;
    window.MBZA.call("GET", "/timetable").then(function (j) {
      if (j && j._status === 200) { var t = j.timetable; rows = t ? t.rows : []; save(KEY, t); draw(); }
      else draw();
    }, function () { draw(); });
  }
  function start() { if (!pending()) sync(); }
  if (window.MBZA) start(); else window.addEventListener("load", start);
})();
