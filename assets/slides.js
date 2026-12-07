/* Teachers: download exam questions as a PowerPoint (.pptx) that also opens in Google Slides.
   For each question: the question, then its breakdown as build-up slides (each click adds the next step),
   then the mark scheme. No click animations: Google Slides drops those, so every step is its own slide.
   Uses PptxGenJS (assets/vendor/pptxgen.bundle.js, MIT), loaded only when a teacher asks for slides.
   kind "anim": one breakdown slide (or more if it is long) where each step fades in on click (real PowerPoint
   animations, written into the file after PptxGenJS makes it). kind "build": build-up slides, one per step.
   window.mbzPptx(title, items, fileName, kind): items = [{ top, n, marks, q: Element, steps: [{ h, el }], ms: Element }] */
(function () {
  var W = 13.333, H = 7.5, X = 0.6, CW = W - 1.2;
  var FONT = "Lexend", MONO = "Courier New";
  var C = { bg: "F5F2F9", fg: "211A2E", muted: "5D5470", accent: "6A3FB0", exam: "9A5B00", code: "121417", codefg: "F2F2F2", line: "D9D0E8", soft: "FBEFD6" };

  function load(cb) {
    if (window.PptxGenJS) return cb();
    var s = document.createElement("script");
    s.src = "/assets/vendor/pptxgen.bundle.js";
    s.onload = cb;
    s.onerror = function () { alert("Sorry, the slide maker didn't load. Check your connection and try again."); };
    document.head.appendChild(s);
  }

  // ---- turn question HTML into simple blocks: text, bullets, code, table, picture ----
  function runs(node, style, out) {
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { var t = c.nodeValue.replace(/\s+/g, " "); if (t) out.push({ text: t, options: style }); return; }
      if (c.nodeType !== 1) return;
      var tag = c.tagName.toLowerCase(), st = {};
      for (var k in style) st[k] = style[k];
      if (tag === "b" || tag === "strong") st.bold = true;
      if (tag === "i" || tag === "em") st.italic = true;
      if (tag === "code" || c.classList.contains("mono")) st.fontFace = MONO;
      if (tag === "br") { out.push({ text: "", options: { breakLine: true } }); return; }
      if (tag === "svg" || c.classList.contains("ib") || c.classList.contains("tonly")) return;
      runs(c, st, out);
    });
    return out;
  }
  function textOf(el) { return runs(el, {}, []).map(function (r) { return r.text; }).join("").trim(); }
  function blocks(root) {
    var out = [];
    function para(el, extra) {
      var r = runs(el, {}, []);
      while (r.length && !r[0].text.trim()) r.shift();
      if (r.length) { r[0].text = r[0].text.replace(/^\s+/, ""); out.push({ t: "text", runs: r, bullet: extra }); }
    }
    function walk(el) {
      var buf = [];   // text and inline tags (b, code, br ...) gather into one paragraph
      function flush() {
        while (buf.length && !buf[0].text.trim()) buf.shift();
        while (buf.length && !buf[buf.length - 1].text.trim()) buf.pop();
        if (buf.length) { buf[0].text = buf[0].text.replace(/^\s+/, ""); out.push({ t: "text", runs: buf }); }
        buf = [];
      }
      Array.prototype.forEach.call(el.childNodes, function (c) {
        if (c.nodeType === 3) { var t = c.nodeValue.replace(/\s+/g, " "); if (t) buf.push({ text: t, options: {} }); return; }
        if (c.nodeType !== 1) return;
        var tag = c.tagName.toLowerCase();
        if (c.classList.contains("bd-top") || c.classList.contains("tonly") || c.classList.contains("pr-bdn")) return;
        if (tag === "br") { if (buf.length) buf.push({ text: "", options: { breakLine: true } }); return; }
        if (/^(span|b|strong|i|em|code|a|sub|sup)$/.test(tag) && !c.querySelector("pre,table,svg,ul,ol,p,div")) { runs({ childNodes: [c] }, {}, buf); return; }
        flush();
        if (tag === "pre") { out.push({ t: "code", lines: c.textContent.replace(/\n$/, "").split("\n") }); return; }
        if (tag === "table") {
          var rows = Array.prototype.map.call(c.querySelectorAll("tr"), function (tr) {
            return Array.prototype.map.call(tr.children, function (td) { return { text: textOf(td) || " ", head: td.tagName === "TH" }; });
          });
          if (rows.length) out.push({ t: "table", rows: rows });
          return;
        }
        if (tag === "svg") { out.push({ t: "pic", svg: c }); return; }
        if (tag === "ul" || tag === "ol") {
          Array.prototype.forEach.call(c.children, function (li) {
            var sub = li.querySelector("pre,table,svg,ul,ol");
            if (sub) { walk(li); return; }
            para(li, tag === "ol" ? { type: "number", style: c.getAttribute("type") === "a" ? "alphaLcPeriod" : "arabicPeriod" } : true);
          });
          return;
        }
        if (tag === "p" || tag === "h3" || tag === "h4" || tag === "li") {
          if (c.querySelector("pre,table,svg,ul,ol")) { walk(c); return; }
          para(c, false); return;
        }
        walk(c);   // div, figure, section ...
      });
      flush();
    }
    walk(root);
    return out;
  }
  // a picture (logic gate diagrams) drawn onto a canvas so it can go on a slide
  function svgPng(svg) {
    return new Promise(function (ok) {
      try {
        var c2 = svg.cloneNode(true), vb = (svg.getAttribute("viewBox") || "0 0 300 150").split(/\s+/).map(Number);
        var w = vb[2], h = vb[3], sc = 3;
        c2.setAttribute("width", w); c2.setAttribute("height", h);
        c2.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        c2.setAttribute("style", "color:#211a2e;font-family:Arial");
        var src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c2).replace(/class="acc"/g, 'class="acc" fill="#ece3f8" stroke="#6a3fb0"').replace(/class="mut"/g, 'class="mut" fill="#5d5470"'));
        var img = new Image();
        img.onload = function () {
          var cv = document.createElement("canvas"); cv.width = w * sc; cv.height = h * sc;
          var g = cv.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
          ok({ data: cv.toDataURL("image/png"), w: w, h: h });
        };
        img.onerror = function () { ok(null); };
        img.src = src;
      } catch (e) { ok(null); }
    });
  }

  // ---- size and place blocks on a slide, shrinking text if it would not fit ----
  function heights(bl, f) {
    var lh = f / 72 * 1.35, per = Math.max(30, Math.floor(CW * 72 / (f * 0.55)));
    return bl.map(function (b) {
      if (b.t === "text") { var n = b.runs.map(function (r) { return r.text; }).join("").length; return Math.max(1, Math.ceil(n / per)) * lh + 0.08; }
      if (b.t === "code") return b.lines.length * (f * 0.85 / 72 * 1.3) + 0.3;
      if (b.t === "table") return b.rows.length * (f * 0.85 / 72 * 2) + 0.2;
      if (b.t === "pic") return b.img ? Math.min(2.8, CW * b.img.h / b.img.w) + 0.15 : 0;
      if (b.t === "head") return (b.size || f) / 72 * 1.4 + 0.1;
      return 0;
    });
  }
  var NAMES = 0;
  function nm(b) { return b.anim ? { objectName: "anim" + b.anim + "_" + (++NAMES) } : {}; }
  function mix(a, b) { for (var k in b) a[k] = b[k]; return a; }
  function place(slide, bl, y0, f0) {
    var room = H - y0 - 0.45, f = f0;
    while (f > 12 && heights(bl, f).reduce(function (a, b) { return a + b; }, 0) > room) f -= 1;
    var hs = heights(bl, f), y = y0;
    bl.forEach(function (b, i) {
      var h = hs[i];
      if (b.t === "head") {
        slide.addText(b.text, mix({ x: X, y: y, w: CW, h: h, fontFace: FONT, fontSize: b.size || f, bold: true, color: b.color || C.accent, margin: 0, valign: "top" }, nm(b)));
      } else if (b.t === "text") {
        var rs = b.runs.map(function (r) { var o = { fontFace: FONT, color: b.color || C.fg }; for (var k in r.options) o[k] = r.options[k]; return { text: r.text, options: o }; });
        var opt = { x: X, y: y, w: CW, h: h, fontFace: FONT, fontSize: f, color: b.color || C.fg, margin: 0, valign: "top", paraSpaceAfter: 2 };
        if (b.bullet) opt.bullet = b.bullet === true ? { indent: 18 } : b.bullet;
        slide.addText(rs, mix(opt, nm(b)));
      } else if (b.t === "code") {
        slide.addText(b.lines.join("\n"), mix({ x: X, y: y, w: CW, h: h - 0.1, fontFace: MONO, fontSize: Math.round(f * 0.85), color: C.codefg, fill: { color: C.code }, margin: 8, valign: "top", rectRadius: 0.08 }, nm(b)));
      } else if (b.t === "table") {
        var rows = b.rows.map(function (r) { return r.map(function (c) { return { text: c.text, options: { bold: c.head, fill: { color: c.head ? "ECE3F8" : "FFFFFF" } } }; }); });
        var cols = Math.max.apply(null, b.rows.map(function (r) { return r.length; }));
        var tw = Math.min(CW, cols * 1.6);
        slide.addTable(rows, { objectName: b.anim ? "anim" + b.anim + "_" + (++NAMES) : undefined, x: X, y: y, w: tw, fontFace: FONT, fontSize: Math.round(f * 0.85), color: C.fg, border: { type: "solid", pt: 1, color: "8A7FA0" }, align: "center", valign: "middle", rowH: f * 0.85 / 72 * 2 });
      } else if (b.t === "pic" && b.img) {
        var ph = Math.min(2.8, CW * b.img.h / b.img.w), pw = ph * b.img.w / b.img.h;
        slide.addImage(mix({ data: b.img.data, x: X, y: y, w: pw, h: ph }, nm(b)));
      }
      y += h;
    });
  }
  function frame(pptx, title, top, right) {
    var s = pptx.addSlide();
    s.background = { color: C.bg };
    s.addText(title, { x: X, y: 0.2, w: CW * 0.6, h: 0.4, fontFace: FONT, fontSize: 12, color: C.muted, margin: 0 });
    s.addText(top, { x: X + CW * 0.6, y: 0.2, w: CW * 0.4, h: 0.4, fontFace: FONT, fontSize: 12, color: C.exam, bold: true, align: "right", margin: 0 });
    s.addShape("line", { x: X, y: 0.68, w: CW, h: 0, line: { color: C.line, width: 1 } });
    s.addText("MadeByZack.co.uk", { x: X, y: H - 0.4, w: CW, h: 0.3, fontFace: FONT, fontSize: 10, color: C.muted, align: "right", margin: 0 });
    if (right) s.addText(right, { x: X, y: H - 0.4, w: CW / 2, h: 0.3, fontFace: FONT, fontSize: 10, color: C.muted, margin: 0 });
    return s;
  }

  // ---- click animations: PptxGenJS can't write them, so add <p:timing> to each slide that needs it ----
  function timing(groups) {
    var id = 2, clicks = "";
    groups.forEach(function (spids) {
      var effs = spids.map(function (sp, i) {
        var a = ++id, b = ++id, c = ++id;
        return '<p:par><p:cTn id="' + a + '" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="' + (i ? "withEffect" : "clickEffect") + '"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
          '<p:set><p:cBhvr><p:cTn id="' + b + '" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="' + sp + '"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>' +
          '<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="' + c + '" dur="500"/><p:tgtEl><p:spTgt spid="' + sp + '"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>';
      }).join("");
      var o = ++id, i2 = ++id;
      clicks += '<p:par><p:cTn id="' + o + '" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="' + i2 + '" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' + effs + "</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>";
    });
    return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
      '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' + clicks + "</p:childTnLst></p:cTn>" +
      '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>' +
      '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
  }
  function animate(buf) {
    return window.JSZip.loadAsync(buf).then(function (zip) {
      var names = Object.keys(zip.files).filter(function (n) { return /^ppt\/slides\/slide\d+\.xml$/.test(n); });
      return Promise.all(names.map(function (n) {
        return zip.file(n).async("string").then(function (xml) {
          var g = {}, re = /<p:cNvPr id="(\d+)" name="anim(\d+)_\d+"/g, m;
          while ((m = re.exec(xml))) (g[m[2]] = g[m[2]] || []).push(m[1]);
          var keys = Object.keys(g).sort(function (a, b) { return a - b; });
          if (!keys.length) return;
          var t = timing(keys.map(function (k) { return g[k]; }));
          xml = xml.indexOf("</p:clrMapOvr>") >= 0 ? xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + t) : xml.replace("</p:sld>", t + "</p:sld>");
          zip.file(n, xml);
        });
      })).then(function () { return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }); });
    });
  }
  function save(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  window.mbzPptx = function (title, items, fileName, kind) {
    load(function () {
      var pptx = new window.PptxGenJS();
      pptx.layout = "LAYOUT_WIDE";
      pptx.title = title;
      // pictures first (they load one by one), then the slides
      var jobs = [];
      var prepared = items.map(function (it) {
        var p = { it: it, q: blocks(it.q), ms: it.ms ? blocks(it.ms) : [], steps: (it.steps || []).map(function (s) { return { h: s.h, bl: blocks(s.el) }; }) };
        [p.q, p.ms].concat(p.steps.map(function (s) { return s.bl; })).forEach(function (bl) {
          bl.forEach(function (b) { if (b.t === "pic") jobs.push(svgPng(b.svg).then(function (img) { b.img = img; })); });
        });
        return p;
      });
      Promise.all(jobs).then(function () {
        var first = pptx.addSlide();
        first.background = { color: C.bg };
        first.addText(title, { x: X, y: 2.4, w: CW, h: 1.4, fontFace: FONT, fontSize: 36, bold: true, color: C.fg, margin: 0 });
        first.addText(items.length + (items.length === 1 ? " question" : " questions") + " · GCSE Computer Science · OCR J277", { x: X, y: 3.9, w: CW, h: 0.5, fontFace: FONT, fontSize: 18, color: C.muted, margin: 0 });
        first.addText("MadeByZack.co.uk", { x: X, y: 6.6, w: CW, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: C.accent, margin: 0 });
        prepared.forEach(function (p) {
          var it = p.it, n = "Question " + it.n;
          var s = frame(pptx, title, it.top || "", "");
          place(s, [{ t: "head", text: n + "   " + (it.marks || ""), size: 26, color: C.exam }].concat(p.q), 0.9, 22);
          if (kind === "anim" && p.steps.length) {
            // one slide per page of steps; each step fades in on click
            var page = [], pages = [];
            p.steps.forEach(function (st, k) {
              var bl = [{ t: "head", text: (k + 1) + ". " + st.h, size: 22, color: C.accent }].concat(st.bl);
              var tryp = page.concat(bl);
              if (page.length && heights(tryp, 18).reduce(function (a, x) { return a + x; }, 0) > H - 1.4) { pages.push(page); page = []; }
              bl.forEach(function (x) { var c = {}; for (var q in x) c[q] = x[q]; c.anim = k + 1; page.push(c); });
            });
            if (page.length) pages.push(page);
            pages.forEach(function (pg, i) {
              var a = frame(pptx, title, n + ": breakdown", pages.length > 1 ? "Part " + (i + 1) + " of " + pages.length + " · click for each step" : "Click for each step");
              place(a, pg, 0.9, 20);
            });
          }
          // build-up: each slide adds the next step; older steps shrink to their heading if room runs out
          if (kind !== "anim") p.steps.forEach(function (st, k) {
            var b = frame(pptx, title, n + ": breakdown", "Step " + (k + 1) + " of " + p.steps.length);
            var full = [], short = [];
            p.steps.slice(0, k + 1).forEach(function (x, j) {
              var head = { t: "head", text: (j + 1) + ". " + x.h, size: 22, color: j === k ? C.accent : C.muted };
              full.push(head); full = full.concat(j === k ? x.bl : x.bl.map(function (y) { var c = {}; for (var q in y) c[q] = y[q]; if (c.t === "text") c.color = C.muted; return c; }));
              short.push(j === k ? head : { t: "head", text: "✓ " + (j + 1) + ". " + x.h, size: 16, color: C.muted });
              if (j === k) short = short.concat(x.bl);
            });
            var fits = heights(full, 18).reduce(function (a, x) { return a + x; }, 0) <= H - 1.4;
            place(b, fits ? full : short, 0.9, 20);
          });
          if (p.ms.length) {
            var m = frame(pptx, title, n + ": mark scheme", "");
            place(m, [{ t: "head", text: "Mark scheme   " + (it.marks || ""), size: 24, color: C.exam }].concat(p.ms), 0.9, 20);
          }
        });
        var fname = (fileName || title).replace(/\s*[\\/:*?"<>|]+\s*/g, " - ").replace(/\s+/g, " ").slice(0, 80) + (kind === "anim" ? "" : " (build-up)") + ".pptx";
        if (kind !== "anim") return pptx.writeFile({ fileName: fname });
        pptx.write({ outputType: "arraybuffer" }).then(animate).then(function (blob) { save(blob, fname); });
      });
    });
  };
})();
