/* Code Bot engine (2026-12-08 rebuild, "you are the computer").
   Reads a small piece of Python (moves, for, while, if/elif/else, def with parameters, calls, recursion)
   where a condition can be a coloured dot written *o (orange), *k (dark) or *p (pink).
   run(src, seq) works out every move the program makes. The colour of a dot is decided the first time the
   program checks it: the next letter of seq (o, k, p, or . for a plain dot). So each level is only code + seq,
   and the board is drawn from the path. Works in the browser (window.CodeBot) and in Node (tests). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CodeBot = factory();
})(this, function () {
  "use strict";
  var MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var LIMIT = 20000;

  function CBError(msg, line) { this.msg = msg; this.line = line; }

  // ---- reading the code -------------------------------------------------------------------------
  // expressions: numbers, names, + - * // %, brackets and calls like double(n) (a function that returns a number)
  function expr(src, line) {
    var toks = src.match(/\d+|[A-Za-z_]\w*|\/\/|[-+*%(),]|\S/g) || [], k = 0;
    function bad() { throw new CBError("Can't read " + src.trim(), line); }
    function peek() { return toks[k]; }
    function factor() {
      var t = toks[k++];
      if (t === undefined) bad();
      if (/^\d+$/.test(t)) return { n: +t };
      if (t === "(") { var e = sum(); if (toks[k++] !== ")") bad(); return e; }
      if (t === "-") return { op: "-", a: { n: 0 }, b: factor() };
      if (/^[A-Za-z_]\w*$/.test(t)) {
        if (peek() !== "(") return { v: t };
        k++; var args = [];
        if (peek() !== ")") { args.push(sum()); while (peek() === ",") { k++; args.push(sum()); } }
        if (toks[k++] !== ")") bad();
        return { call: t, args: args };
      }
      bad();
    }
    function prod() { var e = factor(); while (peek() === "*" || peek() === "//" || peek() === "%") { var o = toks[k++]; e = { op: o, a: e, b: factor() }; } return e; }
    function sum() { var e = prod(); while (peek() === "+" || peek() === "-") { var o = toks[k++]; e = { op: o, a: e, b: prod() }; } return e; }
    var e = sum();
    if (k !== toks.length) bad();
    return e;
  }
  function splitArgs(s) {   // split "a, f(b, c)" at top-level commas
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(") depth++; else if (c === ")") depth--;
      if (c === "," && depth === 0) { out.push(cur); cur = ""; } else cur += c;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }
  function cond(s, line) {
    s = s.trim();
    var parts = s.split(/\s+or\s+/);
    if (parts.length > 1) return { or: parts.map(function (p) { return cond(p, line); }) };
    parts = s.split(/\s+and\s+/);
    if (parts.length > 1) return { and: parts.map(function (p) { return cond(p, line); }) };
    var m = s.match(/^(not\s+)?\*([okp])$/);
    if (m) return { dot: m[2], not: !!m[1] };
    m = s.match(/^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
    if (m) return { a: expr(m[1], line), op: m[2], b: expr(m[3], line) };
    throw new CBError("Can't read " + s, line);
  }
  function parse(src) {
    var lines = [];
    src.split("\n").forEach(function (t, i) {
      if (t.trim()) lines.push({ i: i, ind: t.match(/^ */)[0].length, t: t.trim() });
    });
    var pos = 0;
    function body(ind, l) {
      if (pos >= lines.length || lines[pos].ind <= ind) throw new CBError("Nothing inside", l.i);
      return block(lines[pos].ind);
    }
    function block(ind) {
      var out = [];
      while (pos < lines.length && lines[pos].ind === ind) out.push(stmt(ind));
      if (pos < lines.length && lines[pos].ind > ind) throw new CBError("Bad indent", lines[pos].i);
      return out;
    }
    function stmt(ind) {
      var l = lines[pos++], t = l.t, m;
      if ((m = t.match(/^for (\w+) in range\((.+)\)\s*:$/))) return { k: "for", v: m[1], n: expr(m[2], l.i), line: l.i, body: body(ind, l) };
      if ((m = t.match(/^while (.+?)\s*:$/))) return { k: "while", c: cond(m[1], l.i), line: l.i, body: body(ind, l) };
      if ((m = t.match(/^if (.+?)\s*:$/))) {
        var node = { k: "if", line: l.i, arms: [{ c: cond(m[1], l.i), line: l.i, body: body(ind, l) }] };
        while (pos < lines.length && lines[pos].ind === ind) {
          var t2 = lines[pos].t, l2;
          if ((m = t2.match(/^elif (.+?)\s*:$/))) { l2 = lines[pos++]; node.arms.push({ c: cond(m[1], l2.i), line: l2.i, body: body(ind, l2) }); }
          else if (/^else\s*:$/.test(t2)) { l2 = lines[pos++]; node.els = body(ind, l2); break; }
          else break;
        }
        return node;
      }
      if ((m = t.match(/^def (\w+)\((.*)\)\s*:$/))) return { k: "def", name: m[1], params: m[2].trim() ? m[2].split(",").map(function (s) { return s.trim(); }) : [], line: l.i, body: body(ind, l) };
      if ((m = t.match(/^([a-z_]\w*)\s*=(?!=)\s*(.+)$/i))) return { k: "set", v: m[1], e: expr(m[2], l.i), line: l.i };
      if ((m = t.match(/^return(?:\s+(.+))?$/))) return { k: "ret", e: m[1] ? expr(m[1], l.i) : null, line: l.i };
      if ((m = t.match(/^(\w+)\((.*)\)$/))) {
        if (MOVES[m[1]]) { if (m[2].trim()) throw new CBError(m[1] + "() takes nothing in the brackets", l.i); return { k: "move", d: m[1], line: l.i }; }
        return { k: "call", name: m[1], args: splitArgs(m[2]).map(function (s) { return expr(s, l.i); }), line: l.i };
      }
      throw new CBError("Can't read this line", l.i);
    }
    return block(0);
  }

  // ---- running it -------------------------------------------------------------------------------
  // opt.size [cols, rows] fixes the board: walking off one side comes back in on the other (wrap).
  // opt.start [x, y] is where the bot starts on a fixed board. Without size the board is the box around the path.
  function run(src, seq, opt) {
    var prog = parse(src);
    seq = seq || ""; opt = opt || {};
    var W = opt.size ? opt.size[0] : 0, H = opt.size ? opt.size[1] : 0;
    var x = opt.start ? opt.start[0] : 0, y = opt.start ? opt.start[1] : 0, x0 = x, y0 = y, si = 0, steps = 0, depth = 0;
    var st = { calls: 0, maxDepth: 0, checks: 0, sets: 0, recursive: false }, stack = [];
    var colour = {}, trace = [], funcs = {};
    function tick(line) { if (++steps > LIMIT) throw new CBError("This never stops", line); }
    function val(e, env, line) {
      if ("n" in e) return e.n;
      if (e.v) { if (!(e.v in env)) throw new CBError(e.v + " has no value here", line); return env[e.v]; }
      if (e.call) {
        var r = call(e.call, e.args, env, line);
        if (r === undefined) throw new CBError(e.call + " does not return a number", line);
        return r;
      }
      var a = val(e.a, env, line), b = val(e.b, env, line);
      if ((e.op === "//" || e.op === "%") && b === 0) throw new CBError("Can't divide by 0", line);
      switch (e.op) { case "+": return a + b; case "-": return a - b; case "*": return a * b; case "//": return Math.floor(a / b); default: return ((a % b) + b) % b; }
    }
    function call(name, args, env, line) {
      var f = funcs[name];
      if (!f) throw new CBError(name + " is not made yet", line);
      if (f.params.length !== args.length) throw new CBError(name + " needs " + f.params.length + " numbers", line);
      var env2 = Object.create(top);   // a function can read the main program's variables
      f.params.forEach(function (p, pi) { env2[p] = val(args[pi], env, line); });
      if (++depth > 60) throw new CBError("Too many calls inside calls", line);
      st.calls++; st.maxDepth = Math.max(st.maxDepth, depth);
      if (stack.indexOf(name) >= 0) st.recursive = true;
      stack.push(name);
      var r = exec(f.body, env2);
      stack.pop();
      depth--;
      return r ? r.ret : undefined;
    }
    function here(line) {
      var k = x + "," + y;
      if (!(k in colour)) {
        if (si >= seq.length) throw new CBError("seq ran out", line);
        colour[k] = seq[si++];
      }
      return colour[k];
    }
    function test(c, env, line) {
      st.checks++;
      if (c.or) return c.or.some(function (x) { return test(x, env, line); });
      if (c.and) return c.and.every(function (x) { return test(x, env, line); });
      if (c.dot) { var r = here(line) === c.dot; return c.not ? !r : r; }
      var a = val(c.a, env, line), b = val(c.b, env, line);
      switch (c.op) { case "==": return a === b; case "!=": return a !== b; case ">": return a > b; case "<": return a < b; case ">=": return a >= b; default: return a <= b; }
    }
    function exec(list, env) {
      for (var i = 0; i < list.length; i++) {
        var s = list[i];
        tick(s.line);
        if (s.k === "move") {
          x += MOVES[s.d][0]; y += MOVES[s.d][1];
          var wr = false;
          if (W) { if (x < 0 || x >= W) { x = (x + W) % W; wr = true; } if (y < 0 || y >= H) { y = (y + H) % H; wr = true; } }
          trace.push({ d: s.d, line: s.line, x: x, y: y, wrap: wr });
        }
        else if (s.k === "for") { var n = val(s.n, env, s.line), sig; for (var j = 0; j < n; j++) { env[s.v] = j; if ((sig = exec(s.body, env))) return sig; } }
        else if (s.k === "while") { while (test(s.c, env, s.line)) { tick(s.line); if ((sig = exec(s.body, env))) return sig; } }
        else if (s.k === "if") {
          var done = false;
          for (var a = 0; a < s.arms.length && !done; a++) if (test(s.arms[a].c, env, s.arms[a].line)) { done = true; if ((sig = exec(s.arms[a].body, env))) return sig; }
          if (!done && s.els && (sig = exec(s.els, env))) return sig;
        }
        else if (s.k === "ret") { if (depth === 0) throw new CBError("return only works inside a function", s.line); return { ret: s.e ? val(s.e, env, s.line) : undefined }; }
        else if (s.k === "def") funcs[s.name] = s;
        else if (s.k === "set") { env[s.v] = val(s.e, env, s.line); st.sets++; }
        else if (s.k === "call") call(s.name, s.args, env, s.line);
      }
    }
    var top = {};
    exec(prog, top);
    // the board: every dot the path touches; normalised so the top left is 0,0
    var pts = [[x0, y0]].concat(trace.map(function (t) { return [t.x, t.y]; }));
    var minX = x0, minY = y0, maxX = x0, maxY = y0;
    if (W) { minX = 0; minY = 0; maxX = W - 1; maxY = H - 1; }
    else pts.forEach(function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); });
    // opt.pad {cols, rows, seed}: spare dots round the path so the board's shape does not give the route away
    var C = maxX - minX + 1, R = maxY - minY + 1;
    if (!W && opt.pad) {
      var C2 = Math.max(C, opt.pad.cols), R2 = Math.max(R, opt.pad.rows), rr = seeded(opt.pad.seed);
      minX -= Math.floor(rr() * (C2 - C + 1)); minY -= Math.floor(rr() * (R2 - R + 1)); C = C2; R = R2;
    }
    var path = pts.map(function (p) { return [p[0] - minX, p[1] - minY]; });
    var colours = {};
    Object.keys(colour).forEach(function (k) {
      if (colour[k] === ".") return;
      var p = k.split(",");
      colours[(+p[0] - minX) + "," + (+p[1] - minY)] = colour[k];
    });
    return { stats: st, moves: trace.map(function (t) { return t.d; }), wraps: trace.map(function (t) { return t.wrap; }), lines: trace.map(function (t) { return t.line; }), path: path,
      cols: C, rows: R, colours: colours, seqUsed: si, seqLeft: seq.length - si };
  }

  function seeded(seed) {
    var t = seed >>> 0;
    return function () { t += 0x6D2B79F5; var z = t; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
  }
  // run options for level number n (1-based): a fixed board (size/start, also picture levels), or spare dots from level 6
  function optsFor(l, n) {
    if (l.size) return { size: l.size, start: l.start };
    if (l.path || n <= 5) return {};
    return { pad: { cols: Math.min(14, 5 + Math.floor(n / 18)), rows: Math.min(9, 4 + Math.floor(n / 28)), seed: n * 104729 } };
  }

  // ---- the path line drawn on the board. A decoy level (at most 10 in the game) gets a line that takes
  // one wrong turn about 60% of the way along, so pupils must still read the code. ------------------
  function walk(r, moves) {
    var p = r.path[0].slice(), pts = [p.slice()], wraps = [], out = false;
    moves.forEach(function (d) {
      p[0] += MOVES[d][0]; p[1] += MOVES[d][1];
      var wr = false;
      if (p[0] < 0 || p[0] >= r.cols) { p[0] = (p[0] + r.cols) % r.cols; wr = true; }
      if (p[1] < 0 || p[1] >= r.rows) { p[1] = (p[1] + r.rows) % r.rows; wr = true; }
      if (wr && !r.wraps.some(Boolean)) out = true;
      wraps.push(wr); pts.push(p.slice());
    });
    return { pts: pts, wraps: wraps, out: out };
  }
  function pathLine(r, decoy) {
    if (!decoy || r.moves.length < 3) return walk(r, r.moves);
    var k = Math.max(1, Math.min(r.moves.length - 1, Math.floor(r.moves.length * 0.6)));
    var turn = { right: ["down", "up", "left"], left: ["up", "down", "right"], up: ["right", "left", "down"], down: ["left", "right", "up"] }[r.moves[k]];
    for (var t = 0; t < turn.length; t++) {
      var m = r.moves.slice(); m[k] = turn[t];
      var w = walk(r, m);
      if (!w.out) return w;
    }
    var m2 = r.moves.slice(); m2[k] = turn[0];
    return walk(r, m2);
  }

  // Extra line pieces that branch off the route, so the path line is not easy to follow (Zack: "make them
  // more complicated", except the first few levels). Same pieces every time for a level (seeded).
  // amount = share of the empty links between neighbouring dots to draw; links next to the route are 3x as likely.
  function noise(r, amount, seed) {
    if (!amount) return [];
    var on = {}, route = {};
    r.path.forEach(function (p, i) {
      on[p.join(",")] = 1;
      if (i && !r.wraps[i - 1]) { var a = r.path[i - 1].join(","), b = p.join(","); route[a + "|" + b] = route[b + "|" + a] = 1; }
    });
    var cand = [];
    for (var y = 0; y < r.rows; y++) for (var x = 0; x < r.cols; x++) {
      [[1, 0], [0, 1]].forEach(function (v) {
        var x2 = x + v[0], y2 = y + v[1];
        if (x2 >= r.cols || y2 >= r.rows) return;
        var a = x + "," + y, b = x2 + "," + y2;
        if (route[a + "|" + b]) return;
        cand.push({ e: [[x, y], [x2, y2]], w: on[a] || on[b] ? 3 : 1 });
      });
    }
    var n = Math.round(cand.length * amount), out = [];
    var t = seed >>> 0;
    function rnd() { t += 0x6D2B79F5; var z = t; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }
    while (out.length < n && cand.length) {
      var tot = 0; cand.forEach(function (c) { tot += c.w; });
      var pick = rnd() * tot, k = 0;
      while (k < cand.length - 1 && (pick -= cand[k].w) > 0) k++;
      out.push(cand.splice(k, 1)[0].e);
    }
    return out;
  }
  function noiseFor(n) { return n <= 10 ? 0 : 0.2 + 0.35 * Math.min(1, (n - 11) / 89) + 0.05 * Math.min(1, Math.max(0, (n - 100) / 100)); }

  // ---- how hard a level is to trace (2026-12-09: Zack wants a steady climb all the way to 200) ------
  // Reading effort: key presses, lines, functions, nesting, variables, calls, checks, recursion.
  function difficulty(src, r) {
    var lines = src.split("\n").filter(function (t) { return t.trim(); });
    var defs = lines.filter(function (t) { return /^\s*def /.test(t); }).length;
    var nest = Math.max.apply(null, lines.map(function (t) { return t.match(/^ */)[0].length / 4; }));
    var names = {};
    lines.forEach(function (t) {
      var m = t.match(/^\s*for (\w+) in/); if (m) names[m[1]] = 1;
      m = t.match(/^\s*([a-z_]\w*)\s*=(?!=)/i); if (m) names[m[1]] = 1;
      m = t.match(/^\s*def \w+\((.*)\)/); if (m && m[1].trim()) m[1].split(",").forEach(function (p) { names[p.trim()] = 1; });
    });
    var st = r.stats;
    return Math.round(r.moves.length + lines.length * 1.5 + defs * 6 + nest * 4 + Object.keys(names).length * 3 +
      st.calls * 0.6 + st.checks * 0.4 + st.maxDepth * 1.5 + (st.recursive ? 10 : 0));
  }

  // ---- colouring a code line for the page (HTML) ------------------------------------------------
  var KW = /^(for|in|range|while|if|elif|else|not|def|and|or|return)$/;
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function colourLine(t) {
    var out = "", m, re = /(\*[okp])|([A-Za-z_]\w*)|(\d+)|(\s+)|([^\sA-Za-z_\d*]+|\*)/g;
    while ((m = re.exec(t))) {
      if (m[1]) out += '<span class="cbd cbd-' + m[1][1] + '" role="img" aria-label="' + { o: "orange", k: "dark", p: "pink" }[m[1][1]] + ' dot"></span>';
      else if (m[2]) out += KW.test(m[2]) ? '<span class="cbk">' + m[2] + "</span>" : MOVES[m[2]] ? '<span class="cbmv">' + m[2] + "</span>" : '<span class="cbn">' + m[2] + "</span>";
      else if (m[3]) out += '<span class="cbnum">' + m[3] + "</span>";
      else out += esc(m[0]);
    }
    return out;
  }

  return { parse: parse, run: run, pathLine: pathLine, optsFor: optsFor, difficulty: difficulty, noise: noise, noiseFor: noiseFor, colourLine: colourLine, CBError: CBError, MOVES: MOVES };
});
