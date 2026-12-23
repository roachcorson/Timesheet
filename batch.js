/* Several timesheets at once: "Save and start next day" keeps finished days on this phone,
   and Email PDF / Download PDF then send every saved day plus the one on screen, one PDF per day.
   Name, AUTH and the signature carry over to the next day. */
(function () {
  "use strict";
  if (!document.getElementById("tbl") || typeof buildPdf !== "function") return;
  var KEY = "ts-batch";
  var list = [];
  try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { list = []; }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { say("This phone is out of space for saved timesheets. Send the ones you have first."); } }

  /* ---------- reading and writing the form ---------- */
  function snap() {
    var f = {}; IDS.forEach(function (i) { f[i] = $(i).value; });
    return { f: f, lines: lns().map(function (l) { return l.value; }), sig: sigDirty ? cv.toDataURL("image/png") : "", base: sigBase };
  }
  function put(s) {
    return new Promise(function (res) {
      IDS.forEach(function (i) { $(i).value = s.f[i] || ""; });
      lns().forEach(function (l, i) { l.value = s.lines[i] || ""; });
      calc();
      cx.clearRect(0, 0, cv.width, cv.height); sigDirty = false; sigBase = s.base == null ? null : s.base;
      if (!s.sig) return res();
      var im = new Image();
      im.onload = function () { cx.drawImage(im, 0, 0, cv.width, cv.height); sigDirty = true; res(); };
      im.onerror = function () { res(); };
      im.src = s.sig;
    });
  }
  function hasWork(s) {
    return ["s1", "s2", "e1", "e2", "reg", "rev", "wo", "ot", "dt", "tib", "pib", "pibot", "pibdt"].some(function (k) { return (s.f[k] || "").trim(); }) ||
      s.lines.some(function (l) { return l.trim(); });
  }
  function dayLabel(iso) {
    if (!iso) return "No date";
    return new Date(iso + "T00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
  }
  function hours(s) { var t = (s.f.total || "").trim(); return t ? t + (t === "1" ? " hr" : " hrs") : "no hours"; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- the list card and the new button ---------- */
  var st = document.createElement("style");
  st.textContent =
    ".batch[hidden]{display:none}" +
    ".batch ul{list-style:none;margin:0;padding:0}" +
    ".batch li{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--rule)}" +
    ".batch li:first-child{border-top:0}" +
    ".batch .bday{flex:1;min-width:0;color:var(--ink);font-size:17px;font-weight:700}" +
    ".batch .bday small{display:block;color:var(--mute);font-size:15px;font-weight:600}" +
    ".batch li button{min-height:44px;padding:6px 12px;font-size:15px}" +
    ".batch .bnote{margin:10px 0 0;color:var(--mute);font-size:15px}" +
    ".batch .bclear{width:100%;margin-top:12px}" +
    ".busy{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(8,6,30,.7);color:#fff;font-size:22px;font-weight:800;text-align:center}" +
    ".busy[hidden]{display:none}";
  document.head.appendChild(st);

  var actions = document.querySelector(".actions");
  var card = document.createElement("section");
  card.className = "card batch"; card.id = "batch"; card.hidden = true;
  card.innerHTML = '<h2>Ready to send</h2><ul id="blist"></ul><p class="bnote"></p><button type="button" class="alt bclear" id="bclear">Clear sent timesheets</button>';
  actions.parentNode.insertBefore(card, actions);

  var next = document.createElement("button");
  next.type = "button"; next.className = "alt"; next.id = "nextday"; next.textContent = "Save and start next day";
  actions.insertBefore(next, $("dl"));

  function current() { var s = snap(); return hasWork(s) ? s : null; }
  function draw() {
    list.sort(function (a, b) { return (a.f.date || "9").localeCompare(b.f.date || "9"); });
    card.hidden = !list.length;
    $("blist").innerHTML = list.map(function (s, i) {
      return '<li><span class="bday">' + esc(dayLabel(s.f.date)) + "<small>" + esc(hours(s)) + (s.f.wo ? " \u00b7 WO " + esc(s.f.wo) : "") + "</small></span>" +
        '<button type="button" class="alt" data-edit="' + i + '">Edit</button><button type="button" class="alt" data-rm="' + i + '">Remove</button></li>';
    }).join("");
    var cur = current(), n = list.length + (cur ? 1 : 0);
    card.querySelector(".bnote").textContent = cur
      ? "Email PDF sends these and the day on screen, one PDF each."
      : "Email PDF sends these, one PDF each.";
    $("send").textContent = list.length ? "Email PDF (" + n + ")" : "Email PDF";
    $("dl").textContent = list.length ? "Download PDF (" + n + ")" : "Download PDF";
  }
  document.addEventListener("input", function () { if (list.length) draw(); });

  /* ---------- save and start the next day ---------- */
  next.addEventListener("click", function () {
    var s = snap();
    if (!s.f.date) { say("Add the date first, so each day can be told apart."); $("date").focus(); return; }
    if (!hasWork(s)) {
      say("Fill in this day before saving it."); return;
    }
    list.push(s); keep();
    // next day: keep name, AUTH and signature; clear the rest; date moves on one day
    var d = new Date(s.f.date + "T00:00"); d.setDate(d.getDate() + 1);
    var p = function (x) { return String(x).padStart(2, "0"); };
    IDS.forEach(function (i) { if (i !== "name" && i !== "auth") $(i).value = ""; });
    lns().forEach(function (l) { l.value = ""; });
    $("date").value = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    manualTotal = manualReg = false; calc(); save();
    draw();
    say(dayLabel(s.f.date) + " saved. Fill in " + dayLabel($("date").value) + " next, or change the date.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* ---------- edit or remove a saved day ---------- */
  $("blist").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rm != null) {
      if (b.dataset.arm !== "1") { b.dataset.arm = "1"; b.textContent = "Tap again"; setTimeout(function () { if (b.isConnected) { b.dataset.arm = ""; b.textContent = "Remove"; } }, 4000); return; }
      var gone = list.splice(+b.dataset.rm, 1)[0]; keep(); draw(); say(dayLabel(gone.f.date) + " removed.");
    } else if (b.dataset.edit != null) {
      var i = +b.dataset.edit, pick = list[i], cur = current();
      list.splice(i, 1);
      if (cur) list.push(cur); // the day on screen goes into the list, so nothing is lost
      keep();
      put(pick).then(function () { save(); saveSig(); draw(); say(dayLabel(pick.f.date) + " is back on the form. Tap Save and start next day when it\u2019s right." + (cur ? " The day you were on was saved to the list." : "")); window.scrollTo({ top: 0, behavior: "smooth" }); });
    }
  });

  /* ---------- clear after sending ---------- */
  $("bclear").addEventListener("click", function () {
    var b = $("bclear");
    if (b.dataset.arm !== "1") { b.dataset.arm = "1"; b.textContent = "Tap again to clear the list"; setTimeout(function () { b.dataset.arm = ""; b.textContent = "Clear sent timesheets"; }, 4000); return; }
    b.dataset.arm = ""; b.textContent = "Clear sent timesheets";
    var n = list.length; list = []; keep();
    IDS.forEach(function (i) { if (i !== "name" && i !== "auth") $(i).value = ""; });
    lns().forEach(function (l) { l.value = ""; });
    manualTotal = manualReg = false; calc(); save(); draw();
    say("Cleared " + n + (n === 1 ? " timesheet" : " timesheets") + ". Your name, AUTH and signature were kept.");
  });

  /* ---------- making the PDFs ---------- */
  function items() { var c = current(); return list.slice().concat(c ? [c] : []); }
  function makeAll() {
    var all = items(), here = snap(), out = [], names = {};
    var chain = Promise.resolve();
    all.forEach(function (s) {
      chain = chain.then(function () { return put(s); }).then(function () {
        var D = buildPdf(), n = fileName("Timesheet", s.f.date);
        if (names[n]) n = n.replace(/\.pdf$/, "_" + (++names[n]) + ".pdf"); else names[n] = 1;
        out.push({ doc: D, name: n, s: s });
      });
    });
    function restore() { return put(here).then(calc); }
    return chain.then(function () { return restore().then(function () { return out; }); },
      function (e) { return restore().then(function () { throw e; }); });
  }
  function summary(all) {
    var ds = all.map(function (x) { return x.s.f.date; }).filter(Boolean).sort();
    var who = ($("name").value || "").trim();
    var span = ds.length ? (ds.length > 1 ? dayLabel(ds[0]) + " to " + dayLabel(ds[ds.length - 1]) : dayLabel(ds[0])) : "";
    return ("Timesheets " + span + " " + who).replace(/\s+/g, " ").trim();
  }

  /* one build at a time: a second tap while the form is showing another day would send the wrong day */
  var busy = false;
  var cover = document.createElement("div");
  cover.className = "busy"; cover.hidden = true; cover.setAttribute("role", "alert");
  document.body.appendChild(cover);
  function build() {
    busy = true;
    if (document.activeElement) document.activeElement.blur();
    cover.textContent = "Making " + items().length + " PDFs\u2026 please wait";
    cover.hidden = false;
    // stays locked a moment longer so a late tap is ignored too
    function free() { cover.hidden = true; setTimeout(function () { busy = false; }, 700); }
    return new Promise(function (res) { setTimeout(res, 50); }).then(makeAll)
      .then(function (all) { free(); return all; }, function (e) { free(); throw e; });
  }

  var origSend = $("send").onclick, origDl = $("dl").onclick;
  $("send").onclick = function (ev) {
    if (busy) return;
    if (!list.length) return origSend.call(this, ev);
    say("Making " + items().length + " PDFs\u2026");
    build().then(function (all) {
      var files = all.map(function (x) { return new File([x.doc.output("blob")], x.name, { type: "application/pdf" }); });
      var subj = summary(all), body = "Timesheets attached: " + all.map(function (x) { return dayLabel(x.s.f.date); }).join(", ") + ".";
      if (navigator.canShare && navigator.canShare({ files: files })) {
        return navigator.share({ files: files, title: subj, text: body }).then(function () {
          say("Choose your mail app, add the address and send. Once it\u2019s sent, tap Clear sent timesheets.");
        });
      }
      all.forEach(function (x) { x.doc.save(x.name); });
      location.href = "mailto:?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
      say(all.length + " PDFs downloaded. Attach them to the email that opened, then tap Clear sent timesheets.");
    }).catch(function (e) { if (!e || e.name !== "AbortError") say("Could not send. Use Download PDF, then attach the files to an email."); });
  };
  $("dl").onclick = function (ev) {
    if (busy) return;
    if (!list.length) return origDl.call(this, ev);
    build().then(function (all) {
      all.forEach(function (x, i) { setTimeout(function () { x.doc.save(x.name); }, i * 400); });
      say(all.length + " PDFs saved to your device. If your phone asks, allow more than one download.");
    }).catch(function () { say("Could not create the PDFs. Try again."); });
  };

  draw();
})();
