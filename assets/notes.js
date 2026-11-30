/* Teacher change notes. Only loads on a device where teacher notes mode has been switched on
   with the link /?teachernotes=on (switch off with ?teachernotes=off). Highlight text, press
   "Add note", type the change, and it opens a pre-filled note in Zack's PRIVATE GitHub notes repo.
   Saving needs Zack's GitHub sign-in, so nobody else can add or read notes. */
(function () {
  var REPO = "Zbrittain/madebyzack-notes";
  var css = document.createElement("style");
  css.textContent =
    ".tn-btn{position:absolute;z-index:9999;font:inherit;font-size:.9rem;padding:6px 12px;border-radius:999px;border:0;background:#8a6200;color:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)}" +
    ".tn-tag{position:fixed;left:12px;bottom:12px;z-index:9998;font:inherit;font-size:.8rem;padding:4px 10px;border-radius:999px;background:#8a6200;color:#fff;opacity:.85}" +
    ".tn-wrap{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".tn-box{background:var(--surface,#fff);color:var(--fg,#17252a);border-radius:16px;padding:20px;width:min(520px,100%);box-shadow:0 8px 30px rgba(0,0,0,.3)}" +
    ".tn-box h2{margin:0 0 8px;font-size:1.15rem}.tn-q{margin:0 0 12px;padding:8px 12px;border-left:4px solid #8a6200;background:var(--bg,#f1f6f4);max-height:120px;overflow:auto;font-size:.9rem}" +
    ".tn-box textarea{width:100%;box-sizing:border-box;min-height:110px;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:inherit}" +
    ".tn-row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}.tn-row button{font:inherit;padding:8px 16px;border-radius:999px;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:inherit;cursor:pointer}" +
    ".tn-row .tn-save{background:#8a6200;border-color:#8a6200;color:#fff}";
  document.head.appendChild(css);

  var tag = document.createElement("div");
  tag.className = "tn-tag";
  tag.textContent = "Teacher notes on: highlight text to add a note";
  document.body.appendChild(tag);

  var btn = document.createElement("button");
  btn.className = "tn-btn";
  btn.type = "button";
  btn.textContent = "Add note";
  btn.hidden = true;
  document.body.appendChild(btn);
  var picked = "", where = "";

  function heading(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    while (el && el !== document.body) {
      var sec = el.closest("section,[id]");
      if (!sec) break;
      var h = sec.querySelector("h1,h2,h3");
      if (h) return h.textContent.trim();
      el = sec.parentElement;
    }
    var h1 = document.querySelector("h1");
    return h1 ? h1.textContent.trim() : "";
  }

  function check() {
    var s = window.getSelection();
    var t = s && !s.isCollapsed ? s.toString().trim() : "";
    if (!t || (s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest(".tn-box"))) { btn.hidden = true; return; }
    var r = s.getRangeAt(0).getBoundingClientRect();
    picked = t.slice(0, 1500);
    where = heading(s.anchorNode);
    btn.style.top = (window.scrollY + r.bottom + 8) + "px";
    btn.style.left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 110)) + "px";
    btn.hidden = false;
  }
  document.addEventListener("mouseup", function () { setTimeout(check, 10); });
  document.addEventListener("keyup", function () { setTimeout(check, 10); });
  document.addEventListener("selectionchange", function () { if (window.getSelection().isCollapsed) setTimeout(check, 200); });
  btn.addEventListener("mousedown", function (e) { e.preventDefault(); });

  btn.addEventListener("click", function () {
    btn.hidden = true;
    var wrap = document.createElement("div");
    wrap.className = "tn-wrap";
    wrap.innerHTML = '<div class="tn-box" role="dialog" aria-modal="true" aria-label="Add a change note">' +
      '<h2>Add a change note</h2><p class="tn-q"></p>' +
      '<label for="tn-text" style="display:block;margin-bottom:6px">What should change?</label><textarea id="tn-text"></textarea>' +
      '<div class="tn-row"><button type="button" class="tn-cancel">Cancel</button><button type="button" class="tn-save">Save note</button></div></div>';
    wrap.querySelector(".tn-q").textContent = picked;
    document.body.appendChild(wrap);
    var ta = wrap.querySelector("textarea");
    ta.focus();
    function close() { wrap.remove(); }
    wrap.querySelector(".tn-cancel").onclick = close;
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    wrap.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    wrap.querySelector(".tn-save").onclick = function () {
      var note = ta.value.trim();
      if (!note) { ta.focus(); return; }
      var page = location.origin + location.pathname;
      var title = (document.title.split(" · ")[0] + ": " + note.split("\n")[0]).slice(0, 120);
      var body = "**Page:** " + page + "\n" + (where ? "**Section:** " + where + "\n" : "") +
        "\n**Highlighted text:**\n> " + picked.replace(/\n+/g, "\n> ") + "\n\n**Change needed:**\n" + note + "\n";
      var url = "https://github.com/" + REPO + "/issues/new?title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
      window.open(url, "_blank", "noopener");
      close();
    };
  });
})();
