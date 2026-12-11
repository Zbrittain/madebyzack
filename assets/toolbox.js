// HTML and CSS toolbox (/code/toolbox/, Zack 2026-12-10): ready-made examples in levels and categories.
// Colours the code like the editor, filters by level (remembered), draws each live picture when it scrolls into view,
// and "Try it in the editor" hands the code to /code/editor/ (code.js picks it up from sessionStorage, with an Undo).
(function () {
  var D = window.MBZ_TOOLBOX || [];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function span(c, s) { return '<span class="' + c + '">' + esc(s) + "</span>"; }
  // the same colours as the editor (code.js colour())
  function colour(t, lang) {
    var out = "", i = 0, m, re;
    if (lang === "html") {
      re = /(<!--[\s\S]*?(?:-->|$))|(<\/?)([A-Za-z][\w-]*)|("[^"\n]*"?)|(\b[\w-]+)(?==)|(\/?>)/g;
      var inTag = false;
      while ((m = re.exec(t))) {
        out += esc(t.slice(i, m.index));
        if (m[1]) out += span("c-com", m[1]);
        else if (m[2]) { out += span("c-tag", m[2]) + span("c-tag", m[3]); inTag = true; }
        else if (m[4]) out += inTag ? span("c-str", m[4]) : esc(m[4]);
        else if (m[5]) out += inTag ? span("c-kw", m[5]) : esc(m[5]);
        else if (m[6]) { out += inTag ? span("c-tag", m[6]) : esc(m[6]); inTag = false; }
        i = re.lastIndex;
      }
    } else {
      re = /(\/\*[\s\S]*?(?:\*\/|$))|([\w-]+)(\s*:)(?=[^{}]*;|[^{}]*\})|("[^"\n]*"?|'[^'\n]*'?)|([^{}\n;:][^{};]*?)(?=\s*\{)/g;
      while ((m = re.exec(t))) {
        out += esc(t.slice(i, m.index));
        if (m[1]) out += span("c-com", m[1]);
        else if (m[2]) out += span("c-kw", m[2]) + esc(m[3]);
        else if (m[4]) out += span("c-str", m[4]);
        else if (m[5]) out += span("c-tag", m[5]);
        i = re.lastIndex;
      }
    }
    return out + esc(t.slice(i));
  }
  document.querySelectorAll("pre.tb-code").forEach(function (p) { p.innerHTML = colour(p.textContent, p.getAttribute("data-l")); });

  // live pictures, drawn only when they come into view (50 of them at once would be slow on school computers)
  function doc(x) {
    var h = x.h || "";
    var css = "body{font-family:Arial,sans-serif;margin:12px}\n" + (x.c || "");
    if (/<!doctype|<html[\s>]/i.test(h)) return h.replace(/<\/head>/i, "<style>" + css + "</style></head>");
    return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><base target=\"_blank\"><style>" + css + "</style></head><body>" + h + "</body></html>";
  }
  // each picture grows to fit what it shows, so there are never scroll bars (Zack, 2026-12-11)
  function fit(f) { try { var d = f.contentDocument; if (!d || !d.documentElement) return; d.documentElement.style.overflow = "hidden";
    f.style.height = "40px";
    f.style.height = Math.min(Math.max(d.documentElement.scrollHeight + 4, 60), 900) + "px"; } catch (e) {} }
  function draw(f) { if (!f.dataset.done) { f.dataset.done = "1"; f.addEventListener("load", function () { fit(f); setTimeout(function () { fit(f); }, 400);
      try { [].forEach.call(f.contentDocument.images, function (im) { im.addEventListener("load", function () { fit(f); }); }); } catch (e) {} });
    f.srcdoc = doc(D[+f.getAttribute("data-i")] || {}); } }
  window.addEventListener("resize", function () { document.querySelectorAll(".tb-view[data-done]").forEach(fit); });
  var frames = document.querySelectorAll(".tb-view");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { draw(en.target); io.unobserve(en.target); } }); }, { rootMargin: "300px" });
    frames.forEach(function (f) { io.observe(f); });
  } else frames.forEach(draw);

  // level filter
  var btns = document.querySelectorAll(".tb-lv");
  function level(v) {
    btns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-lv") === v ? "true" : "false"); });
    document.querySelectorAll(".tb-card").forEach(function (c) { c.hidden = v !== "all" && c.getAttribute("data-tier") !== v; });
    document.querySelectorAll(".tb-cat").forEach(function (s) {
      var any = s.querySelector(".tb-card:not([hidden])");
      s.querySelector(".tb-none").hidden = !!any;
    });
    store.set("mbz-toolbox-lv", v);
  }
  btns.forEach(function (b) { b.onclick = function () { level(b.getAttribute("data-lv")); }; });
  level(store.get("mbz-toolbox-lv", "all"));

  // Try it in the editor
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-try]");
    if (!b) return;
    var x = D[+b.getAttribute("data-try")];
    if (!x) return;
    var h = x.h || "", c = x.c || "";
    var st = /<style[^>]*>([\s\S]*?)<\/style>/i.exec(h);   // a whole page: its <style> goes in the CSS box, like Open a file
    if (st) { c = (st[1].replace(/^\n+|\s+$/g, "").replace(/^    /gm, "") + (c ? "\n\n" + c : "")); h = h.replace(st[0], ""); }
    try { sessionStorage.setItem("mbz-code-try", JSON.stringify({ t: x.t, html: h.replace(/^\n+/, "") + "\n", css: c ? c + "\n" : "" })); } catch (e) {}
    location.href = "/code/editor/#html";
  });
})();
