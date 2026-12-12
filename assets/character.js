/* The character page (/character/): make your character, spend XP, see badges.
   Drawing lives in avatar.js (window.MBZA); items and badges come from the
   catalogue the API also uses (window.MBZ_CAT, from backend/api/catalog.json). */
(function () {
  "use strict";
  var A = window.MBZA, CAT = window.MBZ_CAT, root = document.getElementById("cc");
  if (!A || !CAT || !root) return;
  var user = A.load("mbz-user"), signed = !!(user && A.load("mbz-session"));
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var V2 = A.V2, ST = A.style() === "pixel" ? "A" : A.style();   // the maker always draws the flat characters
  if (!V2) return;
  function isTeacher() { return !!(user && user.role === "teacher"); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function ids(list) { return list.map(function (x) { return typeof x === "string" ? x : x[1]; }); }
  var EXTRA_KEYS = ["cover", "cc", "hat", "gadget", "glasses", "ears", "move", "health", "marks"];
  // A fresh random look. keep = keep your extras (head coverings, glasses, hearing tech, wheelchair...) and marks.
  function randomLook(keep) {
    var t = isTeacher() && Math.random() < .5 ? V2.ttops : V2.tops;
    var L = { v: 2, s: rnd(11), hair: V2.hair[rnd(15)][1], hc: rnd(6), eyes: V2.eyes[rnd(7)], ec: rnd(3), brow: V2.brow[rnd(5)], nose: V2.nose[rnd(4)], mouth: V2.mouth[rnd(5)],
      marks: [], top: t[rnd(t.length)][1], tc: rnd(12), legs: V2.legs[rnd(6)][1], lc: rnd(6), feet: V2.feet[rnd(6)][1], fc: rnd(5),
      cover: "", cc: rnd(8), hat: "none", gadget: "none", glasses: "", ears: "", move: "", health: [] };
    if (keep) EXTRA_KEYS.forEach(function (k) { L[k] = clone(keep[k]); });
    return L;
  }
  // Characters saved before December 2026 (the pixel maker): carry them over to the nearest new parts
  var CMAP = { teal: 1, coral: 6, mustard: 3, black: 9, purple: 0, grey: 7, red: 4, navy: 10, green: 5, sky: 11, white: 8, rose: 4, sand: 3, charcoal: 9, dark: 10 };
  function toV2(o) {
    if (o && o.v === 2) return Object.assign(randomLook(), clone(o));
    if (!o || typeof o !== "object" || !o.top) return randomLook();
    function split(id) { var i = String(id || "").indexOf("_"); return i < 0 ? [id, ""] : [id.slice(0, i), id.slice(i + 1)]; }
    var L = randomLook(), tp = split(o.top), it = info("top", o.top), hat = split(o.hat);
    L.s = Math.round(((+o.skin || 0) % 8) * 10 / 7);
    L.hair = { short: "short", spiky: "short", curly: "curly", buzz: "fade", long: "long", pony: "pony", bun: "bun", braids: "braids", none: "bald" }[o.hair] || "short";
    L.hc = [0, 1, 2, 4, 5, 6, 0, 3][(+o.hairC || 0) % 8];
    L.eyes = { round: "big", calm: "sleepy" }[o.eyes] || "round"; L.mouth = { big: "grin", calm: "flat", oh: "open" }[o.mouth] || "smile";
    var f = o.feat || []; L.marks = [].concat(f.indexOf("freckles") >= 0 ? ["freckles"] : [], f.indexOf("cheeks") >= 0 ? ["rosy"] : []); L.ears = f.indexOf("aid") >= 0 ? "hearing" : "";
    L.glasses = { round: "glasses", square: "square" }[o.glasses] || "";
    if (it && (it[2] > 0 || it[3])) L.top = "x:" + o.top;
    else { L.top = { tee: "tee", stripy: "tee", hoodie: "hoodie", jumper: "jumper", shirt: "shirttie", blazer: "jumper", jacket: "hoodie", polo: "polo", rugby: "polo" }[tp[0]] || "tee"; if (CMAP[tp[1]] != null) L.tc = CMAP[tp[1]]; }
    var b = split(o.bottom); L.legs = { jeans: "jeans", joggers: "joggers", shorts: "shorts", skirt: "skirt" }[b[0]] || "trousers"; L.lc = { black: 1, grey: 2, denim: 3, khaki: 4 }[b[1]] || (b[0] === "jeans" ? 3 : 0);
    var sh = split(o.shoes); L.feet = { school: "school", boots: "boots", hightops: "hightops", wellies: "wellies" }[sh[0]] || "trainers"; L.fc = { white: 1, red: 2, brown: 4 }[sh[1]] != null ? { white: 1, red: 2, brown: 4 }[sh[1]] : sh[0] === "trainers" ? 1 : 0;
    if (hat[0] === "hijab") { L.cover = "hijab"; L.cc = { black: 5, rose: 1, sand: 6, teal: 2 }[hat[1]] || 0; }
    else if (o.hat && o.hat !== "none" && info("hat", o.hat)) L.hat = o.hat;
    if (o.gadget && info("gadget", o.gadget)) L.gadget = o.gadget;
    return L;
  }
  var look = toV2(user && user.look), saved = user && user.look && user.look.v === 2 ? clone(look) : null, busy = false;

  // Which bits of the picture each kind of tile shows (in the 100 x 136 drawing)
  var VW = { full: "0 -16 100 136", skin: "8 6 84 76", hair: "2 -14 96 96", face: "14 12 72 62", eyes: "24 26 52 42", mouth: "31 41 38 30", top: "18 60 64 56",
    legs: "24 84 52 34", feet: "26 98 48 22", head: "2 -14 96 96" };
  function owned(key) { return (CAT.items[key] || []).filter(function (it) { return it[0] !== "none" && !/^hijab/.test(it[0]) && (it[3] === "staff" ? isTeacher() : owns(key, it[0])); }); }
  function specialTops() { return (CAT.items.top || []).filter(function (it) { return (it[2] > 0 || it[3]) && owns("top", it[0]); }); }
  // Tabs, each with its groups. A group: n name, key, o options [label, value], v picture view, lab show labels,
  // many pick any, col the colour row under the grid, tip the hint.
  function TABS() {
    var tops = V2.tops.concat(isTeacher() ? V2.ttops : []).concat(specialTops().map(function (it) { return [it[1], "x:" + it[0]]; }));
    function plain(list) { return list.map(function (x) { return ["", x]; }); }
    return [
      { n: "Skin", v: VW.skin, g: [{ n: "Skin", key: "s", o: V2.skin.map(function (c, i) { return ["Skin tone " + (i + 1), i]; }), v: VW.skin }] },
      { n: "Hair", v: VW.hair, g: [{ n: "Hair", key: "hair", o: V2.hair, v: VW.hair, lab: 1, clean: BARE, col: ["hc", V2.hc, "Hair colour"] }] },
      { n: "Face", v: VW.face, g: [
        { n: "Eyes", key: "eyes", clean: FACE, o: plain(V2.eyes), v: VW.eyes, col: ["ec", V2.ec, "Eye colour"], pic: VW.eyes },
        { n: "Brows", key: "brow", clean: FACE, o: plain(V2.brow), v: VW.eyes, pic: VW.eyes },
        { n: "Nose", key: "nose", clean: FACE, o: plain(V2.nose), v: VW.mouth, pic: VW.mouth },
        { n: "Mouth", key: "mouth", clean: FACE, o: plain(V2.mouth), v: VW.mouth, pic: VW.mouth },
        { n: "Marks", key: "marks", clean: FACE, o: V2.marks, v: VW.face, lab: 1, many: 1, pic: VW.face }] },
      { n: "Top", v: VW.top, g: [{ n: "Top", key: "top", o: tops, v: VW.top, lab: 1, col: String(look.top).slice(0, 2) === "x:" ? null : ["tc", V2.tc, "Colour"] }] },
      { n: "Legs", v: VW.legs, g: [{ n: "Legs", key: "legs", o: V2.legs, v: VW.legs, lab: 1, col: look.top === "abaya" ? null : ["lc", V2.lc, "Colour"] }] },
      { n: "Feet", v: VW.feet, g: [{ n: "Feet", key: "feet", o: V2.feet, v: VW.feet, lab: 1, col: ["fc", V2.fc, "Colour"] }] },
      { n: "Extras", v: VW.head, g: [
        { n: "Head", key: "cover", o: V2.cover, v: VW.head, lab: 1, col: look.cover ? ["cc", V2.cc, "Colour"] : null, pic: VW.head, tip: "Pick one. Free for everyone." },
        { n: "Glasses", key: "glasses", o: V2.glasses, v: VW.head, lab: 1, pic: VW.eyes },
        { n: "Ears", key: "ears", o: V2.ears, v: VW.head, lab: 1, pic: VW.head },
        { n: "Moving", key: "move", o: V2.move, v: VW.full, lab: 1, pic: VW.full, tip: "Pick one. Free for everyone." },
        { n: "Health", key: "health", o: V2.health, v: VW.full, lab: 1, many: 1, pic: VW.full, tip: "Pick any. Tap again to take one off." },
        { n: "Shop", v: VW.head, lab: 1, pic: VW.head, tip: "Hats and gadgets you own. Get more in the Extras shop below.", parts: [
          { n: "Hats", key: "hat", o: [["None", "none"]].concat(owned("hat").map(function (it) { return [it[1], it[0]]; })), v: VW.head, lab: 1 },
          { n: "Gadgets", key: "gadget", o: [["None", "none"]].concat(owned("gadget").map(function (it) { return [it[1], it[0]]; })), v: VW.head, lab: 1 }] }] }
    ];
  }
  var BARE = { hat: "none", cover: "", gadget: "none" }, FACE = { hat: "none", gadget: "none", glasses: "" };
  var TAB = 0, GRP = [0, 0, 0, 0, 0, 0, 0];
  function pic(L, v, cls) { return A.svg(v, L, cls, ST); }
  function withV(key, v, many, clean) {
    var L = Object.assign(clone(look), clean || {});
    if (many) L[key] = (L[key] || []).indexOf(v) >= 0 ? L[key] : (L[key] || []).concat(v);
    else L[key] = v;
    return L;
  }
  function trying() {   // shop things you are trying on but don't own yet
    var t = [];
    if (String(look.top).slice(0, 2) === "x:") { var id = look.top.slice(2); if (!owns("top", id)) t.push(["top", id, info("top", id)]); }
    ["hat", "gadget"].forEach(function (k) { if (look[k] && look[k] !== "none" && !owns(k, look[k])) t.push([k, look[k], info(k, look[k])]); });
    return t;
  }
  var ICON = {
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    again: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    none: '<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>',
    book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M12 7V4M8 11H4M8 15H4M16 11h4M16 15h4M9 4l1 3M15 4l-1 3"/>',
    flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 3 2 0-3-1-5 0-7z"/>',
    gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-7-4-6-1 1 2 6 1 6 1zM12 9c2-4 7-4 6-1-1 2-6 1-6 1z"/>'
  };
  function ico(n) { return '<svg class="cc-ico" viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + "</svg>"; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function info(key, id) { return (CAT.items[key] || []).filter(function (x) { return x[0] === id; })[0]; }
  function badge(id) { return CAT.badges.filter(function (b) { return b.id === id; })[0]; }
  function earned(id) { return !!(user && user.badges && user.badges.indexOf(id) >= 0); }
  function owns(key, id) {
    var it = info(key, id); if (!it) return false;
    if (it[3] === "staff") return isTeacher();
    if (it[3] && earned(it[3])) return true;
    if (!it[2] && !it[3]) return true;
    return !!(user && user.owned && user.owned.indexOf(key + ":" + id) >= 0);
  }
  function coins() { return user && user.coins || 0; }
  // a small "+10 Brittcoins" / "-120 Brittcoins" by the Brittcoins counter in the corner
  var lastCoins = null;
  function xpDelta(n) {
    var f = $("cc-xpfloat"), wasHidden = f.hidden, d = document.createElement("span");
    d.className = "cc-delta " + (n > 0 ? "plus" : "minus"); d.setAttribute("aria-hidden", "true");
    d.innerHTML = (n > 0 ? "+" : "−") + Math.abs(n).toLocaleString("en-GB") + " " + A.coin();
    f.hidden = false; document.body.appendChild(d);
    clearTimeout(xpDelta.t);
    setTimeout(function () { d.classList.add("out"); }, 1800);
    setTimeout(function () { d.remove(); }, 2400);
    if (wasHidden) xpDelta.t = setTimeout(function () { var top = $("cc-xpbox").getBoundingClientRect(); f.hidden = top.bottom > 0 && top.top < window.innerHeight; }, 2400);
  }
  function say(t) { var e = $("cc-msg"); e.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { e.textContent = ""; }, 4500); }
  function apiError(r) {
    return { not_enough_xp: "You don't have enough Brittcoins for that yet.", not_owned: "Buy or put back the things you are trying on first.",
             signed_out: "You've been signed out. Sign in again to save." }[r.error] || "That didn't work. Check your internet and try again.";
  }
  // Done: back to where you came from (?back=/play/... from a game), or your own home page
  var back = (function () { var b = new URLSearchParams(location.search).get("back") || ""; return /^\/[^\/\\]/.test(b) ? b : ""; })();
  var doneTo = back || "/", doneWord = /^\/(play|game|host)/.test(back) ? "Done: back to the game" : "Done: back to my page";

  // ---- the page frame --------------------------------------------------------------
  root.innerHTML =
    '<div class="cc-head"><div><h1>Your character</h1><p class="lede">Pick a tab, then tap a picture. Everything in the maker is free.</p>' +
    '</div>' +
    '<div class="cc-xp" id="cc-xpbox">'+ A.coin("cc-coin") + '<span><b id="cc-xp">0</b> Brittcoins to spend</span></div></div>' +
    '<div class="cc-note" id="cc-signin" hidden>You can try everything here, but you need to <a href="/account/">sign in</a> to save your character and earn Brittcoins.</div>' +
    '<div class="cc-gift" id="cc-gift" hidden>' + ico("gift") + '<div><b id="cc-gift-t"></b><div class="muted">Your teacher sent you something.</div></div><button type="button" class="btn" id="cc-open">Open it</button></div>' +
    '<nav class="toc cc-toc" aria-label="On this page"><p class="toc-h">On this page</p><ol>' +
    [["maker", "Make your character"], ["extras", "Extras shop"], ["badges", "Badges"], ["earn", "Ways to earn Brittcoins"], ["cc-teacher", "Give a badge"]].map(function (x) {
      return '<li' + (x[0] === "cc-teacher" ? ' id="cc-teachlink" hidden' : "") + '><a href="#' + x[0] + '"><span>' + x[1] + "</span></a></li>";
    }).join("") + "</ol></nav>" +
    '<section class="mk" id="maker" aria-label="Make your character">' +
    '<div class="mk-stage"><div class="mk-card"><div class="mk-pv" id="mk-pv"></div><p class="mk-saved" id="mk-saved" role="status"></p></div>' +
    '<p class="cc-nick" id="cc-nick"></p><div class="cc-tryon" id="cc-tryon" hidden></div><p class="cc-msg" id="cc-msg" role="status"></p></div>' +
    '<div class="mk-side"><div class="mk-tabs" id="mk-tabs" role="tablist" aria-label="Parts of your character"></div>' +
    '<div class="mk-panel" id="mk-panel" role="tabpanel"><div class="mk-grp" id="mk-grp"></div><p class="mk-tip" id="mk-tip"></p><div class="mk-grid" id="mk-grid"></div><div class="mk-cols" id="mk-cols"></div></div></div>' +
    '<div class="mk-end"><button type="button" class="mk-act" id="mk-rand">' + ico("shuffle") + "Surprise me</button>" +
    '<span class="mk-againw" id="mk-againw"></span>' +
    '<a class="btn mk-done" id="mk-done" href="' + esc(doneTo) + '">' + ico("tick") + esc(doneWord) + "</a></div></section>" +
    '<section class="cc-card" id="extras" aria-label="Extras shop"><h2>Extras shop</h2><p class="muted">Spend your Brittcoins on hats, gadgets and special clothes. Tap something to try it on, then buy it. Once it\'s yours it shows in the maker.</p><div id="cc-shop"></div></section>' +
    '<section class="cc-card" id="badges" aria-label="Badges"><h2>Badges</h2><p class="muted">Earn them for Brittcoin goals, streaks, topics and games. Some unlock special items you can\'t buy. Tap a badge you\'ve earned to pin it next to your name, here and in game lobbies.</p><div id="cc-badges"></div></section>' +
    '<section class="cc-card" id="earn"><h2>Ways to earn Brittcoins</h2><div class="cc-earn" id="cc-earn"></div><p class="muted">Brittcoins are only ever spent, never lost. Nobody else sees how many you have.</p></section>' +
    '<section class="cc-card tzone" id="cc-teacher" hidden><h2>Give a student a badge <span class="tonly">Teacher only</span></h2><p class="muted">Type their nickname exactly as it shows in Bug Hunt. They get the badge and ' + 25 + ' Brittcoins when they open their gift.</p>' +
    '<form class="cc-giftform" id="cc-giftform"><label>Nickname<input id="cc-gnick" autocomplete="off" required maxlength="60" placeholder="For example Pixel Panda 42"></label>' +
    '<label>Badge<select id="cc-gbadge"></select></label><button class="btn" type="submit">Give badge</button></form><p class="cc-msg" id="cc-gmsg" role="status"></p></section>' +
    '<div class="cc-xp cc-xpfloat" id="cc-xpfloat" hidden aria-hidden="true">' + A.coin("cc-coin") + '<span><b id="cc-xp2">0</b></span></div>' +
    '<p class="muted"><a href="/account/">Account settings</a> (nickname, sign out, delete account)</p>';

  // ---- the character -----------------------------------------------------------------
  function renderStage() {
    $("mk-pv").innerHTML = pic(look, VW.full, "mk-big");
    var pb = signed && user.pin && badge(user.pin);
    $("cc-nick").innerHTML = (signed ? '<span' + (earned("star") ? ' class="cc-gold"' : "") + ">" + esc(user.nick) + "</span>" : "Your character") +
      (pb ? '<span class="cc-pinned" title="' + esc(pb.name) + '">' + badgeSVG(pb, false) + "</span>" : "");
    $("cc-xp").textContent = $("cc-xp2").textContent = coins().toLocaleString("en-GB");
    if (signed) { if (lastCoins !== null && coins() !== lastCoins) xpDelta(coins() - lastCoins); lastCoins = coins(); }
    $("cc-xpbox").hidden = !signed;
    $("cc-signin").hidden = signed;
    savedNote();
    var t = trying(), box = $("cc-tryon");
    if (!t.length) { box.hidden = true; return; }
    var buyable = t.filter(function (x) { return x[2][2] > 0; }), locked = t.filter(function (x) { return !(x[2][2] > 0); });
    var cost = buyable.reduce(function (a, x) { return a + x[2][2]; }, 0);
    var h = "<div><b>Trying on:</b> " + t.map(function (x) { return esc(x[2][1]); }).join(", ") + "</div>";
    if (locked.length) h += "<div>" + locked.map(function (x) { return esc(x[2][1]) + (x[2][3] === "staff" ? " is for teachers only" : " needs the " + esc((badge(x[2][3]) || {}).name || "") + " badge"); }).join(". ") + ".</div>";
    h += '<div class="cc-row">';
    if (!locked.length && signed) h += cost <= coins() ? '<button type="button" class="btn" id="cc-buy">Buy for ' + cost + " Brittcoins</button>" : "<span>You need <b>" + (cost - coins()) + " more Brittcoins</b> for this.</span>";
    h += '<button type="button" class="mk-act" id="cc-putback">Put back</button></div>';
    box.innerHTML = h; box.hidden = false;
    var by = $("cc-buy");
    if (by) by.onclick = function () {
      if (busy) return; busy = true;
      var chain = Promise.resolve({});
      buyable.forEach(function (x) { chain = chain.then(function (r) { return r.error ? r : A.call("POST", "/buy", { key: x[0], id: x[1] }); }); });
      chain.then(function (r) { busy = false; if (r.error) say(apiError(r)); else { user = r.user; say("Bought! You have " + coins() + " Brittcoins left."); } all(); },
                 function () { busy = false; say(apiError({})); });
    };
    $("cc-putback").onclick = function () {
      var was = saved || worn;
      t.forEach(function (x) { look[x[0]] = x[0] === "top" ? (was && was.top) || "tee" : (was && was[x[0]]) || "none"; });
      all();
    };
  }
  var worn = clone(look);   // what you had on before trying things in the shop (for guests, who have no saved copy)
  function savedNote() {
    var e = $("mk-saved"), st = !signed ? ["", "Sign in to save"] : trying().length ? ["", "Not saved while trying on"] : !touched && !saved ? ["", ""] : saving || saveT ? ["", "Saving..."]
      : saved && JSON.stringify(look) === JSON.stringify(saved) ? ["ok", ico("tick") + "Saved"] : ["", "Not saved yet"];
    e.className = "mk-saved " + st[0]; e.innerHTML = st[1];
  }
  function renderMaker() {
    var T = TABS(), tab = T[TAB], gi = Math.min(GRP[TAB], tab.g.length - 1), G = tab.g[gi];
    $("mk-tabs").innerHTML = T.map(function (t, i) {
      return '<button type="button" role="tab" id="mk-t' + i + '" aria-controls="mk-panel" aria-selected="' + (i === TAB) + '" tabindex="' + (i === TAB ? 0 : -1) + '" data-tab="' + i + '"><span class="mk-ti">' + pic(look, t.v) + "</span>" + t.n + "</button>";
    }).join("");
    $("mk-panel").setAttribute("aria-labelledby", "mk-t" + TAB);
    var gb = $("mk-grp");
    gb.innerHTML = tab.g.length > 1 ? tab.g.map(function (g, i) {
      return '<button type="button" aria-pressed="' + (i === gi) + '" data-grp="' + i + '"><span class="mk-gi">' + pic(look, g.pic || g.v) + "</span><span>" + g.n + "</span></button>";
    }).join("") : "";
    gb.style.setProperty("--n", tab.g.length);
    fitGroups();
    $("mk-tip").textContent = G.tip || (G.many ? "Pick any. Tap again to take one off." : "");
    var h = "";
    (G.parts || [G]).forEach(function (P) { h += tiles(P, G.parts ? P.n : ""); });
    var gr = $("mk-grid"); gr.innerHTML = h; gr.classList.toggle("nolab", !G.lab);
    gr.classList.toggle("few", gr.querySelectorAll(".mk-t").length <= 6 && !G.parts);
    colours(G);
  }
  // One part's pictures (sub = a small heading when a group has more than one part)
  function tiles(G, sub) {
    var key = G.key, h = sub ? '<p class="mk-sub">' + sub + "</p>" : "";
    if (G.many) {
      var cur = look[key] || [];
      h += '<button type="button" class="mk-t none" data-none="' + key + '" aria-pressed="' + !cur.length + '"><span class="mk-th">' + ico("none") + '</span><span class="mk-nm">None</span></button>';
      h += G.o.map(function (o) {
        return '<button type="button" class="mk-t" data-many="' + key + '" data-v="' + esc(o[1]) + '" aria-pressed="' + (cur.indexOf(o[1]) >= 0) + '"><span class="mk-th">' + pic(withV(key, o[1], 1, G.clean), G.v) + '</span><span class="mk-nm">' + esc(o[0]) + "</span></button>";
      }).join("");
    } else {
      h += G.o.map(function (o, j) {
        var none = G.lab && (o[0] === "None"), lab = G.lab ? o[0] : "";
        return '<button type="button" class="mk-t' + (none ? " none" : "") + '" data-set="' + key + '" data-v="' + esc(o[1]) + '" aria-pressed="' + (look[key] === o[1]) + '"' +
          (lab ? "" : ' aria-label="' + esc(o[0] || G.n + ", option " + (j + 1) + " of " + G.o.length) + '"') + '><span class="mk-th">' + (none ? ico("none") : pic(withV(key, o[1], 0, G.clean), G.v)) + "</span>" +
          (lab ? '<span class="mk-nm">' + esc(lab) + "</span>" : "") + "</button>";
      }).join("");
    }
    return h;
  }
  function colours(G) {
    var cb = $("mk-cols");
    if (G.col) {
      var ck = G.col[0], list = G.col[1];
      cb.innerHTML = '<span class="mk-cl">' + G.col[2] + '</span><div class="mk-sws" style="--n:' + list.length + '">' + list.map(function (c, i) {
        return '<button type="button" class="mk-sw" style="--c:' + c[1] + '" data-col="' + ck + '" data-v="' + i + '" aria-pressed="' + (look[ck] === i) + '" aria-label="' + esc(c[0]) + '" title="' + esc(c[0]) + '"></button>';
      }).join("") + "</div>";
      cb.hidden = false;
    } else { cb.innerHTML = ""; cb.hidden = true; }
  }
  // The group buttons stay on one line: picture beside the word, then picture above it, then the word alone
  function fitGroups() {
    var gb = $("mk-grp"); gb.classList.remove("stack", "tight");
    function over() { return [].some.call(gb.children, function (b) { return b.scrollWidth > b.clientWidth + 1; }); }
    if (over()) { gb.classList.add("stack"); if (over()) gb.classList.add("tight"); }
  }
  window.addEventListener("resize", function () { clearTimeout(fitGroups.t); fitGroups.t = setTimeout(fitGroups, 150); });
  // Keep the keyboard where it was after a redraw
  function keepFocus(fn) {
    var a = document.activeElement, sel = null;
    if (a && root.contains(a)) ["data-tab", "data-grp", "data-set", "data-many", "data-none", "data-col"].some(function (k) {
      if (a.hasAttribute(k)) { sel = "[" + k + '="' + a.getAttribute(k) + '"]' + (a.hasAttribute("data-v") ? '[data-v="' + a.getAttribute("data-v") + '"]' : ""); return true; } return false; });
    fn();
    if (sel) { var b = root.querySelector(sel); if (b) b.focus(); }
  }
  $("mk-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) { TAB = +b.getAttribute("data-tab"); keepFocus(renderMaker); } });
  $("mk-tabs").addEventListener("keydown", function (e) {
    var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); TAB = (TAB + d + 7) % 7; renderMaker(); $("mk-t" + TAB).focus();
  });
  $("mk-panel").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-grp")) { GRP[TAB] = +b.getAttribute("data-grp"); keepFocus(renderMaker); return; }
    var v = b.getAttribute("data-v");
    if (b.hasAttribute("data-set")) { var k = b.getAttribute("data-set"); look[k] = k === "s" ? +v : v; }
    else if (b.hasAttribute("data-many")) { var m = b.getAttribute("data-many"), cur = look[m] || []; look[m] = cur.indexOf(v) >= 0 ? cur.filter(function (x) { return x !== v; }) : cur.concat(v); }
    else if (b.hasAttribute("data-none")) look[b.getAttribute("data-none")] = [];
    else if (b.hasAttribute("data-col")) look[b.getAttribute("data-col")] = +v;
    else return;
    changed();
  });
  var touched = false;
  function changed() { touched = true; if (!trying().length) worn = clone(look); keepFocus(all); }
  // Surprise me: a new random look that keeps your extras. Start again: asks first, inline.
  $("mk-rand").onclick = function () { look = randomLook(look); changed(); say("A new look. Your extras stayed the same."); };
  function againIdle() {
    $("mk-againw").innerHTML = '<button type="button" class="mk-act quiet" id="mk-again">' + ico("again") + "Start again</button>";
    $("mk-again").onclick = function () {
      $("mk-againw").innerHTML = '<span class="mk-ask">Start again from scratch?</span><button type="button" class="mk-act" id="mk-yes">Yes</button><button type="button" class="mk-act quiet" id="mk-no">No</button>';
      $("mk-yes").onclick = function () { look = randomLook(); againIdle(); changed(); $("mk-again").focus(); };
      $("mk-no").onclick = function () { againIdle(); $("mk-again").focus(); };
      $("mk-no").focus();
    };
  }
  againIdle();
  $("mk-done").addEventListener("click", function (e) {
    if (!signed || trying().length || (!saveT && !saving)) return;
    e.preventDefault(); clearTimeout(saveT); saveT = null; saveNow(function () { location.href = doneTo; });
  });

  function renderShop() {
    var SHOP = [["Clothes", "top"], ["Hats", "hat"], ["Gadgets", "gadget"]], h = "";
    SHOP.forEach(function (g) {
      var key = g[1], list = CAT.items[key].filter(function (it) { return it[2] > 0; }).sort(function (a, b) { return a[2] - b[2]; });
      h += '<div class="cc-group"><h3>' + g[0] + '</h3><div class="cc-tiles">' + list.map(function (it) {
        var val = key === "top" ? "x:" + it[0] : it[0], s = clone(look); s[key] = val;
        var own = owns(key, it[0]), short = signed && !own ? it[2] - coins() : 0;
        return '<div class="cc-item"><button type="button" class="cc-tile" aria-pressed="' + (look[key] === val) + '" data-sk="' + key + '" data-v="' + it[0] + '">' +
          pic(s, key === "top" ? VW.top : VW.head) + "<span>" + esc(it[1]) + "</span>" + tag(key, it[0], it[2], own) + "</button>" +
          (own ? '<button type="button" class="cc-buy1 own" data-wk="' + key + '" data-v="' + it[0] + '">Wear</button>'
               : '<button type="button" class="cc-buy1" data-bk="' + key + '" data-v="' + it[0] + '"' + (short > 0 ? ' aria-disabled="true" title="You need ' + short + ' more Brittcoins"' : "") + ">Buy</button>") + "</div>";
      }).join("") + "</div></div>";
    });
    $("cc-shop").innerHTML = h;
    function wear(key, id) { look[key] = key === "top" ? "x:" + id : id; }
    $("cc-shop").querySelectorAll("[data-wk]").forEach(function (b) {
      b.onclick = function () { wear(b.getAttribute("data-wk"), b.getAttribute("data-v")); changed(); };
    });
    $("cc-shop").querySelectorAll("[data-bk]").forEach(function (b) {
      b.onclick = function () {
        var key = b.getAttribute("data-bk"), id = b.getAttribute("data-v"), it = info(key, id);
        if (!signed) { say("Sign in to buy things with Brittcoins."); return; }
        if (it[2] > coins()) { say("You need " + (it[2] - coins()) + " more Brittcoins for the " + it[1] + "."); return; }
        if (busy) return; busy = true;
        A.call("POST", "/buy", { key: key, id: id }).then(function (r) {
          busy = false;
          if (r.error) { say(apiError(r)); return; }
          user = r.user; wear(key, id); changed();
          A.toast("<b>You bought " + esc(it[1]) + "!</b> " + coins().toLocaleString("en-GB") + " Brittcoins left");
        }, function () { busy = false; say(apiError({})); });
      };
    });
    $("cc-shop").querySelectorAll("[data-sk]").forEach(function (b) {
      b.onclick = function () {
        wear(b.getAttribute("data-sk"), b.getAttribute("data-v")); touched = true; all();
        if (window.innerWidth < 820) $("mk-pv").scrollIntoView({ behavior: "smooth", block: "center" });
      };
    });
  }
  function tag(key, id, p, own) {
    var it = info(key, id);
    if (it[3] === "staff") return '<span class="cc-unl tonly">Teacher only</span>';
    if (it[3] && !own && !(p > 0)) return '<span class="cc-unl">Badge: ' + esc(badge(it[3]).name) + "</span>";
    if (own) return '<span class="cc-own">' + (p || it[3] ? "Yours" : "Free") + "</span>";
    return '<span class="cc-price">' + A.coin() + p.toLocaleString("en-GB") + "</span>";
  }
  // Every change saves itself (when you are signed in and not trying shop things on)
  function all() { renderStage(); renderMaker(); renderShop(); autosave(); }
  var saveT = null, saving = false, again = false, after = null;
  function autosave() {
    if (!signed || !touched || trying().length || (saved && JSON.stringify(look) === JSON.stringify(saved))) { savedNote(); return; }
    clearTimeout(saveT); saveT = setTimeout(function () { saveT = null; saveNow(); }, 700); savedNote();
  }
  function saveNow(done) {
    if (done) after = done;
    if (saving) { again = true; return; }
    saving = true; savedNote(); var sent = clone(look);
    A.call("POST", "/look", { look: sent }).then(function (r) {
      saving = false;
      if (r.error) { say(apiError(r)); savedNote(); return; }
      user = r.user; saved = sent;
      savedNote(); renderBadges();
      if (again) { again = false; saveNow(); return; }
      if (after) { var f = after; after = null; f(); }
    }, function () { saving = false; say(apiError({})); savedNote(); });
  }

  // ---- badges ----------------------------------------------------------------------------
  function badgeSVG(b, locked) {
    var g = b.glyph, fill = locked ? "#9aa7a4" : b.colour, fs = g.length >= 5 ? 9 : g.length >= 3 ? 12 : g.length === 2 ? 15 : 19;
    var glyph = g === "star" ? '<polygon points="20,10 22.6,16.5 29.5,16.8 24.1,21.2 26,28 20,24.1 14,28 15.9,21.2 10.5,16.8 17.4,16.5" fill="#fff"/>'
      : '<text x="20" y="' + (21 + fs * 0.36) + '" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700" font-size="' + fs + '" fill="#fff">' + esc(g) + "</text>";
    return '<svg viewBox="0 0 40 40" aria-hidden="true"><polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="' + fill + '"/><polygon points="20,5.5 33,13 33,27 20,34.5 7,27 7,13" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>' + glyph +
      (locked ? '<g transform="translate(32,32)"><circle r="6.5" fill="#fff" stroke="#9aa7a4"/><rect x="-3.5" y="-1" width="7" height="5" rx="1" fill="#5b6d6b"/><path d="M-2,-1v-2a2,2 0 0 1 4,0v2" stroke="#5b6d6b" stroke-width="1.5" fill="none"/></g>' : "") + "</svg>";
  }
  function progress(b) {
    if (!user) return null;
    var p = user.progress || {}, r = b.rule;
    switch (r[0]) {
      case "xp": return [user.xp || 0, r[1]];
      case "streak": return [user.streak || 0, r[1]];
      case "pages": return [(p.pages || []).length, r[1]];
      case "exams": return [p.exams || 0, r[1]];
      case "games": return [p.games || 0, r[1]];
      case "topic": var list = CAT.topics[r[1]] || []; return [list.filter(function (c) { return (p.pages || []).indexOf(c) >= 0; }).length, list.length];
    }
    return null;
  }
  function renderBadges() {
    var groups = [];
    CAT.badges.forEach(function (b) { var g = groups.filter(function (x) { return x[0] === b.group; })[0]; if (!g) groups.push(g = [b.group, []]); g[1].push(b); });
    var got = CAT.badges.filter(function (b) { return earned(b.id); }).length;
    $("cc-badges").innerHTML = '<p class="cc-count">' + (signed ? got + " of " + CAT.badges.length + " badges earned" : "Sign in to start earning badges.") + "</p>" + groups.map(function (g) {
      return '<div class="cc-group"><h3>' + esc(g[0]) + '</h3><div class="cc-badgegrid">' + g[1].map(function (b) {
        var e = earned(b.id), pr = progress(b), pinned = user && user.pin === b.id;
        return '<button type="button" class="cc-badge' + (e ? "" : " locked") + '"' + (e ? ' aria-pressed="' + !!pinned + '"' : "") + ' data-b="' + b.id + '">' + badgeSVG(b, !e) +
          "<b>" + esc(b.name) + '</b><span class="cc-how">' + esc(b.how) + "</span>" +
          (e ? (pinned ? '<span class="cc-pin">Shown by your name</span>' : "")
             : (pr && pr[1] > 1 ? '<span class="cc-bar"><i style="width:' + Math.min(100, Math.round(pr[0] / pr[1] * 100)) + '%"></i></span><span class="cc-how">' + Math.min(pr[0], pr[1]).toLocaleString("en-GB") + " of " + pr[1].toLocaleString("en-GB") + "</span>" : "")) +
          (b.unlock ? '<span class="cc-unl">' + esc(b.unlock) + "</span>" : "") + "</button>";
      }).join("") + "</div></div>";
    }).join("");
    $("cc-badges").querySelectorAll(".cc-badge").forEach(function (el) {
      el.onclick = function () {
        var b = badge(el.getAttribute("data-b"));
        if (!earned(b.id)) { say("Not yet. " + b.how + " to earn " + b.name + "."); return; }
        var want = user.pin === b.id ? "" : b.id;
        A.call("POST", "/pin", { badge: want }).then(function (r) { if (r.user) { user = r.user; renderBadges(); renderStage(); } });
      };
    });
    // gifts waiting from a teacher
    var gifts = (user && user.gifts) || [];
    $("cc-gift").hidden = !gifts.length;
    $("cc-gift-t").textContent = gifts.length === 1 ? "You have a gift!" : "You have " + gifts.length + " gifts!";
  }
  $("cc-open").onclick = function () {
    A.call("POST", "/gifts/open", {}).then(function (r) {
      if (!r.user) return;
      user = r.user;
      (r.opened || []).forEach(function (id) { A.toast("<b>You got " + esc(badge(id).name) + "!</b> +25 Brittcoins"); });
      renderBadges(); renderStage();
    });
  };

  // ---- ways to earn, teacher gifts ---------------------------------------------------------
  var X = CAT.xp;
  $("cc-earn").innerHTML = [["book", "Read a topic page to the end", "+" + X.page + " Brittcoins"], ["check", "Visit on a new day", "+" + X.daily + " Brittcoins"],
    ["bug", "Play a class game", "+" + X.prizeTop + " Brittcoins for 1st place (or the winning team), down to +" + X.prizeLow + " for everyone else"], ["flame", "Learn 3 days in a row", "+" + X.streak3 + " Brittcoins"]]
    .map(function (w) { return '<div class="cc-ew"><span class="cc-ib">' + ico(w[0]) + "</span><span>" + w[1] + "<small>" + w[2] + "</small></span></div>"; }).join("");
  if (user && user.role === "teacher") {
    $("cc-teacher").hidden = false; $("cc-teachlink").hidden = false;
    $("cc-gbadge").innerHTML = CAT.badges.filter(function (b) { return b.rule[0] === "teacher"; }).map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + "</option>"; }).join("");
    $("cc-giftform").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var nick = $("cc-gnick").value.trim(), m = $("cc-gmsg");
      m.textContent = "Sending...";
      A.call("POST", "/gift", { nick: nick, badge: $("cc-gbadge").value }).then(function (r) {
        m.textContent = r.given ? "Done. " + r.nick + " will see a gift next time they visit." :
          ({ no_student: "Nobody has that nickname. Check the spelling and the number.", many_students: "More than one student has that nickname. Ask them to change it first.",
             not_teacher: "Only teachers can give badges." }[r.error] || "That didn't work. Try again.");
        if (r.given) $("cc-gnick").value = "";
      }, function () { m.textContent = "That didn't work. Check your internet and try again."; });
    });
  }

  // Fresh details arrive from the API (Brittcoins earned elsewhere, gifts)
  document.addEventListener("mbz:user", function (ev) { if (ev.detail && ev.detail.user) { user = ev.detail.user; renderStage(); renderBadges(); } });
  // keep your Brittcoins in view once the top counter scrolls away
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { $("cc-xpfloat").hidden = !signed || es[0].isIntersecting; }).observe($("cc-xpbox"));
  // highlight the section you are looking at in the menu
  (function () {
    var links = [].slice.call(root.querySelectorAll(".cc-toc a")), tick = false;
    function upd() {
      var cur = 0, line = window.innerHeight * 0.3;
      links.forEach(function (a, i) { var t = $(a.getAttribute("href").slice(1)); if (t && !t.hidden && t.getBoundingClientRect().top <= line) cur = i; });
      links.forEach(function (a, i) { a.setAttribute("aria-current", i === cur ? "true" : "false"); }); tick = false;
    }
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
    setTimeout(upd, 0);
  })();
  all(); renderBadges();
  if (location.hash.length > 1 && $(location.hash.slice(1))) setTimeout(function () { $(location.hash.slice(1)).scrollIntoView(); }, 50);
})();
