/* Teach lesson player (/teach/lesson/#d=...): the lesson lives in the link, {t: title, s: [slides]}.
   Slides: "a:<lesson>:<n>" = an animated question from a ready-made lesson (all of them sit in #tv-pool, so the
   site's animations are set up as normal); "q:<sub topic>:<n>" = an exam bank question (/assets/revise-bank.json);
   {h, p} = the teacher's own slide. Once the slides are in #ls, lesson.js runs it like any ready-made lesson.
   ?p=1 opens Present straight away, ?dl=1 opens the PowerPoint menu (the builder's buttons use these). */
(function () {
  var CFG = window.MBZ_TV || {}, root = document.getElementById("ls"), pool = document.getElementById("tv-pool");
  if (!root) return;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function decode(h) {
    try { var b = h.replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(decodeURIComponent(escape(atob(b)))); } catch (e) { return null; }
  }
  var m = /[#&]d=([^&]+)/.exec(location.hash), L = m && decode(m[1]);
  var ready = new Promise(function (done) {
    if (!L || !Array.isArray(L.s) || !L.s.length) {
      root.innerHTML = '<section class="ls-s ls-title"><h2>This lesson link is not complete</h2><p>Ask for the link again, or build a lesson in Teach.</p></section>';
      if (pool) pool.remove();
      return done();
    }
    var need = function (k) { return L.s.some(function (x) { return typeof x === "string" && x.indexOf(k) === 0; }); };
    var get = function (u) { return fetch(u).then(function (r) { return r.json(); }).catch(function () { return {}; }); };
    Promise.all([need("q:") || need("w:") ? get(CFG.bank) : {}, need("e:") ? get(CFG.tb) : {}]).then(function (got) {
      var bank = got[0], ET = {};
      (got[1].expl || []).forEach(function (x) { ET[x.id] = x.t; });
      var title = L.t || "My lesson", nq = 0, marks = 0;
      document.title = title + " · MadeByZack";
      document.getElementById("tv-title").textContent = title;
      root.setAttribute("data-title", title);
      var ed = document.querySelector(".tv-edit"); if (ed) ed.href = "/teach/build/#d=" + m[1];
      var crumb = document.querySelector(".trail [aria-current]") || document.querySelector(".trail li:last-child");
      if (crumb) crumb.textContent = title;
      var frag = document.createDocumentFragment();
      L.s.forEach(function (x) {
        var el = null;
        if (typeof x === "string" && x.indexOf("a:") === 0) {
          el = pool && pool.querySelector('[data-id="' + x.replace(/"/g, "") + '"]');
        } else if (typeof x === "string" && (x.indexOf("q:") === 0 || x.indexOf("w:") === 0)) {
          var bits = x.split(":"), q = (bank[bits[1]] || [])[+bits[2]];
          if (q) el = bankSlide(q, bits[1], bits[0] === "w" && q.bd);
        } else if (typeof x === "string" && x.indexOf("e:") === 0) {
          var eb = x.split(":"), url = (CFG.urls || {})[eb[1]];
          if (url) {
            el = document.createElement("section");
            el.className = "ls-s ls-ex";
            el.setAttribute("data-part", (eb[3] && eb[3][0] === "t" ? "Try it: " : eb[3] === "k" ? "Key points: " : "Explanation: ") + ((CFG.subs || {})[eb[1]] || eb[1]));
            el.innerHTML = '<iframe class="ls-frame" data-e="' + esc(eb[2]) + '" src="' + url + "?embed=" + encodeURIComponent(eb[2]) + (eb[3] && eb[3] !== "k" ? "&part=" + eb[3] : "") + '" title="' + esc(ET[x] || "Explanation") + '"></iframe>';
          }
        } else if (x && typeof x === "object") {
          el = document.createElement("section");
          el.className = "ls-s ls-title ls-own";
          el.setAttribute("data-part", x.h || "");
          el.innerHTML = "<h2>" + esc(x.h || "") + "</h2>" + (x.p ? "<p>" + esc(x.p).replace(/\n/g, "<br>") + "</p>" : "");
        }
        if (!el) return;
        if (el.classList.contains("ls-q")) {
          nq++;
          el.querySelectorAll(".ls-qq .ls-mk").forEach(function (k) { marks += +(k.textContent.replace(/\D/g, "") || 0); });
        }
        frag.appendChild(el);
      });
      var t = document.createElement("section");
      t.className = "ls-s ls-title";
      t.setAttribute("data-part", "Start");
      t.innerHTML = "<h2>" + esc(title) + "</h2><p>" + nq + (nq === 1 ? " question, " : " questions, ") + marks + " marks. Try each one, then mark it.</p>";
      root.innerHTML = "";
      root.appendChild(t);
      root.appendChild(frag);
      document.getElementById("tv-lede").textContent = nq + " exam-style questions, " + marks + " marks.";
      if (pool) pool.remove();
      done();
      // the builder's Present and PowerPoint buttons
      setTimeout(function () {
        if (/[?&]p=1/.test(location.search)) { var go = document.querySelector(".ls-bar .stepbtn.main"); if (go) go.click(); }
        if (/[?&]dl=1/.test(location.search)) { var dl = document.querySelector(".ls-bar details"); if (dl) { dl.open = true; dl.scrollIntoView({ block: "center" }); } }
      }, 50);
    });
  });
  window.mbzLessonReady = ready;

  // Worked examples: one step at a time
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest(".ls-we-next");
    if (!b) return;
    var next = b.parentNode.querySelector(".bd-step[hidden]");
    if (next) next.hidden = false;
    if (!b.parentNode.querySelector(".bd-step[hidden]")) { b.textContent = "Start again"; b.classList.add("again"); }
    if (b.classList.contains("again") && !next) {
      b.parentNode.querySelectorAll(".bd-step").forEach(function (li) { li.hidden = true; });
      b.textContent = "Next step"; b.classList.remove("again");
    }
    window.dispatchEvent(new Event("mbz-fit"));
  });
  // Explanation frames say how tall they are, so they never scroll
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || !ev.data || !ev.data.mbzEmbed) return;
    document.querySelectorAll('.ls-frame[data-e="' + String(ev.data.mbzEmbed).replace(/"/g, "") + '"]').forEach(function (f) {
      if (f.contentWindow === ev.source) f.style.height = ev.data.h + "px";
    });
    window.dispatchEvent(new Event("mbz-fit"));
  });

  // An exam bank question as a lesson slide, in the same shape as the ready-made ones
  function bankSlide(q, sub, worked) {
    var s = document.createElement("section");
    s.className = "ls-s ls-q" + (worked ? " ls-we" : "");
    if (worked) s.setAttribute("data-show", "Worked example");
    s.setAttribute("data-part", (CFG.subs || {})[sub] || sub);
    var lines = Math.min(14, Math.max(2, q.m * 2));
    var ms = (q.b || "") + (q.ms || []).join("<br>"), guide = [];
    (q.a || []).forEach(function (a) { guide.push("<b>Also accept:</b> " + a); });
    (q.r || []).forEach(function (r) { guide.push("<b>Don't accept:</b> " + r); });
    if (q.g) guide.push(esc(q.g));
    (q.ex || []).forEach(function (x) { guide.push("<b>Example answer</b> " + x); });
    s.innerHTML = '<div class="ls-qq"><div class="ls-part-q"><span class="ls-l"></span><div class="ls-qt">' + q.q + '</div><span class="ls-mk">[' + q.m + "]</span></div>" +
      '<div class="ls-lines" data-n="' + lines + '"></div></div>' +
      (worked ? '<div class="ls-show" hidden><div class="ls-we-steps">' + q.bd.replace(/<li class="bd-step"/g, '<li class="bd-step" hidden') + '</div><button type="button" class="stepbtn main ls-we-next">Next step</button></div>' : "") +
      (q.bd ? '<div class="ls-bd" hidden>' + q.bd + "</div>" : "") +
      '<div class="ls-ms" hidden><table class="tbl ls-mst"><tr><th>Q</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>' +
      "<tr><td></td><td>" + ms + "</td><td>" + q.m + "</td><td>" + guide.join("<br>") + "</td></tr></table></div>";
    return s;
  }
})();
