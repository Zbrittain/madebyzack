/* Typing toolkit (Type Trek, Zack 2026-12-09): shared by the Type Trek page (type.js, typegames.js) and the
   hosted Class race / Class test (race.js). window.MBZ_TK:
     kb(opts)            a UK keyboard picture (HTML). opts: lit [ids], next id, learned "letters" (others greyed),
                         fingers (colour keys by finger), small, combo [ids] (held keys, purple)
     keyId(e)            the key id for a KeyboardEvent (physical key: "a", "space", "shift-l", "up" ...)
     idFor(ch)           the key id that types a character, and whether Shift is needed: {id, shift}
     finger(id)          0-8 (8 = thumb), FINGERS names, FCOL colours
     ride(i, w)          a cartoon car or motorbike (SVG) for ride number i (RIDES of them), RIDE_NAME(i)
     typer(el, text, o)  a typing box: type the text, wrong keys flash red and must be fixed by typing the right one.
                         o: {noMistakes, onKey(st, ok), onDone(st), keyboard: element to light the next key in, learned}
                         returns {stop(), st()}; st = {n chars, right, wrong, ms, wpm, acc, bad {char: count}}
     words / passages    helpers that build text from the data file (assets/typing/data.json) */
(function () {
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // ---- fingers -------------------------------------------------------------------------------------
  var FINGERS = ["left little finger", "left ring finger", "left middle finger", "left pointer finger", "right pointer finger",
                 "right middle finger", "right ring finger", "right little finger", "thumb"];
  var FCOL = ["#f7c3cf", "#fcd9a8", "#fbe98f", "#bfe8b8", "#b7ddf5", "#d3c7fa", "#f4c2ea", "#bdebdd", "#e4e1ee"];
  var F = {};
  function set(keys, f) { keys.split(" ").forEach(function (k) { F[k] = f; }); }
  set("` 1 q a z \\ tab caps shift-l ctrl-l", 0); set("2 w s x", 1); set("3 e d c", 2); set("4 5 r t f g v b", 3);
  set("6 7 y u h j n m", 4); set("8 i k ,", 5); set("9 o l .", 6);
  set("0 - = p [ ] ; ' # / backspace enter shift-r ctrl-r up down left right", 7); set("space alt-l altgr win", 8);
  function finger(id) { return F[id] == null ? 8 : F[id]; }

  // ---- the keyboard (UK layout) ----------------------------------------------------------------------
  // [id, label, width in key units, shifted label]
  var ROWS = [
    [["`", "`", 1, "¬"], ["1", "1", 1, "!"], ["2", "2", 1, '"'], ["3", "3", 1, "£"], ["4", "4", 1, "$"], ["5", "5", 1, "%"], ["6", "6", 1, "^"], ["7", "7", 1, "&"], ["8", "8", 1, "*"], ["9", "9", 1, "("], ["0", "0", 1, ")"], ["-", "-", 1, "_"], ["=", "=", 1, "+"], ["backspace", "Backspace", 2]],
    [["tab", "Tab", 1.5], ["q", "Q"], ["w", "W"], ["e", "E"], ["r", "R"], ["t", "T"], ["y", "Y"], ["u", "U"], ["i", "I"], ["o", "O"], ["p", "P"], ["[", "[", 1, "{"], ["]", "]", 1, "}"], ["enter", "Enter", 1.5]],
    [["caps", "Caps Lock", 1.75], ["a", "A"], ["s", "S"], ["d", "D"], ["f", "F"], ["g", "G"], ["h", "H"], ["j", "J"], ["k", "K"], ["l", "L"], [";", ";", 1, ":"], ["'", "'", 1, "@"], ["#", "#", 1, "~"], ["enter2", "", 1.25]],
    [["shift-l", "Shift", 1.25], ["\\", "\\", 1, "|"], ["z", "Z"], ["x", "X"], ["c", "C"], ["v", "V"], ["b", "B"], ["n", "N"], ["m", "M"], [",", ",", 1, "<"], [".", ".", 1, ">"], ["/", "/", 1, "?"], ["shift-r", "Shift", 2.75]],
    [["ctrl-l", "Ctrl", 1.5], ["win", "WIN", 1.25], ["alt-l", "Alt", 1.25], ["space", "", 6.25], ["altgr", "Alt Gr", 1.25], ["ctrl-r", "Ctrl", 1.5]]
  ];
  var ARROW = function (r) { return '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="transform:rotate(' + r + 'deg)"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
  var WINI = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M3 5l8-1v7H3zM13 4l8-1v8h-8zM3 13h8v7l-8-1zM13 13h8v8l-8-1z" fill="currentColor"/></svg>';
  var LABEL = {};
  ROWS.forEach(function (r) { r.forEach(function (k) { LABEL[k[0]] = k[1]; }); });
  LABEL.up = "Up"; LABEL.down = "Down"; LABEL.left = "Left"; LABEL.right = "Right"; LABEL.win = "Windows"; LABEL.space = "Space";
  function name(id) { return LABEL[id] || id.toUpperCase(); }
  function kb(o) {
    o = o || {};
    var lit = {}, combo = {};
    (o.lit || []).forEach(function (k) { lit[k] = 1; });
    (o.combo || []).forEach(function (k) { combo[k] = 1; });
    if (o.next) lit[o.next] = 2;
    var learned = o.learned != null ? String(o.learned) : null;
    function key(k) {
      var id = k[0], w = k[2] || 1, cls = "tk-k";
      if (id === "enter2") id = "enter";
      var isLetter = /^[a-z]$/.test(id), on = learned == null || !isLetter && !/^[0-9]$/.test(id) || learned.indexOf(id) >= 0;
      var style = "--w:" + w + ";";
      if (o.fingers && on) style += "--kc:" + FCOL[finger(id)] + ";";
      if (!on) cls += " tk-off";
      if (o.fingers && on) cls += " tk-fc";
      if (lit[id] === 2) cls += " tk-next";
      else if (lit[id]) cls += " tk-lit";
      if (combo[id]) cls += " tk-combo";
      if (id === "f" || id === "j") cls += " tk-bump";
      var lab = k[0] === "enter2" ? "" : id === "win" ? WINI : esc(k[1]);
      var top = k[3] && !o.small ? '<i class="tk-sh">' + esc(k[3]) + "</i>" : "";
      return '<span class="' + cls + '" style="' + style + '" data-k="' + esc(id) + '">' + top + "<b>" + lab + "</b></span>";
    }
    var rows = ROWS.map(function (r) { return '<div class="tk-row">' + r.map(key).join("") + "</div>"; }).join("");
    var arrows = '<div class="tk-arrows">' + ["up", "left", "down", "right"].map(function (a) {
      var rot = { up: -90, left: 180, down: 90, right: 0 }[a];
      return key([a, ""]).replace("<b></b>", "<b>" + ARROW(rot) + "</b>");
    }).join("") + "</div>";
    return '<div class="tk-kb' + (o.small ? " tk-small" : "") + '" aria-hidden="true"><div class="tk-main">' + rows + "</div>" + (o.noArrows ? "" : arrows) + "</div>";
  }
  // Light keys in a keyboard that's already on the page (no redraw)
  function light(el, next, combo) {
    if (!el) return;
    [].forEach.call(el.querySelectorAll(".tk-next,.tk-combo"), function (k) { k.classList.remove("tk-next"); k.classList.remove("tk-combo"); });
    (combo || []).forEach(function (id) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), function (k) { k.classList.add("tk-combo"); }); });
    if (next) [].forEach.call(el.querySelectorAll('[data-k="' + (next === "\\" ? "\\\\" : next.replace(/"/g, '\\"')) + '"]'), function (k) { k.classList.add("tk-next"); });
  }
  var CODE = { Space: "space", Enter: "enter", NumpadEnter: "enter", Backspace: "backspace", Tab: "tab", CapsLock: "caps", ShiftLeft: "shift-l", ShiftRight: "shift-r",
    ControlLeft: "ctrl-l", ControlRight: "ctrl-r", AltLeft: "alt-l", AltRight: "altgr", MetaLeft: "win", MetaRight: "win", OSLeft: "win",
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Semicolon: ";", Quote: "'", Backslash: "#", IntlBackslash: "\\",
    BracketLeft: "[", BracketRight: "]", Comma: ",", Period: ".", Slash: "/", Minus: "-", Equal: "=", Backquote: "`", Delete: "delete" };
  function keyId(e) {
    var c = e.code || "";
    if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
    if (/^Digit\d$/.test(c)) return c.slice(5);
    return CODE[c] || (e.key && e.key.length === 1 ? e.key.toLowerCase() : "");
  }
  // Which key types a character (UK layout), and does it need Shift?
  var SHIFTED = {};
  ROWS.forEach(function (r) { r.forEach(function (k) { if (k[3]) SHIFTED[k[3]] = k[0]; }); });
  function idFor(ch) {
    if (ch === " ") return { id: "space" };
    if (ch === "\n") return { id: "enter" };
    if (/[a-z]/.test(ch)) return { id: ch };
    if (/[A-Z]/.test(ch)) return { id: ch.toLowerCase(), shift: true };
    if (SHIFTED[ch]) return { id: SHIFTED[ch], shift: true };
    return { id: ch };
  }
  // The Shift on the other hand from the letter
  function shiftFor(id) { return finger(id) <= 3 ? "shift-r" : "shift-l"; }

  // ---- cars and motorbikes (smooth cartoon, like Data Fishing) -----------------------------------------------
  var RIDE_COLS = ["#6d4aff", "#0fa3a3", "#e0662b", "#c2418c", "#3b82c4", "#7a9a1e", "#e8a317", "#d64545", "#2e9e5b", "#8e5cc9", "#5b5f97", "#1f8fd6", "#b5651d", "#e85d9a", "#3d3a4f"];
  var RIDE_CN = ["Purple", "Teal", "Orange", "Pink", "Blue", "Lime", "Gold", "Red", "Green", "Violet", "Night", "Sky", "Copper", "Rose", "Shadow"];
  var SHAPES = ["Bubble", "Racer", "Moto", "Scooter"];
  var RIDES = SHAPES.length * RIDE_COLS.length;
  function RIDE_NAME(i) { i = ((i % RIDES) + RIDES) % RIDES; return RIDE_CN[i % RIDE_COLS.length] + " " + SHAPES[Math.floor(i / RIDE_COLS.length)]; }
  function wheel(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#2a2738"/><circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.45) + '" fill="#c9c7d6"/>'; }
  function mwheel(x, y, r) { var sp = ""; for (var k = 0; k < 6; k++) { var an = k * Math.PI / 3; sp += "M" + x + " " + y + "l" + (Math.cos(an) * r * 0.62).toFixed(1) + " " + (Math.sin(an) * r * 0.62).toFixed(1); }
    return '<g class="tk-wheel"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#2a2738"/><circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.68) + '" fill="#d9d7e4"/><path d="' + sp + '" stroke="#8c8aa0" stroke-width="1.4"/><circle cx="' + x + '" cy="' + y + '" r="2.2" fill="#5a5670"/></g>'; }
  function ride(i, w, face) {
    i = ((i % RIDES) + RIDES) % RIDES;
    var c = RIDE_COLS[i % RIDE_COLS.length], s = Math.floor(i / RIDE_COLS.length), b = "";
    var shadow = '<ellipse cx="50" cy="53" rx="40" ry="3" fill="#1e1b2e" opacity=".14"/>';
    var head = face ? '<g transform="translate(' + (s === 2 ? "28,-4" : s === 3 ? "26,6" : s === 1 ? "50,4" : "46,0") + ') scale(.22)">' + face + "</g>" : "";
    if (s === 0) b = shadow + head + '<path d="M10 38Q10 26 24 24L34 22Q40 8 56 8Q70 8 76 22L84 24Q94 26 94 38Q94 44 88 44L16 44Q10 44 10 38Z" fill="' + c + '"/><path d="M12 38L92 38Q92 44 88 44L16 44Q12 44 12 38Z" fill="#000" opacity=".12"/><path d="M39 23Q44 13 55 13Q66 13 71 23Z" fill="#cfe8ff" opacity="' + (face ? ".55" : "1") + '"/><rect x="54" y="13" width="3" height="10" fill="' + c + '"/><ellipse cx="26" cy="29" rx="8" ry="2.5" fill="#fff" opacity=".35"/><circle cx="89" cy="31" r="3" fill="#ffe28a"/>' + wheel(28, 44, 9) + wheel(76, 44, 9);
    else if (s === 1) b = shadow + head + '<rect x="6" y="22" width="12" height="3" rx="1.5" fill="' + c + '"/><rect x="10" y="24" width="3" height="8" fill="#2a2738"/><path d="M6 38Q8 30 20 28L40 24Q50 16 64 17Q76 18 84 26L92 30Q96 34 95 40L94 44L8 44Q6 42 6 38Z" fill="' + c + '"/><path d="M7 38L95 38L94 44L8 44Z" fill="#000" opacity=".12"/><path d="M47 25Q55 19 64 20Q73 21 78 26Z" fill="#cfe8ff" opacity="' + (face ? ".55" : "1") + '"/><path d="M22 32L60 30" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".4"/><circle cx="91" cy="34" r="2.5" fill="#ffe28a"/>' + wheel(24, 44, 9) + wheel(78, 44, 9);
    // A real-looking motorbike (Zack, 2026-12-11: the old one was "nothing like a motorcycle"): two big spoked wheels, front
    // forks and handlebars, a fuel tank, a seat, an exhaust, and a rider in a helmet leaning forward
    else if (s === 2) b = shadow + mwheel(20, 42, 12) + mwheel(80, 42, 12) +
      '<path d="M80 42L68 16" stroke="#8c8aa0" stroke-width="3.5" stroke-linecap="round"/><path d="M64 14L74 12" stroke="#2a2738" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M20 42L34 30L58 32L68 22" stroke="#4a4760" stroke-width="4" fill="none" stroke-linejoin="round"/><path d="M14 34L30 36" stroke="#b9b7c9" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M44 22Q50 14 62 16L68 22Q62 30 48 30Z" fill="' + c + '"/><path d="M26 26L46 26L46 31L30 32Q24 31 26 26Z" fill="#2a2738"/><rect x="40" y="30" width="16" height="8" rx="3" fill="#5a5670"/><circle cx="70" cy="20" r="2.6" fill="#ffe28a"/>' +
      (face ? head : '<path d="M34 24Q38 12 52 10" stroke="#3d3a4f" stroke-width="7" stroke-linecap="round"/><path d="M50 12L64 16" stroke="#3d3a4f" stroke-width="4" stroke-linecap="round"/><circle cx="52" cy="4" r="8" fill="' + c + '"/><path d="M53 1Q60 1 60 6L53 7Z" fill="#cfe8ff"/>');
    else b = shadow + head + '<path d="M72 12L82 10" stroke="#2a2738" stroke-width="3" stroke-linecap="round"/><path d="M18 40Q20 30 34 32L58 34Q66 20 70 12L75 12Q72 30 80 40Q84 46 76 46L24 46Q16 46 18 40Z" fill="' + c + '"/><path d="M19 41L81 41Q84 46 76 46L24 46Q17 46 19 41Z" fill="#000" opacity=".12"/><ellipse cx="36" cy="30" rx="11" ry="3.5" fill="#2a2738"/><circle cx="76" cy="16" r="3" fill="#ffe28a"/><ellipse cx="62" cy="30" rx="3" ry="7" fill="#fff" opacity=".35"/>' + wheel(26, 46, 8) + wheel(76, 46, 8);
    return '<svg class="tk-ride" viewBox="0 -6 100 62" width="' + (w || 100) + '" aria-hidden="true">' + b + "</svg>";
  }

  // ---- random numbers you can repeat (a seed gives the same text every time) ------------------------------
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = hash(seed); return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---- text from the data file ---------------------------------------------------------------------------
  // D = {words: [...], packs: [{id, name, group, s: [[sentence, level], ...]}], code: [...]}
  var D = null, dataP = null;
  function data(url) {
    if (D) return Promise.resolve(D);
    if (!dataP) dataP = fetch(url || (window.MBZ_TYPE && MBZ_TYPE.data) || "/assets/typing/data.json").then(function (r) { return r.json(); }).then(function (d) { D = d; return d; });
    return dataP;
  }
  function only(w, keys) { for (var i = 0; i < w.length; i++) if (keys.indexOf(w[i]) < 0) return false; return true; }
  // Words that only use these letters (all words when keys is empty)
  function wordsFrom(keys, min, max) {
    var list = (D && D.words) || [];
    return list.filter(function (w) { return w.length >= (min || 1) && w.length <= (max || 99) && (!keys || only(w, keys)); });
  }
  // Practice strings when there aren't enough real words yet: "fjf jff"
  function nonsense(keys, n, r) {
    var out = [], ks = keys.replace(/[^a-z;]/g, "");
    for (var i = 0; i < n; i++) { var len = 2 + Math.floor(r() * 3), w = ""; for (var j = 0; j < len; j++) w += ks[Math.floor(r() * ks.length)]; out.push(w); }
    return out;
  }
  // n words using only these keys (real words where possible)
  function wordLine(keys, n, seed, min, max) {
    var r = rng(seed), real = wordsFrom(keys, min || 2, max || 7), out = [];
    for (var i = 0; i < n; i++) out.push(real.length >= 6 && r() < 0.85 ? real[Math.floor(r() * real.length)] : nonsense(keys, 1, r)[0]);
    return out.join(" ");
  }
  // A passage: sentences from one pack (or every pack) at about this level, until it has enough words
  function passage(o) {
    var r = rng(o.seed || Math.random()), lvl = o.level || 3, want = o.words || 60, pk = (D && D.packs) || [];
    if (lvl <= 2) {   // levels 1 and 2: lower case words only
      var src = [];
      (o.pack ? pk.filter(function (p) { return p.id === o.pack; }) : pk).forEach(function (p) { p.w && (src = src.concat(p.w)); });
      var pool = src.filter(function (w) { return lvl === 1 ? w.length <= 4 : w.length <= 7; });
      if (pool.length < 30) pool = pool.concat(wordsFrom("", lvl === 1 ? 2 : 3, lvl === 1 ? 4 : 6));
      var out = []; for (var i = 0; i < want; i++) out.push(pool[Math.floor(r() * pool.length)]);
      return out.join(" ");
    }
    var packs = o.pack ? pk.filter(function (p) { return p.id === o.pack || p.group === o.pack; }) : pk.filter(function (p) { return p.group !== "code"; });
    if (o.pack === "code") packs = pk.filter(function (p) { return p.group === "code"; });
    var all = [];
    packs.forEach(function (p) { all = all.concat(p.s); });
    if (!all.length) all = [["The quick brown fox jumps over the lazy dog.", 4]];
    // Closest level first, then the next closest
    var got = [], n = 0, used = {};
    for (var d = 0; d <= 9 && n < want; d++) {
      var pick = shuffle(all.filter(function (x) { return Math.abs(x[1] - lvl) === d; }), r);
      for (var j = 0; j < pick.length && n < want; j++) { if (used[pick[j][0]]) continue; used[pick[j][0]] = 1; got.push(pick[j][0]); n += pick[j][0].split(/\s+/).length; }
    }
    return got.join(o.pack === "code" ? "\n" : " ");
  }

  // ---- the typing box ------------------------------------------------------------------------------------
  // Type each character in turn. A wrong key flashes red and counts as a mistake; type the right one to go on
  // (so there's never a pile of mistakes to undo). No mistakes mode: the first mistake ends it.
  function stats(st) {
    var ms = st.t0 ? (st.t1 || Date.now()) - st.t0 : 0, min = Math.max(ms, 1000) / 60000;
    st.ms = ms; st.wpm = Math.round(st.right / 5 / min); st.acc = st.right + st.wrong ? Math.round(100 * st.right / (st.right + st.wrong)) : 100;
    if (!st.right) st.wpm = 0;
    return st;
  }
  function typer(el, text, o) {
    o = o || {};
    var st = { n: text.length, pos: 0, right: 0, wrong: 0, t0: 0, t1: 0, bad: {}, words: 0, done: false };
    el.classList.add("tk-typer");
    // Each word is kept together (so a line never breaks in the middle of a word); each character is its own span
    var html = "", inWord = false;
    text.split("").forEach(function (ch, i) {
      var sp = ch === " " || ch === "\n";
      if (!sp && !inWord) { html += '<span class="tk-w">'; inWord = true; }
      if (sp && inWord) { html += "</span>"; inWord = false; }
      html += '<span data-i="' + i + '"' + (ch === "\n" ? ' class="tk-nl"' : "") + ">" + (ch === " " ? " " : ch === "\n" ? "\u21b5\n" : esc(ch)) + "</span>";
    });
    if (inWord) html += "</span>";
    el.innerHTML = '<div class="tk-text" aria-live="off">' + html + "</div>";
    var box = el.querySelector(".tk-text"), spans = box.querySelectorAll("[data-i]");
    function show() {
      var cur = spans[st.pos];
      [].forEach.call(box.querySelectorAll(".tk-cur"), function (s) { s.classList.remove("tk-cur"); });
      if (cur) {
        cur.classList.add("tk-cur");
        var top = cur.offsetTop, lh = cur.offsetHeight || 30;
        if (top - box.scrollTop > lh * 1.2 || top < box.scrollTop) box.scrollTop = Math.max(0, top - lh);
      }
      if (o.keyboard) {
        var ch = text[st.pos], k = ch == null ? null : idFor(ch);
        light(o.keyboard, k && k.id, k && k.shift ? [shiftFor(k.id)] : []);
      }
    }
    function onKey(e) {
      if (st.done || e.ctrlKey || e.metaKey || e.altKey) return;
      if (o.active && !o.active()) return;
      var want = text[st.pos], k = e.key;
      if (k === "Enter") k = "\n";
      if (k === "Tab") { e.preventDefault(); return; }
      if (k.length !== 1 && k !== "\n") return;
      e.preventDefault();
      if (!st.t0) st.t0 = Date.now();
      var cur = spans[st.pos];
      if (k === want) {
        cur.classList.remove("tk-bad"); cur.classList.add(cur.getAttribute("data-miss") ? "tk-fixed" : "tk-ok");
        st.right++; st.pos++;
        if (want === " " || want === "\n" || st.pos === text.length) st.words++;
        if (o.onKey) o.onKey(stats(st), true);
        if (st.pos >= text.length) { st.done = true; st.t1 = Date.now(); stop(); if (o.onDone) o.onDone(stats(st)); return; }
      } else {
        st.wrong++; st.bad[want] = (st.bad[want] || 0) + 1;
        cur.classList.remove("tk-bad"); void cur.offsetWidth; cur.classList.add("tk-bad"); cur.setAttribute("data-miss", "1");
        if (o.onKey) o.onKey(stats(st), false);
        if (o.noMistakes) { st.done = true; st.t1 = Date.now(); st.failed = true; stop(); if (o.onDone) o.onDone(stats(st)); return; }
      }
      show();
    }
    function stop() { document.removeEventListener("keydown", onKey, true); }
    document.addEventListener("keydown", onKey, true);
    setTimeout(show, 0);
    return { stop: stop, st: function () { return stats(st); }, finish: function () { if (!st.done) { st.done = true; st.t1 = Date.now(); stop(); } return stats(st); } };
  }

  // ---- reading aloud (the device's own voice) ---------------------------------------------------------------
  function say(t) { try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = "en-GB"; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) {} }

  window.MBZ_TK = { kb: kb, light: light, keyId: keyId, idFor: idFor, shiftFor: shiftFor, finger: finger, FINGERS: FINGERS, FCOL: FCOL, name: name,
    ride: ride, RIDES: RIDES, RIDE_NAME: RIDE_NAME, rng: rng, hash: hash, shuffle: shuffle, data: data, D: function () { return D; },
    wordsFrom: wordsFrom, wordLine: wordLine, nonsense: nonsense, passage: passage, typer: typer, stats: stats, say: say, esc: esc };
})();
