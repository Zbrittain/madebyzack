/* Pin Point: everyone is dropped into the same Google Street View spot and drops a pin on a map
   where they think it is. Closer pins score more (up to 5000 a round).
   game.js runs joining, the lobby and polling, then hands each state to
   MBZ_PIN.student(s, H) or MBZ_PIN.host(s, H). The server is backend/api/geo.mjs.
   The teacher's browser picks the random places when the game is made (findPlaces).

   Google Maps needs a browser key (GitHub variable GOOGLE_MAPS_KEY, put in the page by build.py
   as MBZ_GAME.mapsKey). Google charges per Street View viewer made, not per place shown, so each
   browser makes ONE viewer and ONE map and reuses them for every round and every game. */
(function () {
  var CFG = window.MBZ_GAME || {};

  // ---- the maps a teacher can pick -----------------------------------------------------------
  // Boxes are [south, west, north, east, weight]: a random point in a box (bigger weight, picked
  // more often), then the nearest Google Street View within `radius` metres.
  var MAPS = {
    world: { name: "The world", tip: "Anywhere with Street View, from Brazil to Japan.", view: [20, 10, 1], radius: 50000, apart: 300, boxes: [
      [50.0, -5.5, 55.8, 1.7, 3], [51.6, -10.0, 55.2, -6.0, 1], [43.3, -1.5, 50.9, 7.5, 4], [36.8, -8.8, 43.4, 3.0, 4], [37.0, -9.3, 42.0, -7.0, 1],
      [43.5, 7.5, 46.5, 13.5, 2], [38.0, 13.5, 42.5, 17.0, 1.5], [47.6, 6.2, 54.8, 14.8, 3], [49.5, 14.5, 54.5, 23.8, 2], [55.5, 12.5, 63.5, 19.0, 2],
      [58.0, 5.5, 63.0, 11.0, 1], [60.2, 21.5, 65.0, 30.0, 1.5], [46.5, 12.0, 50.8, 22.5, 2], [42.0, 22.5, 47.5, 28.0, 2], [37.5, 20.8, 41.0, 25.0, 1],
      [37.0, 27.0, 41.0, 40.0, 2.5], [52.0, 30.0, 58.0, 50.0, 3], [33.0, -120.0, 42.0, -104.0, 4], [30.0, -104.0, 41.0, -90.0, 5], [32.0, -90.0, 42.0, -77.0, 4],
      [41.0, -90.0, 46.0, -70.0, 3], [42.0, -124.0, 48.5, -111.0, 2], [43.5, -80.0, 47.0, -71.0, 1.5], [49.0, -123.0, 52.0, -97.0, 1.5], [17.0, -104.0, 25.0, -97.0, 2],
      [-30.0, -55.0, -8.0, -35.0, 5], [-40.0, -68.0, -27.0, -58.0, 2.5], [-42.0, -73.0, -30.0, -70.0, 1], [2.0, -77.0, 10.0, -73.0, 1], [-15.0, -77.0, -6.0, -75.0, 1],
      [-34.0, 18.0, -25.0, 32.0, 3], [-4.0, 34.5, 1.0, 40.0, 0.8], [5.0, -3.0, 10.0, 1.0, 0.6], [12.5, -17.0, 16.0, -12.0, 0.5], [-25.0, 22.0, -18.0, 28.0, 0.5],
      [10.0, 72.0, 29.0, 88.0, 3], [7.0, 98.0, 19.0, 105.0, 2], [1.5, 100.0, 6.5, 104.0, 1], [-8.5, 105.0, -6.0, 114.0, 1.5], [7.0, 120.0, 18.0, 126.0, 1.5],
      [33.0, 130.0, 40.0, 141.0, 3.5], [40.0, 139.5, 44.0, 145.0, 1], [34.5, 126.3, 38.0, 129.3, 1.5], [22.0, 120.0, 25.0, 121.8, 0.6], [44.0, 95.0, 50.0, 115.0, 0.6],
      [-38.5, 140.0, -28.0, 153.0, 3], [-35.0, 115.0, -30.0, 119.0, 1], [-28.0, 145.0, -18.0, 153.0, 1.5], [-46.5, 167.0, -35.0, 178.5, 1.5]] },
    europe: { name: "Europe", tip: "Villages, motorways and mountains across Europe.", view: [52, 14, 3], radius: 30000, apart: 120, boxes: [
      [50.0, -5.5, 55.8, 1.7, 3], [51.6, -10.0, 55.2, -6.0, 1], [43.3, -1.5, 50.9, 7.5, 4], [36.8, -8.8, 43.4, 3.0, 4], [37.0, -9.3, 42.0, -7.0, 1],
      [43.5, 7.5, 46.5, 13.5, 2], [38.0, 13.5, 42.5, 17.0, 1.5], [47.6, 6.2, 54.8, 14.8, 3], [49.5, 14.5, 54.5, 23.8, 2], [55.5, 12.5, 63.5, 19.0, 2],
      [58.0, 5.5, 63.0, 11.0, 1], [60.2, 21.5, 65.0, 30.0, 1.5], [46.5, 12.0, 50.8, 22.5, 2], [42.0, 22.5, 47.5, 28.0, 2], [37.5, 20.8, 41.0, 25.0, 1],
      [50.5, 3.0, 53.5, 7.0, 1.5], [46.0, 6.0, 47.8, 10.5, 1], [54.6, 8.0, 57.7, 12.5, 1], [54.0, 21.0, 59.5, 28.0, 1.2], [42.5, 13.5, 46.5, 22.5, 1.5],
      [46.5, 23.0, 51.5, 38.0, 2], [63.5, -23.0, 66.5, -14.0, 0.6]] },
    uk: { name: "UK and Ireland", tip: "Towns, lanes and coasts close to home.", view: [54.6, -4.2, 5], radius: 8000, apart: 25, allow: ["GB", "IE", "IM", "JE", "GG"], boxes: [
      [50.2, -5.5, 53.5, 1.7, 5], [53.5, -3.5, 55.8, -0.2, 2], [51.4, -5.2, 53.4, -2.7, 1.2], [55.0, -6.0, 58.6, -2.0, 2], [54.1, -8.0, 55.2, -5.5, 0.6], [51.6, -10.0, 55.2, -6.0, 1.5]] },
    usa: { name: "USA", tip: "Deserts, small towns and highways across the States.", view: [39, -97, 3], radius: 40000, apart: 150, allow: ["US"], boxes: [
      [33.0, -120.0, 42.0, -104.0, 4], [30.0, -104.0, 41.0, -90.0, 5], [32.0, -90.0, 42.0, -77.0, 4], [41.0, -90.0, 46.0, -70.0, 3], [42.0, -124.0, 48.5, -111.0, 2],
      [19.5, -158.3, 21.7, -155.0, 0.2]] },
    cities: { name: "Big cities", tip: "Streets in famous cities around the world. Easier!", view: [20, 10, 1], radius: 800, apart: 0, boxes: [] }
  };
  var CITIES = [["London", 51.5074, -0.1278], ["Paris", 48.8566, 2.3522], ["New York", 40.758, -73.9855], ["Tokyo", 35.6812, 139.7671], ["Sydney", -33.8688, 151.2093],
    ["Rome", 41.9028, 12.4964], ["Berlin", 52.52, 13.405], ["Madrid", 40.4168, -3.7038], ["Barcelona", 41.3874, 2.1686], ["Amsterdam", 52.3676, 4.9041],
    ["Istanbul", 41.0082, 28.9784], ["Moscow", 55.7558, 37.6173], ["Dubai", 25.2048, 55.2708], ["Singapore", 1.3521, 103.8198], ["Hong Kong", 22.3193, 114.1694],
    ["Seoul", 37.5665, 126.978], ["Bangkok", 13.7563, 100.5018], ["Mumbai", 19.076, 72.8777], ["Delhi", 28.6139, 77.209], ["Cape Town", -33.9249, 18.4241],
    ["Johannesburg", -26.2041, 28.0473], ["Nairobi", -1.2921, 36.8219], ["Rio de Janeiro", -22.9068, -43.1729], ["São Paulo", -23.5505, -46.6333], ["Buenos Aires", -34.6037, -58.3816],
    ["Mexico City", 19.4326, -99.1332], ["Los Angeles", 34.0522, -118.2437], ["San Francisco", 37.7749, -122.4194], ["Chicago", 41.8781, -87.6298], ["Toronto", 43.6532, -79.3832],
    ["Vancouver", 49.2827, -123.1207], ["Lima", -12.0464, -77.0428], ["Santiago", -33.4489, -70.6693], ["Bogotá", 4.711, -74.0721], ["Melbourne", -37.8136, 144.9631],
    ["Auckland", -36.8485, 174.7633], ["Edinburgh", 55.9533, -3.1883], ["Dublin", 53.3498, -6.2603], ["Lisbon", 38.7223, -9.1393], ["Prague", 50.0755, 14.4378],
    ["Vienna", 48.2082, 16.3738], ["Stockholm", 59.3293, 18.0686], ["Copenhagen", 55.6761, 12.5683], ["Athens", 37.9838, 23.7275], ["Kyoto", 35.0116, 135.7681],
    ["Osaka", 34.6937, 135.5023], ["Taipei", 25.033, 121.5654], ["Kuala Lumpur", 3.139, 101.6869], ["Jakarta", -6.2088, 106.8456], ["Manila", 14.5995, 120.9842]];

  // ---- loading Google Maps (only when Pin Point is used) ----------------------------------------
  var loading = null, authFail = false;
  function hasKey() { return !!CFG.mapsKey; }
  function loadMaps() {
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      if (!CFG.mapsKey) { rej(new Error("maps_key")); return; }
      window.gm_authFailure = function () { authFail = true; var c = G.stage && G.stage.querySelector(".pp-card"); if (c) { c.hidden = false; c.innerHTML = "<b>Google Maps isn't working on this site yet.</b> Ask your teacher."; } };
      window.__mbzMaps = function () {
        var g = window.google.maps;
        Promise.all(["maps", "streetView", "marker", "geocoding"].map(function (l) { return g.importLibrary ? g.importLibrary(l).catch(function () {}) : null; }))
          .then(function () { res(g); });
      };
      var s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(CFG.mapsKey) + "&v=weekly&loading=async&language=en&region=GB&callback=__mbzMaps";
      s.async = true;
      s.onerror = function () { loading = null; rej(new Error("maps_load")); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // ---- finding random places (teacher's browser, when the game is made) -------------------------
  function km(a, b) {
    var R = 6371, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.pow(Math.sin(dLng / 2), 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function pick(id, used) {
    var m = MAPS[id];
    if (id === "cities") {
      var pool = CITIES.filter(function (c) { return !used[c[0]]; });
      if (!pool.length) pool = CITIES;
      var c = pool[Math.floor(Math.random() * pool.length)], a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * 4;
      used[c[0]] = 1;
      var lat = c[1] + (r / 111) * Math.cos(a);
      return { loc: { lat: lat, lng: c[2] + (r / (111 * Math.cos(lat * Math.PI / 180))) * Math.sin(a) }, radius: m.radius, city: c[0] };
    }
    var total = m.boxes.reduce(function (t, b) { return t + b[4]; }, 0), x = Math.random() * total, box = m.boxes[0];
    for (var i = 0; i < m.boxes.length; i++) { x -= m.boxes[i][4]; if (x <= 0) { box = m.boxes[i]; break; } }
    return { loc: { lat: box[0] + Math.random() * (box[2] - box[0]), lng: box[1] + Math.random() * (box[3] - box[1]) }, radius: m.radius };
  }
  // { name: "Kendal, England", hint: "Cumbria, England" }. The hint is the country, or the county (UK map) or
  // state (USA map), shown if the teacher presses Give a hint. false: outside the map's countries (e.g. Mexico on the USA map).
  var geoOff = false;
  function nameOf(gm, geocoder, p, id) {
    if (!geocoder || geoOff) return Promise.resolve({ name: "", hint: "" });
    return geocoder.geocode({ location: { lat: p.lat, lng: p.lng } }).then(function (r) {
      var comps = {};
      (r.results || []).forEach(function (res) { (res.address_components || []).forEach(function (c) { c.types.forEach(function (t) { if (!comps[t]) comps[t] = c; }); }); });
      var country = comps.country, cc = country ? country.short_name : "", allow = MAPS[id].allow;
      if (allow && cc && allow.indexOf(cc) < 0) return false;
      var town = comps.locality || comps.postal_town || comps.administrative_area_level_3 || comps.administrative_area_level_2, region = comps.administrative_area_level_1;
      var parts = [];
      if (town) parts.push(town.long_name);
      if (region && ["US", "GB", "CA", "AU"].indexOf(cc) >= 0) parts.push(region.long_name);
      if (country && cc !== "GB") parts.push(country.long_name);
      var hint = country ? country.long_name : "";
      if (id === "usa" && region) hint = region.long_name;
      if (id === "uk" && cc === "GB" && region) hint = (comps.administrative_area_level_2 ? comps.administrative_area_level_2.long_name + ", " : "") + region.long_name;
      return { name: parts.filter(function (x, i) { return parts.indexOf(x) === i; }).join(", "), hint: hint };
    }).catch(function (e) { if (e && /DENIED/.test(String(e.code || e.message || e))) geoOff = true; return { name: "", hint: "" }; });
  }
  // A few more places than rounds, so the teacher can swap one that's no good
  function findPlaces(id, rounds, progress) {
    if (!MAPS[id]) id = "world";
    return loadMaps().then(function (gm) {
      if (authFail) throw new Error("maps_auth");
      var want = Math.min(30, rounds + 3), m = MAPS[id], got = [], tries = 0, busy = 0, maxTries = 80 + want * 30, used = {}, finished = false;
      var sv = new gm.StreetViewService(), geocoder = gm.Geocoder ? new gm.Geocoder() : null;
      var src = gm.StreetViewSource && gm.StreetViewSource.GOOGLE ? { sources: [gm.StreetViewSource.GOOGLE] } : { source: "outdoor" };
      var tooNear = function (p) { return got.some(function (q) { return q.pano === p.pano || (m.apart && km(p, q) < m.apart); }); };
      return new Promise(function (res, rej) {
        function finish() {
          if (finished) return; finished = true;
          if (authFail) rej(new Error("maps_auth"));
          else if (got.length >= rounds) res(got.slice(0, want));
          else rej(new Error("maps_none"));
        }
        function one() {
          if (finished) return;
          if (got.length >= want || tries >= maxTries || authFail) { if (!busy) finish(); return; }
          tries++; busy++;
          var pt = pick(id, used);
          sv.getPanorama(Object.assign({ location: pt.loc, radius: pt.radius, preference: gm.StreetViewPreference ? gm.StreetViewPreference.NEAREST : "nearest" }, src)).then(function (r) {
            var loc = r && r.data && r.data.location;
            if (!loc || !loc.pano || !loc.latLng) return;
            var p = { lat: loc.latLng.lat(), lng: loc.latLng.lng(), pano: loc.pano, h: Math.floor(Math.random() * 360), name: pt.city || "" };
            if (tooNear(p)) return;
            return nameOf(gm, geocoder, p, id).then(function (n) {
              if (n === false || tooNear(p) || got.length >= want) return;
              if (n.name) p.name = n.name;
              p.hint = n.hint || "";
              got.push(p);
              if (progress) progress("Finding places in " + m.name + ": " + Math.min(got.length, rounds) + " of " + rounds);
            });
          }).catch(function () {}).then(function () { busy--; one(); });
        }
        for (var i = 0; i < 6; i++) one();
      });
    });
  }

  // ---- the stage: one Street View viewer and one map, kept for the whole visit -------------------
  var G = { liveOn: (function () { try { return localStorage.getItem("mbz-pp-live") !== "0"; } catch (e) { return true; } })(), liveSeen: {}, key: "", stage: null, sv: null, map: null, gm: null, marks: [], lines: [], mine: null, sent: {}, clock: null, s: null, H: null, role: "", startPano: null, offset: 0 };
  var PIN_SVG = function (fill) {
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46"><path d="M17 44C17 44 3 27 3 16a14 14 0 0 1 28 0c0 11-14 28-14 28z" fill="' + fill + '" stroke="#ffffff" stroke-width="3"/><circle cx="17" cy="16" r="5.5" fill="#ffffff"/></svg>');
  };
  var FLAG_SVG = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="46" viewBox="0 0 40 46"><path d="M8 44V4" stroke="#1b2440" stroke-width="4" stroke-linecap="round"/><path d="M8 5h26l-6 8 6 8H8z" fill="#2fbf71" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/></svg>');
  function ICON(name) {
    var p = { home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>', big: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', pin: '<path d="M12 21s-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
              swap: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>', bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', link: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' }[name];
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  }
  function stageEl() {
    if (G.stage) return G.stage;
    var d = document.createElement("div");
    d.className = "pp-stage";
    d.innerHTML = '<div class="pp-sv" role="img" aria-label="Street View. Drag to look around."></div>' +
      '<div class="pp-mapbox"><div class="pp-map" aria-label="World map. Click where you think this is."></div>' +
      '<div class="pp-mapbtns"><button type="button" class="gbtn pp-go" disabled>' + ICON("pin") + "Click the map first</button>" +
      '<button type="button" class="gbtn g-ghost g-small pp-bigbtn" aria-pressed="false" aria-label="Bigger map" title="Bigger map">' + ICON("big") + "</button></div></div>" +
      '<button type="button" class="gbtn g-small pp-home">' + ICON("home") + "Back to start</button>" +
      '<div class="pp-card gcard" role="status" hidden></div>' +
      '<div class="pp-hint" role="status" aria-live="polite" hidden></div>' +
      '<p class="pp-loading">Loading Street View...</p>';
    G.stage = d;
    d.querySelector(".pp-bigbtn").onclick = function () { var on = d.classList.toggle("pp-bigmap"); this.setAttribute("aria-pressed", on ? "true" : "false"); };
    d.querySelector(".pp-home").onclick = function () { if (G.sv && G.startPano) { G.sv.setPano(G.startPano.pano); G.sv.setPov({ heading: G.startPano.h, pitch: 0 }); G.sv.setZoom(0); } };
    d.querySelector(".pp-go").onclick = function () { sendGuess(); };
    return d;
  }
  // Put the stage into the page (game.js redraws the page between phases) and make the viewer and map once
  function mount(H, slotSel) {
    var st = stageEl(), slot = H.root.querySelector(slotSel);
    if (slot && st.parentNode !== slot) slot.appendChild(st);
    return loadMaps().then(function (gm) {
      G.gm = gm;
      if (!G.sv) {
        G.sv = new gm.StreetViewPanorama(st.querySelector(".pp-sv"), { addressControl: false, showRoadLabels: false, fullscreenControl: false, motionTracking: false,
          motionTrackingControl: false, enableCloseButton: false, imageDateControl: false, zoomControl: true, panControl: true });
        G.sv.addListener("status_changed", function () { var l = st.querySelector(".pp-loading"); if (l) l.hidden = true; });
      }
      if (!G.map) {
        G.map = new gm.Map(st.querySelector(".pp-map"), { center: { lat: 20, lng: 10 }, zoom: 1, minZoom: 1, streetViewControl: false, mapTypeControl: false,
          fullscreenControl: false, clickableIcons: false, gestureHandling: "greedy", draggableCursor: "crosshair", draggingCursor: "grabbing" });
        G.map.addListener("click", function (ev) { dropPin(ev.latLng); });
      }
      return gm;
    }).catch(function (e) {
      var c = st.querySelector(".pp-card"); c.hidden = false;
      c.innerHTML = e && e.message === "maps_key" ? "<b>Pin Point isn't switched on yet.</b> It needs a Google Maps key." : "<b>Can't load Google Maps.</b> Check the internet connection, then refresh the page.";
      throw e;
    });
  }
  function clearMarks() {
    G.marks.forEach(function (m) { m.setMap(null); }); G.lines.forEach(function (l) { l.setMap(null); });
    G.marks = []; G.lines = []; G.liveSeen = {};
    if (G.mine) { G.mine.setMap(null); G.mine = null; }
  }
  function resetView() {
    var v = MAPS[(G.s && G.s.settings.map) || "world"].view;
    G.map.setCenter({ lat: v[0], lng: v[1] }); G.map.setZoom(v[2]);
  }
  function showPlace(s) {
    G.startPano = { pano: s.place.pano, h: s.place.h };
    var move = s.settings.move !== false;
    G.sv.setOptions({ linksControl: move, clickToGo: move, keyboardShortcuts: move, scrollwheel: true });
    G.sv.setPano(s.place.pano); G.sv.setPov({ heading: s.place.h, pitch: 0 }); G.sv.setZoom(0);
    G.sv.setVisible(true);
  }
  // Pupils: click the map to drop (or move) the pin, then press Guess
  function dropPin(ll) {
    var s = G.s;
    if (!s || (G.role !== "student" && !s.joined) || s.phase !== "guess" || G.sent[s.qi + ":" + s.place.slot] || s.myGuess) return;
    if (!G.mine) G.mine = new G.gm.Marker({ map: G.map, position: ll, icon: { url: PIN_SVG("#ff9f1c"), scaledSize: new G.gm.Size(30, 40), anchor: new G.gm.Point(15, 39) }, title: "Your pin", clickable: false, cursor: "crosshair" });
    else G.mine.setPosition(ll);
    var go = G.stage.querySelector(".pp-go");
    go.disabled = false; go.innerHTML = ICON("pin") + "Guess";
  }
  function sendGuess() {
    var s = G.s, H = G.H;
    if (!s || !G.mine || s.phase !== "guess") return;
    var k = s.qi + ":" + s.place.slot;
    if (G.sent[k]) return;
    G.sent[k] = 1;
    var p = G.mine.getPosition(), go = G.stage.querySelector(".pp-go");
    go.disabled = true; go.textContent = "Pin locked in";
    H.call("/game/guess", { code: H.poll.code, r: s.qi, lat: p.lat(), lng: p.lng() }).then(function (r) {
      if (r._status !== 200 && r.error !== "already_answered") { go.textContent = r.error === "too_late" ? "Too late for that one" : "Couldn't send it. Try again"; if (r.error !== "too_late") { G.sent[k] = 0; go.disabled = false; } }
      else { G.stage.classList.add("pp-locked"); waitCard(s); if (H.refresh) H.refresh(); }
    }).catch(function () { G.sent[k] = 0; go.disabled = false; go.textContent = "Couldn't send it. Try again"; });
  }

  // ---- little helpers -------------------------------------------------------------------------
  function fmtKm(k) {
    if (k == null) return "";
    if (k < 1) return Math.round(k * 1000) + " m";
    if (k < 10) return k.toFixed(1) + " km";
    return Math.round(k).toLocaleString("en-GB") + " km";
  }
  function num(n) { return Math.round(n || 0).toLocaleString("en-GB"); }
  function ordinal(n) { var t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); }
  function timeLeft(s) { return s.endsAt ? Math.max(0, (s.endsAt - (Date.now() + (s.offset || 0))) / 1000) : null; }
  function tick() {
    var s = G.s; if (!s || !G.H) return;
    var t = G.H.root.querySelector("#pp-time"), bar = G.H.root.querySelector("#pp-bar i"), tl = timeLeft(s);
    if (s.phase !== "guess") return;
    if (t) t.textContent = tl == null ? "No time limit" : G.H.mmss(tl) + (G.role === "host" ? "" : " left");
    if (t && t.classList.contains("pp-bigtime")) t.classList.toggle("pp-notime", tl == null);
    if (bar && tl != null) bar.style.width = (100 * tl / s.settings.secs) + "%";
    // Time's nearly up: a pin that's been dropped but not sent goes in anyway
    if ((G.role === "student" || s.joined) && tl != null && tl < 1.2 && G.mine && !s.myGuess) sendGuess();
  }
  // Scroll so the whole game (top bar and Street View) fits on the screen, below the site's menu
  function fit(H) { try { var r = H.root.getBoundingClientRect(); if (document.fullscreenElement) H.root.scrollTop = 0; else if (Math.abs(r.top) > 4) window.scrollBy({ top: r.top - 4, behavior: "auto" }); } catch (e) {} size(); }
  // The stage fills what's left of the screen below the bars above it (they differ for pupils, the board and full screen)
  function size() {
    var st = G.stage; if (!st || !st.isConnected) return;
    var top = Math.max(0, st.getBoundingClientRect().top), below = G.role === "host" ? 24 : 56;
    st.style.height = Math.max(320, Math.round(window.innerHeight - top - below)) + "px";
  }
  window.addEventListener("resize", size);
  document.addEventListener("fullscreenchange", function () { setTimeout(function () { if (G.H) fit(G.H); }, 60); });
  // The teacher's hint pops up over Street View, then stays as a small label for the rest of the round
  function showHint(s, H) {
    var el = G.stage.querySelector(".pp-hint"), k = s.place && s.place.slot + ":" + s.hint;
    if (!s.hint || s.phase !== "guess") { el.hidden = true; G.hintKey = ""; return; }
    if (G.hintKey === k) return;
    G.hintKey = k; el.hidden = false;
    el.innerHTML = '<span class="pp-hint-lbl">' + ICON("bulb") + "Hint</span>This place is in <b>" + H.esc(s.hint) + "</b>";
    el.classList.remove("pp-hint-pop"); void el.offsetWidth; el.classList.add("pp-hint-pop");
  }
  function startClock() { clearInterval(G.clock); G.clock = setInterval(tick, 250); tick(); }
  function art() {
    return '<svg class="pp-art" viewBox="0 0 200 160" role="img" aria-label="A globe with a map pin">' +
      '<circle cx="92" cy="90" r="58" fill="none" stroke="currentColor" stroke-width="6"/>' +
      '<ellipse cx="92" cy="90" rx="26" ry="58" fill="none" stroke="currentColor" stroke-width="4" opacity=".7"/>' +
      '<path d="M36 72h112M36 108h112" fill="none" stroke="currentColor" stroke-width="4" opacity=".7"/>' +
      '<path d="M146 70s-22-24-22-38a22 22 0 0 1 44 0c0 14-22 38-22 38z" fill="var(--g-hi,#ffbe3d)" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>' +
      '<circle cx="146" cy="32" r="7" fill="currentColor"/></svg>';
  }
  function head(s, H) {
    var me = s.me || {};
    return '<div class="spread"><span class="pill">Round ' + s.round + " of " + s.rounds + " · " + H.esc(s.settings.mapName) + "</span>" +
      '<span class="pill tabnum" id="pp-time"></span>' +
      '<span class="g-row" style="gap:8px">' + (me.nick ? '<span class="pill tabnum">' + H.face(me) + pts(me.points) + "</span>" : "") +
      (H.root.requestFullscreen ? '<button type="button" class="gbtn g-ghost g-small" id="pp-fs">' + (H.ICO && H.ICO.full ? H.ICO.full : "") + "Full screen</button>" : "") + "</span></div>" +
      (s.settings.secs && s.phase === "guess" ? '<div class="timer" id="pp-bar" aria-hidden="true"><i></i></div>' : "");
  }
  function pts(n) { return num(n) + (n === 1 ? " point" : " points"); }
  function waitCard(s) {
    var c = G.stage.querySelector(".pp-card");
    c.hidden = false;
    c.innerHTML = "<b>Pin locked in.</b> You can keep looking around. " + (s.guessed || 1) + " of " + s.players + " have dropped a pin.";
  }

  // ---- reveal: the real place, everyone's pins and the lines between ------------------------------
  function revealMap(s, host) {
    var gm = G.gm, ans = { lat: s.place.lat, lng: s.place.lng };
    clearMarks();
    var b = new gm.LatLngBounds(); b.extend(ans);
    (s.pins || []).forEach(function (p) {
      var pos = { lat: p.lat, lng: p.lng };
      if (host || p.me || s.pins.length <= 40) {
        G.marks.push(new gm.Marker({ map: G.map, position: pos, title: p.nick + ": " + fmtKm(p.km) + ", " + pts(p.pts),
          icon: p.me ? { url: PIN_SVG("#ff9f1c"), scaledSize: new gm.Size(30, 40), anchor: new gm.Point(15, 39) }
                     : { path: gm.SymbolPath.CIRCLE, scale: 7, fillColor: "#4f7cff", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 },
          zIndex: p.me ? 50 : 10 }));
        G.lines.push(new gm.Polyline({ map: G.map, path: [pos, ans], geodesic: true, strokeColor: p.me ? "#ff9f1c" : "#4f7cff", strokeOpacity: p.me ? 0.95 : 0.45, strokeWeight: p.me ? 3 : 2 }));
        if (host || p.me) b.extend(pos);
      }
    });
    G.marks.push(new gm.Marker({ map: G.map, position: ans, title: s.place.name || "The right place", icon: { url: FLAG_SVG, scaledSize: new gm.Size(36, 42), anchor: new gm.Point(8, 41) }, zIndex: 100 }));
    if (b.getNorthEast().equals(b.getSouthWest())) { G.map.setCenter(ans); G.map.setZoom(s.settings.map === "uk" ? 8 : 5); }
    else G.map.fitBounds(b, 60);
  }
  function placeName(s, H) { return s.place.name ? H.esc(s.place.name) : "here"; }
  function standings(list, H, n) {
    var place = 0, last = null;
    return '<ol class="g-stand">' + (list || []).slice(0, n).map(function (t, i) {
      if (t.points !== last) { place = i + 1; last = t.points; }
      return "<li" + (place <= 3 ? ' class="g-p' + place + '"' : "") + '><span class="g-pl tabnum">' + ordinal(place) + "</span>" + H.nameHTML(t) + '<span class="g-pts tabnum">' + num(t.points) + "</span></li>"; }).join("") + "</ol>";
  }
  function mapsLink(p) { return "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lng; }

  // =====================================================================================
  // PUPIL
  // =====================================================================================
  function student(s, H) {
    G.s = s; G.H = H; G.role = "student"; G.offset = s.offset || 0;
    if (s.phase === "done") return studentDone(s, H);
    var key = "s" + s.phase + s.qi + ":" + (s.place && s.place.slot);
    var fresh = key !== G.key || !H.root.contains(G.stage);
    if (fresh) {
      G.key = key;
      H.draw(head(s, H) + '<div id="pp-slot"></div>' +
        '<p class="gm g-small" id="pp-help">' + (s.phase === "guess" ? (s.settings.move !== false ? "Drag to look around and click the arrows to move. " : "Drag to look around (moving is off for this game). ") +
          "Then click the map where you think this is, and press Guess. Closer pins score more." : "Look at the board. Your teacher will start the next round.") + "</p>");
    }
    var fs = H.root.querySelector("#pp-fs");
    if (fs) fs.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else H.root.requestFullscreen().catch(function () {}); };
    var st = stageEl();
    mount(H, "#pp-slot").then(function () {
      if (G.s !== s) return;
      var c = st.querySelector(".pp-card");
      size();
      if (s.phase === "guess") {
        if (fresh) {
          st.classList.remove("pp-reveal", "pp-locked", "pp-host"); st.classList.add("pp-play");
          clearMarks(); resetView(); showPlace(s);
          var go = st.querySelector(".pp-go"); go.disabled = true; go.innerHTML = ICON("pin") + "Click the map first";
          c.hidden = true;
          if (s.myGuess) { st.classList.add("pp-locked"); go.textContent = "Pin locked in"; }
          fit(H);
        }
        if (s.myGuess) waitCard(s);
        showHint(s, H);
        startClock();
      } else if (s.phase === "reveal" && fresh) {
        clearInterval(G.clock); showHint(s, H);
        st.classList.remove("pp-play", "pp-locked", "pp-host"); st.classList.add("pp-reveal");
        var t = H.root.querySelector("#pp-time"); if (t) t.textContent = "Round over";
        revealMap(s, false);
        var mine = s.mine || {}, me = s.me || {};
        c.hidden = false;
        c.innerHTML = '<p class="pp-where">It was ' + placeName(s, H) + "</p>" +
          (mine.km == null ? "<p>No pin this time.</p>" : "<p>Your pin was <b>" + fmtKm(mine.km) + "</b> away.</p>") +
          '<p class="pp-pts tabnum">+' + pts(mine.pts) + "</p>" +
          '<p class="gm tabnum">' + num(me.points) + " in total" + (me.place ? " · " + ordinal(me.place) + " of " + me.of : "") + "</p>" +
          (s.top && s.top.length ? '<p class="g-lbl" style="margin-top:8px">Top scores</p>' + standings(s.top, H, 5) : "");
      }
    }).catch(function () {});
  }
  function studentDone(s, H) {
    clearInterval(G.clock); G.key = "";
    H.put("mbz-game", null); H.stopPolling();
    var me = s.me || {}, places = s.places || [];
    try { window.dispatchEvent(new CustomEvent("mbz:game", { detail: { right: places.filter(function (p) { return p.pts >= 2500; }).length, total: places.length, win: false, practice: false } })); } catch (e) {}
    H.draw('<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px">' + art() +
      '<h2 class="g-big">Game over. Well travelled!</h2></div>' +
      '<div class="gcard g-row" style="justify-content:space-around;text-align:center"><div><div class="g-big tabnum">' + num(me.points) + '</div><div class="gm">points</div></div>' +
      (me.place ? '<div><div class="g-big tabnum">' + ordinal(me.place) + '</div><div class="gm">of ' + me.of + "</div></div>" : "") + "</div>" +
      (s.top && s.top.length ? '<div class="gcard"><p class="g-lbl">Top scores</p>' + standings(s.top, H, 3) + "</div>" : "") +
      (places.length ? '<div class="gcard"><p class="g-lbl">The places</p><ol class="pp-list">' + places.map(function (p) {
        return "<li><b>" + H.esc(p.name || "Somewhere") + '</b><span class="gm tabnum">' + (p.km == null ? "no pin" : fmtKm(p.km) + " away") + " · " + pts(p.pts) + "</span></li>"; }).join("") + "</ol></div>" : "") +
      '<div><button class="gbtn" id="again" type="button">Back to start</button></div>');
    H.root.querySelector("#again").onclick = function () { H.back(); };
  }

  // =====================================================================================
  // TEACHER (the board)
  // =====================================================================================
  function host(s, H) {
    G.s = s; G.H = H; G.role = "host"; G.offset = s.offset || 0;
    if (s.phase === "done") return hostDone(s, H);
    var key = "h" + s.phase + s.qi + ":" + (s.place && s.place.slot);
    var fresh = key !== G.key || !H.root.contains(G.stage);
    if (fresh) {
      G.key = key;
      H.draw(H.hostTop(s) + '<div class="pp-hostgrid"><div><div id="pp-slot"></div></div><aside class="pp-side" id="pp-side"></aside></div>');
    }
    side(s, H, fresh);
    var st = stageEl(), play = !!s.joined;
    mount(H, "#pp-slot").then(function () {
      if (G.s !== s) return;
      if (fresh) {
        st.classList.remove("pp-play", "pp-locked", "pp-reveal", "pp-watch", "pp-nolive"); st.classList.add("pp-host");
        st.querySelector(".pp-card").hidden = true;
        if (s.phase === "guess") {
          clearMarks(); resetView(); showPlace(s); startClock(); fit(H);
          // Playing along: the same small pin map as pupils. Watching: Street View next to a live map.
          if (play) {
            st.classList.add("pp-play");
            var go = st.querySelector(".pp-go"); go.disabled = true; go.innerHTML = ICON("pin") + "Click the map first";
            if (s.myGuess) { st.classList.add("pp-locked"); go.textContent = "Pin locked in"; }
          } else st.classList.add("pp-watch");
        } else if (s.phase === "reveal") { clearInterval(G.clock); st.classList.add("pp-reveal"); revealMap(s, true); }
      }
      showHint(s, H); size();
      if (s.phase === "guess" && !play) livePins(s);
      if (s.phase === "guess" && play && s.myGuess) waitCard(s);
    }).catch(function () {});
  }
  // Watching: each pin appears on the live map as it's dropped (names show on hover). "Hide pins" hides the
  // whole map, so pupils looking at the projector can't copy.
  function livePins(s) {
    G.stage.classList.toggle("pp-nolive", !G.liveOn);
    (s.live || []).forEach(function (p) {
      var k = p.nick + "|" + p.lat + "|" + p.lng;
      if (G.liveSeen[k]) return;
      G.liveSeen[k] = 1;
      G.marks.push(new G.gm.Marker({ map: G.map, position: { lat: p.lat, lng: p.lng }, title: p.nick,
        icon: { path: G.gm.SymbolPath.CIRCLE, scale: 7, fillColor: "#4f7cff", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 } }));
    });
  }
  var sideKey = "";
  function side(s, H, fresh) {
    var el = H.root.querySelector("#pp-side"); if (!el) return;
    var names = s.names || [];
    var k = [s.phase, s.qi, s.guessed, s.players, s.spare, G.liveOn, s.joined, s.hint, s.canHint, names.map(function (n) { return n.pid + (n.done ? 1 : 0); }).join()].join("|");
    if (!fresh && k === sideKey) return;
    sideKey = k;
    if (s.phase === "guess") {
      el.innerHTML = '<div class="spread"><span class="pill">Round ' + s.round + " of " + s.rounds + "</span><span class=\"pill\">" + H.esc(s.settings.mapName) + "</span></div>" +
        '<p class="joincode tabnum pp-bigtime" id="pp-time" aria-label="Time left"></p>' +
        (s.settings.secs ? '<div class="timer" id="pp-bar" aria-hidden="true"><i></i></div>' : "") +
        '<p class="g-big tabnum">' + (s.guessed || 0) + " of " + s.players + " pinned</p>" +
        '<div class="g-squad" aria-label="Who has dropped a pin">' + names.map(function (n) {
          return '<span class="g-mate' + (n.done ? " g-done" : " g-wait") + '" title="' + H.esc(n.nick) + '">' + H.face(n) + "</span>"; }).join("") + "</div>" +
        (s.joined ? "" : '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="pp-live" aria-pressed="' + G.liveOn + '">' + ICON("pin") + (G.liveOn ? "Hide the live map" : "Show the live map") + "</button></div>") +
        (s.hint ? '<p class="gcard pp-hintgiven">' + ICON("bulb") + " Hint given: <b>" + H.esc(s.hint) + "</b></p>"
          : '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="pp-hintbtn"' + (s.canHint ? "" : " disabled") + ">" + ICON("bulb") + (s.canHint ? "Give a hint (the country)" : "No hint for this place") + "</button></div>") +
        '<div class="g-row"><button type="button" class="gbtn" id="pp-next">End this round now</button></div>' +
        '<div class="g-row"><button type="button" class="gbtn g-ghost g-small" id="pp-swap"' + (s.spare ? "" : " disabled") + ">" + ICON("swap") + "Different place</button>" +
        '<button type="button" class="gbtn g-ghost g-small" id="pp-end">End game</button></div>' +
        '<p class="gm g-small">' + (s.spare ? "Too dark, blurry or no good? Different place swaps it for everyone (" + s.spare + " spare)." : "No spare places left.") + "</p>";
      tick();
    } else {
      var pins = s.pins || [];
      el.innerHTML = '<div class="spread"><span class="pill">Round ' + s.round + " of " + s.rounds + " · over</span></div>" +
        '<p class="g-lbl" style="margin:0">It was</p><p class="g-big pp-where">' + placeName(s, H) + "</p>" +
        '<p><a class="gm g-small" href="' + mapsLink(s.place) + '" target="_blank" rel="noopener">' + ICON("link") + " Open it in Google Maps</a></p>" +
        (pins.length ? '<div class="gcard"><p class="g-lbl">Closest pins this round</p><ol class="pp-list">' + pins.slice(0, 8).map(function (p) {
          return "<li>" + H.nameHTML(p) + '<span class="gm tabnum">' + fmtKm(p.km) + " · " + num(p.pts) + "</span></li>"; }).join("") + "</ol></div>"
          : '<p class="gcard">Nobody dropped a pin this round.</p>') +
        (s.settings.board ? '<div class="gcard"><p class="g-lbl">Scores so far</p>' + standings(s.top, H, 5) + "</div>" : "") +
        '<div class="g-row"><button type="button" class="gbtn" id="pp-next">' + (s.round >= s.rounds || !s.spare ? "See the results" : "Next round") + "</button>" +
        '<button type="button" class="gbtn g-ghost g-small" id="pp-end">End game</button></div>';
    }
    var nx = el.querySelector("#pp-next");
    if (nx) nx.onclick = function () { nx.disabled = true; H.act("/game/next").then(function () { H.refresh(); }); };
    var lv = el.querySelector("#pp-live");
    if (lv) lv.onclick = function () { G.liveOn = !G.liveOn; try { localStorage.setItem("mbz-pp-live", G.liveOn ? "1" : "0"); } catch (e) {} side(s, H, true); livePins(s); };
    var hb = el.querySelector("#pp-hintbtn");
    if (hb) hb.onclick = function () { hb.disabled = true; H.act("/game/hint").then(function () { H.refresh(); }); };
    var sw = el.querySelector("#pp-swap");
    if (sw) sw.onclick = function () { sw.disabled = true; H.act("/game/swap").then(function () { H.refresh(); }); };
    var end = el.querySelector("#pp-end");
    if (end) end.onclick = function () {
      if (end.getAttribute("data-sure")) H.act("/game/end").then(function () { H.refresh(); });
      else { end.setAttribute("data-sure", "1"); end.textContent = "Click again to end"; }
    };
  }
  function hostDone(s, H) {
    clearInterval(G.clock); G.key = ""; sideKey = "";
    H.put("mbz-hosting", null); H.stopPolling();
    var all = (s.top || []).map(function (t) { return "<li>" + H.nameHTML(t) + '<span class="tabnum">' + pts(t.points) + (t.near != null ? " · closest " + fmtKm(t.near) : "") + "</span></li>"; }).join("");
    H.draw(H.hostTop(s) + '<div class="hostq"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      '<h2 class="g-big">Game over. Here\'s where you went</h2>' +
      (s.settings.board ? '<div class="gcard"><p class="g-lbl">Top scores</p>' + standings(s.top, H, 5) + "</div>" : "") +
      '<div class="gcard"><p class="g-lbl">The places</p><ol class="pp-list">' + (s.places || []).map(function (p) {
        return "<li><b>" + H.esc(p.name || "Somewhere") + '</b><a class="gm g-small" href="' + mapsLink(p) + '" target="_blank" rel="noopener">' + ICON("link") + " Google Maps</a></li>"; }).join("") + "</ol></div>" +
      '<details class="gcard"><summary>Every player (for you only)</summary><ol class="g-top" style="margin-top:8px">' + all + "</ol></details>" +
      '<div class="g-row"><button type="button" class="gbtn" id="again">Play again (new places)</button><button type="button" class="gbtn g-ghost" id="new">Change settings</button></div></div>' +
      '<div class="bugwrap">' + art() + "</div></div>");
    H.root.querySelector("#again").onclick = function () { H.again(); };
    H.root.querySelector("#new").onclick = function () { H.back(); };
  }

  window.MBZ_PIN = { student: student, host: host, art: art, findPlaces: findPlaces, hasKey: hasKey, MAPS: MAPS,
                     reset: function () { clearInterval(G.clock); G.key = ""; sideKey = ""; G.sent = {}; } };
})();
