/* First-time tour for the Safety Check timesheet and expense forms.
   Shows once per form on each phone; the timesheet tour hands over to the expenses tour. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var PAGE = document.getElementById("tbl") ? "ts" : (document.getElementById("mil") ? "ex" : null);
  if (!PAGE) return;
  var KEY = "sc-tour-" + PAGE;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };

  var STEPS = PAGE === "ts" ? [
    { t: "Welcome", b: "This quick tour shows you how to fill in and send your timesheet and expenses. It takes about a minute." },
    { el: [".tabs"], t: "Two forms", b: "Switch between your Timesheet and Expenses here." },
    { el: [".times"], t: "Times", b: "Type your start and end time beside AM or PM, then your work description underneath." },
    { el: [".tot", "#tbl > div:nth-child(3)"], t: "Hours", b: "Enter your hours in each box. TOTAL HRS adds itself up." },
    { el: [".sigwrap", ".sigbtns"], small: [".sigbtns"], t: "Sign", b: "Tap Sign with finger to sign on a big screen, or attach a picture of your signature. It stays saved until you clear it." },
    { el: ["#send", "#dl"], t: "Send or save it", b: "Tap Email PDF, pick your mail app, type the office address and send. Or tap Download PDF to save a copy on your phone." },
    { el: [".tabs a:last-child", ".tabs"], t: "Expenses", b: "Mileage, meals, hotel and receipt photos go on the Expenses tab. Tap Show me to see how it works.", go: "expenses.html#tour", nextLabel: "Show me" }
  ] : [
    { t: "Expenses", b: "This quick tour shows you how to claim mileage, meals and other expenses." },
    { el: [".trow"], t: "Your km rate", b: "Enter your rate per km once. It\u2019s kept for your next expense form." },
    { el: ["#mr0"], small: ["#mr0 .ihead", "#mr0 .igrid > div:nth-child(2)"], t: "Trips", b: "Fill in each trip: from, to, work order, date and kilometres. The trip total works itself out. Tap Add trip for more." },
    { el: ["#expfold summary"], t: "Meals, hotel and receipts", b: "Tap here to open it. Add each item with its HST and total, and take a photo of each receipt. Every receipt is added to the PDF." },
    { el: [".totals"], small: [".totals .sum.big"], t: "Totals", b: "Gross total and amount due add themselves up. Enter an advance if you got one." },
    { el: ["#send", "#dl"], t: "Send or save it", b: "Sign, then tap Email PDF to send it, or Download PDF to save a copy on your phone. Your receipts are included as extra pages." },
    { t: "You\u2019re set", b: "Everything you type is saved on this phone until you start a new form." }
  ];

  /* ---------- styles ---------- */
  var st = document.createElement("style");
  st.textContent =
    ".tour{position:fixed;inset:0;z-index:2000}" +
    ".tour[hidden]{display:none}" +
    ".tour .tdim{position:absolute;inset:0;background:rgba(8,6,30,.62)}" +
    ".tour .thole{position:absolute;border-radius:12px;box-shadow:0 0 0 9999px rgba(8,6,30,.62),0 0 0 3px #f1cc01;pointer-events:none;transition:all .25s ease}" +
    ".tour.hashole .tdim{background:transparent}" +
    ".tour .tcard{position:absolute;left:max(16px,env(safe-area-inset-left,0px));right:max(16px,env(safe-area-inset-right,0px));max-width:420px;margin:0 auto;padding:18px 18px 14px;border-radius:14px;background:var(--field);color:var(--ink);border:2px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.35);transition:top .25s ease}" +
    ".tour .tstep{margin:0 0 4px;color:var(--mute);font-size:14px;font-weight:700}" +
    ".tour h2{margin:0 0 6px;color:var(--label);font-size:21px;font-weight:800;letter-spacing:0}" +
    ".tour p.tb{margin:0;font-size:17px;line-height:1.4}" +
    ".tour .tbtns{display:flex;align-items:center;gap:10px;margin-top:16px}" +
    ".tour .tbtns button{min-height:48px;padding:6px 16px;font-size:16px}" +
    ".tour .tskip{margin-right:auto;border-color:transparent;background:transparent;color:var(--mute);padding-left:4px}" +
    ".tour .tnext{background:var(--cta);color:var(--cta-ink);border-color:var(--cta);min-width:96px}" +
    ".tour .tdots{display:flex;gap:6px;margin-top:12px;justify-content:center}" +
    ".tour .tdots i{width:7px;height:7px;border-radius:50%;background:var(--rule)}" +
    ".tour .tdots i.on{background:var(--label)}" +
    "@media (prefers-reduced-motion:reduce){.tour .thole,.tour .tcard{transition:none}}";
  document.head.appendChild(st);

  /* ---------- markup ---------- */
  var ov = document.createElement("div");
  ov.className = "tour"; ov.hidden = true;
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "App tour");
  ov.innerHTML = '<div class="tdim"></div><div class="thole"></div><div class="tcard"><p class="tstep"></p><h2></h2><p class="tb"></p>' +
    '<div class="tbtns"><button type="button" class="alt tskip">Skip tour</button><button type="button" class="alt tback">Back</button><button type="button" class="tnext">Next</button></div><div class="tdots"></div></div>';
  document.body.appendChild(ov);
  var hole = ov.querySelector(".thole"), card = ov.querySelector(".tcard");
  var idx = 0, prevOverflow = "", prevPad = "";

  function targetRect(step) {
    if (!step.el) return null;
    var r = unionOf(step.el);
    if (r && step.small && (r.bottom - r.top) + card.offsetHeight + 54 > window.innerHeight) r = unionOf(step.small) || r;
    return r;
  }
  function unionOf(list) {
    var r = null;
    list.forEach(function (sel) {
      var e = $(sel); if (!e) return;
      var b = e.getBoundingClientRect(); if (!b.width && !b.height) return;
      if (!r) r = { top: b.top, left: b.left, right: b.right, bottom: b.bottom };
      else { r.top = Math.min(r.top, b.top); r.left = Math.min(r.left, b.left); r.right = Math.max(r.right, b.right); r.bottom = Math.max(r.bottom, b.bottom); }
    });
    return r;
  }
  function firstEl(step) { if (!step.el) return null; var t = targetRect(step); if (!t) return null; for (var i = 0; i < step.el.length; i++) { var e = $(step.el[i]); if (e && e.getBoundingClientRect().height) return e; } return null; }

  function place() {
    var step = STEPS[idx], r = targetRect(step), vh = window.innerHeight, pad = 8;
    var safeTop = 12, safeBot = 12;
    if (!r) {
      ov.classList.remove("hashole"); hole.style.display = "none";
      card.style.top = Math.max(safeTop, (vh - card.offsetHeight) / 2) + "px";
      return;
    }
    ov.classList.add("hashole"); hole.style.display = "block";
    hole.style.top = (r.top - pad) + "px"; hole.style.left = (r.left - pad) + "px";
    hole.style.width = (r.right - r.left + pad * 2) + "px"; hole.style.height = (r.bottom - r.top + pad * 2) + "px";
    var ch = card.offsetHeight, below = r.bottom + pad + 14, above = r.top - pad - 14 - ch;
    var top = (below + ch <= vh - safeBot) ? below : (above >= safeTop ? above : Math.max(safeTop, vh - ch - safeBot));
    card.style.top = top + "px";
  }
  function go(i) {
    idx = i;
    var step = STEPS[idx];
    card.querySelector(".tstep").textContent = (idx + 1) + " of " + STEPS.length;
    card.querySelector("h2").textContent = step.t;
    card.querySelector(".tb").textContent = step.b;
    card.querySelector(".tback").hidden = idx === 0;
    card.querySelector(".tskip").hidden = idx === STEPS.length - 1;
    card.querySelector(".tnext").textContent = step.nextLabel || (idx === 0 ? "Start" : (idx === STEPS.length - 1 ? "Done" : "Next"));
    card.querySelector(".tdots").innerHTML = STEPS.map(function (_, k) { return '<i class="' + (k === idx ? "on" : "") + '"></i>'; }).join("");
    var e = firstEl(step);
    if (e) {
      // bring the spot into view, leaving room for the card
      // scroll so the highlighted part and the card below it sit together, centred when there's room
      var r = targetRect(step), vh = window.innerHeight, total = (r.bottom - r.top) + 16 + 14 + card.offsetHeight;
      var wantTop = total + 24 <= vh ? Math.max(20, (vh - total) / 2) : 20;
      window.scrollBy(0, r.top - wantTop);
    }
    place();
    requestAnimationFrame(place);
    card.querySelector(".tnext").focus({ preventScroll: true });
  }
  function open() {
    prevOverflow = document.body.style.overflow; document.body.style.overflow = "hidden"; prevPad = document.body.style.paddingBottom; document.body.style.paddingBottom = "75vh";
    ov.hidden = false; go(0);
  }
  function close() {
    ov.hidden = true; document.body.style.overflow = prevOverflow; document.body.style.paddingBottom = prevPad;
    store.set(KEY, "1"); window.scrollTo(0, 0);
  }
  ov.querySelector(".tnext").addEventListener("click", function () {
    var step = STEPS[idx];
    if (step.go) { store.set(KEY, "1"); location.href = step.go; return; }
    if (idx < STEPS.length - 1) go(idx + 1); else close();
  });
  ov.querySelector(".tback").addEventListener("click", function () { if (idx > 0) go(idx - 1); });
  ov.querySelector(".tskip").addEventListener("click", close);
  ov.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") ov.querySelector(".tnext").click();
    else if (e.key === "ArrowLeft") ov.querySelector(".tback").click();
  });
  window.addEventListener("resize", function () { if (!ov.hidden) place(); });

  window.startTour = open;
  // runs the first time this form is opened, or when the timesheet tour hands over to it
  var handed = location.hash === "#tour";
  if (handed) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { } }
  if (handed || !store.get(KEY)) setTimeout(open, 600);
})();
