/* My timetable (/my-day/), every teacher has their own (Zack only until 2026-12-10). See build_my_day() in build.py.
   The timetable lives on the teacher's account (GET/POST /timetable), never in the public site files.
   Resources (2026-12-10): tap a class to pick a lesson or materials for it on that day and period, or pick them for a
   scheme of work lesson so every class of that year gets them. Kept in tt.res {w, k, t, u} (see cleanRes in the API).
   Rows: {d: 0-4 Mon-Fri, p: period ("1", "Form AM", "Break PM"...), s/e: "HH:MM", g: class or job, r: room}.
   Today = a list of the day that fits the screen (mockup B). Week = a board of the whole week (mockup C). */
(function () {
  var root = document.getElementById("md") || document.getElementById("md-mini");
  if (!root) return;
  var MINI = root.id === "md-mini";
  var CLS = root.getAttribute("data-page") === "classes";   // the Classes page (2026-12-12)   // the small card at the top of /teach/ (Zack, 2026-12-09)
  var C = window.MBZ_MD || {}, I = C.ico || {};
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];   // Sat/Sun only show once the teacher gives them times (Zack, 2026-12-11)
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var ORDER = ["Pre-School", "Form AM", "1", "2", "Break AM", "3", "4", "Form PM", "Break PM", "5", "6", "Post-School"];
  var KEY = "mbz-tt", VIEW = "mbz-tt-view";
  var rows = null, meets = [], covers = [], offs = [], sow = [], plan = [], res = [], notes = [], drops = [], cset = [], lessons = false, view = "today", editing = false, meeting = false, msg = "";
  var addOpen = false, pan = null;   // the + Add menu, and a side panel {k: "off"|"sheet"|"covpick", ...} (2026-12-11 redesign)
  var wk = 0, pick = null, cover = null, mon = 0, msel = null, mk = "hol";   // week shown, day picked, cover being edited, month shown, days picked on the month

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function realOwner() { var u = load("mbz-user"); return !!(u && u.role === "teacher"); }   // every teacher (was admins only)
  // Open preview (content/auth.json teach_open_preview): anyone sees the page with a sample timetable, never a real one
  function owner() { return realOwner() || !!window.mbzPreview; }
  function mins(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : 0; }
  function used(list) { var u = [0, 1, 2, 3, 4]; [5, 6].forEach(function (d) { if ((list || rows || []).some(function (r) { return r.d === d; })) u.push(d); }); return u; }   // the days shown
  function school(d) { return used().indexOf(d) >= 0; }
  function nowMins() { var d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }

  // ---- what a row is ----
  function isBreak(r) { return !r.mt && /break|lunch/i.test(r.p); }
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
    if (r.mt) return "meet";
    if (!g) return "brk";
    if (/^sup$/i.test(g)) return "sup";
    if (/^(ppa|free)$/i.test(g)) return "free";
    var y = year(g);
    return (y >= 7 && y <= 13 ? "y" + Math.min(y, 11) : "misc") + cc(g);   // + the class's own colour (Classes page settings)
  }
  function name(g) { return { PPA: "PPA (planning)", SUP: "Supply", Duty: "Break duty" }[g] || g; }
  function isSup(r) { return /^sup$/i.test((r.g || "").trim()); }
  function title(r) { return r.cov && r.cov.g ? "Supply: " + r.cov.g : name(r.g); }
  function same(a, b) { return !!(a && b) && a.d === b.d && a.p === b.p && a.s === b.s && !!a.mt === !!b.mt; }
  function plain(g) { if (!/\//.test(g || "")) return ""; var y = year(g); return y ? "Year " + y + " Computing" : ""; }
  function room(r) { if (r.cov && r.cov.r) return "Room " + r.cov.r; return r.r && !/^(n\/a|venue)$/i.test(r.r) ? "Room " + r.r : ""; }
  function shown(r) { return !(/^(pre|post)/i.test(r.p) && !(r.g || "").trim()); }   // empty before/after school slots are left out
  // Zack's own meetings (2026-12-09): {id, t, w: weekday 0-4 every week, or dt: "YYYY-MM-DD" once, s, e, r}
  function iso(dt) { return dt.getFullYear() + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + ("0" + dt.getDate()).slice(-2); }
  function weekDate(d, w) {   // the date of weekday d this week (next week at weekends), plus w (or the week picked) weeks
    var t = new Date(), wd = (t.getDay() + 6) % 7, m0 = new Date(t.getFullYear(), t.getMonth(), t.getDate() - wd + (!school(wd) ? 7 : 0));
    return new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + d + 7 * (w == null ? wk : w));
  }
  function fromIso(v) { var p = String(v).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function offOn(dt) { var day = iso(dt); return (offs || []).filter(function (o) { return o.from <= day && day <= o.to; })[0] || null; }
  function coverOn(day, p) { return (covers || []).filter(function (c) { return c.dt === day && c.p === p; })[0] || null; }
  var OFFNAME = { hol: "Holiday", inset: "INSET day", other: "Day off" };
  function offName(o) { return o.t || OFFNAME[o.k] || "Day off"; }
  function meetsOn(d, dt) {
    var day = iso(dt || weekDate(d));
    return (meets || []).filter(function (m) { return m.dt ? m.dt === day : m.w === d; })
      .map(function (m) { return { d: d, p: "Meeting", s: m.s, e: m.e, g: m.t, r: m.r, mt: m.id || "m" }; });
  }
  function dropped(day, p) { return (drops || []).some(function (x) { return x.dt === day && String(x.p) === String(p); }); }   // a period off on one date
  function dayRows(d, dt) {
    var day = iso(dt || weekDate(d));
    return (rows || []).filter(function (r) { return r.d === d && shown(r) && !dropped(day, r.p); }).map(function (r) {
      var c = isSup(r) && coverOn(day, r.p);
      return c ? Object.assign({}, r, { cov: c }) : r;
    }).concat(meetsOn(d, dt)).sort(function (a, b) { return mins(a.s) - mins(b.s) || (a.mt ? 1 : -1); }); }

  // Which school day to show: today, or the next school day at weekends / after school ends
  function schoolDay() {   // holidays and INSET days on the month calendar are skipped
    var t = new Date(), wd = (t.getDay() + 6) % 7;   // 0 = Monday
    if (school(wd) && !offOn(t)) {
      var list = dayRows(wd, t), last = list.length ? mins(list[list.length - 1].e) : 0;
      if (nowMins() < last || !list.length) return { d: wd, date: t, today: true };
    }
    for (var add = 1; add < 60; add++) {
      var n = new Date(t.getFullYear(), t.getMonth(), t.getDate() + add), nd = (n.getDay() + 6) % 7;
      if (school(nd) && !offOn(n)) return { d: nd, date: n, today: false };
    }
    return { d: 0, date: weekDate(0), today: false };
  }
  function shownDay() {   // the day on the Day view: the one picked, or today / the next school day
    if (!pick) return schoolDay();
    var dt = fromIso(pick);
    return { d: (dt.getDay() + 6) % 7, date: dt, today: iso(dt) === iso(new Date()), picked: true };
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
  function dnav() {   // Day: Mon..Fri of that week + arrows. Week: arrows. Month: arrows.
    var arr = function (n, lbl) { return '<button type="button" class="md-arr" data-nav="' + n + '" title="' + lbl + '">' + (n < 0 ? I.arrowleft : I.arrowright) + '<span class="sr">' + lbl + "</span></button>"; };
    if (view === "month") {
      var m = new Date(new Date().getFullYear(), new Date().getMonth() + mon, 1);
      return '<div class="md-dnav">' + arr(-1, "Last month") + "<b>" + MONTHS[m.getMonth()] + " " + m.getFullYear() + "</b>" + arr(1, "Next month") + "</div>";
    }
    if (view === "week") return '<div class="md-dnav">' + arr(-1, "Last week") + "<b>" + (wk === 0 ? "This week" : "Week of " + weekDate(0).getDate() + " " + MONTHS[weekDate(0).getMonth()]) + "</b>" + arr(1, "Next week") + "</div>";
    var sd = shownDay(), today = iso(new Date()), m0 = monday(sd.date);
    return '<div class="md-dnav">' + arr(-1, "Last week") + used().map(function (d) {
      var n = DAYS[d], dt = new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + d), on = iso(dt) === iso(sd.date), o = offOn(dt);
      return '<button type="button" class="md-dbtn' + (iso(dt) === today ? " td" : "") + (o ? " off" : "") + '" data-day="' + iso(dt) + '" aria-pressed="' + on + '"><b>' + n.slice(0, 3) + "</b><span>" + dt.getDate() + "</span></button>";
    }).join("") + arr(1, "Next week") + "</div>";
  }
  var ADDS = [["cover", "sup", "Supply cover"], ["meet", "meet", "Meeting"], ["hol", "hol", "Holiday"], ["inset", "inset", "INSET or day off"], ["sheet", "free", "Cover sheet for a day off"], ["half", "inset", "Half day or periods off"], ["times", "free", "School times"], ["sow", "y9", "Scheme of work"]];
  function head(sd) {   // one calm toolbar (2026-12-11): date title, + Add, Edit; then Day/Week/Month and the dates
    var w0 = weekDate(0);
    var title = view === "week" ? "Week of " + w0.getDate() + " " + MONTHS[w0.getMonth()] : view === "month" ? (function () { var m = new Date(new Date().getFullYear(), new Date().getMonth() + mon, 1); return MONTHS[m.getMonth()] + " " + m.getFullYear(); })() : DAYS[sd.d] + " " + sd.date.getDate() + " " + MONTHS[sd.date.getMonth()];
    var sub = view !== "today" ? "My day" : sd.today ? "Today" : sd.picked ? "My day" : "Next school day";
    return '<div class="md-hd"><div class="md-ttl"><h1>' + esc(title) + '</h1><p class="md-sub">' + esc(sub) + "</p></div>" +
      '<div class="md-addw"><button type="button" class="md-addb" data-act="add" aria-expanded="' + addOpen + '">' + (I.plus || "") + "<span>Add</span></button>" +
      (addOpen ? '<div class="md-menu" role="menu">' + ADDS.map(function (a) { return '<button type="button" role="menuitem" data-add="' + a[0] + '"><i class="md-dotc ' + a[1] + '"></i>' + a[2] + "</button>"; }).join("") + "</div>" : "") + "</div>" +
      '<button type="button" class="md-editb md-sowb" data-add="sow">' + (I.book || I.layers || "") + "<span>Scheme of work</span></button>" +
      '<button type="button" class="md-editb" data-act="edit">' + (I.pen || "") + "<span>Edit</span></button></div>" +
      '<div class="md-hd2"><div class="md-tog" role="group" aria-label="Show">' +
      '<button type="button" data-v="today" aria-pressed="' + (view === "today") + '">Day</button>' +
      '<button type="button" data-v="week" aria-pressed="' + (view === "week") + '">Week</button>' +
      '<button type="button" data-v="month" aria-pressed="' + (view === "month") + '">Month</button></div>' + dnav() + "</div>";
  }
  function current() {   // {now, next} for today, if school is on
    var t = new Date(), wd = (t.getDay() + 6) % 7;
    if (!school(wd) || offOn(t)) return {};
    var list = dayRows(wd, t), n = nowMins(), now = null, next = null;
    list.forEach(function (r) {
      if (mins(r.s) <= n && n < mins(r.e)) { if (!now || now.mt || isBreak(now) || !(now.g || "").trim()) now = r; }
      else if (!next && mins(r.s) > n && !isBreak(r)) next = r;
    });
    return { now: now, next: next };
  }
  function nowBar() {
    var c = current();
    if (!c.now && !c.next) return "";
    var h = '<div class="md-ban ' + (c.now ? kind(c.now) : "free") + '">';
    if (c.now) h += "<b>Now: " + esc(c.now.g ? title(c.now) : label(c.now.p)) + "</b><span>" + esc([room(c.now), Math.ceil(mins(c.now.e) - nowMins()) + " min left"].filter(Boolean).join(" · ")) + "</span>";
    if (c.next) h += '<span class="md-nx">Next: ' + esc(title(c.next) || label(c.next.p)) + " at " + esc(c.next.s) + "</span>";
    return h + "</div>";
  }

  function today() {
    var sd = shownDay(), list = dayRows(sd.d, sd.date), n = sd.today ? nowMins() : (iso(sd.date) < iso(new Date()) ? 9999 : -1), o = offOn(sd.date);
    if (o) return '<div class="md-offday ' + o.k + '">' + (I.calendar || "") + "<b>" + esc(offName(o)) + "</b><span>No lessons. Marked on your month calendar.</span></div>";
    var dn = (drops || []).filter(function (x) { return x.dt === iso(sd.date); });
    var ban = dn.length ? '<button type="button" class="md-halfb" data-add="half">' + (I.clock || "") + "<span><b>" + dn.length + (dn.length === 1 ? " period off" : " periods off") + "</b> " + esc(dn.map(function (x) { return short(x.p); }).join(", ")) + ". Tap to change.</span></button>" : "";
    if (!list.length) return ban + '<p class="md-none">Nothing on your timetable for ' + DAYS[sd.d] + ".</p>";
    var h = ban + '<div class="md-list" style="grid-template-rows:' + list.map(function (r) {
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
      var sup = isSup(r) ? ' role="button" tabindex="0" data-cover="' + esc(r.p) + '" data-dt="' + iso(sd.date) + '" title="Add or change the cover"' : isClass(r) ? slotAttr(r.g, iso(sd.date), r.p) : "";
      var chips = isClass(r) ? chipsFor(r.g, iso(sd.date), r.p, past ? "" : "add") : "";
      h += '<div class="md-it ' + k + (past ? " past" : "") + (now ? " now" : "") + (chips ? " has-rs" : "") + '"' + sup + ">" +
        '<div class="md-t"><b>' + esc(r.s) + "</b><span>" + esc(r.e) + "</span></div>" +
        '<div class="md-pl"><b>' + esc(tag(r)) + "</b><span>" + esc(short(r.p)) + "</span></div>" +
        '<div class="md-g"><div><b>' + esc(title(r)) + "</b>" + (isSup(r) ? "<span>" + esc(r.cov ? r.cov.n || "Tap to change" : "Tap to add the cover") + "</span>" : lessonText(r.g, sd.date, r.p) ? '<span class="md-lsn">' + esc(lessonText(r.g, sd.date, r.p)) + "</span>" : plain(r.g) ? "<span>" + esc(plain(r.g)) + "</span>" : "") + "</div>" + chips +
        (now ? '<div class="md-bar"><i style="width:' + Math.round(frac * 100) + '%"></i></div><p class="md-left">' + left + " minute" + (left === 1 ? "" : "s") + " left</p>" : "") + "</div>" +
        '<div class="md-rm">' + esc(room(r)) + "</div>" +
        (now ? '<span class="md-tag">Now</span>' : past ? '<span class="md-done">' + (I.checkcircle || "") + "Done</span>" : "<span></span>") + "</div>";
    });
    return h + "</div>";
  }
  function tag(r) { var y = year(r.g); return r.mt ? "Meet" : isSup(r) ? "Sup" : y ? "Y" + y : /^ppa$/i.test(r.g || "") ? "PPA" : /^duty$/i.test(r.g || "") ? "Duty" : r.g ? "Other" : ""; }
  function ends(d) { var l = (rows || []).filter(function (r) { return r.d === d && shown(r) && !isBreak(r); }).sort(function (a, b) { return mins(b.e) - mins(a.e); })[0]; return l ? l.e : ""; }

  function week() {
    var sd = schoolDay(), keys = [], wkRows = {};
    var UD = used();
    UD.forEach(function (d) { wkRows[d] = dayRows(d, weekDate(d)).filter(function (x) { return !x.mt; }); });
    ORDER.forEach(function (p) { if ((rows || []).some(function (r) { return r.p.toLowerCase() === p.toLowerCase() && shown(r); })) keys.push(p); });
    (rows || []).forEach(function (r) { if (shown(r) && !keys.some(function (k) { return k.toLowerCase() === r.p.toLowerCase(); })) keys.push(r.p); });
    var thin = function (p) { return !/^\d+$/.test(p); };
    var placed = {};   // meetings go in the row they start in, or Before / After school
    UD.forEach(function (d) {
      var base = (rows || []).filter(function (x) { return x.d === d; }).sort(function (a, b) { return mins(a.s) - mins(b.s); });
      meetsOn(d).forEach(function (m) {
        var at = base.filter(function (x) { return mins(x.s) <= mins(m.s) && mins(m.s) < mins(x.e); })[0];
        var key = at ? at.p : !base.length || mins(m.s) < mins(base[0].s) ? "Pre-School" : "Post-School";
        var k = key.toLowerCase() + "|" + d;
        (placed[k] = placed[k] || []).push(m);
        if (!keys.some(function (x) { return x.toLowerCase() === key.toLowerCase(); })) keys.splice(/^pre/i.test(key) ? 0 : keys.length, 0, key);
      });
    });
    var t = new Date(), wd = wk === 0 ? (t.getDay() + 6) % 7 : wk < 0 ? 9 : -1, c = wk === 0 ? current() : {};
    var tdi = wk === 0 && iso(sd.date) === iso(weekDate(sd.d)) ? sd.d : -1;
    var h = '<div class="md-wk" style="grid-template-columns:var(--slw) repeat(' + UD.length + ',minmax(0,1fr));grid-template-rows:auto ' + keys.map(function (p) {
      var busy = UD.some(function (d) { return (placed[p.toLowerCase() + "|" + d] || []).length && (rows || []).some(function (x) { return x.d === d && shown(x) && x.p.toLowerCase() === p.toLowerCase(); }); });
      return thin(p) && !busy ? "minmax(0,.6fr)" : "minmax(0,1fr)";
    }).join(" ") + '">';
    h += "<div></div>" + UD.map(function (i) {
      var o = offOn(weekDate(i)), n = DAYS[i], en = ends(i);
      return '<button type="button" class="md-dh' + (i === tdi ? " td" : "") + '" data-open="' + iso(weekDate(i)) + '" title="Show just this day">' + n.slice(0, 3) + " " + weekDate(i).getDate() +
        (o ? '<small class="md-offc ' + o.k + '">' + esc(offName(o)) + "</small>" : "<small>" + (i === tdi ? (sd.today ? "Today" : "Next") : en ? "Ends " + esc(en) : "") + "</small>") + "</button>";
    }).join("");
    keys.forEach(function (p) {
      h += '<div class="md-sl">' + esc(short(p)) + "</div>";
      UD.forEach(function (d) {
        var r = wkRows[d].filter(function (x) { return x.p.toLowerCase() === p.toLowerCase(); })[0], off = offOn(weekDate(d)) ? " off" : "";
        var ms = placed[p.toLowerCase() + "|" + d] || [];
        var chips = ms.map(function (m) { return '<i class="md-mt">' + esc(m.g) + " " + esc(m.s) + "</i>"; }).join("");
        if ((!r || !shown(r)) && ms.length) { h += '<div class="md-c meet thin' + (d === tdi ? " td" : "") + off + '">' + chips + "</div>"; return; }
        if (!r || !shown(r)) { h += "<div></div>"; return; }
        var k = kind(r), now = same(c.now, r) && d === wd, past = d < wd || (d === wd && nowMins() >= mins(r.e));
        if (!school(wd)) past = false;
        var sup = isSup(r) && !off ? ' role="button" tabindex="0" data-cover="' + esc(r.p) + '" data-dt="' + iso(weekDate(d)) + '" title="Add or change the cover"' : isClass(r) && !off && !thin(p) ? slotAttr(r.g, iso(weekDate(d)), r.p) : "";
        var nres = isClass(r) && !thin(p) ? resFor(r.g, iso(weekDate(d)), r.p).length : 0;
        h += '<div class="md-c ' + k + (thin(p) ? " thin" : "") + (d === tdi ? " td" : "") + (now ? " now" : "") + (past ? " past" : "") + off + '"' + sup + ">" +
          (function () {
            var ls = !thin(p) && lessonText(r.g, weekDate(d), r.p), rm = room(r) ? " · " + esc(room(r).replace("Room ", "")) : "";
            if (thin(p)) return (r.g ? "<b>" + esc(title(r)) + "</b>" : "") + '<span class="md-tt">' + esc(r.s) + "</span>";
            if (ls) return '<div class="md-cl"><b>' + esc(title(r)) + '</b><span>' + esc(r.s) + rm + "</span></div>" + '<i class="md-ls">' + esc(ls) + "</i>";   // a lesson: class and time on one line, the lesson below
            return (r.g ? "<b>" + esc(title(r)) + "</b>" : "") + "<span>" + esc(r.s) + rm + "</span>";
          })() +
          (now ? "<em>Now</em>" : "") + (nres ? '<i class="md-rc" title="' + nres + ' picked for this lesson">' + (I.link || "") + nres + "</i>" : "") + chips + "</div>";
      });
    });
    return h + "</div>";
  }

  // ---- Month calendar (2026-12-09): mark holidays, INSET and other days off ----
  function month() {
    var t = new Date(), m = new Date(t.getFullYear(), t.getMonth() + mon, 1), last = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    var start = new Date(m.getFullYear(), m.getMonth(), 1 - (m.getDay() + 6) % 7), today = iso(t);
    var UD = used(), h = '<div class="md-mon' + (side() ? " solo" : "") + '"><div class="md-mgrid" style="grid-template-columns:repeat(' + UD.length + ',minmax(0,1fr))">' + UD.map(function (d) { return '<div class="md-mh">' + DAYS[d].slice(0, 3) + "</div>"; }).join("");
    for (var dt = start; dt <= last || (dt.getDay() + 6) % 7 !== 0; dt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 1)) {
      var wd = (dt.getDay() + 6) % 7;
      if (!school(wd)) continue;
      var day = iso(dt), o = offOn(dt), inM = dt.getMonth() === m.getMonth();
      var sel = msel && msel.from <= day && day <= msel.to;
      var nm = (meets || []).filter(function (x) { return x.dt === day; }).length, nc = (covers || []).filter(function (x) { return x.dt === day; }).length;
      h += '<button type="button" class="md-md' + (inM ? "" : " out") + (day === today ? " td" : "") + (sel ? " sel" : "") + (o ? " off " + o.k : "") + '" data-md="' + day + '"><b>' + dt.getDate() + "</b>" +
        (o ? "<span>" + esc(offName(o)) + "</span>" : "") +
        (nm ? '<i class="md-dot meet">' + nm + " meeting" + (nm > 1 ? "s" : "") + "</i>" : "") + (nc ? '<i class="md-dot sup">' + nc + " cover" + (nc > 1 ? "s" : "") + "</i>" : "") + "</button>";
    }
    h += "</div>" + (side() ? "" : monthSide()) + "</div>";
    return h;
  }
  function nice(day) { var d = fromIso(day); return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3); }
  function monthSide() {
    var h = '<div class="md-mside">';
    if (msel) {
      var hit = (offs || []).filter(function (o) { return !(o.to < msel.from || o.from > msel.to); });
      h += "<h2>" + esc(nice(msel.from) + (msel.to !== msel.from ? " to " + nice(msel.to) : "")) + "</h2>" +
        (msel.to === msel.from ? '<p class="md-sub">Tap another day to pick a run of days.</p>' : "") +
        '<div class="md-kinds" role="group" aria-label="What is it">' + ["hol", "inset", "other"].map(function (k) { return '<button type="button" class="' + k + '" data-mk="' + k + '" aria-pressed="' + (mk === k) + '">' + OFFNAME[k].replace(" day", "") + "</button>"; }).join("") + "</div>" +
        '<label class="md-lab">Name <small>(if you like)</small><input id="mf-t" maxlength="60" placeholder="e.g. Christmas holiday"></label>' +
        '<div class="md-btns"><button type="button" class="tc-btn" data-act="addoff">' + (I.checkcircle || "") + "<span>Mark " + (msel.to === msel.from ? "this day" : "these days") + "</span></button>" +
        '<button type="button" class="md-cancel" data-act="openday">Open this day</button></div>' +
        (hit.length ? '<p class="md-sub" style="margin-top:12px">Already marked:</p>' + hit.map(function (o) { return '<div class="md-mi ' + o.k + '"><div><b>' + esc(offName(o)) + "</b><span>" + esc(nice(o.from) + (o.to !== o.from ? " to " + nice(o.to) : "")) + '</span></div><button type="button" class="md-del" data-deloff="' + esc(o.id) + '">Remove</button></div>'; }).join("") : "");
    } else {
      var up = (offs || []).filter(function (o) { return o.to >= iso(new Date()); }).sort(function (a, b) { return a.from.localeCompare(b.from); }).slice(0, 5);
      h += "<h2>Holidays and INSET</h2><p class=\"md-sub\">Tap a day on the calendar to mark it. Marked days show no lessons.</p>" +
        (up.length ? up.map(function (o) { return '<div class="md-mi ' + o.k + '"><div><b>' + esc(offName(o)) + "</b><span>" + esc(nice(o.from) + (o.to !== o.from ? " to " + nice(o.to) : "")) + "</span></div></div>"; }).join("") : '<p class="md-none">Nothing marked yet.</p>');
    }
    return h + '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p></div>";
  }

  // ---- Supply cover in a SUP slot ----
  function coverView() {
    var dt = fromIso(cover.dt), r = (rows || []).filter(function (x) { return x.d === (dt.getDay() + 6) % 7 && x.p === cover.p; })[0] || {}, c = coverOn(cover.dt, cover.p) || {};
    return '<div class="md-set md-cov"><h1>Supply cover</h1><p class="md-sub">' + esc(DAYS[(dt.getDay() + 6) % 7] + " " + dt.getDate() + " " + MONTHS[dt.getMonth()] + ", " + label(cover.p) + (r.s ? ", " + r.s + " to " + r.e : "")) + "</p>" +
      '<label class="md-lab">Class you are covering<input id="mf-g" maxlength="40" placeholder="Type, or tap a recent one" value="' + esc(c.g || "") + '"></label>' +
      (function () { var seen = []; (covers || []).slice().reverse().forEach(function (x) { if (x.g && seen.indexOf(x.g) < 0 && seen.length < 4) seen.push(x.g); }); return seen.length ? '<div class="md-recent">' + seen.map(function (g) { return '<button type="button" data-covg="' + esc(g) + '">' + esc(g) + "</button>"; }).join("") + "</div>" : ""; })() +
      '<div class="md-two"><label class="md-lab">Room<input id="mf-r" maxlength="30" value="' + esc(c.r || (r.r && !/^(n\/a|venue)$/i.test(r.r) ? r.r : "")) + '"></label>' +
      '<label class="md-lab">Note <small>(if you like)</small><input id="mf-n" maxlength="120" placeholder="e.g. work set on Teams" value="' + esc(c.n || "") + '"></label></div>' +
      '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
      '<div class="md-btns"><button type="button" class="tc-btn" data-act="savecov">' + (I.checkcircle || "") + "<span>Save cover</span></button>" +
      (c.dt ? '<button type="button" class="md-del" data-act="delcov">Remove cover</button>' : "") +
      '<button type="button" class="md-cancel" data-act="cancel">Cancel</button></div></div>';
  }
  // ---- Side panels from + Add (2026-12-11 redesign): holiday / INSET, cover sheet, pick a supply slot ----
  function side() { return !!(cover || meeting || pan); }
  function upcomingSup() {   // the next supply slots, to pick one for cover
    var out = [], t = new Date();
    for (var k = 0; k < 21 && out.length < 8; k++) {
      var dt = new Date(t.getFullYear(), t.getMonth(), t.getDate() + k), d = (dt.getDay() + 6) % 7;
      if (!school(d) || offOn(dt)) continue;
      (rows || []).filter(function (r) { return r.d === d && isSup(r) && (k > 0 || mins(r.e) > nowMins()); }).sort(function (a, b) { return mins(a.s) - mins(b.s); })
        .forEach(function (r) { out.push({ dt: iso(dt), p: r.p, s: r.s, c: coverOn(iso(dt), r.p) }); });
    }
    return out;
  }
  function panView() {
    var x = '<button type="button" class="md-x" data-act="cancel" aria-label="Close">' + (I.xcircle || "Close") + "</button>";
    if (pan.k === "covpick") {
      var list = upcomingSup();
      return x + "<h2>Supply cover</h2><p class=\"md-sub\">Pick the supply lesson.</p>" + (list.length ? '<div class="md-plist">' + list.map(function (u) {
        return '<button type="button" data-cover="' + esc(u.p) + '" data-dt="' + u.dt + '"><b>' + esc(nice(u.dt) + ", " + short(u.p)) + "</b><span>" + esc(u.c ? "Cover " + u.c.g : u.s) + "</span></button>"; }).join("") + "</div>"
        : '<p class="md-none">No supply lessons in the next three weeks. Put "Supply" in a slot with Edit first.</p>');
    }
    if (pan.k === "off") {
      var td = iso(new Date());
      return x + "<h2>" + (pan.kind === "hol" ? "Holiday" : "INSET or day off") + '</h2><p class="md-sub">Marked days show no lessons, and classes don\'t move on in their scheme of work.</p>' +
        (pan.kind === "hol" ? "" : '<div class="md-kinds" role="group" aria-label="What is it">' + ["inset", "other"].map(function (k) { return '<button type="button" class="' + k + '" data-mk="' + k + '" aria-pressed="' + (mk === k) + '">' + OFFNAME[k].replace(" day", "") + "</button>"; }).join("") + "</div>") +
        '<div class="md-two"><label class="md-lab">From<input id="mf-from" type="date" value="' + (pan.from || td) + '"></label><label class="md-lab">To<input id="mf-to" type="date" value="' + (pan.from || td) + '"></label></div>' +
        '<label class="md-lab">Name <small>(if you like)</small><input id="mf-t" maxlength="60" placeholder="' + (pan.kind === "hol" ? "e.g. Christmas holiday" : "e.g. Training day") + '"></label>' +
        '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
        '<div class="md-btns"><button type="button" class="tc-btn" data-act="addoff2">' + (I.checkcircle || "") + '<span>Add</span></button><button type="button" class="md-cancel" data-act="cancel">Cancel</button></div>';
    }
    if (pan.k === "half") {   // periods off on one date (half day, trip, exam): tap the periods that aren't happening
      var hd = fromIso(pan.dt), hw = (hd.getDay() + 6) % 7;
      var ps = (rows || []).filter(function (r) { return r.d === hw; }).sort(function (a, b) { return mins(a.s) - mins(b.s); });
      var seen = {}; ps = ps.filter(function (r) { if (seen[r.p]) return false; seen[r.p] = 1; return true; });
      return x + "<h2>Half day or periods off</h2><p class=\"md-sub\">Tap the periods that aren't happening on this date. Lessons move on as if they never were.</p>" +
        '<label class="md-lab">Day<input id="mf-hdt" type="date" value="' + pan.dt + '"></label>' +
        (ps.length ? '<div class="md-hps">' + ps.map(function (r) { var off = dropped(pan.dt, r.p); return '<button type="button" class="md-hp" data-hp="' + esc(r.p) + '" aria-pressed="' + off + '"><b>' + esc(label(r.p)) + "</b><span>" + esc(r.s) + (r.g ? " · " + esc(r.g) : "") + "</span><em>" + (off ? "Off" : "On") + "</em></button>"; }).join("") + "</div>" +
          '<p class="md-hint">Tip: for a half day, tap the first period that is off, then "Off from here".</p><div class="md-btns"><button type="button" class="md-cancel" data-act="hpfrom">Off from here</button><button type="button" class="md-cancel" data-act="hpnone">All on</button></div>'
          : '<p class="md-none">Nothing on your timetable that day.</p>') +
        '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + '</p><div class="md-btns"><button type="button" class="md-cancel" data-act="cancel">Done</button></div>';
    }
    if (pan.k === "sheet") {   // cover sheet, filled from the plan (2026-12-11): lesson, materials with a web address + QR, instructions
      var dt = fromIso(pan.dt), d = (dt.getDay() + 6) % 7, h = "";
      var full = function (u) { return /^https:/.test(u) ? u : location.origin + href(u); };
      var addr = function (u) { return /^(built|mine):/.test(u) ? "" : full(u).replace(/^https:\/\/(www\.)?/, ""); };
      dayRows(d, dt).forEach(function (r) {
        if (!isClass(r) || r.mt) return;
        var ls = lessonText(r.g, dt, r.p), rs = resFor(r.g, pan.dt, r.p), nt = (notes || []).filter(function (x) { return x.g === r.g && x.dt === pan.dt && String(x.p) === String(r.p); })[0];
        var q = rs.length && window.MBZQR ? window.MBZQR(full(rs[0].u)) : "";
        h += "<tr><td><b>" + esc(short(r.p)) + "</b><br>" + esc(r.s + " to " + r.e) + "</td><td><b>" + esc(r.g) + "</b>" + (room(r) ? " · " + esc(room(r)) : "") +
          (ls ? '<div class="md-cvl">' + esc(ls) + "</div>" : "") +
          (rs.length ? '<div class="md-cvm"><ul class="md-cvr">' + rs.map(function (x) { var sh = addr(x.u); return "<li><b>" + esc(x.t) + "</b>" + (sh ? "<br><small>" + esc(sh) + "</small>" : "") + "</li>"; }).join("") + "</ul>" +
            (q ? '<span class="md-cvq">' + q + "<small>Scan to open</small></span>" : "") + "</div>" : '<div class="md-cvl md-muted">Nothing attached.</div>') +
          '<label class="md-cvi"><span>Instructions</span><textarea class="md-noprint" rows="2" maxlength="400" data-cvn="' + esc(r.g) + "|" + esc(r.p) + '" placeholder="e.g. Pupils do the worksheet, then the quiz.">' + esc(nt ? nt.n : "") + "</textarea>" +
          '<span class="md-onlyprint">' + esc(nt && nt.n ? nt.n : "") + "</span></label></td></tr>";
      });
      return x + '<div class="md-sheet"><h2>Cover sheet</h2><p class="md-sub">' + esc(DAYS[d] + " " + dt.getDate() + " " + MONTHS[dt.getMonth()] + ". Lessons and materials come from your plan. Add instructions, then print.") + "</p>" +
        '<label class="md-lab md-noprint">Day<input id="mf-sdt" type="date" value="' + pan.dt + '"></label>' +
        (h ? '<table class="md-stab">' + h + "</table>" : '<p class="md-none">No lessons that day.</p>') +
        '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
        '<div class="md-btns md-noprint">' + (h ? '<button type="button" class="md-cancel" data-act="cvsave">Save instructions</button>' : "") + '<button type="button" class="tc-btn" data-act="print">' + (I.file || "") + '<span>Print</span></button><button type="button" class="md-cancel" data-act="cancel">Close</button></div></div>';
    }
    return "";
  }
  function saveTT(body, after, done) {
    var m = document.getElementById("md-msg");
    if (m) m.textContent = "Saving...";
    window.MBZA.call("POST", "/timetable", body).then(function (j) {
      if (j && j.saved) { take(j.timetable); save(KEY, j.timetable); if (done) done(); msg = after || ""; draw(); msg = ""; }
      else if (m) m.textContent = "That didn't save. Check you're signed in, then try again.";
    }, function () { if (m) m.textContent = "That didn't save. Check you're signed in, then try again."; });
  }
  function take(t) { rows = t ? t.rows || [] : []; meets = t && t.meetings || []; covers = t && t.covers || []; offs = t && t.days || []; sow = t && t.sow || []; plan = t && t.plan || []; res = t && t.res || []; notes = t && t.notes || []; drops = t && t.drops || []; cset = t && t.cset || []; }

  // ---- Lesson of the week (2026-12-09): each class moves one lesson on in its year's scheme of work every school week ----
  function monday(dt) { return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - (dt.getDay() + 6) % 7); }
  function weekOff(m) { for (var i = 0; i < 7; i++) if (school(i) && !offOn(new Date(m.getFullYear(), m.getMonth(), m.getDate() + i))) return false; return true; }
  function sowFor(g) { var y = year(g); return y ? (sow || []).filter(function (x) { return x.y === y; }) : []; }
  // Since 2026-12-11 (Zack: "if I teach them twice a week it should be two lessons") a class moves on one lesson
  // every time it is on the timetable, not once a week. plan {g, i, wk}: the class is on lesson i at its first
  // period on or after the date wk. Days off are skipped. p = the period (left out: the first one that day).
  function gSlots(g, dt) {   // this class's periods on a date, in time order ([] on a day off)
    if (offOn(dt)) return [];
    var wd = (dt.getDay() + 6) % 7;
    var day = iso(dt);
    return (rows || []).filter(function (r) { return r.g === g && r.d === wd && !dropped(day, r.p); }).sort(function (x, y) { return mins(x.s) - mins(y.s); });
  }
  function nextSlot(g, from, after) {   // the class's next period from a date on (after: not counting that date)
    var d0 = from || new Date();
    for (var k = after ? 1 : 0; k < 120; k++) {
      var dt = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + k), sl = gSlots(g, dt);
      if (sl.length) return { dt: dt, p: sl[0].p };
    }
    return null;
  }
  function lessonFor(g, dt, p) {
    var list = sowFor(g);
    if (!list.length || !/\//.test(g || "")) return null;
    var pl = (plan || []).filter(function (x) { return x.g === g; })[0];
    if (!pl) pl = { i: 0, wk: iso(new Date()) };   // not set yet: starts at lesson 1 the next time you teach them
    var a = fromIso(pl.wk), day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()), n = 0, k, d;
    var before = function () { var sl = gSlots(g, day), at = -1; sl.forEach(function (r, j) { if (p != null && String(r.p) === String(p)) at = j; }); return Math.max(0, at); };
    if (day >= a) {
      for (k = 0, d = a; k < 400 && d < day; k++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) n += gSlots(g, d).length;
      n += before();
    } else {
      for (k = 0, d = day; k < 400 && d < a; k++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) n -= gSlots(g, d).length;
      n += before();
    }
    // walk the list: a double lesson (d: 2) takes two periods
    var i = Math.max(0, Math.min(list.length - 1, pl.i)), w = function (j) { return list[j] && list[j].d === 2 ? 2 : 1; }, part = 0, over = false;
    if (n >= 0) { var left = n; while (left > 0) { if (left >= w(i) - part) { left -= w(i) - part; part = 0; if (i + 1 >= list.length) { over = true; break; } i++; } else { part += left; left = 0; } } }
    else { var back = -n; while (back > 0 && i > 0) { i--; back -= w(i); } }
    return { i: i, x: list[i], last: over, part: w(i) === 2 ? part + 1 : 0 };
  }
  function lessonText(g, dt, p) {
    var L = lessonFor(g, dt, p);
    if (!L || L.unset) return "";
    return "L" + L.x.l + " " + L.x.n + (L.part ? " (part " + L.part + " of 2)" : "") + (L.last ? " (end of the scheme)" : "");
  }
  // ---- Resources (2026-12-10, Zack: every teacher can pick a lesson or materials for a class on a day and period,
  // from the timetable or the scheme of work). tt.res {w, k, t, u}: w = "c|class|date|period" or "s|year|unit|lesson".
  var slot = null, pickW = null, pto = "c", ptab = "lessons", ptop = "", pk3 = null, sowY = 0, sowEd = -1, sowPick = -1, sowOpen = {}, sowMore = false, sowAddU = -1, opts = [], BANK = null, MINE = null;
  var KICO = { lesson: "book", topic: "layers", exam: "file", game: "play", link: "link", page: "monitor" };
  function isClass(r) { return !r.mt && !isSup(r) && /^(y\d+|misc)( cc\d+)?$/.test(kind(r)) && !/^duty$/i.test((r.g || "").trim()); }
  function slotAttr(g, dt, p) { return ' role="button" tabindex="0" data-sg="' + esc(g) + '" data-sdt="' + dt + '" data-sp="' + esc(p) + '" title="Pick a lesson or materials for this class"'; }
  function cKey(g, dt, p) { return "c|" + g + "|" + dt + "|" + p; }
  function sKey(x) { return "s|" + x.y + "|" + x.u + "|" + x.l; }
  function resAt(w) { return (res || []).filter(function (x) { return x.w === w; }); }
  function sowAt(g, dt, p) { var L = lessonFor(g, fromIso(dt), p); return L && !L.unset ? L : null; }
  function resFor(g, dt, p) { var L = sowAt(g, dt, p); return resAt(cKey(g, dt, p)).concat(L ? resAt(sKey(L.x)) : []); }
  function encode(l) { return btoa(unescape(encodeURIComponent(JSON.stringify({ t: l.t, top: l.top, s: l.s })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function mineList() { try { var v = JSON.parse(localStorage.getItem("mbz-teach-lessons") || "null"); return v && Array.isArray(v.list) ? v.list : []; } catch (e) { return []; } }
  function lessonOf(u) {
    if (/^built:/.test(u)) return (BANK && BANK.built || []).filter(function (l) { return l.sub === u.slice(6); })[0] || null;
    if (/^mine:/.test(u)) return (MINE || mineList()).filter(function (l) { return l.id === u.slice(5); })[0] || null;
    return null;
  }
  function href(u) { if (!/^(built|mine):/.test(u)) return u; var l = lessonOf(u); return l ? "/teach/lesson/#d=" + encode(l) : "/teach/"; }
  function host(u) { var m = /^https:\/\/([^\/?#]+)/.exec(u); return m ? m[1].replace(/^www\./, "") : ""; }
  function chip(x) {
    return '<a class="md-rs" href="' + esc(href(x.u)) + '" target="_blank" rel="noopener"' + (/^(built|mine):/.test(x.u) ? ' data-lsn="' + esc(x.u) + '"' : "") + ">" +
      (I[KICO[x.k]] || I.link || "") + "<span>" + esc(x.t) + "</span>" + (/^https:/.test(x.u) ? "<small>" + esc(host(x.u)) + "</small>" : "") + "</a>";
  }
  function openLesson(a) { a.href = href(a.dataset.lsn); }   // the lesson may have loaded since the page was drawn
  function chipsFor(g, dt, p, add) {
    var list = resFor(g, dt, p);
    if (!list.length) return add ? '<span class="md-rsadd">' + (I.plus || "") + "Pick a lesson or materials</span>" : "";
    return '<div class="md-rsl">' + list.slice(0, 3).map(chip).join("") + (list.length > 3 ? '<span class="md-rsmore">+' + (list.length - 3) + " more</span>" : "") + "</div>";
  }
  function loadBank() {
    if (!owner()) return;
    if (!BANK && C.tb) fetch(C.tb).then(function (r) { return r.json(); }).then(function (j) { BANK = j; if (slot || lessons) draw(); }).catch(function () {});
    if (!MINE && window.MBZA) window.MBZA.call("GET", "/lessons").then(function (j) { if (j && Array.isArray(j.list)) { MINE = j.list; if (slot || lessons) draw(); } }, function () {});
  }
  function slotClick(el) { slot = { g: el.dataset.sg, dt: el.dataset.sdt, p: el.dataset.sp }; if (CLS) hub.g = slot.g; pto = "c"; msg = ""; draw(); window.scrollTo(0, 0); }
  function resList(w, empty) {
    var h = "";
    (res || []).forEach(function (x, i) { if (x.w === w) h += '<div class="md-ri">' + chip(x) + '<button type="button" class="md-del" data-rdel="' + i + '">Remove</button></div>'; });
    return h || '<p class="md-none">' + esc(empty) + "</p>";
  }

  // ---- Lesson page (2026-12-11, Zack: tapping a class opens a page for that class on that day) ----
  // Start lesson, the scheme of work lesson, Taught / Do it again next time, last time's note, this lesson's note,
  // materials and the picker. Notes and ticks: tt.notes {g, dt, p, n, ok}.
  function stepSlot(g, dt, p, dir) {   // the class's lesson before (-1) or after (1) this one
    var d0 = fromIso(dt), here = gSlots(g, d0), at = -1;
    here.forEach(function (r, j) { if (String(r.p) === String(p)) at = j; });
    if (at + dir >= 0 && at + dir < here.length && at >= 0) return { dt: dt, p: here[at + dir].p };
    for (var k = 1; k < 120; k++) {
      var d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + dir * k), sl = gSlots(g, d);
      if (sl.length) return { dt: iso(d), p: sl[dir > 0 ? 0 : sl.length - 1].p };
    }
    return null;
  }
  function noteAt(g, dt, p) { return (notes || []).filter(function (x) { return x.g === g && x.dt === dt && String(x.p) === String(p); })[0] || null; }
  function lastNote(g, dt, p) {   // the most recent note for this class before this lesson
    var key = dt + "|" + p, best = null;
    (notes || []).forEach(function (x) { if (x.g === g && x.n && x.dt + "|" + x.p < key && (!best || x.dt + "|" + x.p > best.dt + "|" + best.p)) best = x; });
    return best;
  }
  function saveNote(fields, after) {
    var cur = noteAt(slot.g, slot.dt, slot.p) || { g: slot.g, dt: slot.dt, p: slot.p, n: "" }, nx = Object.assign({}, cur, fields);
    if (!nx.ok) delete nx.ok;
    var old = iso(new Date(Date.now() - 200 * 864e5));
    var rest = (notes || []).filter(function (x) { return x !== noteAt(slot.g, slot.dt, slot.p) && x.dt >= old; });
    saveTT({ notes: nx.n || nx.ok ? rest.concat([nx]) : rest }, after);
  }
  function slotView() {
    var dt = fromIso(slot.dt), d = (dt.getDay() + 6) % 7, r = (rows || []).filter(function (x) { return x.d === d && x.p === slot.p && x.g === slot.g; })[0] || {};
    var L = sowAt(slot.g, slot.dt, slot.p), here = cKey(slot.g, slot.dt, slot.p), y = year(slot.g), all = resFor(slot.g, slot.dt, slot.p);
    var nt = noteAt(slot.g, slot.dt, slot.p), last = lastNote(slot.g, slot.dt, slot.p), pv = stepSlot(slot.g, slot.dt, slot.p, -1), nx = stepSlot(slot.g, slot.dt, slot.p, 1);
    var when = function (o) { var q = fromIso(o.dt); return DAYS[(q.getDay() + 6) % 7].slice(0, 3) + " " + q.getDate() + " " + MONTHS[q.getMonth()].slice(0, 3); };
    var h = '<div class="md-set md-slot md-lp ' + kind({ g: slot.g }) + '"><div class="md-hd"><span class="md-lptag">' + esc(slot.g) + "</span><div><h1>" +
      esc(DAYS[d] + " " + dt.getDate() + " " + MONTHS[dt.getMonth()]) + '</h1><p class="md-sub">' + esc(label(slot.p) + (r.s ? ", " + r.s + " to " + r.e : "") + (room(r) ? " · " + room(r) : "")) + "</p></div>" +
      '<div class="md-lpnav">' + (pv ? '<button type="button" class="md-arr" data-lpgo="' + pv.dt + "|" + esc(pv.p) + '" title="Previous lesson">' + (I.arrowleft || "") + "<span>" + esc(when(pv)) + "</span></button>" : "") +
      (nx ? '<button type="button" class="md-arr" data-lpgo="' + nx.dt + "|" + esc(nx.p) + '" title="Next lesson">' + "<span>" + esc(when(nx)) + "</span>" + (I.arrowright || "") + "</button>" : "") +
      '<button type="button" class="md-cancel" data-act="slotdone">' + (CLS ? "Back to " + esc(slot.g) : "Back to My day") + '</button></div></div>';
    h += '<div class="md-lpgrid"><div class="md-lpmain">';
    // Start lesson
    h += all.length ? '<a class="md-start" href="' + esc(href(all[0].u)) + '" target="_blank" rel="noopener"' + (/^(built|mine):/.test(all[0].u) ? ' data-lsn="' + esc(all[0].u) + '"' : "") + ">" + (I.play || "") + "<span><b>Start lesson</b>" + esc(all[0].t) + "</span></a>"
      : '<div class="md-start off">' + (I.play || "") + "<span><b>Start lesson</b>Pick a lesson or materials on the right first.</span></div>";
    if (last) h += '<div class="md-lastn"><b>Last time (' + esc(when(last)) + ")</b><span>" + esc(last.n) + "</span></div>";
    // Scheme of work
    h += '<div class="md-lpcard"><h2>Scheme of work</h2>';
    if (L) {
      var inU = sowFor(slot.g).filter(function (q) { return q.u === L.x.u; }), at = inU.indexOf(L.x);
      h += '<p class="md-sowl"><em>' + esc(L.x.un) + "</em>" + esc("Lesson " + L.x.l + ": " + L.x.n) + "</p>" + (at >= 0 ? '<p class="md-count">Lesson ' + (at + 1) + " of " + inU.length + " in this unit</p>" : "") +
        '<div class="md-lpst"><button type="button" class="md-okb" data-act="taught" aria-pressed="' + !!(nt && nt.ok) + '">' + (I.checkcircle || "") + "<span>" + (nt && nt.ok ? "Taught" : "Mark as taught") + "</span></button>" +
        '<button type="button" class="md-cancel" data-act="skipped">Do it again next time</button></div><p class="md-hint">Didn\'t finish, trip or off sick? "Do it again next time" keeps ' + esc(slot.g) + " on this lesson.</p>";
    } else h += '<p class="md-none">' + (y ? "No Year " + y + " scheme yet." : "Not a class with a year group.") + ' <button type="button" class="md-linkbtn" data-act="lessons">Open scheme of work</button></p>';
    h += "</div>";
    // Notes
    h += '<div class="md-lpcard"><h2>Notes for this lesson</h2><textarea id="mf-note" rows="3" maxlength="400" placeholder="e.g. Didn\'t finish task 2. Sam was off.">' + esc(nt ? nt.n : "") + '</textarea>' +
      '<div class="md-lpst"><button type="button" class="tc-btn" data-act="notesave">' + (I.checkcircle || "") + '<span>Save note</span></button><span class="md-hint">Shows at the top next time you teach ' + esc(slot.g) + ".</span></div></div>";
    // Materials
    h += '<div class="md-lpcard"><h2>For this lesson</h2>' + resList(here, "Nothing picked for this date yet.") +
      (L ? '<h3 class="md-h2s">From the scheme of work</h3>' + resList(sKey(L.x), "Nothing picked for this scheme lesson yet.") : "") + "</div>";
    h += '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p></div>";
    h += picker({ w: here }, L ? { w: sKey(L.x), t: "Every Year " + L.x.y + " class on lesson " + L.x.l } : null, y);
    return h + "</div></div>";
  }

  function picker(main, alt, y) {
    opts = [];
    pickW = alt && pto === "s" ? alt.w : main.w;
    var have = resAt(pickW).map(function (x) { return x.u; });
    var item = function (o) {
      opts.push(o);
      var on = have.indexOf(o.u) >= 0;
      return '<button type="button" class="md-po' + (on ? " on" : "") + '" data-padd="' + (opts.length - 1) + '"' + (on ? " disabled" : "") + ">" + (I[on ? "checkcircle" : KICO[o.k]] || "") +
        "<span>" + esc(o.t) + (o.sub ? "<small>" + esc(o.sub) + "</small>" : "") + "</span></button>";
    };
    var topRow = function () {
      return '<div class="md-ptops">' + (C.gcse || []).map(function (t) { return '<button type="button" data-ptop="' + esc(t.c) + '" aria-pressed="' + (ptop === t.c) + '" title="' + esc(t.n) + '">' + esc(t.c) + " " + esc(t.n) + "</button>"; }).join("") + "</div>";
    };
    var h = '<div class="md-pick"><h2>' + esc(main.t || "Add a lesson or materials") + "</h2>";
    if (alt) h += '<div class="md-tog md-pto" role="group" aria-label="Add to"><button type="button" data-pto="c" aria-pressed="' + (pto !== "s") + '">Just this lesson</button><button type="button" data-pto="s" aria-pressed="' + (pto === "s") + '">' + esc(alt.t) + "</button></div>";
    h += '<div class="md-ptabs" role="group" aria-label="What to add">' + [["lessons", "Lessons", "book"], ["topics", "Topic pages", "layers"], ["tools", "Activities", "play"], ["link", "My own link", "link"]].map(function (t) {
      return '<button type="button" data-ptab="' + t[0] + '" aria-pressed="' + (ptab === t[0]) + '">' + (I[t[2]] || "") + "<span>" + t[1] + "</span></button>";
    }).join("") + '</div><div class="md-plist">';
    if (ptab === "lessons") {
      var mine = MINE || mineList();
      h += "<h3>Ready-made lessons</h3>" + (C.ready || []).map(function (r) { return item({ k: "lesson", t: r[0], u: r[1], sub: "Exam questions" }); }).join("");
      if (mine.length) h += "<h3>My lessons</h3>" + mine.map(function (l) { return item({ k: "lesson", t: l.t, u: "mine:" + l.id, sub: "Made by you" }); }).join("");
      h += "<h3>A ready-made lesson for each GCSE topic</h3>" + topRow();
      if (ptop) h += !BANK ? '<p class="md-none">Loading...</p>' : (BANK.built || []).filter(function (l) { return l.top === ptop; }).map(function (l) { return item({ k: "lesson", t: l.t, u: "built:" + l.sub, sub: l.s.length + " slides" }); }).join("");
      else h += '<p class="md-none">Tap a topic above.</p>';
      h += '<p class="md-sub"><a href="/teach/build/" target="_blank" rel="noopener">Build a new lesson</a>, then come back here to pick it.</p>';
    } else if (ptab === "topics") {
      var k3 = pk3 == null ? y >= 7 && y <= 9 : pk3;
      h += '<div class="md-tog md-pk3" role="group" aria-label="Course"><button type="button" data-pk3="0" aria-pressed="' + !k3 + '">GCSE</button><button type="button" data-pk3="1" aria-pressed="' + k3 + '">KS3</button></div>';
      if (k3) {
        var fit = (C.ks3 || []).filter(function (t) { return !(y >= 7 && y <= 9) || !t[2].length || t[2].indexOf(y) >= 0; });
        h += (y >= 7 && y <= 9 ? "<h3>For Year " + y + "</h3>" : "") + fit.map(function (t) { return item({ k: "topic", t: t[0], u: t[1], sub: "KS3" }); }).join("");
      } else {
        h += topRow();
        (C.gcse || []).forEach(function (t) {
          if (ptop && t.c !== ptop) return;
          h += "<h3>" + esc(t.c + " " + t.n) + "</h3>" + t.s.map(function (s) { return item({ k: "topic", t: s[0] + " " + s[1], u: s[2], sub: "Topic page" }); }).join("");
        });
      }
    } else if (ptab === "tools") {
      h += "<h3>Exams, starters and games</h3>" + (C.tools || []).map(function (t) { return item({ k: t[2], t: t[0], u: t[1] }); }).join("");
      h += "<h3>Code lessons</h3>" + (C.code || []).map(function (t) { return item({ k: "page", t: t[0], u: t[1] }); }).join("");
    } else {
      h += '<label class="md-lab">Name<input id="mf-lt" maxlength="100" placeholder="e.g. Lesson 3 slides"></label>' +
        '<label class="md-lab">Link<input id="mf-lu" maxlength="600" placeholder="https://..."></label>' +
        '<p class="md-sub">Your PowerPoint: in OneDrive or Google Drive press <b>Share</b>, then <b>Copy link</b>, and paste it here. Any website or page of this site works too.</p>' +
        '<div class="md-btns"><button type="button" class="tc-btn" data-act="addlink">' + (I.plus || "") + "<span>Add link</span></button></div>";
    }
    return h + "</div></div>";
  }

  function addRes(x) {
    var old = iso(new Date(Date.now() - 120 * 864e5));   // single lessons more than 4 months ago are let go
    var keep = (res || []).filter(function (r) { var m = /^c\|.*\|(\d{4}-\d\d-\d\d)\|[^|]*$/.exec(r.w); return !m || m[1] >= old; });
    if (keep.length >= 800) { var el = document.getElementById("md-msg"); if (el) el.textContent = "That's the most you can keep. Remove some first."; return; }
    saveTT({ res: keep.concat([x]) }, "Added " + x.t + ".");
  }

  // ---- Scheme of work (2026-12-10): units and lessons for each year, made on the page; pick resources for each lesson ----
  function sowYears() {
    var ys = [];
    (rows || []).forEach(function (r) { var y = /\//.test(r.g || "") ? year(r.g) : 0; if (y && ys.indexOf(y) < 0) ys.push(y); });
    (sow || []).forEach(function (x) { if (ys.indexOf(x.y) < 0) ys.push(x.y); });
    return ys.length ? ys.sort(function (a, b) { return a - b; }) : [7, 8, 9, 10, 11];
  }
  function classesOf(y) { var gs = []; (rows || []).forEach(function (r) { if (/\//.test(r.g || "") && year(r.g) === y && gs.indexOf(r.g) < 0) gs.push(r.g); }); return gs.sort(); }
  function upcoming(y) {   // when each class reaches each lesson: {index in the year: [{g, dt, p}]}, from this week on
    var out = {}, t0 = new Date();
    classesOf(y).forEach(function (g) {
      var seen = {};
      for (var k = 0; k < 200; k++) {
        var dt = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + k);
        gSlots(g, dt).forEach(function (r) {
          var L = lessonFor(g, dt, r.p);
          if (!L || L.unset || seen[L.i]) return;
          seen[L.i] = 1;
          (out[L.i] = out[L.i] || []).push({ g: g, dt: iso(dt), p: r.p });
        });
      }
    });
    return out;
  }
  function sowView() {
    var ys = sowYears();
    if (ys.indexOf(sowY) < 0) sowY = ys[0];
    var list = [], units = [], up = upcoming(sowY);
    (sow || []).forEach(function (x, gi) { if (x.y === sowY) list.push({ x: x, gi: gi, i: list.length }); });
    list.forEach(function (o) { var u = units.filter(function (z) { return z.u === o.x.u; })[0]; if (!u) units.push(u = { u: o.x.u, un: o.x.un, ls: [] }); u.ls.push(o); });
    var h = '<div class="md-set md-less md-sow"><div class="md-hd"><div><h1>Scheme of work</h1><p class="md-sub">Your lessons for each year, in order. Tap a lesson to change it. Classes move down the list as you teach them.</p></div>' +
      '<button type="button" class="md-cancel" data-act="cancel" style="margin-left:auto">Done</button></div>';
    h += '<div class="sw-top"><div class="md-tog md-ytabs" role="group" aria-label="Year">' + ys.map(function (y) { return '<button type="button" class="y' + Math.min(y, 11) + '" data-sowy="' + y + '" aria-pressed="' + (y === sowY) + '">Year ' + y + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="md-cancel sw-more" data-act="sowmore" aria-pressed="' + !!sowMore + '">' + (I.layers || "") + "<span>Ready-made and copy</span></button></div>";
    // 2026-12-12 tidy-up (Zack: "ugly buttons", "L1 for all units"): fold-up unit cards with progress dots, plain
    // numbered lesson rows (tap one to edit it in the side panel), one "Add a lesson" per unit, extras under More.
    var hereAt = {}, gsY = classesOf(sowY);
    gsY.forEach(function (g) { var ns = nextSlot(g), L = ns ? lessonFor(g, ns.dt, ns.p) : null; if (L && !L.last) (hereAt[L.i] = hereAt[L.i] || []).push(g); });
    var minAt = Math.min.apply(null, Object.keys(hereAt).map(Number).concat([1e9]));
    if (sowOpen.y !== sowY) { sowOpen = { y: sowY }; units.forEach(function (u) { if (u.ls.some(function (o) { return hereAt[o.i]; })) sowOpen[u.u] = 1; }); if (units.length && Object.keys(sowOpen).length < 2) sowOpen[units[0].u] = 1; }
    h += '<div class="md-sgrid md-sowgrid"><div class="md-sowmain y' + Math.min(sowY, 11) + '">';
    var splittable = sowY < 10 ? units.filter(function (u) { var t = ks3Of(u.un); return u.ls.length === 1 && t && ((t[3] || {})[String(sowY)] || []).length > 1; }) : [];
    if (splittable.length) h += '<div class="md-ready sw-split"><b>' + (I.layers || "") + "Split KS3 topics into lessons</b><span>" + splittable.length + (splittable.length === 1 ? " unit has" : " units have") + " just one lesson. Split each into one lesson per learning goal for Year " + sowY + '.</span><div><button type="button" class="md-add" data-act="ks3split">' + (I.plus || "") + "<span>Split them</span></button></div></div>";
    if (sowMore || !units.length) h += (units.length ? "" : '<p class="md-none">No Year ' + sowY + " lessons yet. Start from a ready-made scheme, or add your own unit below.</p>") + readyBox(!units.length) +
      (units.length ? '<div class="md-copyy"><b>Copy Year ' + sowY + "'s scheme to</b><div>" + [7, 8, 9, 10, 11, 12, 13].filter(function (y) { return y !== sowY; }).map(function (y) { return '<button type="button" class="md-cancel" data-sowcopy="' + y + '">Year ' + y + "</button>"; }).join("") + "</div></div>" : "");
    units.forEach(function (u, ui) {
      var open = !!sowOpen[u.u], here = [];
      u.ls.forEach(function (o) { (hereAt[o.i] || []).forEach(function (g) { here.push(g); }); });
      var dots = u.ls.map(function (o) { return '<i class="' + (hereAt[o.i] ? "at" : o.i < minAt ? "done" : "") + '"></i>'; }).join("");
      h += '<div class="sw-unit' + (open ? " open" : "") + '"><button type="button" class="sw-uh" data-uo="' + esc(u.u) + '" aria-expanded="' + open + '"><span class="sw-un">' + (ui + 1) + '</span><span class="sw-ut"><b>' + esc(u.un) + "</b><small>" +
        u.ls.length + (u.ls.length === 1 ? " lesson" : " lessons") + (here.length ? " · " + esc(here.join(", ")) + " here" : u.ls[u.ls.length - 1].i < minAt && minAt < 1e9 ? " · done" : "") + '</small></span><span class="sw-dots">' + dots + '</span><span class="sw-chev">' + (open ? I.arrowleft : I.arrowright) + "</span></button>";
      if (open) {
        h += '<div class="sw-ls">' + u.ls.map(function (o) {
          var rs = resAt(sKey(o.x)), cl = hereAt[o.i] || [];
          var icons = rs.slice(0, 3).map(function (r) { return '<span class="sw-ic" title="' + esc(r.t) + '">' + (I[KICO[r.k] || "link"] || "") + "</span>"; }).join("");
          return '<button type="button" class="sw-l' + (sowPick === o.gi ? " sel" : "") + (o.i < minAt && minAt < 1e9 ? " done" : "") + '" data-sowpick="' + o.gi + '"><span class="sw-n">' + esc(o.x.l) + '</span><span class="sw-nm"><b>' + esc(o.x.n) + (o.x.d === 2 ? ' <small class="md-dbl">Double</small>' : "") + "</b><small>" +
            (rs.length ? rs.length + (rs.length === 1 ? " thing" : " things") + " attached" : "Nothing attached yet") + '</small></span><span class="sw-ics">' + icons + "</span>" + (cl.length ? '<span class="sw-here">' + esc(cl.join(" · ")) + " next</span>" : "") + "</button>";
        }).join("");
        h += sowAddU === ui ? '<div class="md-sadd sw-add"><input id="mf-nl' + ui + '" maxlength="100" placeholder="New lesson name" aria-label="New lesson in ' + esc(u.un) + '"><button type="button" class="tc-btn" data-sowaddl="' + ui + '">' + (I.plus || "") + '<span>Add</span></button><button type="button" class="md-cancel" data-uadd="-1">Cancel</button></div>'
          : '<div class="sw-foot"><button type="button" class="sw-addl" data-uadd="' + ui + '">' + (I.plus || "") + "<span>Add a lesson</span></button>" +
            '<span class="sw-umv">' + (ui > 0 ? '<button type="button" class="sw-ib" data-umv="' + ui + '|-1" title="Move this unit up">' + (I.arrowleft || "") + '<span class="sr">Move unit up</span></button>' : "") +
            (ui < units.length - 1 ? '<button type="button" class="sw-ib dn" data-umv="' + ui + '|1" title="Move this unit down">' + (I.arrowright || "") + '<span class="sr">Move unit down</span></button>' : "") + "</span></div>";
        h += "</div>";
      }
      h += "</div>";
    });
    h += '<div class="md-sadd md-saddu"><input id="mf-nu" maxlength="80" placeholder="New unit name, e.g. Networks" aria-label="New unit name"><button type="button" class="md-add" data-act="sowaddu">' + (I.plus || "") + "<span>Add unit</span></button></div>";
    h += '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p></div>";
    var pk = sow[sowPick];
    if (pk && pk.y === sowY) {
      h += '<div class="md-sowside sw-side"><div class="md-hd"><span class="md-k">' + esc("Year " + pk.y + " · " + pk.un + " · lesson " + pk.l) + '</span><button type="button" class="md-cancel" data-act="sowpickx" style="margin-left:auto">Close</button></div>' +
        '<div class="sw-name"><input id="mf-sn" maxlength="100" value="' + esc(pk.n) + '" aria-label="Lesson name"><button type="button" class="md-cancel" data-act="sowsave">Rename</button></div>' +
        '<div class="sw-tools"><button type="button" class="md-okb sm" data-act="sowdbl" aria-pressed="' + (pk.d === 2) + '">' + (I.clock || "") + "<span>Double lesson</span></button>" +
        '<button type="button" class="sw-ib" data-sowmv="-1" title="Move up">' + (I.arrowleft || "") + '<span class="sr">Move up</span></button><button type="button" class="sw-ib dn" data-sowmv="1" title="Move down">' + (I.arrowright || "") + '<span class="sr">Move down</span></button>' +
        '<button type="button" class="md-del" data-act="sowdel">Delete</button></div>' +
        '<h3 class="md-h2s">Teach with</h3>' + resList(sKey(pk), "Nothing attached yet.") + picker({ w: sKey(pk), t: "Add a lesson or materials" }, null, sowY) + "</div>";
    } else {
      var gs = classesOf(sowY);
      h += '<div class="md-sowside"><h2>Where each class is up to</h2><p class="md-sub">The lesson each class does next. A class moves on one lesson every time you teach it (days off are skipped).</p><div class="md-lgrid">';
      if (!gs.length) h += '<p class="md-none">No Year ' + sowY + " classes on your timetable.</p>";
      gs.forEach(function (g) {
        var ns = nextSlot(g), L = ns ? lessonFor(g, ns.dt, ns.p) : lessonFor(g, new Date());
        h += '<div class="md-lrow ' + kind({ g: g }) + '"><b>' + esc(g) + "</b>";
        if (!list.length) h += '<span class="md-lnone">Add lessons first</span>';
        else h += '<button type="button" class="md-arr" data-les="' + esc(g) + '" data-step="-1" title="Back one lesson">' + I.arrowleft + '<span class="sr">Back one lesson</span></button>' +
          '<span class="md-lname">' + (L && !L.unset ? "<em>" + esc(L.x.un) + "</em>" + esc("Lesson " + L.x.l + ": " + L.x.n) : "<em>Not set</em>Tap the arrow to pick the next lesson") + "</span>" +
          '<button type="button" class="md-arr" data-les="' + esc(g) + '" data-step="1" title="On one lesson">' + I.arrowright + '<span class="sr">On one lesson</span></button>';
        var by = list.length && ns ? byBreak(g, ns) : null;
        if (by) h += '<span class="md-by">' + esc(by) + "</span>";
        h += "</div>";
      });
      h += "</div></div>";
    }
    return h + "</div></div>";
  }
  // Ready-made schemes (Zack, 2026-12-11): Years 10 and 11 get the OCR J277 topics in spec order (one unit per topic,
  // one lesson per sub topic, its topic page and ready-made lesson attached); Years 7 to 9 get the KS3 topics in site
  // order (one unit per topic with its page attached). Units the year already has (same name) are left alone.
  function readyUnits(mode) {
    if (mode === "ks3") return (C.ks3 || []).filter(function (t) { return /^\/ks3\/learn\//.test(t[1]) && (t[2] || []).indexOf(sowY) >= 0; })
      .map(function (t) {   // one lesson per learning goal for that year (2026-12-12: was one lesson per topic)
        var gl = (t[3] || {})[String(sowY)] || [], pg = [{ k: "page", t: t[0], u: t[1] }];
        var nice = function (x) { x = String(x).replace(/\.$/, ""); return x.length > 70 ? x.slice(0, 68).replace(/\s+\S*$/, "") + "..." : x; };
        return { un: t[0], ls: gl.length ? gl.map(function (x) { return { n: nice(x), res: pg }; }) : [{ n: t[0], res: pg }] };
      });
    return (C.gcse || []).filter(function (t) { return mode === "all" || (mode === "p1") === (String(t.c).charAt(0) === "1"); }).map(function (t) {
      return { u: t.c, un: t.n, ls: t.s.map(function (x) {
        var r = [{ k: "topic", t: x[0] + " " + x[1], u: x[2] }];
        var bl = BANK && (BANK.built || []).filter(function (l) { return l.sub === x[0]; })[0];
        if (bl) r.unshift({ k: "lesson", t: bl.t || x[0] + " lesson", u: "built:" + x[0] });
        return { n: x[0] + " " + x[1], res: r };
      }) };
    });
  }
  function ks3Of(un) { return (C.ks3 || []).filter(function (t) { return t[0] === un && /^\/ks3\/learn\//.test(t[1]); })[0] || null; }
  function ks3Split() {   // a KS3 unit with one lesson becomes one lesson per goal; classes stay at the start of their unit
    var m = monday(new Date()), out = [], nres = (res || []).slice(), map = [], at = {};
    (plan || []).concat(classesOf(sowY).map(function (g) { return { g: g }; })).forEach(function (x) {
      if (year(x.g) !== sowY || at[x.g]) return;
      var ns = nextSlot(x.g), L = ns ? lessonFor(x.g, ns.dt, ns.p) : lessonFor(x.g, m); if (L && !L.unset) at[x.g] = { x: L.x, dt: ns ? iso(ns.dt) : iso(m) };
    });
    var n = 0, same = function (a2, b2) { return a2 === b2; };
    (sow || []).forEach(function (x) {
      if (x.y !== sowY) { out.push(x); return; }
      var t = ks3Of(x.un), gl = t ? (t[3] || {})[String(sowY)] || [] : [], solo = (sow || []).filter(function (z) { return z.y === sowY && z.u === x.u; }).length === 1;
      if (!solo || gl.length < 2) { map.push({ old: x, i: n++ }); out.push(x); return; }
      var first = n, old = resAt(sKey(x));
      gl.forEach(function (g0, k) {
        var nx = { y: x.y, u: x.u, un: x.un, l: String(k + 1), n: String(g0).replace(/\.$/, "").slice(0, 100) };
        out.push(nx); n++;
        if (k > 0) old.forEach(function (r) { nres.push(Object.assign({}, r, { w: sKey(nx) })); });
      });
      map.push({ old: x, i: first });
    });
    var np = (plan || []).filter(function (x) { return year(x.g) !== sowY; });
    Object.keys(at).forEach(function (g) { var hit = map.filter(function (z) { return same(z.old, at[g].x); })[0]; if (hit) np.push({ g: g, i: hit.i, wk: at[g].dt }); });
    saveTT({ sow: out, res: nres, plan: np }, "Split into lessons. Each class starts at lesson 1 of the unit it was on.");
  }
  function readyBox(big) {
    var opts = sowY >= 10 ? [["all", "Whole OCR course", "1.1 to 2.5"], ["p1", "Paper 1 topics", "1.1 to 1.6"], ["p2", "Paper 2 topics", "2.1 to 2.5"]] : sowY >= 7 ? [["ks3", "KS3 topics for Year " + sowY, "in site order"]] : [];
    if (!opts.length) return "";
    return '<div class="md-ready' + (big ? " big" : "") + '"><b>' + (I.layers || "") + "Ready-made scheme</b><span>" + (sowY >= 10 ? "OCR J277 topics in spec order, one lesson per sub topic, with its page and lesson attached." : "The site's KS3 topics in order, each with its page attached.") +
      " You can rename, add and delete after.</span><div>" + opts.map(function (o) { return '<button type="button" class="md-add" data-sowready="' + o[0] + '">' + (I.plus || "") + "<span>" + o[1] + " <small>" + o[2] + "</small></span></button>"; }).join("") + "</div></div>";
  }
  function addReady(mode) {
    var have = {}, mx = 0, add = [], nres = [];
    (sow || []).forEach(function (x) { if (x.y === sowY) { have[x.un] = 1; have["u" + x.u] = 1; mx = Math.max(mx, parseInt(x.u, 10) || 0); } });
    readyUnits(mode).forEach(function (U) {
      if (have[U.un]) return;
      var u = U.u && !have["u" + U.u] ? U.u : String(++mx);
      U.ls.forEach(function (L, i) {
        var x = { y: sowY, u: u, un: U.un, l: String(i + 1), n: L.n };
        add.push(x);
        L.res.forEach(function (r) { nres.push({ w: sKey(x), k: r.k, t: r.t, u: r.u }); });
      });
    });
    if (!add.length) { msg = "Those units are already in Year " + sowY + "."; draw(); msg = ""; return; }
    saveTT({ sow: (sow || []).concat(add), res: (res || []).concat(nres) }, "Added " + add.length + " lessons to Year " + sowY + ".");
  }
  // Term view (2026-12-11): how far each class gets before the next holiday, so you can see if a unit will be finished
  function byBreak(g, ns) {
    var t = iso(new Date()), hol = (offs || []).filter(function (o) { return o.k === "hol" && o.to >= t; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; })[0];
    if (!hol) return "";
    var end = fromIso(hol.from), d = new Date(ns.dt.getFullYear(), ns.dt.getMonth(), ns.dt.getDate()), n = 0, lastD = null, lastP = null;
    for (var k = 0; k < 200 && d < end; k++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) gSlots(g, d).forEach(function (r) { n++; lastD = new Date(d); lastP = r.p; });
    var hd = fromIso(hol.from), hn = (hol.t || "the holiday") + " (" + DAYS[(hd.getDay() + 6) % 7].slice(0, 3) + " " + hd.getDate() + " " + MONTHS[hd.getMonth()].slice(0, 3) + ")";
    if (!n) return "No more lessons before " + hn + ".";
    var L = lessonFor(g, lastD, lastP), left = sowFor(g).filter(function (x, i) { return x.u === L.x.u && i > L.i; }).length;
    return n + (n === 1 ? " lesson" : " lessons") + " before " + hn + ", up to Lesson " + L.x.l + ": " + L.x.n + "." + (left ? " " + left + " left in " + L.x.un + " after that." : " That finishes " + L.x.un + ".");
  }
  function shiftPlan(k, by) {   // a lesson went in or out at place k of this year's list: classes past it keep their lesson
    var m = monday(new Date());
    return (plan || []).map(function (x) {
      var ns = nextSlot(x.g), L = year(x.g) === sowY && (ns ? lessonFor(x.g, ns.dt, ns.p) : lessonFor(x.g, m)), at = L && !L.unset ? L.i : -1;
      return at >= k + (by < 0 ? 1 : 0) ? { g: x.g, i: Math.max(0, x.i + by), wk: x.wk } : x;
    });
  }
  function resClick(b) {
    var a = b.dataset.act, v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var say = function (t) { var el = document.getElementById("md-msg"); if (el) el.textContent = t; };
    if (a === "slotdone") { slot = null; pickW = null; msg = ""; draw(); return true; }
    if (b.dataset.pto) { pto = b.dataset.pto; draw(); return true; }
    if (b.dataset.ptab) { ptab = b.dataset.ptab; draw(); return true; }
    if (b.dataset.ptop != null) { ptop = ptop === b.dataset.ptop ? "" : b.dataset.ptop; draw(); return true; }
    if (b.dataset.pk3) { pk3 = b.dataset.pk3 === "1"; draw(); return true; }
    if (b.dataset.padd) { var o = opts[+b.dataset.padd]; if (o && pickW) addRes({ w: pickW, k: o.k, t: o.t, u: o.u }); return true; }
    if (a === "addlink") {
      var t = v("mf-lt"), u = v("mf-lu"), site = /^https?:\/\/(?:www\.)?madebyzack\.co\.uk(\/[^\s]*)?$/i.exec(u);
      if (site) u = site[1] || "/";
      else if (/^www\./i.test(u)) u = "https://" + u;
      else if (/^http:\/\//i.test(u)) u = "https://" + u.slice(7);
      if (!/^(https:\/\/[^\s<>"]+\.[^\s<>"]+|\/(?!\/)[^\s<>"]*)$/.test(u) || u.length > 600) { say("That link doesn't look right. Copy it from the Share button or the address bar."); return true; }
      if (document.activeElement) document.activeElement.blur();
      addRes({ w: pickW, k: "link", t: t || host(u) || "Link", u: u });
      return true;
    }
    if (b.dataset.rdel) { var ri = +b.dataset.rdel; saveTT({ res: (res || []).filter(function (x, j) { return j !== ri; }) }, "Removed."); return true; }
    if (b.dataset.sowready) { addReady(b.dataset.sowready); return true; }
    if (b.dataset.sowcopy) {   // copy this year's units to another year (units with the same name there are skipped)
      var ty = +b.dataset.sowcopy, have = {}, add = [], nres = [];
      (sow || []).forEach(function (x) { if (x.y === ty) have[x.un] = 1; });
      (sow || []).forEach(function (x) { if (x.y === sowY && !have[x.un]) { var c = Object.assign({}, x, { y: ty }); add.push(c); resAt(sKey(x)).forEach(function (r) { nres.push(Object.assign({}, r, { w: sKey(c) })); }); } });
      if (!add.length) { say("Year " + ty + " already has these units."); return true; }
      saveTT({ sow: sow.concat(add), res: (res || []).concat(nres) }, "Copied " + add.length + " lessons to Year " + ty + ".", function () { sowY = ty; });
      return true;
    }
    if (b.dataset.umv) {   // move a whole unit earlier or later in this year
      var um = b.dataset.umv.split("|"), uix = +um[0], dir = +um[1], codes = [];
      (sow || []).forEach(function (x) { if (x.y === sowY && codes.indexOf(x.u) < 0) codes.push(x.u); });
      var j2 = uix + dir; if (j2 < 0 || j2 >= codes.length) return true;
      var tmp = codes[uix]; codes[uix] = codes[j2]; codes[j2] = tmp;
      var mine = (sow || []).filter(function (x) { return x.y === sowY; }), others = (sow || []).filter(function (x) { return x.y !== sowY; });
      var sorted = []; codes.forEach(function (c) { mine.forEach(function (x) { if (x.u === c) sorted.push(x); }); });
      saveTT({ sow: others.concat(sorted) }, "Moved.");
      return true;
    }
    if (b.dataset.sowmv && sowEd >= 0) {   // move a lesson earlier or later inside its unit, then renumber the unit
      var cur = sow[sowEd], d2 = +b.dataset.sowmv, k2 = -1;
      for (var q = sowEd + d2; q >= 0 && q < sow.length; q += d2) if (sow[q].y === cur.y) { if (sow[q].u === cur.u) k2 = q; break; }
      if (k2 < 0) { say(d2 < 0 ? "It's already first in this unit." : "It's already last in this unit."); return true; }
      var s5 = sow.slice(); s5[sowEd] = s5[k2]; s5[k2] = cur;
      var map = {}, num = 0;
      s5 = s5.map(function (x) { if (x.y !== cur.y || x.u !== cur.u) return x; var nx2 = Object.assign({}, x, { l: String(++num) }); map[sKey(x)] = sKey(nx2); return nx2; });
      saveTT({ sow: s5, res: (res || []).map(function (r) { return map[r.w] ? Object.assign({}, r, { w: map[r.w] }) : r; }) }, "Moved.", function () { sowEd = k2; if (sowPick >= 0) sowPick = k2; });
      return true;
    }
    if (a === "sowdbl" && sowEd >= 0) {
      var s6 = sow.slice(), was = s6[sowEd].d === 2; s6[sowEd] = Object.assign({}, s6[sowEd]); if (was) delete s6[sowEd].d; else s6[sowEd].d = 2;
      saveTT({ sow: s6 }, was ? "Now a single lesson." : "Now a double lesson: it takes two periods.");
      return true;
    }
    if (b.dataset.sowy) { sowY = +b.dataset.sowy; sowEd = -1; sowPick = -1; draw(); return true; }
    if (b.dataset.sowpick) { sowPick = +b.dataset.sowpick === sowPick ? -1 : +b.dataset.sowpick; sowEd = sowPick; draw(); if (sowPick >= 0 && window.innerWidth <= 1000) { var sd0 = root.querySelector(".sw-side"); if (sd0) sd0.scrollIntoView({ block: "start" }); } return true; }
    if (a === "sowpickx") { sowPick = -1; sowEd = -1; draw(); return true; }
    if (b.dataset.uo != null) { sowOpen[b.dataset.uo] = sowOpen[b.dataset.uo] ? 0 : 1; draw(); return true; }
    if (b.dataset.uadd != null) { sowAddU = +b.dataset.uadd; draw(); var nf = document.getElementById("mf-nl" + sowAddU); if (nf) nf.focus(); return true; }
    if (a === "sowmore") { sowMore = !sowMore; draw(); return true; }
    if (a === "ks3split") { ks3Split(); return true; }
    if (b.dataset.sowed) { sowEd = +b.dataset.sowed; sowPick = -1; draw(); var f = document.getElementById("mf-sn"); if (f) f.focus(); return true; }
    if (a === "sowedx") { sowEd = -1; draw(); return true; }
    var yi = function (gi) { var n = 0; for (var i = 0; i < gi; i++) if (sow[i].y === sowY) n++; return n; };
    if (a === "sowsave") {
      var nn = v("mf-sn"); if (!nn) { say("Give the lesson a name."); return true; }
      var s2 = sow.slice(); s2[sowEd] = Object.assign({}, s2[sowEd], { n: nn });
      if (document.activeElement) document.activeElement.blur();
      saveTT({ sow: s2 }, "Saved.", function () { if (sowPick < 0) sowEd = -1; });
      return true;
    }
    if (a === "sowdel") {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to delete"; return true; }
      var gone = sow[sowEd], k0 = yi(sowEd);
      saveTT({ sow: sow.filter(function (x, i) { return i !== sowEd; }), plan: shiftPlan(k0, -1), res: (res || []).filter(function (x) { return x.w !== sKey(gone); }) }, "Deleted.", function () { sowEd = -1; sowPick = -1; });
      return true;
    }
    if (b.dataset.sowaddl != null) {
      var ui = +b.dataset.sowaddl, nm = v("mf-nl" + ui), us = [];
      (sow || []).forEach(function (x) { if (x.y === sowY && us.indexOf(x.u) < 0) us.push(x.u); });
      var uu = us[ui], last = -1, top = 0, un = "";
      if (!nm) { say("Type the new lesson's name first."); return true; }
      (sow || []).forEach(function (x, i) { if (x.y === sowY && x.u === uu) { last = i; un = x.un; top = Math.max(top, parseInt(x.l, 10) || 0); } });
      var s3 = sow.slice(); s3.splice(last + 1, 0, { y: sowY, u: uu, un: un, l: String(top + 1), n: nm });
      if (document.activeElement) document.activeElement.blur();
      saveTT({ sow: s3, plan: shiftPlan(yi(last) + 1, 1) }, "Added " + nm + ".", function () { sowAddU = -1; });
      return true;
    }
    if (a === "sowaddu") {
      var nu = v("mf-nu"), mx = 0, end = -1;
      if (!nu) { say("Type the new unit's name first."); return true; }
      (sow || []).forEach(function (x, i) { if (x.y === sowY) { mx = Math.max(mx, parseInt(x.u, 10) || 0); end = i; } });
      var s4 = sow.slice(); s4.splice(end < 0 ? s4.length : end + 1, 0, { y: sowY, u: String(mx + 1), un: nu, l: "1", n: "Lesson 1" });
      if (document.activeElement) document.activeElement.blur();
      saveTT({ sow: s4 }, "Added " + nu + ". Rename Lesson 1 with the pen button.");
      return true;
    }
    return false;
  }

  // ---- Edit my timetable on the page (Zack, 2026-12-09): class buttons paint slots, tap a slot to edit it, Times panel ----
  var ed = null;   // {rows, sel, room: {class: room}, pop: "d|p", times: false, dirty}
  var TEMPLATE = [["Pre-School", "08:15", "08:25"], ["Form AM", "08:25", "08:45"], ["1", "08:45", "09:35"], ["2", "09:35", "10:25"], ["Break AM", "10:25", "10:45"], ["3", "10:45", "11:35"],
    ["4", "11:35", "12:25"], ["Form PM", "12:25", "12:55"], ["Break PM", "12:55", "13:25"], ["5", "13:25", "14:15"], ["6", "14:15", "15:05"], ["Post-School", "15:05", "16:00"]];
  var SPECIAL = [["PPA", "PPA"], ["SUP", "Supply"], ["Duty", "Duty"]];
  function edStart() {
    var rs = (rows || []).map(function (r) { return Object.assign({}, r); });
    if (!rs.length) [0, 1, 2, 3, 4].forEach(function (d) { TEMPLATE.forEach(function (t) { rs.push({ d: d, p: t[0], s: t[1], e: t[2], g: "", r: "" }); }); });
    var room = {}, count = {};
    rs.forEach(function (r) { if (r.g && r.r && !/^(n\/a|venue)$/i.test(r.r)) { var k = r.g + "|" + r.r; count[k] = (count[k] || 0) + 1; if (!room[r.g] || count[k] > count[r.g + "|" + room[r.g]]) room[r.g] = r.r; } });
    ed = { rows: rs, sel: null, room: room, pop: null, times: false, dirty: false, extra: [] };
  }
  function edClasses() {
    var list = [];
    ed.rows.concat(ed.extra.map(function (g) { return { g: g }; })).forEach(function (r) { var g = (r.g || "").trim(); if (g && !SPECIAL.some(function (x) { return x[0] === g; }) && list.indexOf(g) < 0) list.push(g); });
    return list.sort(function (a, b) { return (year(a) || 99) - (year(b) || 99) || a.localeCompare(b); });
  }
  function edKeys() {
    var keys = TEMPLATE.map(function (t) { return t[0]; });
    ed.rows.forEach(function (r) { if (!keys.some(function (k) { return k.toLowerCase() === r.p.toLowerCase(); })) keys.push(r.p); });
    return keys;
  }
  function edRow(d, p) { return ed.rows.filter(function (r) { return r.d === d && r.p.toLowerCase() === p.toLowerCase(); })[0]; }
  function edMake(d, p) {   // a missing slot gets the times other days use for it
    var like = ed.rows.filter(function (r) { return r.p.toLowerCase() === p.toLowerCase() && (d === 4) === (r.d === 4); })[0] || ed.rows.filter(function (r) { return r.p.toLowerCase() === p.toLowerCase(); })[0];
    var t = TEMPLATE.filter(function (x) { return x[0] === p; })[0] || [p, "09:00", "10:00"];
    var r = { d: d, p: p, s: like ? like.s : t[1], e: like ? like.e : t[2], g: "", r: "" };
    ed.rows.push(r); return r;
  }
  function editView() {
    var h = '<div class="md-hd md-edhd"><div class="md-ttl"><h1>' + (ed.times ? "School times" : "Edit my timetable") + '</h1><p class="md-sub">' + (ed.times ? "Pick the days, set their times, then press Use these times." : ed.sel != null ? "Now tap every slot where " + esc(ed.sel ? name(ed.sel) : "nothing") + " goes." : "1. Pick a class.  2. Tap the slots it goes in.") + "</p></div>" +
      '<button type="button" class="md-editb" data-act="times" aria-pressed="' + ed.times + '">' + (I.clock || "") + "<span>" + (ed.times ? "Back to classes" : "School times") + "</span></button>" +
      '<button type="button" class="md-addb" data-act="edsave">' + (I.checkcircle || "") + "<span>" + (ed.dirty ? "Save and close" : "Done") + "</span></button>" +
      (ed.dirty ? '<button type="button" class="md-linkbtn" data-act="edcancel">Undo changes</button>' : "") + "</div>";
    if (ed.times) return h + timesView();
    h += '<div class="md-pal" role="group" aria-label="Pick what to put in slots">' + edClasses().map(function (g) {
      return '<button type="button" class="md-chip ' + kind({ g: g }) + '" data-sel="' + esc(g) + '" aria-pressed="' + (ed.sel === g) + '">' + esc(g) + "</button>";
    }).join("") + SPECIAL.map(function (x) { return '<button type="button" class="md-chip ' + kind({ g: x[0] }) + '" data-sel="' + x[0] + '" aria-pressed="' + (ed.sel === x[0]) + '">' + x[1] + "</button>"; }).join("") +
      '<button type="button" class="md-chip clear" data-sel="" aria-pressed="' + (ed.sel === "") + '">' + (I.xcircle || "") + "Empty</button>" +
      (ed.newc ? '<span class="md-newc"><input id="mf-new" maxlength="40" placeholder="e.g. 10b/Cp1" aria-label="New class"><button type="button" class="md-arr" data-act="newclass" title="Add class">' + (I.plus || "") + "</button></span>" : '<button type="button" class="md-chip clear" data-act="newc">' + (I.plus || "") + "New class</button>");
    if (ed.sel && !SPECIAL.some(function (x) { return x[0] === ed.sel; })) h += '<label class="md-selroom">Room for ' + esc(ed.sel) + '<input id="mf-room" maxlength="30" value="' + esc(ed.room[ed.sel] || "") + '"></label>';
    h += "</div>";
    if (ed.pop) h += popView();
    var keys = edKeys().filter(function (p) { return ed.all || ed.rows.some(function (r) { return r.p.toLowerCase() === p.toLowerCase() && ((r.g || "").trim() || r.s && (/^\d+$/.test(p) || /break|lunch/i.test(p))); }); }), thin = function (p) { return !/^\d+$/.test(p); };
    var UD = used(ed.rows);
    h += '<div class="md-wk md-edwk" style="grid-template-columns:var(--slw) repeat(' + UD.length + ',minmax(0,1fr));grid-template-rows:auto ' + keys.map(function (p) { return thin(p) ? "minmax(32px,auto)" : "minmax(52px,auto)"; }).join(" ") + '">';
    h += "<div></div>" + UD.map(function (d) { return '<div class="md-dh">' + DAYS[d] + "</div>"; }).join("");
    keys.forEach(function (p) {
      h += '<div class="md-sl">' + esc(short(p)) + "</div>";
      UD.forEach(function (d) {
        var r = edRow(d, p) || { p: p, s: "", g: "" }, k = r.g ? kind(r) : "empty";
        h += '<button type="button" class="md-c ed ' + k + (thin(p) ? " thin" : "") + (ed.pop === d + "|" + p ? " pop" : "") + '" data-slot="' + d + "|" + esc(p) + '">' +
          (r.g ? "<b>" + esc(name(r.g)) + "</b>" : '<b class="md-plus">' + (I.plus || "+") + "</b>") + '<span class="md-tt">' + esc(r.s) + (r.r && !thin(p) && !/^(n\/a|venue)$/i.test(r.r) ? " · " + esc(r.r) : "") + "</span></button>";
      });
    });
    return h + '</div><p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + '</p><p class="md-sub">' + (ed.all ? "" : '<button type="button" class="md-linkbtn" data-act="edall">Show before school, form time and after school</button> · ') + '<button type="button" class="md-linkbtn" data-act="edit-paste">Paste it from a spreadsheet</button></p>';
  }
  function popView() {
    var pp = ed.pop.split("|"), d = +pp[0], p = pp.slice(1).join("|"), r = edRow(d, p) || { g: "", r: "", s: "", e: "" };
    return '<div class="md-pop"><b>' + esc(DAYS[d] + ", " + label(p)) + (r.s ? " <span>" + esc(r.s + " to " + r.e) + "</span>" : "") + "</b>" +
      '<label class="md-lab">Class or job<input id="mf-g" list="md-cls" maxlength="40" value="' + esc(r.g || "") + '"></label><datalist id="md-cls">' +
      edClasses().concat(SPECIAL.map(function (x) { return x[0]; })).map(function (g) { return '<option value="' + esc(g) + '">'; }).join("") + "</datalist>" +
      '<label class="md-lab">Room<input id="mf-r" maxlength="30" value="' + esc(/^(n\/a|venue)$/i.test(r.r || "") ? "" : r.r || "") + '"></label>' +
      '<div class="md-btns"><button type="button" class="tc-btn" data-act="popok">' + (I.checkcircle || "") + '<span>OK</span></button><button type="button" class="md-del" data-act="popclear">Empty it</button><button type="button" class="md-cancel" data-act="popclose">Close</button></div></div>';
  }
  function sig(d) { return ed.rows.filter(function (r) { return r.d === d && r.s && r.e; }).sort(function (a, b) { return mins(a.s) - mins(b.s); }).map(function (r) { return r.p + "=" + r.s + "-" + r.e; }).join(","); }
  function timesView() {   // Zack 2026-12-11: day types, change several days at once, any day early, half days, weekends
    var groups = [], keys = edKeys();
    [0, 1, 2, 3, 4, 5, 6].forEach(function (d) {
      var k = sig(d); if (!k) return;
      var g = groups.filter(function (x) { return x.k === k; })[0];
      if (g) g.days.push(d); else groups.push({ k: k, days: [d] });
    });
    var h = '<div class="md-tgrid"><div class="md-tleft"><h2>Your days</h2>' + groups.map(function (g) {
      var rs = ed.rows.filter(function (r) { return r.d === g.days[0] && r.s && r.e; }), n = rs.filter(function (r) { return /^\d+$/.test(r.p); }).length;
      var st = rs.reduce(function (a, r) { return !a || mins(r.s) < mins(a) ? r.s : a; }, ""), en = rs.reduce(function (a, r) { return !a || mins(r.e) > mins(a) ? r.e : a; }, "");
      var on = g.days.join() === (ed.tdays || []).join();
      return '<button type="button" class="md-dtype' + (on ? " on" : "") + '" data-tg="' + g.days.join(",") + '"><b>' + esc(g.days.map(function (d) { return DAYS[d].slice(0, 3); }).join(", ")) + "</b><span>" + esc(st + " to " + en + " · " + n + " lesson" + (n === 1 ? "" : "s")) + "</span></button>";
    }).join("") + '<p class="md-sub">Tap a group to change it. Days with no times have no school.</p></div>';
    var td = ed.tdays || [], src = td.filter(function (d) { return sig(d); })[0];
    if (src == null) src = groups.length ? groups[0].days[0] : 0;
    h += '<div class="md-tright"><h2>Change these days</h2><div class="md-days md-days7" role="group" aria-label="Days to change">' + DAYS.map(function (n, d) { return '<button type="button" data-td="' + d + '" aria-pressed="' + (td.indexOf(d) >= 0) + '">' + n.slice(0, 3) + "</button>"; }).join("") + "</div>";
    if (!td.length) return h + '<p class="md-none">Pick one or more days above.</p></div></div>';
    var at = function (p) { var r = edRow(src, p); return r && r.s ? mins(r.s) : 9999; };
    var order = keys.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return at(a[0]) - at(b[0]) || a[1] - b[1]; });
    h += '<div class="md-tlist">' + order.map(function (pi) { var p = pi[0], i = pi[1];
      var r = edRow(src, p) || {};
      if (!r.s && !ed.all && !/^\d+$/.test(p) && !/break|lunch/i.test(p)) return "";
      return '<div class="md-tp"><span class="md-tl">' + esc(label(p)) + '</span><input type="time" id="mf-ts' + i + '" value="' + esc(r.s || "") + '" aria-label="' + esc(label(p)) + ' starts"><span>to</span><input type="time" id="mf-te' + i + '" value="' + esc(r.e || "") + '" aria-label="' + esc(label(p)) + ' ends"></div>';
    }).join("") + "</div>" +
      '<p class="md-sub">For a half day or early finish, change the end times or clear the lessons that don\'t happen. Clear every box to make it a day with no school.</p>' +
      '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
      '<div class="md-btns"><button type="button" class="tc-btn" data-act="timesok">' + (I.checkcircle || "") + "<span>Use these times for " + esc(td.map(function (d) { return DAYS[d].slice(0, 3); }).join(", ")) + "</span></button></div></div></div>";
    return h;
  }
  function edClick(b) {
    var a = b.dataset.act, v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    if (b.dataset.sel != null) { keepRoom(); ed.sel = ed.sel === b.dataset.sel ? null : b.dataset.sel; ed.pop = null; draw(); return true; }
    if (b.dataset.slot) {
      var pp = b.dataset.slot.split("|"), d = +pp[0], p = pp.slice(1).join("|");
      if (ed.sel != null) {
        keepRoom();
        var r = edRow(d, p) || edMake(d, p);
        if (r.g === ed.sel && ed.sel) { r.g = ""; r.r = ""; }   // tap again to take it off
        else { r.g = ed.sel; r.r = ed.sel && !SPECIAL.some(function (x) { return x[0] === ed.sel; }) ? ed.room[ed.sel] || "" : ""; }
        ed.dirty = true;
      } else ed.pop = ed.pop === b.dataset.slot ? null : b.dataset.slot;
      draw(); return true;
    }
    if (a === "newclass") { var g = v("mf-new"); if (g && ed.extra.indexOf(g) < 0) ed.extra.push(g); if (g) ed.sel = g; draw(); return true; }
    if (a === "popok" || a === "popclear") {
      var q = ed.pop.split("|"), r2 = edRow(+q[0], q.slice(1).join("|")) || edMake(+q[0], q.slice(1).join("|"));
      r2.g = a === "popok" ? v("mf-g") : ""; r2.r = a === "popok" ? v("mf-r") : "";
      if (r2.g && r2.r) ed.room[r2.g] = ed.room[r2.g] || r2.r;
      ed.pop = null; ed.dirty = true; draw(); return true;
    }
    if (a === "popclose") { ed.pop = null; draw(); return true; }
    if (a === "times") { ed.times = !ed.times; ed.pop = null; ed.sel = null; if (!ed.tdays) ed.tdays = [0, 1, 2, 3]; draw(); return true; }
    if (a === "newc") { ed.newc = true; draw(); var ni = document.getElementById("mf-new"); if (ni) ni.focus(); return true; }
    if (a === "edall") { ed.all = true; draw(); return true; }
    if (b.dataset.tg) { ed.tdays = b.dataset.tg.split(",").map(Number); draw(); return true; }
    if (b.dataset.td != null) { var tdn = +b.dataset.td, tl = ed.tdays || []; ed.tdays = tl.indexOf(tdn) >= 0 ? tl.filter(function (x) { return x !== tdn; }) : tl.concat([tdn]).sort(); draw(); return true; }
    if (a === "timesok") {
      var bad = false, set = [];
      edKeys().forEach(function (p, i) {
        var st = v("mf-ts" + i), en = v("mf-te" + i);
        if (!document.getElementById("mf-ts" + i)) return;
        if ((st || en) && (!/^\d\d:\d\d$/.test(st) || !/^\d\d:\d\d$/.test(en) || mins(en) <= mins(st))) { bad = true; return; }
        set.push([p, st, en]);
      });
      if (bad) { document.getElementById("md-msg").textContent = "Check the times: each part must end after it starts."; return true; }
      (ed.tdays || []).forEach(function (d) {
        set.forEach(function (x) {
          var r = edRow(d, x[0]);
          if (!x[1]) { if (r) { r.s = ""; r.e = ""; } return; }   // cleared: not on these days
          r = r || edMake(d, x[0]); r.s = x[1]; r.e = x[2];
        });
      });
      ed.rows = ed.rows.filter(function (r) { return r.s && r.e || (r.g || "").trim(); });
      ed.dirty = true; msg = "Changed. Press Save and close to keep it."; draw(); msg = ""; return true;
    }
    if (a === "edsave") {
      keepRoom();
      if (!ed.dirty) { ed = null; draw(); return true; }
      var out = ed.rows.filter(function (r) { return r.s && r.e; }).map(function (r) { return { d: r.d, p: r.p, s: r.s, e: r.e, g: r.g || "", r: r.r || "" }; });
      saveTT({ rows: out }, "Saved.", function () { ed = null; });
      return true;
    }
    if (a === "edcancel") { ed = null; draw(); return true; }
    if (a === "edit-paste") { ed = null; editing = true; draw(); return true; }
    return false;
  }
  function keepRoom() { var el = document.getElementById("mf-room"); if (el && ed.sel) ed.room[ed.sel] = el.value.trim(); }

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

  var mf = { w: 0, once: false };
  function meetingsView() {
    var list = (meets || []).slice().sort(function (a, b) { return (a.dt || "0" + a.w).localeCompare(b.dt || "0" + b.w) || mins(a.s) - mins(b.s); });
    var when = function (m) {
      if (!m.dt) return "Every " + DAYS[m.w];
      var p = m.dt.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
      return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dt.getDay()] + " " + dt.getDate() + " " + MONTHS[dt.getMonth()];
    };
    var h = '<div class="md-mset"><div class="md-mlist"><h1>My meetings</h1><p class="md-sub">They show on your timetable. Only you can see them.</p>';
    h += list.length ? list.map(function (m) {
      return '<div class="md-mi"><div><b>' + esc(m.t) + "</b><span>" + esc(when(m) + ", " + m.s + " to " + m.e + (m.r ? " · Room " + m.r : "")) + '</span></div><button type="button" class="md-del" data-del="' + esc(m.id) + '">Remove</button></div>';
    }).join("") : '<p class="md-none">No meetings yet. Add one on the right.</p>';
    h += "</div>";
    var today = iso(new Date());
    h += '<div class="md-mform"><h2>Add a meeting</h2>' +
      '<label class="md-lab">Name<input id="mf-t" maxlength="60" placeholder="e.g. Department meeting"></label>' +
      '<div class="md-tog md-when" role="group" aria-label="How often"><button type="button" data-once="0" aria-pressed="' + !mf.once + '">Every week</button><button type="button" data-once="1" aria-pressed="' + mf.once + '">Just once</button></div>' +
      (mf.once ? '<label class="md-lab">Date<input id="mf-dt" type="date" min="' + today + '" value="' + today + '"></label>'
        : '<div class="md-days" role="group" aria-label="Day">' + used().map(function (i) { return '<button type="button" data-w="' + i + '" aria-pressed="' + (mf.w === i) + '">' + DAYS[i].slice(0, 3) + "</button>"; }).join("") + "</div>") +
      '<div class="md-two"><label class="md-lab">Starts<input id="mf-s" type="time" value="15:15"></label><label class="md-lab">Ends<input id="mf-e" type="time" value="16:15"></label></div>' +
      '<label class="md-lab">Room <small>(if you like)</small><input id="mf-r" maxlength="30"></label>' +
      '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p>" +
      '<div class="md-btns"><button type="button" class="tc-btn" data-act="addm">' + (I.plus || "") + '<span>Add meeting</span></button><button type="button" class="md-cancel" data-act="cancel">Done</button></div></div></div>';
    return h;
  }
  function saveMeets(list, after) {
    var m = document.getElementById("md-msg");
    if (m) m.textContent = "Saving...";
    window.MBZA.call("POST", "/timetable", { meetings: list }).then(function (j) {
      if (j && j.saved) { meets = j.timetable.meetings || []; rows = j.timetable.rows; save(KEY, j.timetable); msg = after || ""; draw(); msg = ""; }
      else if (m) m.textContent = "That didn't save. Check you're signed in, then try again.";
    }, function () { if (m) m.textContent = "That didn't save. Check you're signed in, then try again."; });
  }

  function mini() {
    var sd = schoolDay(), list = dayRows(sd.d, sd.date), n = sd.today ? nowMins() : -1, c = sd.today ? current() : {};
    var left = list.filter(function (r) { return mins(r.s) > n && kind(r) !== "brk" && r !== c.next; });
    var h = '<div class="md-mini">';
    if (c.now) {
      var k = kind(c.now), m = Math.ceil(mins(c.now.e) - n), frac = Math.max(0, Math.min(1, (n - mins(c.now.s)) / Math.max(1, mins(c.now.e) - mins(c.now.s))));
      h += '<div class="md-mnow ' + k + '"><span class="md-k">Now · ' + esc(label(c.now.p)) + "</span><b>" + esc(c.now.g ? title(c.now) : label(c.now.p)) + "</b>" +
        (lessonText(c.now.g, new Date(), c.now.p) ? '<span class="md-lsn">' + esc(lessonText(c.now.g, new Date(), c.now.p)) + "</span>" : "") +
        "<span>" + esc([room(c.now), m + " min left"].filter(Boolean).join(" · ")) + '</span><div class="md-bar"><i style="width:' + Math.round(frac * 100) + '%"></i></div></div>';
    } else {
      var first = list.filter(function (r) { return mins(r.s) > n && kind(r) !== "brk"; })[0];
      h += '<div class="md-mnow free"><span class="md-k">' + (sd.today ? "Free right now" : esc(DAYS[sd.d]) + " " + sd.date.getDate() + " " + MONTHS[sd.date.getMonth()]) + "</span><b>" +
        (sd.today ? "No lesson" : first ? esc(title(first)) + " at " + esc(first.s) : "Nothing on") + "</b><span>" + (sd.today ? "" : "First thing that day") + "</span></div>";
      if (!sd.today && first) left = left.filter(function (r) { return r !== first; });
    }
    if (c.next) h += '<div class="md-mnext ' + kind(c.next) + '"><span class="md-k">Next at ' + esc(c.next.s) + "</span><b>" + esc(title(c.next) || label(c.next.p)) + "</b><span>" + esc(lessonText(c.next.g, new Date(), c.next.p) || room(c.next) || label(c.next.p)) + "</span></div>";
    h += '<div class="md-mrest"><span class="md-k">' + (sd.today ? "Later today" : "Then") + "</span><div>" +
      (left.length ? left.slice(0, 6).map(function (r) { return '<i class="' + kind(r) + '"><b>' + esc(r.s) + "</b> " + esc(title(r)) + "</i>"; }).join("") : "<em>Nothing else</em>") + "</div></div>";
    h += '<a class="md-mopen" href="/my-day/">' + (I.calendar || "") + "<span>My timetable</span></a></div>";
    return h;
  }

  // ---- Classes page (/classes/, Zack 2026-12-12): one home per class. Left: every class on the timetable with its
  // colour and lesson times (tap a time = that day's lesson page). Right: tabs Overview, Lessons, Pupils, Settings.
  // Per-class settings live in tt.cset {g, c colour 0-11, ch b|s|g challenge, tm 0|1 pupil timer, pc t|s pace}.
  // Join codes and pupils come from /classes (assets/classes.js, window.MBZCL); a code is linked by its class name.
  var hub = { g: "", tab: "over", ask: "" };
  try { var hm = /^#c=(.+)$/.exec(location.hash); if (hm) hub.g = decodeURIComponent(hm[1]); } catch (e) {}
  var COLS = ["Red", "Orange", "Amber", "Lime", "Green", "Teal", "Sky", "Blue", "Indigo", "Purple", "Pink", "Brown"];
  var CH = [["b", "Bronze"], ["s", "Silver"], ["g", "Gold"]];
  function cs(g) { return (cset || []).filter(function (x) { return x.g === g; })[0] || { g: g }; }
  function cc(g) { var c = cs(g).c; return c >= 0 ? " cc" + c : ""; }
  function setCs(g, f) {
    var o = Object.assign({}, cs(g), f);
    Object.keys(o).forEach(function (k) { if (o[k] == null) delete o[k]; });
    saveTT({ cset: (cset || []).filter(function (x) { return x.g !== g; }).concat([o]) }, "Saved.");
  }
  function codes() { return window.MBZCL ? window.MBZCL.cached() : null; }
  function apiFor(g) { return (codes() || []).filter(function (c) { return c.name === g; })[0] || null; }
  function hubClasses() {
    var gs = [];
    (rows || []).forEach(function (r) { if (isClass(r) && /\//.test(r.g || "") && gs.indexOf(r.g) < 0) gs.push(r.g); });
    gs.sort(function (a, b) { return year(a) - year(b) || a.localeCompare(b); });
    (codes() || []).forEach(function (c) { if (gs.indexOf(c.name) < 0) gs.push(c.name); });
    return gs;
  }
  function weekly(g) { return (rows || []).filter(function (r) { return r.g === g; }).sort(function (a, b) { return a.d - b.d || mins(a.s) - mins(b.s); }); }
  function nextOn(g, r) {   // the next date this weekly slot really happens (today if it hasn't finished)
    var t = new Date();
    for (var k = 0; k < 90; k++) {
      var dt = new Date(t.getFullYear(), t.getMonth(), t.getDate() + k);
      if ((dt.getDay() + 6) % 7 !== r.d) continue;
      if (k === 0 && nowMins() >= mins(r.e)) continue;
      if (gSlots(g, dt).some(function (x) { return x.p === r.p; })) return iso(dt);
    }
    return null;
  }
  function upcomingFor(g, n) {   // the class's next n lessons from now
    var out = [], t = new Date();
    for (var k = 0; k < 150 && out.length < n; k++) {
      var dt = new Date(t.getFullYear(), t.getMonth(), t.getDate() + k);
      gSlots(g, dt).forEach(function (r) { if (out.length < n && !(k === 0 && nowMins() >= mins(r.e))) out.push({ dt: iso(dt), p: r.p, r: r }); });
    }
    return out;
  }
  function sAt(g, x) { return ' data-sg="' + esc(g) + '" data-sdt="' + x.dt + '" data-sp="' + esc(x.p) + '"'; }
  function when(x, long) { var q = fromIso(x.dt); return DAYS[(q.getDay() + 6) % 7].slice(0, 3) + " " + q.getDate() + (long ? " " + MONTHS[q.getMonth()].slice(0, 3) : "") + " · " + short(x.p); }
  function trimEnd(g, list) {   // stop at the first lesson past the end of the scheme
    var out = [];
    for (var i = 0; i < list.length; i++) { var L = lessonFor(g, fromIso(list[i].dt), list[i].p); out.push(list[i]); if (L && L.last) { list[i].end = 1; break; } }
    return out;
  }
  function lrow(g, x) {
    if (x.end) return '<button type="button" class="ch-row ch-end" data-hact="sow"><span class="ch-when">' + esc(when(x)) + '</span><span class="ch-what">The scheme of work runs out here. Add more lessons.</span></button>';
    var t = lessonText(g, fromIso(x.dt), x.p), nt = noteAt(g, x.dt, x.p);
    return '<button type="button" class="ch-row"' + sAt(g, x) + '><span class="ch-when">' + esc(when(x)) + '</span><span class="ch-what">' + esc(t ? t.replace(/^L(\S+) /, "Lesson $1: ") : "No scheme lesson") + "</span>" +
      (nt && nt.ok ? '<span class="ch-ok">' + (I.checkcircle || "") + "Taught</span>" : nt && nt.n ? '<span class="ch-nt">Note</span>' : "") + "</button>";
  }
  function hubList(gs) {
    return '<aside class="ch-list"><h1>Classes</h1>' + gs.map(function (g) {
      var ts = weekly(g).map(function (r) { var dt = nextOn(g, r); return dt ? '<button type="button" class="ch-t"' + sAt(g, { dt: dt, p: r.p }) + ' title="Open this lesson">' + esc(DAYS[r.d].slice(0, 3) + " " + short(r.p)) + " <span>" + esc(r.s) + "</span></button>" : ""; }).join("");
      return '<div class="ch-c ' + kind({ g: g }) + '"' + (g === hub.g ? ' aria-current="true"' : "") + '><button type="button" class="ch-cn" data-hg="' + esc(g) + '"><i></i><b>' + esc(g) + "</b></button>" +
        (ts ? '<div class="ch-ts">' + ts + "</div>" : "") + "</div>";
    }).join("") + '<p class="ch-tip">Classes come from your timetable in <a href="/my-day/">My day</a>.</p></aside>';
  }
  function hubOver(g, api) {
    var up = upcomingFor(g, 6), nx = up[0], list = sowFor(g), h = '<div class="ch-grid"><div class="ch-col">';
    if (nx) {
      var L = sowAt(g, nx.dt, nx.p), all = resFor(g, nx.dt, nx.p), inU = L ? list.filter(function (q) { return q.u === L.x.u; }) : [];
      h += '<div class="md-lpcard ch-next"><span class="ch-k">Next lesson · ' + esc(when(nx, 1) + ", " + nx.r.s + " to " + nx.r.e) + "</span>" +
        "<b class=\"ch-big\">" + esc(L ? "Lesson " + L.x.l + ": " + L.x.n : "No scheme lesson yet") + "</b>" +
        '<span class="ch-sub">' + esc(L ? L.x.un + " · lesson " + (inU.indexOf(L.x) + 1) + " of " + inU.length + (L.part ? " (part " + L.part + " of 2)" : "") : "Set up the Year " + year(g) + " scheme of work to see lessons here.") + "</span>" +
        '<div class="ch-btns">' + (all.length ? '<a class="tc-btn" href="' + esc(href(all[0].u)) + '" target="_blank" rel="noopener"' + (/^(built|mine):/.test(all[0].u) ? ' data-lsn="' + esc(all[0].u) + '"' : "") + ">" + (I.play || "") + "<span>Start lesson</span></a>" : "") +
        '<button type="button" class="md-cancel"' + sAt(g, nx) + ">Open lesson page</button>" + (L ? "" : '<button type="button" class="md-cancel" data-hact="sow">Scheme of work</button>') + "</div></div>";
      h += '<div class="md-lpcard"><h2>Coming up</h2><div class="ch-rows">' + trimEnd(g, up).slice(1).map(function (x) { return lrow(g, x); }).join("") + "</div></div>";
    } else h += '<div class="md-lpcard"><h2>No lessons on the timetable</h2><p class="md-hint">' + esc(g) + ' isn\'t on your timetable yet. Add it in <a href="/my-day/">My day</a> with Edit.</p></div>';
    h += '</div><div class="ch-col">';
    if (nx && list.length) {
      var L2 = lessonFor(g, fromIso(nx.dt), nx.p), us = [];
      list.forEach(function (q) { if (us.indexOf(q.u) < 0) us.push(q.u); });
      var bb = byBreak(g, { dt: fromIso(nx.dt) });
      h += '<div class="md-lpcard"><h2>Scheme of work</h2><div class="ch-bar"><span style="width:' + Math.round(100 * L2.i / list.length) + '%"></span></div>' +
        '<p class="ch-sub">Unit ' + (us.indexOf(L2.x.u) + 1) + " of " + us.length + " · lesson " + (L2.i + 1) + " of " + list.length + " this year</p>" + (bb ? '<p class="ch-sub">' + esc(bb) + "</p>" : "") +
        '<div class="ch-btns"><button type="button" class="md-cancel" data-hact="sow">Open scheme of work</button></div></div>';
    }
    var ln = lastNote(g, iso(new Date(Date.now() + 864e5)), "");
    if (ln) h += '<div class="md-lpcard"><h2>Last note</h2><p class="ch-sub">' + esc(when(ln, 1)) + '</p><p class="ch-note">' + esc(ln.n) + "</p></div>";
    if (api && (api.hw || []).length) {
      var t0 = iso(new Date()), live = api.hw.filter(function (x) { return x.due >= t0; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }).slice(0, 3);
      h += '<div class="md-lpcard"><h2>Homework</h2>' + (live.length ? live.map(function (x) { return '<p class="ch-hwl"><span>' + esc(x.t) + "<small>Due " + esc(niceDue(x.due)) + '</small></span><b>' + x.d.length + " of " + api.pupils.length + "</b></p>"; }).join("") : '<p class="ch-sub">Nothing due at the moment.</p>') +
        '<div class="ch-btns"><button type="button" class="md-cancel" data-htab="hw">Homework</button></div></div>';
    }
    h += '<div class="md-lpcard"><h2>Pupils</h2>' + (api ? (api.pupils.length ? '<div class="ch-faces">' + api.pupils.slice(0, 14).map(function (p) { return '<span title="' + esc(p.nick) + '">' + (window.MBZA ? window.MBZA.svg(window.MBZA.CROP.head, p.look) : "") + "</span>"; }).join("") + "</div>" : "") +
      '<p class="ch-sub">' + (api.pupils.length ? api.pupils.length + (api.pupils.length === 1 ? " pupil has" : " pupils have") + " joined." : "Nobody has joined yet. Show the code on the board.") + "</p>" +
      '<div class="ch-btns"><button type="button" class="md-cancel" data-htab="pup">See pupils</button></div>'
      : '<p class="ch-sub">Make a join code so pupils can join this class and you can see how they get on.</p><div class="ch-btns"><button type="button" class="md-cancel" data-hact="mkcode">Make a join code</button></div>') + "</div>";
    return h + "</div></div>";
  }
  function hubLessons(g) {
    var up = upcomingFor(g, 10), h = '<div class="md-lpcard"><h2>Next lessons</h2>';
    if (!up.length) return h + '<p class="md-hint">No lessons on the timetable.</p></div>';
    var past = [], at = up[0];
    var pl = (plan || []).filter(function (x) { return x.g === g; })[0], from = pl ? pl.wk : iso(new Date());
    for (var k = 0; k < 3; k++) { at = stepSlot(g, at.dt, at.p, -1); if (!at || at.dt < from) break; past.unshift(at); }
    up = trimEnd(g, up);
    if (past.length) h += '<div class="ch-rows ch-past">' + past.map(function (x) { return lrow(g, x); }).join("") + "</div>";
    h += '<div class="ch-rows">' + up.map(function (x) { return lrow(g, x); }).join("") + "</div>" +
      '<p class="md-hint">Tap a lesson to open it. Lost a lesson (half day, illness, cover)? Open it and tap <b>Do it again next time</b>: the rest move back by one.</p>' +
      '<div class="ch-btns"><button type="button" class="md-cancel" data-hact="sow">Year ' + year(g) + " scheme of work</button></div></div>";
    return h;
  }
  function niceDue(d) { var q = fromIso(d); return DAYS[(q.getDay() + 6) % 7].slice(0, 3) + " " + q.getDate() + " " + MONTHS[q.getMonth()].slice(0, 3); }
  function hubHw(g, api) {   // homework (2026-12-12): set a piece of work with a due date; pupils tick it at /homework/
    if (!api) return '<div class="md-lpcard"><h2>Homework needs a join code</h2><p class="ch-sub">Pupils see homework once they have joined the class. Make a code first.</p><div class="ch-btns"><button type="button" class="md-cancel" data-hact="mkcode">Make a join code</button></div></div>';
    var up = upcomingFor(g, 2), nx = up[0], due = nx ? nx.dt : iso(new Date(Date.now() + 7 * 864e5)), picks = nx ? resFor(g, nx.dt, nx.p).slice(0, 4) : [];
    hub.picks = picks;
    var h = '<div class="ch-grid"><div class="ch-col"><div class="md-lpcard"><h2>Set homework</h2>' +
      '<label class="ch-lab" for="mf-hwt">What to do</label><input id="mf-hwt" class="ch-in" maxlength="100" placeholder="e.g. Finish the networks quiz">' +
      '<label class="ch-lab" for="mf-hwu">Link (optional)</label><input id="mf-hwu" class="ch-in" maxlength="500" placeholder="Paste a link, or pick below">' +
      (picks.length ? '<div class="ch-picks">' + picks.map(function (r, i) { return '<button type="button" class="ch-t" data-hwpick="' + i + '">' + esc(r.t) + "</button>"; }).join("") + "</div>" : "") +
      '<label class="ch-lab" for="mf-hwd">Due</label><input id="mf-hwd" class="ch-in ch-date" type="date" value="' + due + '">' +
      '<div class="ch-btns"><button type="button" class="tc-btn" data-hact="hwadd">' + (I.plus || "") + "<span>Set homework</span></button></div>" +
      '<p class="md-hint">Pupils see it at MadeByZack.co.uk/homework and tick it when done.</p></div></div><div class="ch-col"><div class="md-lpcard"><h2>Homework set</h2>';
    var list = (api.hw || []).slice().sort(function (a, b) { return a.due < b.due ? 1 : -1; }), n = api.pupils.length, t = iso(new Date());
    if (!list.length) h += '<p class="ch-sub">Nothing set yet.</p>';
    list.forEach(function (x) {
      var open = hub.hwOpen === x.id, not = api.pupils.filter(function (p) { return x.d.indexOf(p.pid) < 0; });
      h += '<div class="ch-hw' + (x.due < t ? " past" : "") + '"><button type="button" class="ch-hwh" data-hwopen="' + x.id + '" aria-expanded="' + open + '"><span class="ch-what"><b>' + esc(x.t) + "</b><small>Due " + esc(niceDue(x.due)) + "</small></span>" +
        '<span class="ch-hwn">' + x.d.length + " of " + n + '</span></button><div class="ch-bar"><span style="width:' + (n ? Math.round(100 * x.d.length / n) : 0) + '%"></span></div>';
      if (open) h += '<p class="ch-sub">' + (n ? (not.length ? "Not done yet: " + esc(not.map(function (p) { return p.nick; }).join(", ")) : "Everyone has done it.") : "No pupils have joined yet.") + '</p><div class="ch-btns">' +
        (x.u ? '<a class="md-cancel" href="' + esc(x.u) + '" target="_blank" rel="noopener">Open</a>' : "") + '<button type="button" class="md-cancel ch-danger" data-hwdel="' + x.id + '">Delete</button></div>';
      h += "</div>";
    });
    return h + "</div></div></div>";
  }
  function hubSet(g, api) {
    var o = cs(g), seg = function (key, list, val) { return '<div class="md-tog ch-seg">' + list.map(function (x) { return '<button type="button" data-' + key + '="' + x[0] + '" aria-pressed="' + (String(val) === String(x[0])) + '">' + x[1] + "</button>"; }).join("") + "</div>"; };
    var h = '<div class="ch-grid"><div class="ch-col"><div class="md-lpcard"><h2>Colour</h2><p class="ch-sub">Used for this class everywhere: My day, lessons and here.</p><div class="ch-sw">' +
      '<button type="button" class="ch-swb ' + kind({ g: g }).split(" ")[0] + '" data-hcol="-1" aria-pressed="' + !(o.c >= 0) + '" title="Year colour"><span></span>Year</button>' +
      COLS.map(function (n, i) { return '<button type="button" class="ch-swb cc' + i + '" data-hcol="' + i + '" aria-pressed="' + (o.c === i) + '" title="' + n + '"><span></span>' + n + "</button>"; }).join("") + "</div></div>" +
      '<div class="md-lpcard"><h2>Join code</h2>' + (api ? '<p class="ch-sub">Pupils go to MadeByZack.co.uk/join and type <b>' + api.code + "</b>.</p>" +
        (api.own === false ? '<div class="ch-btns"><button type="button" class="md-cancel" data-hact="board">Show on board</button></div>'
          : hub.ask === "del" ? '<p class="ch-sub">Delete the code? Pupils leave the class but keep their accounts.</p><div class="ch-btns"><button type="button" class="md-cancel ch-danger" data-hact="delcode">Yes, delete it</button><button type="button" class="md-cancel" data-hact="nodel">No</button></div>'
          : '<div class="ch-btns"><button type="button" class="md-cancel" data-hact="board">Show on board</button><button type="button" class="md-cancel" data-hact="askdel">Delete code</button></div>')
        : '<p class="ch-sub">No code yet.</p><div class="ch-btns"><button type="button" class="md-cancel" data-hact="mkcode">Make a join code</button></div>') + "</div>" +
      (api ? '<div class="md-lpcard"><h2>Teachers</h2><p class="ch-sub">Share this class with another teacher. They see the same pupils and homework.</p><div class="ch-tch">' +
        (api.teachers || []).map(function (t) { return '<span class="ch-tc">' + esc(t.name || "Teacher") + (t.own ? " <small>owner</small>" : t.me ? " <small>you</small>" : "") + (api.own && !t.own ? ' <button type="button" data-unshare="' + esc(t.uid) + '" title="Remove">' + (I.xcircle || "x") + "</button>" : "") + "</span>"; }).join("") + "</div>" +
        (api.own === false ? '<div class="ch-btns"><button type="button" class="md-cancel ch-danger" data-unshare="me">Leave this class</button></div>'
          : hub.link ? '<p class="ch-sub">Send this link to the other teacher. They need a teacher account, and a class called <b>' + esc(g) + '</b> on their timetable.</p><input class="ch-in" readonly value="' + esc(hub.link) + '" onfocus="this.select()" aria-label="Invite link"><div class="ch-btns"><button type="button" class="md-cancel" data-hact="copylink">Copy link</button></div>'
          : '<div class="ch-btns"><button type="button" class="md-cancel" data-hact="invite">Invite a teacher</button></div>') + "</div>" : "") + "</div>";
    h += '<div class="ch-col"><div class="md-lpcard"><h2>Lessons for this class</h2>' +
      '<p class="ch-lab">Starting challenge</p>' + seg("hch", CH, o.ch || "s") +
      '<p class="ch-lab">Lessons run</p>' + seg("hpc", [["t", "Teacher led"], ["s", "Own pace"]], o.pc || "t") +
      '<p class="ch-lab">Timer on pupils\' screens</p>' + seg("htm", [["1", "On"], ["0", "Off"]], o.tm == null ? 1 : o.tm) +
      '<p class="md-hint">Turn the timer off for classes it worries. Full lessons use these as they arrive.</p></div></div></div>';
    return h;
  }
  function classHub() {
    var gs = hubClasses();
    if (!gs.length) return '<div class="md-lpcard ch-empty"><h1>Classes</h1><p>Your classes come from your timetable. Set it up in <a href="/my-day/">My day</a> first.</p></div>';
    if (gs.indexOf(hub.g) < 0) hub.g = gs[0];
    var g = hub.g, api = apiFor(g), wk = weekly(g), rooms = [];
    wk.forEach(function (r) { if (room(r) && rooms.indexOf(room(r)) < 0) rooms.push(room(r)); });
    var head = '<div class="ch-hd"><span class="md-lptag">' + esc(g) + '</span><div class="ch-ttl"><h2>' + esc(plain(g) || g) + '</h2><p class="ch-sub">' +
      esc(wk.length ? wk.length + (wk.length === 1 ? " lesson" : " lessons") + " a week" + (rooms.length ? " · " + rooms.join(", ") : "") : "Not on your timetable") + "</p></div>" +
      (api ? '<button type="button" class="ch-code" data-hact="board" title="Show on board"><span>Join code</span><b>' + api.code + "</b></button>" : "") + "</div>";
    var tabs = '<div class="md-tog ch-tabs" role="group" aria-label="Class">' + [["over", "Overview"], ["les", "Lessons"], ["hw", "Homework"], ["pup", "Pupils"], ["set", "Settings"]].map(function (t) { return '<button type="button" data-htab="' + t[0] + '" aria-pressed="' + (hub.tab === t[0]) + '">' + t[1] + "</button>"; }).join("") + "</div>";
    var body = hub.tab === "les" ? hubLessons(g) : hub.tab === "set" ? hubSet(g, api) : hub.tab === "hw" ? hubHw(g, api) : hub.tab === "pup" ? (api ? '<div id="ch-pup" class="ch-pup"></div>' : '<div class="md-lpcard"><h2>No join code yet</h2><p class="ch-sub">Make one, show it on the board, and pupils appear here as they join.</p><div class="ch-btns"><button type="button" class="md-cancel" data-hact="mkcode">Make a join code</button></div></div>') : hubOver(g, api);
    return '<div class="ch ' + kind({ g: g }) + '">' + hubList(gs) + '<div class="ch-main">' + head + tabs + body + '<p class="md-msg" id="md-msg" aria-live="polite">' + esc(msg) + "</p></div></div>";
  }
  function hubDraw() {
    root.innerHTML = rows === null ? "<p>Loading your classes...</p>" : classHub();
    var el = document.getElementById("ch-pup"), api = apiFor(hub.g);
    if (el && api && window.MBZCL) window.MBZCL.mount(el, api.code);
  }
  function hubClick(b) {
    var d = b.dataset, api = apiFor(hub.g);
    if (d.hg) { hub.g = d.hg; hub.tab = "over"; hub.ask = ""; hub.link = ""; hub.hwOpen = ""; history.replaceState(null, "", "#c=" + encodeURIComponent(hub.g)); draw(); return; }
    if (d.htab) { hub.tab = d.htab; hub.ask = ""; draw(); return; }
    if (d.hcol != null) { setCs(hub.g, { c: +d.hcol >= 0 ? +d.hcol : null }); return; }
    if (d.hch) { setCs(hub.g, { ch: d.hch }); return; }
    if (d.hpc) { setCs(hub.g, { pc: d.hpc }); return; }
    if (d.htm != null) { setCs(hub.g, { tm: +d.htm }); return; }
    var say = function (t) { msg = t; draw(); msg = ""; }, P = window.MBZCL && window.MBZCL.post;
    if (d.hwpick != null) { var pr = (hub.picks || [])[+d.hwpick], ti = document.getElementById("mf-hwt"), ui = document.getElementById("mf-hwu"); if (pr) { if (ti && !ti.value) ti.value = pr.t; if (ui) ui.value = /^(built|mine):/.test(pr.u) ? location.origin + href(pr.u) : pr.u; } return; }
    if (d.hwopen) { hub.hwOpen = hub.hwOpen === d.hwopen ? "" : d.hwopen; draw(); return; }
    if (d.hwdel && api) { if (!d.sure) { d.sure = "1"; b.textContent = "Tap again to delete"; return; } P("/classes/hw/del", { code: api.code, id: d.hwdel }, function () { say("Deleted."); }); return; }
    if (d.unshare && api) { if (!d.sure) { d.sure = "1"; if (d.unshare === "me") b.textContent = "Tap again to leave"; else b.classList.add("sure"); return; } P("/classes/unshare", d.unshare === "me" ? { code: api.code } : { code: api.code, uid: d.unshare }, function () { say("Done."); }); return; }
    var a = d.hact;
    if (a === "hwadd" && api) {
      var tv = (document.getElementById("mf-hwt") || {}).value || "", uv = ((document.getElementById("mf-hwu") || {}).value || "").trim(), dv = (document.getElementById("mf-hwd") || {}).value || "";
      if (uv.indexOf(location.origin) === 0) uv = uv.slice(location.origin.length) || "/";
      if (!tv.trim()) { say("Type what the homework is first."); return; }
      if (!/^\d{4}-\d\d-\d\d$/.test(dv)) { say("Pick the day it is due."); return; }
      if (uv && !/^(\/|https:\/\/)/.test(uv)) { say("The link needs to start with https://"); return; }
      if (document.activeElement) document.activeElement.blur();
      P("/classes/hw/add", { code: api.code, t: tv.trim(), u: uv, due: dv }, function (r) { say(r.hw ? "Homework set." : "That didn't save. Check you're signed in."); });
      return;
    }
    if (a === "invite" && api) { P("/classes/invite", { code: api.code }, function (r) { if (r.key) hub.link = location.origin + "/classes/?add=" + api.code + "." + r.key; say(r.key ? "" : "Couldn't make a link."); }); return; }
    if (a === "copylink" && hub.link) { (navigator.clipboard ? navigator.clipboard.writeText(hub.link) : Promise.reject()).then(function () { b.textContent = "Copied"; }, function () {}); return; }
    if (a === "sow") { lessons = true; sowY = year(hub.g); draw(); window.scrollTo(0, 0); }
    else if (a === "board" && api) window.MBZCL.board(api);
    else if (a === "mkcode" && window.MBZCL) { msg = "Making a code..."; draw(); window.MBZCL.make(hub.g, function (c) { msg = c ? "Join code made: " + c.code : "Couldn't make a code. Check you're signed in."; draw(); msg = ""; }); }
    else if (a === "askdel") { hub.ask = "del"; draw(); }
    else if (a === "nodel") { hub.ask = ""; draw(); }
    else if (a === "delcode" && api) window.MBZCL.del(api.code, function () { hub.ask = ""; draw(); });
  }

  function fit() {   // the views fill the screen below the header, so there is no scroll bar
    var box = root.querySelector(".md-list, .md-wk, .md-mgrid");   // (.md-edwk is a .md-wk too)
    if (!box || box.classList.contains("md-edwk")) return;   // editing: slots keep a comfortable size
    if (window.innerWidth <= 760) { box.style.height = ""; box.style.gridTemplateRows = "none"; box.style.gridAutoRows = "auto"; return; }   // phones: the list just runs down the page
    var top = box.getBoundingClientRect().top + window.scrollY;
    var n = box.children.length, least = view === "week" ? (box.style.gridTemplateRows.match(/[^.]1fr/g) || []).length * 50 + (box.style.gridTemplateRows.match(/\.6fr/g) || []).length * 30 + 70 : view === "month" ? 420 : n * 44 + 70;   // never squashed: a short screen scrolls instead
    box.style.height = Math.max(least, window.innerHeight - top - 14) + "px";
  }
  function draw() {
    if (!owner()) { root.innerHTML = ""; return; }
    if (MINI) { root.innerHTML = rows && rows.length ? mini() : '<a class="md-mset-up" href="/my-day/">' + (I.calendar || "") + "<span>Set up my timetable</span></a>"; return; }
    var focus = document.activeElement && document.activeElement.id === "md-paste";
    if (slot || lessons) { if (!/^mf-/.test((document.activeElement || {}).id || "")) root.innerHTML = slot ? slotView() : sowView(); return; }
    if (CLS) { if (!/^mf-/.test((document.activeElement || {}).id || "")) hubDraw(); return; }
    if (editing) { if (!focus) root.innerHTML = editor(); return; }
    if (rows === null) { root.innerHTML = "<p>Loading your timetable...</p>"; return; }   // wait for the account before offering a blank timetable
    if (!rows.length && !ed) edStart();
    if (ed) { if (!/^mf-/.test((document.activeElement || {}).id || "")) { root.innerHTML = editView(); fit(); } return; }
    if ((view === "month" || side()) && /^mf-/.test((document.activeElement || {}).id || "")) return;   // don't redraw under someone typing
    var sd = shownDay(), body = view === "week" ? week() : view === "month" ? month() : today();
    var panel = cover ? '<button type="button" class="md-x" data-act="cancel" aria-label="Close">' + (I.xcircle || "Close") + "</button>" + coverView() : meeting ? '<button type="button" class="md-x" data-act="cancel" aria-label="Close">' + (I.xcircle || "Close") + "</button>" + meetingsView() : pan ? panView() : "";
    root.innerHTML = head(sd) + '<div class="md-body' + (panel ? " md-split" : "") + '"><div class="md-main">' + body + "</div>" + (panel ? '<aside class="md-side">' + panel + "</aside>" : "") + "</div>";
    fit();
  }

  function keepForm(fn) {   // redraw the meeting form without losing what was typed
    var keep = {};
    ["mf-t", "mf-s", "mf-e", "mf-r"].forEach(function (id) { var el = document.getElementById(id); if (el) keep[id] = el.value; });
    if (document.activeElement) document.activeElement.blur();
    fn();
    Object.keys(keep).forEach(function (id) { var el = document.getElementById(id); if (el) el.value = keep[id]; });
  }
  function coverClick(el) { cover = { dt: el.dataset.dt, p: el.dataset.cover }; pan = null; meeting = false; msg = ""; draw(); var f = document.getElementById("mf-g"); if (f) f.focus(); }
  root.addEventListener("change", function (ev) { if ((ev.target.id === "mf-sdt" || ev.target.id === "mf-hdt") && pan && ev.target.value) { pan.dt = ev.target.value; pan.last = null; ev.target.blur(); draw(); } });
  document.addEventListener("click", function (ev) { if (addOpen && ev.target.isConnected && !root.contains(ev.target)) { addOpen = false; draw(); } });
  root.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && (addOpen || side())) { addOpen = false; pan = null; cover = null; meeting = false; draw(); return; }
    var el = ev.target.closest && ev.target.closest("[data-cover], [data-sg]");
    if (el && el === ev.target && el.tagName !== "BUTTON" && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); el.dataset.sg != null ? slotClick(el) : coverClick(el); }
  });
  root.addEventListener("click", function (ev) {
    var lk = ev.target.closest("a");
    if (lk) { if (lk.dataset.lsn) openLesson(lk); return; }   // a resource: open it, don't open the class
    var hb = CLS && ev.target.closest("[data-hg],[data-htab],[data-hact],[data-hcol],[data-hch],[data-htm],[data-hpc],[data-hwpick],[data-hwopen],[data-hwdel],[data-unshare]");
    if (hb) { hubClick(hb); return; }
    var cv = ev.target.closest("[data-cover]");
    if (cv) { coverClick(cv); return; }
    var so = ev.target.closest("[data-sg]");
    if (so) { slotClick(so); return; }
    var b = ev.target.closest("button");
    if (!b) { if (addOpen) { addOpen = false; draw(); } return; }
    if (b.dataset.act === "add") { addOpen = !addOpen; draw(); return; }
    if (addOpen) addOpen = false;
    if (b.dataset.add) {
      var ak = b.dataset.add; cover = null; meeting = false; pan = null; msg = "";
      if (ak === "cover") pan = { k: "covpick" };
      else if (ak === "meet") meeting = true;
      else if (ak === "hol" || ak === "inset") { pan = { k: "off", kind: ak }; mk = ak === "hol" ? "hol" : "inset"; }
      else if (ak === "sheet") pan = { k: "sheet", dt: iso(shownDay().date) };
      else if (ak === "half") pan = { k: "half", dt: iso(shownDay().date) };
      else if (ak === "times") { edStart(); ed.times = true; ed.tdays = [0, 1, 2, 3]; }
      else if (ak === "sow") { lessons = true; slot = null; pickW = null; }
      draw(); if (window.innerWidth <= 900) window.scrollTo(0, 0); return;
    }
    if (b.dataset.covg) { var gi = document.getElementById("mf-g"); if (gi) gi.value = b.dataset.covg; return; }
    if (b.dataset.act === "print") { document.documentElement.classList.add("md-printing"); window.print(); setTimeout(function () { document.documentElement.classList.remove("md-printing"); }, 500); return; }
    if (b.dataset.act === "addoff2") {
      var fv = document.getElementById("mf-from").value, tv2 = document.getElementById("mf-to").value || fv, nv = (document.getElementById("mf-t") || {}).value || "";
      if (!/^\d{4}-\d\d-\d\d$/.test(fv)) { document.getElementById("md-msg").textContent = "Pick the first day."; return; }
      if (tv2 < fv) { var sw = fv; fv = tv2; tv2 = sw; }
      var keep2 = (offs || []).filter(function (o) { return o.to < fv || o.from > tv2; });
      saveTT({ days: keep2.concat([{ id: Date.now().toString(36), from: fv, to: tv2, k: pan.kind === "hol" ? "hol" : mk, t: nv.trim() }]) }, "Added.", function () { pan = null; });
      return;
    }
    if (pan && pan.k === "half" && (b.dataset.hp != null || b.dataset.act === "hpfrom" || b.dataset.act === "hpnone")) {
      var hd2 = fromIso(pan.dt), hw2 = (hd2.getDay() + 6) % 7, rest2 = (drops || []).filter(function (x) { return x.dt !== pan.dt && x.dt >= iso(new Date(Date.now() - 200 * 864e5)); });
      var mineP = (drops || []).filter(function (x) { return x.dt === pan.dt; }).map(function (x) { return String(x.p); });
      if (b.dataset.hp != null) { pan.last = b.dataset.hp; mineP = mineP.indexOf(b.dataset.hp) >= 0 ? mineP.filter(function (q) { return q !== b.dataset.hp; }) : mineP.concat([b.dataset.hp]); }
      else if (b.dataset.act === "hpnone") mineP = [];
      else {
        var ord = (rows || []).filter(function (r) { return r.d === hw2; }).sort(function (a, b2) { return mins(a.s) - mins(b2.s); }), from = pan.last || mineP[0];
        if (!from) { msg = "Tap the first period that is off, then Off from here."; draw(); msg = ""; return; }
        var st = mins((ord.filter(function (r) { return String(r.p) === String(from); })[0] || {}).s);
        ord.forEach(function (r) { if (mins(r.s) >= st && mineP.indexOf(String(r.p)) < 0) mineP.push(String(r.p)); });
      }
      saveTT({ drops: rest2.concat(mineP.map(function (q) { return { dt: pan.dt, p: q }; })) }, "Saved.");
      return;
    }
    if (b.dataset.act === "cvsave" && pan && pan.k === "sheet") {
      var nn = (notes || []).slice();
      root.querySelectorAll("[data-cvn]").forEach(function (ta) {
        var gp = ta.getAttribute("data-cvn").split("|"), v = ta.value.trim(), cur = nn.filter(function (x) { return x.g === gp[0] && x.dt === pan.dt && String(x.p) === gp[1]; })[0];
        if (cur) { nn = nn.filter(function (x) { return x !== cur; }); cur = Object.assign({}, cur, { n: v }); if (cur.n || cur.ok) nn.push(cur); }
        else if (v) nn.push({ g: gp[0], dt: pan.dt, p: gp[1], n: v });
      });
      if (document.activeElement) document.activeElement.blur();
      saveTT({ notes: nn }, "Saved.");
      return;
    }
    if (b.dataset.lpgo && slot) { var lg = b.dataset.lpgo.split("|"); slot = { g: slot.g, dt: lg[0], p: lg[1] }; msg = ""; draw(); return; }
    if (b.dataset.act === "taught" && slot) { var t0 = noteAt(slot.g, slot.dt, slot.p); saveNote({ ok: !(t0 && t0.ok) }, t0 && t0.ok ? "" : "Marked as taught."); return; }
    if (b.dataset.act === "notesave" && slot) { var nv = (document.getElementById("mf-note") || {}).value || ""; if (document.activeElement) document.activeElement.blur(); saveNote({ n: nv.trim() }, "Note saved."); return; }
    if (b.dataset.act === "skipped") {
      var sg = slot.g, Ls = sowAt(sg, slot.dt, slot.p), nx = nextSlot(sg, fromIso(slot.dt), true);
      if (!Ls || !nx) return;
      saveTT({ plan: (plan || []).filter(function (x) { return x.g !== sg; }).concat([{ g: sg, i: Ls.i, wk: iso(nx.dt) }]) }, "Done. " + sg + " does this lesson next time.");
      return;
    }
    if (b.dataset.v) { view = b.dataset.v; save(VIEW, view); if (view === "today") { pick = null; wk = 0; } msel = null; draw(); return; }
    if (b.dataset.nav) {
      var n = +b.dataset.nav;
      if (view === "month") { mon += n; msel = null; }
      else if (view === "today") { var cur = shownDay().date; pick = iso(new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7 * n)); }
      else wk += n;
      draw(); return;
    }
    if (b.dataset.day) { pick = b.dataset.day; var pd = fromIso(pick), w0 = weekDate(0, 0); wk = Math.round((monday(pd) - monday(w0)) / 6048e5); draw(); return; }
    if (b.dataset.open) { pick = b.dataset.open; view = "today"; draw(); return; }
    if (b.dataset.md) {
      var day = b.dataset.md;
      if (msel && msel.from === msel.to && day > msel.from) msel.to = day; else msel = { from: day, to: day };
      draw(); return;
    }
    if (b.dataset.mk) { mk = b.dataset.mk; root.querySelectorAll("[data-mk]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); return; }
    if (b.dataset.act === "openday") {
      var od = fromIso(msel.from);
      if (!school((od.getDay() + 6) % 7)) return;
      pick = msel.from; view = "today"; msel = null;
      var t0 = new Date(), w0 = weekDate(0, 0); wk = Math.round((new Date(od.getFullYear(), od.getMonth(), od.getDate() - (od.getDay() + 6) % 7) - w0) / 6048e5);
      draw(); return;
    }
    if (b.dataset.act === "addoff") {
      var tv = (document.getElementById("mf-t") || {}).value || "";
      var keep = (offs || []).filter(function (o) { return o.to < msel.from || o.from > msel.to; });
      saveTT({ days: keep.concat([{ id: Date.now().toString(36), from: msel.from, to: msel.to, k: mk, t: tv.trim() }]) }, "Marked.", function () { msel = null; });
      return;
    }
    if (b.dataset.deloff) {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; return; }
      saveTT({ days: (offs || []).filter(function (o) { return o.id !== b.dataset.deloff; }) }, "Removed.");
      return;
    }
    if (b.dataset.act === "savecov" || b.dataset.act === "delcov") {
      var gv = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
      var rest = (covers || []).filter(function (c) { return !(c.dt === cover.dt && c.p === cover.p); });
      if (b.dataset.act === "savecov") {
        if (!gv("mf-g")) { document.getElementById("md-msg").textContent = "Type the class you are covering."; return; }
        rest.push({ dt: cover.dt, p: cover.p, g: gv("mf-g"), r: gv("mf-r"), n: gv("mf-n") });
      }
      if (document.activeElement) document.activeElement.blur();
      saveTT({ covers: rest.filter(function (c) { return c.dt >= iso(new Date(Date.now() - 60 * 864e5)); }) }, "", function () { cover = null; });
      return;
    }
    var act = b.dataset.act;
    if (ed && edClick(b)) return;
    if ((slot || lessons) && resClick(b)) return;
    if (act === "edit") { edStart(); msg = ""; draw(); return; }
    if (act === "cancel") { pan = null; editing = false; if (!rows || !rows.length) ed = null; meeting = false; cover = null; lessons = false; slot = null; pickW = null; sowPick = -1; sowEd = -1; if (document.activeElement) document.activeElement.blur(); draw(); return; }
    if (act === "meet") { meeting = true; cover = null; pan = null; msg = ""; draw(); return; }
    if (act === "lessons") { lessons = true; slot = null; pickW = null; msg = ""; draw(); return; }
    if (b.dataset.les) {
      var g = b.dataset.les, list = sowFor(g), ns = nextSlot(g), m = ns ? ns.dt : new Date();
      var L = ns ? lessonFor(g, ns.dt, ns.p) : null, i = L && !L.unset ? L.i + +b.dataset.step : 0;
      i = Math.max(0, Math.min(list.length - 1, i));
      saveTT({ plan: (plan || []).filter(function (x) { return x.g !== g; }).concat([{ g: g, i: i, wk: iso(m) }]) });
      return;
    }
    if (b.dataset.once) { mf.once = b.dataset.once === "1"; keepForm(function () { draw(); }); return; }
    if (b.dataset.w) { mf.w = +b.dataset.w; root.querySelectorAll("[data-w]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); return; }
    if (b.dataset.del) {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; return; }
      saveMeets((meets || []).filter(function (m) { return m.id !== b.dataset.del; }), "Removed.");
      return;
    }
    if (act === "addm") {
      var v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }, mm = document.getElementById("md-msg");
      var nm = { id: Date.now().toString(36), t: v("mf-t"), s: v("mf-s"), e: v("mf-e"), r: v("mf-r") };
      if (!nm.t) { mm.textContent = "Give the meeting a name."; return; }
      if (!/^\d\d:\d\d$/.test(nm.s) || !/^\d\d:\d\d$/.test(nm.e) || mins(nm.e) <= mins(nm.s)) { mm.textContent = "Check the start and end times."; return; }
      if (mf.once) { nm.dt = v("mf-dt"); if (!/^\d{4}-\d\d-\d\d$/.test(nm.dt)) { mm.textContent = "Pick a date."; return; } } else nm.w = mf.w;
      saveMeets((meets || []).concat([nm]), "Added " + nm.t + ".");
      return;
    }
    if (act === "save") {
      var got = parse(document.getElementById("md-paste").value || ""), m = document.getElementById("md-msg");
      if (!got.length) { m.textContent = "I couldn't find any lessons in that. Copy from the Day column to the Room column and try again."; return; }
      m.textContent = "Saving " + got.length + " rows...";
      window.MBZA.call("POST", "/timetable", { rows: got }).then(function (j) {
        if (j && j.saved) { rows = j.timetable.rows; meets = j.timetable.meetings || []; save(KEY, j.timetable); editing = false; msg = ""; draw(); }
        else m.textContent = "That didn't save. Check you're signed in as a teacher, then try again.";
      }, function () { m.textContent = "That didn't save. Check you're signed in, then try again."; });
    }
  });

  // One-time link from Claude: /my-day/#tt=<rows> (the timetable rides in the # part, which never reaches any server
  // and is not in the site files). It is kept on this device until Zack is signed in as owner, then saved to his account.
  var s0 = /[#&]sow=([\w-]+)/.exec(location.hash);
  if (s0) {
    try {
      var sw = JSON.parse(decodeURIComponent(escape(atob(s0[1].replace(/-/g, "+").replace(/_/g, "/")))));
      if (Array.isArray(sw)) save("mbz-sow-pending", sw.map(function (r) { return { y: r[0], u: r[1], un: r[2], l: r[3], n: r[4] }; }));
    } catch (e) {}
    if (!/#tt=/.test(location.hash)) history.replaceState(null, "", location.pathname);
  }
  var m0 = /#tt=([\w-]+)/.exec(location.hash);
  if (m0) {
    try {
      var got0 = JSON.parse(decodeURIComponent(escape(atob(m0[1].replace(/-/g, "+").replace(/_/g, "/")))));
      if (Array.isArray(got0)) save("mbz-tt-pending", got0.map(function (r) { return { d: r[0], p: r[1], s: r[2], e: r[3], g: r[4], r: r[5] }; }));
    } catch (e) {}
    history.replaceState(null, "", location.pathname);
  }
  function pending() {
    var p = load("mbz-tt-pending"), sp = load("mbz-sow-pending");
    if ((!p && !sp) || !realOwner() || !window.MBZA) return false;
    var body = {};
    if (p) body.rows = p;
    if (sp) body.sow = sp;
    window.MBZA.call("POST", "/timetable", body).then(function (j) {
      if (j && j.saved) { save("mbz-tt-pending", null); save("mbz-sow-pending", null); take(j.timetable); rows = j.timetable.rows; meets = j.timetable.meetings || []; save(KEY, j.timetable); editing = false; draw(); }
    });
    return true;
  }
  view = load(VIEW) === "week" ? "week" : "today";
  var cached = load(KEY);
  if (!realOwner() && window.mbzPreview) {   // preview: a made-up week, kept on the page only
    var demo = [];
    [["1", "08:50", "09:50"], ["2", "09:50", "10:50"], ["Break", "10:50", "11:10"], ["3", "11:10", "12:10"], ["Lunch", "12:10", "12:50"], ["4", "12:50", "13:50"], ["5", "13:50", "14:50"]].forEach(function (p, i) {
      for (var d = 0; d < 5; d++) {
        if (/Break|Lunch/.test(p[0])) { demo.push({ d: d, p: p[0], s: p[1], e: p[2], g: "", r: "" }); continue; }
        if ((i + d) % 3 === 2) continue;   // some free periods
        demo.push({ d: d, p: p[0], s: p[1], e: p[2], g: ["10/Cs1", "11/Cs2", "9/Cp3", "8/Cp1"][(i + d) % 4], r: "IT" + (1 + (d % 2)) });
      }
    });
    cached = { rows: demo };
  }
  if (cached && Array.isArray(cached.rows)) take(cached);
  if (/^#sow\b/.test(location.hash) && document.getElementById("md")) lessons = true;   // /my-day/#sow opens the scheme of work
  draw();
  window.addEventListener("resize", fit);
  setInterval(function () { if (!CLS && !editing && !ed && !meeting && !cover && !lessons && !slot && view !== "month") draw(); }, 30000);   // keep "now" and minutes left up to date
  function sync() {
    if (!realOwner() || !window.MBZA) { if (rows === null) { rows = []; draw(); } return; }
    window.MBZA.call("GET", "/timetable").then(function (j) {
      if (j && j._status === 200) { var t = j.timetable; take(t); save(KEY, t); draw(); }
      else { if (rows === null) rows = []; draw(); }
    }, function () { if (rows === null) rows = []; draw(); });
  }
  function start() { if (!pending()) sync(); loadBank(); if (CLS && window.MBZCL && realOwner()) {
      var add = /[?&]add=([A-Za-z0-9]{6})\.([\w-]+)/.exec(location.search);
      if (add) { history.replaceState(null, "", "/classes/"); window.MBZCL.post("/classes/cojoin", { code: add[1], key: add[2] }, function (r) { if (r.joined) hub.g = r.joined.name; msg = r.joined ? "You now share " + r.joined.name + "." : "That invite link didn't work. Ask for a new one."; draw(); msg = ""; }); }
      else window.MBZCL.list(function () { if (!slot && !lessons) draw(); });
    } }
  if (window.MBZA) start(); else window.addEventListener("load", start);
})();
