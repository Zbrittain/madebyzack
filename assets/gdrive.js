/* Google links for teachers (Zack 2026-12-12). "Open in Google Slides": puts one of our PowerPoints in the teacher's
   OWN Google Drive as a Google Slides file. Uses Google's sign-in pop-up with the narrow "drive.file" permission, which
   only covers files this site makes. The pass Google gives us stays in this page's memory: nothing is sent to our server
   and nothing is saved. Used by the Google menu on lesson pages (.fl-gg, links with data-gs = the file's name). */
(function () {
  "use strict";
  var menu = document.querySelector(".fl-gg");
  if (!menu) return;
  var CID = menu.getAttribute("data-gcid"), status = menu.querySelector(".fl-ggs");
  var SCOPE = "https://www.googleapis.com/auth/drive.file";
  var token = null, tokenAt = 0, client = null, busy = false;

  function say(html, bad) { if (status) { status.innerHTML = html; status.classList.toggle("fl-ggbad", !!bad); } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // Google's sign-in script is only fetched when a teacher opens the menu, so pupils never load it
  function load() {
    if (window.google && google.accounts && google.accounts.oauth2) return;
    if (document.getElementById("gsi-js")) return;
    var s = document.createElement("script");
    s.id = "gsi-js"; s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onerror = function () { say("Could not reach Google. Check the connection, or your school may block it.", true); };
    document.head.appendChild(s);
  }
  menu.addEventListener("toggle", function () { if (menu.open) load(); });

  function upload(href, name) {
    say("Fetching the file…");
    return fetch(href).then(function (r) { if (!r.ok) throw new Error("file"); return r.blob(); }).then(function (blob) {
      say("Saving it to your Google Drive…");
      var meta = { name: name, mimeType: "application/vnd.google-apps.presentation" };   // this type makes Drive convert it
      var form = new FormData();
      form.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
      form.append("file", blob);
      return fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink", {
        method: "POST", headers: { Authorization: "Bearer " + token }, body: form });
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) { var e = new Error("drive"); e.status = r.status; e.info = j; throw e; } return j; });
    }).then(function (j) {
      var url = j.webViewLink || ("https://docs.google.com/presentation/d/" + j.id + "/edit");
      say('<b>Saved to your Drive.</b> <a class="fl-ggopen" href="' + esc(url) + '" target="_blank" rel="noopener">Open ' + esc(name) + "</a>");
    });
  }
  function fail(err) {
    busy = false;
    if (err && err.status === 401) { token = null; say("Google signed you out. Tap the file again.", true); return; }
    if (err && err.status === 403) { say("Google Drive is not switched on for this site yet. Tell Mr Brittain.", true); return; }
    say(err && err.message === "file" ? "Could not fetch the file. Try the Downloads menu." : "That did not work. Try again, or use the Downloads menu.", true);
  }

  menu.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[data-gs]");
    if (!a) return;
    ev.preventDefault();
    if (busy) return;
    var href = a.getAttribute("href"), name = a.getAttribute("data-gs");
    if (!(window.google && google.accounts && google.accounts.oauth2)) { load(); say("Getting Google ready. Tap again in a moment."); return; }
    function go() { busy = true; upload(href, name).then(function () { busy = false; }, fail); }
    if (token && Date.now() - tokenAt < 50 * 60 * 1000) { go(); return; }   // Google's pass lasts an hour
    if (!client) client = google.accounts.oauth2.initTokenClient({ client_id: CID, scope: SCOPE, callback: function () {},
      error_callback: function () { say("The Google window was closed or blocked, so nothing was saved.", true); } });
    client.callback = function (r) {
      if (!r || r.error || !r.access_token) { say(r && r.error === "access_denied" ? "You said no to Google, so nothing was saved." : "Google sign-in did not finish. Try again.", true); return; }
      token = r.access_token; tokenAt = Date.now(); go();
    };
    say("Choose your Google account in the pop-up…");
    client.requestAccessToken();   // must run inside the click, or the browser blocks the pop-up
  });
})();
