/* Rapid Recall (2026-12-09): /teach/rapid-recall/. Pick last lesson's topic, get 4 multiple choice questions from the
   game banks (/assets/games/bank.json: [question, right, wrong, wrong, wrong, why]), copy them, paste into the
   teacher's own Google Sheet, whose Apps Script (content/rapid-recall.gs, shown on the page) makes a Google Forms quiz
   with the answers and marks set. Remembers the last pick (mbz-ff-pick) and avoids questions already copied (mbz-ff-used). */
(function () {
  var C = window.MBZ_FF, box = document.getElementById("ff");
  if (!C || !box) return;
  var I = C.ico, bank = null, N = 4;
  var S = { k: "gcse", top: "", subs: [], qs: [], way: "" };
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

  function title() { return "Rapid Recall: " + S.subs.map(subName).join(" and "); }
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

  // the same option order everywhere (page, link, Forms, slides): sorted by a hash of the text, so it is stable
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; }
  function ordered(q) {
    var o = q.slice(1, 5).map(function (x, i) { return { t: x, ok: i === 0, h: hash(q[0] + "|" + x) }; });
    o.sort(function (a, b) { return a.h - b.h; });
    return o;
  }
  function packed() {
    return { t: title(), q: S.qs.map(function (q) { var o = ordered(q); return [q[0], o.map(function (x) { return x.t; }), o.map(function (x) { return x.ok; }).indexOf(true), q[5] || ""]; }) };
  }
  function b64(str) { var b = btoa(unescape(encodeURIComponent(str))); return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function link(board) { return location.origin + "/rapid-recall/" + (board ? "?board" : "") + "#" + b64(JSON.stringify(packed())); }
  function markUsed() { save(USED, load(USED, []).concat(S.qs.map(function (q) { return q[0]; })).slice(-400)); }
  function fileName(ext) { return title().replace(/[^\w .-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) + "." + ext; }
  function loadLib(cb) {
    if (window.PptxGenJS && window.JSZip) return cb();
    var sc = document.createElement("script"); sc.src = "/assets/vendor/pptxgen.bundle.js"; sc.onload = cb;
    sc.onerror = function () { var m = document.getElementById("ff-msg"); if (m) m.textContent = "The file maker didn't load. Check your internet and try again."; };
    document.head.appendChild(sc);
  }
  function saveBlob(blob, name) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  // Microsoft Forms "Quick import" reads a Word file: numbered questions, lettered options, then "Answer: B"
  function docx() {
    var P = packed(), L = "ABCD";
    function xe(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    function para(t, b) { return '<w:p><w:r>' + (b ? "<w:rPr><w:b/></w:rPr>" : "") + '<w:t xml:space="preserve">' + xe(t) + "</w:t></w:r></w:p>"; }
    var body = para(P.t, true) + para("");
    P.q.forEach(function (q, i) {
      body += para((i + 1) + ". " + q[0], true);
      q[1].forEach(function (o, k) { body += para(L[k] + ". " + o); });
      body += para("Answer: " + L[q[2]]) + para("");
    });
    var z = new window.JSZip();
    z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file("word/document.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + "</w:body></w:document>");
    return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  // Slides for pupils: a title, the 4 questions (options in a 2 by 2 grid), then each answer with the reason
  function pptx() {
    var P = packed(), L = "ABCD", F = "Lexend", pr = new window.PptxGenJS();
    pr.layout = "LAYOUT_WIDE"; pr.title = P.t;
    var bg = { color: "F5F2F9" };
    var s = pr.addSlide(); s.background = bg;
    s.addText("Rapid Recall", { x: 0.6, y: 2.2, w: 12.1, h: 1, fontFace: F, fontSize: 48, bold: true, color: "6A3FB0", align: "center" });
    s.addText(P.t.replace(/^Rapid Recall: /, ""), { x: 0.6, y: 3.3, w: 12.1, h: 1, fontFace: F, fontSize: 28, color: "211A2E", align: "center" });
    s.addText("4 quick questions on last lesson", { x: 0.6, y: 4.3, w: 12.1, h: 0.7, fontFace: F, fontSize: 20, color: "5D5470", align: "center" });
    function qSlide(q, i, show) {
      var sl = pr.addSlide(); sl.background = bg;
      sl.addText((show ? "Answer " : "Question ") + (i + 1) + " of 4", { x: 0.6, y: 0.3, w: 12.1, h: 0.5, fontFace: F, fontSize: 16, bold: true, color: "6A3FB0" });
      sl.addText(q[0], { x: 0.6, y: 0.85, w: 12.1, h: 1.6, fontFace: F, fontSize: 30, bold: true, color: "211A2E", valign: "top", fit: "shrink" });
      q[1].forEach(function (o, k) {
        var ok = show && k === q[2], dim = show && !ok;
        sl.addText([{ text: L[k] + "   ", options: { bold: true, color: ok ? "FFFFFF" : "6A3FB0" } }, { text: o, options: { color: ok ? "FFFFFF" : dim ? "8A8299" : "211A2E" } }],
          { x: 0.6 + (k % 2) * 6.15, y: 2.7 + Math.floor(k / 2) * 1.75, w: 5.95, h: 1.55, fontFace: F, fontSize: 24, valign: "middle", margin: 14,
            fill: { color: ok ? "2E8B57" : "FFFFFF" }, line: { color: ok ? "2E8B57" : "D9D0E8", width: 2 }, rectRadius: 0.15, shape: pr.ShapeType.roundRect, fit: "shrink" });
      });
      if (show && q[3]) sl.addText(q[3], { x: 0.6, y: 6.3, w: 12.1, h: 0.9, fontFace: F, fontSize: 20, color: "211A2E", fill: { color: "E3F4EA" }, margin: 12, fit: "shrink" });
    }
    P.q.forEach(function (q, i) { qSlide(q, i, false); });
    P.q.forEach(function (q, i) { qSlide(q, i, true); });
    return pr.write({ outputType: "blob" });
  }
  function wayBody() {
    if (S.way === "board") return '<p class="ff-tip">Opens in a new tab. Press <b>Full screen</b> there, then <b>Next answer</b> to go over them one at a time.</p><a class="ff-btn big" target="_blank" rel="noopener" href="' + esc(link(true)) + '" data-used>' + I.monitor + "Open on the board</a>";
    if (S.way === "link") {
      var u = link(false);
      return '<p class="ff-tip">Pupils open the link, tap their answers and press <b>Check my answers</b>. Nothing is saved and no sign in is needed.</p>' +
        '<div class="ff-row"><button type="button" class="ff-btn big" data-act="copylink">' + I.link + 'Copy the pupil link</button>' +
        '<a class="ff-btn" target="_blank" rel="noopener" data-used href="https://classroom.google.com/share?url=' + encodeURIComponent(u) + "&title=" + encodeURIComponent(title()) + '">' + I.users + "Share to Google Classroom</a>" +
        '<a class="ff-btn ghost" target="_blank" rel="noopener" href="' + esc(u) + '">' + I.eye + 'See it as a pupil</a></div><p class="ff-msg" id="ff-msg" role="status"></p>' +
        '<p class="ff-tip">In Teams: paste the link into a class post or an assignment.</p>';
    }
    if (S.way === "msforms") return '<button type="button" class="ff-btn big" data-act="docx">' + I.file + 'Download the Word file</button><p class="ff-msg" id="ff-msg" role="status"></p>' +
      '<ol class="ff-how"><li>Go to <b>forms.office.com</b> with your school Microsoft account.</li><li>Press <b>Quick import</b>, then <b>Upload from this device</b>, and pick the file you just downloaded.</li><li>Choose <b>Quiz</b>. Forms reads the questions and the right answers.</li><li>Check each question has its right answer ticked, then press <b>Collect responses</b> and share the link in Teams.</li></ol>' +
      '<p class="ff-tip">Quick import needs a school or work Microsoft account. If an answer is not ticked, tick it yourself before you share.</p>';
    if (S.way === "pptx") return '<button type="button" class="ff-btn big" data-act="pptx">' + I.zap + 'Download the slides</button><p class="ff-msg" id="ff-msg" role="status"></p>' +
      '<p class="ff-tip">9 slides: a title, the 4 questions, then the 4 answers with the reason. Opens in PowerPoint and Google Slides, so you can share it with pupils.</p>';
    if (S.way === "gforms") return '<button type="button" class="ff-btn big" data-act="copy">' + I.file + 'Copy for Google Sheets</button><p class="ff-msg" id="ff-msg" role="status"></p>' +
      '<p class="ff-tip">Easiest: your Rapid Recall sheet has its own <b>Get 4 questions</b> button, so you do not need this page. To use these 4 instead:</p>' +
      '<ol class="ff-how"><li>Open your <b>Rapid Recall</b> sheet (school account). First time? Set it up below.</li><li>Click the purple title cell (<b>A7</b>) and paste (<kbd>Ctrl</kbd> + <kbd>V</kbd>).</li><li>Press <b>Make quiz</b>.</li><li>Share the pupil link it gives you.</li></ol>';
    return '<p class="ff-tip">Pick how you want to use your four questions.</p>';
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
      // 3: use it (Zack 2026-12-12): on the board, pupil link, Google Forms, Microsoft Forms (Teams), slides
      var ways = [["board", I.monitor, "On the board", "Show it full screen. Reveal answers one at a time."],
        ["link", I.link, "Pupil link", "Pupils answer on MadeByZack and it marks itself. Paste in Classroom or Teams."],
        ["gforms", I.file, "Google Forms", "A self-marking quiz, made by your Google Sheet."],
        ["msforms", I.users, "Microsoft Forms", "A Word file that Forms turns into a quiz (Teams)."],
        ["pptx", I.zap, "Slides", "A PowerPoint: the 4 questions, then the answers."]];
      h += '<div class="ff-step"><h2><span class="ff-n">3</span>Use it</h2><div class="ff-ways">' + ways.map(function (w) {
        return '<button type="button" class="ff-way' + (S.way === w[0] ? " on" : "") + '" data-way="' + w[0] + '" aria-pressed="' + (S.way === w[0]) + '"><span class="ff-wi">' + w[1] + "</span><b>" + w[2] + "</b><span>" + w[3] + "</span></button>";
      }).join("") + '</div><div class="ff-wayd">' + wayBody() + "</div></div>";
    } else if (S.subs.length) {
      h += '<div class="ff-step"><p>No questions for that yet. Try another part.</p></div>';
    }
    var setOpen = !load("mbz-ff-setup", false);
    if (S.way === "gforms" || !S.qs.length) h += '<details class="ff-setup"' + (setOpen ? " open" : "") + "><summary>" + I.cog + "<b>Set up your Google Sheet (once)</b><span>About 10 minutes, then you never do it again.</span></summary>" +
      '<ol class="ff-how"><li>In your <b>school</b> Google account, make a new blank Google Sheet. Call it <b>Rapid Recall</b>.</li>' +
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
    var a0 = ev.target.closest("a[data-used]"); if (a0) markUsed();
    var b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.way) { S.way = S.way === b.dataset.way ? "" : b.dataset.way; draw(); return; }
    if (b.dataset.act === "copylink") {
      copy(link(false), function (ok) { if (ok) markUsed(); document.getElementById("ff-msg").textContent = ok ? "Copied. Paste it in Google Classroom, Teams or an email." : "Copying didn't work in this browser. Try Chrome or Edge."; });
      return;
    }
    if (b.dataset.act === "docx" || b.dataset.act === "pptx") {
      var kind = b.dataset.act, m = document.getElementById("ff-msg"); m.textContent = "Making your file...";
      loadLib(function () {
        (kind === "docx" ? docx() : pptx()).then(function (blob) { saveBlob(blob, fileName(kind)); markUsed(); m.textContent = "Downloaded: " + fileName(kind); },
          function () { m.textContent = "Sorry, the file didn't make. Try again."; });
      });
      return;
    }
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
          markUsed();
          m.textContent = "Copied. Now click the purple title cell (A7) in your Rapid Recall sheet and paste.";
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
