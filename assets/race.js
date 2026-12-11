/* Class race and Class test (mode "race", backend/api/race.mjs): Type Trek's typing, hosted by the teacher.
   game.js runs joining, the lobby (character, then a car or motorbike for the race) and polling, then hands each state
   to MBZ_RACE.student(s, H) or MBZ_RACE.host(s, H). Everyone types the same text (s.text) in the typing box from
   typekit.js; how far each pupil has got is sent about once a second (/game/type). Race: first to the end wins.
   Test: type for the set time, the fastest (with accuracy) wins. Screens are built once and then updated in place. */
(function () {
  var TK = window.MBZ_TK;
  var ORD = function (n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function left(s) { return Math.max(0, ((s.endsAt || 0) - (Date.now() + (s.offset || 0))) / 1000); }
  function art() {
    if (!TK) return "";
    var strip = function (i) { return TK.ride(i, 100).replace(/^<svg[^>]*>|<\/svg>$/g, ""); };
    return '<svg viewBox="0 0 200 120" width="200" aria-hidden="true"><rect width="200" height="120" rx="14" fill="#7ec27b"/><rect y="14" width="200" height="40" fill="#55525f"/><rect y="66" width="200" height="40" fill="#55525f"/>' +
      '<path d="M0 34h200M0 86h200" stroke="#fff" stroke-width="2" stroke-dasharray="12 10"/><rect x="178" y="14" width="8" height="92" fill="#fff"/><path d="M178 14h8v8h-8zM178 30h8v8h-8zM178 46h8v8h-8zM178 62h8v8h-8zM178 78h8v8h-8zM178 94h8v8h-8z" fill="#222"/>' +
      '<g transform="translate(70 10) scale(.5)">' + strip(0) + '</g><g transform="translate(30 62) scale(.5)">' + strip(32) + "</g></svg>";
  }

  // ---- the pupil's screen -------------------------------------------------------------------------------------
  var P = null;   // {key, typer, last sent, timers}
  function student(s, H) {
    if (s.phase === "done") return studentDone(s, H);
    if (!s.text || !TK) { H.draw('<p class="gm">Get ready...</p>'); return; }
    var race = s.settings.kind === "race", key = s.code + "|" + s.startAt;
    if (!P || P.key !== key || !H.root.querySelector("#rc-ty")) {
      stop();
      P = { key: key, sent: { c: -1, e: -1 }, st: null, done: false };
      H.draw('<div class="spread"><div class="g-row"><span class="pill tabnum" id="rc-place"></span><span class="pill tabnum" id="rc-speed">0 wpm · 100%</span></div>' +
        '<span class="pill tabnum" id="tleft"></span></div>' +
        (race ? '<div class="tt-race" id="rc-road"></div>' : '<div class="gcard"><p class="g-lbl">' + (s.settings.topic ? H.esc(s.settings.topic) + " · " : "") + "level " + s.settings.level + '</p><div class="timer" aria-hidden="true"><i id="rc-prog" style="width:0"></i></div></div>') +
        '<div id="rc-ty"></div><p class="gm" id="rc-msg" style="text-align:center">' + (race ? "Type the text to drive. A wrong key turns red: type the right one to keep going." : "Type as much as you can, as accurately as you can, before the time runs out.") + "</p>");
      P.typer = TK.typer(H.root.querySelector("#rc-ty"), s.text, {
        active: function () { return Date.now() + (s.offset || 0) >= (s.startAt || 0); },
        onKey: function (st) {
          P.st = st; mine(H);
          // A streak of right letters gives your car a boost flame (just for show: it doesn't change the result)
          P.run = st.wrong > (P.lastWrong || 0) ? 0 : (P.run || 0) + 1; P.lastWrong = st.wrong;
          var me = H.root.querySelector('.tt-car[data-me="1"]');
          if (me && P.run && P.run % 12 === 0) { me.classList.add("tt-boost"); clearTimeout(me._bo); me._bo = setTimeout(function () { me.classList.remove("tt-boost"); }, 1100); }
        },
        onDone: function (st) { P.st = st; P.done = true; send(H, true); mine(H); var m = H.root.querySelector("#rc-msg"); if (m) m.innerHTML = "<b>Finished!</b> " + (race ? "Watch the others cross the line." : "Well done. Wait for the time to run out."); }
      });
      P.tick = setInterval(function () {
        var t = H.root.querySelector("#tleft"), last = H.poll.last;
        if (t && last && last.phase === "live") t.textContent = H.mmss(left(last)) + " left";
        send(H, false);
      }, 700);
    }
    P.s = s;
    if (race) road(s, H);
    var pl = H.root.querySelector("#rc-place");
    if (pl && s.me) pl.textContent = race ? ORD(s.me.place) + " of " + s.players : (s.settings.board ? ORD(s.me.place) + " of " + s.players : s.me.c + " letters");
  }
  function mine(H) {
    var st = P.st; if (!st) return;
    var sp = H.root.querySelector("#rc-speed"); if (sp) sp.textContent = st.wpm + " wpm · " + st.acc + "%";
    var pr = H.root.querySelector("#rc-prog"); if (pr) pr.style.width = (100 * st.pos / Math.max(1, st.n)) + "%";
    var me = H.root.querySelector('.tt-car[data-me="1"]'); if (me) place(me, st.pos / Math.max(1, st.n));
  }
  function send(H, now) {
    if (!P || !P.st) return;
    var st = P.st;
    if (st.pos === P.sent.c && st.wrong === P.sent.e) return;
    if (P.busy && !now) return;
    P.busy = true; P.sent = { c: st.pos, e: st.wrong };
    H.call("/game/type", { code: H.poll.code, c: st.pos, e: st.wrong }).then(function () { P && (P.busy = false); }, function () { if (P) { P.busy = false; P.sent = { c: -1, e: -1 }; } });
  }
  // Move a car along the track. Moving cars spin their wheels and leave speed lines; a big jump forward is a boost
  // (a flame from the exhaust). Zack, 2026-12-11: the race looked still and boring.
  function place(car, f) {
    f = Math.max(0, Math.min(1, f || 0));
    var was = car._f == null ? f : car._f; car._f = f;
    car.style.left = "calc(" + (f * 100) + "% - " + (f * 120) + "px)";
    if (f > was) {
      car.classList.add("tt-go"); clearTimeout(car._go); car._go = setTimeout(function () { car.classList.remove("tt-go"); }, 1300);
      if (f - was > 0.035 && f < 1) { car.classList.add("tt-boost"); clearTimeout(car._bo); car._bo = setTimeout(function () { car.classList.remove("tt-boost"); }, 900); }
    }
    if (f >= 1 && !car.classList.contains("tt-fin")) { car.classList.add("tt-fin"); if (window.MBZFX && car.getAttribute("data-me") === "1") try { MBZFX.confetti(80); } catch (e) {} }
  }
  // The road: you and the racers nearest you (up to 6 lanes), each in their own car or bike
  function road(s, H) {
    var el = H.root.querySelector("#rc-road"); if (!el) return;
    var top = s.top || [], meI = top.findIndex(function (t) { return s.me && t.pid === s.me.pid; });
    var near = top.map(function (t, i) { return { t: t, d: Math.abs(i - meI) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 6).map(function (x) { return x.t; })
      .sort(function (a, b) { return top.indexOf(a) - top.indexOf(b); });
    var ids = near.map(function (t) { return t.pid; }).join(",");
    if (el.getAttribute("data-ids") !== ids) {
      el.setAttribute("data-ids", ids);
      el.innerHTML = near.map(function (t) {
        var me = s.me && t.pid === s.me.pid;
        return '<div class="tt-lane"><div class="tt-car" data-pid="' + H.esc(t.pid) + '"' + (me ? ' data-me="1"' : "") + ">" + TK.ride(t.ride || 0, 86) + "<span>" + (me ? "You" : H.esc(String(t.nick).split(" ")[0])) + "</span></div></div>";
      }).join("");
    }
    near.forEach(function (t) {
      var car = el.querySelector('.tt-car[data-pid="' + t.pid + '"]');
      if (!car) return;
      if (car.getAttribute("data-me") === "1" && P && P.st) place(car, P.st.pos / Math.max(1, P.st.n));
      else place(car, t.f);
      var lab = car.querySelector("span"), txt = (car.getAttribute("data-me") === "1" ? "You" : String(t.nick).split(" ")[0]) + (t.fin ? " · " + ORD(t.place) : "");
      if (lab.textContent !== txt) lab.textContent = txt;
    });
  }
  function studentDone(s, H) {
    stop();
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {}, race = s.settings.kind === "race";
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: 0, total: 0, win: me.place === 1, practice: false } })); } catch (e) {}
    var top = (s.top || []).slice(0, 5).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + (t.wpm != null ? t.wpm + " wpm" : "") + "</span></li>"; }).join("");
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + (race && TK ? TK.ride(me.ride || 0, 160) : "") +
      '<h2 class="g-big">' + (race ? (me.fin ? "You finished " + ORD(me.place) + "!" : "Time's up!") : "Time's up!") + "</h2></div>" +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + (me.wpm || 0) + '</div><div class="gm">words a minute</div></div>' +
      '<div><div class="g-big tabnum">' + (me.acc == null ? 100 : me.acc) + '%</div><div class="gm">right first time</div></div>' +
      (s.rank ? '<div><div class="g-big tabnum">' + ORD(s.rank) + '</div><div class="gm">in the class</div></div>' : "") + "</div>" +
      (top ? '<div class="gcard"><p class="g-lbl">' + (race ? "First past the line" : "Fastest typists") + '</p><ol class="g-top">' + top + "</ol></div>" : "") +
      '<p class="gm" style="text-align:center">Practise more in <a href="/type/">Type Trek</a>.</p>' +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }
  function stop() { if (P) { if (P.typer) P.typer.stop(); clearInterval(P.tick); } P = null; }

  // ---- the teacher's board -------------------------------------------------------------------------------------
  var hostKey = "", clock = null;
  function host(s, H) {
    if (s.phase === "done") return hostDone(s, H);
    var race = s.settings.kind === "race", key = s.code + "|" + s.players;
    if (key !== hostKey || !H.root.querySelector("#rc-board")) {
      hostKey = key;
      H.draw(H.hostTop(s) + '<div style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="spread"><p class="g-big">' + (race ? "Class race: first to the end of the text wins!" : "Class test: type as much as you can!") + '</p><p class="joincode tabnum" id="tleft" aria-label="Time left"></p></div>' +
        '<p class="gm">' + H.esc(s.settings.topic || "") + " · level " + s.settings.level + " · " + (s.len || 0) + " letters</p>" +
        (race ? '<div class="tt-race" id="rc-board"></div>' : '<div class="gcard" id="rc-board"></div>') +
        '<details class="gcard"><summary>The text everyone is typing</summary><p class="tt-sample" style="margin-top:8px;white-space:pre-wrap">' + H.esc(s.text || "") + "</p></details>" +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="end">End ' + (race ? "the race" : "the test") + "</button></div></div>");
      var end = H.root.querySelector("#end");
      end.onclick = function () { if (end.getAttribute("data-sure")) H.act("/game/end"); else { end.setAttribute("data-sure", "1"); window.mbzSure && window.mbzSure(end); } };
    }
    var b = H.root.querySelector("#rc-board"), top = s.top || [];
    if (race) {
      var ids = top.map(function (t) { return t.pid; }).sort().join(",");
      var small = top.length > 10;
      if (b.getAttribute("data-ids") !== ids) {
        b.setAttribute("data-ids", ids);
        b.innerHTML = top.slice().sort(function (x, y) { return x.pid < y.pid ? -1 : 1; }).map(function (t) {
          return '<div class="tt-lane"' + (small ? ' style="height:' + Math.max(30, Math.round(560 / top.length)) + 'px"' : "") + '><div class="tt-car" data-pid="' + H.esc(t.pid) + '">' + TK.ride(t.ride || 0, small ? 56 : 86) + "<span></span></div></div>";
        }).join("") || '<p class="gm" style="padding:10px">No one is racing yet.</p>';
      }
      top.forEach(function (t) {
        var car = b.querySelector('.tt-car[data-pid="' + t.pid + '"]'); if (!car) return;
        place(car, t.f);
        var txt = String(t.nick).split(" ")[0] + (t.fin ? " · " + ORD(t.place) : s.settings.board ? " · " + t.wpm + " wpm" : "");
        var lab = car.querySelector("span"); if (lab.textContent !== txt) lab.textContent = txt;
      });
    } else {
      var html = '<ol class="g-top">' + top.map(function (t) {
        return "<li>" + H.nameHTML(t) + '<span class="tabnum" style="display:flex;gap:10px;align-items:center"><span class="timer" style="width:120px" aria-hidden="true"><i style="width:' + Math.round(100 * (t.f || 0)) + '%"></i></span>' + t.wpm + " wpm · " + t.acc + "%</span></li>";
      }).join("") + "</ol>";
      if (b.getAttribute("data-h") !== html) { b.setAttribute("data-h", html); b.innerHTML = top.length ? html : '<p class="gm">No one is typing yet.</p>'; }
    }
    clearInterval(clock);
    var tick = function () { var t = H.root.querySelector("#tleft"); if (t && H.poll.last) { var v = H.mmss(left(H.poll.last)); if (t.textContent !== v) t.textContent = v; } };
    tick(); clock = setInterval(tick, 250);
  }
  function hostDone(s, H) {
    clearInterval(clock); hostKey = "";
    H.put("mbz-hosting", null); H.stopPolling();
    var race = s.settings.kind === "race";
    var rows = (s.top || []).map(function (t) {
      return "<tr><td>" + t.place + "</td><td>" + H.nameHTML(t) + '</td><td class="tabnum">' + t.wpm + '</td><td class="tabnum">' + t.acc + '%</td><td class="tabnum">' + (race ? (t.fin ? H.mmss(t.fin / 1000) : Math.round(100 * (t.f || 0)) + "%") : t.c + " letters") + "</td></tr>";
    }).join("");
    H.draw(H.hostTop(s) + '<div style="display:flex;flex-direction:column;gap:14px">' +
      '<h2 class="g-big">' + (race ? "The race is over!" : "Time's up!") + "</h2>" +
      '<div class="gcard" style="overflow-x:auto"><table class="g-table" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left">Place</th><th style="text-align:left">Name</th><th style="text-align:left">Words a minute</th><th style="text-align:left">Right first time</th><th style="text-align:left">' + (race ? "Time" : "Typed") + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again</button><button type="button" class="gbtn g-ghost" id="new">Change the settings</button></div></div>');
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  // The ride picker in the lobby (game.js pickScreen calls this after the character is picked)
  function ridesHTML(s, esc) {
    var R = s.rides || { taken: [], mine: null, n: TK ? TK.RIDES : 0 }, taken = {};
    (R.taken || []).forEach(function (i) { taken[i] = 1; });
    var out = "";
    for (var i = 0; i < (R.n || 0); i++) {
      var mine = R.mine === i, lock = taken[i] && !mine;
      out += '<button type="button" class="tt-ridebtn" data-ride="' + i + '" aria-pressed="' + mine + '"' + (lock ? " disabled" : "") + ' aria-label="' + esc(TK.RIDE_NAME(i)) + (mine ? ", yours" : lock ? ", taken" : "") + '">' + TK.ride(i, 96) + "<span>" + esc(TK.RIDE_NAME(i)) + "</span>" + (lock ? '<span class="gm g-small">Taken</span>' : "") + "</button>";
    }
    return '<div class="tt-rides" role="group" aria-label="Cars and motorbikes">' + out + "</div>";
  }
  window.MBZ_RACE = { student: student, host: host, art: art, ridesHTML: ridesHTML, reset: function () { stop(); clearInterval(clock); hostKey = ""; } };
})();
