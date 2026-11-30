/* CIT Student Hub — Admissions: how many students sit each subject (and each exam day / venue).
   Shown under the timetable in an exam; updates as soon as a subject pill is changed. */
"use strict";

function subjectCounts(e) {
  const n = e.candidates.length;
  const subs = e.subjects.map(s => {
    let sit = 0, ex = 0;
    for (const c of e.candidates) { const v = c.status?.[s.id] || ""; if (v === "X") sit++; else if (v) ex++; }
    return { s, sit, ex, none: n - sit - ex };
  });
  const anyPaper = e.candidates.filter(c => e.subjects.some(s => c.status?.[s.id] === "X")).length;
  // by exam day + venue (for booking halls / invigilators): students counted once per day per venue
  const slots = new Map();
  for (const s of e.subjects) {
    if (!s.date) continue;
    const venue = e.type === "external" ? (s.venue || "—") : (e.place || "—");
    const k = s.date + "|" + venue;
    const slot = slots.get(k) || { date: s.date, venue, subjects: [], students: new Set() };
    slot.subjects.push(s);
    for (const c of e.candidates) if (c.status?.[s.id] === "X") slot.students.add(c.id);
    slots.set(k, slot);
  }
  return { n, subs, anyPaper, papers: subs.reduce((a, x) => a + x.sit, 0), slots: [...slots.values()].sort((a, b) => a.date.localeCompare(b.date) || a.venue.localeCompare(b.venue)) };
}

function subjectCountsHtml(e) {
  const C = subjectCounts(e);
  if (!C.n) return `<div class="card subjcount empty-sc"><div class="muted">Add candidates to see how many students sit each subject.</div></div>`;
  const max = Math.max(1, ...C.subs.map(x => x.sit));
  const day = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : "No date";
  return `<div class="card subjcount" id="subjCount">
    <div class="sc-kpis">
      <div><b>${C.n}</b><span>candidates</span></div>
      <div><b>${C.anyPaper}</b><span>sitting at least one paper</span></div>
      <div><b>${C.papers}</b><span>papers in total</span></div>
    </div>
    <div class="sc-scroll"><table class="sctab">
      <thead><tr><th>Subject</th><th>Date</th>${e.type === "external" ? "<th>Venue</th>" : ""}<th class="r">Sitting</th><th class="r">Exempted</th><th class="r">Not applied</th></tr></thead>
      <tbody>${C.subs.map(x => `<tr>
        <td>${x.s.code ? `<span class="sc-code">${esc(x.s.code)}</span>` : ""}${esc(x.s.name)}</td>
        <td class="nw">${esc(day(x.s.date))}</td>
        ${e.type === "external" ? `<td class="nw">${esc(x.s.venue || "—")}</td>` : ""}
        <td class="r sit"><span class="sc-bar"><i style="width:${(100 * x.sit / max).toFixed(1)}%"></i></span><b>${x.sit}</b></td>
        <td class="r">${x.ex || "–"}</td>
        <td class="r muted">${x.none || "–"}</td></tr>`).join("")}</tbody>
    </table></div>
    ${C.slots.length ? `<div class="sc-slots"><small class="k">By exam day &amp; venue</small>
      <div class="sc-slotgrid">${C.slots.map(t => `<div class="sc-slot"><b>${t.students.size}</b><span>${esc(day(t.date))} · ${esc(t.venue)}</span><small>${esc(t.subjects.map(s => s.code || s.name).join(", "))}</small></div>`).join("")}</div></div>` : ""}
  </div>`;
}

function exportSubjectCounts(e) {
  const C = subjectCounts(e);
  const rows = C.subs.map(x => ({ Code: x.s.code, Subject: x.s.name, Date: x.s.date, ...(e.type === "external" ? { Venue: x.s.venue } : {}), Sitting: x.sit, Exempted: x.ex, "Not applied": x.none }));
  rows.push({ Code: "", Subject: "Total papers", Date: "", ...(e.type === "external" ? { Venue: "" } : {}), Sitting: C.papers, Exempted: "", "Not applied": "" });
  xlsxDownload(rows, "Students per subject", `students-per-subject-${(e.level || "exam").replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/* put it under the timetable in the exam editor */
const _renderEditorSC = renderEditor;
renderEditor = function () {
  _renderEditorSC();
  const e = cur; if (!e) return;
  const timetable = $("#subs")?.closest(".card"); if (!timetable) return;
  timetable.insertAdjacentHTML("afterend", `<div class="h2row"><h2>Students per subject</h2>${e.candidates.length ? `<button class="link" id="scExport">Export</button>` : ""}</div><div id="scBox">${subjectCountsHtml(e)}</div>`);
  if ($("#scExport")) $("#scExport").onclick = () => exportSubjectCounts(e);
  // a date / venue / name change in the timetable updates the numbers too
  const refresh = () => { if ($("#scBox")) $("#scBox").innerHTML = subjectCountsHtml(e); };
  $("#subs").addEventListener("change", refresh);
};
/* keep the numbers live when a subject pill is clicked or the timetable changes */
const _renderCandsSC = renderCands;
renderCands = function () { _renderCandsSC(); if (cur && $("#scBox")) $("#scBox").innerHTML = subjectCountsHtml(cur); };
