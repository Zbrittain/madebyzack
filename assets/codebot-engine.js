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
  function expr(s, line) {
    s = s.trim();
    var parts = s.split(/\s*([+-])\s*/);
    var terms = [], ops = [];
    for (var i = 0; i < parts.length; i++) {
      if (i % 2) { ops.push(parts[i]); continue; }
      var p = parts[i];
      if (/^\d+$/.test(p)) terms.push({ n: +p });
      else if (/^[a-z_]\w*$/i.test(p)) terms.push({ v: p });
      else throw new CBError("Can't read " + s, line);
    }
    return { terms: terms, ops: ops };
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
      if ((m = t.match(/^(\w+)\((.*)\)$/))) {
        if (MOVES[m[1]]) { if (m[2].trim()) throw new CBError(m[1] + "() takes nothing in the brackets", l.i); return { k: "move", d: m[1], line: l.i }; }
        return { k: "call", name: m[1], args: m[2].trim() ? m[2].split(",").map(function (s) { return expr(s, l.i); }) : [], line: l.i };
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
    var colour = {}, trace = [], funcs = {};
    function tick(line) { if (++steps > LIMIT) throw new CBError("This never stops", line); }
    function val(e, env, line) {
      var total = 0;
      e.terms.forEach(function (t, i) {
        var v = "n" in t ? t.n : t.v in env ? env[t.v] : undefined;
        if (v === undefined) throw new CBError(t.v + " has no value here", line);
        total = i === 0 ? v : e.ops[i - 1] === "+" ? total + v : total - v;
      });
      return total;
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
        else if (s.k === "for") { var n = val(s.n, env, s.line); for (var j = 0; j < n; j++) { env[s.v] = j; exec(s.body, env); } }
        else if (s.k === "while") { while (test(s.c, env, s.line)) { tick(s.line); exec(s.body, env); } }
        else if (s.k === "if") {
          var done = false;
          for (var a = 0; a < s.arms.length && !done; a++) if (test(s.arms[a].c, env, s.arms[a].line)) { exec(s.arms[a].body, env); done = true; }
          if (!done && s.els) exec(s.els, env);
        }
        else if (s.k === "def") funcs[s.name] = s;
        else if (s.k === "set") env[s.v] = val(s.e, env, s.line);
        else if (s.k === "call") {
          var f = funcs[s.name];
          if (!f) throw new CBError(s.name + " is not made yet", s.line);
          if (f.params.length !== s.args.length) throw new CBError(s.name + " needs " + f.params.length + " numbers", s.line);
          var env2 = Object.create(top);   // a function can read the main program's variables
          f.params.forEach(function (p, pi) { env2[p] = val(s.args[pi], env, s.line); });
          if (++depth > 60) throw new CBError("Too many calls inside calls", s.line);
          exec(f.body, env2);
          depth--;
        }
      }
    }
    var top = {};
    exec(prog, top);
    // the board: every dot the path touches; normalised so the top left is 0,0
    var pts = [[x0, y0]].concat(trace.map(function (t) { return [t.x, t.y]; }));
    var minX = x0, minY = y0, maxX = x0, maxY = y0;
    if (W) { minX = 0; minY = 0; maxX = W - 1; maxY = H - 1; }
    else pts.forEach(function (p) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); });
    var path = pts.map(function (p) { return [p[0] - minX, p[1] - minY]; });
    var colours = {};
    Object.keys(colour).forEach(function (k) {
      if (colour[k] === ".") return;
      var p = k.split(",");
      colours[(+p[0] - minX) + "," + (+p[1] - minY)] = colour[k];
    });
    return { moves: trace.map(function (t) { return t.d; }), wraps: trace.map(function (t) { return t.wrap; }), lines: trace.map(function (t) { return t.line; }), path: path,
      cols: maxX - minX + 1, rows: maxY - minY + 1, colours: colours, seqUsed: si, seqLeft: seq.length - si };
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

  // ---- colouring a code line for the page (HTML) ------------------------------------------------
  var KW = /^(for|in|range|while|if|elif|else|not|def|and|or)$/;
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

  return { parse: parse, run: run, pathLine: pathLine, noise: noise, noiseFor: noiseFor, colourLine: colourLine, CBError: CBError, MOVES: MOVES };
});
