/* Rapid Recall pupil and board page (Zack 2026-12-12): /rapid-recall/#<data>. The teacher's 4 questions travel in the
   link (made on /teach/rapid-recall/, assets/fastfour.js): {t: title, q: [[question, [A, B, C, D], right index, why]]}.
   Pupils tap an answer for each and press Check my answers. ?board = the teacher's view on the projector: the
   questions big, Next answer (one at a time) and Show all answers. Nothing is saved. */
(function () {
  var C = window.MBZ_RR || { ico: {} }, I = C.ico, box = document.getElementById("rr");
  if (!box) return;
  var L = "ABCD", board = /[?&]board/.test(location.search), P = null, pick = [], shown = 0, checked = false;
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  try {
    var h = location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/");
    P = JSON.parse(decodeURIComponent(escape(atob(h + "===".slice((h.length + 3) % 4)))));
    if (!P || !P.q || !P.q.length) P = null;
  } catch (e) { P = null; }
  if (!P) { box.innerHTML = '<div class="rr-bad">' + (I.zap || "") + "<h1>Rapid Recall</h1><p>This link doesn't work. Ask your teacher for the link again.</p></div>"; return; }
  document.title = P.t + " · MadeByZack";
  if (board) document.documentElement.classList.add("rr-board");

  function draw() {
    var right = 0;
    P.q.forEach(function (q, i) { if (pick[i] === q[2]) right++; });
    var h = '<div class="rr-head"><span class="rr-ic">' + (I.zap || "") + '</span><div><p class="rr-k">Rapid Recall</p><h1>' + esc(P.t.replace(/^Rapid Recall: /, "")) + "</h1></div>";
    if (board) h += '<button type="button" class="stepbtn" data-act="fs">' + (I.monitor || "") + "<span>Full screen</span></button>";
    h += '</div><ol class="rr-qs">' + P.q.map(function (q, i) {
      var reveal = board ? i < shown : checked;
      return '<li class="rr-q' + (board && i === shown - 1 ? " now" : "") + '"><p class="rr-qt"><b>' + (i + 1) + ".</b> " + esc(q[0]) + '</p><div class="rr-opts">' + q[1].map(function (o, k) {
        var cls = "rr-o";
        if (!board && pick[i] === k) cls += " sel";
        if (reveal && k === q[2]) cls += " ok";
        else if (reveal && !board && pick[i] === k) cls += " bad";
        else if (reveal) cls += " dim";
        return '<button type="button" class="' + cls + '" data-q="' + i + '" data-k="' + k + '"' + (board || checked ? " disabled" : "") + ' aria-pressed="' + (pick[i] === k) + '"><i>' + L[k] + "</i><span>" + esc(o) + "</span>" +
          (reveal && k === q[2] ? (I.checkcircle || "") : reveal && !board && pick[i] === k ? (I.xcircle || "") : "") + "</button>";
      }).join("") + "</div>" + (reveal && q[3] ? '<p class="rr-why">' + esc(q[3]) + "</p>" : "") + "</li>";
    }).join("") + "</ol>";
    h += '<div class="rr-bar">';
    if (board) {
      h += '<button type="button" class="stepbtn main" data-act="next"' + (shown >= P.q.length ? " disabled" : "") + ">" + (I.checkcircle || "") + "<span>Next answer</span></button>" +
        '<button type="button" class="stepbtn" data-act="all">' + (I.eye || "") + "<span>Show all answers</span></button>" +
        '<button type="button" class="stepbtn" data-act="hide"' + (shown ? "" : " disabled") + ">" + (I.cycle || "") + "<span>Hide answers</span></button>";
    } else if (!checked) {
      var n = pick.filter(function (x) { return x != null; }).length;
      h += '<button type="button" class="stepbtn main" data-act="check"' + (n < P.q.length ? " disabled" : "") + ">" + (I.checkcircle || "") + "<span>Check my answers</span></button>" +
        '<p class="rr-note">' + (n < P.q.length ? "Answer all " + P.q.length + " questions, then check." : "Ready to check.") + "</p>";
    } else {
      h += '<p class="rr-score"><b>' + right + " out of " + P.q.length + "</b> " + (right === P.q.length ? "Brilliant, all right!" : right >= P.q.length / 2 ? "Good. Read the reasons for the ones you missed." : "Read the reasons, then try again.") + "</p>" +
        '<button type="button" class="stepbtn" data-act="again">' + (I.cycle || "") + "<span>Try again</span></button>";
    }
    box.innerHTML = h + "</div>";
  }
  box.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b || b.disabled) return;
    var a = b.getAttribute("data-act");
    if (b.hasAttribute("data-q")) pick[+b.getAttribute("data-q")] = +b.getAttribute("data-k");
    else if (a === "check") checked = true;
    else if (a === "again") { checked = false; pick = []; }
    else if (a === "next") shown = Math.min(P.q.length, shown + 1);
    else if (a === "all") shown = P.q.length;
    else if (a === "hide") shown = 0;
    else if (a === "fs") { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen(); return; }
    else return;
    draw();
  });
  document.addEventListener("keydown", function (ev) {
    if (!board) return;
    if (ev.key === "ArrowRight" || ev.key === " ") { ev.preventDefault(); shown = Math.min(P.q.length, shown + 1); draw(); }
    if (ev.key === "ArrowLeft") { shown = Math.max(0, shown - 1); draw(); }
  });
  draw();
})();
