/* Teach (/teach/ and /teach/build/), teachers only (html.is-teacher). See build_teach() in build.py.
   A lesson: {id, t: name, top: OCR topic ("1.1"), s: [slides], at}. Slides: "a:<lesson>:<n>" animated question,
   "q:<sub topic>:<n>" exam bank question, {h, p} the teacher's own slide.
   Kept in localStorage mbz-teach-lessons {at, list}; signed in, also on the account (GET/POST /lessons), newest wins. */
(function () {
  var C = window.MBZ_TEACH || {}, I = C.ico || {}, TOP = {};
  (C.topics || []).forEach(function (t) { TOP[t.code] = t; });
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function strip(h) { var d = document.createElement("div"); d.innerHTML = h; return (d.textContent || "").replace(/\s+/g, " ").trim(); }
  function topOf(sub) { return String(sub || "").split(".").slice(0, 2).join("."); }
  function col(top) { return (TOP[top] || {}).col || "c1"; }
  function ico(top) { return (TOP[top] || {}).ico || I.book; }
  function now() { return Math.floor(Date.now() / 1000); }
  function encode(l) { return btoa(unescape(encodeURIComponent(JSON.stringify({ t: l.t, top: l.top, s: l.s })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function decode(h) { try { return JSON.parse(decodeURIComponent(escape(atob(h.replace(/-/g, "+").replace(/_/g, "/"))))); } catch (e) { return null; } }
  function link(l, q) { return "/teach/lesson/" + (q || "") + "#d=" + encode(l); }

  // ---- saving: this browser, plus the account when signed in ----
  var store = {
    get: function () { try { var v = JSON.parse(localStorage.getItem("mbz-teach-lessons") || "null"); return v && Array.isArray(v.list) ? v : { at: 0, list: [] }; } catch (e) { return { at: 0, list: [] }; } },
    put: function (v) { try { localStorage.setItem("mbz-teach-lessons", JSON.stringify(v)); } catch (e) {} },
    on: function () { return !!(window.MBZA && MBZA.load && MBZA.load("mbz-session")); },
    save: function (list) {
      var v = { at: now(), list: list };
      store.put(v);
      if (!store.on()) return Promise.resolve(false);
      return MBZA.call("POST", "/lessons", { list: list }).then(function (j) { if (j && j.at) { v.at = j.at; store.put(v); } return !!(j && j.saved); }, function () { return false; });
    },
    sync: function () {
      if (!store.on()) return Promise.resolve(store.get());
      return MBZA.call("GET", "/lessons").then(function (j) {
        var mine = store.get(), there = j && j.lessons;
        if (there && there.at > mine.at) { store.put(there); return there; }
        if (mine.list.length && (!there || mine.at > there.at)) store.save(mine.list);
        return mine;
      }, function () { return store.get(); });
    }
  };

  function topicRow(on, all, onlyThese) {
    var h = all ? '<button type="button" class="tc-t' + (on === "" ? " on" : "") + '" data-top=""><i class="c1">' + I.book + "</i>All</button>" : "";
    (C.topics || []).forEach(function (t) {
      if (onlyThese && onlyThese.indexOf(t.code) < 0) return;
      h += '<button type="button" class="tc-t' + (on === t.code ? " on" : "") + '" data-top="' + t.code + '" aria-pressed="' + (on === t.code) + '"><i class="' + t.col + '">' + t.ico + "</i>" + esc(t.name) + "</button>";
    });
    return '<div class="tc-topics" role="group" aria-label="Topic">' + h + "</div>";
  }
  var KIND = { a: ["play", "Animation"], e: ["bulb", "Explanation"], t: ["eye", "Try it"], k: ["list", "Key points"], w: ["stairs", "Worked example"] };
  function thumb(top, n, anim) {
    return '<div class="tc-thumb ' + col(top) + '"><div class="tc-sl"><span class="h"></span><span class="r"><span class="tc-mi ' + col(top) + '">' + ico(top) + '</span><span class="ls"><span></span><span></span><span></span></span></span></div>' +
      (anim && KIND[anim === true ? "a" : anim] ? '<span class="tc-anim">' + I[KIND[anim === true ? "a" : anim][0]] + KIND[anim === true ? "a" : anim][1] + "</span>" : "") + (n ? '<span class="tc-count">' + n + "</span>" : "") + "</div>";
  }

  // ================= /teach/: the Lessons page (Zack picked A + C, 2026-12-11) =================
  // Tabs: My lessons (Build a lesson box + your lessons) and Ready-made (pick a topic, see everything for it).
  var list = document.getElementById("tc-list");
  if (list) {
    var tab = "ready", ftop = "1.1", del = "", BUILT = [], added = {}, pickTopic = false;
    var ptop = "";   // Papers and tests tab: "" = full papers, else a topic code
    var hm = /^#(ready|papers)(?:=([\d.]+))?/.exec(location.hash);
    if (hm) { tab = hm[1]; if (hm[2] && TOP[hm[2]]) { if (tab === "ready") ftop = hm[2]; else ptop = hm[2]; } }
    fetch(C.anim).then(function (r) { return r.json(); }).then(function (j) { BUILT = j.built || []; draw(); }).catch(function () {});
    var subName = function (sub) { var t = TOP[topOf(sub)], n = ""; (t && t.subs || []).forEach(function (p) { if (p[0] === sub) n = p[1]; }); return n; };
    var count = function (code) {
      return (C.full || []).filter(function (x) { return topOf(x.sub) === code; }).length + (C.ready || []).filter(function (r) { return r.top === code; }).length +
        BUILT.filter(function (l) { return l.top === code; }).length;
    };
    var mini = function (href, icon, cls, t, sub, extra) {
      return '<div class="tl-sm"><a href="' + href + '"><span class="tl-si ' + cls + '">' + icon + '</span><span class="tl-st"><b>' + esc(t) + "</b><span>" + esc(sub) + "</span></span></a>" + (extra || "") + "</div>";
    };
    // Both tabs share one layout (Zack's report, 2026-12-11): topic list on the left, a header, then the same lesson cards.
    var mtop = "";   // My lessons topic filter: "" = all, "-" = no topic
    var mineList = function () { return store.get().list.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }); };
    var side = function (cur, n, allLabel, allIcon) {
      var h = '<div class="tl-topics" role="group" aria-label="Topic">';
      if (allLabel) h += '<button type="button" class="tl-top' + (cur === "" ? " on" : "") + '" data-top="" aria-pressed="' + (cur === "") + '"><i class="c1">' + (allIcon || I.book) + "</i><span>" + allLabel + "</span><em>" + n("") + "</em></button>";
      (C.topics || []).forEach(function (x) {
        var k = n(x.code);
        h += '<button type="button" class="tl-top' + (x.code === cur ? " on" : "") + (k ? "" : " none") + '" data-top="' + x.code + '" aria-pressed="' + (x.code === cur) + '"><i class="' + x.col + '">' + x.ico + "</i><span>" + esc(x.name) + "</span><em>" + k + "</em></button>";
      });
      if (allLabel && n("-")) h += '<button type="button" class="tl-top' + (cur === "-" ? " on" : "") + '" data-top="-"><i class="c6">' + I.text + "</i><span>No topic</span><em>" + n("-") + "</em></button>";
      return h + "</div>";
    };
    var head = function (icon, col, title, sub, btn) {
      return '<div class="tl-head"><span class="tl-hi ' + col + '">' + icon + "</span><div><h2>" + esc(title) + "</h2><p>" + esc(sub) + "</p></div>" + btn + "</div>";
    };
    var gold = function (top) { var t = TOP[top]; return '<a class="tl-gold" href="/teach/build/#new' + (t ? "&top=" + top : "") + '">' + I.plus + "<span>Build a " + (t ? esc(t.name) + " " : "") + "lesson</span></a>"; };
    var acts = function (present, rest) { return '<div class="tc-lacts"><a class="go" href="' + present + '">' + I.monitor + "<span>Present</span></a>" + rest + "</div>"; };
    var assignBtn = function (key, title) { return '<button type="button" data-assign="' + esc(key) + '" data-at="' + esc(title) + '">' + I.users + "<span>Set for a class</span></button>"; };
    var card = function (href, top, n, title, tag, tagCls, meta, more) {
      return '<div class="tc-lc"><a href="' + href + '">' + thumb(top, n) + '<div class="tc-body"><b>' + esc(title) + '</b><div class="tc-meta"><span class="tc-tag ' + tagCls + '">' + tag + "</span>" + meta + "</div></div></a>" + more + "</div>";
    };
    // ONE library (Zack 2026-12-12): everything for a topic in one list, ours and the teacher's own, each card with a
    // type tag; a filter row; topics come from the fixed list, never typed. "Other" holds own lessons with no topic.
    var filt = "all";
    var mineIn = function (c) { return mineList().filter(function (l) { return c === "-" ? !TOP[l.top] : l.top === c; }); };
    var countAll = function (c) { return (c === "-" ? 0 : count(c)) + mineIn(c).length; };
    var drawReady = function () {
      if (ftop === "-" && !mineIn("-").length) ftop = "1.1";
      var t = TOP[ftop] || {}, other = ftop === "-", cs = [];
      var sideH = side(ftop, countAll, "").replace(/<\/div>$/, "") +
        (mineIn("-").length ? '<button type="button" class="tl-top' + (other ? " on" : "") + '" data-top="-" aria-pressed="' + other + '"><i class="c6">' + I.text + "</i><span>Other</span><em>" + mineIn("-").length + "</em></button>" : "") + "</div>";
      if (!other) {
        (C.full || []).forEach(function (x) {
          if (topOf(x.sub) !== ftop) return;
          var title = x.sub + " Lesson " + x.n + ": " + x.t;
          cs.push(["f", card(x.url, ftop, 0, title, "Full lesson", "f", "Slides, worksheet and answers", acts(x.url, assignBtn(x.url, title)))]);
        });
        BUILT.forEach(function (l, i) {
          if (l.top !== ftop) return;
          var title = l.sub + " " + subName(l.sub);
          cs.push(["s", card(link(l), ftop, l.s.length, title, "Slides", "r", l.s.length + " slides",
            acts(link(l), assignBtn("built:" + l.sub, title)) + '<div class="tc-lx"><button type="button" data-copy="' + i + '"' + (added[i] ? " disabled" : "") + ' title="' + (added[i] ? "Copied: it is in this list, tagged Mine" : "Make a copy you can change") + '" aria-label="Make a copy">' + (added[i] ? I.checkcircle : I.copy) + "</button></div>")]);
        });
        (C.ready || []).forEach(function (r) {
          if (r.top !== ftop) return;
          cs.push(["e", card("/lessons/" + r.slug + "/", ftop, r.n, r.t, "Exam practice", "e", r.n + " questions · " + r.m + " marks", acts("/lessons/" + r.slug + "/", ""))]);
        });
      }
      mineIn(ftop).forEach(function (l) {
        cs.push(["m", card(link(l), l.top, l.s.length, l.t, "Mine", "m", l.s.length + (l.s.length === 1 ? " slide" : " slides"),
          acts(link(l), assignBtn("mine:" + l.id, l.t)) + '<div class="tc-lx"><a href="/teach/build/#edit=' + encodeURIComponent(l.id) + '" title="Edit" aria-label="Edit">' + I.pen + "</a>" +
            '<button type="button" data-del="' + esc(l.id) + '" class="' + (del === l.id ? "sure" : "") + '" title="' + (del === l.id ? "Tap again to delete" : "Delete") + '" aria-label="Delete">' + I.xcircle + "</button></div>")]);
      });
      var nOf = function (k) { return cs.filter(function (c) { return k === "all" || c[0] === k; }).length; };
      if (filt !== "all" && !nOf(filt)) filt = "all";
      var h = '<div class="tl-c">' + sideH + '<div class="tl-shelf">' +
        head(other ? I.text : t.ico, other ? "c6" : t.col, other ? "Other lessons" : t.full || t.name,
          (other ? "Your lessons that are not on the course list" : (t.subs || []).map(function (p) { return p[0]; }).join(", ")) + " · " + cs.length + (cs.length === 1 ? " lesson" : " lessons"), "");
      h += '<div class="tl-filt" role="group" aria-label="Show">' + [["all", "All"], ["f", "Full lessons", "Full"], ["s", "Slides"], ["e", "Exam practice", "Exam"], ["m", "Mine"]].map(function (f) {
        var k = nOf(f[0]);
        return '<button type="button" data-filt="' + f[0] + '" aria-pressed="' + (filt === f[0]) + '"' + (k ? "" : " disabled") + '><span class="lg">' + f[1] + '</span><span class="sh">' + (f[2] || f[1]) + "</span><em>" + k + "</em></button>";
      }).join("") + "</div>";
      h += '<div class="tc-cards">' + cs.filter(function (c) { return filt === "all" || c[0] === filt; }).map(function (c) { return c[1]; }).join("") +
        '<a class="tc-new" href="/teach/build/#new' + (other ? "" : "&top=" + ftop) + '">' + I.plus + "<b>Make a lesson</b><span>" + (other ? "Start blank, or pick a topic first." : "Start blank, or pick from the " + esc(t.name) + " slides.") + "</span></a></div>";
      if (!other) h += "<h3>" + I.file + 'Tests and games</h3><div class="tl-row">' +
        mini("/revise/#topic=" + ftop, I.file, "b", "20 mark " + t.name + " test", "Fresh questions each time. Print or present.") +
        mini("/play/host/", I.play, "o", "Host a game", "Bug Hunt, Pixel Pictures and more. Pick " + t.name + " questions.") + "</div>";
      if (!store.on() && mineList().length) h += '<p class="muted small">Your own lessons are saved in this browser. <a href="/account/?teacher">Sign in as a teacher</a> to have them on any computer.</p>';
      return h + "</div></div>";
    };
    // Papers and tests (Zack 2026-12-12: "standardise the papers and tests view with the lessons view"): the same layout,
    // topic list on the left (Full papers first), a header, then cards in the same style. Each paper is made fresh by
    // /revise/ (#paper=1|2, #topic=code, #own); papers the teacher made before (My papers, this browser) show as Mine.
    var myPapers = function () { try { return JSON.parse(localStorage.getItem("mbz-revise-papers") || "[]"); } catch (e) { return []; } };
    var paperTop = function (p) {
      var tops = {}; String(p.k || "").split(",").forEach(function (id) { var c = topOf(id.split("-")[0]); if (c) tops[c] = 1; });
      var l = Object.keys(tops); return l.length === 1 ? l[0] : "";
    };
    var papersIn = function (c) { return myPapers().filter(function (p) { return paperTop(p) === c; }); };
    var pCount = function (c) { return (c === "" ? 2 : 1) + papersIn(c).length; };
    var pacts = function (href) { return '<div class="tc-lacts"><a class="go" href="' + href + '&v=p">' + I.monitor + "<span>Present</span></a>" +
      '<a href="' + href + '">' + I.printer + "<span>Print or on screen</span></a></div>"; };
    var drawPapers = function () {
      var t = TOP[ptop] || {}, full = ptop === "", cs = [];
      var sideH = side(ptop, pCount, "Full papers", I.file);
      if (full) {
        [[1, "1.1", "Computer systems"], [2, "2.1", "Computational thinking, algorithms and programming"]].forEach(function (p) {
          cs.push(["p", card("/revise/#paper=" + p[0], p[1], 0, "Paper " + p[0] + ": " + p[2], "Full paper", "e", "80 marks · fresh questions", pacts("/revise/#paper=" + p[0]))]);
        });
      } else {
        cs.push(["t", card("/revise/#topic=" + ptop, ptop, 0, "20 mark " + t.name + " test", "Topic test", "f", "20 marks · fresh questions", pacts("/revise/#topic=" + ptop))]);
      }
      papersIn(ptop).forEach(function (p) {
        cs.push(["m", card("/revise/#" + p.h, paperTop(p) || "1.1", 0, p.t || "My paper", "Mine", "m", (p.m || 0) + " marks · " + (p.n || 0) + " questions", pacts("/revise/#" + p.h))]);
      });
      var h = '<div class="tl-c">' + sideH + '<div class="tl-shelf">' +
        head(full ? I.file : t.ico, full ? "c1" : t.col, full ? "Full papers" : t.full || t.name,
          (full ? "Paper 1 and Paper 2, 80 marks each, like the real exam" : "A 20 mark test on " + (t.subs || []).map(function (p) { return p[0]; }).join(", ")) + " · " + cs.length + (cs.length === 1 ? " paper" : " papers"), "");
      h += '<div class="tc-cards">' + cs.map(function (c) { return c[1]; }).join("") +
        '<a class="tc-new" href="/revise/#own">' + I.plus + "<b>Make your own paper</b><span>Pick the topics, the length, or every question.</span></a></div>";
      h += '<p class="muted small">Every paper is picked fresh from the question bank, so no two are the same. Papers you print, present or share are kept here as Mine (on this computer). OCR\'s own past papers are on the <a href="https://www.ocr.org.uk/qualifications/gcse/computer-science-j277-from-2020/assessment/" rel="noopener">OCR J277 website</a>.</p>';
      return h + "</div></div>";
    };
    var draw = function () {
      document.querySelectorAll(".tl-tab[data-tab]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === tab); b.setAttribute("aria-pressed", b.getAttribute("data-tab") === tab); });
      list.innerHTML = tab === "papers" ? drawPapers() : drawReady();
    };
    document.addEventListener("click", function (ev) {
      var tb = ev.target.closest && ev.target.closest("[data-tab]");
      if (tb) { tab = tb.getAttribute("data-tab"); del = ""; pickTopic = false; history.replaceState(null, "", tab === "ready" ? "#ready=" + ftop : "#papers" + (ptop ? "=" + ptop : "")); draw(); window.scrollTo(0, 0); return; }
      if (!list.contains(ev.target)) return;
      var fb = ev.target.closest("[data-filt]");
      if (fb) { filt = fb.getAttribute("data-filt"); del = ""; draw(); return; }
      if (ev.target.closest("[data-pick]")) { pickTopic = !pickTopic; draw(); return; }
      var t = ev.target.closest(".tc-t");   // From a topic: open the builder on that topic
      if (t) { location.href = "/teach/build/#new&top=" + t.getAttribute("data-top"); return; }
      var tp = ev.target.closest(".tl-top");
      if (tp) {
        if (tab === "ready") { ftop = tp.getAttribute("data-top"); history.replaceState(null, "", "#ready=" + ftop); }
        else if (tab === "papers") { ptop = tp.getAttribute("data-top"); history.replaceState(null, "", "#papers" + (ptop ? "=" + ptop : "")); }
        else mtop = tp.getAttribute("data-top");
        del = ""; draw(); return;
      }
      var cp = ev.target.closest("[data-copy]");
      if (cp) {
        var b0 = BUILT[+cp.getAttribute("data-copy")];
        var all = store.get().list;
        all.unshift({ id: "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: b0.t, top: b0.top, s: b0.s.slice(), at: now() });
        added[+cp.getAttribute("data-copy")] = 1;
        store.save(all.slice(0, 100)); draw(); return;
      }
      var d = ev.target.closest("[data-del]");
      if (d) {
        var id = d.getAttribute("data-del");
        if (del !== id) { del = id; draw(); return; }
        del = "";
        store.save(store.get().list.filter(function (l) { return l.id !== id; }));
        draw();
      }
    });
    draw();
    store.sync().then(draw);
  }

  // ================= /teach/build/: Build a lesson =================
  var box = document.getElementById("tc-build");
  if (!box) return;
  var ITEMS = {}, ANIM = [], BANK = {}, S = { id: "", t: "", top: "", s: [], step: 1, topic: "1.1", sub: "", kind: "", saved: false, own: false, copied: false };
  function slideInfo(x) {
    if (x && typeof x === "object") return { t: x.h || "Your own slide", top: S.top || S.topic, own: true, m: 0 };
    return ITEMS[x] || { t: "Slide", top: "", m: 0 };
  }
  function kindText(x) {
    var mk = " · " + x.m + (x.m === 1 ? " mark" : " marks");
    return x.k === "e" ? "Explanation from " + x.sub : x.k === "t" ? "Activity to do together, from " + x.sub : x.k === "k" ? "Key points to remember, from " + x.sub : x.k === "w" ? "Worked example, step by step" + mk : x.k === "a" ? "Exam question with animation" + mk : "Exam question" + mk;
  }
  function marks() { return S.s.reduce(function (n, x) { return n + (slideInfo(x).m || 0); }, 0); }
  function keepDraft() { try { localStorage.setItem("mbz-teach-draft", JSON.stringify({ id: S.id, t: S.t, top: S.top, s: S.s })); } catch (e) {} }
  function has(id) { return S.s.indexOf(id) >= 0; }

  Promise.all([
    fetch(C.anim).then(function (r) { return r.json(); }).catch(function () { return { anim: [] }; }),
    fetch(C.bank).then(function (r) { return r.json(); }).catch(function () { return {}; })
  ]).then(function (res) {
    ANIM = (res[0].anim || []).concat(res[0].expl || []); BANK = res[1] || {};
    (res[0].anim || []).forEach(function (a) { ITEMS[a.id] = { id: a.id, t: a.t, sub: a.sub, top: topOf(a.sub), m: a.m, k: "a", n: 0 }; });
    (res[0].expl || []).forEach(function (a, n) { ITEMS[a.id] = { id: a.id, t: a.t, sub: a.sub, top: topOf(a.sub), m: 0, k: a.k, n: n }; });
    Object.keys(BANK).forEach(function (sub) {
      BANK[sub].forEach(function (q, i) {
        var t = strip(q.q); if (t.length > 120) t = t.slice(0, 117).replace(/\s+\S*$/, "") + "...";
        ITEMS["q:" + sub + ":" + i] = { id: "q:" + sub + ":" + i, t: t, sub: sub, top: topOf(sub), m: q.m, k: "q", n: i };
        if (q.bd) ITEMS["w:" + sub + ":" + i] = { id: "w:" + sub + ":" + i, t: t, sub: sub, top: topOf(sub), m: q.m, k: "w", n: i };
      });
    });
    var h = location.hash, m;
    if (/^#new/.test(h)) {
      try { localStorage.removeItem("mbz-teach-draft"); } catch (e) {}
      if ((m = /top=([\d.]+)/.exec(h)) && TOP[m[1]]) S.topic = m[1];
      history.replaceState(null, "", "/teach/build/");
    } else if ((m = /edit=([^&]+)/.exec(h))) {
      var id = decodeURIComponent(m[1]), l = store.get().list.filter(function (x) { return x.id === id; })[0];
      if (l) { S.id = l.id; S.t = l.t; S.top = l.top; S.s = l.s.slice(); }
    } else if ((m = /d=([^&]+)/.exec(h))) {
      var d = decode(m[1]); if (d && Array.isArray(d.s)) { S.t = (d.t || "Lesson") + " (copy)"; S.top = d.top || ""; S.s = d.s.slice(); }
    } else {
      try { var dr = JSON.parse(localStorage.getItem("mbz-teach-draft") || "null"); if (dr && dr.s && dr.s.length) { S.id = dr.id || ""; S.t = dr.t || ""; S.top = dr.top || ""; S.s = dr.s; } } catch (e) {}
    }
    if (S.s.length) { var f0 = slideInfo(S.s[0]); if (f0.top) S.topic = f0.top; S.step = 2; }
    render();
  });

  function steps() {
    return '<ol class="tc-steps">' + [["Topic", 1], ["Pick slides", 2], ["Put in order", 3], ["Save and use", 4]].map(function (p) {
      var c = p[1] === S.step ? " on" : p[1] < S.step ? " done" : "";
      return '<li class="tc-step' + c + '"><button type="button" data-step="' + p[1] + '"' + (p[1] > 2 && !S.s.length ? " disabled" : "") + '><span class="d">' + (p[1] < S.step ? "&#10003;" : p[1]) + "</span>" + p[0] + "</button></li>";
    }).join('<li class="tc-line" aria-hidden="true"></li>') + "</ol>";
  }
  function strip_() {
    var films = S.s.map(function (x, i) { var f = slideInfo(x); return '<div class="tc-fs"><span class="n">' + (i + 1) + '</span><span class="mini ' + col(f.top) + '">' + (f.own ? I.text : f.k && KIND[f.k] ? I[KIND[f.k][0]] : ico(f.top)) + "</span><span class='ft'>" + esc(f.t) + "</span></div>"; }).join("");
    return '<div class="tc-strip"><div class="lbl">Your lesson<span>' + S.s.length + (S.s.length === 1 ? " slide" : " slides") + " · " + marks() + ' marks</span></div><div class="tc-film">' + films +
      '<div class="tc-fs empty">' + (S.s.length ? "tap + to add more" : "tap + on a slide to add it") + '</div></div><button type="button" class="tc-next" data-step="3"' + (S.s.length ? "" : " disabled") + ">Next: put in order</button></div>";
  }
  function render() {
    var h = steps();
    if (S.step === 1) {   // one step per screen (Zack 2026-12-12, site check 11 + T7): first the topic, then the slides
      var t1 = TOP[S.topic] || {};
      var subs1 = (t1.subs || []).filter(function (p) { return (BANK[p[0]] || []).length || ANIM.some(function (a) { return a.sub === p[0]; }); });
      h += '<p class="tc-lab">Which topic is the lesson on?</p>' + topicRow(S.topic) +
        '<p class="tc-lab">Which part?</p><div class="tc-chips" role="group" aria-label="Sub topic"><button type="button" data-sub="" class="' + (S.sub ? "" : "on") + '">All of ' + esc(t1.name || "") + "</button>" +
        subs1.map(function (p) { return '<button type="button" data-sub="' + p[0] + '" class="' + (S.sub === p[0] ? "on" : "") + '" title="' + p[0] + " " + esc(p[1]) + '"><span>' + p[0] + " " + esc(p[1]) + "</span></button>"; }).join("") + "</div>" +
        '<div class="tc-row tc-wnav"><span></span><button type="button" class="stepbtn main" data-step="2"><span>Next: pick slides</span></button></div>';
    } else if (S.step === 2) {
      var t = TOP[S.topic] || {};
      var subName = S.sub ? S.sub + " " + (((t.subs || []).filter(function (p) { return p[0] === S.sub; })[0] || [])[1] || "") : "All of " + (t.name || "");
      h += '<div class="tc-wtop"><span class="mini ' + col(S.topic) + '">' + ico(S.topic) + "</span><b>" + esc(subName) + '</b><button type="button" class="stepbtn" data-step="1">' + I.arrowleft + "<span>Change topic</span></button></div>";
      h += '<div class="tc-chips tc-kinds" role="group" aria-label="Kind"><button type="button" data-kind="" class="' + (S.kind ? "" : "on") + '"><span>Everything</span><span class="tc-allw" aria-hidden="true">All</span></button>' +
        [["e", "bulb", "Explain"], ["t", "eye", "Try it"], ["k", "list", "Key points"], ["w", "stairs", "Examples"], ["q", "file", "Questions"], ["a", "play", "Animated"]].map(function (k) {
          return '<button type="button" data-kind="' + k[0] + '" class="has-tip tip-up' + (S.kind === k[0] ? " on" : "") + '" data-tip="' + k[2] + '" aria-label="' + k[2] + '">' + I[k[1]] + "<span>" + k[2] + "</span></button>";
        }).join("") + "</div>";
      var cards = '<div class="tc-pc tc-ownc">' + (S.own ?
        '<form class="tc-ownf"><label>Heading<input name="h" maxlength="120" required placeholder="e.g. Starter: talk to a partner"></label><label>Text (optional)<textarea name="p" maxlength="1500" rows="3"></textarea></label><div class="tc-row"><button class="stepbtn main" type="submit">' + I.plus + '<span>Add slide</span></button><button type="button" class="stepbtn" data-own="0">Cancel</button></div></form>' :
        '<button type="button" class="tc-ownb" data-own="1"><span class="tc-ic">' + I.text + "</span><b>Your own slide</b><span>A heading and some text: a starter, a task, a plenary</span></button>") + "</div>";
      var shown = Object.keys(ITEMS).map(function (k) { return ITEMS[k]; }).filter(function (x) {
        return x.top === S.topic && (!S.sub || x.sub === S.sub) && (!S.kind || S.kind === x.k);
      }).sort(function (a, b) { var o = { e: 0, t: 0, k: 0, w: 1, a: 2, q: 3 }; return (a.sub < b.sub ? -1 : a.sub > b.sub ? 1 : 0) || o[a.k] - o[b.k] || a.n - b.n; });
      shown.forEach(function (x) {
        var on = has(x.id);
        cards += '<button type="button" class="tc-pc' + (on ? " in" : "") + '" data-add="' + x.id + '" aria-pressed="' + on + '">' + thumb(x.top, 0, x.k) +
          '<span class="tc-add" aria-hidden="true">' + (on ? I.checkcircle : I.plus) + '</span><span class="tc-body"><b>' + esc(x.t) + '</b><span class="tc-meta">' + kindText(x) + (on ? " · <b>Added</b>" : "") + "</span></span></button>";
      });
      if (!shown.length) cards += '<p class="muted">Nothing here yet. Try another topic.</p>';
      h += '<div class="tc-pick">' + cards + "</div>" + strip_();
    } else if (S.step === 3) {
      h += '<p class="lede">Move slides with the up and down buttons. A title slide is added at the start for you.</p><ol class="tc-order">' + S.s.map(function (x, i) {
        var f = slideInfo(x);
        return '<li><span class="n">' + (i + 1) + '</span><span class="mini ' + col(f.top) + '">' + (f.own ? I.text : f.k && KIND[f.k] ? I[KIND[f.k][0]] : ico(f.top)) + '</span><span class="tc-ot"><b>' + esc(f.t) + "</b><span>" + (f.own ? "Your own slide" : kindText(f)) + "</span></span>" +
          '<span class="tc-ud"><button type="button" data-up="' + i + '"' + (i ? "" : " disabled") + ' aria-label="Move up">' + I.chevdown + '</button><button type="button" data-down="' + i + '"' + (i < S.s.length - 1 ? "" : " disabled") + ' aria-label="Move down">' + I.chevdown + '</button><button type="button" data-rm="' + i + '" aria-label="Remove">' + I.xcircle + "</button></span></li>";
      }).join("") + "</ol>" +
        '<div class="tc-row"><button type="button" class="stepbtn" data-step="2">' + I.plus + '<span>Add more slides</span></button><button type="button" class="stepbtn main" data-step="4"' + (S.s.length ? "" : " disabled") + "><span>Next: save it</span></button></div>";
    } else {
      if (!S.top) S.top = bestTop();
      var stack = S.s.map(function (x, i) { var f = slideInfo(x); return '<li><span class="n">' + (i + 1) + '</span><span class="mini ' + col(f.top) + '">' + (f.own ? I.text : f.k && KIND[f.k] ? I[KIND[f.k][0]] : ico(f.top)) + "</span><b>" + esc(f.t) + "</b></li>"; }).join("");
      h += '<div class="tc-two"><div><label class="tc-lab" for="tc-name">Lesson name</label><input id="tc-name" class="tc-in-name" maxlength="120" placeholder="e.g. Year 10: Von Neumann recap" value="' + esc(S.t) + '">' +
        '<p class="tc-lab">Topic</p>' + topicRow(S.top) +
        (S.saved ?
          '<p class="tc-lab tc-ok">' + I.checkcircle + "Saved" + (store.on() ? " to your account" : " in this browser") + ". Now:</p>" +
          '<div class="tc-go3"><a class="tc-go" href="' + link(cur(), "?p=1") + '"><span class="tc-ic">' + I.monitor + "</span>Present<span>Full screen on the board</span></a>" +
          '<a class="tc-go" href="' + link(cur(), "?dl=1") + '"><span class="tc-ic">' + I.file + "</span>PowerPoint<span>Download to change it</span></a>" +
          '<button type="button" class="tc-go" data-share="1"><span class="tc-ic">' + I.link + "</span>Share<span>" + (S.copied ? "Link copied" : "Copy a link for another teacher") + "</span></button></div>" +
          (S.copied ? '<input class="tc-in-name tc-link" readonly value="' + esc(location.origin + link(cur())) + '" aria-label="Lesson link">' : "") +
          '<div class="tc-soft"><a href="/teach/">' + I.book + '<span>Back to Teach</span></a><button type="button" data-new="1">' + I.plus + "<span>Build another lesson</span></button></div>"
          : '<button type="button" class="tc-save" data-save="1">' + I.checkcircle + "<span>Save lesson</span></button>" +
          '<button type="button" class="stepbtn" data-step="3">' + I.arrowleft + "<span>Back</span></button>") +
        '</div><div><ol class="tc-stack">' + stack + '</ol><p class="muted small">' + S.s.length + " slides · " + marks() + " marks</p></div></div>";
    }
    box.innerHTML = h;
    var nm = document.getElementById("tc-name");
    if (nm) nm.addEventListener("input", function () { S.t = nm.value; S.saved = false; keepDraft(); });
  }
  function bestTop() {
    var c = {}; S.s.forEach(function (x) { var t = slideInfo(x).top; if (t) c[t] = (c[t] || 0) + 1; });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0] || S.topic;
  }
  function cur() { return { id: S.id, t: (S.t || "").trim() || "My lesson", top: S.top, s: S.s, at: now() }; }
  function save() {
    if (!S.id) S.id = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var l = cur(), all = store.get().list.filter(function (x) { return x.id !== l.id; });
    all.unshift(l);
    store.save(all.slice(0, 100));
    S.saved = true; S.copied = false;
    try { localStorage.removeItem("mbz-teach-draft"); } catch (e) {}
    render();
  }

  box.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = ev.target, hd = f.h.value.trim();
    if (!hd) return;
    S.s.push({ h: hd.slice(0, 120), p: f.p.value.trim().slice(0, 1500) });
    S.own = false; S.saved = false; keepDraft(); render();
  });
  box.addEventListener("click", function (ev) {
    var b = ev.target.closest("button,a");
    if (!b || b.disabled) return;
    var a = function (k) { return b.getAttribute(k); };
    if (b.classList.contains("tc-t")) { if (S.step === 4) { S.top = a("data-top"); S.saved = false; } else { S.topic = a("data-top"); S.sub = ""; } render(); return; }
    if (a("data-step")) { S.step = +a("data-step"); S.own = false; render(); window.scrollTo(0, 0); return; }
    if (a("data-sub") !== null) { S.sub = a("data-sub"); render(); return; }
    if (a("data-kind") !== null) { S.kind = a("data-kind"); render(); return; }
    if (a("data-own")) { S.own = a("data-own") === "1"; render(); var i = box.querySelector(".tc-ownf input"); if (i) i.focus(); return; }
    if (a("data-add")) {
      var id = a("data-add"), k = S.s.indexOf(id);
      if (k >= 0) S.s.splice(k, 1); else S.s.push(id);
      S.saved = false; keepDraft();
      var y = b.getBoundingClientRect().top; render();
      var nb = box.querySelector('[data-add="' + id + '"]'); if (nb) { window.scrollBy(0, nb.getBoundingClientRect().top - y); nb.focus(); }
      return;
    }
    var mv = function (i, j) { var t = S.s[i]; S.s[i] = S.s[j]; S.s[j] = t; S.saved = false; keepDraft(); render(); };
    if (a("data-up")) { mv(+a("data-up"), +a("data-up") - 1); var u = box.querySelector('[data-up="' + (+a("data-up") - 1) + '"]'); if (u && !u.disabled) u.focus(); return; }
    if (a("data-down")) { mv(+a("data-down"), +a("data-down") + 1); var dn = box.querySelector('[data-down="' + (+a("data-down") + 1) + '"]'); if (dn && !dn.disabled) dn.focus(); return; }
    if (a("data-rm")) { S.s.splice(+a("data-rm"), 1); S.saved = false; keepDraft(); if (!S.s.length) S.step = 2; render(); return; }
    if (a("data-save")) { save(); return; }
    if (a("data-share")) {
      var url = location.origin + link(cur());
      var done = function () { S.copied = true; render(); var li = box.querySelector(".tc-link"); if (li) li.select(); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, done); else done();
      return;
    }
    if (a("data-new")) { S = { id: "", t: "", top: "", s: [], step: 1, topic: S.topic, sub: "", kind: "", saved: false, own: false, copied: false }; history.replaceState(null, "", "/teach/build/"); render(); }
  });
})();
