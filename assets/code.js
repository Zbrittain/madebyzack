// Code editor (/code/): a Python editor (Skulpt, runs in the browser, input() works) and an HTML/CSS editor
// with a live preview. Built for pupils who find coding hard: big buttons, plain-English error help,
// symbol buttons for the hard-to-find keys, and work that saves on this computer by itself.
// Links: /code/#python and /code/#html open one editor straight away.
(function () {
  var root = document.getElementById("ce");
  if (!root) return;
  var IC = window.MBZ_CODE_ICONS || {};
  // Lesson mode (/code/<language>/<lesson>/): one editor, the lesson's own starting code, saved under the
  // lesson's name only (never to the account), and it tells the lesson (learn.js) what the pupil typed and what ran.
  var LES = window.MBZ_LESSON || null;
  var tell = function (name, detail) { root.dispatchEvent(new CustomEvent(name, { detail: detail })); };
  var ic = function (n) { return IC[n] || ""; };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  function keep(k, v) {   // save a file of code: here, and to the account if signed in
    if (LES) { store.set("mbz-learn-" + LES.id + "-" + k, v); return; }
    store.set("mbz-code-" + k, v); store.set("mbz-code-at", String(Math.floor(Date.now() / 1000)));
    acct.push(k, v);
  }
  // Signed in: work also saves to the account (POST /code), so it follows the pupil to another computer.
  // Not signed in: it stays in this browser only. The newest copy wins when the page opens.
  var acct = {
    on: function () { return !LES && !!(window.MBZA && MBZA.load("mbz-session")); },
    t: null, dirty: {},
    push: function (k, v) {
      if (!acct.on()) return;
      acct.dirty[k] = v; clearTimeout(acct.t);
      acct.t = setTimeout(function () {
        var body = acct.dirty; acct.dirty = {};
        MBZA.call("POST", "/code", body).then(function (j) { if (j && j.at) store.set("mbz-code-at", String(j.at)); acct.say(j && j.saved ? "Saved to your account" : "Couldn't save to your account"); },
          function () { acct.say("Couldn't save to your account"); });
      }, 2500);
    },
    say: function (msg) { document.querySelectorAll(".ce-saved").forEach(function (el) { el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("on"); }, 2500); }); },
    pull: function () {
      if (!acct.on()) return Promise.resolve();
      return MBZA.call("GET", "/code").then(function (j) {
        var c = j && j.code;
        if (!c || !c.at || c.at <= +store.get("mbz-code-at", "0")) return;
        ["py", "html", "css"].forEach(function (k) { if (typeof c[k] === "string") store.set("mbz-code-" + k, c[k]); });
        store.set("mbz-code-at", String(c.at)); return true;
      }, function () {});
    }
  };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };

  // ---- starter code and examples --------------------------------------------------------------------------
  var PY_START = '# Write your Python code here, then press Run.\n\nname = input("What is your name? ")\nprint("Hello", name)\n';
  var PY_EX = [
    ["Say hello", "print()", '# print() shows words on the screen\nprint("Hello, world!")\nprint("I am learning Python.")\n'],
    ["Ask a question", "input()", '# input() asks a question and waits for an answer\nname = input("What is your name? ")\nage = int(input("How old are you? "))\nprint("Hello", name)\nprint("Next year you will be", age + 1)\n'],
    ["If and else", "if", 'mark = int(input("Type a mark out of 10: "))\n\nif mark >= 5:\n    print("Well done, you passed!")\nelse:\n    print("Keep trying!")\n'],
    ["Count with a loop", "for", '# a for loop repeats code\nfor number in range(1, 11):\n    print(number)\n\nprint("Done!")\n'],
    ["Guess the number", "while", 'import random\n\nsecret = random.randint(1, 10)\nguess = 0\n\nwhile guess != secret:\n    guess = int(input("Guess my number (1 to 10): "))\n    if guess < secret:\n        print("Too low")\n    elif guess > secret:\n        print("Too high")\n\nprint("You got it!")\n'],
    ["Read a file", "open()", '# read a text file (see the Files tab)\nfile = open("names.txt", "r")\n\nfor line in file:\n    print("Hello", line.strip())\n\nfile.close()\n', ["names.txt"]],
    ["Write a file", "write()", '# make a new file (it shows in the Files tab)\nfile = open("my-list.txt", "w")\nfile.write("Bread\\n")\nfile.write("Milk\\n")\nfile.close()\n\nprint("Saved! Look in the Files tab.")\n'],
    ["Draw a shape", "turtle", '# turtle draws pictures\nimport turtle\n\npen = turtle.Turtle()\npen.color("purple")\npen.pensize(4)\n\nfor side in range(4):\n    pen.forward(120)\n    pen.right(90)\n']
  ];
  var HTML_START = "<h1>My web page</h1>\n<p>Write your words here.</p>\n";
  var CSS_START = "body {\n  font-family: Arial;\n  background-color: lightyellow;\n}\n\nh1 {\n  color: darkblue;\n}\n";
  var HTML_EX = [
    ["My first page", "h1, p", "<h1>My first web page</h1>\n<p>This is a paragraph.</p>\n<p>This is another paragraph.</p>\n",
      "body {\n  font-family: Arial;\n}\n"],
    ["About me", "colours", "<h1>All about me</h1>\n<h2>My hobbies</h2>\n<p>I like football and drawing.</p>\n<h2>My favourite food</h2>\n<p>Pizza!</p>\n",
      "body {\n  font-family: Arial;\n  background-color: lavender;\n}\n\nh1 {\n  color: purple;\n  text-align: center;\n}\n\nh2 {\n  color: teal;\n}\n"],
    ["A list", "ul, li", "<h1>My shopping list</h1>\n<ul>\n  <li>Bread</li>\n  <li>Milk</li>\n  <li>Apples</li>\n</ul>\n",
      "body {\n  font-family: Arial;\n}\n\nli {\n  font-size: 24px;\n  color: darkgreen;\n}\n"],
    ["A table", "table", "<h1>My timetable</h1>\n<table>\n  <tr>\n    <th>Day</th>\n    <th>Lesson</th>\n  </tr>\n  <tr>\n    <td>Monday</td>\n    <td>Computing</td>\n  </tr>\n  <tr>\n    <td>Tuesday</td>\n    <td>Maths</td>\n  </tr>\n</table>\n",
      "body {\n  font-family: Arial;\n}\n\ntable {\n  border-collapse: collapse;\n}\n\nth, td {\n  border: 2px solid black;\n  padding: 10px;\n}\n\nth {\n  background-color: lightblue;\n}\n"],
    ["A link and a button", "a, button", '<h1>Useful links</h1>\n<p>Visit <a href="https://www.bbc.co.uk/bitesize">BBC Bitesize</a> to revise.</p>\n<button>Click me</button>\n',
      "body {\n  font-family: Arial;\n}\n\na {\n  color: blue;\n  font-size: 20px;\n}\n\nbutton {\n  font-size: 20px;\n  padding: 10px 20px;\n  background-color: orange;\n  border-radius: 8px;\n}\n"]
  ];
  // the symbol buttons: [what to type, name read out, caret move back]
  var SYM = {
    py: [["(  )", "brackets", "()", 1], ['"  "', "speech marks", '""', 1], [":", "colon", ":"], ["=", "equals", " = "], ["==", "double equals", " == "],
         ["<", "less than", " < "], [">", "greater than", " > "], [",", "comma", ", "], ["#", "hash (comment)", "# "], ["[  ]", "square brackets", "[]", 1]],
    html: [["<  >", "angle brackets", "<>", 1], ["</", "closing tag", "</"], ["/", "slash", "/"], ['"  "', "speech marks", '""', 1], ["=", "equals", "="]],
    css: [["{  }", "curly brackets", "{\n  \n}", 2], [":", "colon", ": "], [";", "semicolon", ";"], ["#", "hash", "#"], [".", "full stop", "."]]
  };

  // ---- the code box: a textarea on top of a coloured copy, with line numbers -------------------------------
  function Editor(host, lang, value, onChange) {
    host.innerHTML = '<div class="ce-gut" aria-hidden="true"></div><div class="ce-box"><pre class="ce-hl" aria-hidden="true"></pre>' +
      '<div class="ce-errline" hidden></div><div class="ce-curline" hidden><span>runs next</span></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Your ' + (lang === "py" ? "Python" : lang.toUpperCase()) + ' code"></textarea></div>';
    var ta = host.querySelector("textarea"), hl = host.querySelector("pre"), gut = host.querySelector(".ce-gut"), errl = host.querySelector(".ce-errline"), curl = host.querySelector(".ce-curline");
    var me = { ta: ta, lang: lang };
    function paint() {
      var v = ta.value;
      hl.innerHTML = colour(v, me.lang) + "\n ";
      var n = v.split("\n").length, s = "";
      for (var i = 1; i <= n; i++) s += i + "\n";
      gut.textContent = s;
      sync();
    }
    function sync() {
      hl.style.transform = "translate(" + -ta.scrollLeft + "px," + -ta.scrollTop + "px)";
      gut.style.transform = "translateY(" + -ta.scrollTop + "px)";
      errl.style.transform = curl.style.transform = "translateY(" + -ta.scrollTop + "px)";
    }
    // Undo and Redo (Zack, 2026-12-11): our own history, because putting code in by a button (Show me, Start
    // again, the symbol keys) breaks the browser's own undo. Typing is grouped: one step per pause.
    var hist = [{ v: value, s: 0 }], hi = 0, histT = 0;
    function snap() {
      clearTimeout(histT); histT = 0;
      if (hist[hi].v === ta.value) return;
      hist = hist.slice(0, hi + 1); hist.push({ v: ta.value, s: ta.selectionStart }); if (hist.length > 200) hist.shift(); hi = hist.length - 1; me.onHist();
    }
    function go(d) {
      if (histT) snap();
      var n = hi + d; if (n < 0 || n >= hist.length) return;
      hi = n; ta.value = hist[hi].v; ta.setSelectionRange(hist[hi].s, hist[hi].s); me.mark(0); paint(); onChange(ta.value); me.onHist();
    }
    me.undo = function () { go(-1); ta.focus(); };
    me.redo = function () { go(1); ta.focus(); };
    me.can = function () { return { undo: hi > 0 || (!!histT && hist[hi].v !== ta.value), redo: hi < hist.length - 1 && !histT }; };
    me.onHist = function () {};
    me.set = function (v, fresh) { ta.value = v; me.mark(0); paint(); if (fresh) { clearTimeout(histT); histT = 0; hist = [{ v: v, s: 0 }]; hi = 0; me.onHist(); } else snap(); };
    me.get = function () { return ta.value; };
    me.setLang = function (l) { me.lang = l; ta.setAttribute("aria-label", "Your " + l.toUpperCase() + " code"); paint(); };
    function band(el, line) {
      if (!line) { el.hidden = true; return; }
      var lh = parseFloat(getComputedStyle(ta).lineHeight) || 24, pad = parseFloat(getComputedStyle(ta).paddingTop) || 0;
      el.style.top = (pad + (line - 1) * lh) + "px"; el.style.height = lh + "px"; el.hidden = false;
      var y = pad + (line - 1) * lh;   // keep the line in view
      if (y < ta.scrollTop || y + lh > ta.scrollTop + ta.clientHeight) { ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); sync(); }
    }
    me.mark = function (line) { band(errl, line); };   // highlight one line in red (0 = none)
    me.cur = function (line) { band(curl, line); };    // the line that runs next when stepping
    me.lock = function (on) { ta.readOnly = !!on; host.classList.toggle("ce-locked", !!on); };
    me.insert = function (text, back) {
      ta.focus();
      var s = ta.selectionStart, e = ta.selectionEnd;
      if (text.indexOf("\n") >= 0) {   // keep the line's indent for multi-line inserts
        var ls = ta.value.lastIndexOf("\n", s - 1) + 1, ind = /^[ \t]*/.exec(ta.value.slice(ls))[0];
        text = text.replace(/\n/g, "\n" + ind);
        if (back === 2) back = ind.length + 2;
      }
      ta.setRangeText(text, s, e, "end");
      if (back) { var p = ta.selectionStart - back; ta.setSelectionRange(p, p); }
      changed();
    };
    function changed() { me.mark(0); paint(); onChange(ta.value); clearTimeout(histT); histT = setTimeout(snap, 600); me.onHist(); }
    ta.addEventListener("input", changed);
    ta.addEventListener("scroll", sync);
    ta.addEventListener("keydown", function (ev) {
      var ind = me.lang === "py" ? "    " : "  ", k = (ev.key || "").toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (k === "z" || k === "y")) {   // Ctrl+Z undo, Ctrl+Y or Ctrl+Shift+Z redo (Cmd on a Mac)
        ev.preventDefault(); if (k === "y" || ev.shiftKey) me.redo(); else me.undo(); return;
      }
      if (ev.key === "Tab" && !ev.ctrlKey && !ev.altKey) {
        ev.preventDefault();
        var s = ta.selectionStart, ls = ta.value.lastIndexOf("\n", s - 1) + 1;
        if (ev.shiftKey) {   // move the line back
          var m = /^ {1,4}|^\t/.exec(ta.value.slice(ls));
          if (m) { var cut = me.lang === "py" ? m[0].length : Math.min(2, m[0].length); ta.setRangeText("", ls, ls + cut, "preserve"); ta.setSelectionRange(Math.max(ls, s - cut), Math.max(ls, s - cut)); changed(); }
        } else { ta.setRangeText(ind, s, ta.selectionEnd, "end"); changed(); }
      } else if (ev.key === "Enter" && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
        // keep the indent of the line above; after a colon (Python) or { (CSS) indent one more step
        var p = ta.selectionStart, start = ta.value.lastIndexOf("\n", p - 1) + 1, line = ta.value.slice(start, p);
        var cur = /^[ \t]*/.exec(line)[0].replace(/\t/g, ind);   // a pasted tab becomes one indent step, so Python never sees mixed tabs and spaces
        if ((me.lang === "py" && /:\s*(#.*)?$/.test(line)) || (me.lang === "css" && /\{\s*$/.test(line))) cur += ind;
        ev.preventDefault();
        ta.setRangeText("\n" + cur, p, ta.selectionEnd, "end");
        changed();
      } else if (ev.key === "Backspace" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ta.selectionStart === ta.selectionEnd) {
        // in the indent at the start of a line, Backspace removes one whole step (like a tab), not one space
        var q = ta.selectionStart, ls2 = ta.value.lastIndexOf("\n", q - 1) + 1, before = ta.value.slice(ls2, q);
        if (before.length && /^ +$/.test(before)) {
          var cut2 = before.length % ind.length || ind.length;
          ev.preventDefault(); ta.setRangeText("", q - cut2, q, "end"); changed();
        }
      }
    });
    if (window.ResizeObserver) new ResizeObserver(function () { sync(); }).observe(ta);
    ta.value = value; paint();
    return me;
  }

  // colours: Python like IDLE (same classes as the rest of the site), HTML and CSS in the same palette
  var PYKW = {}, PYBI = {};
  ("and as assert break class continue def del elif else except finally for from global if import in is lambda not or pass raise return try while with yield True False None").split(" ").forEach(function (w) { PYKW[w] = 1; });
  ("print input int str float len range round bool list abs max min sum sorted chr ord type open").split(" ").forEach(function (w) { PYBI[w] = 1; });
  function span(c, s) { return '<span class="' + c + '">' + esc(s) + "</span>"; }
  function colour(t, lang) {
    var out = "", i = 0, m, re;
    if (lang === "py") {
      re = /(#.*$)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|[fF]?"(?:[^"\\\n]|\\.)*"?|[fF]?'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm;
      var prevDef = false;
      while ((m = re.exec(t))) {
        out += esc(t.slice(i, m.index)); var s = m[0], c = "";
        if (m[1]) c = "c-com"; else if (m[2]) c = "c-str"; else if (m[3]) c = "c-num";
        else if (m[4]) { if (prevDef) c = "c-def"; else if (PYKW[s]) c = "c-kw"; else if (PYBI[s] && /^\s*\(/.test(t.slice(re.lastIndex))) c = "c-bi"; }
        prevDef = !!m[4] && (s === "def" || s === "class");
        out += c ? span(c, s) : esc(s); i = re.lastIndex;
      }
    } else if (lang === "html") {
      re = /(<!--[\s\S]*?(?:-->|$))|(<\/?)([A-Za-z][\w-]*)|("[^"\n]*"?)|(\b[\w-]+)(?==)|(\/?>)/g;
      var inTag = false;
      while ((m = re.exec(t))) {
        out += esc(t.slice(i, m.index));
        if (m[1]) out += span("c-com", m[1]);
        else if (m[2]) { out += span("c-tag", m[2]) + span("c-tag", m[3]); inTag = true; }
        else if (m[4]) out += inTag ? span("c-str", m[4]) : esc(m[4]);
        else if (m[5]) out += inTag ? span("c-kw", m[5]) : esc(m[5]);
        else if (m[6]) { out += inTag ? span("c-tag", m[6]) : esc(m[6]); inTag = false; }
        i = re.lastIndex;
      }
    } else {
      re = /(\/\*[\s\S]*?(?:\*\/|$))|([\w-]+)(\s*:)(?=[^{}]*;|[^{}]*\})|("[^"\n]*"?|'[^'\n]*'?)|([^{}\n;:][^{};]*?)(?=\s*\{)/g;
      while ((m = re.exec(t))) {
        out += esc(t.slice(i, m.index));
        if (m[1]) out += span("c-com", m[1]);
        else if (m[2]) out += span("c-kw", m[2]) + esc(m[3]);
        else if (m[4]) out += span("c-str", m[4]);
        else if (m[5]) out += span("c-tag", m[5]);
        i = re.lastIndex;
      }
    }
    return out + esc(t.slice(i));
  }

  function symbar(ed, which) {
    var bar = document.createElement("div");
    bar.className = "ce-sym"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Type a symbol");
    function fill(w) {
      bar.innerHTML = '<span class="ce-symlbl">Tap to type:</span>' + SYM[w].map(function (s, i) {
        return '<button type="button" data-i="' + i + '" aria-label="Type ' + esc(s[1]) + '" title="' + esc(s[1]) + '">' + esc(s[0]) + "</button>"; }).join("") +
        '<button type="button" data-tab aria-label="Move the line in (indent)" title="Indent: move the line in">' + ic("arrowright") + "<span>Indent</span></button>";
      bar.querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { var s = SYM[w][+b.getAttribute("data-i")]; ed.insert(s[2], s[3]); }; });
      bar.querySelector("[data-tab]").onclick = function () {
        var ta = ed.ta, s = ta.selectionStart, ls = ta.value.lastIndexOf("\n", s - 1) + 1;
        ta.focus(); ta.setRangeText(ed.lang === "py" ? "    " : "  ", ls, ls, "end"); ta.dispatchEvent(new Event("input"));
      };
    }
    fill(which); bar.fill = fill;
    return bar;
  }

  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  // "Copy as picture": the code box as a PNG (same colours, line numbers) on the clipboard, to paste into
  // worksheets, slides and evidence. Browsers that can't copy pictures download the PNG instead.
  function codePng(ed, title, fname, btn) {
    var hl = ed.ta.parentNode.querySelector(".ce-hl"), cs = getComputedStyle(ed.ta);
    var lines = [[]], base = getComputedStyle(hl).color || "#e6edf3";
    hl.childNodes.forEach(function (n) {
      var col = n.nodeType === 1 ? getComputedStyle(n).color : base;
      String(n.textContent).split("\n").forEach(function (part, i) { if (i) lines.push([]); if (part) lines[lines.length - 1].push([part.replace(/\t/g, "    "), col]); });
    });
    while (lines.length > 1 && !lines[lines.length - 1].map(function (s) { return s[0]; }).join("").trim()) lines.pop();
    var fs = 18, lh = 28, pad = 22, font = fs + "px " + cs.fontFamily, sc = 2;
    var c = document.createElement("canvas"), x = c.getContext("2d"); x.font = font;
    var gw = x.measureText(String(lines.length)).width + 30, w = 0;
    lines.forEach(function (l) { var t = l.map(function (s) { return s[0]; }).join(""); w = Math.max(w, x.measureText(t).width); });
    var W = Math.ceil(Math.max(420, gw + w + pad * 2)), top = 46, H = top + pad + lines.length * lh + pad - 6;
    c.width = W * sc; c.height = H * sc; x = c.getContext("2d"); x.scale(sc, sc);
    x.fillStyle = "#121417"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#1d2126"; x.fillRect(0, 0, W, top);
    ["#ff5f57", "#febc2e", "#28c840"].forEach(function (k, i) { x.fillStyle = k; x.beginPath(); x.arc(20 + i * 20, top / 2, 6, 0, 7); x.fill(); });
    x.font = "600 15px " + getComputedStyle(document.body).fontFamily; x.fillStyle = "#c9d1d9"; x.textBaseline = "middle";
    x.fillText(title, 90, top / 2);
    x.font = font; x.textBaseline = "alphabetic";
    lines.forEach(function (l, i) {
      var y = top + pad + i * lh + fs;
      x.fillStyle = "#6e7681"; x.textAlign = "right"; x.fillText(String(i + 1), gw - 14, y); x.textAlign = "left";
      var cx = gw + 6; l.forEach(function (s) { x.fillStyle = s[1]; x.fillText(s[0], cx, y); cx += x.measureText(s[0]).width; });
    });
    function say(t) { pop(btn, t); btn.classList.add("ce-done"); clearTimeout(btn._t); btn._t = setTimeout(function () { btn.classList.remove("ce-done"); }, 2500); }
    var blob = new Promise(function (ok) { c.toBlob(ok, "image/png"); });
    function save() {
      blob.then(function (b) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fname;
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        say("Saved as a picture file");
      });
    }
    if (!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem)) { save(); return; }
    navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function () { say("Copied! Paste with Ctrl V"); }, save);
  }
  function openFile(accept, cb) {
    var f = document.createElement("input"); f.type = "file"; f.accept = accept;
    f.onchange = function () { var file = f.files[0]; if (!file) return; var r = new FileReader(); r.onload = function () { cb(String(r.result), file.name); }; r.readAsText(file); };
    f.click();
  }
  // "Start again" asks to be pressed twice, so work is never wiped by one slip
  // Undo, Redo and Start again sit in the editor's top bar (Zack, 2026-12-11)
  function histBtns() {
    return '<span class="ce-hist"><button type="button" class="ce-hb" data-undo2 title="Undo (Ctrl + Z)" disabled>' + ic("undo") + '<span>Undo</span></button>' +
      '<button type="button" class="ce-hb" data-redo2 title="Redo (Ctrl + Y)" disabled>' + ic("redo") + '<span>Redo</span></button>' +
      '<button type="button" class="ce-hb" data-reset title="Put the starting code back">' + ic("cycle") + "<span>Start again</span></button></span>";
  }
  function wireHist(pane, ed) {
    var u = pane.querySelector("[data-undo2]"), r = pane.querySelector("[data-redo2]");
    ed.onHist = function () { var c = ed.can(); u.disabled = !c.undo; r.disabled = !c.redo; };
    u.onclick = function () { ed.undo(); }; r.onclick = function () { ed.redo(); };
  }
  // Feedback floats in a little bubble above the button, so buttons never change size or move (Zack, 2026-12-11)
  function pop(btn, text, ms) {
    var b = btn._pop;
    if (!b) { b = btn._pop = document.createElement("span"); b.className = "ce-pop"; b.setAttribute("role", "status"); btn.appendChild(b); }
    b.textContent = text; b.hidden = false; clearTimeout(b._t);
    b._t = setTimeout(function () { b.hidden = true; }, ms || 2500);
  }
  function twice(btn, label, fn) {
    btn.addEventListener("click", function () {
      if (btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.classList.add("ce-sure"); pop(btn, "Press again to wipe your code", 4000);
        clearTimeout(btn._t); btn._t = setTimeout(function () { btn.dataset.sure = ""; btn.classList.remove("ce-sure"); }, 4000); return; }
      btn.dataset.sure = ""; btn.classList.remove("ce-sure"); if (btn._pop) btn._pop.hidden = true; fn();
    });
  }
  function exPanel(list, pick) {
    return '<div class="ce-ex" hidden><p class="ce-exh">Pick an example. It replaces the code in the box (download yours first if you want to keep it).</p><div class="ce-exl">' +
      list.map(function (x, i) { return '<button type="button" data-ex="' + i + '"><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></button>"; }).join("") + "</div></div>";
  }
  function saved(el) { el.textContent = acct.on() ? "Saving..." : "Saved on this computer"; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("on"); }, 1200); }

  function load(k, d) { return LES ? store.get("mbz-learn-" + LES.id + "-" + k, d) : store.get("mbz-code-" + k, d); }
  if (LES) { PY_START = LES.py || ""; HTML_START = LES.html || ""; CSS_START = LES.css || ""; }
  window.mbzCodeColour = colour;

  // ---- choosing an editor ----------------------------------------------------------------------------------
  var pick = root.querySelector(".ce-pick"), panes = { python: root.querySelector("#ce-python"), html: root.querySelector("#ce-html") }, built = {};
  function show(which, focus) {
    Object.keys(panes).forEach(function (k) { if (panes[k]) panes[k].hidden = k !== which; });
    if (pick) pick.querySelectorAll("[data-go]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-go") === which ? "true" : "false"); });
    if (pick) pick.classList.toggle("ce-small", !!which);
    if (!which) return;
    if (!built[which]) { built[which] = true; (which === "python" ? buildPy : buildHtml)(panes[which]); }
    if (LES) return;
    store.set("mbz-code-last", which);
    if (location.hash !== "#" + which) history.replaceState(null, "", "#" + which);
    if (focus) { var t = panes[which].querySelector("textarea"); if (t) t.focus(); }
  }
  if (pick) pick.querySelectorAll("[data-go]").forEach(function (b) { b.onclick = function () { show(b.getAttribute("data-go"), true); }; });
  if (!LES) window.addEventListener("hashchange", function () { var h = location.hash.slice(1); if (panes[h]) show(h); });

  // ---- Python ------------------------------------------------------------------------------------------------
  function buildPy(pane) {
    var tool = function (k, i, l) { return '<button type="button" class="ce-tb" data-' + k + ">" + ic(i) + "<span>" + l + "</span></button>"; };
    pane.innerHTML =
      '<div class="ce-win"><div class="ce-wbar">' +
      '<button type="button" class="ce-run" data-run title="Run (Ctrl + Enter)">' + ic("play") + "<span>Run</span></button>" +
      '<button type="button" class="ce-step" data-step title="Run one line at a time">' + ic("stairs") + "<span>Step</span></button>" +
      '<button type="button" class="ce-run" data-next hidden>' + ic("stairs") + "<span>Next line</span></button>" +
      '<button type="button" class="ce-step" data-finish hidden>' + ic("play") + "<span>Run to the end</span></button>" +
      '<button type="button" class="ce-stop" data-stop hidden>' + ic("xcircle") + "<span>Stop</span></button>" +
      '<span class="ce-status" aria-live="polite"></span><span class="ce-saved" aria-live="polite"></span>' + histBtns() + '</div>' +
      '<div class="ce-wbody"><div class="ce-wleft"><div class="ce-ed"></div><div class="ce-symhost"></div></div>' +
      '<div class="ce-wright"><div class="ce-tabs"><div role="tablist" aria-label="Output" style="display:contents"><button type="button" role="tab" data-tab="out" aria-selected="true">' + ic("terminal") + "<span>Output</span></button>" +
      '<button type="button" role="tab" data-tab="draw" aria-selected="false" hidden>' + ic("pen") + "<span>Drawing</span></button>" +
      '<button type="button" role="tab" data-tab="files" aria-selected="false">' + ic("folder") + '<span>Files <span class="ce-fsn"></span></span></button>' +
      '</div><button type="button" class="ce-clear" data-clear>Clear</button></div>' +
      '<div class="ce-out" data-panel="out" role="log" aria-live="polite" tabindex="0"><p class="ce-hint">Press <b>Run</b> and what your program prints shows up here. Press <b>Step</b> to run it one line at a time.</p></div>' +
      '<div class="ce-turtle" data-panel="draw" hidden><div id="ce-turtle-c"></div></div>' +
      '<div class="ce-fs" data-panel="files" hidden></div>' +
      '<div class="ce-vars"><div class="ce-vh">' + ic("box") + "<b>Variables</b><span>what each one holds</span></div><div class=\"ce-vt\"><p class=\"ce-vnone\">Variables show here when your program runs.</p></div></div>" +
      "</div></div>" +
      '<div class="ce-wfoot">' + (LES ? "" : tool("exbtn", "book", "Examples")) + tool("dl", "file", "Download") + tool("png", "image", "Copy as picture") + (LES ? "" : tool("open", "folder", "Open a file")) + "</div>" + (LES ? "" : exPanel(PY_EX)) + "</div>" +
      '<div class="ce-err" hidden></div>';
    var $ = function (s) { return pane.querySelector(s); };
    var out = $(".ce-out"), errBox = $(".ce-err"), savedEl = $(".ce-saved"), turt = $(".ce-turtle"), status = $(".ce-status"), vt = $(".ce-vt");
    var B = { run: $("[data-run]"), step: $("[data-step]"), next: $("[data-next]"), finish: $("[data-finish]"), stop: $("[data-stop]") };
    var ed = Editor($(".ce-ed"), "py", load("py", PY_START), function (v) { keep("py", v); saved(savedEl); errBox.hidden = true; tell("mbz:typed", { py: v }); });
    if (LES) root.mbzSet = function (v) { if (running) stop(); ed.set(v); keep("py", v); errBox.hidden = true; tell("mbz:typed", { py: v }); };
    $(".ce-symhost").appendChild(symbar(ed, "py")); wireHist(pane, ed);
    // "Try it in the editor" on a How do I card (/code/help/): load that example; Undo gets the pupil's code back
    var triedPy = null;
    if (!LES) try { triedPy = JSON.parse(sessionStorage.getItem("mbz-code-try") || "null"); if (triedPy && triedPy.py !== undefined) sessionStorage.removeItem("mbz-code-try"); else triedPy = null; } catch (e) {}
    if (triedPy) {
      ed.set(triedPy.py + "\n"); keep("py", ed.get());
      var tn = document.createElement("div"); tn.className = "ce-tried"; tn.setAttribute("role", "status");
      tn.innerHTML = ic("checkcircle") + "<span>Loaded <b>" + esc(triedPy.t || "an example") + "</b>. Press Run, then change it to make it yours. Undo gets your own code back.</span>" +
        '<a class="ce-tb" href="/code/help/">' + ic("search") + "<span>Back to How do I</span></a>";
      pane.insertBefore(tn, pane.firstChild);
    }
    var printed = "", running = false, stopNow = false, lines = 0, pendingInput = null, mode = "", waitStep = null, lastVals = {}, steps = 0, code = "";

    function tab(which) {
      pane.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === which ? "true" : "false"); });
      pane.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== which; });
    }
    pane.querySelectorAll("[data-tab]").forEach(function (b) { b.onclick = function () { tab(b.getAttribute("data-tab")); }; });
    function addText(s, cls) {
      var last = out.lastElementChild;
      if (out.querySelector(".ce-hint")) { out.innerHTML = ""; last = null; }
      if (!last || !last.classList.contains("ce-line") || last.dataset.done || cls) {
        last = document.createElement("div"); last.className = "ce-line" + (cls ? " " + cls : ""); out.appendChild(last);
      }
      s.split("\n").forEach(function (p, i) {
        if (i > 0) { last.dataset.done = "1"; last = document.createElement("div"); last.className = "ce-line"; out.appendChild(last); lines++; }
        last.appendChild(document.createTextNode(p));
      });
      out.scrollTop = out.scrollHeight;
      if (lines > 3000) stopNow = true;
    }
    function askInput(prompt) {
      return new Promise(function (resolve, reject) {
        tab("out");
        if (prompt) addText(String(prompt));
        var wrap = document.createElement("form");
        wrap.className = "ce-in";
        wrap.innerHTML = '<label class="ce-inlbl">Type your answer, then press Enter</label><div class="ce-inrow"><input type="text" autocomplete="off" spellcheck="false" aria-label="Type your answer">' +
          '<button type="submit" class="ce-run ce-small">Enter</button></div>';
        out.appendChild(wrap); out.scrollTop = out.scrollHeight;
        var inp = wrap.querySelector("input"); inp.focus();
        pendingInput = { reject: reject, el: wrap };
        wrap.onsubmit = function (ev) {
          ev.preventDefault();
          var v = inp.value; wrap.remove(); pendingInput = null; printed += v + "\n";
          var last = out.lastElementChild;
          if (!last || last.dataset.done) { last = document.createElement("div"); last.className = "ce-line"; out.appendChild(last); }
          var you = document.createElement("span"); you.className = "ce-you"; you.textContent = v; last.appendChild(you); last.dataset.done = "1";
          resolve(v);
        };
      });
    }
    function setStatus(t) { status.textContent = t; }
    function buttons() {
      var stepping = running && mode === "step";
      B.run.hidden = B.step.hidden = running;
      B.next.hidden = B.finish.hidden = !stepping;
      B.stop.hidden = !running;
    }
    function setRunning(on) {
      running = on; buttons(); ed.lock(on);
      if (!on) { ed.cur(0); setStatus(""); if (pendingInput) { pendingInput.el.remove(); pendingInput = null; } }
    }

    // ---- the variable tracker: reads the program's variables at each line (Skulpt debugging mode) ----
    var KIND = { int: "integer", float: "float (decimal)", str: "string (text)", bool: "Boolean", list: "list", dict: "dictionary", tuple: "tuple", NoneType: "nothing yet", file: "file" };
    function grab(obj, into, scope) {
      Object.keys(obj || {}).forEach(function (k) {
        if (k.charAt(0) === "$" || k.indexOf("__") === 0) return;
        var v = obj[k]; if (v === undefined || v === null) return;
        var tp = v.tp$name || (v.ob$type && v.ob$type.prototype && v.ob$type.prototype.tp$name) || "";
        if (!KIND[tp]) return;   // skip functions, modules and turtles
        var r; try { r = Sk.misceval.objectRepr(v); r = typeof r === "string" ? r : r.v; } catch (e) { r = "?"; }
        if (tp === "file") r = v.name + (v.closed ? " (closed)" : { r: " (reading)", w: " (writing)", a: " (adding)" }[String(Sk.ffi.remapToJs(v.mode) || "r").charAt(0)] || "");
        if (r.length > 120) r = r.slice(0, 117) + "...";
        into.push({ name: Sk.unfixReserved ? Sk.unfixReserved(k) : k, val: r, kind: KIND[tp], scope: scope });
      });
    }
    function fnName(line) {
      var ls = code.split("\n");
      for (var i = line - 1; i >= 0; i--) { var m = /^\s*def\s+(\w+)/.exec(ls[i]); if (m) return m[1]; }
      return "a function";
    }
    function readVars(susp) {
      var frames = [], s = susp;
      while (s) { if (s.$lineno && /^<stdin>/.test(s.$filename || "<stdin>")) frames.push(s); s = s.child; }
      if (!frames.length) return null;
      var top = frames[0], inner = frames[frames.length - 1], list = [];
      grab(top.$gbl, list, "");
      if (inner !== top) grab(inner.$tmps, list, fnName(inner.$lineno));
      return { line: inner.$lineno, vars: list };
    }
    function showVars(info) {
      if (!info) return;
      var list = info.vars, now = {};
      if (!list.length) { vt.innerHTML = '<p class="ce-vnone">No variables yet.</p>'; return; }
      var html = "", scope = null;
      list.forEach(function (v) {
        if (v.scope !== scope) {
          if (scope !== null || v.scope) html += '<div class="ce-vscope">' + (v.scope ? "Inside " + esc(v.scope) + "()" : "Main program") + "</div>";
          scope = v.scope;
        }
        var key = v.scope + ":" + v.name, ch = lastVals[key] !== undefined && lastVals[key] !== v.val, isNew = lastVals[key] === undefined;
        now[key] = v.val;
        html += '<div class="ce-vrow' + (ch || isNew ? " ce-vch" : "") + '"><span class="ce-vn">' + esc(v.name) + '</span><span class="ce-vv">' + esc(v.val) + "</span>" +
          '<span class="ce-vk">' + esc(v.kind) + (ch ? " · <b>changed</b>" : isNew ? " · <b>new</b>" : "") + "</span></div>";
      });
      lastVals = now;
      vt.innerHTML = html;
    }
    var lastPaint = 0;
    function onLine(susp) {
      if (stopNow) throw new Error("mbz-stop");
      steps++; onLine.last = susp;
      var info = null;
      if (mode === "step") {
        info = readVars(susp); showVars(info);
        if (info) ed.cur(info.line);
        return new Promise(function (go) { waitStep = go; }).then(function () { if (stopNow) throw new Error("mbz-stop"); return susp.resume(); });
      }
      var t = Date.now();
      if (t - lastPaint > 150) { lastPaint = t; showVars(readVars(susp)); }
      // let the page breathe now and then, so Stop and the page keep working
      var wait = steps % 200 === 0 ? new Promise(function (go) { setTimeout(go, 0); }) : Promise.resolve();
      return wait.then(function () { if (stopNow) throw new Error("mbz-stop"); return susp.resume(); });
    }

    function loadSkulpt() {
      if (window.Sk && Sk.builtinFiles) return Promise.resolve();
      if (loadSkulpt.p) return loadSkulpt.p;
      out.innerHTML = '<p class="ce-hint">Getting Python ready... (only the first time)</p>';
      var add = function (src) { return new Promise(function (ok, bad) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); };
      var base = root.getAttribute("data-sk");
      loadSkulpt.p = add(base + "skulpt.min.js").then(function () { return add(base + "skulpt-stdlib.js"); });
      loadSkulpt.p.catch(function () { loadSkulpt.p = null; });
      return loadSkulpt.p;
    }
    function run(how) {
      if (running) return;
      code = ed.get(); mode = how || "run";
      errBox.hidden = true; ed.mark(0);
      loadSkulpt().then(function () {
        out.innerHTML = ""; lines = 0; stopNow = false; steps = 0; lastVals = {}; onLine.last = null;
        vt.innerHTML = '<p class="ce-vnone">No variables yet.</p>';
        var usesTurtle = /\bturtle\b/.test(code), drawTab = pane.querySelector('[data-tab="draw"]');
        drawTab.hidden = !usesTurtle;
        tab(usesTurtle ? "draw" : "out");
        var tc = document.getElementById("ce-turtle-c"); tc.innerHTML = "";
        var w = Math.max(300, Math.min(560, (turt.clientWidth || 560) - 4));
        Sk.TurtleGraphics = { target: "ce-turtle-c", width: w, height: Math.round(w * 0.75) };
        printed = ""; wrote = {}; fsMount();
        Sk.configure({
          output: function (s) { printed += s; addText(s); },
          read: function (x) { if (Sk.builtinFiles === undefined || Sk.builtinFiles.files[x] === undefined) throw "File not found: '" + x + "'"; return Sk.builtinFiles.files[x]; },
          inputfun: askInput, inputfunTakesPrompt: true,
          nonreadopen: true, fileopen: fileOpen, filewrite: fileWrite,
          __future__: Sk.python3, yieldLimit: 50, execLimit: null, killableWhile: true, killableFor: true,
          debugging: true, breakpoints: function (f) { return /^<stdin>/.test(f); }
        });
        setRunning(true); setStatus(mode === "step" ? "Press Next line to run the blue line" : "Running...");
        return Sk.misceval.asyncToPromise(function () { return Sk.importMainWithBody("<stdin>", false, code, true); },
          { "Sk.debug": onLine, "*": function () { if (stopNow) throw new Error("mbz-stop"); } });
      }, function () {
        out.innerHTML = ""; showError({ title: "Python couldn't load", help: "Check the internet connection, then press Run again." }); throw null;
      }).then(function (mod) {
        if (mod && mod.$d) { var list = []; grab(mod.$d, list, ""); showVars({ vars: list }); }
        setRunning(false); fsDone();
        tell("mbz:ran", { py: code, out: printed, ok: true, files: fs });
        var d = document.createElement("div"); d.className = "ce-end"; d.innerHTML = ic("checkcircle") + "<span>Your program finished.</span>"; out.appendChild(d); out.scrollTop = out.scrollHeight;
      }, function (err) {
        if (onLine.last) showVars(readVars(onLine.last));
        setRunning(false); fsDone();
        if (err === null) return;
        tell("mbz:ran", { py: code, out: printed, ok: false, files: fs });
        if (err && err.message === "mbz-stop") {
          if (lines > 3000) showError({ title: "Your program printed too much", help: "It printed over 3,000 lines, so it was stopped. Is there a loop that never ends?" });
          else addText("Stopped.", "ce-note");
          return;
        }
        showError(explain(err, code));
      });
    }
    // ---- Files: text files the program can open(), read and write. Kept in this browser (per lesson in lessons).
    // Skulpt finds a file by a page element with that id, so each file gets a hidden textarea while the program
    // runs; fileOpen() then fills the file from our store (so a page element can never be read by mistake).
    var FSKEY = LES ? "mbz-learn-" + LES.id + "-files" : "mbz-code-files", SAMPLES = window.MBZ_CODE_FILES || [];
    function sample(n) { for (var i = 0; i < SAMPLES.length; i++) if (SAMPLES[i].name === n) return SAMPLES[i]; return null; }
    function startFiles() { var o = {}; ((LES && LES.txt) || []).forEach(function (n) { var x = sample(n); if (x) o[n] = x.text; }); return o; }
    var fs = (function () { try { var v = JSON.parse(store.get(FSKEY, "null")); if (v && typeof v === "object") return v; } catch (e) {} return startFiles(); })();
    var fsCur = null, wrote = {}, fsHost = null;
    function saveFs() { store.set(FSKEY, JSON.stringify(fs)); }
    function addSample(n) { var x = sample(n); if (x) { fs[n] = x.text; fsCur = n; saveFs(); } }
    function fsMount() {
      if (fsHost) fsHost.remove();
      fsHost = document.createElement("div"); fsHost.hidden = true; fsHost.setAttribute("aria-hidden", "true");
      Object.keys(fs).forEach(function (n) { var t = document.createElement("textarea"); t.id = n; fsHost.appendChild(t); });
      document.body.insertBefore(fsHost, document.body.firstChild);
    }
    function fileOpen(f) {
      var n = f.name, m = String(Sk.ffi.remapToJs(f.mode) || "r");
      if (/^[wa]/.test(m)) {
        if (m.charAt(0) === "w" || !(n in fs)) fs[n] = m.charAt(0) === "w" ? "" : (fs[n] || "");
        wrote[n] = 1;
        if (!document.getElementById(n) || document.getElementById(n).parentNode !== fsHost) { var t = document.createElement("textarea"); t.id = n; fsHost.insertBefore(t, fsHost.firstChild); }
        return;
      }
      if (!(n in fs)) throw new Sk.builtin.IOError("[Errno 2] No such file or directory: '" + n + "'");
      f.data$ = fs[n]; f.pos$ = 0; f.currentLine = 0;
      f.lineList = fs[n].match(/[^\n]*\n|[^\n]+$/g) || [];
    }
    function fileWrite(f, s) {
      if (!(s instanceof Sk.builtin.str)) throw new Sk.builtin.TypeError("write() argument must be str, not " + Sk.abstr.typeName(s));
      fs[f.name] = (fs[f.name] || "") + s.v; wrote[f.name] = 1;
      if (Object.keys(fs).length > 60 || fs[f.name].length > 200000) throw new Sk.builtin.IOError("Too much written to files (the limit is 60 files of 200,000 letters)");
    }
    function fsDone() {
      if (fsHost) { fsHost.remove(); fsHost = null; }
      var w = Object.keys(wrote);
      if (!w.length) return;
      saveFs(); if (w.indexOf(fsCur) < 0) fsCur = w[0]; drawFiles();
      var d = document.createElement("div"); d.className = "ce-note ce-fsnote";
      d.innerHTML = ic("folder") + "<span>Your program changed " + w.map(function (n) { return "<b>" + esc(n) + "</b>"; }).join(", ") + '. <button type="button" class="ce-linkbtn">See it in the Files tab</button></span>';
      d.querySelector("button").onclick = function () { tab("files"); };
      out.appendChild(d); out.scrollTop = out.scrollHeight;
    }
    var fsP = $(".ce-fs"), fsN = $(".ce-fsn");
    function drawFiles() {
      var names = Object.keys(fs);
      if (!fsCur || !(fsCur in fs)) fsCur = names[0] || null;
      fsN.textContent = names.length ? "(" + names.length + ")" : "";
      fsP.innerHTML = '<div class="ce-fsbar" role="group" aria-label="Your files">' + names.map(function (n) {
          return '<button type="button" class="ce-fchip" data-fopen="' + esc(n) + '" aria-pressed="' + (n === fsCur ? "true" : "false") + '">' + ic("file") + "<span>" + esc(n) + "</span></button>"; }).join("") +
        '<button type="button" class="ce-tb" data-fnew>+ New file</button><button type="button" class="ce-tb" data-fsam>' + ic("book") + '<span>Sample files</span></button><button type="button" class="ce-tb" data-fup>' + ic("folder") + "<span>Upload</span></button></div>" +
        '<form class="ce-fnew" hidden><label>Name of the new file <input type="text" spellcheck="false" autocomplete="off" placeholder="my-file.txt"></label><button type="submit" class="ce-run ce-small">Make it</button><p class="ce-fmsg"></p></form>' +
        '<div class="ce-fsam" hidden><p class="ce-exh">Pick a file to add. Your code can then open it.</p><div class="ce-exl">' + SAMPLES.map(function (x, i) {
          return '<button type="button" data-sam="' + i + '"><b>' + esc(x.name) + "</b><span>" + esc(x.desc) + "</span></button>"; }).join("") + "</div></div>" +
        (fsCur ? '<div class="ce-fhead"><b>' + esc(fsCur) + '</b><code>open("' + esc(fsCur) + '")</code><button type="button" class="ce-tb" data-fdl>' + ic("file") + '<span>Download</span></button><button type="button" class="ce-tb" data-fdel>' + ic("xcircle") + "<span>Delete</span></button></div>" +
          '<textarea class="ce-fta" spellcheck="false" wrap="off" aria-label="What is in ' + esc(fsCur) + '"></textarea><p class="ce-fhelp">You can type in the file too. It saves on this computer by itself.</p>'
          : '<p class="ce-hint ce-fnone">No files yet. Press <b>Sample files</b> to add one, or <b>+ New file</b> to make your own. Then use <code>open("names.txt")</code> in your code.</p>');
      var q = function (s) { return fsP.querySelector(s); };
      fsP.querySelectorAll("[data-fopen]").forEach(function (b) { b.onclick = function () { fsCur = b.getAttribute("data-fopen"); drawFiles(); }; });
      var nf = q(".ce-fnew"), sp = q(".ce-fsam");
      q("[data-fnew]").onclick = function () { sp.hidden = true; nf.hidden = !nf.hidden; if (!nf.hidden) nf.querySelector("input").focus(); };
      q("[data-fsam]").onclick = function () { nf.hidden = true; sp.hidden = !sp.hidden; };
      nf.onsubmit = function (ev) {
        ev.preventDefault();
        var v = nf.querySelector("input").value.trim(), msg = nf.querySelector(".ce-fmsg");
        if (v && !/\.\w+$/.test(v)) v += ".txt";
        if (!/^[\w\- ]+\.\w+$/.test(v)) { msg.textContent = "Use letters, numbers, - or _ for the name, like scores.txt"; return; }
        if (v in fs) { msg.textContent = "There is already a file called " + v + "."; return; }
        fs[v] = ""; fsCur = v; saveFs(); drawFiles(); var ta = q(".ce-fta"); if (ta) ta.focus();
      };
      sp.querySelectorAll("[data-sam]").forEach(function (b) { b.onclick = function () { addSample(SAMPLES[+b.getAttribute("data-sam")].name); drawFiles(); }; });
      q("[data-fup]").onclick = function () { openFile(".txt,.csv,.json,.md", function (t, n) { n = n.replace(/[^\w\-. ]/g, "_"); fs[n] = t.replace(/\r\n?/g, "\n"); fsCur = n; saveFs(); drawFiles(); }); };
      if (!fsCur) return;
      var ta = q(".ce-fta"); ta.value = fs[fsCur];
      ta.oninput = function () { fs[fsCur] = ta.value; saveFs(); };
      q("[data-fdl]").onclick = function () { download(fsCur, fs[fsCur], "text/plain"); };
      var del = q("[data-fdel]");
      del.onclick = function () {
        if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.classList.add("ce-sure"); pop(del, "Press again to delete it", 4000); return; }
        delete fs[fsCur]; fsCur = null; saveFs(); drawFiles();
      };
    }
    drawFiles();
    function showError(x) {
      errBox.innerHTML = '<div class="ce-eh">' + ic("warning") + "<b>" + esc(x.title) + "</b></div><p>" + x.help + "</p>" +
        (x.raw ? '<p class="ce-raw">Python said: <code>' + esc(x.raw) + "</code></p>" : "");
      errBox.hidden = false;
      if (x.line) ed.mark(x.line);
      errBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function stop() {
      stopNow = true;
      if (waitStep) { var g = waitStep; waitStep = null; g(); }
      if (pendingInput) { var p = pendingInput; p.el.remove(); pendingInput = null; p.reject(new Error("mbz-stop")); }
    }
    B.run.onclick = function () { run("run"); };
    B.step.onclick = function () { run("step"); };
    B.next.onclick = function () { if (waitStep) { var g = waitStep; waitStep = null; g(); } };
    B.finish.onclick = function () { mode = "run"; buttons(); ed.cur(0); setStatus("Running..."); if (waitStep) { var g = waitStep; waitStep = null; g(); } };
    B.stop.onclick = stop;
    pane.addEventListener("keydown", function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); if (running && mode === "step") B.next.click(); else run("run"); }
      if (ev.key === "F5") { ev.preventDefault(); run("run"); }
    });
    $("[data-clear]").onclick = function () { if (!running) { out.innerHTML = ""; vt.innerHTML = '<p class="ce-vnone">Variables show here when your program runs.</p>'; } errBox.hidden = true; ed.mark(0); };
    $("[data-dl]").onclick = function () { download("my-program.py", ed.get(), "text/x-python"); };
    $("[data-png]").onclick = function () { codePng(ed, "my-program.py", "my-program.png", this); };
    if (!LES) $("[data-open]").onclick = function () { openFile(".py,.txt", function (t) { ed.set(t); keep("py", t); }); };
    twice($("[data-reset]"), "Start again", function () { if (running) stop(); ed.set(PY_START); keep("py", PY_START); if (LES) { fs = startFiles(); fsCur = null; saveFs(); drawFiles(); } out.innerHTML = ""; errBox.hidden = true; tell("mbz:typed", { py: PY_START }); });
    if (LES) return;
    var exB = $("[data-exbtn]"), exP = $(".ce-ex");
    exB.setAttribute("aria-expanded", "false");
    exB.onclick = function () { exP.hidden = !exP.hidden; exB.setAttribute("aria-expanded", exP.hidden ? "false" : "true"); };
    exP.querySelectorAll("[data-ex]").forEach(function (b) { b.onclick = function () {
      if (running) stop();
      var x = PY_EX[+b.getAttribute("data-ex")]; (x[3] || []).forEach(function (n) { if (!(n in fs)) addSample(n); }); ed.set(x[2]); keep("py", x[2]); exP.hidden = true; exB.setAttribute("aria-expanded", "false"); errBox.hidden = true; ed.ta.focus(); }; });
  }
  // Python errors in plain English. Returns {title, help, line, raw}.
  function explain(err, code) {
    var name = (err && err.tp$name) || "Error", raw = "", line = 0;
    try { raw = err.toString(); } catch (e) { raw = String(err); }
    raw = raw.replace(/ on line \d+$/, "");
    if (err && err.traceback && err.traceback.length) line = err.traceback[err.traceback.length - 1].lineno || err.traceback[0].lineno || 0;
    if (!line) { var lm = /line (\d+)/.exec(raw); if (lm) line = +lm[1]; }
    var src = code.split("\n")[line - 1] || "", msg = raw.replace(/^\w+: /, "");
    var where = line ? "Line " + line + " has a problem" : "Your program has a problem";
    var help = "Read the line carefully and compare it with an example.";
    var q = function (s) { return "<b>" + esc(s) + "</b>"; };
    if (name === "SyntaxError" || name === "TokenError") {
      help = "Python can't read this line. Check for:" +
        "<ul><li>a missing bracket <b>( )</b></li><li>a missing speech mark <b>\" \"</b></li><li>a missing colon <b>:</b> at the end of an if, for, while or def line</li><li>a spelling mistake in a word like " + q("print") + " or " + q("while") + "</li></ul>";
      if (/^\s*(if|elif|else|for|while|def)\b/.test(src) && !/:\s*$/.test(src)) help = "This line needs a colon <b>:</b> at the very end.";
      else if ((src.match(/\(/g) || []).length > (src.match(/\)/g) || []).length) help = "This line has more <b>(</b> than <b>)</b>. Add a closing bracket <b>)</b>. (If the line looks fine, check the line above it.)";
      else if ((src.match(/"/g) || []).length % 2) help = "This line has a speech mark <b>\"</b> that is never closed. Add one at the end of the words.";
      else if (/^\s*(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(src)) help = "To check if two things are the same, use two equals signs <b>==</b>. One equals sign <b>=</b> is for storing a value.";
    } else if (name === "IndentationError") {
      help = "The spaces at the start of this line are wrong. Lines inside an if, for, while or def must be moved in (indented) by 4 spaces. Lines that are not inside one must start at the left edge.";
    } else if (name === "NameError") {
      var nm = (/'([^']+)'/.exec(msg) || [])[1] || "";
      help = "Python doesn't know the name " + q(nm || "here") + ". Check:<ul><li>the spelling (capital letters matter)</li><li>you made the variable <i>before</i> this line</li><li>words to show on screen are inside speech marks <b>\" \"</b></li></ul>";
      if (/^(Print|PRINT|Input|INPUT|pritn|prnt|imput)$/.test(nm)) help = "Did you mean " + q(nm.toLowerCase().indexOf("p") === 0 ? "print" : "input") + "? Python commands are all small letters.";
    } else if (name === "TypeError" && /write\(\) argument/.test(msg)) {
      help = "You can only write words (strings) to a file. Turn a number into words first with " + q("str(number)") + ".";
    } else if (name === "TypeError") {
      if (/str|concaten/.test(msg) && /int|float/.test(msg)) help = "You are mixing words and numbers. To join a number onto words, use " + q("str(number)") + ", or use a comma in print. To do maths with an answer from input(), use " + q("int(input(...))") + ".";
      else help = "Two things here don't go together, for example a word and a number. Check what each variable holds.";
    } else if (name === "ValueError" && !/closed file/.test(msg)) {
      help = /int\(\)|literal/.test(msg) ? "The program wanted a whole number, but got something else (like a word or a decimal). Run it again and type a number." : "A value here is not the right kind. Check what you typed.";
    } else if (name === "ZeroDivisionError") {
      help = "You can't divide by zero. Check the number after the <b>/</b>.";
    } else if (name === "IndexError") {
      help = "You asked for a place in a list that doesn't exist. Lists start at 0, so the last item of a list of 5 is at place 4.";
    } else if (name === "KeyError") {
      help = "That key isn't in the dictionary. Check the spelling.";
    } else if (name === "AttributeError") {
      help = "That command doesn't work on this kind of value. Check the spelling of the word after the full stop <b>.</b>";
    } else if (name === "TimeoutError" || /time limit/i.test(raw)) {
      help = "Your program ran for too long. Is there a loop that never ends?";
    } else if (name === "IOError" || name === "OSError" || name === "FileNotFoundError") {
      var fnm = (/'([^']+)'\s*$/.exec(msg) || [])[1];
      help = fnm ? "Python can't find a file called " + q(fnm) + ". Open the <b>Files</b> tab and check the name is exactly the same, including <b>.txt</b> and capital letters." : "Something went wrong with a file. Check its name in the <b>Files</b> tab.";
    } else if (name === "ValueError" && /closed file/.test(msg)) {
      help = "The file was already closed. Do all the reading or writing <i>before</i> " + q("file.close()") + ".";
    } else if (name === "ImportError" || name === "ModuleNotFoundError") {
      help = "That module isn't available here. You can use " + q("random") + ", " + q("math") + ", " + q("time") + " and " + q("turtle") + ".";
    }
    return { title: where, help: help, line: line, raw: raw };
  }

  // ---- HTML and CSS ------------------------------------------------------------------------------------------
  function buildHtml(pane) {
    var tool = function (k, i, l) { return '<button type="button" class="ce-tb" data-' + k + ">" + ic(i) + "<span>" + l + "</span></button>"; };
    pane.innerHTML =
      '<div class="ce-win"><div class="ce-wbar"><div class="ce-files" role="tablist" aria-label="Which file">' +
      '<button type="button" role="tab" data-f="html" aria-selected="true"><b>HTML</b><span>what is on the page</span></button>' +
      '<button type="button" role="tab" data-f="css" aria-selected="false"><b>CSS</b><span>how it looks</span></button></div>' +
      '<span class="ce-saved" aria-live="polite"></span>' + histBtns() + '</div>' +
      '<div class="ce-wbody"><div class="ce-wleft"><div class="ce-ed"></div><div class="ce-symhost"></div></div>' +
      '<div class="ce-wright"><div class="ce-tabs"><span class="ce-tabname">' + ic("globe") + '<span>Your web page</span></span><span class="ce-keys">changes as you type</span><button type="button" class="ce-clear" data-big>Full screen</button></div>' +
      '<iframe class="ce-view" title="Your web page" sandbox="allow-scripts allow-modals allow-popups"></iframe></div></div>' +
      '<div class="ce-wfoot">' + (LES ? "" : tool("exbtn", "book", "Examples")) + tool("dl", "file", "Download") + tool("png", "image", "Copy as picture") + (LES ? "" : tool("open", "folder", "Open a file")) + "</div>" + (LES ? "" : exPanel(HTML_EX)) + "</div>" +
      '<div class="ce-check" aria-live="polite"></div>';
    var fname = { textContent: "" };
    var files = { html: load("html", HTML_START), css: load("css", CSS_START) }, cur = LES && LES.file === "css" ? "css" : "html";
    var savedEl = pane.querySelector(".ce-saved"), view = pane.querySelector(".ce-view"), check = pane.querySelector(".ce-check"), t;
    var ed = Editor(pane.querySelector(".ce-ed"), cur, files[cur], function (v) {
      files[cur] = v; keep(cur, v); saved(savedEl);
      clearTimeout(t); t = setTimeout(update, 300);
    });
    var bar = symbar(ed, cur); pane.querySelector(".ce-symhost").appendChild(bar); wireHist(pane, ed);
    function doc() {
      var h = files.html, css = "<style>\n" + files.css + "\n</style>";
      if (/<html[\s>]|<head[\s>]|<!doctype/i.test(h)) return /<\/head>/i.test(h) ? h.replace(/<\/head>/i, css + "\n</head>") : css + h;
      return "<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"utf-8\">\n<title>My page</title>\n" + css + "\n</head>\n<body>\n" + h + "\n</body>\n</html>\n";
    }
    function update() {
      view.srcdoc = doc().replace(/<head>/i, '<head><base target="_blank">');
      var probs = cur === "css" ? checkCss(files.css) : checkHtml(files.html);
      check.className = "ce-check " + (probs.length ? "ce-warn" : "ce-ok");
      check.innerHTML = probs.length ? '<div class="ce-eh">' + ic("warning") + "<b>Things to check</b></div><ul>" + probs.slice(0, 3).map(function (p) { return "<li>" + p + "</li>"; }).join("") + "</ul>"
        : ic("checkcircle") + "<span>" + (cur === "css" ? "Your { } brackets all match." : "Your tags all open and close.") + "</span>";
      tell("mbz:page", { html: files.html, css: files.css, doc: view });
    }
    function sw(f) {
      var fresh = f !== cur; cur = f; ed.setLang(f); ed.set(files[f], fresh); bar.fill(f);
      fname.textContent = f === "html" ? "Your HTML" : "Your CSS";
      pane.querySelectorAll("[data-f]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-f") === f ? "true" : "false"); });
      update();
    }
    pane.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { sw(b.getAttribute("data-f")); ed.ta.focus(); }; });
    pane.querySelector("[data-dl]").onclick = function () { download("my-page.html", doc(), "text/html"); };
    pane.querySelector("[data-png]").onclick = function () { codePng(ed, cur === "css" ? "style.css" : "my-page.html", cur === "css" ? "my-css.png" : "my-html.png", this); };
    if (LES) root.mbzSet = function (v, f) { f = f || cur; files[f] = v; keep(f, v); sw(f); };
    if (!LES) pane.querySelector("[data-open]").onclick = function () { openFile(".html,.htm,.css,.txt", function (txt, n) {
      var f = /\.css$/i.test(n) ? "css" : "html";
      if (f === "html") {   // a whole page: take out its <style> into the CSS box
        var st = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(txt);
        if (st) { files.css = st[1].replace(/^\n|\n$/g, ""); keep("css", files.css); txt = txt.replace(st[0], ""); }
        var body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(txt); if (body) txt = body[1].replace(/^\n|\n$/g, "") + "\n";
      }
      files[f] = txt; keep(f, txt); sw(f); }); };
    twice(pane.querySelector("[data-reset]"), "Start again", function () {
      files.html = HTML_START; files.css = CSS_START; keep("html", HTML_START); keep("css", CSS_START); sw(cur); });
    if (LES) { pane.querySelectorAll("[data-f]").forEach(function (b) { b.hidden = LES.files && LES.files.indexOf(b.getAttribute("data-f")) < 0; }); }
    pane.querySelector("[data-big]").onclick = function () {
      var w = window.open("", "_blank");
      if (w) { w.document.open(); w.document.write(doc()); w.document.close(); }
    };
    if (LES) { sw(cur); return; }
    var exB = pane.querySelector("[data-exbtn]"), exP = pane.querySelector(".ce-ex");
    exP.querySelector(".ce-exh").insertAdjacentHTML("beforeend", ' <a href="/code/toolbox/">More examples in the HTML and CSS toolbox</a>');
    exB.setAttribute("aria-expanded", "false");
    exB.onclick = function () { exP.hidden = !exP.hidden; exB.setAttribute("aria-expanded", exP.hidden ? "false" : "true"); };
    exP.querySelectorAll("[data-ex]").forEach(function (b) { b.onclick = function () {
      var x = HTML_EX[+b.getAttribute("data-ex")]; files.html = x[2]; files.css = x[3];
      keep("html", x[2]); keep("css", x[3]); exP.hidden = true; exB.setAttribute("aria-expanded", "false"); sw("html"); }; });
    // "Try it in the editor" on /code/toolbox/: load that example, and keep the pupil's own code for one Undo
    var tried = null;
    try { tried = JSON.parse(sessionStorage.getItem("mbz-code-try") || "null"); if (tried && tried.py === undefined) sessionStorage.removeItem("mbz-code-try"); } catch (e) {}
    if (tried && tried.py === undefined) {
      var before = { html: files.html, css: files.css };
      files.html = tried.html || ""; files.css = tried.css || ""; keep("html", files.html); keep("css", files.css);
      var note = document.createElement("div");
      note.className = "ce-tried"; note.setAttribute("role", "status");
      note.innerHTML = ic("checkcircle") + "<span>Loaded <b>" + esc(tried.t || "an example") + "</b> from the Toolbox. Change it to make it yours.</span>" +
        '<button type="button" class="ce-tb" data-undo>' + ic("cycle") + "<span>Undo: get my code back</span></button>" +
        '<a class="ce-tb" href="/code/toolbox/">' + ic("box") + "<span>Back to the Toolbox</span></a>";
      pane.insertBefore(note, pane.firstChild);
      note.querySelector("[data-undo]").onclick = function () {
        files.html = before.html; files.css = before.css; keep("html", files.html); keep("css", files.css); sw("html"); note.remove();
      };
      sw(tried.css && !tried.html.trim() ? "css" : "html");
      return;
    }
    update();
  }

  // Simple helpers for beginners: tags that are opened and never closed, closed and never opened, or not finished.
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var OPTIONAL = { li: 1, p: 1, td: 1, th: 1, tr: 1, option: 1, html: 1, head: 1, body: 1, tbody: 1, thead: 1 };
  function lineOf(t, i) { return t.slice(0, i).split("\n").length; }
  function checkHtml(t) {
    var probs = [], stack = [], clean = t.replace(/<!--[\s\S]*?-->/g, function (c) { return c.replace(/[^\n]/g, " "); });
    var re = /<(\/?)([A-Za-z][\w-]*)([^<>]*)(>|$|(?=<))/g, m;
    while ((m = re.exec(clean))) {
      var close = m[1] === "/", tag = m[2].toLowerCase(), ln = lineOf(clean, m.index);
      if (m[4] !== ">") { probs.push("Line " + ln + ": the tag <code>&lt;" + esc(m[1] + m[2]) + "</code> isn't finished. Add a <b>&gt;</b> at the end of it."); continue; }
      if ((m[3].match(/"/g) || []).length % 2) probs.push("Line " + ln + ": a speech mark <b>\"</b> in <code>&lt;" + esc(tag) + "&gt;</code> is never closed.");
      if (VOID[tag] || /\/$/.test(m[3])) continue;
      if (!close) { stack.push([tag, ln]); continue; }
      var at = -1;
      for (var i = stack.length - 1; i >= 0; i--) if (stack[i][0] === tag) { at = i; break; }
      if (at < 0) { probs.push("Line " + ln + ": <code>&lt;/" + esc(tag) + "&gt;</code> closes a tag that was never opened. Check the spelling, or add <code>&lt;" + esc(tag) + "&gt;</code> before it."); continue; }
      while (stack.length > at + 1) { var o = stack.pop(); if (!OPTIONAL[o[0]]) probs.push(notClosed(o)); }
      stack.pop();
    }
    stack.forEach(function (o) { if (!OPTIONAL[o[0]]) probs.push(notClosed(o)); });
    return probs;
  }
  function notClosed(o) { return "Line " + o[1] + ": <code>&lt;" + esc(o[0]) + "&gt;</code> is opened but never closed. Add <code>&lt;/" + esc(o[0]) + "&gt;</code> after its words."; }
  function checkCss(t) {
    var probs = [], depth = 0, clean = t.replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, " "); }), open = 0;
    for (var i = 0; i < clean.length; i++) {
      var c = clean[i];
      if (c === "{") { if (depth) probs.push("Line " + lineOf(clean, i) + ": a new <b>{</b> starts before the last one was closed. Add a <b>}</b> before it."); depth++; open = i; }
      else if (c === "}") { if (!depth) probs.push("Line " + lineOf(clean, i) + ": there is a <b>}</b> with no <b>{</b> before it."); else depth--; }
    }
    if (depth > 0) probs.push("Line " + lineOf(clean, open) + ": this <b>{</b> is never closed. Add a <b>}</b> at the end.");
    clean.split("\n").forEach(function (l, i) {
      if (/^\s*[\w-]+\s+[^:{}]+;\s*$/.test(l) && !/:/.test(l)) probs.push("Line " + (i + 1) + ": a colon <b>:</b> is missing between the property and its value, like <code>color: red;</code>");
    });
    return probs;
  }

  var where = root.querySelector(".ce-where");
  function begin() {
    if (where) where.innerHTML = acct.on() ? ic("cloud") + "<span>You're signed in, so your code also saves to your account.</span>"
      : ic("laptop") + "<span>Your code saves on this computer by itself. Press <b>Download</b> to keep a copy.</span>";
    if (LES) { show(LES.lang); tell("mbz:ready", {}); return; }
    var start = location.hash.slice(1);
    if (panes[start]) show(start);
    else if (store.get("mbz-code-last", "") && panes[store.get("mbz-code-last", "")]) show(store.get("mbz-code-last", ""));
    else show("");
  }
  // wait for the account script (it loads after this one) before deciding where code saves
  window.addEventListener("load", function () {
    var once = false, go = function () { if (!once) { once = true; begin(); } };
    acct.pull().then(go, go); setTimeout(go, 3000);
  });
})();
