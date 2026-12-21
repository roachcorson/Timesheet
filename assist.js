/* Helpers for both forms:
   1. Suggestions: places, descriptions and expense items typed before are offered again (not work orders).
   2. Timesheet only: a check before sending for a missing date, times that don't match the hours,
      and a date in the work description that doesn't match the DATE box. "Send anyway" always works. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = $("tbl") ? "ts" : ($("mil") ? "ex" : null);
  if (!PAGE) return;

  /* ---------- 1. remembered entries ---------- */
  var KEY = "sc-recent", MAX = 40, recent = {};
  try { recent = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { recent = {}; }
  var KINDS = PAGE === "ts"
    ? { desc: function (e) { return e.classList.contains("ln"); } }
    : { place: function (e) { return /^m[ft]\d+$/.test(e.id); }, item: function (e) { return /^xi\d+$/.test(e.id); }, desc: function (e) { return e.classList.contains("cm"); } };
  function kindOf(e) { for (var k in KINDS) if (e && e.tagName === "INPUT" && KINDS[k](e)) return k; return null; }
  function lists() {
    Object.keys(KINDS).forEach(function (k) {
      var id = "dl-" + k, dl = $(id);
      if (!dl) { dl = document.createElement("datalist"); dl.id = id; document.body.appendChild(dl); }
      dl.innerHTML = "";
      (recent[k] || []).forEach(function (v) { var o = document.createElement("option"); o.value = v; dl.appendChild(o); });
    });
  }
  function hook() {
    [].forEach.call(document.querySelectorAll("input"), function (e) {
      var k = kindOf(e); if (!k || e.getAttribute("list")) return;
      e.setAttribute("list", "dl-" + k); e.setAttribute("autocomplete", "off");
    });
  }
  function remember(e) {
    var k = kindOf(e); if (!k) return;
    var v = (e.value || "").trim().replace(/\s+/g, " ");
    if (v.length < 2 || v.length > 120) return;
    var arr = (recent[k] || []).filter(function (x) { return x.toLowerCase() !== v.toLowerCase(); });
    arr.unshift(v); recent[k] = arr.slice(0, MAX);
    try { localStorage.setItem(KEY, JSON.stringify(recent)); } catch (err) { }
  }
  function rememberAll() { [].forEach.call(document.querySelectorAll("input"), remember); lists(); }
  document.addEventListener("change", function (e) { remember(e.target); lists(); });
  lists(); hook();
  new MutationObserver(hook).observe(document.body, { childList: true, subtree: true });
  ["send", "dl", "nextday"].forEach(function (id) { var b = $(id); if (b) b.addEventListener("pointerdown", rememberAll); });

  if (PAGE !== "ts") return;

  /* ---------- 2. check before sending (timesheet) ---------- */
  var MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
  var MRE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:\/|,|\s)\s*'?(\d{4}|\d{2})\b)?/i;
  function hrs(v) { v = (v || "").trim(); var m = v.match(/^(\d{1,2})(?:[:.](\d{2}))?$/); return m ? (+m[1] % 12) + (m[2] ? +m[2] / 60 : 0) : null; }
  function nice(iso) { return new Date(iso + "T00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }); }
  function fmtH(h) { return (Math.round(h * 100) / 100) + (h === 1 ? " hr" : " hrs"); }
  function clock(v, ap) { return v.trim() + " " + ap; }

  function problems(f, lines) {
    var out = [];
    if (!(f.date || "").trim()) out.push("There\u2019s no date.");
    // times vs hours
    var s = null, e = null, sTxt = "", eTxt = "";
    if (hrs(f.s1) != null) { s = hrs(f.s1) + 12; sTxt = clock(f.s1, "PM"); } else if (hrs(f.s2) != null) { s = hrs(f.s2); sTxt = clock(f.s2, "AM"); }
    if (hrs(f.e1) != null) { e = hrs(f.e1); eTxt = clock(f.e1, "AM"); } else if (hrs(f.e2) != null) { e = hrs(f.e2) + 12; eTxt = clock(f.e2, "PM"); }
    var total = parseFloat((f.total || "").replace(",", "."));
    if (s != null && e != null && !isNaN(total)) {
      var shift = e - s; if (shift <= 0) shift += 24;
      if (Math.abs(shift - total) > 0.01) out.push("The times " + sTxt + " to " + eTxt + " make " + fmtH(shift) + ", but the hours add up to " + fmtH(total) + ".");
    }
    // a date written in the description
    if (f.date) {
      var d = new Date(f.date + "T00:00");
      lines.forEach(function (l) {
        var m = (l || "").match(MRE); if (!m) return;
        var mon = MON[m[1].toLowerCase().slice(0, m[1].toLowerCase().indexOf("sept") === 0 ? 4 : 3)], day = +m[2];
        if (mon == null || day < 1 || day > 31) return;
        var yr = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null;
        if (mon !== d.getMonth() || day !== d.getDate() || (yr && yr !== d.getFullYear())) {
          out.push("The description says \u201c" + m[0].trim() + "\u201d but the date is " + nice(f.date) + ".");
        }
      });
    }
    return out;
  }
  function dayName(f) { return f.date ? new Date(f.date + "T00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }) : "Day with no date"; }
  function current() {
    var f = {}; IDS.forEach(function (i) { f[i] = $(i).value; });
    return { f: f, lines: lns().map(function (l) { return l.value; }) };
  }
  function hasWork(s) {
    return ["s1", "s2", "e1", "e2", "reg", "rev", "wo", "ot", "dt", "tib", "pib", "pibot", "pibdt"].some(function (k) { return (s.f[k] || "").trim(); }) || s.lines.some(function (l) { return (l || "").trim(); });
  }
  function allDays() {
    var saved = []; try { saved = JSON.parse(localStorage.getItem("ts-batch")) || []; } catch (e) { }
    var cur = current();
    if (!saved.length) return [cur];
    return saved.concat(hasWork(cur) ? [cur] : []);
  }

  /* the sheet that lists what to check */
  var st = document.createElement("style");
  st.textContent =
    ".chk{position:fixed;inset:0;z-index:1500;display:flex;align-items:flex-end;justify-content:center;background:rgba(8,6,30,.55)}" +
    ".chk[hidden]{display:none}" +
    ".chk .cbox{width:100%;max-width:560px;max-height:85vh;overflow:auto;padding:20px max(16px,env(safe-area-inset-right,0px)) calc(env(safe-area-inset-bottom,0px) + 16px) max(16px,env(safe-area-inset-left,0px));border-radius:16px 16px 0 0;background:var(--field);color:var(--ink);border-top:3px solid var(--line)}" +
    ".chk h2{margin:0 0 4px;color:var(--label);font-size:21px;font-weight:800;letter-spacing:0}" +
    ".chk .csub{margin:0 0 12px;color:var(--mute);font-size:15px}" +
    ".chk h3{margin:14px 0 4px;color:var(--label);font-size:17px;font-weight:800}" +
    ".chk ul{margin:0;padding-left:20px}" +
    ".chk li{margin:6px 0;font-size:17px;line-height:1.4}" +
    ".chk .cbtns{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}" +
    ".chk .cbtns button{min-height:52px;font-size:17px}" +
    ".chk .cgo{background:var(--cta);color:var(--cta-ink);border-color:var(--cta)}";
  document.head.appendChild(st);
  var sheet = document.createElement("div");
  sheet.className = "chk"; sheet.hidden = true;
  sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", "Check before sending");
  document.body.appendChild(sheet);
  var pending = null;
  function ask(found, go) {
    pending = go;
    var many = found.length > 1 || found[0].many;
    sheet.innerHTML = '<div class="cbox"><h2>Check before sending</h2><p class="csub">Fix these, or send anyway if they\u2019re right.</p>' +
      found.map(function (x) {
        return (many ? "<h3>" + esc(x.day) + "</h3>" : "") + "<ul>" + x.list.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
      }).join("") +
      '<div class="cbtns"><button type="button" class="alt cfix">Fix it</button><button type="button" class="cgo">Send anyway</button></div></div>';
    sheet.hidden = false;
    sheet.querySelector(".cfix").focus();
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  sheet.addEventListener("click", function (e) {
    if (e.target.closest(".cfix") || e.target === sheet) { sheet.hidden = true; pending = null; }
    else if (e.target.closest(".cgo")) { sheet.hidden = true; var go = pending; pending = null; if (go) go(); }
  });
  sheet.addEventListener("keydown", function (e) { if (e.key === "Escape") { sheet.hidden = true; pending = null; } });

  function guard(id) {
    var btn = $(id); if (!btn) return;
    var orig = btn.onclick;
    btn.onclick = function (ev) {
      var self = this, days = allDays(), found = [];
      days.forEach(function (s) { var p = problems(s.f, s.lines); if (p.length) found.push({ day: dayName(s.f), list: p, many: days.length > 1 }); });
      if (!found.length) return orig.call(self, ev);
      ask(found, function () { orig.call(self, ev); });
    };
  }
  guard("send"); guard("dl");
  window.timesheetProblems = problems; // for testing
})();
