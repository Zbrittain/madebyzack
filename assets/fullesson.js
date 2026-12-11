/* Full lessons (/teach/lessons/<sub>/<n>/, built by full_lessons.py): level tabs (Bronze, Silver, Gold),
   Hint and Model answer buttons, Show answers on the Fast Four and exit ticket, and Try it frames that size
   themselves so they never scroll. assets/lesson.js does Present (full screen, one slide at a time). */
(function () {
  var root = document.getElementById("ls");
  if (!root) return;
  function press(b, on) { b.setAttribute("aria-pressed", on ? "true" : "false"); }
  function fit() { window.dispatchEvent(new Event("mbz-fit")); }
  // on the document, not #ls: Present moves the slide into the full screen view
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("button");
    if (!b || !b.closest(".ls-s")) return;
    var s = b.closest(".ls-s"), on = b.getAttribute("aria-pressed") !== "true";
    if (b.classList.contains("fl-tab")) {
      s.querySelectorAll(".fl-tab").forEach(function (t) { press(t, t === b); });
      s.querySelectorAll(".fl-qs").forEach(function (q) { q.hidden = q.getAttribute("data-lv") !== b.getAttribute("data-lv"); });
    } else if (b.classList.contains("fl-bh") || b.classList.contains("fl-ba")) {
      var q = b.closest(".fl-q"), box = q.querySelector(b.classList.contains("fl-bh") ? ".fl-hint" : ".fl-ans");
      press(b, on); box.hidden = !on;
    } else if (b.classList.contains("fl-ffans")) {
      press(b, on); s.classList.toggle("fl-shown", on);
      s.querySelectorAll(".fl-why").forEach(function (w) { w.hidden = !on; });
    } else if (b.classList.contains("fl-exans")) {
      press(b, on); s.querySelectorAll(".fl-ans").forEach(function (w) { w.hidden = !on; });
    } else return;
    fit();
  });
  window.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || !ev.data || !ev.data.mbzEmbed) return;
    document.querySelectorAll(".fl .ls-frame").forEach(function (f) { if (f.contentWindow === ev.source) f.style.height = ev.data.h + "px"; });
    fit();
  });
})();
