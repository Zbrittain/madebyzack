/* Fast Four (2026-12-09): /teach/fast-four/. Pick last lesson's topic, get 4 multiple choice questions from the
   game banks (/assets/games/bank.json: [question, right, wrong, wrong, wrong, why]), copy them, paste into the
   teacher's own Google Sheet, whose Apps Script (content/fast-four.gs, shown on the page) makes a Google Forms quiz
   with the answers and marks set. Remembers the last pick (mbz-ff-pick) and avoids questions already copied (mbz-ff-used). */
(function () {
  var C = window.MBZ_FF, box = document.getElementById("ff");
  if (!C || !box) return;
  var I = C.ico, bank = null, N = 4;
  var S = { k: "gcse", top: "", subs: [], qs: [] };
  var USED = "mbz-ff-used", PICK = "mbz-ff-pick";
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var p = load(PICK, null);
  if (p && p.k) { S.k = p.k; S.top = p.top || ""; S.subs = p.subs || []; }

  function group() { return C.groups.filter(function (g) { return g.k === S.k; })[0]; }
  function subName(c) {
    for (var i = 0; i < C.groups.length; i++) for (var j = 0; j < C.groups[i].topics.length; j++) {
      var t = C.groups[i].topics[j];
      for (var k = 0; k < t.subs.length; k++) if (t.subs[k][0] === c) return (C.groups[i].k === "ks3" ? t.name + " " : c + " ") + t.subs[k][1];
    }
    return c;
  }

  // 4 questions spread across the chosen sub topics, new ones first
  function pickAll() {
    var used = load(USED, []), pools = S.subs.map(function (c) {
      var all = (bank[c] || []).slice().sort(function () { return Math.random() - 0.5; });
      var fresh = all.filter(function (q) { return used.indexOf(q[0]) < 0; });
      return fresh.concat(all.filter(function (q) { return used.indexOf(q[0]) >= 0; }));
    });
    var out = [], i = 0, guard = 0;
    while (out.length < N && guard++ < 200) {
      var pool = pools[i % pools.length]; i++;
      while (pool.length && out.indexOf(pool[0]) >= 0) pool.shift();
      if (pool.length) out.push(pool.shift());
      if (!pools.some(function (x) { return x.length; })) break;
    }
    S.qs = out;
  }
  function swap(n) {
    var have = S.qs.map(function (q) { return q[0]; }), used = load(USED, []), all = [];
    S.subs.forEach(function (c) { all = all.concat(bank[c] || []); });
    var opts = all.filter(function (q) { return have.indexOf(q[0]) < 0; });
    var fresh = opts.filter(function (q) { return used.indexOf(q[0]) < 0; });
    var from = fresh.length ? fresh : opts;
    if (from.length) S.qs[n] = from[Math.floor(Math.random() * from.length)];
  }

  function title() { return "Fast Four: " + S.subs.map(subName).join(" and "); }
  // Sheets turns 00001101 into 1101, 1/2 into a date and =x into a formula. A ' in front keeps it as typed.
  function cell(v) {
    v = String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ").trim();
    return /^[=+\-@"']|^[\d\s.,:\/%()£$eE+\-]+$|^(true|false)$/i.test(v) ? "'" + v : v;
  }
  function tsv() {
    var heads = ["Question", "Right answer", "Wrong answer", "Wrong answer", "Wrong answer", "Why (pupils see this after)"];
    return [cell(title()), heads.join("\t")].concat(S.qs.map(function (q) { return q.slice(0, 6).map(cell).join("\t"); })).join("\n");
  }
  function copy(text, done) {
    function old() {
      var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", "");
      t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(t); done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, old);
    else old();
  }

  function draw() {
    var g = group(), h = "";
    h += '<div class="ff-step"><h2><span class="ff-n">1</span>What did you teach last lesson?</h2>';
    h += '<div class="ff-sw" role="group" aria-label="Course">' + C.groups.map(function (x) {
      return '<button type="button" data-k="' + x.k + '" aria-pressed="' + (x.k === S.k) + '"' + (x.k === S.k ? ' class="on"' : "") + ">" + esc(x.name) + "</button>";
    }).join("") + "</div>";
    h += '<div class="tc-topics" role="group" aria-label="Topic">' + g.topics.map(function (t) {
      return '<button type="button" class="tc-t' + (t.code === S.top ? " on" : "") + '" data-top="' + t.code + '" aria-pressed="' + (t.code === S.top) + '"><i class="' + t.col + '">' + t.ico + "</i>" + esc(t.name) + "</button>";
    }).join("") + "</div>";
    var t = g.topics.filter(function (x) { return x.code === S.top; })[0];
    if (t) {
      h += '<p class="ff-tip">Tap one or more. The questions are shared between them.</p><div class="ff-subs">' + t.subs.map(function (s) {
        var on = S.subs.indexOf(s[0]) >= 0;
        return '<button type="button" class="ff-sub' + (on ? " on" : "") + '" data-sub="' + s[0] + '" aria-pressed="' + on + '">' + (on ? I.checkcircle : "") + (S.k === "gcse" ? "<b>" + s[0] + "</b> " : "") + esc(s[1]) + "</button>";
      }).join("") + "</div>";
    }
    h += "</div>";
    if (S.subs.length && S.qs.length) {
      h += '<div class="ff-step"><div class="ff-head"><h2><span class="ff-n">2</span>Your four questions</h2><button type="button" class="ff-btn ghost" data-act="new">' + I.cycle + "New four</button></div>";
      h += '<p class="ff-title">' + esc(title()) + "</p><ol class=\"ff-qs\">" + S.qs.map(function (q, n) {
        return '<li class="ff-q"><div class="ff-qt"><b>' + esc(q[0]) + '</b><button type="button" class="ff-btn ghost sm" data-swap="' + n + '">' + I.cycle + 'Swap</button></div><ul>' +
          '<li class="ok">' + I.checkcircle + esc(q[1]) + "</li>" + q.slice(2, 5).map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></li>";
      }).join("") + "</ol></div>";
      h += '<div class="ff-step"><h2><span class="ff-n">3</span>Copy, paste, make</h2>' +
        '<button type="button" class="ff-btn big" data-act="copy">' + I.file + 'Copy for Google Sheets</button><p class="ff-msg" id="ff-msg" role="status"></p>' +
        '<p class="ff-tip">Easiest: your Fast Four sheet has its own <b>Get 4 questions</b> button, so you do not need this page. To use these 4 instead:</p>' +
        '<ol class="ff-how"><li>Open your <b>Fast Four</b> sheet (school account).</li><li>Click the purple title cell (<b>A7</b>) and paste (<kbd>Ctrl</kbd> + <kbd>V</kbd>).</li><li>Press <b>Make quiz</b>.</li><li>Share the pupil link it gives you.</li></ol></div>';
    } else if (S.subs.length) {
      h += '<div class="ff-step"><p>No questions for that yet. Try another part.</p></div>';
    }
    var setOpen = !load("mbz-ff-setup", false);
    h += '<details class="ff-setup"' + (setOpen ? " open" : "") + "><summary>" + I.cog + "<b>Set up your Google Sheet (once)</b><span>About 10 minutes, then you never do it again.</span></summary>" +
      '<ol class="ff-how"><li>In your <b>school</b> Google account, make a new blank Google Sheet. Call it <b>Fast Four</b>.</li>' +
      "<li>In the sheet, click <b>Extensions</b>, then <b>Apps Script</b>. A code page opens.</li>" +
      '<li>Delete the few lines already there. Press this button, then paste into the code page:<br><button type="button" class="ff-btn" data-act="code">' + I.code + 'Copy the code</button><span class="ff-msg" id="ff-cmsg" role="status"></span></li>' +
      "<li>Click the <b>Save</b> icon (the disk), then <b>Run</b> (it runs <b>setUp</b>).</li>" +
      "<li>Google asks for permission, once. Choose your school account. If it says <b>Google hasn't verified this app</b>, click <b>Advanced</b>, then <b>Go to</b> the project, then <b>Allow</b>. This is normal for your own script.</li>" +
      "<li>Go back to your sheet. It is now styled, with a topic box, <b>Get 4 questions</b>, <b>Make quiz</b> and <b>Make a set</b> buttons (up to 12 quizzes at once, all different, in their own folder), and a <b>How to use</b> tab. Close the code page.</li></ol>" +
      '<p class="ff-tip">Already set up the first version? Do steps 3 to 6 again (select all the old code and paste over it). Your sheet is restyled and your questions are kept.</p>' +
      '<p class="ff-tip">Other teachers: share your sheet with them. They open it and use <b>File, Make a copy</b>, which copies the buttons too.</p>' +
      '<p class="ff-tip">If Extensions has no Apps Script, your school has switched it off. Ask IT to allow Google Apps Script for staff.</p></details>';
    box.innerHTML = h;
  }

  box.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.k) { if (S.k !== b.dataset.k) { S.k = b.dataset.k; S.top = ""; S.subs = []; S.qs = []; } }
    else if (b.dataset.top) { S.top = S.top === b.dataset.top ? "" : b.dataset.top; }
    else if (b.dataset.sub) {
      var i = S.subs.indexOf(b.dataset.sub);
      if (i >= 0) S.subs.splice(i, 1); else S.subs.push(b.dataset.sub);
      if (S.subs.length) pickAll(); else S.qs = [];
    }
    else if (b.dataset.swap) swap(+b.dataset.swap);
    else if (b.dataset.act === "new") pickAll();
    else if (b.dataset.act === "copy") {
      copy(tsv(), function (ok) {
        var m = document.getElementById("ff-msg");
        if (ok) {
          var used = load(USED, []).concat(S.qs.map(function (q) { return q[0]; }));
          save(USED, used.slice(-400));
          m.textContent = "Copied. Now click the purple title cell (A7) in your Fast Four sheet and paste.";
        } else m.textContent = "Copying didn't work in this browser. Try Chrome or Edge.";
      });
      return;
    }
    else if (b.dataset.act === "code") {
      copy(C.code, function (ok) {
        if (ok) save("mbz-ff-setup", true);
        document.getElementById("ff-cmsg").textContent = ok ? " Copied. Now paste it into the code page." : " Copying didn't work. Try Chrome or Edge.";
      });
      return;
    }
    else return;
    save(PICK, { k: S.k, top: S.top, subs: S.subs });
    draw();
  });

  box.innerHTML = "<p>Loading questions...</p>";
  fetch(C.bank).then(function (r) { return r.json(); }).then(function (b) {
    bank = b;
    S.subs = S.subs.filter(function (c) { return bank[c]; });
    if (S.subs.length) pickAll();
    draw();
  }).catch(function () { box.innerHTML = "<p>The questions didn't load. Check your internet and reload the page.</p>"; });
})();
