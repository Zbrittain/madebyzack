/* Zack's admin settings (Zack, 2026-12-12): changed on /admin/ without a code push, kept on the private server
   (backend/api/settings.mjs, GET /settings). This file runs on every page, before account.js and avatar.js:
   - uses the last copy saved on this device straight away, and fetches a fresh copy every 2 minutes at most
   - if the server can't be reached, the built-in values stay (safe default)
   - window.MBZ_CFG = the settings; sign-in switches set MBZ_SIGNIN / MBZ_PROFILE for account.js and avatar.js
   - shows the banner message at the top of every page (a person can close it; a new message shows again)
   - fires "mbz:cfg" when a fresh copy arrives (the host game picker greys out switched-off games) */
(function () {
  var me = document.currentScript, API = String((me && me.getAttribute("data-api")) || "").replace(/\/+$/, "");
  var KEY = "mbz-cfg", SHUT = "mbz-banner-shut";
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function apply(s) {
    window.MBZ_CFG = s || null;
    if (s && s.sign_in) { window.MBZ_SIGNIN = s.sign_in.students !== false; window.MBZ_PROFILE = !!s.sign_in.nicknames; }
  }
  function banner(s) {
    var old = document.getElementById("sitebar");
    var b = s && s.banner, on = b && b.on && b.text && load(SHUT) !== b.text;
    if (!on) { if (old) old.remove(); return; }
    var link = /^(https:\/\/|\/)/.test(b.link || "") ? b.link : "";
    var html = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>' +
      "<p>" + esc(b.text) + (link ? ' <a href="' + esc(link) + '">Find out more</a>' : "") + "</p>" +
      '<button type="button" aria-label="Close this message">' + '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    var el = old || document.createElement("div");
    el.id = "sitebar"; el.className = "sitebar"; el.setAttribute("role", "status"); el.innerHTML = html;
    el.querySelector("button").onclick = function () { save(SHUT, b.text); el.remove(); };
    if (!old) { var top = document.querySelector("header.top"); if (top) top.insertAdjacentElement("afterend", el); }
  }

  var c = load(KEY);
  apply(c && c.s);
  function ready(f) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", f); else f(); }
  ready(function () { banner(window.MBZ_CFG); });
  if (!API || (c && Date.now() - (c.at || 0) < 120000)) return;
  fetch(API + "/settings").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !j.settings) return;
    save(KEY, { at: Date.now(), s: j.settings });
    apply(j.settings);
    ready(function () { banner(j.settings); document.dispatchEvent(new CustomEvent("mbz:cfg", { detail: j.settings })); });
  }).catch(function () {});
})();
