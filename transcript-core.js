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
      layout: "letterhead",   // "letterhead" = printed on CIT letterhead paper (no logo); "plain" = plain page
      letterhead: false,      // CIT logo at the top (plain page only)
      topMm: 60,              // letterhead: the Date block starts just below the printed logo block (ends ~57 mm)
      bottomMm: 34,           // letterhead: keep clear of the printed footer (starts ~268 mm)
      v: 3,
    };
  }

  const status = s => /^ab$/i.test(s) ? "Absent" : /^skip/i.test(s) ? "Not taken" : T(s) || "—";
  const markText = m => m == null || m === "" ? "-" : (Math.round(+m * 100) / 100).toString();
  const overallText = row => { const o = T(row.overall); return o ? o.toUpperCase() : "—"; };

  /* one A4 page (HTML string with class "page" so the PDF maker picks it up).
     opts.preview = true shows the letterhead behind it (screen preview only — never in the PDF). */
  function page(batch, row, opts = {}) {
    const P = { ...defaults(batch), ...opts };
    const completed = /complet/i.test(row.overall || "");
    const v = { levelName: P.levelName, name: row.name, index: row.index, studentNo: row.sid };
    const F = "font-family:'Times New Roman',Times,serif;";
    const lh = P.layout !== "plain", many = row.results.length > 5;
    const base = lh ? 11.5 : 12, headPt = lh ? 13.5 : 15, gap = lh ? 6 : 9;
    const cellPt = many ? base - 1 : base - (lh ? 0.5 : 0);
    const cell = `border:1px solid #000;padding:${many || lh ? "2px" : "3px"} 6px;font-size:${cellPt}pt;line-height:1.18;vertical-align:middle;`;
    const top = +P.topMm || 60, bottom = +P.bottomMm || 34;
    const pad = lh ? `${top}mm 18mm ${bottom}mm 20mm` : `${P.letterhead ? "9mm" : "25.4mm"} 25.4mm 10mm`;
    const bg = lh && P.preview ? "background:#fff url('assets/letterhead-preview.jpg') top left/100% 100% no-repeat;" : "";
    // like the printed CIT letters: Date / Reg. No. / Name under the logo on the left, colons lined up, then Dear Candidate
    const row3 = (k, val, bold) => `<tr><td style="padding:0 6px 1px 0;white-space:nowrap;vertical-align:top">${bold ? "<b>" + k + "</b>" : k}</td><td style="padding:0 6px 1px 0;vertical-align:top">${bold ? "<b>:</b>" : ":"}</td><td style="padding:0 0 1px;vertical-align:top">${bold ? "<b>" + esc(val) + "</b>" : esc(val)}</td></tr>`;
    const topBlock = `<table style="border-collapse:collapse;${F}font-size:${base}pt;line-height:1.3">${row3("Date", longDate(P.date))}${row3("Reg. No.", row.sid || "", true)}${row3("Student Name", row.name || "")}</table>
  <div style="margin-top:${lh ? 9 : 10}pt">Dear Candidate,</div>`;
    const ul = lh ? "text-decoration:underline;text-underline-offset:2px;" : "";
    return `<div class="page tpage" style="${F}${bg}padding:${pad};color:#000;font-size:${base}pt;line-height:${lh ? 1.26 : 1.28}">
  ${!lh && P.letterhead ? `<div style="text-align:center;margin-bottom:4mm"><img src="assets/logo.png" alt="" style="height:17mm"></div>` : ""}
  ${topBlock}
  <div style="text-align:center;font-weight:bold;font-size:${headPt}pt;line-height:1.22;margin-top:${lh ? 9 : 10}pt;${ul}">EXAMINATION RESULTS</div>
  <div style="text-align:center;font-weight:bold;font-size:${headPt}pt;line-height:1.22;${ul}">${esc(P.examName)}</div>
  <div style="text-align:center;font-weight:bold;font-size:${headPt}pt;line-height:1.22;${ul}">${esc(P.examMonth)}</div>
  <div style="text-align:center;font-weight:bold;margin-top:${gap}pt;${ul}">Index No: ${esc(row.index || "")}</div>
  <div style="text-align:center;font-weight:bold;margin-top:2pt">Overall Result: ${esc(overallText(row))}</div>
  <div style="text-align:justify;margin-top:${gap + 1}pt">We herewith confirm the following marks obtained by you at the above examination held in ${esc(P.heldIn)} at ${esc(P.venue)}.</div>
  <div style="text-align:justify;margin-top:${lh ? 4 : 6}pt">The results are stated against the respective subjects.</div>
  <table style="width:100%;border-collapse:collapse;margin-top:${gap}pt;${F}">
    <colgroup><col style="width:13%"><col style="width:49%"><col style="width:13%"><col style="width:25%"></colgroup>
    <tr><th style="${cell}text-align:center">Subject Code</th><th style="${cell}text-align:center">Description of the Subjects</th><th style="${cell}text-align:center">Marks (100%)</th><th style="${cell}text-align:center">Subject Status</th></tr>
    ${row.results.map(r => `<tr><td style="${cell}text-align:center;white-space:nowrap">${esc(T(r.code))}</td><td style="${cell}text-align:left">${esc(r.name)}</td><td style="${cell}text-align:center">${esc(markText(r.marks))}</td><td style="${cell}text-align:center">${esc(status(r.status))}</td></tr>`).join("")}
  </table>
  <div style="text-align:center;font-weight:bold;margin-top:${gap}pt">${esc(P.passMark)}</div>
  ${completed && P.completedLine ? `<div style="font-weight:bold;margin-top:${gap}pt">${esc(fill(P.completedLine, v))}</div>` : ""}
  <div style="text-align:justify;margin-top:${gap}pt">${esc(P.notice)}</div>
  <div style="margin-top:${lh ? 9 : 12}pt">Yours faithfully,</div>
  <div style="height:${lh ? 11 : 12}mm"></div>
  <div>${esc(P.signName)}</div>
  <div>${esc(P.signTitle)}</div>
  <div>${esc(P.signOrg)}</div>
</div>`;
  }

  /* the email that carries the transcript PDF — same look as the other CIT emails (Arial, table layout) */
  function email(batch, row, opts = {}) {
    const P = { ...defaults(batch), ...opts };
    const level = T(P.levelName) || "examination", held = T(P.heldIn).replace(/\s*-\s*/, " ");
    const file = fileName(row), examLine = `${level} Examination – ${held}`.replace(/\s+–\s*$/, "");
    const subject = `Examination results transcript – ${level} – ${held}`.replace(/\s+–\s*$/, "");
    const text = [`Dear ${row.name},`, "",
      `Please find attached your official examination results transcript for the ${level} Examination held in ${held}.`, "",
      `Student No: ${row.sid || "—"}`, `Index No:   ${row.index || "—"}`, `Overall result: ${T(row.overall).toUpperCase() || "—"}`, "",
      `Attachment: ${file}`, "",
      "Please keep this transcript for your records. If you have any questions, please reply to this email.", "",
      "Yours faithfully,", P.signName, P.signTitle, P.signOrg].join("\n");
    const F = "font-family:Arial,Helvetica,sans-serif;", BLUE = "#0b4aa2", INK = "#1f2937", MUTED = "#6b7280", LINE = "#e5e7eb";
    const box = (l, v) => `<td style="background-color:#f5f7fb;border-left:4px solid ${BLUE};padding:11px 12px" valign="top"><div style="${F}font-size:11px;letter-spacing:1px;color:${MUTED};font-weight:bold">${l}</div><div style="${F}font-size:15px;color:${INK};font-weight:bold;margin-top:4px">${esc(v || "—")}</div></td>`;
    const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef2f7">
  <tr><td align="center" style="padding:20px 8px">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid ${LINE};border-radius:12px">
      <tr><td style="background-color:${BLUE};padding:24px 24px 20px;border-radius:11px 11px 0 0">
        <div style="${F}font-size:11px;letter-spacing:2px;color:#c7d7f5;font-weight:bold">CHARTERED INSTITUTE OF TAXATION OF SRI LANKA</div>
        <div style="${F}font-size:24px;line-height:30px;color:#ffffff;font-weight:bold;margin-top:8px">Examination Results Transcript</div>
        <div style="${F}font-size:14px;line-height:20px;color:#dbe6fb;margin-top:4px">${esc(examLine)}</div>
      </td></tr>
      <tr><td style="background-color:#d4a537;height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>
      <tr><td style="padding:24px 24px 4px">
        <div style="${F}font-size:16px;line-height:24px;color:${INK}">Dear <b>${esc(row.name)}</b>,</div>
        <div style="${F}font-size:14px;line-height:22px;color:${INK};margin-top:12px">Please find attached your <b>official examination results transcript</b> for the ${esc(level)} Examination held in ${esc(held)}.</div>
      </td></tr>
      <tr><td style="padding:16px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${box("STUDENT NO", row.sid)}<td width="10" style="font-size:0">&nbsp;</td>${box("INDEX NO", row.index)}</tr></table>
      </td></tr>
      <tr><td style="padding:16px 24px 4px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px dashed #9db5e0;border-radius:10px;border-collapse:separate;background-color:#f6f9ff">
          <tr><td width="52" align="center" style="padding:14px 0 14px 14px" valign="middle">
              <div style="${F}width:38px;height:46px;line-height:46px;background-color:#c5221f;color:#ffffff;font-size:11px;font-weight:bold;border-radius:4px;text-align:center">PDF</div></td>
            <td style="padding:14px" valign="middle">
              <div style="${F}font-size:14px;font-weight:bold;color:${INK}">${esc(file)}</div>
              <div style="${F}font-size:12px;color:${MUTED};margin-top:3px">Attached to this email · ${esc(level)} – ${esc(held)}</div></td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:20px 24px 0">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">Please keep this transcript for your records. If you have any questions, please reply to this email.</div>
      </td></tr>
      <tr><td style="padding:20px 24px 26px">
        <div style="${F}font-size:14px;line-height:22px;color:${INK}">Yours faithfully,</div>
        <div style="${F}font-size:15px;line-height:22px;color:${BLUE};font-weight:bold;margin-top:10px">${esc(P.signName)}</div>
        <div style="${F}font-size:13px;line-height:20px;color:${INK}">${esc(P.signTitle)}</div>
        <div style="${F}font-size:13px;line-height:20px;color:${MUTED}">${esc(P.signOrg)}</div>
      </td></tr>
      <tr><td style="background-color:#f5f7fb;border-top:1px solid ${LINE};padding:14px 24px;border-radius:0 0 11px 11px">
        <div style="${F}font-size:12px;line-height:18px;color:${MUTED}">Chartered Institute of Taxation of Sri Lanka · No. 484, Havelock Road, Colombo 06 · info@citsl.lk · 011 205 5201</div>
      </td></tr>
    </table>
  </td></tr>
</table>`;
    return { subject, text, html, filename: file };
  }

  const fileName = row => `${String(row.sid || row.index || row.name || "transcript").replace(/[\\/:*?"<>|]+/g, "-")} - Transcript.pdf`;
  const api = { page, email, defaults, fileName, longDate };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Transcript = api;
})(typeof window !== "undefined" ? window : globalThis);
