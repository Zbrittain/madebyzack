/* Fort Fight: answer questions at your own pace for energy, roll snowballs (or fill water balloons in the
   summer look) and throw them at classmates. Forts block hits. The server (backend/api/fort.mjs) works out
   everything; game.js runs joining, the lobby and polling, then hands each state to
   MBZ_FORT.student(s, H) or MBZ_FORT.host(s, H). */
(function () {
  // The two looks. Same game, different words and colours.
  var LOOKS = {
    snow: { ball: "snowball", balls: "snowballs", roll: "Roll a snowball", forts: ["Snow wall", "Ice wall", "Igloo"],
            boost: "Blizzard", boostTip: "Every snowball rolled counts double for 30 seconds", shrink: "Thaw", shrinkTip: "Every fort melts to half its bricks",
            teams: ["Polar Bears", "Penguins"], brick: ["#ffffff", "#cfefff", "#e8f6ff"], edge: "#6f8fae", ballFill: "#ffffff" },
    summer: { ball: "water balloon", balls: "water balloons", roll: "Fill a water balloon", forts: ["Sand wall", "Sandcastle", "Beach fort"],
            boost: "Splash time", boostTip: "Every water balloon filled counts double for 30 seconds", shrink: "Big wave", shrinkTip: "A wave washes every fort down to half its bricks",
            teams: ["Crabs", "Seagulls"], brick: ["#f2d58f", "#e9c46a", "#f4a259"], edge: "#9a6f24", ballFill: "#5ec8f2" }
  };
  var lookOf = function (s) { return LOOKS[(s.settings && s.settings.look) || "snow"] || LOOKS.snow; };
  var BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
  function ballSVG(L, giant) {
    var r = giant ? 10 : 7;
    return '<svg class="f-ball' + (giant ? " f-giant" : "") + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="' + r + '" fill="' + L.ballFill + '" stroke="' + L.edge + '" stroke-width="2"/>' +
      '<circle cx="' + (12 - r / 3) + '" cy="' + (12 - r / 3) + '" r="' + r / 4 + '" fill="#fff" fill-opacity=".7"/></svg>';
  }
  // A fort: a row of bricks, taller with each level. Knocked out bricks show as faint outlines.
  function fortSVG(L, f, wide) {
    f = f || { lv: 0, bricks: 3, max: 3 };
    var per = f.max <= 3 ? 3 : f.max <= 5 ? 3 : 4, rows = Math.ceil(f.max / per), bw = 16, bh = 10, w = per * bw + 8, h = rows * bh + (f.lv === 2 ? 10 : 2), out = "";
    for (var i = 0; i < f.max; i++) {
      var row = Math.floor(i / per), col = i % per, x = 4 + col * bw + (row % 2 ? 4 : 0), y = h - (row + 1) * bh;
      var on = i < f.bricks;
      out += '<rect x="' + x + '" y="' + y + '" width="' + (bw - 2) + '" height="' + (bh - 2) + '" rx="2" fill="' + (on ? L.brick[f.lv] : "none") + '" stroke="' + L.edge + '"' + (on ? "" : ' stroke-dasharray="2 2" stroke-opacity=".6"') + "/>";
    }
    if (f.lv === 2) out += '<path d="M4 10 Q' + w / 2 + ' -6 ' + (w - 4) + ' 10" fill="none" stroke="' + L.edge + '" stroke-width="2"/>';
    return '<svg class="f-fort' + (wide ? " f-wide" : "") + '" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + L.forts[f.lv] + ", " + f.bricks + " of " + f.max + ' bricks">' + out + "</svg>";
  }
  function body(H, p) { return p.look && p.look !== "guest" && window.MBZA ? '<span class="f-body">' + window.MBZA.svg("3 -1 26 38", p.look) + "</span>" : '<span class="f-body f-headonly">' + H.face(p) + "</span>"; }
  function art() {
    return '<svg class="g-pencil" viewBox="0 0 200 160" role="img" aria-label="A snow fort and snowballs">' +
      '<path d="M40 130 Q100 40 160 130Z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M84 130 v-22 a16 16 0 0 1 32 0 v22" fill="none" stroke="currentColor" stroke-width="5"/>' +
      '<path d="M60 104 h80 M50 118 h100" stroke="currentColor" stroke-width="3" stroke-opacity=".5"/>' +
      '<circle cx="168" cy="54" r="12" fill="#8fe3ff"/><circle cx="140" cy="30" r="8" fill="#8fe3ff" fill-opacity=".7"/><circle cx="30" cy="60" r="9" fill="#f2d58f"/></svg>';
  }
  function fmt(n) { return Math.round(n || 0).toLocaleString("en-GB"); }
  function left(s) { return Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000); }
  var clock = null, shownN = -1, busy = false, parts = {}, Hcur = null, seenFeed = 0;
  function tick(fn) { clearInterval(clock); clock = setInterval(fn, 250); }
  // Only redraw a part when what it shows has changed, so buttons keep focus between polls
  function put(H, id, html) { if (parts[id] === html) return; var el = H.root.querySelector("#" + id); if (el) { el.innerHTML = html; parts[id] = html; } }
  function energyHTML(e) {
    return '<span class="c-energy' + (e <= 0 ? " c-zero" : "") + '"><span class="c-en tabnum">' + BOLT + "<b>" + fmt(e) + '</b></span><span class="c-bar" aria-hidden="true"><i style="width:' + Math.min(100, e) + '%"></i></span></span>';
  }
  function teamName(s, t) { return lookOf(s).teams[t] || "Team " + (t + 1); }
  function feedHTML(s, H, forHost) {
    var L = lookOf(s);
    return (s.feed || []).map(function (f) {
      if (f.k === "thaw") return '<div class="f-blk">' + L.shrink + "! Every fort lost half its bricks.</div>";
      var who = function (n, me) { return me && !forHost ? "you" : H.esc(n); };
      var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
      var giant = f.g ? "giant " : "";
      if (f.k === "hit") return '<div class="f-hit">' + cap(who(f.from, f.fromMe)) + " hit " + who(f.to, f.toMe) + " with a " + giant + L.ball + (f.lose ? ": -" + f.lose + " points" : "") + "</div>";
      return '<div class="f-blk">' + cap(who(f.to, f.toMe)) + (f.toMe && !forHost ? "r" : "'s") + " fort blocked " + who(f.from, f.fromMe) + (f.fromMe && !forHost ? "r" : "'s") + " " + giant + L.ball + "</div>";
    }).join("");
  }

  // ---- pupils ---------------------------------------------------------------------
  function student(s, H) {
    Hcur = H;
    if (s.phase === "done") return studentDone(s, H);
    if (busy) return;
    var me = s.me || {}, L = lookOf(s);
    if (me.n !== shownN) {   // a new question (buying and throwing don't redraw it)
      shownN = me.n; parts = {};
      H.draw('<div class="spread"><span class="g-row"><span class="f-title">' + H.face(me) + "Fort Fight</span>" + (me.team != null ? '<span class="pill f-team f-t' + me.team + '">' + teamName(s, me.team) + "</span>" : "") + "</span>" +
        '<span class="g-row"><span class="pill tabnum f-pts" id="fpts"></span><span id="fen"></span><span class="pill tabnum" id="fleft"></span></span></div>' +
        '<div id="fwx"></div>' +
        '<div class="f-grid"><div class="f-left"><div class="gcard"><p class="g-big">' + H.esc(s.q.q) + "</p>" +
        '<div style="margin-top:8px"><button type="button" class="gbtn g-ghost g-small" id="say">' + H.ICO.speaker + "Read aloud</button></div></div>" +
        H.answersHTML(s.q, { buttons: true }) + '<div id="ffb"></div>' +
        '<div id="fshop"></div><p class="gm g-small">Press 1 to 4 to answer. Wrong answers lose nothing. 3 right in a row makes a giant ' + L.ball + ".</p></div>" +
        '<div class="f-right"><div class="f-field" id="ffield"></div><div class="f-mine" id="fme"></div><div class="f-feed" id="ffeed" aria-live="polite"></div></div></div>');
      H.root.querySelector("#say").onclick = function () { H.speak(s.q); };
      H.root.querySelectorAll(".ans button").forEach(function (b) { b.onclick = function () { answer(s, H, +b.getAttribute("data-i")); }; });
      H.root.querySelector(".f-grid").addEventListener("click", function (ev) {
        var t = ev.target.closest("[data-buy],[data-to]");
        if (!t || t.disabled || busy) return;
        var last = H.poll.last || s;
        if (t.hasAttribute("data-to")) act(last, H, { item: "throw", to: t.getAttribute("data-to") }, t);
        else act(last, H, { item: t.getAttribute("data-buy") }, t);
      });
      tick(function () { var t = H.root.querySelector("#fleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)) + " left"; });
    }
    update(s, H);
  }
  function update(s, H) {
    var me = s.me || {}, L = lookOf(s), R = s.rules || {}, f = me.fort || {};
    put(H, "fpts", fmt(me.points) + " points");
    put(H, "fen", energyHTML(me.energy || 0));
    put(H, "fwx", s.stopped ? '<p class="f-wx f-stop" role="status">Your teacher has stopped throwing for now. Keep answering!</p>' :
      s.blizzard > 0 ? '<p class="f-wx" role="status">' + L.boost + "! Every " + L.ball + " you make counts double.</p>" : "");
    var ammo = me.balls + me.giant, nb = me.nextFort;
    put(H, "fshop", '<div class="f-shop">' +
      '<button type="button" class="f-it" data-buy="roll"' + (me.energy < R.roll || me.balls >= R.maxBalls ? " disabled" : "") + ">" + ballSVG(L) + "<b>" + L.roll + '</b><span class="f-cost">' + BOLT + R.roll + '</span><span class="g-key">R</span></button>' +
      '<button type="button" class="f-it" data-buy="fix"' + (me.energy < R.fix || f.bricks >= f.max ? " disabled" : "") + ">" + fortSVG(L, { lv: f.lv, bricks: 2, max: 2 }) + "<b>Fix your fort</b>" + '<span class="f-cost">' + BOLT + R.fix + '</span><span class="g-key">F</span></button>' +
      '<button type="button" class="f-it" data-buy="fort"' + (nb == null || me.energy < nb ? " disabled" : "") + ">" + fortSVG(L, { lv: Math.min(2, (f.lv || 0) + 1), bricks: 3, max: 3 }) +
        "<b>" + (nb == null ? "Biggest fort" : L.forts[f.lv + 1]) + '</b><span class="f-cost">' + (nb == null ? "Done" : BOLT + nb) + '</span><span class="g-key">B</span></button></div>');
    var others = (s.top || []).filter(function (t) { return t.pid !== me.pid && (me.team == null || t.team !== me.team); })
      .sort(function (a, b) { return a.nick < b.nick ? -1 : 1; });
    var canThrow = ammo > 0 && !s.stopped;
    put(H, "ffield", '<p class="f-aim">' + (s.stopped ? "No throwing right now." : !ammo ? "Answer questions for energy, then make a " + L.ball + " to throw." :
        "Click a classmate to throw a " + (me.giant ? "giant " : "") + L.ball + " at them.") + "</p>" +
      (others.length ? '<div class="f-tgts">' + others.map(function (t) {
        var safe = t.safe > 0;
        return '<button type="button" class="f-tgt' + (safe ? " f-safe" : "") + '" data-to="' + H.esc(t.pid) + '"' + (canThrow && !safe ? "" : " disabled") +
          ' aria-label="Throw at ' + H.esc(t.nick) + ", " + t.points + " points" + (safe ? ", safe for now" : "") + '">' + body(H, t) + fortSVG(L, me.team != null ? (s.teamForts || [])[t.team] : t.fort) +
          '<span class="f-nm">' + H.esc(t.nick) + '</span><span class="f-pt tabnum">' + fmt(t.points) + "</span>" + (safe ? '<span class="f-safetag">Safe</span>' : "") + "</button>";
      }).join("") + "</div>" : '<p class="gm">Nobody to throw at yet.</p>'));
    var myFort = me.team != null ? (s.teamForts || [])[me.team] : f;
    put(H, "fme", body(H, me) + '<div><b>' + (me.team != null ? "Your team's " : "Your ") + L.forts[(myFort || {}).lv || 0].toLowerCase() + "</b> " + fortSVG(L, myFort, true) +
      '<div class="g-row" style="margin-top:6px"><span class="pill tabnum">' + ballSVG(L) + me.balls + " " + (me.balls === 1 ? L.ball : L.balls) + "</span>" +
      (me.giant ? '<span class="pill">' + ballSVG(L, true) + me.giant + " giant</span>" : "") +
      (me.safe > 0 ? '<span class="pill f-safe-me">Safe for ' + Math.ceil(me.safe / 1000) + "s</span>" : "") +
      (s.teamPoints ? '<span class="pill tabnum">' + teamName(s, 0) + " " + fmt(s.teamPoints[0]) + " · " + teamName(s, 1) + " " + fmt(s.teamPoints[1]) + "</span>" : "") + "</div></div>");
    put(H, "ffeed", feedHTML(s, H, false));
    // Hit just now: a quick splash on the points
    var newest = (s.feed || [])[0];
    if (newest && newest.toMe && newest.k === "hit" && newest.ago < 3000 && seenFeed !== newest.ago + "|" + newest.from) {
      seenFeed = newest.ago + "|" + newest.from;
      var p = H.root.querySelector("#fpts"); if (p) { p.classList.remove("f-ouch"); void p.offsetWidth; p.classList.add("f-ouch"); }
    }
  }
  function act(s, H, body, btn) {
    busy = true; if (btn) btn.disabled = true;
    H.call("/game/buy", Object.assign({ code: H.poll.code, n: (H.poll.last || s).n }, body)).then(function (r) {
      busy = false;
      var fb = H.root.querySelector("#ffb"), L = lookOf(s);
      if (body.item === "throw" && fb) {
        if (r._status === 200) {
          if (btn) { btn.classList.add("f-splat"); }
          fb.innerHTML = '<div class="g-fb ' + (r.hit ? "g-ok" : "") + '" role="status"><b>' + (r.hit ? "Hit! " + H.esc(r.nick) + " lost " + r.lose + " points." : H.esc(r.nick) + "'s fort blocked it.") + "</b></div>";
        } else fb.innerHTML = '<div class="g-fb" role="status"><b>' + ({ safe: "They were just hit, so they're safe for a few seconds.", stopped: "Throwing is stopped for now.", no_balls: "Make a " + L.ball + " first.", same_team: "They're on your team!" }[r.error] || "That didn't work.") + "</b></div>";
      }
      H.refresh();
    }).catch(function () { busy = false; });
  }
  function answer(s, H, i) {
    if (busy) return; busy = true;
    H.call("/game/answer", { code: H.poll.code, n: (H.poll.last || s).n, choice: i }).then(function (r) {
      if (r._status !== 200) { busy = false; shownN = -1; H.refresh(); return; }
      var q = H.root.querySelector(".f-left .ans"), L = lookOf(s);
      q.outerHTML = H.answersHTML(s.q, { right: r.c, picked: i });
      H.root.querySelector("#ffb").innerHTML = '<div class="g-fb ' + (r.right ? "g-ok" : "g-no") + '" role="status"><b>' +
        (r.right ? "Right! +" + r.energy + " energy and +" + r.points + " points" + (r.giant ? ". Three in a row: a giant " + L.ball + "!" : "") : "Not this time. You lose nothing.") + "</b>" +
        (r.right ? "" : H.esc(r.why) + '<div style="margin-top:10px"><button class="gbtn" id="nx" type="button">Next question</button></div>') + "</div>";
      function next() { busy = false; shownN = -1; H.refresh(); }
      var nx = H.root.querySelector("#nx");
      if (nx) { nx.onclick = next; nx.focus(); } else setTimeout(next, 900);
    }).catch(function () { busy = false; });
  }
  // R, F and B for the shop, as well as 1 to 4 for answers (game.js)
  document.addEventListener("keydown", function (ev) {
    if (!Hcur || !Hcur.root.querySelector(".f-shop") || ev.target.closest("input,select,textarea") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var k = { r: "roll", f: "fix", b: "fort" }[String(ev.key).toLowerCase()];
    if (!k) return;
    var b = Hcur.root.querySelector('[data-buy="' + k + '"]');
    if (b && !b.disabled) b.click();
  });
  function awardsHTML(s, H) {
    var a = s.awards || {}, rows = [["aim", "Best aim", function (x) { return x.v ? Math.floor(x.v / 1000) + " hits" : ""; }],
      ["fort", "Strongest fort", function () { return ""; }], ["brain", "Most right answers", function (x) { return x.v + " right"; }]];
    var cards = rows.filter(function (r) { return a[r[0]]; }).map(function (r) {
      var x = a[r[0]]; return '<div class="gcard f-award"><p class="g-lbl">' + r[1] + "</p>" + H.nameHTML(x) + '<span class="gm g-small">' + r[2](x) + "</span></div>"; }).join("");
    return cards ? '<div class="f-awards">' + cards + "</div>" : "";
  }
  function teamResult(s) {
    if (!s.teamPoints) return "";
    var a = s.teamPoints[0], b = s.teamPoints[1];
    return '<p class="g-big">' + (a === b ? "It's a draw between the " + teamName(s, 0) + " and the " + teamName(s, 1) + "!" : "The " + teamName(s, a > b ? 0 : 1) + " win!") +
      ' <span class="gm tabnum">' + fmt(a) + " to " + fmt(b) + "</span></p>";
  }
  function studentDone(s, H) {
    clearInterval(clock); shownN = -1; parts = {};
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {};
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: me.right || 0, total: me.n || 0, win: s.rank === 1, practice: false } })); } catch (e) {}
    var top = (s.top || []).slice(0, 3).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + " points</span></li>"; }).join("");
    var review = (s.review || []).map(function (r) {
      return '<li class="gcard"><b>' + H.esc(r.q) + "</b><br>Answer: " + H.esc(r.a) + '<br><span class="gm">' + H.esc(r.why) + "</span><br>" + H.subLink(r.t) + "</li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() + '<h2 class="g-big">Time\'s up!</h2>' + teamResult(s) + "</div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + fmt(me.points) + '</div><div class="gm">points</div></div>' +
      '<div><div class="g-big tabnum">' + (me.right || 0) + " of " + (me.n || 0) + '</div><div class="gm">right</div></div>' +
      '<div><div class="g-big tabnum">' + (me.hits || 0) + '</div><div class="gm">hits</div></div>' +
      (s.rank ? '<div><div class="g-big tabnum">#' + s.rank + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      awardsHTML(s, H) +
      (top ? '<div class="gcard"><p class="g-lbl">Top 3</p><ol class="g-top">' + top + "</ol></div>" : "") +
      (review ? '<div><p class="g-lbl">Go over these</p><ul class="review">' + review + "</ul></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // ---- the teacher's board --------------------------------------------------------------
  var hostParts = {}, hostDrawn = false;
  function hput(H, id, html) { if (hostParts[id] === html) return; var el = H.root.querySelector("#" + id); if (el) { el.innerHTML = html; hostParts[id] = html; } }
  function host(s, H) {
    Hcur = H;
    if (s.phase === "done") return hostDone(s, H);
    var L = lookOf(s);
    if (!hostDrawn || !H.root.querySelector("#hfield")) {
      hostDrawn = true; hostParts = {};
      H.draw(H.hostTop(s) + '<div class="spread"><p class="g-big">Answer for energy. Make ' + L.balls + ", throw them, and protect your fort!</p>" +
        '<span class="joincode tabnum" id="fleft" aria-label="Time left"></span></div>' +
        '<div class="g-row f-wxbtns"><button type="button" class="gbtn g-small" id="wboost" title="' + L.boostTip + '">' + L.boost + '</button>' +
        '<button type="button" class="gbtn g-small" id="wshrink" title="' + L.shrinkTip + '">' + L.shrink + "</button>" +
        '<button type="button" class="gbtn g-ghost g-small" id="wstop"></button><span id="hwx"></span>' +
        '<button type="button" class="gbtn g-ghost g-small" id="end" style="margin-left:auto">End game</button></div>' +
        '<div class="f-board"><div class="f-field f-hfield" id="hfield"></div><div><div id="hteams"></div><p class="g-lbl">Points</p><ol class="g-top" id="htop"></ol>' +
        '<p class="g-lbl" style="margin-top:12px">Latest</p><div class="f-feed" id="hfeed"></div></div></div>');
      H.root.querySelector("#wboost").onclick = function () { H.act("/game/weather", { kind: "blizzard" }); };
      H.root.querySelector("#wshrink").onclick = function () { H.act("/game/weather", { kind: "thaw" }); };
      H.root.querySelector("#wstop").onclick = function () { var st = H.poll.last || s; H.act("/game/weather", { kind: st.stopped ? "go" : "stop" }); };
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure(end); } };
      tick(function () { var t = H.root.querySelector("#fleft"); if (t && H.poll.last) t.textContent = H.mmss(left(H.poll.last)); });
    }
    var stop = H.root.querySelector("#wstop"); if (stop) stop.textContent = s.stopped ? "Let them throw again" : "Stop throwing";
    var boost = H.root.querySelector("#wboost"); if (boost) boost.disabled = s.blizzard > 0;
    hput(H, "hwx", s.stopped ? '<span class="pill">Throwing stopped</span>' : s.blizzard > 0 ? '<span class="pill">' + L.boost + " on</span>" : "");
    var all = (s.top || []).slice().sort(function (a, b) { return (a.team || 0) - (b.team || 0) || (a.nick < b.nick ? -1 : 1); });
    var card = function (t) {
      return '<div class="f-tgt f-static' + (t.safe > 0 ? " f-safe" : "") + (t.team != null ? " f-t" + t.team : "") + '">' + body(H, t) + fortSVG(L, t.team != null ? (s.teamForts || [])[t.team] : t.fort) +
        '<span class="f-nm">' + H.esc(t.nick) + '</span><span class="f-pt tabnum">' + fmt(t.points) + "</span></div>"; };
    hput(H, "hfield", s.teamPoints ? [0, 1].map(function (tm) {
      return '<div class="f-side"><p class="g-lbl">' + teamName(s, tm) + " · " + fmt(s.teamPoints[tm]) + ' points</p><div class="f-tgts">' + all.filter(function (t) { return t.team === tm; }).map(card).join("") + "</div></div>"; }).join("")
      : '<div class="f-tgts">' + all.map(card).join("") + "</div>");
    hput(H, "hteams", s.teamPoints ? '<div class="gcard" style="margin-bottom:12px">' + [0, 1].map(function (tm) { return '<div class="spread"><b>' + teamName(s, tm) + '</b><span class="tabnum">' + fmt(s.teamPoints[tm]) + "</span></div>"; }).join("") + "</div>" : "");
    hput(H, "htop", (s.top || []).slice(0, 8).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + "</span></li>"; }).join(""));
    hput(H, "hfeed", feedHTML(s, H, true) || '<p class="gm g-small">Nothing yet.</p>');
  }
  function hostDone(s, H) {
    clearInterval(clock); hostDrawn = false; hostParts = {};
    H.put("mbz-hosting", null); H.stopPolling();
    var row = function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + fmt(t.points) + " points · " + t.right + " of " + t.n + " right · " + t.hits + " hits</span></li>"; };
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Time\'s up!</h2>' + teamResult(s) + awardsHTML(s, H) +
      '<div class="gcard"><p class="g-lbl">Top 3</p><ol class="g-top">' + (s.top || []).slice(0, 3).map(row).join("") + "</ol></div>" +
      H.resultsCard(s.perQ) +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + (s.top || []).map(row).join("") + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change topics</button></div></div>' +
      '<div style="display:grid;place-items:center">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_FORT = { student: student, host: host, art: art, LOOKS: LOOKS,
    reset: function () { clearInterval(clock); shownN = -1; busy = false; parts = {}; hostParts = {}; hostDrawn = false; } };
})();
