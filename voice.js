/* Voice fill for the Safety Check timesheet and expense forms.
   Tap the mic beside NAME, say the form using keywords, and the matching boxes are filled.
   Speech is turned into text by the phone's browser (Chrome on Android works best). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = $("tbl") ? "ts" : ($("mil") ? "ex" : null);
  if (!PAGE) return;

  /* ---------- small helpers ---------- */
  var ONES = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  var TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  var ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
    eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17,
    eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
  var MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  var MSHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  // "seven thirty" -> "7 30", "twenty five" -> "25", "twenty first" -> "21"
  function wordsToDigits(s) {
    var t = s.split(/\s+/), out = [], i = 0;
    while (i < t.length) {
      var w = t[i].replace(/[.,]$/, ""), n = null, used = 1;
      if (TENS[w] != null) {
        n = TENS[w];
        var nx = (t[i + 1] || "").replace(/[.,]$/, "");
        if (ONES[nx] != null && ONES[nx] > 0 && ONES[nx] < 10) { n += ONES[nx]; used = 2; }
        else if (ORD[nx] != null && ORD[nx] < 10) { n += ORD[nx]; used = 2; }
      } else if (ONES[w] != null) n = ONES[w];
      else if (ORD[w] != null) n = ORD[w];
      out.push(n == null ? t[i] : String(n));
      i += used;
    }
    return out.join(" ");
  }
  function num(s) {
    s = wordsToDigits(" " + (s || "").toLowerCase() + " ").replace(/(\d)\s+point\s+(\d)/g, "$1.$2").replace(/\bpoint\s+(\d)/g, ".$1");
    var m = s.match(/\d+(?:[.,]\d+)?|\.\d+/), v = null;
    if (m) v = parseFloat(m[0].replace(",", "."));
    if (/\band a half\b/.test(s)) v = (v || 0) + 0.5;
    else if (v == null && /\b(a )?half\b/.test(s)) v = 0.5;
    if (/\band a quarter\b/.test(s)) v = (v || 0) + 0.25;
    if (/\band three quarters\b/.test(s)) v = (v || 0) + 0.75;
    return v == null ? null : Math.round(v * 100) / 100;
  }
  function money(s) { var v = num(String(s || "").replace(/\$/g, "").replace(/(\d+)\s+dollars?\s+(?:and\s+)?(\d{1,2})\s+cents?/, "$1.$2")); return v == null ? null : v.toFixed(2); }
  function digitsOnly(s) { var d = wordsToDigits((s || "").toLowerCase()).replace(/[^\d]/g, ""); return d || null; }
  function cap1(s) { s = (s || "").trim().replace(/[.,;]+$/, ""); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }
  function title(s) { return (s || "").trim().replace(/[.,;]+$/, "").replace(/\b([a-z])/g, function (c) { return c.toUpperCase(); }); }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function nice(isoStr) { return new Date(isoStr + "T00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }); }

  function parseDate(s) {
    s = wordsToDigits((s || "").toLowerCase()).replace(/(\d)(st|nd|rd|th)\b/g, "$1");
    var now = new Date(); now.setHours(0, 0, 0, 0);
    if (/\btoday\b/.test(s)) return iso(now);
    if (/\bday before yesterday\b/.test(s)) { now.setDate(now.getDate() - 2); return iso(now); }
    if (/\byesterday\b/.test(s)) { now.setDate(now.getDate() - 1); return iso(now); }
    var wd = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    for (var k = 0; k < 7; k++) if (new RegExp("\\b" + wd[k] + "\\b").test(s) && !/\d/.test(s)) {
      var back = (now.getDay() - k + 7) % 7; now.setDate(now.getDate() - back); return iso(now);
    }
    var mi = -1, dm = null;
    for (var j = 0; j < 12; j++) {
      var re = new RegExp("\\b(" + MONTHS[j] + "|" + MSHORT[j] + ")\\.?\\s+(\\d{1,2})\\b|\\b(\\d{1,2})\\s+(?:of\\s+)?(" + MONTHS[j] + "|" + MSHORT[j] + ")\\b");
      var m = s.match(re); if (m) { mi = j; dm = +(m[2] || m[3]); break; }
    }
    if (mi < 0) { var n = s.match(/\b(\d{1,2})[\/\-](\d{1,2})\b/); if (n) { mi = +n[1] - 1; dm = +n[2]; } }
    if (mi < 0 || !dm || dm > 31) return null;
    var y = now.getFullYear(), d = new Date(y, mi, dm);
    if (d - now > 60 * 864e5) d = new Date(y - 1, mi, dm); // "December 30" said in early January means last year
    return iso(d);
  }
  // returns {txt:"7:30", ap:"am"|"pm"|null}
  function parseTime(s) {
    s = (s || "").toLowerCase().replace(/a\.\s?m\.?/g, "am").replace(/p\.\s?m\.?/g, "pm").replace(/\ba m\b/g, "am").replace(/\bp m\b/g, "pm");
    if (/\bnoon\b/.test(s)) return { txt: "12", ap: "pm" };
    if (/\bmidnight\b/.test(s)) return { txt: "12", ap: "am" };
    s = wordsToDigits(s).replace(/\bo'?clock\b/g, "").replace(/\bhalf past (\d{1,2})\b/, "$1:30").replace(/\bquarter past (\d{1,2})\b/, "$1:15");
    var m = s.match(/\b(\d{1,2})(?:[:.\s](\d{2}))?\s*(am|pm|in the morning|in the afternoon|in the evening|at night)?\b/);
    if (!m) { var c = s.match(/\b(\d{3,4})\s*(am|pm)?\b/); if (!c) return null; var v = c[1]; m = [0, v.slice(0, -2), v.slice(-2), c[2]]; }
    var h = +m[1], mm = m[2] ? +m[2] : 0, ap = m[3] || null;
    if (ap && ap !== "am" && ap !== "pm") ap = /morning/.test(ap) ? "am" : "pm";
    if (h > 23 || mm > 59) return null;
    if (h > 12) { h -= 12; ap = "pm"; } else if (h === 0) { h = 12; ap = "am"; }
    return { txt: mm ? h + ":" + String(mm).padStart(2, "0") : String(h), ap: ap };
  }

  // Split a transcript into [{key, text}] using the keyword table: longest keywords win.
  function segments(text, table) {
    var keys = [];
    table.forEach(function (row) { row[1].forEach(function (w) { keys.push([w, row[0]]); }); });
    keys.sort(function (a, b) { return b[0].length - a[0].length; });
    var re = new RegExp("\\b(" + keys.map(function (k) { return k[0].replace(/ /g, "\\s+"); }).join("|") + ")\\b", "gi"), out = [], m, last = null;
    while ((m = re.exec(text))) {
      var said = m[1].toLowerCase().replace(/\s+/g, " "), key = null;
      for (var i = 0; i < keys.length; i++) if (keys[i][0] === said) { key = keys[i][1]; break; }
      if (last) last.text = text.slice(last.end, m.index);
      last = { key: key, said: said, end: re.lastIndex, text: "" }; out.push(last);
    }
    if (last) last.text = text.slice(last.end);
    out.forEach(function (o) { o.text = o.text.replace(/^[\s:,.-]+|[\s,.;-]+$/g, ""); });
    return out;
  }
  function tidy(t) {
    return " " + t.replace(/\s+/g, " ").replace(/\b(\d+) (\d{2}) (a\.?m\.?|p\.?m\.?|am|pm)\b/gi, "$1:$2 $3") + " ";
  }

  /* ---------- what each page listens for ---------- */
  var setV = function (id, v) { var e = $(id); if (e) e.value = v; };
  var getV = function (id) { var e = $(id); return e ? e.value : ""; };

  var TS_TABLE = [
    ["name", ["name", "my name is", "employee"]],
    ["date", ["date", "the date is"]],
    ["start", ["start", "started", "start time", "starting"]],
    ["end", ["end", "ended", "end time", "finish", "finished"]],
    ["reg", ["regular hours", "regular", "reg hours", "reg"]],
    ["rev", ["revenue hours", "revenue"]],
    ["wo", ["work order number", "work order", "work order #", "w o"]],
    ["ot", ["overtime hours", "overtime", "o t", "ot hours", "ot"]],
    ["dt", ["double time hours", "double time", "d t", "dt hours", "dt"]],
    ["tib", ["tib hours", "tib", "t i b"]],
    ["pib", ["pib hours", "pib", "p i b"]],
    ["pibot", ["pib overtime", "pib ot", "p i b overtime", "p i b ot"]],
    ["pibdt", ["pib double time", "pib dt", "p i b double time", "p i b dt"]],
    ["desc", ["description", "work description", "work done", "notes"]],
    ["auth", ["auth", "authentication", "authenticated by", "authentication by", "authorized by", "authorised by", "approved by", "supervisor"]]
  ];
  var HOURS = { reg: "Reg Hours", rev: "Revenue Hours", ot: "OT Hours", dt: "DT Hours", tib: "TIB Hours", pib: "PIB Hours", pibot: "PIB OT", pibdt: "PIB DT" };

  function fillTimesheet(text) {
    var done = [], segs = segments(tidy(text), TS_TABLE);
    var lines = [].slice.call(document.querySelectorAll(".ln"));
    segs.forEach(function (g) {
      var t = g.text; if (!t) return;
      if (g.key === "name") { setV("name", title(t)); done.push("Name: " + title(t)); }
      else if (g.key === "date") { var d = parseDate(t); if (d) { setV("date", d); done.push("Date: " + nice(d)); } }
      else if (g.key === "start" || g.key === "end") {
        // "start 6 am to 8 pm" (or till / until / through / a dash) sets both times, so "end" isn't needed
        var parts = [[g.key, t]], rg = g.key === "start" && wordsToDigits(t.toLowerCase()).match(/^(.*?\d.*?)\s*(?:\bto\b|\btill\b|\buntil\b|\bthrough\b|\bthru\b|-|\u2013)\s*(.*\d.*)$/i);
        if (rg) parts = [["start", rg[1]], ["end", rg[2]]];
        var startAp = null;
        parts.forEach(function (pt) {
          var tm = parseTime(pt[1]); if (!tm) return;
          var h = parseInt(tm.txt, 10), ap = tm.ap;
          if (!ap) ap = pt[0] === "start" ? (h >= 5 && h <= 11 ? "am" : "pm") : (startAp === "pm" ? "am" : (h === 11 || h === 10 ? "am" : "pm"));
          // start row: [s1] PM  [s2] AM   end row: [e1] AM  [e2] PM
          if (pt[0] === "start") { startAp = ap; setV("s1", ap === "pm" ? tm.txt : ""); setV("s2", ap === "am" ? tm.txt : ""); done.push("Start: " + tm.txt + " " + ap.toUpperCase()); }
          else { setV("e1", ap === "am" ? tm.txt : ""); setV("e2", ap === "pm" ? tm.txt : ""); done.push("End: " + tm.txt + " " + ap.toUpperCase()); }
        });
      }
      else if (HOURS[g.key]) { var n = num(t); if (n != null) { setV(g.key, String(n)); done.push(HOURS[g.key] + ": " + n); } }
      else if (g.key === "wo") { var w = digitsOnly(t); if (w) { setV("wo", w); done.push("Work Order #: " + w); } }
      else if (g.key === "auth") { setV("auth", title(t)); done.push("AUTH: " + title(t)); }
      else if (g.key === "desc") {
        // fill the next empty description lines, wrapping long sentences at about 60 characters
        var words = cap1(t).split(" "), chunks = [], cur = "";
        words.forEach(function (w) { if ((cur + " " + w).trim().length > 60 && cur) { chunks.push(cur); cur = w; } else cur = (cur + " " + w).trim(); });
        if (cur) chunks.push(cur);
        chunks.forEach(function (c) {
          var free = lines.filter(function (l) { return !l.value.trim(); })[0];
          if (free) { free.value = c; done.push("Work description: " + c); }
        });
      }
    });
    if (done.length) { if (typeof calc === "function") calc(); if (typeof save === "function") save(); }
    return done;
  }

  var EX_TABLE = [
    ["name", ["name", "my name is", "employee"]],
    ["date", ["date", "dates"]],
    ["rate", ["rate", "rate per kilometer", "rate per kilometre", "rate per km", "per kilometer", "per km", "cents a kilometer", "cents per kilometer"]],
    ["advance", ["advance", "subtract advance"]],
    ["comment", ["comment", "comments", "note", "notes"]],
    ["trip", ["trip", "drive", "drove", "mileage"]],
    ["item", ["item", "expense", "meal", "meals", "hotel", "supplies", "lunch", "supper", "dinner", "breakfast", "fuel", "gas", "parking"]],
    ["from", ["from"]], ["to", ["to"]],
    ["wo", ["work order number", "work order", "w o"]],
    ["km", ["kilometers", "kilometres", "km", "k"]],
    ["hst", ["hst", "h s t", "tax"]],
    ["total", ["total", "cost", "costs", "price"]]
  ];
  var ITEM_WORDS = { meal: "Meal", meals: "Meals", hotel: "Hotel", supplies: "Supplies", lunch: "Lunch", supper: "Supper", dinner: "Dinner", breakfast: "Breakfast", fuel: "Fuel", gas: "Gas", parking: "Parking" };

  function fillExpenses(text) {
    var done = [], segs = segments(tidy(text), EX_TABLE), group = null, groups = [], top = [];
    segs.forEach(function (g) {
      var k = g.key, t = g.text;
      // inside a comment, words like "hotel" or "drove" are just part of the comment
      if ((k === "trip" || k === "item") && !group && top.length && top[top.length - 1].k === "comment" && !/^(trip|item|expense|mileage)$/.test(g.said)) {
        top[top.length - 1].t += " " + g.said + (t ? " " + t : ""); return;
      }
      if (k === "trip" || k === "item") { group = { type: k, said: g.said, f: {} }; groups.push(group); if (t) group.f.lead = t; return; }
      var inner = { from: 1, to: 1, wo: 1, km: 1, hst: 1, total: 1 };
      if (group && (inner[k] || k === "date")) {
        if (k === "km" && group.type === "trip") { if (group.f.last != null) group.f.km = group.f.last; else { group.f.km = group.f.lead || ""; group.f.leadUsed = true; } }
        else group.f[k] = t;
        group.f.last = t; return;
      }
      if (inner[k]) { if (top.length) top[top.length - 1].t += " " + g.said + (t ? " " + t : ""); return; }
      group = null;
      top.push({ k: k, t: t, said: g.said });
    });
    top.forEach(function (g) {
      var k = g.key = g.k, t = g.t;
      if (!t) return;
      if (k === "name") { setV("name", title(t)); done.push("Name: " + title(t)); }
      else if (k === "date") { setV("dates", cap1(t)); done.push("Date(s): " + cap1(t)); }
      else if (k === "rate") { var r = num(t); if (r != null) { if (/cent/.test(g.said + t) || r >= 5) r = r / 100; setV("rate", String(Math.round(r * 1000) / 1000)); done.push("Rate per km: $" + getV("rate")); } }
      else if (k === "advance") { var a = money(t); if (a) { setV("advance", a); done.push("Advance: $" + a); } }
      else if (k === "comment") { var cm = [0, 1, 2, 3].map(function (i) { return $("c" + i); }).filter(function (e) { return e && !e.value.trim(); })[0]; if (cm) { cm.value = cap1(t); done.push("Comment: " + cap1(t)); } }
    });
    var openFold = false;
    groups.forEach(function (gp) {
      var f = gp.f;
      if (gp.type === "trip") {
        var i = 0; while (i < 10 && ["mf", "mt", "mw", "md", "mk"].some(function (p) { return getV(p + i).trim(); })) i++;
        if (i >= 10) return;
        var from = f.from || "", to = f.to || "";
        if (!from && f.lead && !f.leadUsed) from = f.lead;
        // anything after the place name that is really the km figure, e.g. "to Point Aconi 45"
        var kmTxt = f.km || ""; var tm = to.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s*$/); if (tm && !kmTxt) { to = tm[1]; kmTxt = tm[2]; } else if (tm) to = tm[1];
        var km = num(kmTxt), d = f.date ? parseDate(f.date) : null, wo = f.wo ? digitsOnly(f.wo) : null, bits = [];
        if (from) { setV("mf" + i, title(from)); bits.push(title(from)); }
        if (to) { setV("mt" + i, title(to)); bits.push("to " + title(to)); }
        if (km != null) { setV("mk" + i, String(km)); bits.push(km + " km"); }
        if (wo) { setV("mw" + i, wo); bits.push("WO " + wo); }
        if (d) { setV("md" + i, d); bits.push(nice(d)); }
        if (bits.length) { done.push("Trip " + (i + 1) + ": " + bits.join(", ")); if (typeof milShown !== "undefined" && milShown < i + 1) milShown = i + 1; }
      } else {
        var j = 0; while (j < 14 && ["xi", "xd", "xh", "xt"].some(function (p) { return getV(p + j).trim(); })) j++;
        if (j >= 14) return;
        var name = ITEM_WORDS[gp.said] ? ITEM_WORDS[gp.said] + (f.lead ? " " + f.lead : "") : cap1(f.lead || "");
        name = name.replace(/\s*\$?\d+(?:\.\d+)?\s*(dollars?)?\s*$/i, function (x) { if (!f.total) f.total = x; return ""; }).trim();
        var tot = f.total ? money(f.total) : null, hst = f.hst ? money(f.hst) : null, dd = f.date ? parseDate(f.date) : null, b2 = [];
        if (name) { setV("xi" + j, name); b2.push(name); }
        if (dd) { setV("xd" + j, dd); b2.push(nice(dd)); }
        if (hst) { setV("xh" + j, hst); b2.push("HST $" + hst); }
        if (tot) { setV("xt" + j, tot); b2.push("total $" + tot); }
        if (b2.length) { done.push("Item " + (j + 1) + ": " + b2.join(", ")); openFold = true; if (typeof expShown !== "undefined" && expShown < j + 1) expShown = j + 1; }
      }
    });
    if (openFold && $("expfold")) $("expfold").open = true;
    if (done.length) { if (typeof show === "function") show(); if (typeof calc === "function") calc(); if (typeof save === "function") save(); }
    return done;
  }

  /* ---------- the mic button and the panel ---------- */
  var MIC = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>';
  var css = document.createElement("style");
  css.textContent =
    ".vrow{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:6px}" +
    ".vrow>label{margin:0}" +
    ".vmic{flex:none;width:44px;height:44px;min-height:0;padding:0;display:grid;place-items:center;border:2px solid var(--line);border-radius:50%;background:var(--field);color:var(--label);cursor:pointer}" +
    ".vmic.on{background:#c8102e;border-color:#c8102e;color:#fff;animation:vpulse 1.4s ease-in-out infinite}" +
    "@keyframes vpulse{0%,100%{box-shadow:0 0 0 0 rgba(200,16,46,.45)}50%{box-shadow:0 0 0 8px rgba(200,16,46,0)}}" +
    "@media (prefers-reduced-motion:reduce){.vmic.on{animation:none}}" +
    ".vpanel{margin:0 0 20px;padding:14px 16px;border:2px solid var(--line);border-radius:10px;background:var(--chip);color:var(--ink);font-size:16px;line-height:1.4}" +
    ".vpanel[hidden]{display:none}" +
    ".vpanel b{color:var(--label)}" +
    ".vpanel .vh{margin:0 0 6px;color:var(--label);font-size:17px;font-weight:800}" +
    ".vpanel .vq{margin:0 0 10px;font-style:italic;overflow-wrap:anywhere}" +
    ".vpanel ul{margin:6px 0 12px;padding-left:20px}" +
    ".vpanel li{margin:2px 0;overflow-wrap:anywhere}" +
    ".vpanel .vex{margin:8px 0 0;color:var(--mute);font-size:15px}" +
    ".vpanel .vex span{display:block;margin-top:4px;color:var(--ink);font-style:italic}" +
    ".vpanel .vbtns{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}" +
    ".vpanel .vbtns.one{grid-template-columns:1fr}" +
    ".vpanel button{min-height:48px;font-size:16px}" +
    ".vpanel .vok{background:var(--cta);color:var(--cta-ink);border-color:var(--cta)}";
  document.head.appendChild(css);

  var label = document.querySelector('label[for="name"]');
  if (!label) return;
  var row = document.createElement("div"); row.className = "vrow";
  label.parentNode.insertBefore(row, label); row.appendChild(label);
  var mic = document.createElement("button"); mic.type = "button"; mic.className = "vmic"; mic.innerHTML = MIC;
  mic.setAttribute("aria-label", "Fill the form by voice"); row.appendChild(mic);

  var panel = document.createElement("div"); panel.className = "vpanel"; panel.hidden = true;
  panel.setAttribute("role", "status"); panel.setAttribute("aria-live", "polite");
  var tabs = document.querySelector(".tabs");
  (tabs ? tabs.parentNode : row.parentNode).insertBefore(panel, tabs ? tabs.nextSibling : row);

  var EXAMPLES = PAGE === "ts"
    ? ["Date today. Start 7:30 AM to 4 PM.", "Regular hours 8. Overtime 2. Work order 48213.", "Description confined space attendant at Point Aconi."]
    : ["Rate 50 cents a kilometre.", "Trip from Sydney to Point Aconi, 45 kilometres, work order 48213, date today.", "Supper total 32.40, HST 4.23, date yesterday.", "Advance 100."];
  function exHtml() { return '<p class="vex">Say things like:' + EXAMPLES.map(function (e) { return "<span>\u201c" + e + "\u201d</span>"; }).join("") + "</p>"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function showPanel(html) { panel.innerHTML = html; panel.hidden = false; }
  function hidePanel() { panel.hidden = true; panel.innerHTML = ""; }

  var snapshot = null;
  function takeSnapshot() {
    var s = {};
    [].forEach.call(document.querySelectorAll("input:not([type=file])"), function (e) { if (e.id) s["#" + e.id] = e.value; });
    s.lines = [].map.call(document.querySelectorAll(".ln"), function (e) { return e.value; });
    if (typeof expShown !== "undefined") { s.es = expShown; s.ms = milShown; }
    if ($("expfold")) s.fold = $("expfold").open;
    return s;
  }
  function restore(s) {
    Object.keys(s).forEach(function (k) { if (k.charAt(0) === "#") { var e = $(k.slice(1)); if (e) e.value = s[k]; } });
    [].forEach.call(document.querySelectorAll(".ln"), function (e, i) { e.value = s.lines[i] || ""; });
    if (s.es != null) { expShown = s.es; milShown = s.ms; }
    if ($("expfold") && s.fold != null) $("expfold").open = s.fold;
    if (typeof show === "function") show();
    if (typeof calc === "function") calc();
    if (typeof save === "function") save();
  }

  function apply(text) {
    snapshot = takeSnapshot();
    var done = PAGE === "ts" ? fillTimesheet(text) : fillExpenses(text);
    if (!done.length) {
      showPanel('<p class="vh">No boxes filled</p><p class="vq">Heard: \u201c' + esc(text) + '\u201d</p><p style="margin:0">Start each part with a keyword, then tap the mic and try again.</p>' + exHtml() +
        '<div class="vbtns one"><button type="button" class="alt vclose">Close</button></div>');
    } else {
      showPanel('<p class="vh">Filled ' + done.length + (done.length === 1 ? " box" : " boxes") + '</p><p class="vq">Heard: \u201c' + esc(text) + '\u201d</p><ul>' +
        done.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + '</ul><p style="margin:0">Check the form before you send it.</p>' +
        '<div class="vbtns"><button type="button" class="alt vundo">Undo</button><button type="button" class="vok vclose">Looks good</button></div>');
    }
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return done;
  }
  panel.addEventListener("click", function (e) {
    if (e.target.closest(".vundo")) { if (snapshot) restore(snapshot); snapshot = null; showPanel('<p class="vh">Undone</p><p style="margin:0">The form is back the way it was.</p><div class="vbtns one"><button type="button" class="alt vclose">Close</button></div>'); }
    else if (e.target.closest(".vclose")) hidePanel();
  });

  /* ---------- listening ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, listening = false, finalText = "", interim = "";
  function setOn(on) { listening = on; mic.classList.toggle("on", on); mic.setAttribute("aria-label", on ? "Stop listening" : "Fill the form by voice"); mic.setAttribute("aria-pressed", on ? "true" : "false"); }
  function listeningPanel() {
    showPanel('<p class="vh">Listening\u2026 tap the mic to stop</p>' + (finalText || interim ? '<p class="vq">\u201c' + esc((finalText + " " + interim).trim()) + '\u201d</p>' : "") + exHtml());
  }
  function unsupported(msg) {
    showPanel('<p class="vh">Voice fill isn\u2019t available here</p><p style="margin:0">' + msg + '</p><div class="vbtns one"><button type="button" class="alt vclose">Close</button></div>');
  }
  function start() {
    if (!SR) { unsupported("This phone\u2019s browser can\u2019t listen for the app. Tap a box and use the microphone on your keyboard instead."); return; }
    finalText = ""; interim = "";
    try {
      rec = new SR(); rec.lang = "en-CA"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    } catch (e) { unsupported("Tap a box and use the microphone on your keyboard instead."); return; }
    rec.onresult = function (ev) {
      interim = "";
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i]; if (r.isFinal) finalText += " " + r[0].transcript; else interim += " " + r[0].transcript;
      }
      listeningPanel();
    };
    rec.onerror = function (ev) {
      var why = ev && ev.error;
      setOn(false); rec = null;
      if (why === "not-allowed" || why === "service-not-allowed") unsupported("The app isn\u2019t allowed to use the microphone. Allow microphone access for this site in your browser settings, or use the microphone on your keyboard.");
      else if (why === "network") unsupported("Voice fill needs an internet connection. Try again with signal, or use the microphone on your keyboard.");
      else if (why === "no-speech") showPanel('<p class="vh">Didn\u2019t hear anything</p><p style="margin:0">Tap the mic and start speaking right away.</p>' + exHtml() + '<div class="vbtns one"><button type="button" class="alt vclose">Close</button></div>');
      else if (why !== "aborted") unsupported("Something stopped the microphone. Tap the mic to try again, or use the microphone on your keyboard.");
    };
    rec.onend = function () {
      if (!listening) return;
      setOn(false); rec = null;
      var text = (finalText + " " + interim).replace(/\s+/g, " ").trim();
      if (text) apply(text); else showPanel('<p class="vh">Didn\u2019t hear anything</p><p style="margin:0">Tap the mic and start speaking right away.</p>' + exHtml() + '<div class="vbtns one"><button type="button" class="alt vclose">Close</button></div>');
    };
    try { rec.start(); setOn(true); listeningPanel(); }
    catch (e) { setOn(false); unsupported("Tap a box and use the microphone on your keyboard instead."); }
  }
  function stop() { if (rec) { try { rec.stop(); } catch (e) { } } }
  mic.addEventListener("click", function () { if (listening) stop(); else start(); });

  // for testing: window.voiceFill("Start 7:30 AM ...") fills the form as if it had been spoken
  window.voiceFill = apply;
})();
