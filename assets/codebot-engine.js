/* Code Bot engine: reads a pupil's Python or OCR Exam Reference Language code, and runs it one line at a time
   to move Byte the robot around a grid board. No eval(): the code is read into a tree and walked by our own
   interpreter, so nothing the pupil types can touch the page.
   Used by assets/codebot.js in the browser and by backend/api/test-codebot.mjs (node) to check every level. */
(function (root) {
  "use strict";

  // ---- errors -------------------------------------------------------------------------------
  function CBError(line, msg) { this.line = line; this.msg = msg; }
  function fail(line, msg) { throw new CBError(line, msg); }

  // Commands Byte understands: name -> number of inputs (min, max)
  var COMMANDS = {
    up: [0, 0], down: [0, 0], left: [0, 0], right: [0, 0], move: [1, 1],
    can_move: [1, 1], at_goal: [0, 0], colour: [0, 0], color: [0, 0], read_sign: [0, 0],
    print: [0, 9], str: [1, 1], int: [1, 1]
  };
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function closest(word, list) {
    // A spelling a pupil probably meant (one or two letters out)
    var best = null, bd = 3;
    list.forEach(function (w) {
      var d = lev(word.toLowerCase(), w.toLowerCase());
      if (d < bd) { bd = d; best = w; }
    });
    return best;
  }
  function lev(a, b) {
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) { m[i] = [i]; }
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }

  // ---- reading the code into tokens ------------------------------------------------------------
  // lang: "py" (Python) or "ocr" (OCR Exam Reference Language)
  function tokenize(text, lang, no) {
    var toks = [], i = 0, c;
    var ops = lang === "py" ? ["**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*="] : ["==", "!=", "<=", ">=", "+=", "-="];
    while (i < text.length) {
      c = text[i];
      if (c === " " || c === "\t") { i++; continue; }
      if ((lang === "py" && c === "#") || (lang === "ocr" && text.substr(i, 2) === "//")) break;
      if (lang === "ocr" && c === "#") fail(no, "In OCR Exam Reference Language, comments start with // not #.");
      if (/[0-9]/.test(c)) {
        var m = /^[0-9]+(\.[0-9]+)?/.exec(text.slice(i));
        toks.push({ t: "num", v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i))[0];
        toks.push({ t: "name", v: w }); i += w.length; continue;
      }
      if (c === '"' || c === "'") {
        var j = text.indexOf(c, i + 1);
        if (j < 0) fail(no, "This text is missing its closing " + c + " quote mark.");
        toks.push({ t: "str", v: text.slice(i + 1, j) }); i = j + 1; continue;
      }
      if ("“”‘’".indexOf(c) >= 0) fail(no, "Use straight quote marks \" or ' (curly quotes from a word processor won't work).");
      var two = text.substr(i, 2);
      if (ops.indexOf(two) >= 0) { toks.push({ t: "op", v: two }); i += 2; continue; }
      if ("+-*/%<>=(),:^".indexOf(c) >= 0) { toks.push({ t: "op", v: c }); i++; continue; }
      if (c === ";") fail(no, "You don't need a ; here. Put each command on its own line.");
      if (c === "{" || c === "}") fail(no, "Curly brackets { } aren't used here. " + (lang === "py" ? "Python uses a colon and indenting." : "OCR uses words like endif and endwhile."));
      fail(no, "I don't understand the character " + c + " here.");
    }
    return toks;
  }

  function splitLines(src, lang) {
    var out = [];
    src.replace(/\r/g, "").split("\n").forEach(function (raw, k) {
      var no = k + 1, ind = 0, p = 0;
      while (p < raw.length && (raw[p] === " " || raw[p] === "\t")) { ind += raw[p] === "\t" ? 4 : 1; p++; }
      var toks = tokenize(raw, lang, no);
      if (toks.length) out.push({ no: no, indent: ind, toks: toks });
    });
    return out;
  }

  // ---- expressions (shared by both languages) --------------------------------------------------
  function Expr(toks, lang, no) { this.toks = toks; this.i = 0; this.lang = lang; this.no = no; }
  Expr.prototype.peek = function () { return this.toks[this.i]; };
  Expr.prototype.word = function () {   // the next token as a lower-case keyword (OCR keywords are not case sensitive)
    var t = this.peek();
    if (!t || t.t !== "name") return null;
    return this.lang === "ocr" ? t.v.toLowerCase() : t.v;
  };
  Expr.prototype.isOp = function (v) { var t = this.peek(); return t && t.t === "op" && t.v === v; };
  Expr.prototype.expect = function (v, msg) { if (!this.isOp(v)) fail(this.no, msg); this.i++; };
  Expr.prototype.parse = function (minP) {
    var left = this.unary();
    for (;;) {
      var t = this.peek(), op = null, p, right = false;
      if (!t) break;
      if (t.t === "op") op = t.v;
      else if (t.t === "name") {
        var w = this.lang === "ocr" ? t.v.toUpperCase() : t.v;
        if (this.lang === "py" && (w === "and" || w === "or")) op = w;
        if (this.lang === "ocr" && (w === "AND" || w === "OR" || w === "MOD" || w === "DIV")) op = w.toLowerCase();
        if (this.lang === "py" && (t.v === "AND" || t.v === "OR")) fail(this.no, "In Python, write " + t.v.toLowerCase() + " in small letters.");
      }
      if (op === "=") fail(this.no, "To check if two things are equal, use == (two equals signs). One = is for setting a variable.");
      p = { or: 1, and: 2, "==": 4, "!=": 4, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "//": 6, "%": 6, mod: 6, div: 6, "**": 8, "^": 8 }[op];
      if (op === "^" && this.lang === "py") fail(this.no, "In Python, powers use ** (for example 2 ** 3).");
      if (!p || p < minP) break;
      right = op === "**" || op === "^";
      this.i++;
      var b = this.parse(right ? p : p + 1);
      left = { k: "bin", op: op === "%" ? "mod" : op === "//" ? "div" : op === "^" ? "**" : op, a: left, b: b };
    }
    return left;
  };
  Expr.prototype.unary = function () {
    var t = this.peek();
    if (!t) fail(this.no, "This line seems to stop too early. Is something missing at the end?");
    if (t.t === "name" && ((this.lang === "py" && t.v === "not") || (this.lang === "ocr" && t.v.toUpperCase() === "NOT"))) {
      this.i++; return { k: "not", a: this.parse(3) };
    }
    if (t.t === "op" && t.v === "-") { this.i++; return { k: "neg", a: this.parse(7) }; }
    return this.primary();
  };
  Expr.prototype.primary = function () {
    var t = this.toks[this.i++], no = this.no;
    if (t.t === "num") return { k: "val", v: t.v };
    if (t.t === "str") return { k: "val", v: t.v };
    if (t.t === "op" && t.v === "(") {
      var e = this.parse(1);
      this.expect(")", "A bracket ( is missing its closing bracket ).");
      return e;
    }
    if (t.t === "name") {
      var v = t.v, lv = v.toLowerCase();
      if (this.lang === "py") {
        if (v === "True" || v === "False") return { k: "val", v: v === "True" };
        if (v === "None") return { k: "val", v: null };
        if (v === "true" || v === "false") fail(no, "In Python, write " + v[0].toUpperCase() + v.slice(1) + " with a capital letter.");
      } else if (lv === "true" || lv === "false") return { k: "val", v: lv === "true" };
      if (this.isOp("(")) {
        this.i++;
        var args = [];
        if (!this.isOp(")")) {
          for (;;) {
            args.push(this.parse(1));
            if (this.isOp(",")) { this.i++; continue; }
            break;
          }
        }
        this.expect(")", "The command " + v + "( is missing its closing bracket ).");
        return { k: "call", name: v, args: args, line: no };
      }
      return { k: "var", name: v, line: no };
    }
    fail(no, "I didn't expect " + t.v + " here.");
  };

  function exprAll(toks, lang, no, what) {
    var x = new Expr(toks, lang, no);
    if (!toks.length) fail(no, what + " is missing.");
    var e = x.parse(1);
    if (x.i < toks.length) {
      var t = toks[x.i];
      if (t.t === "op" && t.v === ":" && lang === "ocr") fail(no, "OCR Exam Reference Language doesn't use a colon : at the end of lines.");
      if (t.t === "op" && t.v === "=") fail(no, "To check if two things are equal, use == (two equals signs).");
      fail(no, "I didn't expect " + t.v + " here.");
    }
    return e;
  }

  // ---- statements: Python -----------------------------------------------------------------------
  var OCR_WORDS = ["endif", "endwhile", "next", "endprocedure", "endfunction", "then", "until", "elseif", "procedure", "endfor"];

  function parsePy(lines) {
    var i = 0;
    function block(indent) {
      var out = [];
      while (i < lines.length) {
        var L = lines[i];
        if (L.indent < indent) break;
        if (L.indent > indent) fail(L.no, "This line is indented (pushed in) more than the line above, but nothing above it needs indenting.");
        out.push(stmt(L));
      }
      return out;
    }
    function body(L, what) {
      i++;
      var nx = lines[i];
      if (!nx || nx.indent <= L.indent) fail(L.no, "The lines inside this " + what + " need to be indented (pushed in with 4 spaces or Tab) underneath it.");
      return block(nx.indent);
    }
    function head(L, start, what) {   // the part between the keyword and the colon
      var toks = L.toks.slice(start), last = toks[toks.length - 1];
      if (!last || last.t !== "op" || last.v !== ":") {
        if (last && last.t === "name" && /^(then|do)$/i.test(last.v)) fail(L.no, last.v + " is OCR Exam Reference Language. In Python, end the " + what + " line with a colon :");
        fail(L.no, "A " + what + " line needs a colon : at the end.");
      }
      return toks.slice(0, -1);
    }
    function stmt(L) {
      var t0 = L.toks[0], w = t0.t === "name" ? t0.v : "";
      if (OCR_WORDS.indexOf(w.toLowerCase()) >= 0 && w !== "next") {
        fail(L.no, w + " is OCR Exam Reference Language. In Python, a block just ends where the indenting stops.");
      }
      if (w === "if") {
        var branches = [{ cond: exprAll(head(L, 1, "if"), "py", L.no, "The question after if"), line: L.no }];
        branches[0].body = body(L, "if");
        var els = null;
        while (i < lines.length && lines[i].indent === L.indent && lines[i].toks[0].t === "name") {
          var M = lines[i], mw = M.toks[0].v;
          if (mw === "elif") {
            var br = { cond: exprAll(head(M, 1, "elif"), "py", M.no, "The question after elif"), line: M.no };
            br.body = body(M, "elif"); branches.push(br);
          } else if (mw === "else") {
            if (M.toks.length > 1 && !(M.toks.length === 2 && M.toks[1].v === ":")) {
              if (M.toks[1].t === "name" && M.toks[1].v === "if") fail(M.no, "In Python, write elif instead of else if.");
              fail(M.no, "else doesn't have a question after it. Just write else:");
            }
            if (M.toks.length === 1) fail(M.no, "An else line needs a colon : at the end.");
            els = { line: M.no, body: body(M, "else") };
            break;
          } else break;
        }
        return { k: "if", line: L.no, branches: branches, els: els };
      }
      if (w === "elif" || w === "else") fail(L.no, w + " must come straight after an if block, lined up with the if.");
      if (w === "elseif") fail(L.no, "In Python, write elif.");
      if (w === "while") {
        var c = exprAll(head(L, 1, "while"), "py", L.no, "The question after while");
        return { k: "while", line: L.no, cond: c, body: body(L, "while loop") };
      }
      if (w === "for") {
        var h = head(L, 1, "for");
        if (!h[0] || h[0].t !== "name") fail(L.no, "After for, give the loop a variable name, like: for i in range(5):");
        if (!h[1] || h[1].v !== "in") {
          if (h[1] && h[1].v === "=") fail(L.no, "That's the OCR way. In Python write: for " + h[0].v + " in range(5):");
          fail(L.no, "A for loop looks like: for i in range(5):");
        }
        if (!h[2] || h[2].v !== "range" || !h[3] || h[3].v !== "(") fail(L.no, "Here, for loops use range(), for example: for i in range(5):");
        var call = exprAll(h.slice(2), "py", L.no, "range()");
        if (call.k !== "call" || !call.args.length || call.args.length > 3) fail(L.no, "range() needs 1 to 3 numbers, like range(5) or range(1, 6).");
        var a = call.args;
        return { k: "for", line: L.no, v: h[0].v, from: a.length > 1 ? a[0] : { k: "val", v: 0 }, to: a.length > 1 ? a[1] : a[0],
                 step: a[2] || null, incl: false, body: body(L, "for loop") };
      }
      if (w === "def") {
        var hd = head(L, 1, "def");
        if (!hd[0] || hd[0].t !== "name") fail(L.no, "After def, give your function a name, like: def hop():");
        if (!hd[1] || hd[1].v !== "(") fail(L.no, "A def line needs brackets after the name, like: def hop():");
        return defn(L, hd, "py", function () { return body(L, "def"); });
      }
      if (w === "return") { i++; return { k: "ret", line: L.no, e: L.toks.length > 1 ? exprAll(L.toks.slice(1), "py", L.no, "") : null }; }
      if (w === "pass") { i++; return { k: "pass", line: L.no }; }
      if (w === "break") { i++; return { k: "break", line: L.no }; }
      if (w === "print" && L.toks[1] && L.toks[1].t !== "op") fail(L.no, "print needs brackets: print(\"hello\")");
      i++;
      return simple(L, "py");
    }
    return block(lines.length ? lines[0].indent : 0);
  }

  function defn(L, hd, lang, getBody) {
    var params = [], k = 2;
    while (k < hd.length && !(hd[k].t === "op" && hd[k].v === ")")) {
      if (hd[k].t === "name") params.push(hd[k].v);
      else if (!(hd[k].t === "op" && hd[k].v === ",")) fail(L.no, "Inputs in the brackets should be names, split by commas.");
      k++;
    }
    if (k >= hd.length) fail(L.no, "The brackets after the name need closing with ).");
    var name = hd[0].v;
    if (COMMANDS[name]) fail(L.no, name + " is already one of the built-in commands. Choose a different name.");
    return { k: "def", line: L.no, name: name, params: params, body: getBody() };
  }

  // assignments and commands (the same in both languages)
  function simple(L, lang) {
    var t = L.toks;
    if (t.length >= 2 && t[0].t === "name" && t[1].t === "op" && ["=", "+=", "-=", "*="].indexOf(t[1].v) >= 0) {
      if (t.length === 2) fail(L.no, "Put a value after the = sign.");
      return { k: "set", line: L.no, name: t[0].v, op: t[1].v, e: exprAll(t.slice(2), lang, L.no, "The value") };
    }
    if (t.length === 1 && t[0].t === "name" && COMMANDS[t[0].v]) fail(L.no, "To run a command, put brackets after it: " + t[0].v + "()");
    var e = exprAll(t, lang, L.no, "A command");
    if (e.k !== "call") fail(L.no, "This line doesn't do anything. Did you mean to run a command, like right()?");
    return { k: "cmd", line: L.no, e: e };
  }

  // ---- statements: OCR Exam Reference Language ----------------------------------------------------
  function parseOcr(lines) {
    var i = 0;
    function lw(L, k) { var t = L.toks[k || 0]; return t && t.t === "name" ? t.v.toLowerCase() : ""; }
    var OPENERS = { endif: "if", endwhile: "while", next: "for", endprocedure: "procedure", endfunction: "function", until: "do" };
    function block(enders) {
      var out = [];
      while (i < lines.length) {
        var L = lines[i], w = lw(L);
        if (enders.indexOf(w) >= 0) return out;
        if (OPENERS[w] || w === "else" || w === "elseif") fail(L.no, "This " + w + " doesn't match anything above it." + (w === "else" || w === "elseif" ? " It must be inside an if." : " Is there an extra one?"));
        out.push(stmt(L));
      }
      return out;
    }
    function close(L, what, enders) {
      var b = block(enders);
      if (i >= lines.length) fail(L.no, "This " + what + " needs " + (enders[enders.length - 1] === "next" ? "a next line" : "an " + enders[enders.length - 1]) + " to close it.");
      return b;
    }
    function untilWord(L, start, word, msg) {   // the tokens up to a closing keyword such as then
      var toks = L.toks.slice(start), last = toks[toks.length - 1];
      if (last && last.t === "op" && last.v === ":") fail(L.no, "OCR Exam Reference Language doesn't use a colon. End this line with " + word + " instead.");
      if (!last || last.t !== "name" || last.v.toLowerCase() !== word) fail(L.no, msg);
      return toks.slice(0, -1);
    }
    function stmt(L) {
      var w = lw(L);
      if (w === "if") {
        var branches = [{ cond: exprAll(untilWord(L, 1, "then", "An if line ends with then, like: if x == 3 then"), "ocr", L.no, "The question after if"), line: L.no }];
        i++;
        branches[0].body = close(L, "if", ["elseif", "else", "endif"]);
        var els = null;
        for (;;) {
          var M = lines[i], mw = lw(M);
          if (mw === "elseif") {
            var br = { cond: exprAll(untilWord(M, 1, "then", "An elseif line ends with then."), "ocr", M.no, "The question after elseif"), line: M.no };
            i++; br.body = close(L, "if", ["elseif", "else", "endif"]); branches.push(br);
          } else if (mw === "else") {
            if (M.toks.length > 1) {
              if (lw(M, 1) === "if") fail(M.no, "In OCR Exam Reference Language, write elseif as one word.");
              fail(M.no, "else doesn't have anything after it on its line.");
            }
            i++; els = { line: M.no, body: close(L, "if", ["endif"]) };
          } else { i++; break; }   // endif
        }
        return { k: "if", line: L.no, branches: branches, els: els };
      }
      if (w === "while") {
        var c = exprAll(L.toks.slice(1).filter(function (t, k, a) { return !(k === a.length - 1 && t.t === "name" && /^do$/i.test(t.v)); }), "ocr", L.no, "The question after while");
        i++;
        var b = close(L, "while loop", ["endwhile"]); i++;
        return { k: "while", line: L.no, cond: c, body: b };
      }
      if (w === "do") {
        if (L.toks.length > 1) fail(L.no, "do goes on a line by itself. The question goes at the bottom: until ...");
        i++;
        var db = close(L, "do loop", ["until"]), U = lines[i];
        var uc = exprAll(U.toks.slice(1), "ocr", U.no, "The question after until"); i++;
        return { k: "until", line: L.no, uline: U.no, cond: uc, body: db };
      }
      if (w === "for") {
        var t = L.toks;
        if (!t[1] || t[1].t !== "name") fail(L.no, "A for loop looks like: for i = 1 to 5");
        if (!t[2] || t[2].v !== "=") {
          if (t[2] && t[2].v === "in") fail(L.no, "That's the Python way. In OCR write: for " + t[1].v + " = 1 to 5");
          fail(L.no, "A for loop looks like: for i = 1 to 5");
        }
        var k = 3; while (k < t.length && !(t[k].t === "name" && t[k].v.toLowerCase() === "to")) k++;
        if (k >= t.length) fail(L.no, "A for loop needs to, like: for i = 1 to 5");
        var s = k + 1; while (s < t.length && !(t[s].t === "name" && t[s].v.toLowerCase() === "step")) s++;
        var from = exprAll(t.slice(3, k), "ocr", L.no, "The start number"), to = exprAll(t.slice(k + 1, s), "ocr", L.no, "The end number");
        var step = s < t.length ? exprAll(t.slice(s + 1), "ocr", L.no, "The step") : null;
        i++;
        var fb = close(L, "for loop", ["next"]), N = lines[i];
        if (N.toks[1] && N.toks[1].v !== t[1].v) fail(N.no, "This should be next " + t[1].v + " to match the for loop.");
        i++;
        return { k: "for", line: L.no, v: t[1].v, from: from, to: to, step: step, incl: true, body: fb };
      }
      if (w === "procedure" || w === "function") {
        var hd = L.toks.slice(1);
        if (!hd[0] || hd[0].t !== "name" || !hd[1] || hd[1].v !== "(") fail(L.no, "A " + w + " line looks like: " + w + " hop()");
        if (L.toks[L.toks.length - 1].v === ":") fail(L.no, "OCR Exam Reference Language doesn't use a colon at the end of a " + w + " line.");
        i++;
        return defn(L, hd, "ocr", function () { var b = close(L, w, ["end" + w]); i++; return b; });
      }
      if (w === "def") fail(L.no, "def is Python. In OCR write procedure (or function if it returns a value).");
      if (w === "elif") fail(L.no, "elif is Python. In OCR write elseif.");
      if (w === "return") { i++; return { k: "ret", line: L.no, e: L.toks.length > 1 ? exprAll(L.toks.slice(1), "ocr", L.no, "") : null }; }
      if (w === "break") fail(L.no, "OCR Exam Reference Language doesn't have break. Use a while loop with a question instead.");
      if (w === "pass") { i++; return { k: "pass", line: L.no }; }
      if (w === "end" || w === "endfor") fail(L.no, w === "endfor" ? "OCR for loops end with next i (using your loop's variable)." : "Say what is ending: endif, endwhile, endprocedure or endfunction.");
      i++;
      var last = L.toks[L.toks.length - 1];
      if (last.t === "op" && last.v === ":") fail(L.no, "OCR Exam Reference Language doesn't use a colon : at the end of lines.");
      return simple(L, "ocr");
    }
    return block([]);
  }

  // ---- compile ----------------------------------------------------------------------------------
  var CLOSERS = /^(endif|endwhile|next|endprocedure|endfunction|do)$/i;
  // Lines that count towards the stars: not blank, not comments, and not lines that only close a block in OCR.
  // Each instruction counts once: if / elif / else headers, loops and commands. "pass", an empty else
  // and lines that only close a block (OCR next, endif ...) don't count, so both languages score the same.
  function countLines(src, lang) {
    var lines;
    try { lines = splitLines(src, lang); } catch (e) { return null; }
    try {
      var prog = lang === "py" ? parsePy(lines) : parseOcr(lines);
      return countStmts(prog);
    } catch (e) {   // code that doesn't read yet: count the lines roughly
      return lines.filter(function (L) { return !(L.toks[0].t === "name" && (CLOSERS.test(L.toks[0].v) && (L.toks.length === 1 || /^next$/i.test(L.toks[0].v)) || L.toks[0].v === "pass")); }).length;
    }
  }
  function countStmts(list) {
    var n = 0;
    list.forEach(function (s) {
      switch (s.k) {
        case "pass": break;
        case "if":
          s.branches.forEach(function (b) { n += 1 + countStmts(b.body); });
          if (s.els && countStmts(s.els.body)) n += 1 + countStmts(s.els.body);
          break;
        case "for": case "while": case "def": n += 1 + countStmts(s.body); break;
        case "until": n += 1 + countStmts(s.body); break;
        default: n++;
      }
    });
    return n;
  }

  function compile(src, lang, level) {
    try {
      var lines = splitLines(src, lang);
      if (!lines.length) return { error: { line: 1, msg: "Type some code first. Try one of the command buttons." } };
      var prog = lang === "py" ? parsePy(lines) : parseOcr(lines);
      // commands switched off on this level
      var ban = (level && level.ban) || [], mine = [];
      walkDefs(prog, mine);
      walkCalls(prog, function (c) {
        if (ban.indexOf(c.name) >= 0) fail(c.line, c.name + "() is switched off on this level. Can you do it another way?");
        var spec = COMMANDS[c.name];
        if (spec && spec[1] === 0 && c.args.length) fail(c.line, c.name + "() doesn't take anything in its brackets. Use " + c.name + "() on its own line" + (DIRS[c.name] ? ", once for each square." : "."));
        if (spec && (c.args.length < spec[0] || c.args.length > spec[1])) fail(c.line, c.name + "() needs " + spec[0] + " thing" + (spec[0] === 1 ? "" : "s") + " in its brackets" + (c.name === "move" || c.name === "can_move" ? ', like ' + c.name + '("right")' : "") + ".");
        if (spec || mine.indexOf(c.name) >= 0) return;
        if (COMMANDS[c.name.toLowerCase()]) fail(c.line, "Commands use small letters: " + c.name.toLowerCase() + "()");
        var near = closest(c.name, Object.keys(COMMANDS).filter(function (k) { return k !== "color"; }).concat(mine));
        fail(c.line, "I don't know the command " + c.name + "()." + (near ? " Did you mean " + near + "()?" : ""));
      });
      return { prog: prog, lines: countLines(src, lang) };
    } catch (e) {
      if (e instanceof CBError) {
        var other = lang === "py" ? /^\s*(endif|endwhile|endprocedure|endfunction|next\s+\w+|procedure\b|.*\bthen\s*$|for\s+\w+\s*=)/im : /^\s*(def\b|elif\b|(if|while|for|else)\b.*:\s*(#.*)?$)/m;
        if (other.test(src) && e.msg.indexOf(lang === "py" ? "OCR" : "Python") < 0)
          e.msg += lang === "py" ? " This code looks like OCR Exam Reference Language: check the language switch." : " This code looks like Python: check the language switch.";
        return { error: e };
      }
      throw e;
    }
  }
  function walkDefs(node, out) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(function (n) { walkDefs(n, out); }); return; }
    if (node.k === "def") out.push(node.name);
    Object.keys(node).forEach(function (k) { if (k !== "k") walkDefs(node[k], out); });
  }
  function walkCalls(node, fn) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(function (n) { walkCalls(n, fn); }); return; }
    if (node.k === "call") fn(node);
    Object.keys(node).forEach(function (k) { if (k !== "k") walkCalls(node[k], fn); });
  }

  // ---- the board ------------------------------------------------------------------------------
  // A board is rows of letters: "." floor, "#" wall, " " gap, "B" Byte, "G" charger, "c" chip,
  // "r" "g" "b" coloured floor, "1".."9" number signs. {rows, bot:[x, y]} puts Byte on a special tile.
  var COLOURS = { r: "red", g: "green", b: "blue" };
  function World(board) {
    var rows = Array.isArray(board) ? board : board.rows;
    this.h = rows.length; this.w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    this.cells = []; this.chips = {}; this.goal = null; this.out = []; this.moves = 0;
    for (var y = 0; y < this.h; y++) {
      for (var x = 0; x < this.w; x++) {
        var ch = rows[y][x] || " ";
        if (ch === "B") { this.bot = { x: x, y: y }; ch = "."; }
        if (ch === "G") this.goal = { x: x, y: y };
        if (ch === "c") { this.chips[x + "," + y] = true; }
        this.cells.push(ch);
      }
    }
    if (board.bot) this.bot = { x: board.bot[0], y: board.bot[1] };
    this.start = { x: this.bot.x, y: this.bot.y };
    this.chipCount = Object.keys(this.chips).length;
  }
  World.prototype.at = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? " " : this.cells[y * this.w + x]; };
  World.prototype.open = function (x, y) { var c = this.at(x, y); return c !== " " && c !== "#" && c !== "x"; };   // x = malware
  World.prototype.chipsLeft = function () { return Object.keys(this.chips).length; };

  // ---- running --------------------------------------------------------------------------------
  var MAX_LINES = 1500, MAX_MOVES = 400, MAX_DEPTH = 60, MAX_IDLE = 150, MAX_PRINTS = 40;
  function Stop(msg, kind) { this.msg = msg; this.kind = kind; }

  function show(v, lang) {
    if (v === true || v === false) return lang === "py" ? (v ? "True" : "False") : String(v);
    if (v === null || v === undefined) return lang === "py" ? "None" : "null";
    if (typeof v === "number") return String(Math.round(v * 1e9) / 1e9);
    return String(v);
  }
  function typeName(v) { return typeof v === "number" ? "a number" : typeof v === "string" ? "text" : typeof v === "boolean" ? (v ? "True" : "False") : "nothing"; }

  // Runs the program on a world. A generator: it yields {k:"line", line} before each line runs,
  // and {k:"move"|"bump"|"print"|"chip"} for things the screen should show.
  function* run(prog, world, lang) {
    var funcs = {}, glob = {}, lines = 0, depth = 0, idle = 0, lastMoves = 0;
    var frame0 = { vars: glob, local: false };

    function* L(line) {
      if (++lines > MAX_LINES) throw new Stop("Your code ran for a very long time, so I stopped it. Is there a loop that never ends?", "loop");
      // lots of lines with Byte standing still usually means a loop that will never finish
      if (world.moves !== lastMoves) { lastMoves = world.moves; idle = 0; }
      else if (++idle > MAX_IDLE) throw new Stop("The packet stood still while your code kept running, so I stopped it. Is there a loop that never ends? Check what makes the loop stop.", "loop");
      yield { k: "line", line: line };
    }
    function get(fr, name, line) {
      if (Object.prototype.hasOwnProperty.call(fr.vars, name)) return fr.vars[name];
      if (Object.prototype.hasOwnProperty.call(glob, name)) return glob[name];
      if (COMMANDS[name] || funcs[name]) fail(line, name + " is a command. Put brackets after it: " + name + "()");
      var near = closest(name, Object.keys(fr.vars).concat(Object.keys(glob)));
      fail(line, "There's no variable called " + name + " yet." + (near ? " Did you mean " + near + "?" : " Set it first, like " + name + " = 0"));
    }
    function num(v, line, what) {
      if (typeof v !== "number") fail(line, what + " needs a number, but this is " + typeName(v) + ".");
      return v;
    }
    function* ev(e, fr, line) {
      switch (e.k) {
        case "val": return e.v;
        case "var": return get(fr, e.name, line);
        case "neg": return -num(yield* ev(e.a, fr, line), line, "A minus sign");
        case "not": return !truthy(yield* ev(e.a, fr, line));
        case "call": return yield* call(e, fr, line);
        case "bin": {
          var op = e.op;
          if (op === "and") { var l = yield* ev(e.a, fr, line); return truthy(l) ? yield* ev(e.b, fr, line) : l; }
          if (op === "or") { var o = yield* ev(e.a, fr, line); return truthy(o) ? o : yield* ev(e.b, fr, line); }
          var a = yield* ev(e.a, fr, line), b = yield* ev(e.b, fr, line);
          switch (op) {
            case "==": return a === b;
            case "!=": return a !== b;
            case "+":
              if (typeof a === "string" && typeof b === "string") return a + b;
              if (typeof a === "string" || typeof b === "string") fail(line, "You can't add text and a number together. Use str() to turn the number into text.");
              return num(a, line, "+") + num(b, line, "+");
            case "<": case "<=": case ">": case ">=":
              if (typeof a !== typeof b) fail(line, "You can't compare " + typeName(a) + " with " + typeName(b) + ".");
              return op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b;
          }
          num(a, line, op); num(b, line, op);
          if ((op === "/" || op === "div" || op === "mod") && b === 0) fail(line, "You can't divide by zero.");
          switch (op) {
            case "-": return a - b;
            case "*": return a * b;
            case "/": return a / b;
            case "div": return Math.floor(a / b);
            case "mod": return a - b * Math.floor(a / b);
            case "**": return Math.pow(a, b);
          }
        }
      }
      fail(line, "Something on this line doesn't make sense to me.");
    }
    function truthy(v) { return !(v === false || v === 0 || v === "" || v === null || v === undefined); }

    function* call(e, fr, line) {
      var name = e.name, args = [];
      for (var k = 0; k < e.args.length; k++) args.push(yield* ev(e.args[k], fr, line));
      if (funcs[name]) {
        var f = funcs[name];
        if (args.length !== f.params.length) fail(line, name + "() needs " + f.params.length + " input" + (f.params.length === 1 ? "" : "s") + " in the brackets, but got " + args.length + ".");
        if (++depth > MAX_DEPTH) throw new Stop("Your functions kept calling each other too many times, so I stopped.", "loop");
        var nf = { vars: {}, local: true };
        f.params.forEach(function (p, j) { nf.vars[p] = args[j]; });
        var r = yield* block(f.body, nf);
        depth--;
        return r && r.ret !== undefined ? r.ret : null;
      }
      var spec = COMMANDS[name];
      if (!spec) {
        var lower = name.toLowerCase();
        if (COMMANDS[lower]) fail(line, "Commands use small letters: " + lower + "()");
        var near = closest(name, Object.keys(COMMANDS).concat(Object.keys(funcs)));
        fail(line, "I don't know the command " + name + "()." + (near ? " Did you mean " + near + "()?" : ""));
      }
      if (args.length < spec[0] || args.length > spec[1]) {
        if (spec[1] === 0) fail(line, name + "() doesn't take anything in its brackets. Use " + name + "() on its own line" + (DIRS[name] ? ", once for each square." : "."));
        fail(line, name + "() needs " + spec[0] + " thing" + (spec[0] === 1 ? "" : "s") + " in its brackets" + (name === "move" || name === "can_move" ? ', like ' + name + '("right")' : "") + ".");
      }
      if (DIRS[name]) return yield* step(name, line);
      switch (name) {
        case "move": return yield* step(dirArg(args[0], line, name), line);
        case "can_move": {
          var d = DIRS[dirArg(args[0], line, name)];
          return world.open(world.bot.x + d[0], world.bot.y + d[1]);
        }
        case "at_goal": return !!world.goal && world.bot.x === world.goal.x && world.bot.y === world.goal.y;
        case "colour": case "color": return COLOURS[world.at(world.bot.x, world.bot.y)] || "grey";
        case "read_sign": { var c = world.at(world.bot.x, world.bot.y); return /[0-9]/.test(c) ? +c : 0; }
        case "print": {
          var text = args.map(function (a) { return show(a, lang); }).join(" ");
          if (world.out.length >= MAX_PRINTS) throw new Stop("Your code printed a lot of times, so I stopped it. Is print() inside a loop that never ends?", "loop");
          world.out.push(text);
          yield { k: "print", text: text, line: line };
          return null;
        }
        case "str": return show(args[0], lang);
        case "int": {
          var n = typeof args[0] === "number" ? args[0] : parseFloat(args[0]);
          if (isNaN(n)) fail(line, "int() can't turn " + JSON.stringify(args[0]) + " into a number.");
          return Math.trunc(n);
        }
      }
    }
    function dirArg(v, line, name) {
      if (typeof v !== "string" || !DIRS[v.toLowerCase()]) fail(line, name + '() needs a direction in quote marks: "up", "down", "left" or "right".');
      return v.toLowerCase();
    }
    function* step(dir, line) {
      var d = DIRS[dir], b = world.bot, nx = b.x + d[0], ny = b.y + d[1];
      if (++world.moves > MAX_MOVES) throw new Stop("The packet has moved a very long way, so I stopped. Is there a loop that never ends?", "loop");
      if (!world.open(nx, ny)) {
        yield { k: "bump", dir: dir, wall: world.at(nx, ny) === "#", line: line };
        if (world.at(nx, ny) === "x") throw new Stop("Danger! The packet ran into malware going " + dir + " on line " + line + ".", "bump");
        throw new Stop(world.at(nx, ny) === "#" ? "Bump! The packet hit a firewall going " + dir + " on line " + line + "." : "Whoa! The packet nearly fell off the circuit going " + dir + " on line " + line + ".", "bump");
      }
      b.x = nx; b.y = ny;
      var key = nx + "," + ny, got = !!world.chips[key];
      if (got) delete world.chips[key];
      yield { k: "move", dir: dir, x: nx, y: ny, chip: got ? key : null, line: line };
      return null;
    }

    function* block(stmts, fr) {
      for (var k = 0; k < stmts.length; k++) {
        var r = yield* one(stmts[k], fr);
        if (r) return r;
      }
      return null;
    }
    function setVar(fr, name, v, line) {
      if (COMMANDS[name] || funcs[name]) fail(line, name + " is the name of a command. Choose a different name for your variable.");
      fr.vars[name] = v;
    }
    function* one(s, fr) {
      switch (s.k) {
        case "cmd":
          yield* L(s.line);
          yield* ev(s.e, fr, s.line);
          return null;
        case "set": {
          yield* L(s.line);
          var v = yield* ev(s.e, fr, s.line);
          if (s.op !== "=") {
            var old = get(fr, s.name, s.line);
            if (s.op === "+=" && typeof old === "string") v = old + show(v, lang);
            else v = s.op === "+=" ? num(old, s.line, "+=") + num(v, s.line, "+=") : s.op === "-=" ? num(old, s.line, "-=") - num(v, s.line, "-=") : num(old, s.line, "*=") * num(v, s.line, "*=");
          }
          setVar(fr, s.name, v, s.line);
          return null;
        }
        case "if": {
          for (var k = 0; k < s.branches.length; k++) {
            var br = s.branches[k];
            yield* L(br.line);
            if (truthy(yield* ev(br.cond, fr, br.line))) return yield* block(br.body, fr);
          }
          if (s.els) { yield* L(s.els.line); return yield* block(s.els.body, fr); }
          return null;
        }
        case "while":
          for (;;) {
            yield* L(s.line);
            if (!truthy(yield* ev(s.cond, fr, s.line))) return null;
            var r = yield* block(s.body, fr);
            if (r && r.brk) return null;
            if (r) return r;
          }
        case "until":
          for (;;) {
            var ru = yield* block(s.body, fr);
            if (ru && ru.brk) return null;
            if (ru) return ru;
            yield* L(s.uline);
            if (truthy(yield* ev(s.cond, fr, s.uline))) return null;
          }
        case "for": {
          yield* L(s.line);
          var a = num(yield* ev(s.from, fr, s.line), s.line, "The loop"), b = num(yield* ev(s.to, fr, s.line), s.line, "The loop");
          var st = s.step ? num(yield* ev(s.step, fr, s.line), s.line, "The step") : 1;
          if (st === 0) fail(s.line, "The step can't be 0, or the loop would never end.");
          var first = true;
          for (var x = a; st > 0 ? (s.incl ? x <= b : x < b) : (s.incl ? x >= b : x > b); x += st) {
            if (!first) yield* L(s.line);
            first = false;
            setVar(fr, s.v, x, s.line);
            var r2 = yield* block(s.body, fr);
            if (r2 && r2.brk) return null;
            if (r2) return r2;
          }
          return null;
        }
        case "def":
          yield* L(s.line);
          if (fr.local) fail(s.line, "Make your functions at the left edge, not inside another one.");
          funcs[s.name] = s;
          return null;
        case "ret":
          yield* L(s.line);
          if (!fr.local) fail(s.line, "return only works inside a function.");
          return { ret: s.e ? yield* ev(s.e, fr, s.line) : null };
        case "break":
          yield* L(s.line);
          return { brk: true };
        case "pass":
          yield* L(s.line);
          return null;
      }
      return null;
    }

    var res = yield* block(prog, frame0);
    if (res && res.brk) fail(prog.length ? prog[0].line : 1, "break only works inside a loop.");
  }

  // Did Byte finish the job on this board?
  function check(world, level, bi) {
    var want = level.out ? level.out[bi] : null;
    if (world.chipsLeft()) {
      var n = world.chipsLeft();
      return { ok: false, msg: "The packet missed " + n + " bit" + (n === 1 ? "" : "s") + ". Collect every bit." };
    }
    if (want != null) {
      var got = world.out.length ? world.out[world.out.length - 1] : null;
      if (got === null) return { ok: false, msg: "The packet needs to print the answer. Use print()." };
      if (String(got).trim() !== String(want)) return { ok: false, msg: "The packet printed " + got + ", but the answer here is " + want + "." };
    }
    if (world.goal && !(world.bot.x === world.goal.x && world.bot.y === world.goal.y)) return { ok: false, msg: "The code finished, but the packet hasn't reached the CPU yet." };
    return { ok: true };
  }

  function stars(lines, par) {
    if (lines == null) return 1;
    return lines <= par ? 3 : lines <= par + 2 ? 2 : 1;
  }

  // Colour code for the editor: the site's IDLE-style classes (c-kw, c-bi, c-str, c-com, c-def, c-num)
  var KW = {
    py: /^(if|elif|else|while|for|in|def|return|and|or|not|True|False|None|pass|break)$/,
    ocr: /^(if|then|elseif|else|endif|while|endwhile|do|until|for|to|step|next|procedure|endprocedure|function|endfunction|return|and|or|not|true|false|mod|div)$/i
  };
  var BI = /^(up|down|left|right|move|can_move|at_goal|colour|color|read_sign|print|range|str|int)$/;
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function colourLine(text, lang) {
    var out = "", i = 0, afterDef = false;
    while (i < text.length) {
      var rest = text.slice(i), m;
      if ((lang === "py" && rest[0] === "#") || (lang === "ocr" && rest.slice(0, 2) === "//")) { out += '<span class="c-com">' + esc(rest) + "</span>"; break; }
      if ((m = /^("[^"]*"?|'[^']*'?)/.exec(rest))) { out += '<span class="c-str">' + esc(m[0]) + "</span>"; i += m[0].length; continue; }
      if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) {
        var w = m[0], cls = afterDef ? "c-def" : KW[lang].test(w) ? "c-kw" : BI.test(w) ? "c-bi" : "";
        afterDef = /^(def|procedure|function)$/i.test(w) && cls === "c-kw";
        out += cls ? '<span class="' + cls + '">' + esc(w) + "</span>" : esc(w); i += w.length; continue;
      }
      if ((m = /^[0-9]+(\.[0-9]+)?/.exec(rest))) { out += '<span class="c-num">' + m[0] + "</span>"; i += m[0].length; continue; }
      out += esc(rest[0]); i++;
    }
    return out;
  }


  // ---- printing a program back out as Python or OCR (so the same program can be shown either way) ----------
  var PREC = { or: 1, and: 2, not: 3, "==": 4, "!=": 4, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, div: 6, mod: 6, neg: 7, "**": 8 };
  function pexpr(e, lang, outer) {
    var s, p;
    switch (e.k) {
      case "val":
        if (typeof e.v === "string") return '"' + e.v + '"';
        if (e.v === true || e.v === false) return lang === "py" ? (e.v ? "True" : "False") : String(e.v);
        if (e.v === null) return lang === "py" ? "None" : "null";
        return String(e.v);
      case "var": return e.name;
      case "call": return e.name + "(" + e.args.map(function (a) { return pexpr(a, lang, 0); }).join(", ") + ")";
      case "not": p = PREC.not; s = (lang === "py" ? "not " : "NOT ") + pexpr(e.a, lang, p); break;
      case "neg": p = PREC.neg; s = "-" + pexpr(e.a, lang, p); break;
      case "bin": {
        p = PREC[e.op];
        var op = lang === "py" ? ({ mod: "%", div: "//" }[e.op] || e.op) : ({ and: "AND", or: "OR", mod: "MOD", div: "DIV", "**": "^" }[e.op] || e.op);
        var right = e.op === "**";
        s = pexpr(e.a, lang, right ? p + 1 : p) + " " + op + " " + pexpr(e.b, lang, right ? p : p + 1);
        break;
      }
      default: return "?";
    }
    return p < (outer || 0) ? "(" + s + ")" : s;
  }
  function uses(node, name) {
    if (!node || typeof node !== "object") return false;
    if (Array.isArray(node)) return node.some(function (n) { return uses(n, name); });
    if (node.k === "var" && node.name === name) return true;
    return Object.keys(node).some(function (k) { return k !== "k" && uses(node[k], name); });
  }
  function lit(e) { return e && e.k === "val" && typeof e.v === "number" ? e.v : null; }
  function plus(e, n, lang) {   // e + n, tidied when e is a number
    var v = lit(e);
    if (v !== null) return String(v + n);
    return pexpr(e, lang, 5) + (n < 0 ? " - " + (-n) : " + " + n);
  }
  function printProg(prog, lang) {
    var out = [];
    function line(ind, t) { out.push(new Array(ind + 1).join("    ") + t); }
    function body(list, ind) {
      var real = list.filter(function (s) { return s.k !== "pass"; });
      if (!real.length) { if (lang === "py") line(ind, "pass"); return; }
      real.forEach(function (s) { st(s, ind); });
    }
    function st(s, ind) {
      var E = function (e) { return pexpr(e, lang, 0); };
      switch (s.k) {
        case "cmd": line(ind, E(s.e)); break;
        case "set": line(ind, s.name + " " + s.op + " " + E(s.e)); break;
        case "pass": line(ind, "pass"); break;
        case "break": line(ind, "break"); break;
        case "ret": line(ind, "return" + (s.e ? " " + E(s.e) : "")); break;
        case "if":
          s.branches.forEach(function (b, i) {
            line(ind, lang === "py" ? (i ? "elif " : "if ") + E(b.cond) + ":" : (i ? "elseif " : "if ") + E(b.cond) + " then");
            body(b.body, ind + 1);
          });
          if (s.els) { line(ind, lang === "py" ? "else:" : "else"); body(s.els.body, ind + 1); }
          if (lang === "ocr") line(ind, "endif");
          break;
        case "while":
          line(ind, lang === "py" ? "while " + E(s.cond) + ":" : "while " + E(s.cond));
          body(s.body, ind + 1);
          if (lang === "ocr") line(ind, "endwhile");
          break;
        case "until":
          if (lang === "ocr") { line(ind, "do"); body(s.body, ind + 1); line(ind, "until " + E(s.cond)); }
          else { line(ind, "while True:"); body(s.body, ind + 1); line(ind + 1, "if " + E(s.cond) + ":"); line(ind + 2, "break"); }
          break;
        case "for": {
          var used = uses(s.body, s.v), a = lit(s.from), stp = s.step ? E(s.step) : null;
          if (lang === "py") {
            var end = s.incl ? plus(s.to, 1, lang) : E(s.to), range;
            if (s.incl && !used && !stp && a === 1) range = E(s.to);
            else if (!stp && a === 0) range = end;
            else range = E(s.from) + ", " + end + (stp ? ", " + stp : "");
            line(ind, "for " + s.v + " in range(" + range + "):");
          } else {
            var from, to;
            if (s.incl) { from = E(s.from); to = E(s.to); }
            else if (!used && !stp && a === 0) { from = "1"; to = E(s.to); }
            else { from = E(s.from); to = plus(s.to, -1, lang); }
            line(ind, "for " + s.v + " = " + from + " to " + to + (stp ? " step " + stp : ""));
          }
          body(s.body, ind + 1);
          if (lang === "ocr") line(ind, "next " + s.v);
          break;
        }
        case "def": {
          var returns = (function has(n) { if (!n || typeof n !== "object") return false; if (Array.isArray(n)) return n.some(has); if (n.k === "ret" && n.e) return true; return Object.keys(n).some(function (k) { return k !== "k" && has(n[k]); }); })(s.body);
          var kw = lang === "py" ? "def" : returns ? "function" : "procedure";
          line(ind, kw + " " + s.name + "(" + s.params.join(", ") + ")" + (lang === "py" ? ":" : ""));
          body(s.body, ind + 1);
          if (lang === "ocr") line(ind, "end" + kw);
          break;
        }
      }
    }
    prog.forEach(function (s) { st(s, 0); });
    return out.join("\n");
  }
  // Turn code written in one language into the other (null if it can't be read)
  function translate(src, from, to) {
    if (from === to) return src;
    var c = compile(src, from);
    if (c.error) return null;
    return printProg(c.prog, to);
  }

  var CB = { printProg: printProg, translate: translate, compile: compile, run: run, World: World, check: check, stars: stars, countLines: countLines, colourLine: colourLine, show: show, Stop: Stop, CBError: CBError, COMMANDS: COMMANDS };
  if (typeof module !== "undefined" && module.exports) module.exports = CB;
  else root.CodeBot = CB;
})(this);
