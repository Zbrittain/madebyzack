/* Server Tycoon: answer questions at your own pace to earn gems, and spend them on upgrades.
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_TYCOON.student(s, H) or MBZ_TYCOON.host(s, H). The server works out everyone's gems. */
(function () {
  var ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>'
  ];
  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A server rack">' +
      '<rect x="55" y="12" width="90" height="136" rx="8" fill="none" stroke="currentColor" stroke-width="6"/>' +
      [30, 66, 102].map(function (y, i) { return '<rect x="68" y="' + y + '" width="64" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="4"/>' +
        '<circle cx="80" cy="' + (y + 13) + '" r="4" fill="' + ["#3ee6a8", "#ffd166", "#3ee6a8"][i] + '"/><path d="M95 ' + (y + 13) + 'h28" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'; }).join("") +
      '<text x="168" y="44" font-family="Lexend, sans-serif" font-weight="700" font-size="22" fill="#ffd166">+5</text></svg>';
  }
  function fmt(n) { n = Math.round(n || 0); return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "m" : n.toLocaleString("en-GB"); }
  var GEM = '<svg class="b-coin" viewBox="0 0 100 100" aria-hidden="true"><path fill="#2ec4b6" d="M25 15h50l20 25-45 50L5 40z"/><path fill="#5fe0d3" d="M25 15h50L60 40H40z"/><path fill="#1a9e92" d="M5 40h35l10 50z"/><path fill="#8af0e6" d="M40 40h20L50 90z"/></svg>';
  var clock = null, lastKey = "", busy = false, prevBytes = {}, was = null;
  var FX = function () { return window.MBZFX; };
  // Your server room: a rack for each upgrade you've bought (up to 6). Lights blink faster with
  // better servers, fans spin faster with a bigger multiplier, a shield light shows backups.
  function rackHTML(me, fresh) {
    var lv = me.lv || [0, 0, 0], n = Math.min(6, 1 + lv[0] + lv[1] + lv[2]), blink = Math.max(0.7, 1.6 - lv[0] * 0.2), fan = Math.max(0.25, 1.4 - lv[1] * 0.3);
    var racks = "";
    for (var i = 0; i < n; i++) racks += '<div class="t-rk' + (fresh && i === n - 1 ? " fx-new" : "") + '" style="--blink:' + blink + "s;--fan:" + fan + 's">' +
      '<i class="t-led" style="animation-delay:-' + (i * 0.37 % 1).toFixed(2) + 's"></i><i class="t-led t-led2" style="animation-delay:-' + (i * 0.61 % 1).toFixed(2) + 's"></i>' +
      '<span class="t-slot"></span><svg class="t-fan" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M10 10C10 6 12 4 14 4M10 10c4 0 6 2 6 4M10 10c0 4-2 6-4 6M10 10c-4 0-6-2-6-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' +
      (lv[2] ? '<i class="t-sh" title="Backups on"></i>' : "") + "</div>";
    return '<div class="t-room" aria-hidden="true">' + racks + "</div>";
  }
  function tick(H, fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }

  // ---- the shop ---------------------------------------------------------------------
  var WHAT = ["Gems for each right answer", "Multiplies what you earn", "A wrong answer loses this much of a right answer"];
  function shopHTML(s, H) {
    var me = s.me, lv = me.lv;
    return s.shop.map(function (it, k) {
      var l = lv[k], max = l >= it.cost.length, cost = max ? 0 : it.cost[l];
      var show = function (v) { return k === 0 ? fmt(v) : k === 1 ? "x" + v : Math.round(v * 100) + "%"; };
      var now = show(it.levels[l]), next = max ? "" : show(it.levels[l + 1]);
      return '<div class="t-item"><span class="t-ico">' + ICONS[k] + "</span><div><b>" + H.esc(it.name) + '</b> <span class="gm g-small">level ' + (l + 1) + "</span>" +
        '<br><span class="gm g-small">' + WHAT[k] + ": <b>" + now + "</b>" + (max ? "" : " then <b>" + next + "</b>") + "</span></div>" +
        (max ? '<span class="pill">Maxed</span>' : '<button type="button" class="gbtn g-small t-buy" data-k="' + k + '"' + (me.bytes < cost ? " disabled" : "") +
          ' aria-label="Buy ' + H.esc(it.name) + " for " + fmt(cost) + ' gems">' + GEM + fmt(cost) + "</button>") + "</div>";
    }).join("");
  }

  // ---- pupils ---------------------------------------------------------------------
  function student(s, H) {
    if (s.phase === "done") return studentDone(s, H);
    var me = s.me || {};
    var key = s.n + "|" + me.bytes;
    if (busy || key === lastKey) return;
    lastKey = key;
    if (window.MBZFX && MBZFX.track) MBZFX.track("tycoon-gems", me.bytes || 0, function () { return H.root.querySelector(".t-bytes"); }, fmt);
    H.draw('<div class="spread"><span class="t-bytes tabnum" aria-live="polite">' + H.face(me) + GEM + fmt(me.bytes) + " gems</span>" +
      '<span class="pill tabnum">' + me.right + " right · " + fmt(me.perRight) + " per answer</span>" +
      '<span class="pill tabnum" id="tleft"></span></div>' +
      '<div class="t-grid"><div class="t-q"><p class="g-lbl">Answer to earn gems</p><p class="g-big g-qt">' + H.esc(s.q.q) + "</p>" +
      '<div><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div>" +
      H.answersHTML(s.q, { buttons: true }) + '<div id="tfb"></div><p class="gm g-small">Click an answer, or press 1, 2, 3 or 4. Three right in a row earns double.</p></div>' +
      '<div class="t-shop">' + rackHTML(me, was && was.racks != null && Math.min(6, 1 + me.lv[0] + me.lv[1] + me.lv[2]) > was.racks) + '<p class="g-lbl">Upgrades</p>' + shopHTML(s, H) + "</div></div>");
    // Bytes count up to the new total; upgrades you can now afford light up once
    var tb = H.root.querySelector(".t-bytes"), tn = tb && tb.lastChild;
    if (FX() && was && was.bytes !== me.bytes && tn && tn.nodeType === 3) FX().countTo(tn, was.bytes, me.bytes, 650, function (v) { return fmt(v) + " gems"; });
    H.root.querySelectorAll(".t-buy").forEach(function (b) { var k = b.getAttribute("data-k"); if (FX() && was && !b.disabled && was.can[k] === false) FX().bump(b.closest(".t-item"), "fx-afford", 1400); });
    var can = {}; H.root.querySelectorAll(".t-buy").forEach(function (b) { can[b.getAttribute("data-k")] = !b.disabled; });
    was = { bytes: me.bytes, racks: Math.min(6, 1 + me.lv[0] + me.lv[1] + me.lv[2]), can: can };
    tick(H, function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)) + " left"; });
    H.root.querySelector("#say").onclick = function () { H.speak(s.q); };
    H.root.querySelectorAll(".t-buy").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true; b.disabled = true;
      H.call("/game/buy", { code: H.poll.code, n: s.n, item: +b.getAttribute("data-k") }).then(function (r) {
        if (FX() && (!r || r._status === 200)) { FX().stamp("Ka-ching!", b, "mf-gold mf-small", 1100); FX().sparkle(b, 10); }
        busy = false; lastKey = ""; H.refresh(); })
        .catch(function () { busy = false; });
    }; });
    H.root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () {
      if (busy) return; busy = true;
      var i = +b.getAttribute("data-i");
      H.call("/game/answer", { code: H.poll.code, n: s.n, choice: i }).then(function (r) {
        if (r._status !== 200) { busy = false; lastKey = ""; H.refresh(); return; }
        var q = H.root.querySelector(".t-q .ans");
        q.outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
        var fb = H.root.querySelector("#tfb");
        if (FX() && r.right) {   // a stream of 1s and 0s pours into your gems
          var src = H.root.querySelector(".t-q .ans .g-picked");
          FX().fly(src, H.root.querySelector(".t-bytes"), function () { return '<span class="mf-coin">' + GEM + "</span>"; }, { n: r.power ? 12 : 7, ms: 650, spread: 70, stagger: 45 });
          FX().bump(H.root.querySelector(".t-room"), "fx-surge", 900);
        }
        fb.innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
          (r.right ? (r.power ? "Three in a row! Double: +" : "Right! +") + fmt(r.bytes) + " gems" : "Not this time." + (r.bytes ? " " + fmt(r.bytes) + " gems" : "")) + "</b>" +
          (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
        function next() { busy = false; lastKey = ""; H.refresh(); }
        var nx = H.root.querySelector("#nx");
        if (nx) { nx.onclick = next; nx.focus(); } else setTimeout(next, 700);
      }).catch(function () { busy = false; });
    }; });
  }
  function studentDone(s, H) {
    clearInterval(clock); lastKey = ""; was = null;
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: false, practice: false } })); } catch (e) {}
    var top = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.bytes) + " gems</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up!</h2></div>' +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + fmt(me.bytes) + '</div><div class="gm">gems</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      (s.settings.board && s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (top ? '<div class="gcard"><p class="g-lbl">Top tycoons</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---- the teacher's board --------------------------------------------------------------
  var hostKey = "";
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    var key = [s.answered, s.players, s.total].join("|");
    if (key !== hostKey) {
      hostKey = key;
      var pc = s.answered ? Math.round(100 * s.right / s.answered) : 0;
      var squad = (s.top || []).slice().sort(function (a, b) { return a.nick < b.nick ? -1 : 1; }).map(function (t) {
        var lit = prevBytes[t.pid] != null && t.bytes > prevBytes[t.pid]; prevBytes[t.pid] = t.bytes;
        return '<span class="g-mate' + (lit ? " g-lit" : "") + '" title="' + H.esc(t.nick) + '">' + H.face(t) + "</span>"; }).join("");
      var leaders = s.settings.board ? (s.top || []).slice(0, 5).map(function (t) {
        return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.bytes) + "</span></li>"; }).join("") : "";
      H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<p class="g-big">Answer questions to earn gems. Spend them on upgrades!</p>' +
        '<p class="joincode tabnum" id="tleft" aria-label="Time left"></p>' +
        '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + s.answered + '</div><div class="gm">answers</div></div>' +
        '<div><div class="g-big tabnum">' + pc + '%</div><div class="gm">right</div></div><div><div class="g-big tabnum">' + fmt(s.total) + '</div><div class="gm">gems earned by the class</div></div></div>' +
        (leaders ? '<div class="gcard"><p class="g-lbl">Top tycoons</p><ol class="g-top">' + leaders + "</ol></div>" : "") +
        '<div class="g-squad" aria-hidden="true">' + squad + "</div>" +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End game</button></div></div>' +
        '<div style="display:grid;place-items:center">' + art() + "</div></div>");
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
    }
    tick(H, function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); });
  }
  function hostDone(s, H) {
    clearInterval(clock); hostKey = "";
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.bytes) + " gems · " + t.right + " of " + t.n + " right</span></li>"; };
    var show = s.settings.board ? (s.top || []).slice(0, 3) : [];
    var rows = H.resultsCard(s.perQ);
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up! The class earned ' + fmt(s.total) + " gems.</h2>" +
      (show.length ? '<div class="gcard"><p class="g-lbl">Top tycoons</p><ol class="g-top">' + show.map(row).join("") + "</ol></div>" : "") +
      rows +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_TYCOON = { student: student, host: host, art: art, reset: function () { clearInterval(clock); lastKey = ""; hostKey = ""; busy = false; prevBytes = {}; } };
})();
