/* CIT Student Hub — exam results transcript (letter) for one student, as an A4 page (no DOM; testable in Node).
 * Follows "Analyst 2 Result Sheet Structure" (Word): Aptos 12pt (template 11pt, enlarged as asked), headings Aptos 16pt bold, Date / Reg. No. / Student Name,
 * EXAMINATION RESULTS + two heading lines, Index No + Overall Result, the marks table (Subject Code · Description ·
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
    // "(2025 B1 English Medium)" → "(ENGLISH MEDIUM) 2025/B1", as in the Word template
    const g = title.match(/\(\s*(20\d\d)\s*[\/ -]?\s*(B\d+)\s*(English|Sinhala|Tamil)\s*Medium\s*\)/i);
    const group = g ? ` – (${g[3].toUpperCase()} MEDIUM) ${g[1]}/${g[2].toUpperCase()}` : "";
    return {
      date: new Date().toISOString().slice(0, 10),
      examName: ((roman || "") + group).toUpperCase().trim(),                              // heading line 2
      examMonth: ("Examination" + (month && year ? ` - ${month} ${year}` : "")).toUpperCase(), // heading line 3
      heldIn: month && year ? `${month} ${year}` : "",
      venue: "the Chartered Institute of Taxation of Sri Lanka, No 484, Havelock Road, Colombo 06",
      levelName: roman || "the",
      passMark: "The minimum passing mark for each examination paper is 50 out of 100.",
      // closing line by overall result (level in Roman numerals, e.g. "Analyst Level II")
      lineCompleted: `You have Completed the ${roman || lvl} Examination. We congratulate you on your outstanding achievement.`,
      lineReReferred: `You have Re-Referred the ${roman || lvl} Examination. The Institute hopes that you will do well at your next attempt.`,
      lineReferred: `You have Referred the ${roman || lvl} Examination. The Institute hopes that you will do well at your next attempt.`,
      lineFailed: `You have Failed the ${roman || lvl} Examination. The Institute hopes that you will do well at your next attempt.`,
      lineAbsent: "You have been absent for the whole examination.",
      notice: "All results have been determined through a meticulous and rigorous evaluation process. In adherence to the Institute’s commitment to maintaining the highest standards of academic integrity, No requests for re-evaluation, re-scrutiny, or modifications of the published results will be entertained.",
      signName: "Prof. Kennedy D Gunawardana",
      signTitle: "Chief Executive Officer",
      signOrg: "Chartered Institute of Taxation of Sri Lanka",
      layout: "letterhead",   // "letterhead" = printed on CIT letterhead paper (no logo); "plain" = plain page
      letterhead: false,      // CIT logo at the top (plain page only)
      topMm: 50,              // letterhead: Date + Reg. No. sit left of the printed logo; the Student Name line starts just below it (~57 mm)
      bottomMm: 34,           // letterhead: keep clear of the printed footer (starts ~268 mm)
      v: 6,
    };
  }

  /* which closing line a student gets, from the Overall Result in the Excel */
  function closingKey(row) {
    const o = T(row.overall).toLowerCase();
    if (/complet/.test(o)) return "lineCompleted";
    if (/re-?\s*refer/.test(o)) return "lineReReferred";
    if (/refer/.test(o)) return "lineReferred";
    if (/fail/.test(o)) return "lineFailed";
    if (/absent/.test(o)) return "lineAbsent";
    return "";
  }

  const status = s => /^ab$/i.test(s) ? "Absent" : /^skip/i.test(s) ? "Not taken" : T(s) || "—";
  const markText = m => m == null || m === "" ? "-" : (Math.round(+m * 100) / 100).toString();
  const overallText = row => { const o = T(row.overall); return o ? o.toUpperCase() : "—"; };

  /* one A4 page (HTML string with class "page" so the PDF maker picks it up).
     Fonts and spacing follow the Word template: Aptos 12pt single-spaced, headings 16pt bold, the "We herewith…" and
     notice paragraphs at 1.15 lines, table rows at 1.5 lines, blank lines between the blocks.
     opts.preview = true shows the letterhead behind it (screen preview only — never in the PDF). */
  const FONT = "font-family:Aptos,'Aptos Display',Calibri,Carlito,'Segoe UI',Arial,sans-serif;";
  function page(batch, row, opts = {}) {
    const P = { ...defaults(batch), ...opts };
    const closing = T(P[closingKey(row)] || "");
    const v = { levelName: P.levelName, name: row.name, index: row.index, studentNo: row.sid };
    const F = opts.font ? `font-family:${opts.font};` : FONT;
    const lh = true, n = row.results.length;   // always printed on the CIT letterhead paper
    const LINE = 1.2;                                     // Word "single" line for Aptos
    const bl = n > 6 ? 2 : n > 5 ? 3 : 4;                 // a blank line between blocks (pt), tighter for long lists
    const rowLine = n > 6 ? 1.2 : n > 5 ? 1.22 : 1.3;      // table rows (1.5 lines in Word, tightened for 12pt text)
    // Word table: 0.5pt single borders, header row bold and at the top of the cell (6pt above), body rows plain
    const cell = `border:0.5pt solid #000;padding:0 5px;font-size:12pt;line-height:${rowLine};vertical-align:middle;font-weight:normal;`;
    const head = `border:0.5pt solid #000;padding:4pt 5px 2pt;font-size:12pt;line-height:${LINE};vertical-align:top;text-align:center;font-weight:bold;`;
    const top = Math.max(40, +P.topMm || 50), bottom = +P.bottomMm || 34;   // the Date block sits left of the logo; the headings come below it
    const pad = lh ? `${top}mm 16mm ${bottom}mm 18mm` : `${P.letterhead ? "9mm" : "25.4mm"} 24.3mm 10mm 25.4mm`;
    const bg = lh && P.preview ? "background:#fff url('assets/letterhead-preview.jpg') top left/100% 100% no-repeat;" : "";
    const row3 = (k, val) => `<tr><td style="padding:0 8px 0 0;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:0 8px 0 0;vertical-align:top">:</td><td style="padding:0;vertical-align:top">${esc(val)}</td></tr>`;
    const H = `text-align:center;font-weight:bold;font-size:16pt;line-height:1.12`;
    return `<div class="page tpage" style="${F}${bg}padding:${pad};color:#000;font-size:12pt;line-height:${LINE};display:flex;flex-direction:column">
  ${!lh && P.letterhead ? `<div style="text-align:center;margin-bottom:4mm"><img src="assets/logo.png" alt="" style="height:17mm"></div>` : ""}
  <table style="align-self:flex-start;border-collapse:collapse;${F}font-size:12pt;line-height:${LINE}">${row3("Date", longDate(P.date))}${row3("Reg. No.", row.sid || "")}${row3("Student Name", row.name || "")}</table>
  <div style="margin-top:12pt;line-height:1.5">Dear Candidate,</div>
  <div style="${H}">EXAMINATION RESULTS</div>
  <div style="${H}">${esc(P.examName)}</div>
  <div style="${H}">${esc(P.examMonth)}</div>
  <div style="text-align:center;font-weight:bold">Index No: ${esc(row.index || "")}</div>
  <div style="text-align:center;font-weight:bold;margin-top:${bl}pt">Overall Result: ${esc(overallText(row))}</div>
  <div style="text-align:justify;line-height:1.25;margin-top:${bl + 6}pt">We herewith confirm the following marks obtained by you at the above examination held in ${esc(P.heldIn)} at ${keepTogether(esc(P.venue))}.</div>
  <div style="margin-top:${bl}pt">The results are stated against the respective subjects.</div>
  <table data-pdfgrid="0.5" style="width:100%;border-collapse:collapse;table-layout:fixed;margin-top:${bl}pt;${F}">
    <colgroup><col style="width:11.8%"><col style="width:50%"><col style="width:11.8%"><col style="width:26.4%"></colgroup>
    <tr style="height:${n > 5 ? 30 : 33}pt"><th style="${head}">Subject Code</th><th style="${head}">Description of the Subjects</th><th style="${head}">Marks (100%)</th><th style="${head}">Subject Status</th></tr>
    ${row.results.map(r => `<tr><td style="${cell}text-align:center;white-space:nowrap">${esc(T(r.code))}</td><td style="${cell}text-align:left">${esc(r.name)}</td><td style="${cell}text-align:center">${esc(markText(r.marks))}</td><td style="${cell}text-align:center">${esc(status(r.status))}</td></tr>`).join("")}
  </table>
  <div style="text-align:center;margin-top:${bl}pt">${passMarkHtml(P.passMark)}</div>
  ${closing ? `<div style="font-weight:bold;margin-top:${bl + 6}pt">${esc(fill(closing, v))}</div>` : ""}
  <div style="text-align:justify;line-height:1.25;margin-top:${bl + 6}pt">${esc(P.notice)}</div>
  <div style="margin-top:${bl}pt">Yours faithfully,</div>
  <div class="tsig" style="flex:1 0 auto;min-height:16mm"></div>   <!-- signature space: all the room left on the page, at least 16 mm -->
  <div>${esc(P.signName)}</div>
  <div>${esc(P.signTitle)}</div>
  <div>${esc(P.signOrg)}</div>
</div>`;
  }
  // "Colombo 06" never splits over two lines
  const keepTogether = t => t.replace(/\b(Colombo)\s+(\d+)/gi, "<span style=\"white-space:nowrap\">$1 $2</span>");
  // "…is 50 out of 100." with the two numbers in bold, as in the template
  const passMarkHtml = t => esc(t).replace(/\b(\d+)(\s+out of\s+)(\d+)\b/i, "<b>$1</b>$2<b>$3</b>");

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
  const api = { page, email, defaults, fileName, longDate, closingKey };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Transcript = api;
})(typeof window !== "undefined" ? window : globalThis);
