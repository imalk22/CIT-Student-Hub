/* CIT Student Hub — exam results transcript (letter) for one student, as an A4 page (no DOM; testable in Node).
 * Follows "Analyst 2 Result Sheet Structure": Times New Roman 12pt, 1-inch margins, Date / Reg. No. / Student Name,
 * EXAMINATION RESULTS + exam name + month, Index No + Overall Result, the marks table (Subject Code · Description ·
 * Marks (100%) · Subject Status), pass-mark note, congratulation line when completed, re-evaluation notice, signature.
 * The date, exam name, month and "held in" text are set per exam. */
(function (root) {
  "use strict";
  const T = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (t, v) => String(t || "").replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const longDate = iso => { const d = new Date(String(iso || "").slice(0, 10) + "T00:00:00"); return isNaN(d) ? T(iso) : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

  /* sensible defaults from the results list, e.g. "Analyst Level 2 (2025 B1 English Medium) - August 2026 Exam Results" */
  function defaults(batch) {
    const title = T(batch.title), lvl = T(batch.level);
    const roman = lvl.replace(/\blevel\s*1\b/i, "Level I").replace(/\blevel\s*2\b/i, "Level II").replace(/^application$/i, "Application Level").replace(/^advisory$/i, "Advisory Level");
    const m = title.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s*[-–]?\s*(20\d\d)/i);
    const month = m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}` : "", year = m ? m[2] : "";
    return {
      date: new Date().toISOString().slice(0, 10),
      examName: (roman ? roman + " Examination" : "Examination").toUpperCase(),
      examMonth: (month && year ? `${month} ${year}` : "").toUpperCase(),
      heldIn: month && year ? `${month} - ${year}` : "",
      venue: "the Chartered Institute of Taxation of Sri Lanka, No 484, Havelock Road, Colombo 06",
      levelName: roman || "the",
      passMark: "The minimum passing mark for each examination paper is 50 out of 100.",
      completedLine: "You have completed the {levelName} Examination. We congratulate on your outstanding achievement.",
      notice: "All results have been determined through a meticulous and rigorous evaluation process. In adherence to the Institute’s commitment to maintaining the highest standards of academic integrity, No requests for re-evaluation, re-scrutiny, or modifications of the published results will be entertained.",
      signName: "Prof. Kennedy D Gunawardana",
      signTitle: "Chief Executive Officer",
      signOrg: "Chartered Institute of Taxation of Sri Lanka",
      letterhead: true,
    };
  }

  const status = s => /^ab$/i.test(s) ? "Absent" : /^skip/i.test(s) ? "Not taken" : T(s) || "—";
  const markText = m => m == null || m === "" ? "-" : (Math.round(+m * 100) / 100).toString();
  const overallText = row => { const o = T(row.overall); return o ? o.toUpperCase() : "—"; };

  /* one A4 page (HTML string with class "page" so the PDF maker picks it up) */
  function page(batch, row, opts = {}) {
    const P = { ...defaults(batch), ...opts };
    const completed = /complet/i.test(row.overall || "");
    const v = { levelName: P.levelName, name: row.name, index: row.index, studentNo: row.sid };
    const F = "font-family:'Times New Roman',Times,serif;";
    const many = row.results.length > 5;
    const cell = `border:1px solid #000;padding:${many ? "2px" : "3px"} 6px;font-size:${many ? "11pt" : "12pt"};line-height:1.2;vertical-align:middle;`;
    return `<div class="page tpage" style="${F}padding:${P.letterhead ? "9mm" : "25.4mm"} 25.4mm 10mm;color:#000;font-size:12pt;line-height:1.28">
  ${P.letterhead ? `<div style="text-align:center;margin-bottom:4mm"><img src="assets/logo.png" alt="" style="height:17mm"></div>` : ""}
  <div style="text-align:justify">Date:&nbsp; ${esc(longDate(P.date))}</div>
  <div style="margin-top:8pt"><b>Reg. No.:&nbsp; ${esc(row.sid || "")}</b></div>
  <div style="margin-top:4pt">Student Name:&nbsp; ${esc(row.name || "")}</div>
  <div style="margin-top:10pt">Dear Candidate,</div>
  <div style="text-align:center;font-weight:bold;font-size:15pt;line-height:1.25;margin-top:10pt">EXAMINATION RESULTS</div>
  <div style="text-align:center;font-weight:bold;font-size:15pt;line-height:1.25">${esc(P.examName)}</div>
  <div style="text-align:center;font-weight:bold;font-size:15pt;line-height:1.25">${esc(P.examMonth)}</div>
  <div style="text-align:center;font-weight:bold;margin-top:9pt">Index No: ${esc(row.index || "")}</div>
  <div style="text-align:center;font-weight:bold;margin-top:3pt">Overall Result: ${esc(overallText(row))}</div>
  <div style="text-align:justify;margin-top:10pt">We herewith confirm the following marks obtained by you at the above examination held in ${esc(P.heldIn)} at ${esc(P.venue)}.</div>
  <div style="text-align:justify;margin-top:6pt">The results are stated against the respective subjects.</div>
  <table style="width:100%;border-collapse:collapse;margin-top:9pt;${F}">
    <colgroup><col style="width:13%"><col style="width:49%"><col style="width:13%"><col style="width:25%"></colgroup>
    <tr><th style="${cell}text-align:center">Subject Code</th><th style="${cell}text-align:center">Description of the Subjects</th><th style="${cell}text-align:center">Marks (100%)</th><th style="${cell}text-align:center">Subject Status</th></tr>
    ${row.results.map(r => `<tr><td style="${cell}text-align:center;white-space:nowrap">${esc(T(r.code))}</td><td style="${cell}text-align:left">${esc(r.name)}</td><td style="${cell}text-align:center">${esc(markText(r.marks))}</td><td style="${cell}text-align:center">${esc(status(r.status))}</td></tr>`).join("")}
  </table>
  <div style="text-align:center;font-weight:bold;margin-top:9pt">${esc(P.passMark)}</div>
  ${completed && P.completedLine ? `<div style="font-weight:bold;margin-top:9pt">${esc(fill(P.completedLine, v))}</div>` : ""}
  <div style="text-align:justify;margin-top:9pt">${esc(P.notice)}</div>
  <div style="margin-top:12pt">Yours faithfully,</div>
  <div style="height:12mm"></div>
  <div>${esc(P.signName)}</div>
  <div>${esc(P.signTitle)}</div>
  <div>${esc(P.signOrg)}</div>
</div>`;
  }

  const fileName = row => `${String(row.sid || row.index || row.name || "transcript").replace(/[\\/:*?"<>|]+/g, "-")} - Transcript.pdf`;
  const api = { page, defaults, fileName, longDate };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Transcript = api;
})(typeof window !== "undefined" ? window : globalThis);
