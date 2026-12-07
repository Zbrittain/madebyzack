/* Revise: build an exam paper (and a separate mark scheme) from the topic pages' exam questions.
   Tick topics, choose a mark total, and questions are picked at random, spread across the topics.
   The picked paper lives in the address (#...), so a link opens the same paper. Config: window.MBZ_REVISE (build.py build_revise). */
(function () {
  "use strict";
  var CFG = window.MBZ_REVISE || {}, root = document.getElementById("rv");
  if (!root) return;
  var ICO = CFG.ico || {};
  var TICK = '<svg class="rv-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var TOTALS = [10, 20, 40, 60, 80];
  var ORDER = [], SUBNAME = {};
  (CFG.topics || []).forEach(function (t) { t.subs.forEach(function (s) { ORDER.push(s.code); SUBNAME[s.code] = s.name; }); });
  var BANK = null;
  function fresh() { return { mode: "auto", subs: [], total: 40, picked: [], view: "paper", title: "", band: "all", real: 1, lines: "full", qr: true, sit: "", mix: "", vers: null, ver: 0 }; }
  var st = fresh();
  // questions to steer away from: id -> 1 (in a recent paper) or 2 (in the other version). Used only while picking.
  var AVOID = {}, FRESH = true, TOP = false;
  try { FRESH = localStorage.getItem("mbz-revise-fresh") !== "0"; } catch (e) {}
  var MIXES = [["", "Balanced"], ["s", "Mostly short"], ["l", "More long answers"]];
  var GO_RESULT = false, TIMER = { left: 0, run: false, hidden: false, id: 0 };
  var PAPERS = { 1: "Computer systems", 2: "Computational thinking, algorithms and programming" };
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  var BANDS = [["all", "Any marks"], ["1", "1 mark"], ["2", "2 marks"], ["3", "3 to 4 marks"], ["5", "5 marks or more"]];
  function inBand(m) { return st.band === "all" || (st.band === "1" && m === 1) || (st.band === "2" && m === 2) || (st.band === "3" && m >= 3 && m <= 4) || (st.band === "5" && m >= 5); }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function has(c) { return st.subs.indexOf(c) >= 0; }
  function q(id) { var p = id.split("-"); return ((BANK || {})[p[0]] || [])[+p[1]]; }
  function marks(ids) { return ids.reduce(function (a, id) { var x = q(id); return a + (x ? x.m : 0); }, 0); }
  function minutes(m) { return Math.max(5, Math.round(m * 90 / 80 / 5) * 5); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function bySpec(a, b) { var x = a.split("-"), y = b.split("-"); return ORDER.indexOf(x[0]) - ORDER.indexOf(y[0]) || x[1] - y[1]; }
  function poolMarks() { return st.subs.reduce(function (a, c) { return a + ((BANK || {})[c] || []).reduce(function (b, x) { return b + x.m; }, 0); }, 0); }

  // ---- remember the paper in the address and on this device ----
  function hashStr(noSit) {
    var a = st.vers ? st.vers[0] : st.picked;
    return (st.mode === "choose" ? "m=c&" : st.mode === "real" ? "m=r&p=" + st.real + "&" : "") + "t=" + st.total + (st.subs.length ? "&u=" + mask(st.subs) : "") + (a.length ? "&c=" + pack(a) : "") +
      (st.vers ? "&c2=" + pack(st.vers[1]) + (st.ver ? "&w=1" : "") : "") + (st.mix ? "&d=" + st.mix : "") + (st.title ? "&n=" + encodeURIComponent(st.title) : "") +
      (st.lines !== "full" ? "&l=" + st.lines : "") + (st.qr ? "" : "&x=0") + (st.sit && !noSit ? "&v=e" : "");
  }
  function save() {
    var h = hashStr();
    try { history.replaceState(null, "", "#" + h); } catch (e) {}
    try { localStorage.setItem("mbz-revise", h); } catch (e) {}
  }
  // short form of the paper for QR codes: 1 letter for the sub topic, 2 for the question
  function key(ids) { return ids.map(function (id) { var p = id.split("-"), n = +p[1]; return B64[ORDER.indexOf(p[0])] + B64[n >> 6] + B64[n & 63]; }).join(""); }
  function unkey(k) {
    var out = [];
    for (var i = 0; i + 2 < k.length; i += 3) { var c = ORDER[B64.indexOf(k[i])]; if (c) out.push(c + "-" + (B64.indexOf(k[i + 1]) * 64 + B64.indexOf(k[i + 2]))); }
    return out;
  }
  // shorter form (c=): the picked questions as a sorted set, packed into bits.
  // 3 bits: Rice size r. Then per question (sorted by sub topic, then number):
  // sub topic step (Elias gamma of step+1) and question gap (Rice code, r low bits).
  function pack(ids) {
    var list = ids.map(function (id) { var p = id.split("-"); return [ORDER.indexOf(p[0]), +p[1]]; })
      .filter(function (x) { return x[0] >= 0; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var best = null;
    for (var r = 0; r < 8; r++) {
      var bits = [], ps = -1, pq = -1;
      var put = function (v, n) { for (var i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
      put(r, 3);
      list.forEach(function (x) {
        var d = x[0] - ps + (ps < 0 ? 0 : 1), g = x[0] === ps ? x[1] - pq - 1 : x[1], L = 0;
        while ((d >> (L + 1)) > 0) L++;
        put(0, L); put(d, L + 1);
        for (var u = g >> r; u > 0; u--) bits.push(1);
        bits.push(0); put(g, r);
        ps = x[0]; pq = x[1];
      });
      if (!best || bits.length < best.length) best = bits;
    }
    var out = "";
    for (var i = 0; i < best.length; i += 6) { var v = 0; for (var j = 0; j < 6; j++) v = v * 2 + (best[i + j] || 0); out += B64[v]; }
    return out;
  }
  function unpack(t) {
    var bits = [], i = 0, out = [];
    t.split("").forEach(function (ch) { var v = B64.indexOf(ch); for (var j = 5; j >= 0; j--) bits.push(v < 0 ? 0 : (v >> j) & 1); });
    function get(n) { if (i + n > bits.length) throw 0; var v = 0; while (n--) v = v * 2 + bits[i++]; return v; }
    try {
      var r = get(3), ps = -1, pq = -1;
      for (;;) {
        var L = 0; while (get(1) === 0) L++;
        var d = (1 << L) + get(L), u = 0;
        while (get(1) === 1) u++;
        var g = u * (1 << r) + get(r);
        var sb = ps < 0 ? d - 1 : ps + d - 1, qn = sb === ps ? pq + 1 + g : g;
        if (!ORDER[sb]) break;
        out.push(ORDER[sb] + "-" + qn); ps = sb; pq = qn;
      }
    } catch (e) {}
    return out;
  }
  // ticked sub topics as a bit mask, 6 per letter
  function mask(subs) {
    var out = "";
    for (var i = 0; i < ORDER.length; i += 6) { var v = 0; for (var j = 0; j < 6; j++) v = v * 2 + (has(ORDER[i + j]) ? 1 : 0); out += B64[v]; }
    return out;
  }
  function unmask(t) {
    var out = [];
    ORDER.forEach(function (c, i) { var v = B64.indexOf(t[Math.floor(i / 6)] || "A"); if (v >= 0 && (v >> (5 - i % 6)) & 1) out.push(c); });
    return out;
  }
  function linkFor(extra) {
    var t = st.vers ? titleText() : st.title;
    return location.origin + "/revise/#" + (st.mode === "real" ? "m=r&p=" + st.real + "&" : "") + "c=" + pack(st.picked) + (t ? "&n=" + encodeURIComponent(t) : "") + extra;
  }
  function load(h) {
    if (h == null) h = location.hash.slice(1);
    if (!h) { try { h = localStorage.getItem("mbz-revise") || ""; } catch (e) {} }
    var c2 = null, w = 0;
    h.split("&").forEach(function (kv) {
      var i = kv.indexOf("="), k = kv.slice(0, i), v = kv.slice(i + 1);
      if (k === "m" && v === "c") st.mode = "choose";
      if (k === "m" && v === "r") st.mode = "real";
      if (k === "p" && (v === "1" || v === "2")) st.real = +v;
      if (k === "l" && (v === "few" || v === "none")) st.lines = v;
      if (k === "x") st.qr = false;
      if (k === "v" && v === "s") { st.view = "scheme"; GO_RESULT = true; }
      if (k === "v" && v === "e") st.sit = "exam";
      if (k === "c") { st.picked = unpack(v); if (!st.subs.length) st.picked.forEach(function (id) { var c = id.split("-")[0]; if (st.subs.indexOf(c) < 0) st.subs.push(c); }); }
      if (k === "u") st.subs = unmask(v);
      if (k === "k") { st.picked = unkey(v); st.subs = []; st.picked.forEach(function (id) { var c = id.split("-")[0]; if (st.subs.indexOf(c) < 0) st.subs.push(c); }); }
      if (k === "t" && +v > 0) st.total = Math.min(120, +v);
      if (k === "s") st.subs = v.split(",").filter(function (c) { return ORDER.indexOf(c) >= 0; });
      if (k === "q") st.picked = v.split(",").filter(function (id) { return /^[\d.]+-\d+$/.test(id); });
      if (k === "n") { try { st.title = decodeURIComponent(v).slice(0, 80); } catch (e) {} }
      if (k === "c2") c2 = unpack(v);
      if (k === "w") w = v === "1" ? 1 : 0;
      if (k === "d" && (v === "s" || v === "l")) st.mix = v;
    });
    if (c2 && c2.length) { st.vers = [st.picked, c2]; st.ver = w; st.picked = st.vers[w]; }
  }
  // ---- My papers: papers made on this device (print, save, copy link or start on screen saves one) ----
  function mine() { try { return JSON.parse(localStorage.getItem("mbz-revise-papers") || "[]"); } catch (e) { return []; } }
  function keepMine(l) { try { localStorage.setItem("mbz-revise-papers", JSON.stringify(l.slice(0, 20))); } catch (e) {} }
  function saveMine() {
    if (!st.picked.length) return;
    if (st.vers) st.vers[st.ver] = st.picked;
    var a = st.vers ? st.vers[0] : st.picked, ids = st.vers ? st.vers[0].concat(st.vers[1]) : st.picked.slice(), k = ids.join(",");
    var l = mine().filter(function (p) { return p.k !== k; });
    l.unshift({ k: k, h: hashStr(true), t: st.title || defTitle(), v: !!st.vers, m: marks(a), n: a.length, d: Date.now() });
    keepMine(l);
  }
  function recent() { var o = {}; mine().slice(0, 5).forEach(function (p) { String(p.k).split(",").forEach(function (id) { o[id] = 1; }); }); return o; }

  // ---- picking: spread across the ticked sub topics, never over the total ----
  function spread(codes, total, ok) {
    var lists = shuffle(codes.slice()).map(function (c) {
      var l = shuffle(((BANK || {})[c] || []).map(function (x, i) { return c + "-" + i; }).filter(ok || function () { return true; }));
      return l.map(function (id, n) { return [rank(id), n, id]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    });
    var out = [], sum = 0, added = true;
    while (added && sum < total) {
      added = false;
      lists.forEach(function (l) {
        for (var i = 0; i < l.length; i++) {
          var m = q(l[i]).m;
          if (sum + m <= total) { out.push(l[i]); sum += m; l.splice(i, 1); added = true; break; }
        }
      });
    }
    return out.sort(bySpec);
  }
  // lower comes first: questions not used lately, then the chosen mix of short or long ones
  function rank(id) {
    var m = q(id).m, pref = st.mode === "real" || !st.mix ? 0 : st.mix === "s" ? (m <= 2 ? 0 : 1) : (m >= 4 ? 0 : 1);
    return (AVOID[id] || 0) * 10 + pref;
  }
  function pick() {
    AVOID = FRESH ? recent() : {};
    if (st.mode === "real") pickReal(); else st.picked = spread(st.subs, st.total);
    AVOID = {};
  }
  // Version B: same topics and marks, different questions where there are enough
  function makeB() {
    var a = st.vers ? st.vers[0] : st.picked.slice();
    AVOID = FRESH ? recent() : {};
    a.forEach(function (id) { AVOID[id] = 2; });
    if (st.mode === "real") pickReal(); else st.picked = spread(st.subs, marks(a));
    AVOID = {};
    st.vers = [a, st.picked]; st.ver = 1;
  }
  function pickAll() {
    var had = !!st.vers, v = st.ver;
    st.vers = null; st.ver = 0; pick();
    if (had && st.picked.length) { makeB(); st.ver = v; st.picked = st.vers[v]; }
  }
  // something that shapes the paper changed: pick again straight away so the preview stays live
  function changed() {
    TOP = true; st.view = "paper";
    if (st.mode === "choose") return;
    if (st.mode === "real" || st.subs.length) pickAll(); else { st.picked = []; st.vers = null; st.ver = 0; }
  }
  function useVer(v) { if (!st.vers) return; st.vers[st.ver] = st.picked; st.ver = v; st.picked = st.vers[v]; }
  function asVer(v, fn) { var p = st.picked, w = st.ver; useVer(v); var out = fn(); useVer(w); st.picked = p; return out; }
  function titleText() { return (st.title || defTitle()) + (st.vers ? " (Version " + "AB"[st.ver] + ")" : ""); }

  // ---- "Like a real paper": 80 marks, 90 minutes. Paper 1 ends with a long answer; Paper 2 has Section A (50) and Section B (30) ----
  function paperCodes(n) { var c = []; (CFG.topics || []).forEach(function (t) { if (t.paper === n) t.subs.forEach(function (s) { c.push(s.code); }); }); return c; }
  function plain(h) { return String(h).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); }
  function isB(id) { return /^2\.[123]\./.test(id) && /^(Write|Rewrite|Refine|Improve|Complete|Design|Create)\b/.test(plain(q(id).q)); }
  function isLong(id) { return q(id).m >= 6; }
  function secB() { return st.mode === "real" && st.real === 2; }
  function pickReal() {
    var codes = paperCodes(st.real); st.subs = codes.slice(); st.total = 80;
    if (st.real === 2) {
      var b = spread(codes, 30, isB), a = spread(codes, 80 - marks(b), function (id) { return !isB(id); });
      st.picked = a.concat(b);
    } else {
      var longs = []; codes.forEach(function (c) { ((BANK || {})[c] || []).forEach(function (x, i) { if (x.m >= 6) longs.push(c + "-" + i); }); });
      var eight = longs.filter(function (id) { return q(id).m === 8; }); // OCR Paper 1 ends with an 8 mark answer
      var end = shuffle(eight.length ? eight : longs).slice(0, 1);
      st.picked = spread(codes, 80 - marks(end), function (id) { return !isLong(id); }).concat(end);
    }
  }
  function order() { // keep sections together and the long answer last
    if (st.mode !== "real") return st.picked.sort(bySpec);
    var a = st.picked.filter(function (id) { return st.real === 2 ? !isB(id) : !isLong(id); }).sort(bySpec);
    return (st.picked = a.concat(st.picked.filter(function (id) { return a.indexOf(id) < 0; }).sort(bySpec)));
  }
  function defTitle() { return st.mode === "real" ? "Paper " + st.real + " practice: " + PAPERS[st.real] : "Computer Science practice paper"; }
  function swap(id) {
    var old = q(id), sub = id.split("-")[0], room = st.mode === "choose" ? 99 : st.total - marks(st.picked) + old.m;
    var free = function (c) { return ((BANK || {})[c] || []).map(function (x, i) { return c + "-" + i; }).filter(function (x) { return st.picked.indexOf(x) < 0 && x !== id; }); };
    var same = free(sub), all = [];
    st.subs.forEach(function (c) { all = all.concat(free(c)); });
    if (st.mode === "real") { var grp = function (x) { return st.real === 2 ? isB(x) : isLong(x); }, g = grp(id); same = same.filter(function (x) { return grp(x) === g; }); all = all.filter(function (x) { return grp(x) === g; }); }
    var tries = [function (x) { return q(x).m === old.m; }, function (x) { return q(x).m <= room; }];
    var choice = null;
    [same, all].some(function (list) {
      return tries.some(function (ok) { var c = shuffle(list.filter(ok)); if (c.length) { choice = c[0]; return true; } return false; });
    });
    if (!choice) return false;
    st.picked[st.picked.indexOf(id)] = choice;
    order();
    return choice;
  }

  // ---- the page ----
  function topicCard(t) {
    var codes = t.subs.map(function (s) { return s.code; }), on = codes.filter(has).length;
    var rows = t.subs.map(function (s) {
      return '<button type="button" class="rv-row" data-sub="' + s.code + '" aria-pressed="' + has(s.code) + '"><span class="rv-box">' + TICK + "</span>" +
        '<span class="rv-si">' + s.ico + '</span><span class="rv-rn"><span class="rv-code">' + s.code + "</span> " + esc(s.name) + "</span>" +
        '<span class="rv-n">' + s.n + " Qs</span></button>";
    }).join("");
    return '<section class="rv-card' + (on ? " rv-some" : "") + '"><div class="rv-head"><span class="ib">' + t.ico + '</span>' +
      '<span class="rv-tn"><b>' + esc(t.code + " " + t.name) + '</b><span class="muted small">Paper ' + t.paper + " · " + (on ? on + " of " + codes.length + " picked" : codes.length + " sub topics") + "</span></span>" +
      '<button type="button" class="rv-all" data-many="' + codes.join(" ") + '" aria-pressed="' + (on === codes.length) + '" aria-label="All of ' + esc(t.name) + '"><span class="rv-box">' + TICK + "</span>All</button></div>" +
      '<div class="rv-body">' + rows + "</div></section>";
  }
  function paperBtn(n) {
    var codes = []; (CFG.topics || []).forEach(function (t) { if (t.paper === n) t.subs.forEach(function (s) { codes.push(s.code); }); });
    var on = codes.length && codes.every(has);
    return '<button type="button" class="rv-chip" data-many="' + codes.join(" ") + '" aria-pressed="' + on + '"><span class="rv-box">' + TICK + "</span>All of Paper " + n + "</button>";
  }
  function modeCard(key, ico, title, text) {
    return '<button type="button" class="rv-mode" data-mode="' + key + '" aria-pressed="' + (st.mode === key) + '"><span class="ib">' + (ICO[ico] || "") + "</span>" +
      '<span class="rv-mt"><b>' + title + "</b><span>" + text + '</span></span><span class="rv-box">' + TICK + "</span></button>";
  }
  function chooser() {
    if (!st.subs.length) return '<p class="muted">Tick some topics above to see their questions.</p>';
    var bands = '<div class="rv-quick" role="group" aria-label="Show questions worth">' + BANDS.map(function (b) {
      return '<button type="button" class="rv-chip rv-band" data-band="' + b[0] + '" aria-pressed="' + (st.band === b[0]) + '">' + b[1] + "</button>"; }).join("") + "</div>";
    var subs = ORDER.filter(has).map(function (c) {
      var cards = ((BANK || {})[c] || []).map(function (x, i) {
        var id = c + "-" + i, on = st.picked.indexOf(id) >= 0;
        if (!inBand(x.m) && !on) return "";
        return '<div class="rv-pick' + (on ? " rv-on" : "") + '"><div class="rv-qtop"><span class="rv-qm2">' + x.m + " mark" + (x.m === 1 ? "" : "s") + "</span>" +
          '<button type="button" class="rv-add" data-add="' + id + '" aria-pressed="' + on + '"><span class="rv-box">' + TICK + "</span>" + (on ? "Added" : "Add") + "</button></div>" +
          '<div class="rv-qq">' + x.q + "</div></div>";
      }).join("");
      return cards ? '<h3 class="rv-subh"><span class="rv-code">' + c + "</span> " + esc(SUBNAME[c] || "") + "</h3>" + cards : "";
    }).join("");
    return bands + (subs || '<p class="muted">No questions worth that many marks in these topics.</p>');
  }
  function modes() {
    return modeCard("auto", "dice", "Build it for me", "Tick topics and a mark total. The questions are picked for you.") +
      modeCard("choose", "checklist", "Choose the questions", "Tick topics, then read the questions and add the ones you want.") +
      modeCard("real", "pen", "Like a real paper", "A full Paper 1 or Paper 2, the same size and shape as the real exam.");
  }
  function totLabel(n) { return "<b>" + n + " marks</b> · about " + minutes(n) + " min"; }
  function freshChip() {
    if (!mine().length) return "";
    return '<button type="button" class="rv-chip" data-fresh aria-pressed="' + FRESH + '"><span class="rv-box">' + TICK + "</span>Avoid questions from my last 5 papers</button>";
  }
  // phones: the paper is below the settings, so a small bar jumps to it
  function seeBar() {
    var n = st.picked.length, sum = marks(st.picked);
    return n ? '<div class="rv-bar" role="status"><span><b>' + n + (n === 1 ? " question" : " questions") + ", " + sum + " marks</b> · about " + minutes(sum) + ' min</span><button type="button" class="rv-btn rv-main" data-see>' + (ICO.pen || "") + "See my exam</button></div>" : "";
  }
  function mineBox() {
    var l = mine(); if (!l.length) return "";
    return '<details class="rv-mine"' + (st.picked.length ? "" : " open") + '><summary><span class="ib">' + (ICO.checklist || "") + "</span><b>My papers</b><span class=\"muted small\">" + l.length + " saved on this device</span></summary><ul>" +
      l.map(function (p, i) {
        return '<li><span class="rv-mt"><b>' + esc(p.t) + (p.v ? " (A and B)" : "") + '</b><span>' + p.n + " questions, " + p.m + " marks · " + new Date(p.d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + "</span></span>" +
          '<button type="button" class="rv-btn" data-open="' + i + '">Open</button><button type="button" class="rv-chip" data-del="' + i + '" aria-label="Delete ' + esc(p.t) + '">Delete</button></li>';
      }).join("") + "</ul></details>";
  }
  function setup() {
    var avail = poolMarks(), n = st.picked.length, sum = marks(st.picked);
    if (st.mode === "real") {
      return '<div class="rv-step"><h2><span class="rv-num">1</span>How do you want to build it?</h2><div class="rv-modes">' + modes() + "</div></div>" +
        '<div class="rv-step"><h2><span class="rv-num">2</span>Which paper?</h2><div class="rv-modes">' +
        [1, 2].map(function (n) {
          return '<button type="button" class="rv-mode" data-real="' + n + '" aria-pressed="' + (st.real === n) + '"><span class="ib">' + (ICO[n === 1 ? "cpu" : "code"] || ICO.pen || "") + "</span>" +
            '<span class="rv-mt"><b>Paper ' + n + ": " + PAPERS[n] + "</b><span>" + (n === 1 ? "Topics 1.1 to 1.6. 80 marks, ending with a long answer question." : "Topics 2.1 to 2.5. Section A (about 50 marks) and Section B (about 30 marks) where students write and fix code.") + '</span></span><span class="rv-box">' + TICK + "</span></button>";
        }).join("") + "</div>" + '<p class="muted small">80 marks in 90 minutes, the same size as the real J277 paper.</p>' + freshChip() + "</div>" + seeBar();
    }
    var step2 = st.mode === "choose"
      ? '<div class="rv-step"><h2><span class="rv-num">3</span>Choose the questions</h2>' + chooser() + "</div>" +
seeBar()
      : '<div class="rv-step"><h2><span class="rv-num">3</span>How many marks?</h2>' +
        '<label class="rv-slide"><span class="rv-totv" id="rv-totv">' + totLabel(st.total) + '</span><input type="range" id="rv-total" min="5" max="120" step="5" value="' + st.total + '" aria-label="Total marks"></label>' +
        '<div class="rv-quick" role="group" aria-label="Quick mark totals">' +
        TOTALS.map(function (n) { return '<button type="button" class="rv-chip rv-tot" data-total="' + n + '" aria-pressed="' + (st.total === n) + '">' + n + "</button>"; }).join("") +
        "</div>" + (st.total === 80 ? '<p class="muted small">80 marks in 90 minutes is the same size as a real J277 paper.</p>' : "") + "</div>" +
        '<div class="rv-step"><h2><span class="rv-num">4</span>Mix of questions</h2><div class="rv-quick" role="group" aria-label="Mix of questions">' +
        MIXES.map(function (x) { return '<button type="button" class="rv-chip" data-mix="' + x[0] + '" aria-pressed="' + (st.mix === x[0]) + '">' + x[1] + "</button>"; }).join("") +
        '</div><p class="muted small">Short means 1 or 2 marks. Long means 4 marks or more.</p>' + freshChip() + "</div>" + seeBar();
    return '<div class="rv-step"><h2><span class="rv-num">1</span>How do you want to build it?</h2><div class="rv-modes">' + modes() + "</div></div>" +
      '<div class="rv-step"><h2><span class="rv-num">2</span>Pick the topics</h2>' +
      '<div class="rv-quick">' + paperBtn(1) + paperBtn(2) + (st.subs.length ? '<button type="button" class="rv-chip rv-clear" data-clear>Clear</button>' : "") + "</div>" +
      '<p class="muted small" aria-live="polite">' + (st.subs.length ? st.subs.length + (st.subs.length === 1 ? " sub topic" : " sub topics") + " picked, " + avail + " marks of questions to choose from." : "Nothing picked yet. Tick a whole topic or single parts of it.") + "</p>" +
      '<div class="rv-list">' + (CFG.topics || []).map(topicCard).join("") + "</div></div>" + step2;
  }
  function lines(m, html) {
    var n = /<table|<pre/.test(html) ? Math.min(m * 2, 8) : Math.min(1 + m * 2, 14);
    if (st.lines === "none") return "";
    if (st.lines === "few") n = Math.max(2, Math.ceil(n / 2));
    return '<div class="rv-lines" aria-hidden="true">' + new Array(n + 1).join("<span></span>") + "</div>";
  }
  // branded front page: logo, title, name boxes, rules, and a marks grid for the teacher
  function brand() {
    return '<div class="rv-brand"><img src="/assets/images/icon-180.png" alt="" width="44" height="44"><span><b>MadeByZack</b><small>madebyzack.co.uk</small></span></div>';
  }
  function hm(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + " hour" + (h > 1 ? "s" : "") : "") + (h && r ? " " : "") + (r ? r + " minutes" : ""); }
  // the topics in a paper, grouped by main topic (1.1, 1.2 ...) so the front page stays short
  function topicSummary() {
    var out = [];
    (CFG.topics || []).forEach(function (t) {
      var n = t.subs.filter(function (s) { return st.picked.some(function (id) { return id.split("-")[0] === s.code; }); }).length;
      if (n) out.push('<li><b>' + esc(t.code) + "</b> " + esc(t.name) + "</li>");
    });
    return '<ul class="rv-ctop">' + out.join("") + "</ul>";
  }
  // a small marks grid for the teacher: one box per question, then the total
  function markGrid(sum) {
    var cells = st.picked.map(function (id, i) { var x = q(id); return '<span><small>Q' + (i + 1) + "</small><i></i><em>/" + (x ? x.m : 0) + "</em></span>"; }).join("");
    return '<div class="rv-grid">' + cells + '<span class="rv-gt"><small>Total</small><i></i><em>/' + sum + "</em></span></div>";
  }
  function cover(title, sum) {
    var b = secB() ? st.picked.filter(isB) : [];
    return '<header class="rv-cover">' + brand() +
      '<p class="rv-cq">GCSE Computer Science · OCR J277</p><h2 class="rv-ct">' + title + "</h2>" +
      '<div class="rv-ctiles"><span><small>Time allowed</small><b>' + hm(minutes(sum)) + '</b></span><span><small>Total marks</small><b>' + sum + "</b></span><span><small>Questions</small><b>" + st.picked.length + "</b></span></div>" +
      '<div class="rv-cboxes"><label><small>Name</small><span></span></label><label><small>Class</small><span></span></label><label><small>Date</small><span></span></label></div>' +
      '<div class="rv-ccols"><div><h3>Instructions</h3><ul class="rv-instr"><li>Use black ink.</li><li>Answer <b>all</b> the questions.</li>' +
      (st.lines === "none" ? "<li>Write your answers on lined paper. Number each answer.</li>" : "<li>Write your answer to each question in the space given.</li>") +
      "<li>You may not use a calculator.</li>" + (b.length ? "<li>Spend about 50 minutes on Section A and 40 minutes on Section B.</li>" : "") + "</ul></div>" +
      "<div><h3>Information</h3><ul class=\"rv-instr\"><li>The total mark for this paper is <b>" + sum + "</b>.</li><li>The marks for each question are shown in brackets <b>[ ]</b>.</li><li>Read each question carefully before you start.</li></ul></div></div>" +
      '<h3 class="rv-ch">Topics in this paper</h3>' + topicSummary() +
      '<h3 class="rv-ch">For teacher use</h3>' + markGrid(sum) +
      '<p class="rv-cfoot">Made with the exam builder at MadeByZack.co.uk</p></header>';
  }
  function sectionHead(i, firstB, print) {
    if (firstB < 0 || (i !== 0 && i !== firstB)) return "";
    var a = i === 0 && firstB !== 0;
    return '<div class="rv-sec' + (a ? "" : " rv-secb") + '"><h3>Section ' + (a ? "A" : "B") + "</h3><p>" + (a ? "Spend about 50 minutes on Section A." :
      "Spend about 40 minutes on Section B. Some questions ask you to answer in OCR Exam Reference Language or the high-level programming language you have studied.") + "</p></div>";
  }
  function paper(forPrint) {
    var sum = marks(st.picked), title = esc(titleText());
    var head = cover(title, sum);
    var firstB = secB() ? st.picked.findIndex(isB) : -1;
    var body = st.picked.map(function (id, i) {
      var x = q(id); if (!x) return "";
      var mk = x.m + " mark" + (x.m === 1 ? "" : "s");
      return sectionHead(i, firstB, true) + '<div class="rv-q"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + mk + "]</span>" +
        "</div>" +
        '<div class="rv-qq">' + x.q + "</div>" + lines(x.m, x.q) + '<p class="rv-qend">[' + x.m + "]</p>" +
        (forPrint ? "" : '<div class="rv-qfoot"><a class="rv-from" href="' + esc((CFG.urls || {})[id.split("-")[0]] || "/gcse/") + '">' + id.split("-")[0] + " " + esc(SUBNAME[id.split("-")[0]] || "") + "</a>" +
          (st.mode === "choose" ? '<button type="button" class="rv-swap" data-add="' + id + '">Remove</button>' : '<button type="button" class="rv-swap" data-swap="' + id + '">' + (ICO.cycle || "") + "Swap</button>") + "</div>") + "</div>";
    }).join("");
    var qr = st.qr && window.MBZQR ? window.MBZQR(linkFor("&v=s")) : "";
    return '<article class="rv-sheet">' + head + body + '<p class="rv-end">End of questions</p>' +
      (qr ? '<div class="rv-qrbox">' + qr + "<p><b>Mark scheme</b><br>After the exam, scan this to see the answers.</p></div>" : "") + "</article>";
  }
  function msParts(x) {
    return (x.b || "") + '<ul class="rv-ms">' + x.ms.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>" +
      (x.a || []).map(function (a) { return '<p class="rv-acc"><b>Also accept:</b> ' + a + "</p>"; }).join("") +
      (x.r || []).map(function (r) { return '<p class="rv-rej"><b>Don\'t accept:</b> ' + r + "</p>"; }).join("") +
      (x.ex || []).map(function (e) { return '<p class="rv-exh">Example answer</p>' + e; }).join("") +
      (x.g ? '<p class="rv-guide">' + esc(x.g) + "</p>" : "");
  }

  // ---- on screen: type answers with a calm timer, then mark them. Kept on this device only. ----
  function akey() { return "mbz-revise-ans:" + key(st.picked); }
  function answers() { try { return JSON.parse(localStorage.getItem(akey()) || "{}"); } catch (e) { return {}; } }
  function keepAnswers(a) { try { localStorage.setItem(akey(), JSON.stringify(a)); } catch (e) {} }
  function clock() { var s = Math.max(0, TIMER.left); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function tick() {
    var el = document.getElementById("rv-clock"); if (!el) { clearInterval(TIMER.id); TIMER.run = false; return; }
    if (TIMER.left > 0) TIMER.left--;
    el.textContent = TIMER.left > 0 ? clock() + " left" : "Time is up. Finish when you are ready.";
  }
  function startTimer() {
    clearInterval(TIMER.id);
    if (!TIMER.left) TIMER.left = minutes(marks(st.picked)) * 60;
    TIMER.run = true; TIMER.id = setInterval(tick, 1000);
  }
  function sit() {
    var a = answers(), sum = marks(st.picked), firstB = secB() ? st.picked.findIndex(isB) : -1, got = a._got || {};
    var top = '<div class="rv-sittop">' + '<button type="button" class="rv-btn" data-sit="">' + (ICO.arrowleft || "") + "Back to the builder</button>";
    if (st.sit === "exam") {
      top += '<span class="rv-timer' + (TIMER.hidden ? " rv-thid" : "") + '"><span id="rv-clock" role="timer">' + (TIMER.left > 0 || !TIMER.run ? clock() + " left" : "Time is up. Finish when you are ready.") + "</span>" +
        '<button type="button" class="rv-chip" data-timer="pause">' + (TIMER.run ? "Pause" : "Carry on") + "</button>" +
        '<button type="button" class="rv-chip" data-timer="hide" aria-pressed="' + TIMER.hidden + '">' + (TIMER.hidden ? (ICO.eye || "") + "Show timer" : (ICO.eyeoff || "") + "Hide timer") + "</button></span></div>";
      var qs = st.picked.map(function (id, i) {
        var x = q(id); if (!x) return "";
        return sectionHead(i, firstB) + '<div class="rv-q"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + x.m + " mark" + (x.m === 1 ? "" : "s") + "]</span></div>" +
          '<div class="rv-qq">' + x.q + '</div><label class="rv-ans"><span class="sr-only">Your answer to question ' + (i + 1) + "</span>" +
          '<textarea data-ans="' + id + '" rows="' + Math.min(2 + x.m * 2, 14) + '" spellcheck="true" placeholder="Type your answer here">' + esc(a[id] || "") + "</textarea></label></div>";
      }).join("");
      return '<div class="rv-sit">' + top + '<article class="rv-sheet"><header class="rv-ph">' + brand() + '<p class="rv-pt">' + esc(titleText()) + '</p><p class="rv-pmeta">' + sum + " marks · about " + minutes(sum) + " minutes · your answers save on this device as you type</p></header>" + qs + "</article>" +
        '<div class="rv-go"><button type="button" class="gobtn" data-sit="mark">' + (ICO.checkcircle || "") + "Finish and mark my answers</button></div></div>";
    }
    var score = 0, done = 0, bySub = {};
    var qs2 = st.picked.map(function (id, i) {
      var x = q(id); if (!x) return "";
      var g = got[id], sub = id.split("-")[0];
      bySub[sub] = bySub[sub] || [0, 0]; bySub[sub][1] += x.m;
      if (g != null) { score += g; done++; bySub[sub][0] += g; }
      var btns = ""; for (var n = 0; n <= x.m; n++) btns += '<button type="button" class="rv-chip rv-got" data-got="' + id + ":" + n + '" aria-pressed="' + (g === n) + '">' + n + "</button>";
      return (firstB > 0 && (i === 0 || i === firstB) ? '<h3 class="rv-sech">Section ' + (i === 0 ? "A" : "B") + "</h3>" : "") +
        '<div class="rv-q rv-markq' + (g != null ? " rv-marked" : "") + '"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + x.m + " mark" + (x.m === 1 ? "" : "s") + "]</span></div>" +
        '<div class="rv-qq">' + x.q + '</div><p class="rv-yl">Your answer</p><div class="rv-yours">' + (a[id] ? esc(a[id]) : '<span class="muted">No answer</span>') + "</div>" +
        '<p class="rv-yl">Mark scheme</p>' + msParts(x) +
        '<div class="rv-quick rv-gotrow" role="group" aria-label="Marks for question ' + (i + 1) + '"><span class="rv-ol">How many marks did you get?</span>' + btns + "</div></div>";
    }).join("");
    var all = done === st.picked.length, pct = sum ? Math.round(score * 100 / sum) : 0;
    var subs = Object.keys(bySub).sort(function (x, y) { return bySub[x][0] / bySub[x][1] - bySub[y][0] / bySub[y][1]; });
    var summary = all ? '<div class="rv-step rv-score"><h2>You got ' + score + " out of " + sum + " (" + pct + "%)</h2>" +
      '<p class="muted">Topics from weakest to strongest. Tap one to revise it.</p><ul class="rv-bysub">' + subs.map(function (c) {
        var v = bySub[c], w = Math.round(v[0] * 100 / v[1]);
        return '<li><a href="' + esc((CFG.urls || {})[c] || "/gcse/") + '"><span class="rv-code">' + c + "</span> " + esc(SUBNAME[c] || "") + '</a><span class="rv-meter"><span style="width:' + w + '%"></span></span><b>' + v[0] + "/" + v[1] + "</b></li>";
      }).join("") + "</ul>" + 
      '<div class="rv-acts"><button type="button" class="rv-btn rv-main" data-weak="' + subs.filter(function (c, i) { return i < 4 && (i < 2 || bySub[c][0] / bySub[c][1] < 0.7); }).join(" ") + '">' + (ICO.dice || "") + "Make a 20 mark paper on my weakest topics</button>" +
      '<button type="button" class="rv-btn" data-sit="exam">Back to my answers</button><button type="button" class="rv-btn" data-wipe>Clear my answers and start again</button></div></div>' : "";
    return '<div class="rv-sit">' + top + "</div>" + summary +
      '<article class="rv-sheet"><header class="rv-ph">' + brand() + '<p class="rv-pt">Mark your answers: ' + esc(titleText()) + "</p></header>" + qs2 + "</article>" +
      '<div class="rv-bar" role="status"><span><b>Score so far: ' + score + " / " + sum + "</b> · " + done + " of " + st.picked.length + " marked</span>" +
      (all ? "" : '<span class="muted small">Pick a mark for every question to see your topics.</span>') + "</div></div>";
  }
  function scheme(forPrint) {
    var sum = marks(st.picked), firstB = secB() ? st.picked.findIndex(isB) : -1;
    var head = '<header class="rv-ph">' + brand() + '<p class="rv-pt">Mark scheme: ' + esc(titleText()) + "</p>" + '<p class="rv-pmeta">' + sum + " marks in total</p></header>";
    if (forPrint) {
      var rows = st.picked.map(function (id, i) {
        var x = q(id); if (!x) return "";
        var sub = id.split("-")[0];
        var guide = (x.a || []).map(function (a) { return '<p class="rv-acc"><b>Also accept:</b> ' + a + "</p>"; }).join("") +
          (x.r || []).map(function (r) { return '<p class="rv-rej"><b>Don\'t accept:</b> ' + r + "</p>"; }).join("") +
          (x.g ? '<p class="rv-guide">' + esc(x.g) + "</p>" : "");
        var ans = (x.b || "") + '<ul class="rv-ms">' + x.ms.map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>" +
          (x.ex || []).map(function (e) { return '<p class="rv-exh">Example answer</p>' + e; }).join("");
        return (firstB > 0 && (i === 0 || i === firstB) ? '<tr class="rv-msec"><th colspan="4">Section ' + (i === 0 ? "A" : "B") + "</th></tr>" : "") +
          '<tr><td class="rv-tq"><b>' + (i + 1) + "</b><small>" + sub + "</small></td><td>" + ans + '</td><td class="rv-tm">' + x.m + "</td><td>" + guide + "</td></tr>";
      }).join("");
      return '<article class="rv-sheet rv-scheme">' + head + '<table class="rv-mst"><colgroup><col style="width:7%"><col style="width:57%"><col style="width:8%"><col style="width:28%"></colgroup>' +
        "<thead><tr><th>Q</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr></thead><tbody>" + rows +
        '<tr class="rv-mtot"><td></td><td><b>Total</b></td><td class="rv-tm"><b>' + sum + "</b></td><td></td></tr></tbody></table></article>";
    }
    var body = st.picked.map(function (id, i) {
      var x = q(id); if (!x) return "";
      var mk = x.m + " mark" + (x.m === 1 ? "" : "s"), sub = id.split("-")[0];
      return (firstB > 0 && (i === 0 || i === firstB) ? '<h3 class="rv-sech">Section ' + (i === 0 ? "A" : "B") + "</h3>" : "") + '<div class="rv-q rv-msq"><div class="rv-qtop"><span class="rv-qn">' + (i + 1) + '</span><span class="rv-qm">[' + mk + "]</span>" +
        '<span class="rv-msfrom">' + sub + " " + esc(SUBNAME[sub] || "") + "</span></div>" +
        msParts(x) + "</div>";
    }).join("");
    return '<article class="rv-sheet rv-scheme">' + head + body + "</article>";
  }
  function result() {
    if (!st.picked.length) {
      return '<div class="rv-empty"><span class="ib">' + (ICO.pen || "") + "</span><b>Your exam appears here</b><span>" +
        (st.mode === "choose" ? "Tick some topics, then add questions. Each one shows up here as you add it." : "Tick some topics and the questions are picked straight away. Change anything and the paper updates.") + "</span></div>";
    }
    var sum = marks(st.picked), short = st.mode === "auto" && sum < st.total;
    var verTabs = st.vers ? '<div class="rv-quick rv-vers" role="group" aria-label="Version">' + [0, 1].map(function (v) {
      return '<button type="button" class="rv-chip" data-ver="' + v + '" aria-pressed="' + (st.ver === v) + '"><b>Version ' + "AB"[v] + "</b></button>"; }).join("") +
      '<span class="muted small">Same topics and marks, different questions.</span></div>' : "";
    return '<div class="rv-result" id="rv-result"><div class="rv-rhead"><h2>Your exam</h2>' +
      '<p class="rv-sumline"><b>' + st.picked.length + " questions, " + sum + " marks</b> · about " + minutes(sum) + " min" +
      (short ? '<span class="muted small"> (' + (poolMarks() < st.total ? "these topics only have " + poolMarks() + " marks of questions" : "the closest fit to " + st.total) + ")</span>" : "") + "</p></div>" + verTabs +
      '<div class="rv-acts"><button type="button" class="rv-btn rv-main" data-print="paper">' + (ICO.printer || "") + "Print the paper</button>" +
      '<button type="button" class="rv-btn rv-main" data-print="scheme">' + (ICO.printer || "") + "Print the mark scheme</button>" +
      '<button type="button" class="rv-btn" data-print="both">' + (ICO.printer || "") + "Print both</button>" +
      (st.vers ? '<button type="button" class="rv-btn" data-print="ab">' + (ICO.printer || "") + "Print A and B</button>" : "") + "</div>" +
      '<div class="rv-acts">' + (st.mode !== "choose" ? '<button type="button" class="rv-btn" data-make>' + (ICO.dice || "") + "Pick again</button>" : "") +
      '<button type="button" class="rv-btn" data-ab>' + (ICO.cycle || "") + (st.vers ? "Remove Version B" : "Make a Version B") + "</button>" +
      '<button type="button" class="rv-btn" data-keep>' + (ICO.checkcircle || "") + "Save to My papers</button>" +
      '<button type="button" class="rv-btn" data-copy>' + (ICO.link || "") + "Copy link</button></div>" +
      '<details class="rv-more"><summary>Paper options: title, answer lines, QR code</summary>' +
      '<label class="rv-title">Title on the paper <input type="text" maxlength="80" id="rv-title" value="' + esc(st.title) + '" placeholder="' + esc(defTitle()) + '"></label>' +
      '<div class="rv-opts"><div class="rv-quick" role="group" aria-label="Answer lines"><span class="rv-ol">Answer lines</span>' +
      [["full", "Full"], ["few", "Fewer"], ["none", "None"]].map(function (o) { return '<button type="button" class="rv-chip" data-lines="' + o[0] + '" aria-pressed="' + (st.lines === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="rv-chip" data-qr aria-pressed="' + st.qr + '"><span class="rv-box">' + TICK + "</span>QR code to the mark scheme (last page)</button></div></details>" +
      '<div class="rv-sitbox"><span class="ib">' + (ICO.clock || "") + '</span><span class="rv-mt"><b>Do it on screen</b><span>Type the answers with a calm timer, then mark them. Nothing is saved anywhere but this device.</span></span>' +
      '<span class="rv-acts"><button type="button" class="rv-btn rv-main" data-sit="exam">Start on screen</button><button type="button" class="rv-btn" data-copysit>' + (ICO.link || "") + "Copy link for students</button></span></div>" +
      '<p class="rv-msg muted small" id="rv-msg" role="status"></p>' +
      '<div class="rv-tabs" role="tablist" aria-label="Show"><button type="button" role="tab" data-view="paper" aria-selected="' + (st.view === "paper") + '">' + (ICO.pen || "") + "Exam paper</button>" +
      '<button type="button" role="tab" data-view="scheme" aria-selected="' + (st.view === "scheme") + '">' + (ICO.checklist || "") + "Mark scheme</button></div>" +
      (st.view === "paper" ? paper(false) : scheme()) + "</div>";
  }
  function draw(keepScroll) {
    var y = window.scrollY, pv = document.getElementById("rv-pv"), py = pv ? pv.scrollTop : 0, open = !!document.querySelector(".rv-more[open]");
    if (st.vers) st.vers[st.ver] = st.picked;
    root.innerHTML = st.sit && st.picked.length ? sit() :
      '<div class="rv-shell"><div class="rv-side">' + mineBox() + setup() + '</div><div class="rv-preview" id="rv-pv">' + result() + "</div></div>";
    if (keepScroll) window.scrollTo(0, y);
    pv = document.getElementById("rv-pv");
    if (pv && !TOP) pv.scrollTop = py;
    var more = document.querySelector(".rv-more"); if (more && open) more.open = true;
    TOP = false;
    save();
  }
  function msg(t) { var m = document.getElementById("rv-msg"); if (m) m.textContent = t; }

  // ---- printing: only the chosen sheet goes to the printer ----
  function printOut(which) {
    var box = document.getElementById("rv-print");
    if (!box) { box = document.createElement("div"); box.id = "rv-print"; document.body.appendChild(box); }
    var brk = '<div class="rv-break"></div>';
    box.innerHTML = which === "scheme" ? scheme(true) : which === "both" ? paper(true) + brk + scheme(true) :
      which === "ab" && st.vers ? [0, 1].map(function (v) { return asVer(v, function () { return paper(true) + brk + scheme(true); }); }).join(brk) : paper(true);
    document.body.classList.add("rv-printing");
    var done = function () { document.body.classList.remove("rv-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(function () { window.print(); setTimeout(done, 500); }, 50);
  }

  root.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-sub")) { var c = b.getAttribute("data-sub"); st.subs = has(c) ? st.subs.filter(function (x) { return x !== c; }) : st.subs.concat(c); changed(); draw(true); }
    else if (b.hasAttribute("data-many")) {
      var codes = b.getAttribute("data-many").split(" "), all = codes.every(has);
      st.subs = all ? st.subs.filter(function (x) { return codes.indexOf(x) < 0; }) : st.subs.concat(codes.filter(function (x) { return !has(x); }));
      changed(); draw(true);
    }
    else if (b.hasAttribute("data-real")) { st.real = +b.getAttribute("data-real"); changed(); draw(true); }
    else if (b.hasAttribute("data-mix")) { st.mix = b.getAttribute("data-mix"); changed(); draw(true); }
    else if (b.hasAttribute("data-fresh")) { FRESH = !FRESH; try { localStorage.setItem("mbz-revise-fresh", FRESH ? "1" : "0"); } catch (e) {} changed(); draw(true); }
    else if (b.hasAttribute("data-ver")) { useVer(+b.getAttribute("data-ver")); TOP = true; draw(true); }
    else if (b.hasAttribute("data-ab")) {
      if (st.vers) { useVer(0); st.picked = st.vers[0]; st.vers = null; st.ver = 0; }
      else { makeB(); msg(""); }
      TOP = true; draw(true);
      if (st.vers) msg(st.vers[1].some(function (id) { return st.vers[0].indexOf(id) >= 0; }) ? "Version B made. Some questions are in both: tick more topics for more choice." : "Version B made, with none of the same questions.");
    }
    else if (b.hasAttribute("data-keep")) { saveMine(); draw(true); msg("Saved to My papers on this device."); }
    else if (b.hasAttribute("data-open")) {
      var sp = mine()[+b.getAttribute("data-open")]; if (!sp) return;
      st = fresh(); clearInterval(TIMER.id); TIMER = { left: 0, run: false, hidden: false, id: 0 };
      load(sp.h); st.picked = st.picked.filter(function (id) { return !!q(id); });
      TOP = true; draw(false); window.scrollTo(0, 0);
    }
    else if (b.hasAttribute("data-del")) { var dl = mine(); dl.splice(+b.getAttribute("data-del"), 1); keepMine(dl); draw(true); }
    else if (b.hasAttribute("data-weak")) {
      var ws = b.getAttribute("data-weak").split(" ").filter(function (c) { return ORDER.indexOf(c) >= 0; }); if (!ws.length) return;
      saveMine(); clearInterval(TIMER.id); TIMER = { left: 0, run: false, hidden: false, id: 0 };
      st = fresh(); st.subs = ws; st.total = 20; st.title = "My weakest topics"; changed();
      draw(false); window.scrollTo(0, 0);
    }
    else if (b.hasAttribute("data-lines")) { st.lines = b.getAttribute("data-lines"); draw(true); }
    else if (b.hasAttribute("data-qr")) { st.qr = !st.qr; draw(true); }
    else if (b.hasAttribute("data-sit")) {
      st.sit = b.getAttribute("data-sit");
      if (st.sit === "exam") saveMine();
      if (st.sit === "exam" && !TIMER.run && !TIMER.left) startTimer();
      if (st.sit !== "exam") { clearInterval(TIMER.id); TIMER.run = false; }
      draw(false); window.scrollTo(0, 0);
      if (!st.sit) { var rs = document.getElementById("rv-result"); if (rs) rs.scrollIntoView({ block: "start" }); }
    }
    else if (b.hasAttribute("data-timer")) {
      if (b.getAttribute("data-timer") === "hide") TIMER.hidden = !TIMER.hidden;
      else if (TIMER.run) { clearInterval(TIMER.id); TIMER.run = false; } else startTimer();
      draw(true);
    }
    else if (b.hasAttribute("data-got")) {
      var gp = b.getAttribute("data-got").split(":"), an = answers(); an._got = an._got || {}; an._got[gp[0]] = +gp[1]; keepAnswers(an); draw(true);
    }
    else if (b.hasAttribute("data-wipe")) { keepAnswers({}); TIMER.left = 0; st.sit = "exam"; startTimer(); draw(false); window.scrollTo(0, 0); }
    else if (b.hasAttribute("data-copysit")) {
      saveMine(); var sl = linkFor("&v=e");
      (navigator.clipboard ? navigator.clipboard.writeText(sl) : Promise.reject()).then(function () {
        msg("Link copied. Students who open it go straight to this paper on screen.");
      }, function () { msg("Copy this link: " + sl); });
    }
    else if (b.hasAttribute("data-clear")) { st.subs = []; changed(); draw(true); }
    else if (b.hasAttribute("data-mode")) { var md = b.getAttribute("data-mode"); if (md !== st.mode) { st.mode = md; st.picked = []; st.vers = null; st.ver = 0; changed(); } draw(true); }
    else if (b.hasAttribute("data-band")) { st.band = b.getAttribute("data-band"); draw(true); }
    else if (b.hasAttribute("data-add")) {
      var aid = b.getAttribute("data-add"), at = st.picked.indexOf(aid);
      if (at >= 0) st.picked.splice(at, 1); else { st.picked.push(aid); order(); }
      draw(true);
    }
    else if (b.hasAttribute("data-see")) { var rr = document.getElementById("rv-result"); if (rr) rr.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (b.hasAttribute("data-total")) { st.total = +b.getAttribute("data-total"); changed(); draw(true); }
    else if (b.hasAttribute("data-make")) {
      if (!st.subs.length && st.mode !== "real") return;
      pickAll(); st.view = "paper"; TOP = true; draw(true); msg("Picked a new set of questions.");
    }
    else if (b.hasAttribute("data-view")) { st.view = b.getAttribute("data-view"); draw(true); }
    else if (b.hasAttribute("data-swap")) {
      var got = swap(b.getAttribute("data-swap"));
      draw(true);
      msg(got ? "Swapped for another question." : "No other question fits there. Tick more topics for more choice.");
    }
    else if (b.hasAttribute("data-print")) { saveMine(); draw(true); printOut(b.getAttribute("data-print")); }
    else if (b.hasAttribute("data-copy")) {
      saveMine(); draw(true); save();
      var link = location.href;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
        msg("Link copied. Anyone who opens it gets this same paper.");
      }, function () { msg("Copy this link: " + link); });
    }
  });
  root.addEventListener("input", function (ev) {
    if (ev.target.id === "rv-title") { st.title = ev.target.value.slice(0, 80); save(); }
    if (ev.target.id === "rv-total") { var tv = document.getElementById("rv-totv"); if (tv) tv.innerHTML = totLabel(+ev.target.value); }
    if (ev.target.hasAttribute("data-ans")) { var an = answers(); an[ev.target.getAttribute("data-ans")] = ev.target.value.slice(0, 5000); keepAnswers(an); }
  });

  // the slider re-picks once you let go, not on every step
  root.addEventListener("change", function (ev) {
    if (ev.target.id === "rv-total") { st.total = +ev.target.value; changed(); draw(true); }
  });

  load();
  fetch(CFG.bank).then(function (r) { return r.json(); }).then(function (b) {
    BANK = b;
    st.picked = st.picked.filter(function (id) { return !!q(id); });
    if (st.vers) { st.vers = st.vers.map(function (l) { return l.filter(function (id) { return !!q(id); }); }); st.picked = st.vers[st.ver]; }
    if (!st.picked.length && (st.mode === "real" || (st.mode === "auto" && st.subs.length))) pickAll();
    if (st.sit === "exam" && st.picked.length) startTimer(); else st.sit = "";
    draw(false);
    if (GO_RESULT) { var gr = document.getElementById("rv-result"); if (gr) gr.scrollIntoView({ block: "start" }); }
  }, function () { root.innerHTML = "<p>Sorry, the questions didn't load. Check your connection and refresh the page.</p>"; });
})();
