/* Bug Hunt at your own pace: squash bugs by answering, earn gems, spend them on power-ups
   (double zap, shield, freeze the player just ahead). game.js runs joining, the lobby and polling,
   then hands each state to MBZ_BOUNTY.student(s, H) or MBZ_BOUNTY.host(s, H). The server keeps the score. */
(function () {
  var S = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var ICONS = [
    '<svg ' + S + '><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    '<svg ' + S + '><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
    '<svg ' + S + '><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>'
  ];
  // Gems: the in-game currency in every game (Zack, 2026-12-11; flat teal gem, style B). The server still calls them gems.
  var COIN = '<svg class="b-coin" viewBox="0 0 100 100" aria-hidden="true"><path fill="#2ec4b6" d="M25 15h50l20 25-45 50L5 40z"/><path fill="#5fe0d3" d="M25 15h50L60 40H40z"/><path fill="#1a9e92" d="M5 40h35l10 50z"/><path fill="#8af0e6" d="M40 40h20L50 90z"/></svg>';
  function art(H) { return H && H.bug ? H.bug() : '<svg class="g-pencil" viewBox="0 0 24 24" aria-hidden="true"></svg>'; }
  var clock = null, lastKey = "", busy = false, prev = {}, hostKey = "", wasFrozen = false, wasCoins = null;
  var FX = function () { return window.MBZFX; };
  var BOLT = '<svg viewBox="0 0 24 24" fill="#ffd166" stroke="#8a6212" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  function tick(fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }
  function clientNow(s) { return Date.now() + (s.offset || 0); }
  function coins(n) { return '<span class="b-coins tabnum">' + COIN + (n || 0) + "</span>"; }

  // ---- power-ups ---------------------------------------------------------------------
  function powersHTML(s, H) {
    var me = s.me;
    return s.powers.map(function (p, k) {
      if (k === 2 && s.settings.calm) return "";
      var note = p.what, ok = me.coins >= p.cost;
      if (k === 0 && me.dbl) note = "Active: " + me.dbl + " double answer" + (me.dbl === 1 ? "" : "s") + " left. Buy again to add 3 more.";
      if (k === 1 && me.shield) note = "Active: " + me.shield + " shield" + (me.shield === 1 ? "" : "s") + " ready.";
      if (k === 2) {
        if (!me.rival) { note = "Nobody to freeze yet."; ok = false; }
        else if (me.rivalSafe) { note = H.esc(me.rival) + " was just frozen, so they're safe for a few seconds."; ok = false; }
        else note = "Freeze <b>" + H.esc(me.rival) + "</b> for 10 seconds.";
      } else note = H.esc(note);
      return '<div class="b-pow' + ((k === 0 && me.dbl) || (k === 1 && me.shield) ? " b-on" : "") + '"><span class="t-ico">' + ICONS[k] + "</span><div><b>" + H.esc(p.name) + '</b><br><span class="gm g-small">' + note + "</span></div>" +
        '<button type="button" class="gbtn g-small b-buy" data-k="' + k + '"' + (ok ? "" : " disabled") + ' aria-label="Buy ' + H.esc(p.name) + " for " + p.cost + ' gems">' + COIN + p.cost + "</button></div>";
    }).join("");
  }
  function streakHTML(run) {
    var n = run % 3;
    return '<span class="b-streak" aria-label="' + n + ' of 3 in a row">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? "on" : "") + '"></i>'; }).join("") + "</span>";
  }

  // ---- pupils ---------------------------------------------------------------------
  function student(s, H) {
    if (s.phase === "done") return studentDone(s, H);
    var me = s.me || {};
    var frozen = me.frozenUntil && me.frozenUntil > clientNow(s);
    var key = [s.n, me.coins, me.rival, me.rivalSafe, frozen].join("|");
    if (busy || key === lastKey) return;
    lastKey = key;
    // Frozen: ice creeps in from the edges; thawed: it cracks and falls away
    if (FX() && frozen !== wasFrozen) { if (frozen) setTimeout(function () { FX().frost(true, H.root.querySelector(".b-ice")); }, 30); else FX().frost(false); }
    wasFrozen = !!frozen;
    var main = frozen
      ? '<div class="b-ice" role="status"><svg ' + S + ' class="b-flake">' + ICONS[2].slice(ICONS[2].indexOf(">") + 1) +
        '<p class="g-big">Frozen!</p><p>' + (me.frozenBy ? H.esc(me.frozenBy) + " froze you. " : "") + 'You can answer again in <b id="thaw" class="tabnum"></b>.</p>' +
        '<p class="gm g-small">Tip: get ahead of them, or save up for a shield and a double zap.</p></div>'
      : '<p class="g-lbl">Answer to squash bugs and earn gems</p><p class="g-big g-qt">' + H.esc(s.q.q) + "</p>" +
        '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
        H.answersHTML(s.q, { buttons: true }) + '<div id="tfb"></div><p class="gm g-small">Click an answer, or press 1, 2, 3 or 4. Three in a row earns a bonus.</p>';
    if (window.MBZFX && MBZFX.track) MBZFX.track("bounty-gems", me.coins || 0, function () { return H.root.querySelector(".t-bytes"); });
    H.draw('<div class="spread"><span class="t-bytes" aria-live="polite">' + H.face(me) + coins(me.coins) + " gems</span>" +
      '<span class="pill tabnum">' + streakHTML(me.run || 0) + (me.right || 0) + " squashed</span>" +
      '<span class="pill tabnum" id="tleft"></span></div>' +
      '<div class="t-grid"><div class="t-q">' + main + "</div>" +
      '<div class="t-shop"><p class="g-lbl">Power-ups</p>' + powersHTML(s, H) + "</div></div>");
    var cc = H.root.querySelector(".b-coins");
    if (FX() && cc && wasCoins != null && me.coins !== wasCoins) { var tn = cc.lastChild; if (tn && tn.nodeType === 3) FX().countTo(tn, wasCoins, me.coins || 0, 600); }
    wasCoins = me.coins || 0;
    tick(function () {
      var t = H.root.querySelector("#tleft"), last = H.poll.last || s;
      if (t) t.textContent = H.mmss(left(last)) + " left";
      var gl = (last.me && last.me.glitch) || 0, on = gl > clientNow(last);
      H.root.classList.toggle("b-glitch", on);
      var th = H.root.querySelector("#thaw");
      if (th) { var sec = Math.ceil((me.frozenUntil - clientNow(last)) / 1000); th.textContent = Math.max(0, sec) + "s"; if (sec <= 0) { lastKey = ""; H.refresh(); } }
    });
    var say = H.root.querySelector("#say"); if (say) say.onclick = function () { H.speak(s.q); };
    H.root.querySelectorAll(".b-buy").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true; b.disabled = true;
      H.call("/game/buy", { code: H.poll.code, n: s.n, item: +b.getAttribute("data-k") }).then(function (r) {
        busy = false; lastKey = "";
        var row = b.closest(".b-pow");
        if (FX() && r._status === 200) { FX().bump(row, "fx-pop", 600); FX().sparkle(b, 8); }
        if (FX() && r.froze) FX().fly(b, { x: innerWidth + 60, y: FX().at(b).y - 80 }, '<span class="mf-flake">' + ICONS[2] + "</span>", { n: 3, ms: 800, lift: 60 });
        if (r.froze) { var fb = H.root.querySelector("#tfb"); if (fb) fb.innerHTML = '<div class="g-fb g-ok fx-nostreak" role="status"><b>You froze ' + H.esc(r.froze) + "!</b></div>"; setTimeout(H.refresh, 900); }
        else H.refresh();
      }).catch(function () { busy = false; });
    }; });
    H.root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true;
      var i = +b.getAttribute("data-i");
      H.call("/game/answer", { code: H.poll.code, n: s.n, choice: i }).then(function (r) {
        if (r._status !== 200) { busy = false; lastKey = ""; H.refresh(); return; }
        H.root.querySelector(".t-q .ans").outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        var fb = H.root.querySelector("#tfb"), pick = H.root.querySelector(".t-q .ans .g-picked");
        if (FX() && r.right) {
          // The bug gets squashed on your answer, then the gems jump out and fly into your gems
          FX().squash(pick, H.bug("")).then(function () {});
          setTimeout(function () { FX().fly(pick, H.root.querySelector(".b-coins"), '<span class="mf-coin">' + COIN + "</span>", { n: Math.min(8, Math.max(3, Math.round((r.coins || 10) / 5))), stagger: 60 }); }, 350);
          if (r.doubled) FX().fly(pick, H.root.querySelector(".b-coins"), '<span class="mf-bolt">' + BOLT + "</span>", { n: 2, ms: 600 });
        } else if (FX() && r.shielded) FX().ring(fb, "#7fb2ff", 120);
        fb.innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
          (r.right ? "Squashed! +" + r.coins + " gems" + (r.streak ? " (3 in a row bonus)" : "") + (r.doubled ? " (double zap)" : "")
                   : r.shielded ? "Not this time, but your shield saved your streak." : "Not this time. The bug got away.") + "</b>" +
          (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        function next() { busy = false; lastKey = ""; H.refresh(); }
        var nx = H.root.querySelector("#nx");
        if (nx) { nx.onclick = next; nx.focus(); }
        else if (r.packet) setTimeout(function () { packets(s, H, fb, next); }, 500);
        else setTimeout(next, 700);
      }).catch(function () { busy = false; });
    }; });
  }
  // Mystery packets (teacher switch): pick 1 of 3 face-down packets after a right answer. The server rolls what's
  // inside; the card you pick flips over to show it. Keys 1, 2, 3 pick too.
  var PK = { bonus: ["Bonus gems!", "#2ec4b6"], double: ["Double gems!", "#f4b740"], lose: ["Oops, a leaky packet", "#ef6b6b"], shield: ["A free shield", "#7fb2ff"],
             steal: ["Sneaky steal!", "#a66bff"], swap: ["Score swap!", "#ff8fd1"], glitch: ["Glitch attack!", "#4fd1c0"] };
  function packetText(r) {
    if (r.kind === "bonus" || r.kind === "double") return "+" + r.amt + " gems";
    if (r.kind === "lose") return "-" + r.amt + " gems";
    if (r.kind === "shield") return "Your next wrong answer keeps your streak";
    if (r.kind === "steal") return "You took " + r.amt + " gems from " + r.nick;
    if (r.kind === "swap") return "You swapped gems with " + r.nick + (r.amt >= 0 ? " (+" + r.amt + ")" : " (" + r.amt + ")");
    if (r.kind === "glitch") return r.nick + "'s screen wobbles for 3 seconds";
    return "";
  }
  function packets(s, H, fb, next) {
    var BOX = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="16" width="36" height="26" rx="4" fill="#8e6bff"/><rect x="4" y="11" width="40" height="9" rx="3" fill="#a98bff"/><rect x="21" y="11" width="6" height="31" fill="#ffd166"/><text x="24" y="37" text-anchor="middle" font-family="Lexend,sans-serif" font-weight="800" font-size="13" fill="#fff">?</text></svg>';
    fb.innerHTML = '<div class="b-packs" role="group" aria-label="Pick a mystery packet"><p class="g-lbl">Pick a mystery packet</p><div class="b-packrow">' +
      [0, 1, 2].map(function (i) { return '<button type="button" class="b-pack" data-p="' + i + '">' + BOX + "<span>" + (i + 1) + "</span></button>"; }).join("") + "</div></div>";
    var done = false;
    function pick(i) {
      if (done) return; done = true;
      document.removeEventListener("keydown", key, true);
      var btn = fb.querySelector('[data-p="' + i + '"]');
      fb.querySelectorAll(".b-pack").forEach(function (b) { b.disabled = true; if (b !== btn) b.classList.add("b-packoff"); });
      H.call("/game/packet", { code: H.poll.code, n: s.n + 1 }).then(function (r) {
        if (r._status !== 200) { next(); return; }
        var k = PK[r.kind] || ["Packet", "#888"];
        btn.classList.add("b-packopen"); btn.style.setProperty("--pk", k[1]);
        btn.innerHTML = "<b>" + H.esc(k[0]) + "</b><span>" + H.esc(packetText(r)) + "</span>";
        if (FX() && (r.kind === "bonus" || r.kind === "double" || r.kind === "steal")) FX().sparkle(btn, 10);
        setTimeout(next, 1900);
      }, next);
    }
    function key(ev) { var n = +ev.key; if (n >= 1 && n <= 3) { ev.preventDefault(); ev.stopPropagation(); pick(n - 1); } }
    document.addEventListener("keydown", key, true);
    fb.querySelectorAll(".b-pack").forEach(function (b) { b.onclick = function () { pick(+b.getAttribute("data-p")); }; });
    setTimeout(function () { if (!done) { done = true; document.removeEventListener("keydown", key, true); next(); } }, 12000);   // nobody picked: carry on
  }
  function studentDone(s, H) {
    clearInterval(clock); lastKey = "";
    if (FX()) FX().frost(false); wasFrozen = false; wasCoins = null;
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: false, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + coins(t.coins) + "</li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px"><div class="bugwrap">' + H.bug("g-dead g-small") + '</div><h2 class="g-big">Time\'s up!</h2></div>' +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big">' + coins(me.coins) + '</div><div class="gm">gems</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">bugs squashed</div></div>' +
      (s.settings.board && s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (top ? '<div class="gcard"><p class="g-lbl">Top bug hunters</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---- the teacher's board --------------------------------------------------------------
  var lastRight = null;
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    var feed = (s.feed || []).map(function (f) { return f.from + f.to + f.t; }).join();
    var key = [s.answered, s.players, feed, (s.packs || []).map(function (k) { return k.t; }).join(), (s.top || []).map(function (t) { return t.coins + (t.frozen ? "f" : ""); }).join()].join("|");
    if (key !== hostKey) {
      hostKey = key;
      var hitN = lastRight != null && s.right > lastRight ? s.right - lastRight : 0; lastRight = s.right;
      if (hitN && H.zapBug) setTimeout(function () { H.zapBug(hitN); }, 30);
      var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0;
      var squad = (s.top || []).slice().sort(function (a, b) { return a.nick < b.nick ? -1 : 1; }).map(function (t) {
        var lit = prev[t.pid] != null && t.coins > prev[t.pid]; prev[t.pid] = t.coins;
        return '<span class="g-mate' + (lit ? " g-lit" : "") + (t.frozen ? " b-frozen" : "") + '" title="' + H.esc(t.nick) + '">' + H.face(t) + "</span>"; }).join("");
      var leaders = s.settings.board ? (s.top || []).slice(0, 8).map(function (t) {
        return '<li' + (t.frozen ? ' class="b-frozen"' : "") + ">" + H.nameHTML(t) + (t.frozen ? '<span class="pill g-small">Frozen</span>' : "") + coins(t.coins) + "</li>"; }).join("") : "";
      var news = (s.feed || []).map(function (f) { return '<li><span class="t-ico">' + ICONS[2] + "</span><span><b>" + H.esc(f.from) + "</b> froze <b>" + H.esc(f.to) + "</b>!</span></li>"; }).join("") +
        (s.packs || []).map(function (k) { return '<li class="b-packnews"><span class="t-ico">?</span><span><b>' + H.esc(k.from) + "</b> " + H.esc(packetText(Object.assign({ nick: k.to }, k)).replace(/^You took/, "took").replace(/^You swapped/, "swapped").replace(/^Your next wrong answer keeps your streak$/, "got a free shield").replace(/^([+-]\d+ gems)$/, "got $1")) + "</span></li>"; }).join("");
      H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<p class="g-big">Squash bugs, earn gems, use power-ups!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p>' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.right + '</div><div class="gm">bugs squashed</div></div>' +
        '<div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div><div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div></div>' +
        (news ? '<ul class="b-feed" aria-live="polite">' + news + "</ul>" : "") +
        (leaders ? '<div class="gcard"><p class="g-lbl">Top bug hunters</p><ol class="g-top">' + leaders + "</ol></div>" : "") +
        '<div class="g-squad" aria-hidden="true">' + squad + "</div>" +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div>' +
        '<div class="bugwrap">' + H.bug() + "</div></div>");
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
    }
    tick(function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); });
  }
  function hostDone(s, H) {
    clearInterval(clock); hostKey = "";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + coins(t.coins) + '<span class="tabnum gm g-small">' + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var rows = H.resultsCard(s.perQ);
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up! The class squashed ' + (s.right || 0) + " bugs.</h2>" +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top bug hunters</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      rows +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div class="bugwrap">' + H.bug("g-dead") + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_BOUNTY = { student: student, host: host, art: function () { return ""; }, reset: function () { clearInterval(clock); lastKey = ""; hostKey = ""; busy = false; prev = {}; wasFrozen = false; wasCoins = null; if (FX()) FX().frost(false); } };
})();
