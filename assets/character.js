/* The character page (/character/): make your character, spend XP, see badges.
   Drawing lives in avatar.js (window.MBZA); items and badges come from the
   catalogue the API also uses (window.MBZ_CAT, from backend/api/catalog.json). */
(function () {
  "use strict";
  var A = window.MBZA, CAT = window.MBZ_CAT, root = document.getElementById("cc");
  if (!A || !CAT || !root) return;
  var user = A.load("mbz-user"), signed = !!(user && A.load("mbz-session"));
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var look = Object.assign(clone(A.START), clone((user && user.look) || {}));
  if (look.hair === "hijab") { look.hair = "short"; look.hat = "hijab"; }   // the hijab moved to head coverings
  var saved = clone(look), step = 0, zoomIn = false, busy = false;
  var P = A.pal;
  var STEPS = [
    { k: "head", name: "Head", intro: "Your face and hair. Everything here is free.", view: "head", groups: [
      ["Skin tone", "skin", "sw", P.skin], ["Eyes", "eyes", "tile", "eyes"], ["Mouth", "mouth", "tile", "mouth"],
      ["Hair style", "hair", "tile", "head"], ["Hair colour", "hairC", "sw", P.hairC],
      ["Glasses", "glasses", "tile", "eyes"], ["Extras (pick any)", "feat", "multi", "head"]] },
    { k: "body", name: "Body", intro: "Your clothes. Each design comes in set colours that go together.", view: "full", groups: [
      ["Ready-made outfits", "outfit", "outfit", "body"], ["Top", "top", "tile", "body"], ["Bottoms", "bottom", "tile", "legs"],
      ["Shoes", "shoes", "tile", "legs"]] },
    { k: "acc", name: "Accessories", intro: "Hats, gadgets and pets you own. Get more in the Extras shop below.", view: "full", groups: [
      ["Hats and head coverings", "hat", "tile", "head"], ["Gadgets", "gadget", "tile", "head"], ["Pet", "pet", "tile", "pet"]] }
  ];
  // Paid items live in the Extras shop until they are bought
  var SHOP = [["Clothes", "top", "body"], ["Hats", "hat", "head"], ["Gadgets", "gadget", "head"], ["Pets", "pet", "pet"]];
  function isTeacher() { return !!(user && user.role === "teacher"); }
  function inSteps(key, it) { return it[3] === "staff" ? isTeacher() : !(it[2] > 0) || owns(key, it[0]); }
  // Ready-made outfits: only shown when you own every part
  var OUTFITS = [
    ["School day", { top: "shirt", bottom: "trousers", shoes: "school" }],
    ["PE kit", { top: "tee", bottom: "shorts", shoes: "trainers" }],
    ["Cosy", { top: "hoodie_purple", bottom: "joggers", shoes: "trainers" }],
    ["Smart", { top: "blazer", bottom: "skirt", shoes: "school" }],
    ["Weekend", { top: "jacket", bottom: "jeans", shoes: "boots" }],
    ["Sporty", { top: "rugby", bottom: "shorts", shoes: "hightops" }],
    ["Stripes", { top: "stripy_coral", bottom: "shorts_denim", shoes: "trainers_red" }],
    ["Casual", { top: "polo_navy", bottom: "cargo", shoes: "trainers_black" }],
    ["Rainy day", { top: "jacket_navy", bottom: "jeans", shoes: "wellies" }],
    ["Footballer", { top: "football", bottom: "shorts", shoes: "trainers" }],
    ["Scientist", { top: "lab", bottom: "trousers_grey", shoes: "school" }],
    ["Explorer", { top: "puffer", bottom: "cargo", shoes: "boots" }],
    ["Superhero", { top: "cape", bottom: "trousers", shoes: "boots_black" }],
    ["Astronaut", { top: "space", bottom: "trousers_grey", shoes: "boots_black" }],
    ["Boss mode", { top: "boss", bottom: "boss", shoes: "gold", hat: "boss", gadget: "goldshades", pet: "goose" }]
  ];

  function outfitOwned(o) { return Object.keys(o).every(function (k) { return typeof o[k] === "number" || owns(k, o[k]); }); }
  function outfitOn(o) { return Object.keys(o).every(function (k) { return look[k] === o[k]; }); }
  var FEATS = { freckles: "Freckles", cheeks: "Rosy cheeks", aid: "Hearing aid" };
  var ICON = {
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/>',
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
  function trying() {
    var t = [];
    Object.keys(CAT.items).forEach(function (k) { var id = look[k]; if (!owns(k, id)) t.push([k, id, info(k, id)]); });
    return t;
  }
  // a small "+10 Brittcoins" / "-120 Brittcoins" by the Brittcoins counter in the corner
  var lastCoins = null;
  function xpDelta(n) {
    var f = $("cc-xpfloat"), wasHidden = f.hidden, d = document.createElement("span");
    d.className = "cc-delta " + (n > 0 ? "plus" : "minus"); d.setAttribute("aria-hidden", "true");
    d.innerHTML = (n > 0 ? "+" : "\u2212") + Math.abs(n).toLocaleString("en-GB") + " " + A.coin();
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

  // ---- the page frame --------------------------------------------------------------
  root.innerHTML =
    '<div class="cc-head"><div><h1>Your character</h1><p class="lede">Start with your head, then your body and accessories. Earn Brittcoins by learning and spend them in the Extras shop.</p>' +
    '</div>' +
    '<div class="cc-xp" id="cc-xpbox">'+ A.coin("cc-coin") + '<span><b id="cc-xp">0</b> Brittcoins to spend</span></div></div>' +
    '<div class="cc-note" id="cc-signin" hidden>You can try everything here, but you need to <a href="/account/">sign in</a> to save your character and earn Brittcoins.</div>' +
    '<div class="cc-gift" id="cc-gift" hidden>' + ico("gift") + '<div><b id="cc-gift-t"></b><div class="muted">Your teacher sent you something.</div></div><button type="button" class="btn" id="cc-open">Open it</button></div>' +
    '<nav class="toc cc-toc" aria-label="On this page"><p class="toc-h">On this page</p><ol>' +
    [["maker", "Make your character"], ["extras", "Extras shop"], ["badges", "Badges"], ["earn", "Ways to earn Brittcoins"], ["cc-teacher", "Give a badge"]].map(function (x) {
      return '<li' + (x[0] === "cc-teacher" ? ' id="cc-teachlink" hidden' : "") + '><a href="#' + x[0] + '"><span>' + x[1] + "</span></a></li>";
    }).join("") + "</ol></nav>" +
    '<div class="cc-main" id="maker"><section class="cc-card cc-stagecard" aria-label="Your character">' +
    '<div class="cc-stage"><svg id="cc-big" role="img" aria-label="Your character" shape-rendering="crispEdges"></svg>' +
    '<button type="button" class="cc-mag" id="cc-zoom" aria-pressed="false">' + ico("zoom") + '<span class="sr">Zoom in on the face</span></button></div>' +
    '<p class="cc-zoomnote" id="cc-zoomnote"></p><p class="cc-nick" id="cc-nick"></p>' +
    '<div class="cc-tryon" id="cc-tryon" hidden></div><p class="cc-msg" id="cc-msg" role="status"></p></section>' +
    '<section class="cc-card" aria-label="Steps"><nav class="cc-steps" id="cc-steps" aria-label="Steps"></nav><div id="cc-panel"></div>' +
    '<div class="cc-stepnav"><button type="button" class="btn ghost" id="cc-back">Back</button><button type="button" class="btn" id="cc-next">Next</button></div></section></div>' +
    '<section class="cc-card" id="extras" aria-label="Extras shop"><h2>Extras shop</h2><p class="muted">Spend your Brittcoins here. Tap something to try it on, then buy it. Once it\'s yours it shows in Accessories (or Body for clothes).</p><div id="cc-shop"></div></section>' +
    '<section class="cc-card" id="badges" aria-label="Badges"><h2>Badges</h2><p class="muted">Earn them for Brittcoin goals, streaks, topics and games. Some unlock special items you can\'t buy. Tap a badge you\'ve earned to pin it next to your name, here and in Bug Hunt lobbies.</p><div id="cc-badges"></div></section>' +
    '<section class="cc-card" id="earn"><h2>Ways to earn Brittcoins</h2><div class="cc-earn" id="cc-earn"></div><p class="muted">Brittcoins are only ever spent, never lost. Nobody else sees how many you have.</p></section>' +
    '<section class="cc-card tzone" id="cc-teacher" hidden><h2>Give a student a badge <span class="tonly">Teacher only</span></h2><p class="muted">Type their nickname exactly as it shows in Bug Hunt. They get the badge and ' + 25 + ' Brittcoins when they open their gift.</p>' +
    '<form class="cc-giftform" id="cc-giftform"><label>Nickname<input id="cc-gnick" autocomplete="off" required maxlength="60" placeholder="For example Pixel Panda 42"></label>' +
    '<label>Badge<select id="cc-gbadge"></select></label><button class="btn" type="submit">Give badge</button></form><p class="cc-msg" id="cc-gmsg" role="status"></p></section>' +
    '<div class="cc-xp cc-xpfloat" id="cc-xpfloat" hidden aria-hidden="true">' + A.coin("cc-coin") + '<span><b id="cc-xp2">0</b></span></div>' +
    '<p class="muted"><a href="/account/">Account settings</a> (nickname, sign out, delete account)</p>';

  // ---- the character -----------------------------------------------------------------
  function renderStage() {
    var v = zoomIn;
    var b = $("cc-big"); b.setAttribute("viewBox", A.view(v ? A.CROP.head : A.CROP.full)); b.innerHTML = A.draw(look);
    $("cc-zoom").setAttribute("aria-pressed", v); $("cc-zoom").title = v ? "Show the whole body" : "Zoom in on the face";
    $("cc-zoom").querySelector("span").textContent = $("cc-zoom").title;
    $("cc-zoomnote").textContent = v ? "Zoomed in on your face" : "";
    var pb = signed && user.pin && badge(user.pin);
    $("cc-nick").innerHTML = (signed ? '<span' + (earned("star") ? ' class="cc-gold"' : "") + ">" + esc(user.nick) + "</span>" : "Your character") +
      (pb ? '<span class="cc-pinned" title="' + esc(pb.name) + '">' + badgeSVG(pb, false) + "</span>" : "");
    $("cc-xp").textContent = $("cc-xp2").textContent = coins().toLocaleString("en-GB");
    if (signed) { if (lastCoins !== null && coins() !== lastCoins) xpDelta(coins() - lastCoins); lastCoins = coins(); }
    $("cc-xpbox").hidden = !signed;
    $("cc-signin").hidden = signed;
    var t = trying(), box = $("cc-tryon");
    if (!t.length) { box.hidden = true; return; }
    var buyable = t.filter(function (x) { return x[2][2] > 0; }), locked = t.filter(function (x) { return !(x[2][2] > 0); });
    var cost = buyable.reduce(function (a, x) { return a + x[2][2]; }, 0);
    var h = "<div><b>Trying on:</b> " + t.map(function (x) { return esc(x[2][1]); }).join(", ") + "</div>";
    if (locked.length) h += "<div>" + locked.map(function (x) { return esc(x[2][1]) + (x[2][3] === "staff" ? " is for teachers only" : " needs the " + esc((badge(x[2][3]) || {}).name || "") + " badge"); }).join(". ") + ".</div>";
    h += '<div class="cc-row">';
    if (!locked.length && signed) h += cost <= coins() ? '<button type="button" class="btn" id="cc-buy">Buy for ' + cost + " Brittcoins</button>" : "<span>You need <b>" + (cost - coins()) + " more Brittcoins</b> for this.</span>";
    h += '<button type="button" class="btn ghost" id="cc-putback">Put back</button></div>';
    box.innerHTML = h; box.hidden = false;
    var by = $("cc-buy");
    if (by) by.onclick = function () {
      if (busy) return; busy = true;
      var chain = Promise.resolve({});
      buyable.forEach(function (x) { chain = chain.then(function (r) { return r.error ? r : A.call("POST", "/buy", { key: x[0], id: x[1] }); }); });
      chain.then(function (r) { busy = false; if (r.error) say(apiError(r)); else { user = r.user; say("Bought! You have " + coins() + " Brittcoins left."); } all(); },
                 function () { busy = false; say(apiError({})); });
    };
    $("cc-putback").onclick = function () { t.forEach(function (x) { look[x[0]] = saved[x[0]]; }); all(); };
  }
  function renderSteps() {
    $("cc-steps").innerHTML = STEPS.map(function (s, i) {
      return '<button type="button" class="cc-step' + (i < step ? " done" : "") + '"' + (i === step ? ' aria-current="step"' : "") + ' data-i="' + i + '"><span class="n">' + (i + 1) + "</span>" + s.name + "</button>";
    }).join("");
    $("cc-steps").querySelectorAll(".cc-step").forEach(function (b) { b.onclick = function () { go(+b.getAttribute("data-i")); }; });
    root.classList.toggle("cc-free", !setup());
    $("cc-back").style.visibility = step ? "visible" : "hidden";
    $("cc-next").textContent = step < STEPS.length - 1 ? "Next: " + STEPS[step + 1].name : "Save my character";
  }
  function tag(key, id, p, own) {
    var it = info(key, id);
    if (it[3] === "staff") return '<span class="cc-unl tonly">Teacher only</span>';
    if (it[3] && !own && !(p > 0)) return '<span class="cc-unl">Badge: ' + esc(badge(it[3]).name) + "</span>";
    if (own) return '<span class="cc-own">' + (p || it[3] ? "Yours" : "Free") + "</span>";
    return '<span class="cc-price">' + A.coin() + p.toLocaleString("en-GB") + "</span>";
  }
  function renderPanel() {
    var S = STEPS[step], h = '<div class="cc-stephead"><div><h2>' + (setup() ? step + 1 + ". " : "") + S.name + "</h2><p>" + S.intro + "</p></div>" +
      '<button type="button" class="btn ghost" id="cc-rand">' + ico("shuffle") + "Surprise me</button></div>";
    var clean = (S.view === "head" || S.k === "pets") ? { hat: "none", gadget: "none" } : {};
    S.groups.forEach(function (g) {
      var label = g[0], key = g[1], kind = g[2], extra = g[3];
      h += '<div class="cc-group"><h3>' + label + "</h3>";
      if (kind === "outfit") {
        h += '<div class="cc-tiles">' + OUTFITS.filter(function (o) { return outfitOwned(o[1]); }).map(function (o) {
          return '<button type="button" class="cc-tile" aria-pressed="' + outfitOn(o[1]) + '" data-o="' + esc(o[0]) + '">' + A.svg(A.CROP.body, Object.assign({}, look, o[1])) +
            "<span>" + esc(o[0]) + "</span>" + (o[1].top === "boss" ? '<span class="cc-unl tonly">Teacher only</span>' : "") + "</button>";
        }).join("") + "</div>";
      } else if (kind === "sw") {
        h += '<div class="cc-sws">' + extra.map(function (c, i) {
          return '<button type="button" class="cc-sw" style="background:' + c + '" aria-label="' + label + " " + (i + 1) + '" aria-pressed="' + (look[key] === i) + '" data-k="' + key + '" data-v="' + i + '"></button>';
        }).join("") + "</div>";
      } else {
        var list = kind === "multi" ? CAT.feats.map(function (f) { return [f, FEATS[f] || f, 0]; }) : CAT.items[key].filter(function (it) { return inSteps(key, it); });
        h += '<div class="cc-tiles">' + list.map(function (it) {
          var id = it[0], on = kind === "multi" ? look.feat.indexOf(id) >= 0 : look[key] === id;
          var s = Object.assign({}, look, clean); s[key] = kind === "multi" ? [id] : id;
          var own = kind === "multi" || owns(key, id);
          return '<button type="button" class="cc-tile" aria-pressed="' + on + '" data-k="' + key + '" data-v="' + id + '"' + (kind === "multi" ? ' data-m="1"' : "") + ">" +
            A.svg(A.CROP[extra], s) + "<span>" + esc(it[1]) + "</span>" + (kind === "multi" ? '<span class="cc-own">Free</span>' : tag(key, id, it[2], own)) + "</button>";
        }).join("") + "</div>";
      }
      h += "</div>";
    });
    $("cc-panel").innerHTML = h;
    $("cc-rand").onclick = function () { if (window.confirm("Surprise me: swap this step for a random look? You can press Surprise me again, or change it back yourself.")) surprise(); };
    $("cc-panel").querySelectorAll("[data-o]").forEach(function (b) {
      b.onclick = function () { var o = OUTFITS.filter(function (x) { return x[0] === b.getAttribute("data-o"); })[0]; Object.assign(look, o[1]); zoomIn = false; all(); };
    });
    $("cc-panel").querySelectorAll("[data-k]").forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-k"), v = b.getAttribute("data-v");
        if (b.getAttribute("data-m")) { look.feat = look.feat.indexOf(v) >= 0 ? look.feat.filter(function (x) { return x !== v; }) : look.feat.concat(v); }
        else look[k] = b.classList.contains("cc-sw") ? +v : v;
        all();
      };
    });
  }
  function renderShop() {
    var h = "";
    SHOP.forEach(function (g) {
      var key = g[1], list = CAT.items[key].filter(function (it) { return it[2] > 0; }).sort(function (a, b) { return a[2] - b[2]; });
      h += '<div class="cc-group"><h3>' + g[0] + '</h3><div class="cc-tiles">' + list.map(function (it) {
        var s = Object.assign({}, look); s[key] = it[0]; if (key !== "hat") s.hat = "none"; if (key !== "gadget") s.gadget = "none";
        var own = owns(key, it[0]), short = signed && !own ? it[2] - coins() : 0;
        return '<div class="cc-item"><button type="button" class="cc-tile" aria-pressed="' + (look[key] === it[0]) + '" data-sk="' + key + '" data-v="' + it[0] + '">' +
          A.svg(A.CROP[g[2]], s) + "<span>" + esc(it[1]) + "</span>" + tag(key, it[0], it[2], own) + "</button>" +
          (own ? '<button type="button" class="cc-buy1 own" data-wk="' + key + '" data-v="' + it[0] + '">Wear</button>'
               : '<button type="button" class="cc-buy1" data-bk="' + key + '" data-v="' + it[0] + '"' + (short > 0 ? ' aria-disabled="true" title="You need ' + short + ' more Brittcoins"' : "") + ">Buy</button>") + "</div>";
      }).join("") + "</div></div>";
    });
    $("cc-shop").innerHTML = h;
    $("cc-shop").querySelectorAll("[data-wk]").forEach(function (b) {
      b.onclick = function () { look[b.getAttribute("data-wk")] = b.getAttribute("data-v"); zoomIn = false; all(); };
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
          user = r.user; look[key] = id; zoomIn = false; all();
          A.toast("<b>You bought " + esc(it[1]) + "!</b> " + coins().toLocaleString("en-GB") + " Brittcoins left");
        }, function () { busy = false; say(apiError({})); });
      };
    });
    $("cc-shop").querySelectorAll("[data-sk]").forEach(function (b) {
      b.onclick = function () {
        look[b.getAttribute("data-sk")] = b.getAttribute("data-v"); zoomIn = false; all();
        if (window.innerWidth < 820) $("cc-big").scrollIntoView({ behavior: "smooth", block: "center" });
      };
    });
  }
  // First time: Head, Body, Accessories as steps, then Save. After that every change saves itself.
  function setup() { return !(signed && user && user.look); }
  function all() { renderStage(); renderPanel(); renderShop(); autosave(); }
  var saveT, saving = false, again = false;
  function autosave() {
    if (setup() || JSON.stringify(look) === JSON.stringify(saved) || trying().length) return;
    clearTimeout(saveT); saveT = setTimeout(saveNow, 700);
  }
  function saveNow(done) {
    if (saving) { again = true; return; }
    saving = true; var sent = clone(look), first = setup();
    A.call("POST", "/look", { look: sent }).then(function (r) {
      saving = false;
      if (r.error) { say(apiError(r)); return; }
      user = r.user; saved = sent;
      if (first) { renderSteps(); say("Saved! From now on, anything you tap is saved straight away."); } else say("Saved");
      renderBadges(); if (again) { again = false; autosave(); }
    }, function () { saving = false; say(apiError({})); });
  }
  function go(i) { step = Math.max(0, Math.min(STEPS.length - 1, i)); renderSteps(); all(); }
  $("cc-zoom").onclick = function () { zoomIn = !zoomIn; renderStage(); };
  $("cc-back").onclick = function () { go(step - 1); };
  $("cc-next").onclick = function () {
    if (step < STEPS.length - 1) { go(step + 1); window.scrollTo({ top: root.offsetTop, behavior: "smooth" }); return; }
    if (!signed) { say("Sign in to save your character."); return; }
    if (trying().length) { say("Buy or put back the things you are trying on first."); return; }
    saveNow();
  };
  function surprise() {
    var S = STEPS[step];
    S.groups.forEach(function (g) {
      var key = g[1], kind = g[2];
      if (kind === "sw") look[key] = Math.floor(Math.random() * g[3].length);
      else if (kind === "outfit") return;
      else if (kind === "multi") look.feat = CAT.feats.filter(function () { return Math.random() < 0.3; });
      else { var mine = CAT.items[key].filter(function (x) { return owns(key, x[0]); }); look[key] = mine[Math.floor(Math.random() * mine.length)][0]; }
    });
    all(); say("A new " + S.name.toLowerCase() + ", using things you already have.");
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
  renderSteps(); all(); renderBadges();
  if (location.hash.length > 1 && $(location.hash.slice(1))) setTimeout(function () { $(location.hash.slice(1)).scrollIntoView(); }, 50);
})();
